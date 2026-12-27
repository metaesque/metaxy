const _installMainWorldFlightRingBuffer = function installMainWorldFlightRingBuffer() {
  const DEFAULT_RING_CAPACITY = 50;
  const MAX_DETAIL_CHARS = 120;
  const EMAIL_REDACT_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;

  function sanitizeDetail(raw, maxLen = MAX_DETAIL_CHARS) {
    const cap = Number(maxLen) > 0 ? Number(maxLen) : MAX_DETAIL_CHARS;
    const collapsed = String(raw || "")
      .replace(/[\u200b\u00a0\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(EMAIL_REDACT_RE, "[redacted-email]")
      .trim();
    return !collapsed ? "" : collapsed.length > cap ? collapsed.slice(0, cap) : collapsed;
  }

  function createFlightRingBuffer(capacity) {
    const maxCap = Math.max(1, Number(capacity) || DEFAULT_RING_CAPACITY);
    const items = [];
    let seqCounter = 1;
    return {
      capacity: maxCap,
      record(eventInput) {
        const src = eventInput && typeof eventInput === "object" ? eventInput : {};
        const entry = {
          seq: seqCounter++,
          ts: Number.isFinite(src.ts) ? Number(src.ts) : Date.now(),
          kind: String(src.kind || "event"),
          from: src.from !== undefined && src.from !== null ? String(src.from) : null,
          to: src.to !== undefined && src.to !== null ? String(src.to) : null,
          status: src.status !== undefined && src.status !== null ? String(src.status) : null,
          detail: sanitizeDetail(src.detail || "", MAX_DETAIL_CHARS),
        };
        items.push(entry);
        if (items.length > maxCap) items.splice(0, items.length - maxCap);
        return entry;
      },
      recordStateTransition(fromState, toState, detail) {
        const prev = String(fromState || "IDLE");
        const next = String(toState || "IDLE");
        return prev === next
          ? null
          : this.record({ kind: "state_transition", from: prev, to: next, detail: detail || "" });
      },
      snapshot() {
        return items.map((e) => Object.assign({}, e));
      },
      clear() {
        items.length = 0;
      },
      getSize() {
        return items.length;
      },
    };
  }

  const exported = { DEFAULT_RING_CAPACITY, sanitizeDetail, createFlightRingBuffer };
  if (typeof window !== "undefined" && window) {
    window.__WMC_GEMINI_PICKER_IDENTITY__ = Object.assign(
      window.__WMC_GEMINI_PICKER_IDENTITY__ || {},
      exported
    );
    const rt = window.__WMC_GEMINI_RUNTIME__;
    if (rt && typeof rt === "object") {
      const ring = rt._flightRingBuffer || createFlightRingBuffer(DEFAULT_RING_CAPACITY);
      rt._flightRingBuffer = ring;
      if (Array.isArray(rt._pendingFlightEvents) && rt._pendingFlightEvents.length > 0) {
        for (const ev of rt._pendingFlightEvents.splice(0)) ring.record(ev);
      }
      let lastState = typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE";
      if (typeof rt.pollTurnStreamState === "function" && !rt._origPollTurnStreamState) {
        rt._origPollTurnStreamState = rt.pollTurnStreamState;
        rt.pollTurnStreamState = function pollWithFlightRing(baseline, opts) {
          const res = rt._origPollTurnStreamState(baseline, opts);
          if (res && res.pageState && res.pageState !== lastState) {
            ring.recordStateTransition(lastState, res.pageState, "pollTurnStreamState");
            lastState = res.pageState;
          }
          return res;
        };
      }
      if (typeof rt.captureTurnBaseline === "function" && !rt._origCaptureTurnBaseline) {
        rt._origCaptureTurnBaseline = rt.captureTurnBaseline;
        rt.captureTurnBaseline = function captureWithFlightRing() {
          const base = rt._origCaptureTurnBaseline();
          if (typeof rt.getPageState === "function") {
            const cur = rt.getPageState();
            if (cur !== lastState) {
              ring.recordStateTransition(lastState, cur, "captureTurnBaseline");
              lastState = cur;
            }
          }
          ring.record({
            kind: "capture_baseline",
            status: lastState,
            detail: "u=" + String(base?.userCount || 0) + ",m=" + String(base?.modelCount || 0),
          });
          return base;
        };
      }
      rt.recordFlightEvent = (ev) => ring.record(ev);
      rt.getFlightEvents = () => ring.snapshot();
      rt.clearFlightEvents = () => ring.clear();
    }
  }
  return exported;
};

const _RING_KERNEL = _installMainWorldFlightRingBuffer();

/** Bounded FIFO ring buffer storing up to 50 state-transition and picker flight events. */
export class FlightEventRingBuffer {
  static DEFAULT_CAPACITY = _RING_KERNEL.DEFAULT_RING_CAPACITY;

  /** Creates a bounded flight event ring buffer with default capacity of 50 events. */
  constructor(capacity = FlightEventRingBuffer.DEFAULT_CAPACITY) {
    this._inner = _RING_KERNEL.createFlightRingBuffer(capacity);
  }

  /** Returns maximum ring buffer event capacity. */
  get capacity() {
    return this._inner.capacity;
  }

  /** Returns current number of buffered flight events. */
  get size() {
    return this._inner.getSize();
  }

  /** Appends a structured flight event and evicts oldest entry when exceeding capacity. */
  record(eventInput = {}) {
    return this._inner.record(eventInput);
  }

  /** Records a state transition when fromState and toState differ; returns entry or null. */
  recordStateTransition(fromState, toState, detail = "") {
    return this._inner.recordStateTransition(fromState, toState, detail);
  }

  /** Returns a shallow-cloned chronological array of buffered flight events. */
  snapshot() {
    return this._inner.snapshot();
  }

  /** Clears all buffered flight events in place. */
  clear() {
    this._inner.clear();
  }

  /** Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures. */
  static getMainWorldBootstrap() {
    return _installMainWorldFlightRingBuffer;
  }

  /** Installs the flight ring buffer helpers and runtime hooks in the current context. */
  static installInCurrentContext() {
    return _installMainWorldFlightRingBuffer();
  }
}
