"""Attachment text/table extractor (PDF/DOCX/PPTX) and 16 KB sidecar writer."""

import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple
import xml.etree.ElementTree as ET
import zipfile


class AttachmentReader:
    """Extracts PDF, DOCX, PPTX, and text attachments with 16 KB sidecar gate."""

    INLINE_MAX_BYTES = 16384
    PLAIN_TEXT_EXTS = frozenset(
        {".txt", ".md", ".csv", ".tsv", ".json", ".yaml", ".yml", ".log", ".xml"}
    )
    _W_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    _A_NS = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

    def __init__(
        self,
        cmd_runner: Optional[Callable[..., Any]] = None,
        which_fn: Optional[Callable[[str], Optional[str]]] = None,
        pdf_text_fn: Optional[Callable[[Path], str]] = None,
        inline_max_bytes: int = INLINE_MAX_BYTES,
    ) -> None:
        """Bind optional subprocess, binary-lookup, PDF-text, and size seams."""
        self._cmd_runner = cmd_runner or subprocess.run
        self._which_fn = which_fn or shutil.which
        self._pdf_text_fn = pdf_text_fn
        self.inline_max_bytes = max(256, int(inline_max_bytes))

    @staticmethod
    def _escapeCell(raw: str) -> str:
        """Escape pipe and newline characters for Markdown table cells."""
        cleaned = " ".join(str(raw or "").split())
        return cleaned.replace("|", "\\|")

    @classmethod
    def _formatMdTable(cls, rows: Sequence[Sequence[str]]) -> str:
        """Render non-empty rows as a clean Markdown pipe table."""
        clean_rows = [
            [cls._escapeCell(c) for c in r]
            for r in rows
            if any(str(c).strip() for c in r)
        ]
        if not clean_rows:
            return ""
        width = max(len(r) for r in clean_rows)
        padded = [r + [""] * (width - len(r)) for r in clean_rows]
        lines = [
            "| " + " | ".join(padded[0]) + " |",
            "| " + " | ".join(["---"] * width) + " |",
        ]
        for row in padded[1:]:
            lines.append("| " + " | ".join(row) + " |")
        return "\n".join(lines)

    @classmethod
    def _docxParagraphText(cls, p_elem: ET.Element) -> str:
        """Join all w:t runs inside a WordprocessingML paragraph element."""
        parts = [
            t.text for t in p_elem.iter(f"{cls._W_NS}t") if t.text
        ]
        return "".join(parts).strip()

    @classmethod
    def _parseWordXml(cls, xml_bytes: bytes) -> List[str]:
        """Extract ordered paragraphs and Markdown tables from Word XML."""
        root = ET.fromstring(xml_bytes)
        body = root.find(f"{cls._W_NS}body")
        container = body if body is not None else root
        blocks: List[str] = []
        for child in list(container):
            if child.tag == f"{cls._W_NS}p":
                txt = cls._docxParagraphText(child)
                if txt:
                    blocks.append(txt)
            elif child.tag == f"{cls._W_NS}tbl":
                rows: List[List[str]] = []
                for tr in child.findall(f"{cls._W_NS}tr"):
                    cells: List[str] = []
                    for tc in tr.findall(f"{cls._W_NS}tc"):
                        p_txts = [
                            cls._docxParagraphText(p)
                            for p in tc.findall(f"{cls._W_NS}p")
                        ]
                        cells.append(" ".join(x for x in p_txts if x))
                    rows.append(cells)
                tbl_md = cls._formatMdTable(rows)
                if tbl_md:
                    blocks.append(tbl_md)
        return blocks

    @classmethod
    def extractDocx(cls, file_path: Path | str) -> str:
        """Extract paragraphs, tables, headers, and footers from a DOCX file."""
        path = Path(file_path)
        blocks: List[str] = []
        with zipfile.ZipFile(path, "r") as zf:
            names = set(zf.namelist())
            hdrs = sorted(
                n for n in names if re.match(r"^word/header\d+\.xml$", n)
            )
            ftrs = sorted(
                n for n in names if re.match(r"^word/footer\d+\.xml$", n)
            )
            ordered = hdrs + (
                ["word/document.xml"] if "word/document.xml" in names else []
            ) + ftrs
            for member in ordered:
                blocks.extend(cls._parseWordXml(zf.read(member)))
        return "\n\n".join(b for b in blocks if b.strip()).strip()

    @classmethod
    def _parseSlideXml(cls, xml_bytes: bytes) -> List[str]:
        """Extract text paragraphs and tables from a PresentationML slide."""
        root = ET.fromstring(xml_bytes)
        blocks: List[str] = []
        for tbl in root.iter(f"{cls._A_NS}tbl"):
            rows: List[List[str]] = []
            for tr in tbl.findall(f"{cls._A_NS}tr"):
                cells: List[str] = []
                for tc in tr.findall(f"{cls._A_NS}tc"):
                    txts = [
                        t.text for t in tc.iter(f"{cls._A_NS}t") if t.text
                    ]
                    cells.append("".join(txts).strip())
                rows.append(cells)
            tbl_md = cls._formatMdTable(rows)
            if tbl_md:
                blocks.append(tbl_md)
        for p_elem in root.iter(f"{cls._A_NS}p"):
            txt = "".join(
                t.text for t in p_elem.iter(f"{cls._A_NS}t") if t.text
            ).strip()
            if txt and not any(txt in b for b in blocks):
                blocks.append(txt)
        return blocks

    @classmethod
    def extractPptx(cls, file_path: Path | str) -> str:
        """Extract ordered slide text, tables, and speaker notes from PPTX."""
        path = Path(file_path)
        sections: List[str] = []
        with zipfile.ZipFile(path, "r") as zf:
            names = set(zf.namelist())
            slide_pairs: List[Tuple[int, str]] = []
            for n in names:
                m_s = re.match(r"^ppt/slides/slide(\d+)\.xml$", n)
                if m_s:
                    slide_pairs.append((int(m_s.group(1)), n))
            slide_pairs.sort()
            for num, s_name in slide_pairs:
                s_blocks = cls._parseSlideXml(zf.read(s_name))
                note_name = f"ppt/notesSlides/notesSlide{num}.xml"
                if note_name in names:
                    n_blocks = cls._parseSlideXml(zf.read(note_name))
                    if n_blocks:
                        s_blocks.append("Notes: " + " ".join(n_blocks))
                if s_blocks:
                    sections.append(
                        f"--- Slide {num} ---\n" + "\n".join(s_blocks)
                    )
        return "\n\n".join(sections).strip()

    def _runPdfTextTool(self, file_path: Path) -> Tuple[str, Optional[str]]:
        """Extract native PDF text via injected hook, pdftotext, or pypdf."""
        if self._pdf_text_fn is not None:
            txt = str(self._pdf_text_fn(file_path) or "").strip()
            return txt, ("pdf_text_fn" if txt else None)
        if self._which_fn("pdftotext"):
            proc = self._cmd_runner(
                ["pdftotext", "-layout", str(file_path), "-"],
                capture_output=True,
                text=True,
                check=False,
            )
            out = str(getattr(proc, "stdout", "") or "").strip()
            if getattr(proc, "returncode", 1) == 0 and out:
                return out, "pdftotext"
        try:
            import pypdf  # type: ignore[import-not-found]

            reader = pypdf.PdfReader(str(file_path))
            pages = [
                (p.extract_text() or "").strip() for p in reader.pages
            ]
            txt = "\n\n".join(p for p in pages if p).strip()
            if txt:
                return txt, "pypdf"
        except Exception:
            pass
        return "", None

    def ocrPdf(self, file_path: Path | str) -> Tuple[str, Optional[str]]:
        """Attempt local PDF OCR via ocrmypdf or pdftoppm+tesseract."""
        path = Path(file_path)
        if self._which_fn("ocrmypdf"):
            with tempfile.TemporaryDirectory() as tmp:
                sidecar = Path(tmp).resolve() / "ocr.txt"
                out_pdf = Path(tmp).resolve() / "ocr.pdf"
                proc = self._cmd_runner(
                    [
                        "ocrmypdf",
                        "--skip-text",
                        "--sidecar",
                        str(sidecar),
                        str(path),
                        str(out_pdf),
                    ],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                if getattr(proc, "returncode", 1) == 0 and sidecar.is_file():
                    txt = sidecar.read_text(
                        encoding="utf-8", errors="replace"
                    ).strip()
                    if txt:
                        return txt, "ocrmypdf"
        if self._which_fn("pdftoppm") and self._which_fn("tesseract"):
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                prefix = root / "page"
                p1 = self._cmd_runner(
                    ["pdftoppm", "-png", "-r", "200", str(path), str(prefix)],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                if getattr(p1, "returncode", 1) == 0:
                    chunks: List[str] = []
                    for img in sorted(root.glob("page-*.png")):
                        p2 = self._cmd_runner(
                            ["tesseract", str(img), "stdout"],
                            capture_output=True,
                            text=True,
                            check=False,
                        )
                        if getattr(p2, "returncode", 1) == 0:
                            val = str(getattr(p2, "stdout", "") or "").strip()
                            if val:
                                chunks.append(val)
                    if chunks:
                        return "\n\n".join(chunks), "tesseract"
        return "", None

    def extractText(
        self, file_path: Path | str
    ) -> Tuple[str, Dict[str, Any]]:
        """Extract text or Markdown tables from file_path with metadata."""
        path = Path(file_path)
        ext = path.suffix.lower()
        meta: Dict[str, Any] = {
            "filename": path.name,
            "ext": ext,
            "engine": None,
            "needs_ocr": False,
            "byte_len": 0,
            "inline": True,
        }
        if not path.is_file():
            meta["error"] = "file_not_found"
            return "", meta
        text = ""
        try:
            if ext == ".docx":
                text = self.extractDocx(path)
                meta["engine"] = "docx_xml"
            elif ext == ".pptx":
                text = self.extractPptx(path)
                meta["engine"] = "pptx_xml"
            elif ext == ".pdf":
                text, eng = self._runPdfTextTool(path)
                if not text:
                    text, eng = self.ocrPdf(path)
                meta["engine"] = eng
                meta["needs_ocr"] = not bool(text)
            elif ext in self.PLAIN_TEXT_EXTS:
                text = path.read_text(encoding="utf-8", errors="replace").strip()
                meta["engine"] = "plain_text"
            else:
                meta["engine"] = "unsupported"
        except Exception as exc:
            meta["error"] = str(exc)
            text = ""
        byte_len = len(text.encode("utf-8"))
        meta["byte_len"] = byte_len
        meta["inline"] = byte_len <= self.inline_max_bytes
        return text, meta

    @staticmethod
    def textDigest(raw_text: Any) -> str:
        """Compute lowercase hex SHA-256 of line-normalized UTF-8 text."""
        norm = str(raw_text or "").replace("\r\n", "\n").replace("\r", "\n")
        return hashlib.sha256(norm.encode("utf-8")).hexdigest()

    @staticmethod
    def sanitizeStem(raw_filename: str) -> str:
        """Sanitize attachment filename into a safe sidecar stem."""
        stem = Path(str(raw_filename or "attachment")).stem
        clean = re.sub(r"[^A-Za-z0-9_.-]+", "_", stem).strip("._-")
        return clean[:80] or "attachment"

    @classmethod
    def shouldInline(
        cls, raw_text: Any, max_bytes: int = INLINE_MAX_BYTES
    ) -> bool:
        """Return True when UTF-8 byte length fits within inline threshold."""
        return len(str(raw_text or "").encode("utf-8")) <= int(max_bytes)

    @staticmethod
    def buildPreview(
        raw_text: str, max_lines: int = 12, max_chars: int = 900
    ) -> str:
        """Extract a deterministic head preview for oversized attachments."""
        lines = [
            ln.rstrip()
            for ln in str(raw_text or "").splitlines()
            if ln.strip()
        ]
        head = "\n".join(lines[: max(1, int(max_lines))])
        if len(head) > max_chars:
            return head[: max_chars - 3].rstrip() + "..."
        return head

    def formatExtraction(
        self,
        filename: str,
        raw_text: str,
        max_bytes: Optional[int] = None,
        sidecar_rel: str = "",
    ) -> Dict[str, Any]:
        """Classify extracted text as inline or sidecar with head preview."""
        limit = (
            int(max_bytes) if max_bytes is not None else self.inline_max_bytes
        )
        byte_len = len(str(raw_text or "").encode("utf-8"))
        inline = byte_len <= limit
        return {
            "filename": str(filename or ""),
            "byte_len": byte_len,
            "sha256": self.textDigest(raw_text),
            "inline": inline,
            "text": raw_text if inline else "",
            "preview": "" if inline else self.buildPreview(raw_text),
            "sidecar_rel": str(sidecar_rel or ""),
        }

    def writeSidecar(
        self,
        out_dir: Path | str,
        filename: str,
        raw_text: str,
        meta: Optional[Mapping[str, Any]] = None,
        message_id: str = "",
    ) -> Dict[str, Any]:
        """Atomically persist untruncated attachment text with SHA-256 check."""
        target_dir = Path(out_dir)
        target_dir.mkdir(parents=True, exist_ok=True)
        norm = str(raw_text or "").replace("\r\n", "\n").replace("\r", "\n")
        digest = self.textDigest(norm)
        stem = self.sanitizeStem(filename)
        dest = target_dir / f"_{stem}.md"
        if dest.exists():
            existing = dest.read_text(encoding="utf-8", errors="replace")
            if f"sha256: {digest}" not in existing:
                dest = target_dir / f"_{stem}_{digest[:8]}.md"
        engine = str((meta or {}).get("engine") or "unknown")
        doc = (
            "---\n"
            f"filename: {filename}\n"
            f"sha256: {digest}\n"
            f"engine: {engine}\n"
            f"message_id: {message_id}\n"
            "---\n\n"
            f"{norm}\n"
        )
        tmp_path = target_dir / f".{dest.name}.tmp"
        tmp_path.write_text(doc, encoding="utf-8")
        os.replace(tmp_path, dest)
        written_sha = hashlib.sha256(dest.read_bytes()).hexdigest()
        return {
            "sidecar_path": str(dest),
            "sha256": digest,
            "file_sha256": written_sha,
            "byte_len": len(norm.encode("utf-8")),
            "inline": self.shouldInline(norm, max_bytes=self.inline_max_bytes),
        }
