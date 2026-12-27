#!/usr/bin/env python3
"""Zero-CWD initializer and verifier for 0600 mail_credentials.json."""

from __future__ import annotations

import argparse
import getpass
import json
import os
import sys
from pathlib import Path
from typing import Any, Callable, Mapping, Optional, Sequence, TextIO

PROJECTS_ROOT = Path(__file__).resolve().parents[2]
COMMON_PY_LIB = PROJECTS_ROOT / "core" / "lib" / "python"
if str(COMMON_PY_LIB) not in sys.path:
    sys.path.insert(0, str(COMMON_PY_LIB))

from mxy.core import mail  # AccountConfig, CredentialsStore


def buildParser() -> argparse.ArgumentParser:
    """Build zero-CWD CLI parser for mail_credentials.json management."""
    parser = argparse.ArgumentParser(
        prog="init_mail_credentials.py",
        description=(
            "Initialize, list, or verify 0600 ~/.config/mxy/mail_credentials.json "
            "for read-only IMAP and Drafts staging (zero SMTP)."
        ),
    )
    parser.add_argument(
        "--init",
        action="store_true",
        help="Create or update an IMAP account entry with 0600 permissions.",
    )
    parser.add_argument(
        "--account",
        default="default",
        help="Account slug to initialize or verify (default: default).",
    )
    parser.add_argument(
        "--email",
        default="",
        help="IMAP account email address (required with --init).",
    )
    parser.add_argument(
        "--display-name",
        default="",
        help="Optional RFC 5322 display name for From headers.",
    )
    parser.add_argument(
        "--imap-host",
        default=mail.AccountConfig.DEFAULT_IMAP_HOST,
        help="IMAP hostname (default: imap.gmail.com).",
    )
    parser.add_argument(
        "--imap-port",
        type=int,
        default=mail.AccountConfig.DEFAULT_IMAP_PORT,
        help="IMAP SSL port (default: 993).",
    )
    parser.add_argument(
        "--drafts-mailbox",
        default=mail.AccountConfig.DEFAULT_DRAFTS_MAILBOX,
        help="IMAP Drafts mailbox name.",
    )
    parser.add_argument(
        "--all-mail-mailbox",
        default=mail.AccountConfig.DEFAULT_ALL_MAIL_MAILBOX,
        help="IMAP All Mail mailbox name.",
    )
    parser.add_argument(
        "--password-env",
        default="",
        help="Optional environment variable holding the IMAP app password.",
    )
    parser.add_argument(
        "--password-stdin",
        action="store_true",
        help="Read the IMAP app password from stdin without echoing.",
    )
    parser.add_argument(
        "--default",
        action="store_true",
        help="Mark this account as default_account.",
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="List configured accounts with passwords redacted.",
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Verify 0600 permissions, zero SMTP keys, and credentials schema.",
    )
    parser.add_argument(
        "--check-imap",
        action="store_true",
        help="Attempt live IMAP login and show recent subjects during --verify.",
    )
    parser.add_argument(
        "--path",
        default=None,
        help="Override path to mail_credentials.json.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit machine-readable JSON output with passwords redacted.",
    )
    return parser


def _resolvePassword(
    args: argparse.Namespace,
    stdin: TextIO,
    getpass_fn: Callable[[str], str],
) -> str:
    """Resolve optional IMAP app password from stdin or hidden prompt."""
    if args.password_stdin:
        raw = stdin.readline()
        return raw.rstrip("\r\n")
    if args.password_env:
        return ""
    if hasattr(stdin, "isatty") and stdin.isatty():
        return getpass_fn("IMAP app password (input hidden): ").strip()
    return ""


def _emitOutput(payload: Any, as_json: bool, stdout: TextIO) -> None:
    """Write redacted JSON or concise human text to stdout."""
    if as_json:
        stdout.write(json.dumps(payload, indent=2) + "\n")
        return
    if isinstance(payload, dict) and "account" in payload:
        acct = payload["account"]
        stdout.write(
            f"Initialized {acct['account_id']} ({acct['email']}) in "
            f"{payload['path']} (mode {payload['mode']}).\n"
        )
        return
    if isinstance(payload, dict) and "accounts" in payload:
        rows = payload["accounts"]
        if not rows:
            stdout.write("No mail accounts configured.\n")
            return
        for row in rows:
            mark = "*" if row.get("is_default") else " "
            extras = []
            if "mode" in payload:
                extras.append(f"mode={payload['mode']}")
            if "password_resolved" in row:
                pw_st = "ok" if row["password_resolved"] else "missing"
                extras.append(f"password={pw_st}")
            if "imap_login_ok" in row:
                imap_st = "ok" if row["imap_login_ok"] else "fail"
                extras.append(f"imap={imap_st}")
            suffix = f" [{' '.join(extras)}]" if extras else ""
            stdout.write(
                f"{mark} {row['account_id']} <{row['email']}> "
                f"host={row['imap_host']}:{row['imap_port']}{suffix}\n"
            )
            subjects = row.get("recent_subjects")
            if isinstance(subjects, list):
                if subjects:
                    stdout.write(f"  Recent {len(subjects)} email(s):\n")
                    for idx, subj in enumerate(subjects, 1):
                        stdout.write(f"    {idx}. {subj}\n")
                else:
                    stdout.write("  Recent emails: (none found)\n")
        return
    stdout.write(json.dumps(payload, indent=2) + "\n")


def runCli(
    argv: Optional[Sequence[str]] = None,
    stdin: Optional[TextIO] = None,
    stdout: Optional[TextIO] = None,
    stderr: Optional[TextIO] = None,
    environ: Optional[Mapping[str, str]] = None,
    getpass_fn: Optional[Callable[[str], str]] = None,
    imap_factory: Optional[Callable[[], Any]] = None,
) -> int:
    """Execute mail credentials CLI and return a POSIX exit code."""
    in_stream = sys.stdin if stdin is None else stdin
    out_stream = sys.stdout if stdout is None else stdout
    err_stream = sys.stderr if stderr is None else stderr
    env = os.environ if environ is None else environ
    prompt_fn = getpass.getpass if getpass_fn is None else getpass_fn
    args = buildParser().parse_args(list(argv) if argv is not None else None)
    store = mail.CredentialsStore(
        cred_path=args.path,
        environ=env,
        imap_factory=imap_factory,
    )
    try:
        if args.init:
            if not str(args.email or "").strip():
                raise ValueError("--email is required with --init.")
            secret = _resolvePassword(args, in_stream, prompt_fn)
            res = store.initAccount(
                account_id=args.account,
                email=args.email,
                display_name=args.display_name,
                imap_host=args.imap_host,
                imap_port=args.imap_port,
                drafts_mailbox=args.drafts_mailbox,
                all_mail_mailbox=args.all_mail_mailbox,
                password_env=args.password_env,
                password=secret,
                set_default=args.default,
            )
            _emitOutput(res, args.json, out_stream)
            return 0
        if args.verify:
            target = None if args.account == "default" else args.account
            res = store.verifyFile(
                account_id=target,
                check_imap=args.check_imap,
            )
            _emitOutput(res, args.json, out_stream)
            return 0
        if args.list or not (args.init or args.verify):
            res = {
                "path": str(store.credentialsPath()),
                "accounts": store.listAccounts(),
            }
            _emitOutput(res, args.json, out_stream)
            return 0
    except Exception as exc:
        if args.json:
            out_stream.write(
                json.dumps({"ok": False, "error": str(exc)}, indent=2) + "\n"
            )
        else:
            err_stream.write(f"Error: {exc}\n")
        return 1
    return 0


def main() -> int:
    """Invoke runCli with process arguments."""
    return runCli()


if __name__ == "__main__":
    raise SystemExit(main())
