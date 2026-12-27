"""Domain-agnostic bounded idle-clamped dwell interval synthesizer."""

from collections import Counter
from typing import Any, Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

from .LedgerRecord import LedgerRecord


class DwellSynthesizer:
    """Synthesizes bounded, non-overlapping dwell intervals and points."""

    DEFAULT_IDLE_CAP_SEC = 300.0
    DEFAULT_KIND = "focus"
    SUBTYPE_DWELL = "dwell"
    SUBTYPE_POINT = "point"
    DEFAULT_GROUP_KEYS: Tuple[str, ...] = (
        "host",
        "project",
        "category",
        "target",
    )

    EVENT_SESSION_END = "session_end"
    EVENT_IDLE_START = "idle_start"
    EVENT_FOCUS_OUT = "focus_out"
    EVENT_SESSION_START = "session_start"
    EVENT_IDLE_END = "idle_end"
    EVENT_FOCUS_IN = "focus_in"
    EVENT_SWITCH = "switch"
    EVENT_ACTIVITY = "activity"

    _EVENT_ALIASES: Dict[str, str] = {
        "session_end": EVENT_SESSION_END,
        "end": EVENT_SESSION_END,
        "idle_start": EVENT_IDLE_START,
        "idle": EVENT_IDLE_START,
        "focus_out": EVENT_FOCUS_OUT,
        "blur": EVENT_FOCUS_OUT,
        "session_start": EVENT_SESSION_START,
        "start": EVENT_SESSION_START,
        "idle_end": EVENT_IDLE_END,
        "resume": EVENT_IDLE_END,
        "focus_in": EVENT_FOCUS_IN,
        "focus": EVENT_FOCUS_IN,
        "switch": EVENT_SWITCH,
        "buffer_switch": EVENT_SWITCH,
        "window_switch": EVENT_SWITCH,
        "tab_switch": EVENT_SWITCH,
        "activity": EVENT_ACTIVITY,
        "command": EVENT_ACTIVITY,
        "heartbeat": EVENT_ACTIVITY,
    }

    _EVENT_ORDER: Dict[str, int] = {
        EVENT_SESSION_END: 0,
        EVENT_IDLE_START: 1,
        EVENT_FOCUS_OUT: 2,
        EVENT_SESSION_START: 3,
        EVENT_IDLE_END: 4,
        EVENT_FOCUS_IN: 5,
        EVENT_SWITCH: 6,
        EVENT_ACTIVITY: 7,
    }

    @classmethod
    def normEventType(cls, raw_event: Any) -> str:
        """Normalize raw domain event type strings into canonical transitions."""
        token = str(raw_event or "").strip().lower()
        return cls._EVENT_ALIASES.get(token, token or cls.EVENT_SWITCH)

    @classmethod
    def _eventOrder(cls, event_type: str) -> int:
        """Return deterministic tie-breaker priority for equal-ms events."""
        return cls._EVENT_ORDER.get(str(event_type or ""), 9)

    @staticmethod
    def _extractTsMs(raw: Mapping[str, Any]) -> int:
        """Extract positive UTC epoch milliseconds from ts_ms or legacy keys."""
        if raw.get("ts_ms") is not None:
            return int(raw["ts_ms"])
        if raw.get("timestamp_epoch_ms") is not None:
            return int(raw["timestamp_epoch_ms"])
        if raw.get("ts") is not None:
            val = float(raw["ts"])
            return int(round(val * 1000.0)) if val < 1e11 else int(round(val))
        return 0

    @staticmethod
    def _extractTarget(raw: Mapping[str, Any]) -> str:
        """Resolve canonical target label from target, file_path, or buffer."""
        for key in ("target", "file_path", "buffer", "cwd"):
            val = str(raw.get(key) or "").strip()
            if val:
                return val
        return ""

    @staticmethod
    def _extractAction(raw: Mapping[str, Any]) -> str:
        """Resolve optional action label from action or command fields."""
        return str(raw.get("action") or raw.get("command") or "").strip()

    @staticmethod
    def _extractTicks(raw: Mapping[str, Any], is_switch: bool) -> int:
        """Extract non-negative activity_ticks or edit_ticks delta."""
        if is_switch:
            for key in ("prev_activity_ticks", "prev_edit_ticks"):
                if raw.get(key) is not None:
                    return max(0, int(raw[key]))
            if raw.get("switch_carries_prev_ticks"):
                val = raw.get("activity_ticks", raw.get("edit_ticks"))
                return max(0, int(val)) if val is not None else 0
            return 0
        for key in (
            "activity_ticks",
            "edit_ticks",
            "prev_activity_ticks",
            "prev_edit_ticks",
        ):
            if raw.get(key) is not None:
                return max(0, int(raw[key]))
        return 0

    @classmethod
    def dedupRecords(
        cls,
        records: Iterable[Mapping[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Deduplicate and chronologically sort raw transition records."""
        seen_shas = set()
        seen_keys = set()
        kept: List[Dict[str, Any]] = []
        for raw in records:
            ts_ms = cls._extractTsMs(raw)
            if ts_ms <= 0:
                continue
            sha = str(raw.get("content_sha256") or "").strip()
            host = str(raw.get("host") or "local").strip().lower() or "local"
            sess = str(raw.get("session_id") or "default").strip() or "default"
            ev_type = cls.normEventType(
                raw.get("event_type") or raw.get("event")
            )
            target = cls._extractTarget(raw)
            action = cls._extractAction(raw)
            key = (host, sess, ts_ms, ev_type, target, action)
            if (sha and sha in seen_shas) or key in seen_keys:
                continue
            if sha:
                seen_shas.add(sha)
            seen_keys.add(key)

            rec = dict(raw)
            rec["ts_ms"] = ts_ms
            rec["host"] = host
            rec["session_id"] = sess
            rec["event_type"] = ev_type
            rec["target"] = target
            rec["action"] = action
            kept.append(rec)

        kept.sort(
            key=lambda r: (
                int(r["ts_ms"]),
                cls._eventOrder(str(r["event_type"])),
                str(r["host"]),
                str(r["session_id"]),
                str(r.get("content_sha256") or ""),
            )
        )
        return kept

    @staticmethod
    def _makeEventId(
        ts_ms: int,
        event_kind: str,
        host: str,
        session_id: str,
        payload: Mapping[str, Any],
    ) -> str:
        """Compute deterministic 24-hex event_id via LedgerRecord hashing."""
        return LedgerRecord.computeEventId(
            ts_ms=ts_ms,
            kind=event_kind,
            source="dwell",
            host=host,
            session_id=session_id,
            payload=payload,
        )

    @classmethod
    def _buildInterval(
        cls,
        state: Mapping[str, Any],
        end_ms: int,
        idle_cap_sec: float,
        was_capped: bool,
        event_kind: str,
    ) -> Dict[str, Any]:
        """Build a normalized bounded dwell interval dictionary."""
        rec = state["rec"]
        start_ms = int(state["start_ms"])
        eff_end = max(start_ms, int(end_ms))
        dur_sec = round((eff_end - start_ms) / 1000.0, 3)
        act_counts: Counter[str] = state["actions"]
        top_actions = [a for a, _n in act_counts.most_common(5)]
        eid = cls._makeEventId(
            start_ms,
            event_kind,
            rec["host"],
            rec["session_id"],
            {
                "subtype": cls.SUBTYPE_DWELL,
                "end_ms": eff_end,
                "target": rec["target"],
                "project": str(rec.get("project") or "unknown"),
                "category": str(rec.get("category") or "other"),
                "sha": str(rec.get("content_sha256") or ""),
            },
        )
        return {
            "event_id": eid,
            "event_kind": event_kind,
            "event_subtype": cls.SUBTYPE_DWELL,
            "is_interval": True,
            "start_epoch_ms": start_ms,
            "end_epoch_ms": eff_end,
            "date_ymd": str(
                rec.get("date_ymd") or LedgerRecord.msToDateYmd(start_ms)
            ),
            "duration_sec": dur_sec,
            "idle_cap_sec": round(float(idle_cap_sec), 3),
            "was_capped": bool(was_capped),
            "host": rec["host"],
            "session_id": rec["session_id"],
            "pid": rec.get("pid"),
            "target": rec["target"],
            "project": str(rec.get("project") or "unknown"),
            "category": str(rec.get("category") or "other"),
            "action": rec["action"],
            "action_count": int(state["action_count"]),
            "top_actions": top_actions,
            "activity_ticks": int(state["activity_ticks"]),
            "content_sha256": str(rec.get("content_sha256") or ""),
            "meta": dict(rec.get("meta") or {}),
        }

    @classmethod
    def _buildPoint(
        cls,
        rec: Mapping[str, Any],
        subtype: str,
        idle_cap_sec: float,
        event_kind: str,
        activity_ticks: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Build a duration-0 dwell point dictionary for actions or bounds."""
        ts_ms = int(rec["ts_ms"])
        action = str(rec.get("action") or "")
        ticks = (
            max(0, int(activity_ticks))
            if activity_ticks is not None
            else cls._extractTicks(rec, is_switch=False)
        )
        eid = cls._makeEventId(
            ts_ms,
            event_kind,
            rec["host"],
            rec["session_id"],
            {
                "subtype": subtype,
                "target": rec["target"],
                "action": action,
                "sha": str(rec.get("content_sha256") or ""),
            },
        )
        return {
            "event_id": eid,
            "event_kind": event_kind,
            "event_subtype": subtype,
            "is_interval": False,
            "start_epoch_ms": ts_ms,
            "end_epoch_ms": ts_ms,
            "date_ymd": str(
                rec.get("date_ymd") or LedgerRecord.msToDateYmd(ts_ms)
            ),
            "duration_sec": 0.0,
            "idle_cap_sec": round(float(idle_cap_sec), 3),
            "was_capped": False,
            "host": rec["host"],
            "session_id": rec["session_id"],
            "pid": rec.get("pid"),
            "target": rec["target"],
            "project": str(rec.get("project") or "unknown"),
            "category": str(rec.get("category") or "other"),
            "action": action,
            "action_count": 1 if action else 0,
            "top_actions": [action] if action else [],
            "activity_ticks": ticks,
            "content_sha256": str(rec.get("content_sha256") or ""),
            "meta": dict(rec.get("meta") or {}),
        }

    @staticmethod
    def _openState(
        rec: Mapping[str, Any],
        start_ms: int,
        opened_by_resume: bool = False,
    ) -> Dict[str, Any]:
        """Initialize mutable dwell state for a newly active target."""
        acts: Counter[str] = Counter()
        action = str(rec.get("action") or "")
        if action:
            acts[action] += 1
        return {
            "rec": dict(rec),
            "start_ms": int(start_ms),
            "last_activity_ms": int(start_ms),
            "pid": rec.get("pid"),
            "actions": acts,
            "action_count": 1 if action else 0,
            "activity_ticks": 0,
            "opened_by_resume": bool(opened_by_resume),
        }

    @classmethod
    def _closeActive(
        cls,
        state: Mapping[str, Any],
        target_end_ms: int,
        cap_ms: int,
        idle_cap_sec: float,
        event_kind: str,
    ) -> Tuple[Optional[Dict[str, Any]], int]:
        """Close active dwell clamped to start_ms + cap_ms."""
        start_ms = int(state["start_ms"])
        raw_delta = max(0, int(target_end_ms) - start_ms)
        was_capped = raw_delta > cap_ms
        eff_end = start_ms + min(raw_delta, cap_ms)
        if eff_end > start_ms:
            ev = cls._buildInterval(
                state, eff_end, idle_cap_sec, was_capped, event_kind
            )
            return ev, eff_end
        ticks = int(state.get("activity_ticks") or 0)
        if state.get("opened_by_resume") and ticks == 0:
            return None, start_ms
        ev = cls._buildPoint(
            state["rec"],
            cls.SUBTYPE_POINT,
            idle_cap_sec,
            event_kind,
            activity_ticks=ticks,
        )
        return ev, start_ms

    @classmethod
    def _handleActivity(
        cls,
        active: Optional[Dict[str, Any]],
        rec: Mapping[str, Any],
        cap_ms: int,
        idle_cap_sec: float,
        event_kind: str,
        out: List[Dict[str, Any]],
    ) -> Tuple[Optional[Dict[str, Any]], int]:
        """Fold in-cap same-target activity into active dwell or emit point."""
        ts_ms = int(rec["ts_ms"])
        if active is None:
            out.append(
                cls._buildPoint(
                    rec, cls.EVENT_ACTIVITY, idle_cap_sec, event_kind
                )
            )
            return None, ts_ms

        delta = ts_ms - int(active["start_ms"])
        same_target = (not rec["target"]) or (
            rec["target"] == active["rec"]["target"]
        )
        if 0 <= delta <= cap_ms and same_target:
            act = str(rec.get("action") or "")
            if act:
                active["actions"][act] += 1
            active["action_count"] = int(active["action_count"]) + 1
            active["activity_ticks"] = int(active["activity_ticks"]) + (
                cls._extractTicks(rec, is_switch=False)
            )
            active["last_activity_ms"] = max(
                int(active["last_activity_ms"]), ts_ms
            )
            return active, int(active["last_activity_ms"])

        closed, end_ms = cls._closeActive(
            active, ts_ms, cap_ms, idle_cap_sec, event_kind
        )
        if closed is not None:
            out.append(closed)
        out.append(
            cls._buildPoint(rec, cls.EVENT_ACTIVITY, idle_cap_sec, event_kind)
        )
        return None, end_ms

    @classmethod
    def _handleBoundary(
        cls,
        active: Optional[Dict[str, Any]],
        rec: Mapping[str, Any],
        cap_ms: int,
        idle_cap_sec: float,
        event_kind: str,
        prev_end_ms: int,
        out: List[Dict[str, Any]],
    ) -> Tuple[Optional[Dict[str, Any]], int]:
        """Handle idle, focus, and session boundaries with optional resume."""
        ts_ms = int(rec["ts_ms"])
        ev_type = str(rec["event_type"])
        close_at_ts = ev_type in (
            cls.EVENT_IDLE_START,
            cls.EVENT_FOCUS_OUT,
            cls.EVENT_SESSION_END,
        )
        absorbed = False
        if active is not None:
            if close_at_ts:
                active["activity_ticks"] = int(active["activity_ticks"]) + (
                    cls._extractTicks(rec, is_switch=False)
                )
                absorbed = True
            end_target = ts_ms if close_at_ts else int(active["last_activity_ms"])
            closed, end_ms = cls._closeActive(
                active, end_target, cap_ms, idle_cap_sec, event_kind
            )
            if closed is not None:
                out.append(closed)
            prev_end_ms = max(prev_end_ms, end_ms)

        pt_ticks = 0 if absorbed else cls._extractTicks(rec, is_switch=False)
        out.append(
            cls._buildPoint(
                rec, ev_type, idle_cap_sec, event_kind, activity_ticks=pt_ticks
            )
        )

        should_resume = bool(rec["target"]) and (
            ev_type == cls.EVENT_FOCUS_IN
            or (
                ev_type == cls.EVENT_IDLE_END
                and bool(rec.get("resume_on_idle_end") or rec.get("resume"))
            )
        )
        if should_resume:
            nxt = cls._openState(
                rec, max(ts_ms, prev_end_ms), opened_by_resume=True
            )
            return nxt, prev_end_ms
        return None, prev_end_ms

    @classmethod
    def _processSession(
        cls,
        records: Sequence[Mapping[str, Any]],
        idle_cap_sec: float,
        event_kind: str,
    ) -> List[Dict[str, Any]]:
        """Run bounded dwell state machine for one (host, session_id) stream."""
        cap_ms = max(1000, int(round(float(idle_cap_sec) * 1000.0)))
        out: List[Dict[str, Any]] = []
        active: Optional[Dict[str, Any]] = None
        prev_end_ms = 0

        for rec in records:
            ts_ms = int(rec["ts_ms"])
            ev_type = str(rec["event_type"])
            rec_pid = rec.get("pid")
            if (
                active is not None
                and active.get("pid") is not None
                and rec_pid is not None
                and int(rec_pid) != int(active["pid"])
            ):
                closed, end_ms = cls._closeActive(
                    active,
                    int(active["last_activity_ms"]),
                    cap_ms,
                    idle_cap_sec,
                    event_kind,
                )
                if closed is not None:
                    out.append(closed)
                prev_end_ms = max(prev_end_ms, end_ms)
                active = None

            if ev_type == cls.EVENT_SWITCH:
                if active is not None:
                    active["activity_ticks"] = int(
                        active["activity_ticks"]
                    ) + cls._extractTicks(rec, is_switch=True)
                    closed, end_ms = cls._closeActive(
                        active, ts_ms, cap_ms, idle_cap_sec, event_kind
                    )
                    if closed is not None:
                        out.append(closed)
                    prev_end_ms = max(prev_end_ms, end_ms)
                active = cls._openState(rec, max(ts_ms, prev_end_ms))
            elif ev_type == cls.EVENT_ACTIVITY:
                active, end_ms = cls._handleActivity(
                    active, rec, cap_ms, idle_cap_sec, event_kind, out
                )
                if active is None:
                    prev_end_ms = max(prev_end_ms, end_ms)
            else:
                active, prev_end_ms = cls._handleBoundary(
                    active,
                    rec,
                    cap_ms,
                    idle_cap_sec,
                    event_kind,
                    prev_end_ms,
                    out,
                )

        if active is not None:
            closed, _end_ms = cls._closeActive(
                active,
                int(active["last_activity_ms"]),
                cap_ms,
                idle_cap_sec,
                event_kind,
            )
            if closed is not None:
                out.append(closed)
        return out

    @classmethod
    def clampIntervals(
        cls,
        events: Sequence[Mapping[str, Any]],
        event_kind: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Clamp overlapping same-host intervals monotonically per host."""
        ordered = sorted(
            (dict(e) for e in events),
            key=lambda e: (
                str(e.get("host") or "local"),
                int(e.get("start_epoch_ms") or 0),
                0 if e.get("is_interval") else 1,
                int(e.get("end_epoch_ms") or 0),
                str(e.get("event_id") or ""),
            ),
        )
        last_end_by_host: Dict[str, int] = {}
        clamped: List[Dict[str, Any]] = []
        for ev in ordered:
            if not ev.get("is_interval"):
                clamped.append(ev)
                continue
            host = str(ev.get("host") or "local")
            start_ms = int(ev.get("start_epoch_ms") or 0)
            end_ms = int(ev.get("end_epoch_ms") or start_ms)
            new_start = max(start_ms, last_end_by_host.get(host, 0))
            if new_start >= end_ms:
                ev["start_epoch_ms"] = end_ms
                ev["end_epoch_ms"] = end_ms
                ev["duration_sec"] = 0.0
                ev["is_interval"] = False
                ev["event_subtype"] = cls.SUBTYPE_POINT
                clamped.append(ev)
                continue
            if new_start != start_ms:
                eff_kind = str(
                    event_kind or ev.get("event_kind") or cls.DEFAULT_KIND
                )
                ev["start_epoch_ms"] = new_start
                ev["duration_sec"] = round((end_ms - new_start) / 1000.0, 3)
                ev["date_ymd"] = LedgerRecord.msToDateYmd(new_start)
                ev["event_id"] = cls._makeEventId(
                    new_start,
                    eff_kind,
                    host,
                    str(ev.get("session_id") or "default"),
                    {
                        "subtype": cls.SUBTYPE_DWELL,
                        "end_ms": end_ms,
                        "target": str(ev.get("target") or ""),
                        "project": str(ev.get("project") or "unknown"),
                        "category": str(ev.get("category") or "other"),
                        "sha": str(ev.get("content_sha256") or ""),
                    },
                )
            last_end_by_host[host] = end_ms
            clamped.append(ev)

        clamped.sort(
            key=lambda e: (
                int(e.get("start_epoch_ms") or 0),
                0 if e.get("is_interval") else 1,
                str(e.get("event_id") or ""),
            )
        )
        return clamped

    @classmethod
    def synthesize(
        cls,
        records: Iterable[Mapping[str, Any]],
        idle_cap_sec: float = DEFAULT_IDLE_CAP_SEC,
        event_kind: str = DEFAULT_KIND,
    ) -> List[Dict[str, Any]]:
        """Synthesize bounded, non-overlapping dwell intervals and points."""
        eff_cap = max(1.0, float(idle_cap_sec))
        eff_kind = str(event_kind or cls.DEFAULT_KIND).strip() or cls.DEFAULT_KIND
        deduped = cls.dedupRecords(records)
        by_sess: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
        for rec in deduped:
            key = (str(rec["host"]), str(rec["session_id"]))
            by_sess.setdefault(key, []).append(rec)

        synthesized: List[Dict[str, Any]] = []
        for (_host, _sess), items in sorted(by_sess.items()):
            synthesized.extend(cls._processSession(items, eff_cap, eff_kind))
        return cls.clampIntervals(synthesized, event_kind=eff_kind)

    @staticmethod
    def _topBuckets(
        sec_map: Mapping[str, float],
        cnt_map: Mapping[str, int],
        label_key: str,
        top_n: int,
    ) -> List[Dict[str, Any]]:
        """Rank rollup buckets by descending dwell seconds then count."""
        ranked = sorted(
            set(sec_map.keys()) | set(cnt_map.keys()),
            key=lambda k: (-round(sec_map.get(k, 0.0), 3), -cnt_map.get(k, 0), k),
        )
        return [
            {
                label_key: key,
                "dwell_sec": round(sec_map.get(key, 0.0), 3),
                "events": int(cnt_map.get(key, 0)),
            }
            for key in ranked[: max(1, int(top_n))]
        ]

    @classmethod
    def summarizeDwell(
        cls,
        events: Sequence[Mapping[str, Any]],
        top_n: int = 10,
        group_keys: Sequence[str] = DEFAULT_GROUP_KEYS,
    ) -> Dict[str, Any]:
        """Aggregate dwell seconds, ticks, host totals, and bucket rollups."""
        total_sec = 0.0
        interval_cnt = point_cnt = capped_cnt = action_total = total_ticks = 0
        sec_maps: Dict[str, Counter[str]] = {k: Counter() for k in group_keys}
        cnt_maps: Dict[str, Counter[str]] = {k: Counter() for k in group_keys}
        host_sec: Counter[str] = Counter()
        host_cnt: Counter[str] = Counter()

        for ev in events:
            dur = max(0.0, float(ev.get("duration_sec") or 0.0))
            total_sec += dur
            is_iv = bool(ev.get("is_interval")) or (
                int(ev.get("end_epoch_ms") or 0)
                > int(ev.get("start_epoch_ms") or 0)
            )
            interval_cnt += 1 if is_iv else 0
            point_cnt += 0 if is_iv else 1
            capped_cnt += 1 if ev.get("was_capped") else 0
            action_total += int(ev.get("action_count") or 0)
            total_ticks += max(0, int(ev.get("activity_ticks") or 0))

            host = str(ev.get("host") or "local")
            host_sec[host] += dur
            host_cnt[host] += 1
            for key in group_keys:
                val = str(ev.get(key) or "unknown")
                sec_maps[key][val] += dur
                cnt_maps[key][val] += 1

        hosts_map = {
            h: {"dwell_sec": round(host_sec[h], 3), "events": int(host_cnt[h])}
            for h in sorted(set(host_sec.keys()) | set(host_cnt.keys()))
        }
        groups = {
            key: cls._topBuckets(sec_maps[key], cnt_maps[key], key, top_n)
            for key in group_keys
        }
        return {
            "event_count": len(events),
            "interval_count": interval_cnt,
            "point_count": point_cnt,
            "capped_count": capped_cnt,
            "action_count": action_total,
            "total_activity_ticks": total_ticks,
            "total_dwell_sec": round(total_sec, 3),
            "hosts": hosts_map,
            "groups": groups,
        }

    @classmethod
    def toLedgerRecords(
        cls,
        events: Iterable[Mapping[str, Any]],
        source: str = "dwell",
    ) -> List[LedgerRecord]:
        """Convert synthesized dwell dictionaries into LedgerRecord objects."""
        out: List[LedgerRecord] = []
        for ev in events:
            start_ms = int(ev.get("start_epoch_ms") or 0)
            kind = str(ev.get("event_kind") or cls.DEFAULT_KIND)
            payload = {
                k: v
                for k, v in ev.items()
                if k not in ("event_id", "event_kind", "host", "session_id", "date_ymd")
            }
            out.append(
                LedgerRecord(
                    ts_ms=start_ms,
                    kind=kind,
                    source=source,
                    host=str(ev.get("host") or "local"),
                    session_id=str(ev.get("session_id") or "default"),
                    payload=payload,
                    date_ymd=ev.get("date_ymd"),
                    event_id=ev.get("event_id"),
                )
            )
        return out
