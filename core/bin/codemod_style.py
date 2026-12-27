#!/usr/bin/env python3
"""Zero-CWD AST codemod for wmc module-only imports and Option 1B renames."""

import argparse
import ast
import io
import json
import re
import sys
import tokenize
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Set, Tuple

_PROJECTS_ROOT = Path(__file__).resolve().parents[2]
_COMMON_LIB = _PROJECTS_ROOT / "core" / "lib" / "python"
if _COMMON_LIB.is_dir() and str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import workspace  # AtomicFileWriter, BaseWorkspacePaths  # noqa: E402

CLASS_TOKEN_RE = re.compile(r"^_?[A-Z][A-Za-z0-9]*$")
PACKAGE_EXPORTS_MOD = "mxy.core.workspace.PackageExports"


def isClassToken(token: str) -> bool:
    """Return True when token is a PascalCase class or module identifier."""
    if not token or not CLASS_TOKEN_RE.match(token):
        return False
    return any(ch.islower() for ch in token)


def _buildLineTable(source_text: str) -> List[Tuple[int, str, bytes]]:
    """Build 0-indexed (char_offset, line_str, line_utf8) rows for AST spans."""
    table: List[Tuple[int, str, bytes]] = []
    offset = 0
    for line in source_text.splitlines(keepends=True):
        table.append((offset, line, line.encode("utf-8")))
        offset += len(line)
    return table


def _posToChar(
    table: Sequence[Tuple[int, str, bytes]], lineno: int, byte_col: int
) -> int:
    """Convert 1-based AST (lineno, utf8_byte_col) to a Python char index."""
    base_char, _line_str, line_bytes = table[lineno - 1]
    return base_char + len(line_bytes[:byte_col].decode("utf-8"))


def _collectAllBoundNames(tree: ast.Module) -> Tuple[Set[str], Dict[str, str]]:
    """Collect all bound names in tree and existing top-level wmc pkg aliases."""
    bound: Set[str] = set()
    existing_pkgs: Dict[str, str] = {}
    for stmt in tree.body:
        if isinstance(stmt, ast.ImportFrom) and stmt.level == 0 and stmt.module:
            for alias in stmt.names:
                loc = alias.asname or alias.name
                bound.add(loc)
                full = f"{stmt.module}.{alias.name}"
                if full.startswith("mxy.") and not isClassToken(alias.name):
                    existing_pkgs[full] = loc
        elif isinstance(stmt, ast.Import):
            for alias in stmt.names:
                loc = alias.asname or alias.name.split(".")[0]
                bound.add(loc)
                if alias.asname and alias.name.startswith("mxy."):
                    segs = alias.name.split(".")
                    if not any(isClassToken(s) for s in segs[2:]):
                        existing_pkgs[alias.name] = alias.asname

    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and isinstance(
            node.ctx, (ast.Store, ast.Del)
        ):
            bound.add(node.id)
        elif isinstance(node, ast.arg):
            bound.add(node.arg)
        elif isinstance(
            node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
        ):
            bound.add(node.name)
        elif isinstance(node, ast.ExceptHandler) and node.name:
            bound.add(node.name)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                bound.add(alias.asname or alias.name.split(".")[0])
    return bound, existing_pkgs


def _classifyWmcImport(
    stmt: ast.ImportFrom, is_init: bool
) -> Tuple[List[Tuple[str, str, str, str]], List[ast.alias]]:
    """Split a top-level ImportFrom into rewritable wmc class specs and kept."""
    if stmt.level != 0 or not stmt.module:
        return [], list(stmt.names)
    segs = [s for s in stmt.module.split(".") if s]
    if len(segs) < 2 or segs[0] != "mxy":
        return [], list(stmt.names)
    if (
        is_init
        and stmt.module == PACKAGE_EXPORTS_MOD
        and all(a.name == "PackageExports" for a in stmt.names)
    ):
        return [], list(stmt.names)

    cls_segs = [s for s in segs[2:] if isClassToken(s)]
    rewrites: List[Tuple[str, str, str, str]] = []
    kept: List[ast.alias] = []
    if cls_segs:
        if len(cls_segs) > 1 or not isClassToken(segs[-1]):
            return [], list(stmt.names)
        pkg_segs = segs[:-1]
        parent_pkg = ".".join(pkg_segs[:-1])
        leaf_pkg = pkg_segs[-1]
        mod_stem = segs[-1]
        for alias in stmt.names:
            if alias.name == mod_stem:
                rewrites.append(
                    (parent_pkg, leaf_pkg, alias.name, alias.asname or alias.name)
                )
            else:
                kept.append(alias)
        return rewrites, kept

    parent_pkg = ".".join(segs[:-1])
    leaf_pkg = segs[-1]
    for alias in stmt.names:
        if (
            alias.name != "*"
            and isClassToken(alias.name)
            and not (
                is_init
                and stmt.module == "mxy.core.workspace"
                and alias.name == "PackageExports"
            )
        ):
            rewrites.append(
                (parent_pkg, leaf_pkg, alias.name, alias.asname or alias.name)
            )
        else:
            kept.append(alias)
    return rewrites, kept


def _allocatePkgBinding(
    parent_pkg: str,
    leaf_pkg: str,
    existing_pkgs: Dict[str, str],
    reserved_names: Set[str],
    chosen_map: Dict[str, Tuple[str, bool]],
) -> Tuple[str, bool]:
    """Select safe local package alias and whether an import line is needed."""
    full_pkg = f"{parent_pkg}.{leaf_pkg}"
    if full_pkg in chosen_map:
        return chosen_map[full_pkg]
    if full_pkg in existing_pkgs:
        alias = existing_pkgs[full_pkg]
        chosen_map[full_pkg] = (alias, False)
        return alias, False
    if leaf_pkg not in reserved_names:
        reserved_names.add(leaf_pkg)
        chosen_map[full_pkg] = (leaf_pkg, True)
        return leaf_pkg, True
    tail = "_".join(full_pkg.split(".")[1:])
    cand = f"_{tail}"
    idx = 2
    while cand in reserved_names:
        cand = f"_{tail}_{idx}"
        idx += 1
    reserved_names.add(cand)
    chosen_map[full_pkg] = (cand, True)
    return cand, True


def _scopeLocalBindings(scope_node: ast.AST) -> Set[str]:
    """Collect names bound directly within a function, lambda, or comp."""
    locals_set: Set[str] = set()
    if isinstance(
        scope_node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)
    ):
        args = scope_node.args
        for arg in (
            list(args.posonlyargs)
            + list(args.args)
            + list(args.kwonlyargs)
            + ([args.vararg] if args.vararg else [])
            + ([args.kwarg] if args.kwarg else [])
        ):
            locals_set.add(arg.arg)

    def _walkBody(node: ast.AST, is_root: bool = False) -> None:
        if not is_root and isinstance(
            node,
            (
                ast.FunctionDef,
                ast.AsyncFunctionDef,
                ast.Lambda,
                ast.ClassDef,
                ast.ListComp,
                ast.SetComp,
                ast.DictComp,
                ast.GeneratorExp,
            ),
        ):
            if isinstance(
                node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
            ):
                locals_set.add(node.name)
            return
        if isinstance(node, ast.Name) and isinstance(
            node.ctx, (ast.Store, ast.Del)
        ):
            locals_set.add(node.id)
        elif isinstance(node, ast.ExceptHandler) and node.name:
            locals_set.add(node.name)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                locals_set.add(alias.asname or alias.name.split(".")[0])
        for child in ast.iter_child_nodes(node):
            _walkBody(child, is_root=False)

    _walkBody(scope_node, is_root=True)
    return locals_set


def _collectLoadReplacements(
    tree: ast.Module,
    table: Sequence[Tuple[int, str, bytes]],
    ref_map: Mapping[str, str],
) -> List[Tuple[int, int, str]]:
    """Collect unshadowed AST Name Load spans mapped to subpkg.ClassName."""
    spans: List[Tuple[int, int, str]] = []

    def _visit(node: ast.AST, shadowed: Set[str]) -> None:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            for dec in node.decorator_list:
                _visit(dec, shadowed)
            for d_val in list(node.args.defaults) + [
                d for d in node.args.kw_defaults if d is not None
            ]:
                _visit(d_val, shadowed)
            for arg in (
                list(node.args.posonlyargs)
                + list(node.args.args)
                + list(node.args.kwonlyargs)
                + ([node.args.vararg] if node.args.vararg else [])
                + ([node.args.kwarg] if node.args.kwarg else [])
            ):
                if arg.annotation:
                    _visit(arg.annotation, shadowed)
            if node.returns:
                _visit(node.returns, shadowed)
            inner_shadow = shadowed | _scopeLocalBindings(node)
            for stmt in node.body:
                _visit(stmt, inner_shadow)
            return
        if isinstance(
            node,
            (
                ast.Lambda,
                ast.ListComp,
                ast.SetComp,
                ast.DictComp,
                ast.GeneratorExp,
            ),
        ):
            inner_shadow = shadowed | _scopeLocalBindings(node)
            for child in ast.iter_child_nodes(node):
                _visit(child, inner_shadow)
            return
        if (
            isinstance(node, ast.Name)
            and isinstance(node.ctx, ast.Load)
            and node.id in ref_map
            and node.id not in shadowed
            and node.end_lineno is not None
            and node.end_col_offset is not None
        ):
            s_ch = _posToChar(table, node.lineno, node.col_offset)
            e_ch = _posToChar(table, node.end_lineno, node.end_col_offset)
            spans.append((s_ch, e_ch, ref_map[node.id]))
            return
        for child in ast.iter_child_nodes(node):
            _visit(child, shadowed)

    _visit(tree, set())
    return spans


def _formatImportEdit(
    source_text: str,
    table: Sequence[Tuple[int, str, bytes]],
    stmt: ast.ImportFrom,
    new_lines: Sequence[str],
) -> Tuple[int, int, str]:
    """Build character-range splice for a rewritten or deleted ImportFrom."""
    s_ch = _posToChar(table, stmt.lineno, stmt.col_offset)
    e_ch = _posToChar(
        table,
        stmt.end_lineno or stmt.lineno,
        stmt.end_col_offset or stmt.col_offset,
    )
    if new_lines:
        indent = " " * stmt.col_offset
        return s_ch, e_ch, f"\n{indent}".join(new_lines)
    line_start = table[stmt.lineno - 1][0]
    end_row = table[(stmt.end_lineno or stmt.lineno) - 1]
    line_end = end_row[0] + len(end_row[1])
    prefix = source_text[line_start:s_ch]
    suffix = source_text[e_ch:line_end].rstrip("\r\n")
    if not prefix.strip() and (
        not suffix.strip() or suffix.lstrip().startswith("#")
    ):
        return line_start, line_end, ""
    return s_ch, e_ch, ""


def _moduleLevelReassigned(tree: ast.Module) -> Set[str]:
    """Collect names bound at module scope outside top-level imports."""
    reassigned: Set[str] = set()

    def _walkMod(node: ast.AST) -> None:
        if isinstance(
            node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
        ):
            reassigned.add(node.name)
            return
        if isinstance(
            node,
            (
                ast.Lambda,
                ast.ListComp,
                ast.SetComp,
                ast.DictComp,
                ast.GeneratorExp,
            ),
        ):
            return
        if isinstance(node, ast.Name) and isinstance(
            node.ctx, (ast.Store, ast.Del)
        ):
            reassigned.add(node.id)
        elif isinstance(node, ast.ExceptHandler) and node.name:
            reassigned.add(node.name)
        for child in ast.iter_child_nodes(node):
            _walkMod(child)

    for stmt in tree.body:
        if isinstance(stmt, (ast.Import, ast.ImportFrom)):
            continue
        _walkMod(stmt)
    return reassigned

def rewriteDirectImports(
    source_text: str, rel_path: str = ""
) -> Tuple[str, int]:
    """Rewrite banned top-level direct wmc class imports and Load references."""
    norm_rel = str(rel_path or "").replace("\\", "/")
    is_init = norm_rel.endswith("/__init__.py") or norm_rel == "__init__.py"
    tree = ast.parse(source_text, filename=norm_rel or "<memory>")
    table = _buildLineTable(source_text)
    all_bound, existing_pkgs = _collectAllBoundNames(tree)
    mod_reassigned = _moduleLevelReassigned(tree)

    candidates: List[
        Tuple[ast.ImportFrom, List[Tuple[str, str, str, str]], List[ast.alias]]
    ] = []
    rewritten_locals: Set[str] = set()
    for stmt in tree.body:
        if not isinstance(stmt, ast.ImportFrom):
            continue
        rw, kept = _classifyWmcImport(stmt, is_init=is_init)
        safe_rw = [it for it in rw if it[3] not in mod_reassigned]
        unsafe_names = {it[3] for it in rw if it[3] in mod_reassigned}
        if unsafe_names:
            kept = [
                a
                for a in stmt.names
                if (a.asname or a.name) in unsafe_names or a in kept
            ]
        if safe_rw:
            candidates.append((stmt, safe_rw, kept))
            for _pp, _lp, _cn, loc in safe_rw:
                rewritten_locals.add(loc)

    if not candidates:
        return source_text, 0

    reserved = set(all_bound) - rewritten_locals
    chosen_pkgs: Dict[str, Tuple[str, bool]] = {}
    emitted_pkgs: Set[str] = set()
    ref_map: Dict[str, str] = {}
    edits: List[Tuple[int, int, str]] = []

    for stmt, safe_rw, kept in candidates:
        out_lines: List[str] = []
        for parent_pkg, leaf_pkg, cls_name, loc_name in safe_rw:
            full_pkg = f"{parent_pkg}.{leaf_pkg}"
            pkg_alias, needs_import = _allocatePkgBinding(
                parent_pkg, leaf_pkg, existing_pkgs, reserved, chosen_pkgs
            )
            ref_map[loc_name] = f"{pkg_alias}.{cls_name}"
            if needs_import and full_pkg not in emitted_pkgs:
                emitted_pkgs.add(full_pkg)
                alias_tail = "" if pkg_alias == leaf_pkg else f" as {pkg_alias}"
                out_lines.append(f"from {parent_pkg} import {leaf_pkg}{alias_tail}")
        if kept:
            kept_str = ", ".join(
                f"{a.name} as {a.asname}" if a.asname else a.name for a in kept
            )
            out_lines.append(f"from {stmt.module} import {kept_str}")
        edits.append(_formatImportEdit(source_text, table, stmt, out_lines))

    load_edits = _collectLoadReplacements(tree, table, ref_map)
    all_edits = sorted(edits + load_edits, key=lambda x: x[0], reverse=True)
    updated = source_text
    for s_idx, e_idx, rep in all_edits:
        updated = updated[:s_idx] + rep + updated[e_idx:]
    ast.parse(updated, filename=norm_rel or "<memory>")
    return updated, len(candidates) + len(load_edits)


def loadRenameMap(map_path: Optional[Path]) -> Dict[str, Dict[str, str]]:
    """Load optional JSON identifier rename spec into classes/methods/names."""
    empty: Dict[str, Dict[str, str]] = {
        "classes": {},
        "methods": {},
        "identifiers": {},
    }
    if map_path is None:
        return empty
    raw = json.loads(
        Path(map_path).expanduser().resolve().read_text(encoding="utf-8")
    )
    if not isinstance(raw, dict):
        raise ValueError("Rename map JSON root must be an object.")
    if any(k in raw for k in ("classes", "methods", "identifiers")):
        for key in ("classes", "methods", "identifiers"):
            sub = raw.get(key) or {}
            if not isinstance(sub, dict):
                raise ValueError(f"Rename map '{key}' must be an object.")
            empty[key] = {
                str(k): str(v) for k, v in sub.items() if k and v and k != v
            }
        return empty
    for k, v in raw.items():
        ks, vs = str(k), str(v)
        if not ks or not vs or ks == vs:
            continue
        if isClassToken(ks):
            empty["classes"][ks] = vs
        else:
            empty["methods"][ks] = vs
    return empty


def applyRenameMap(
    source_text: str, rename_spec: Mapping[str, Mapping[str, str]]
) -> Tuple[str, int]:
    """Apply token-safe class, method, and identifier renames cleanly."""
    cls_map = dict(rename_spec.get("classes") or {})
    meth_map = dict(rename_spec.get("methods") or {})
    id_map = dict(rename_spec.get("identifiers") or {})
    if not (cls_map or meth_map or id_map):
        return source_text, 0

    table = _buildLineTable(source_text)
    toks = list(tokenize.generate_tokens(io.StringIO(source_text).readline))
    splices: List[Tuple[int, int, str]] = []
    sig_prev = ""
    for tok in toks:
        if tok.type == tokenize.NAME:
            val = tok.string
            new_val: Optional[str] = None
            if sig_prev == "def" and val in meth_map:
                new_val = meth_map[val]
            elif sig_prev == "." and val in meth_map:
                new_val = meth_map[val]
            elif val in cls_map:
                new_val = cls_map[val]
            elif val in id_map:
                new_val = id_map[val]
            if new_val and new_val != val:
                s_ch = table[tok.start[0] - 1][0] + tok.start[1]
                e_ch = table[tok.end[0] - 1][0] + tok.end[1]
                splices.append((s_ch, e_ch, new_val))
        if tok.type not in (
            tokenize.NL,
            tokenize.NEWLINE,
            tokenize.INDENT,
            tokenize.DEDENT,
            tokenize.COMMENT,
        ):
            sig_prev = tok.string

    if not splices:
        return source_text, 0
    updated = source_text
    for s_idx, e_idx, rep in sorted(splices, key=lambda x: x[0], reverse=True):
        updated = updated[:s_idx] + rep + updated[e_idx:]
    ast.parse(updated)
    return updated, len(splices)


def transformSource(
    source_text: str,
    rel_path: str = "",
    rename_spec: Optional[Mapping[str, Mapping[str, str]]] = None,
    rewrite_imports: bool = True,
) -> Dict[str, Any]:
    """Run direct-import and optional rename-map transforms on Python source."""
    cur = source_text
    import_edits = 0
    rename_edits = 0
    if rewrite_imports:
        cur, import_edits = rewriteDirectImports(cur, rel_path=rel_path)
    if rename_spec:
        cur, rename_edits = applyRenameMap(cur, rename_spec)
    return {
        "changed": cur != source_text,
        "content": cur,
        "import_edits": import_edits,
        "rename_edits": rename_edits,
    }


def collectTargetFiles(
    projects_root: Path, targets: Sequence[str]
) -> List[Path]:
    """Resolve project slugs, directories, or .py file arguments into paths."""
    root = Path(projects_root).expanduser().resolve()
    formal = set(workspace.BaseWorkspacePaths.discoverFormalProjects(root))
    found: List[Path] = []
    seen: Set[Path] = set()

    def _add(p: Path) -> None:
        rp = p.resolve()
        if (
            rp.is_file()
            and not p.is_symlink()
            and rp.suffix.lower() == ".py"
            and "__pycache__" not in rp.parts
            and rp not in seen
        ):
            seen.add(rp)
            found.append(rp)

    raw_items = list(targets) if targets else sorted(formal)
    for item in raw_items:
        clean = str(item).strip()
        if not clean:
            continue
        if clean in formal:
            for sub in ("bin", "lib", "tests"):
                sub_dir = root / clean / sub
                if sub_dir.is_dir():
                    for py_f in sorted(sub_dir.rglob("*.py")):
                        _add(py_f)
            continue
        cand = Path(clean)
        resolved = (
            cand.resolve() if cand.is_absolute() else (root / clean).resolve()
        )
        if resolved.is_file():
            _add(resolved)
        elif resolved.is_dir():
            for py_f in sorted(resolved.rglob("*.py")):
                _add(py_f)
    return found


def runCodemod(
    projects_root: Path,
    targets: Sequence[str],
    apply_changes: bool = False,
    rename_map_path: Optional[Path] = None,
    rewrite_imports: bool = True,
) -> Dict[str, Any]:
    """Execute dry-run or atomic apply codemod across resolved Python files."""
    root = Path(projects_root).expanduser().resolve()
    rename_spec = loadRenameMap(rename_map_path)
    files = collectTargetFiles(root, targets)
    changed_files: List[str] = []
    total_import_edits = 0
    total_rename_edits = 0

    for py_path in files:
        try:
            rel = py_path.relative_to(root).as_posix()
        except ValueError:
            rel = py_path.as_posix()
        orig = py_path.read_text(encoding="utf-8")
        res = transformSource(
            orig,
            rel_path=rel,
            rename_spec=rename_spec,
            rewrite_imports=rewrite_imports,
        )
        if not res["changed"]:
            continue
        changed_files.append(rel)
        total_import_edits += int(res["import_edits"])
        total_rename_edits += int(res["rename_edits"])
        if apply_changes:
            workspace.AtomicFileWriter.writeTextAtomic(py_path, res["content"])

    return {
        "ok": True,
        "mode": "apply" if apply_changes else "dry-run",
        "scanned_files": len(files),
        "changed_files": changed_files,
        "import_edits": total_import_edits,
        "rename_edits": total_rename_edits,
    }


def buildParser() -> argparse.ArgumentParser:
    """Build zero-CWD CLI parser for core/bin/codemod_style.py."""
    parser = argparse.ArgumentParser(
        description=(
            "Rewrite direct wmc class imports and apply Option 1B renames."
        )
    )
    parser.add_argument(
        "targets",
        nargs="*",
        help="Project slugs, directories, or workspace-relative .py files.",
    )
    parser.add_argument(
        "--projects-root",
        default=None,
        help="Explicit PROJECTS_ROOT directory (defaults to script anchor).",
    )
    mode_grp = parser.add_mutually_exclusive_group()
    mode_grp.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Preview files and edit counts without mutating disk (default).",
    )
    mode_grp.add_argument(
        "--apply",
        action="store_true",
        help="Atomically write transformed Python files to disk.",
    )
    parser.add_argument(
        "--rename-map",
        default=None,
        help="Optional JSON file mapping legacy class/method names to new names.",
    )
    parser.add_argument(
        "--no-rewrite-imports",
        action="store_true",
        help="Skip direct wmc class import rewriting and run rename-map only.",
    )
    return parser


# Legacy snake_case compatibility aliases for downstream callers.
is_class_token = isClassToken
_build_line_table = _buildLineTable
_pos_to_char = _posToChar
_collect_all_bound_names = _collectAllBoundNames
_classify_wmc_import = _classifyWmcImport
_allocate_pkg_binding = _allocatePkgBinding
_scope_local_bindings = _scopeLocalBindings
_collect_load_replacements = _collectLoadReplacements
_format_import_edit = _formatImportEdit
_module_level_reassigned = _moduleLevelReassigned
rewrite_direct_imports = rewriteDirectImports
load_rename_map = loadRenameMap
apply_rename_map = applyRenameMap
transform_source = transformSource
collect_target_files = collectTargetFiles
run_codemod = runCodemod
build_parser = buildParser


def main(argv: Optional[Sequence[str]] = None) -> int:
    """Run codemod_style CLI and emit workspace-relative stdout receipt."""
    args = buildParser().parse_args(argv)
    root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else _PROJECTS_ROOT
    )
    map_path = (
        Path(args.rename_map).expanduser().resolve()
        if args.rename_map
        else None
    )
    try:
        res = runCodemod(
            projects_root=root,
            targets=args.targets,
            apply_changes=bool(args.apply),
            rename_map_path=map_path,
            rewrite_imports=not bool(args.no_rewrite_imports),
        )
    except (OSError, SyntaxError, ValueError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    tag = "APPLIED" if res["mode"] == "apply" else "DRY-RUN"
    print(
        f"[{tag}] Scanned {res['scanned_files']} file(s); "
        f"{len(res['changed_files'])} modified "
        f"(import_edits={res['import_edits']}, rename_edits={res['rename_edits']})."
    )
    for rel in res["changed_files"]:
        print(f"  - {rel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
