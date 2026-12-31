"""Held-out acceptance scorer for the batch_journal SPRINT-batch benchmark."""

import importlib.util
import io
import json
from pathlib import Path
import contextlib
import tempfile

from mxy import canary  # CanaryJournal, CanaryProbe


def verifyContract(clone_dir: Path) -> None:
    """Verify CanaryJournal, CanaryProbe.inspectHealth, and CLI integration."""
    with tempfile.TemporaryDirectory() as td:
        jpath = Path(td).resolve() / "events.jsonl"
        journal = canary.CanaryJournal(journal_path=jpath)
        assert journal.listEntries() == []
        assert journal.summarize() == {
            "total": 0,
            "by_status": {"ok": 0, "warn": 0, "fail": 0},
            "tags": [],
            "last_seq": 0,
        }

        e1 = journal.appendEntry("  boot ", status="ok", detail=" init ", metrics={"ms": 9})
        e2 = journal.appendEntry("net", status="warn", detail="jitter")
        e3 = journal.appendEntry("boot", status="fail", detail="timeout")
        assert (e1["seq"], e2["seq"], e3["seq"]) == (1, 2, 3)
        assert e1["tag"] == "boot" and e1["detail"] == "init"

        for bad_args in (("", "ok"), ("   ", "ok"), ("tag", "unknown")):
            try:
                journal.appendEntry(*bad_args)
                raise AssertionError(f"Expected ValueError for {bad_args}")
            except ValueError:
                pass
        try:
            journal.listEntries(limit=0)
            raise AssertionError("Expected ValueError on limit=0")
        except ValueError:
            pass

        assert [r["seq"] for r in journal.listEntries(tag="boot")] == [1, 3]
        assert [r["seq"] for r in journal.listEntries(limit=2)] == [2, 3]
        summary = journal.summarize()
        assert summary["total"] == 3 and summary["last_seq"] == 3
        assert summary["by_status"] == {"ok": 1, "warn": 1, "fail": 1}
        assert summary["tags"] == ["boot", "net"]

        health = canary.CanaryProbe().inspectHealth(label="gate", journal_path=jpath)
        assert health["ok"] is False
        assert health["journal"]["by_status"]["fail"] == 1

        cli_path = clone_dir / "bin" / "canary_cli.py"
        spec = importlib.util.spec_from_file_location("_heldout_cli", cli_path)
        assert spec is not None and spec.loader is not None
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)

        clean_j = Path(td).resolve() / "cli.jsonl"
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc_ok = mod.runCli(
                [
                    "--journal-path",
                    str(clean_j),
                    "--record-tag",
                    "cli",
                    "--summary",
                    "--check",
                    "--json",
                ]
            )
        assert rc_ok == 0
        parsed = json.loads(buf.getvalue())
        assert parsed["ok"] is True and parsed["journal"]["total"] == 1


if __name__ == "__main__":
    import sys

    verifyContract(Path(sys.argv[1]).resolve())
