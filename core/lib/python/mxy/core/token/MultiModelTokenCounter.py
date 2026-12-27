"""Multi-model token counting orchestrator across text, stdin, files, and dirs."""

import fnmatch
import hashlib
import json
import os
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

from mxy.core import log  # TextTable
from mxy.core import workspace  # AtomicFileWriter

from .GenAiTokenAdapter import GenAiTokenAdapter
from .LocalTokenizerAdapter import LocalTokenizerAdapter
from .ModelRegistry import ModelRegistry
from .TokenResult import TokenResult


class MultiModelTokenCounter:
    """Orchestrates offline and opt-in online token counting and reporting."""

    SCHEMA_VERSION = 1
    DEFAULT_MODEL = "4-carbon"
    BINARY_PROBE_BYTES = 8192
    DEFAULT_PRUNE_DIRS = frozenset(
        {
            ".git",
            ".hg",
            ".svn",
            "__pycache__",
            "node_modules",
            ".venv",
            "venv",
            ".mypy_cache",
            ".pytest_cache",
            ".ruff_cache",
            ".tokenizers",
        }
    )

    def __init__(
        self,
        registry: Optional[ModelRegistry] = None,
        local_adapter: Optional[LocalTokenizerAdapter] = None,
        genai_adapter: Optional[GenAiTokenAdapter] = None,
        projects_root: Optional[Path | str] = None,
        extra_search_dirs: Optional[Sequence[Path | str]] = None,
        environ: Optional[Mapping[str, str]] = None,
        allow_network: bool = False,
    ) -> None:
        """Bind registry, local adapter, and opt-in online GenAI adapter."""
        self.allow_network = bool(allow_network)
        self.registry = registry or ModelRegistry(
            projects_root=projects_root,
            extra_search_dirs=extra_search_dirs,
            environ=environ,
        )
        self.local_adapter = local_adapter or LocalTokenizerAdapter()
        self.genai_adapter = genai_adapter or GenAiTokenAdapter(
            allow_network=self.allow_network,
            environ=environ,
        )

    @staticmethod
    def isBinaryFile(
        file_path: Path | str,
        probe_bytes: int = BINARY_PROBE_BYTES,
    ) -> bool:
        """Return True when file head contains NUL bytes or invalid UTF-8."""
        path = Path(file_path)
        with open(path, "rb") as handle:
            chunk = handle.read(max(1, int(probe_bytes)))
        if not chunk:
            return False
        if b"\x00" in chunk:
            return True
        for trim in range(min(4, len(chunk))):
            candidate = chunk[: len(chunk) - trim] if trim else chunk
            try:
                candidate.decode("utf-8")
                return False
            except UnicodeDecodeError:
                continue
        return True

    @staticmethod
    def _matchesAny(rel_posix: str, name: str, patterns: Sequence[str]) -> bool:
        """Return True if relative path or basename matches any glob pattern."""
        for pat in patterns:
            if fnmatch.fnmatch(rel_posix, pat) or fnmatch.fnmatch(name, pat):
                return True
        return False

    def _collectDirFiles(
        self,
        root_dir: Path,
        recursive: bool,
        include_globs: Sequence[str],
        exclude_globs: Sequence[str],
        skip_binary: bool,
        found: List[Path],
        skipped: List[Dict[str, str]],
    ) -> None:
        """Walk root_dir deterministically with pruning and glob/binary checks."""
        stack: List[Path] = [root_dir]
        while stack:
            current = stack.pop(0)
            try:
                children = sorted(current.iterdir(), key=lambda p: p.name)
            except OSError as exc:
                skipped.append({"path": current.as_posix(), "reason": str(exc)})
                continue
            subdirs: List[Path] = []
            for entry in children:
                name = entry.name
                rel_posix = entry.relative_to(root_dir).as_posix()
                if entry.is_dir():
                    if not recursive:
                        continue
                    if name in self.DEFAULT_PRUNE_DIRS or name.startswith("."):
                        continue
                    if exclude_globs and self._matchesAny(rel_posix, name, exclude_globs):
                        continue
                    subdirs.append(entry)
                    continue
                if not entry.is_file():
                    continue
                if include_globs and not self._matchesAny(rel_posix, name, include_globs):
                    continue
                if exclude_globs and self._matchesAny(rel_posix, name, exclude_globs):
                    skipped.append({"path": entry.as_posix(), "reason": "excluded"})
                    continue
                if skip_binary and self.isBinaryFile(entry):
                    skipped.append({"path": entry.as_posix(), "reason": "binary"})
                    continue
                found.append(entry.resolve())
            stack = subdirs + stack

    def discoverFiles(
        self,
        targets: Sequence[Path | str],
        recursive: bool = True,
        include_globs: Optional[Sequence[str]] = None,
        exclude_globs: Optional[Sequence[str]] = None,
        skip_binary: bool = True,
    ) -> Tuple[List[Path], List[Dict[str, str]]]:
        """Expand target files and dirs into deduplicated sorted POSIX paths."""
        inc = tuple(str(g).strip() for g in (include_globs or ()) if str(g).strip())
        exc = tuple(str(g).strip() for g in (exclude_globs or ()) if str(g).strip())
        raw_found: List[Path] = []
        skipped: List[Dict[str, str]] = []
        for raw_target in targets:
            if str(raw_target) == "-":
                continue
            path = Path(raw_target).expanduser().resolve()
            if not path.exists():
                raise FileNotFoundError(f"Target path not found: {raw_target}")
            if path.is_dir():
                self._collectDirFiles(
                    path, recursive, inc, exc, skip_binary, raw_found, skipped
                )
            elif path.is_file():
                if skip_binary and self.isBinaryFile(path):
                    skipped.append({"path": path.as_posix(), "reason": "binary"})
                else:
                    raw_found.append(path)
        deduped = sorted(set(raw_found), key=lambda p: p.as_posix())
        return (deduped, skipped)

    def _effectiveNetwork(self, allow_network: Optional[bool]) -> bool:
        """Resolve per-call network opt-in against instance default."""
        return self.allow_network if allow_network is None else bool(allow_network)

    def countText(
        self,
        text: str,
        model: str = DEFAULT_MODEL,
        source: str = "<text>",
        backend: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: Optional[bool] = None,
        include_spans: bool = False,
        strict: bool = False,
    ) -> TokenResult:
        """Count tokens in raw text using resolved offline or online adapters."""
        net_ok = self._effectiveNetwork(allow_network)
        spec = self.registry.resolve(
            model,
            backend_override=backend,
            tokenizer_path=tokenizer_path,
            allow_network=net_ok,
        )
        backends = tuple(spec.get("backends") or ())
        if "google_genai" in backends:
            if not net_ok:
                if backend == "google_genai":
                    raise PermissionError(
                        "backend google_genai requires allow_network=True or --online"
                    )
            else:
                adapter = self.genai_adapter
                if not adapter.allow_network:
                    adapter = GenAiTokenAdapter(
                        allow_network=True,
                        environ=getattr(self.genai_adapter, "_environ", None),
                        importer=getattr(self.genai_adapter, "_importer", None),
                        client_factory=getattr(
                            self.genai_adapter, "_client_factory", None
                        ),
                    )
                try:
                    return adapter.countText(
                        text, spec, source=source, include_spans=include_spans
                    )
                except Exception:
                    if backend == "google_genai" or strict:
                        raise
        return self.local_adapter.countText(
            text,
            spec,
            source=source,
            include_spans=include_spans,
            strict=strict,
        )

    def countFile(
        self,
        file_path: Path | str,
        model: str = DEFAULT_MODEL,
        backend: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: Optional[bool] = None,
        include_spans: bool = False,
        strict: bool = False,
        display_source: Optional[str] = None,
    ) -> TokenResult:
        """Read UTF-8 text from file_path and return its TokenResult."""
        path = Path(file_path).expanduser().resolve()
        text = path.read_text(encoding="utf-8", errors="replace")
        label = display_source or path.as_posix()
        return self.countText(
            text,
            model=model,
            source=label,
            backend=backend,
            tokenizer_path=tokenizer_path,
            allow_network=allow_network,
            include_spans=include_spans,
            strict=strict,
        )

    @staticmethod
    def _buildReport(
        model_list: Sequence[str],
        entries: List[Dict[str, Any]],
        skipped: List[Dict[str, str]],
    ) -> Dict[str, Any]:
        """Assemble aggregate totals and cross-model deltas for a count run."""
        totals: Dict[str, TokenResult] = {}
        for model_name in model_list:
            per_model = [item["results"][model_name] for item in entries]
            if per_model:
                totals[model_name] = TokenResult.aggregate(per_model, source="<total>")
        deltas: Dict[str, Dict[str, Any]] = {}
        if len(model_list) > 1 and totals:
            base_model = model_list[0]
            base_tok = totals[base_model].token_count
            for model_name in model_list:
                cur_tok = totals[model_name].token_count
                diff = cur_tok - base_tok
                pct = round((diff / base_tok) * 100.0, 2) if base_tok > 0 else 0.0
                deltas[model_name] = {
                    "baseline": base_model,
                    "token_delta": diff,
                    "pct_delta": pct,
                }
        return {
            "schema_version": MultiModelTokenCounter.SCHEMA_VERSION,
            "mode": "compare" if len(model_list) > 1 else "single",
            "models": list(model_list),
            "file_count": len(entries),
            "entries": entries,
            "totals": totals,
            "deltas": deltas,
            "skipped": skipped,
        }

    def compareText(
        self,
        text: str,
        models: Sequence[str] | str,
        source: str = "<text>",
        backend: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: Optional[bool] = None,
        include_spans: bool = False,
        strict: bool = False,
    ) -> Dict[str, Any]:
        """Count and compare raw text across one or more deduplicated models."""
        model_list = self.registry.parseModelList(models)
        if not model_list:
            raise ValueError("models must contain at least one model")
        results = {
            m: self.countText(
                text,
                model=m,
                source=source,
                backend=backend,
                tokenizer_path=tokenizer_path,
                allow_network=allow_network,
                include_spans=include_spans,
                strict=strict,
            )
            for m in model_list
        }
        return self._buildReport(
            model_list,
            [{"source": source, "results": results}],
            [],
        )

    @staticmethod
    def _formatSourceLabel(path: Path, anchor_roots: Sequence[Path]) -> str:
        """Format file path relative to a target directory root when possible."""
        for root in anchor_roots:
            try:
                return path.relative_to(root).as_posix()
            except ValueError:
                continue
        return path.as_posix()

    def countTargets(
        self,
        targets: Sequence[Path | str] = (),
        models: Sequence[str] | str = DEFAULT_MODEL,
        stdin_text: Optional[str] = None,
        stdin_label: str = "<stdin>",
        backend: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: Optional[bool] = None,
        include_spans: bool = False,
        strict: bool = False,
        recursive: bool = True,
        include_globs: Optional[Sequence[str]] = None,
        exclude_globs: Optional[Sequence[str]] = None,
        skip_binary: bool = True,
    ) -> Dict[str, Any]:
        """Count tokens across files, directories, and optional stdin stream."""
        model_list = self.registry.parseModelList(models)
        if not model_list:
            raise ValueError("models must contain at least one model")
        dir_roots = [
            Path(t).expanduser().resolve()
            for t in targets
            if str(t) != "-" and Path(t).expanduser().is_dir()
        ]
        files, skipped = self.discoverFiles(
            targets,
            recursive=recursive,
            include_globs=include_globs,
            exclude_globs=exclude_globs,
            skip_binary=skip_binary,
        )
        entries: List[Dict[str, Any]] = []
        if stdin_text is not None:
            stdin_res = {
                m: self.countText(
                    stdin_text,
                    model=m,
                    source=stdin_label,
                    backend=backend,
                    tokenizer_path=tokenizer_path,
                    allow_network=allow_network,
                    include_spans=include_spans,
                    strict=strict,
                )
                for m in model_list
            }
            entries.append({"source": stdin_label, "results": stdin_res})
        for path in files:
            label = self._formatSourceLabel(path, dir_roots)
            text = path.read_text(encoding="utf-8", errors="replace")
            per_model = {
                m: self.countText(
                    text,
                    model=m,
                    source=label,
                    backend=backend,
                    tokenizer_path=tokenizer_path,
                    allow_network=allow_network,
                    include_spans=include_spans,
                    strict=strict,
                )
                for m in model_list
            }
            entries.append({"source": label, "results": per_model})
        return self._buildReport(model_list, entries, skipped)

    def _renderSingleTable(self, report: Mapping[str, Any]) -> str:
        """Render a single-model count report using mxy.core.log.TextTable."""
        model_name = report["models"][0]
        columns = [
            {"key": "source", "label": "source", "width": 32, "align": "left"},
            {"key": "tokens", "label": "tokens", "width": 10, "fmt": ",d"},
            {"key": "chars", "label": "chars", "width": 10, "fmt": ",d"},
            {"key": "bytes", "label": "bytes", "width": 10, "fmt": ",d"},
            {"key": "backend", "label": "backend", "width": 14, "align": "left"},
            {"key": "mode", "label": "mode", "width": 5, "align": "left"},
        ]
        rows: List[Dict[str, Any]] = []
        for entry in report["entries"]:
            res: TokenResult = entry["results"][model_name]
            rows.append(
                {
                    "source": entry["source"],
                    "tokens": res.token_count,
                    "chars": res.char_count,
                    "bytes": res.utf8_bytes,
                    "backend": res.backend,
                    "mode": "exact" if res.exact else "est",
                }
            )
        if len(rows) > 1 and model_name in report["totals"]:
            tot: TokenResult = report["totals"][model_name]
            rows.append(
                {
                    "source": "TOTAL",
                    "tokens": tot.token_count,
                    "chars": tot.char_count,
                    "bytes": tot.utf8_bytes,
                    "backend": tot.backend,
                    "mode": "exact" if tot.exact else "est",
                }
            )
        table = log.TextTable(columns, title=f"Token Count ({model_name})")
        return table.render(rows)

    def _renderCompareTable(self, report: Mapping[str, Any]) -> str:
        """Render a multi-model comparison matrix using TextTable."""
        models = list(report["models"])
        columns: List[Dict[str, Any]] = [
            {"key": "source", "label": "source", "width": 26, "align": "left"},
            {"key": "bytes", "label": "bytes", "width": 9, "fmt": ",d"},
        ]
        for idx, name in enumerate(models):
            columns.append(
                {"key": f"m{idx}", "label": name[:14], "width": 14, "align": "right"}
            )
        rows: List[Dict[str, Any]] = []
        for entry in report["entries"]:
            first_res: TokenResult = entry["results"][models[0]]
            row: Dict[str, Any] = {
                "source": entry["source"],
                "bytes": first_res.utf8_bytes,
            }
            for idx, name in enumerate(models):
                res: TokenResult = entry["results"][name]
                suffix = "" if res.exact else "*"
                row[f"m{idx}"] = f"{res.token_count:,}{suffix}"
            rows.append(row)
        if report["totals"]:
            tot_first: TokenResult = report["totals"][models[0]]
            tot_row: Dict[str, Any] = {"source": "TOTAL", "bytes": tot_first.utf8_bytes}
            for idx, name in enumerate(models):
                tot: TokenResult = report["totals"][name]
                suffix = "" if tot.exact else "*"
                tot_row[f"m{idx}"] = f"{tot.token_count:,}{suffix}"
            rows.append(tot_row)
        table = log.TextTable(columns, title="Multi-Model Token Comparison")
        lines = [table.render(rows)]
        delta_parts: List[str] = []
        for name in models:
            tot = report["totals"].get(name)
            delta = report["deltas"].get(name, {})
            if tot is None:
                continue
            tag = "exact" if tot.exact else "est*"
            diff = int(delta.get("token_delta", 0))
            pct = float(delta.get("pct_delta", 0.0))
            delta_parts.append(
                f"  {name}: {tot.token_count:,} tok ({tot.backend}, {tag}, "
                f"{tot.bytesPerToken():.2f} B/tok, delta={diff:+,} / {pct:+.2f}%)"
            )
        if delta_parts:
            lines.append("Model Summary:")
            lines.extend(delta_parts)
        return "\n".join(lines)

    def renderTable(
        self,
        report: Mapping[str, Any],
        show_tokens: bool = False,
        max_tokens_shown: int = TokenResult.DEFAULT_MAX_SPANS,
    ) -> str:
        """Render full CLI table, optional subword spans, and skipped footer."""
        if not report.get("entries"):
            base = "No countable inputs matched."
        elif len(report.get("models") or ()) > 1:
            base = self._renderCompareTable(report)
        else:
            base = self._renderSingleTable(report)
        sections: List[str] = [base]
        if show_tokens and report.get("entries"):
            for entry in report["entries"]:
                for model_name in report["models"]:
                    res: TokenResult = entry["results"][model_name]
                    sections.append(
                        f"\nSpans [{entry['source']} | {model_name} | {res.backend}]:\n"
                        f"{res.formatSpans(max_tokens=max_tokens_shown)}"
                    )
        skipped = report.get("skipped") or []
        if skipped:
            sections.append(f"\nSkipped {len(skipped)} file(s) (binary or excluded).")
        return "\n".join(sections)

    def toJsonPayload(
        self,
        report: Mapping[str, Any],
        include_spans: bool = False,
        max_tokens_shown: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Convert report dict into deterministic JSON-serializable structure."""
        entries_out: List[Dict[str, Any]] = []
        for entry in report.get("entries") or ():
            models_out = {
                m: res.toDict(
                    include_spans=include_spans,
                    max_spans=max_tokens_shown,
                )
                for m, res in entry["results"].items()
            }
            entries_out.append({"source": entry["source"], "results": models_out})
        totals_out = {
            m: res.toDict(include_spans=False)
            for m, res in (report.get("totals") or {}).items()
        }
        return {
            "schema_version": self.SCHEMA_VERSION,
            "mode": str(report.get("mode") or "single"),
            "models": list(report.get("models") or ()),
            "file_count": int(report.get("file_count") or 0),
            "entries": entries_out,
            "totals": totals_out,
            "deltas": dict(report.get("deltas") or {}),
            "skipped": list(report.get("skipped") or ()),
        }

    @staticmethod
    def _writeAtomicUtf8(dest: Path, content: str) -> bytes:
        """Write LF-normalized UTF-8 text atomically and return encoded bytes."""
        normalized = content.replace("\r\n", "\n").replace("\r", "\n")
        if normalized and not normalized.endswith("\n"):
            normalized += "\n"
        encoded = normalized.encode("utf-8")
        dest.parent.mkdir(parents=True, exist_ok=True)
        writer = getattr(workspace, "AtomicFileWriter", None)
        if writer is not None:
            for mname in ("writeText", "write_text", "writeAtomicText"):
                fn = getattr(writer, mname, None)
                if callable(fn):
                    fn(dest, normalized)
                    return encoded
        fd, tmp_name = tempfile.mkstemp(
            dir=str(dest.parent),
            prefix=f".{dest.name}.",
            suffix=".tmp",
        )
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(encoded)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_name, dest)
        except Exception:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
            raise
        return encoded

    def writeReport(
        self,
        output_path: Path | str,
        report: Mapping[str, Any],
        as_json: bool = False,
        show_tokens: bool = False,
        max_tokens_shown: int = TokenResult.DEFAULT_MAX_SPANS,
    ) -> Dict[str, Any]:
        """Write rendered text or JSON report atomically and return SHA receipt."""
        dest = Path(output_path).expanduser().resolve()
        if as_json:
            payload = self.toJsonPayload(
                report,
                include_spans=show_tokens,
                max_tokens_shown=max_tokens_shown if show_tokens else None,
            )
            body = json.dumps(payload, indent=2, sort_keys=False)
            fmt = "json"
        else:
            body = self.renderTable(
                report,
                show_tokens=show_tokens,
                max_tokens_shown=max_tokens_shown,
            )
            fmt = "text"
        raw_bytes = self._writeAtomicUtf8(dest, body)
        totals = report.get("totals") or {}
        all_exact = bool(totals) and all(res.exact for res in totals.values())
        return {
            "output_path": dest.as_posix(),
            "format": fmt,
            "bytes_written": len(raw_bytes),
            "sha256": hashlib.sha256(raw_bytes).hexdigest(),
            "models": list(report.get("models") or ()),
            "file_count": int(report.get("file_count") or 0),
            "exact": all_exact,
            "totals": {m: res.token_count for m, res in totals.items()},
        }

    @staticmethod
    def formatReceipt(receipt: Mapping[str, Any]) -> str:
        """Render a concise single-line write receipt with path and SHA prefix."""
        sha_short = str(receipt.get("sha256") or "")[:12]
        mode = "exact" if receipt.get("exact") else "est"
        models = ",".join(receipt.get("models") or ())
        return (
            f"[WROTE] {receipt.get('output_path')} "
            f"({receipt.get('bytes_written', 0):,} B, "
            f"{receipt.get('format')}, sha256:{sha_short}, "
            f"models={models}, {mode})"
        )
