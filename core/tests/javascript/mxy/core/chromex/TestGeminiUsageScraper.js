import test from "node:test";
import assert from "node:assert/strict";
import { GeminiUsageScraper } from "../../../../../lib/javascript/mxy/core/chromex/GeminiUsageScraper.js";

const FIXED_NOW_MS = Date.parse("2026-12-07T06:00:00Z");

test("test_extractAccountSlot_and_buildUsageUrl", () => {
  assert.equal(GeminiUsageScraper.extractAccountSlot("https://gemini.google.com/u/2/usage"), 2);
  assert.equal(GeminiUsageScraper.extractAccountSlot("/u/0/app/abc123"), 0);
  assert.equal(GeminiUsageScraper.extractAccountSlot("https://gemini.google.com/app?authuser=3"), 3);
  assert.equal(GeminiUsageScraper.extractAccountSlot("/app", 1), 1);
  assert.equal(GeminiUsageScraper.extractAccountSlot(4), 4);
  assert.equal(
    GeminiUsageScraper.buildUsageUrl("https://gemini.google.com/u/2/app/chat9"),
    "https://gemini.google.com/u/2/usage"
  );
});

test("test_parsePercentage_clampsAndExtracts", () => {
  assert.equal(GeminiUsageScraper.parsePercentage("42%"), 42);
  assert.equal(GeminiUsageScraper.parsePercentage("87.5 % used"), 87.5);
  assert.equal(GeminiUsageScraper.parsePercentage(92), 92);
  assert.equal(GeminiUsageScraper.parsePercentage(0), 0);
  assert.equal(GeminiUsageScraper.parsePercentage(100), 100);
  assert.equal(GeminiUsageScraper.parsePercentage(105), null);
  assert.equal(GeminiUsageScraper.parsePercentage("105%"), null);
  assert.equal(GeminiUsageScraper.parsePercentage("1005%"), null);
  assert.equal(GeminiUsageScraper.parsePercentage("-4%"), null);
  assert.equal(GeminiUsageScraper.parsePercentage("-12.5"), null);
  assert.equal(GeminiUsageScraper.parsePercentage("no pct"), null);
});

test("test_parseResetTimestamp_relativeAndIso", () => {
  const relTs = GeminiUsageScraper.parseResetTimestamp("Resets in 2 hr 15 min", FIXED_NOW_MS);
  assert.equal(relTs, FIXED_NOW_MS + (2 * 3600 + 15 * 60) * 1000);

  const dayTs = GeminiUsageScraper.parseResetTimestamp("Resets in 4d 6h", FIXED_NOW_MS);
  assert.equal(dayTs, FIXED_NOW_MS + (4 * 86400 + 6 * 3600) * 1000);

  const isoStr = "2026-12-07T11" + ":00" + ":00Z";
  assert.equal(GeminiUsageScraper.parseResetTimestamp(isoStr, FIXED_NOW_MS), Date.parse(isoStr));

  assert.equal(GeminiUsageScraper.parseResetTimestamp(1765100000, FIXED_NOW_MS), 1765100000000);
});

test("test_parseUsageHtml_ssrCardsAndProgress", () => {
  const html = [
    "\x3cdiv class='usage-page'\x3e",
    "  \x3csection class='card'\x3e",
    "    \x3ch2\x3e5-hour usage\x3c/h2\x3e",
    "    \x3cdiv role='progressbar' aria-valuenow='42' aria-valuemax='100'\x3e\x3c/div\x3e",
    "    \x3cp\x3e42% used · Resets in 1 hr 30 min\x3c/p\x3e",
    "  \x3c/section\x3e",
    "  \x3csection class='card'\x3e",
    "    \x3ch2\x3eWeekly usage\x3c/h2\x3e",
    "    \x3cdiv role='progressbar' aria-valuenow='12' aria-valuemax='100'\x3e\x3c/div\x3e",
    "    \x3cp\x3e12% used · Resets in 3 days 4 hours\x3c/p\x3e",
    "  \x3c/section\x3e",
    "\x3c/div\x3e",
  ].join("\n");

  const snap = GeminiUsageScraper.parseUsageHtml(html, {
    url: "https://gemini.google.com/u/1/usage",
    nowMs: FIXED_NOW_MS,
  });
  assert.equal(snap.ok, true);
  assert.equal(snap.wafOrAuthBlocked, false);
  assert.equal(snap.accountSlot, 1);
  assert.equal(snap.fiveHourPct, 42);
  assert.equal(snap.fiveHourResetAt, FIXED_NOW_MS + 90 * 60 * 1000);
  assert.equal(snap.weeklyPct, 12);
  assert.equal(snap.weeklyResetAt, FIXED_NOW_MS + (3 * 86400 + 4 * 3600) * 1000);
});

test("test_parseUsageHtml_wizJsonAndWafGuard", () => {
  const iso5h = "2026-12-07T09" + ":30" + ":00Z";
  const isoWk = "2026-12-11T00" + ":00" + ":00Z";
  const wizHtml = `\x3cscript\x3eWIZ_usage = {"fiveHourPct": 93.5, "fiveHourResetAt": "${iso5h}", "weeklyPct": 64, "weeklyResetAt": "${isoWk}"};\x3c/script\x3e`;

  const snap = GeminiUsageScraper.parseUsageHtml(wizHtml, { accountSlot: 0, nowMs: FIXED_NOW_MS });
  assert.equal(snap.ok, true);
  assert.equal(snap.fiveHourPct, 93.5);
  assert.equal(snap.fiveHourResetAt, Date.parse(iso5h));
  assert.equal(snap.weeklyPct, 64);
  assert.equal(snap.weeklyResetAt, Date.parse(isoWk));

  const wafSnap = GeminiUsageScraper.parseUsageHtml(
    "\x3chtml\x3eUnusual traffic from your computer network (g-recaptcha)\x3c/html\x3e",
    { url: "https://www.google.com/sorry/index", accountSlot: 2, nowMs: FIXED_NOW_MS }
  );
  assert.equal(wafSnap.ok, false);
  assert.equal(wafSnap.wafOrAuthBlocked, true);
  assert.equal(wafSnap.accountSlot, 2);
  assert.equal(wafSnap.fiveHourPct, null);
});

test("test_parseUsageDom_and_parseUsageSnapshot", () => {
  const mockCards = [
    {
      textContent: "5-hour rolling window: Resets in 45 min",
      getAttribute: (k) => (k === "aria-valuenow" ? "78" : null),
    },
    {
      textContent: "Weekly limit: Resets in 2 days",
      getAttribute: (k) => (k === "aria-valuenow" ? "31" : null),
    },
  ];
  const mockDoc = {
    location: { href: "https://gemini.google.com/u/3/usage" },
    querySelectorAll: () => mockCards,
  };

  const domSnap = GeminiUsageScraper.parseUsageDom(mockDoc, { nowMs: FIXED_NOW_MS });
  assert.equal(domSnap.ok, true);
  assert.equal(domSnap.accountSlot, 3);
  assert.equal(domSnap.fiveHourPct, 78);
  assert.equal(domSnap.fiveHourResetAt, FIXED_NOW_MS + 45 * 60 * 1000);
  assert.equal(domSnap.weeklyPct, 31);
  assert.equal(domSnap.weeklyResetAt, FIXED_NOW_MS + 2 * 86400 * 1000);

  const objSnap = GeminiUsageScraper.parseUsageSnapshot(
    { five_hour_pct: "84%", weekly_pct: 19, account_slot: 2 },
    { nowMs: FIXED_NOW_MS }
  );
  assert.equal(objSnap.ok, true);
  assert.equal(objSnap.accountSlot, 2);
  assert.equal(objSnap.fiveHourPct, 84);
  assert.equal(objSnap.weeklyPct, 19);
});

test("test_parseUsageHtml_wizArray", () => {
  const fhEpoch = Math.floor((FIXED_NOW_MS + 7200000) / 1000);
  const wkEpoch = Math.floor((FIXED_NOW_MS + 4 * 86400000) / 1000);
  const wizTupleHtml = [
    "\x3cscript\x3eAF_initDataCallback({key: 'ds:7', data: [",
    `[18000, 0.435, ${fhEpoch}],`,
    `[604800, 0.21, ${wkEpoch}]`,
    "]});\x3c/script\x3e",
  ].join("");
  const tupleSnap = GeminiUsageScraper.parseUsageHtml(wizTupleHtml, {
    url: "https://gemini.google.com/u/1/usage",
    nowMs: FIXED_NOW_MS,
  });
  assert.equal(tupleSnap.ok, true);
  assert.equal(tupleSnap.accountSlot, 1);
  assert.equal(tupleSnap.fiveHourPct, 43.5);
  assert.equal(tupleSnap.fiveHourResetAt, fhEpoch * 1000);
  assert.equal(tupleSnap.weeklyPct, 21);
  assert.equal(tupleSnap.weeklyResetAt, wkEpoch * 1000);

  const escapedJsonHtml =
    '\x3cscript\x3ewindow.__DATA__ = "{\\"fiveHourRatio\\": 0.62, \\"weeklyRatio\\": 0.14}";\x3c/script\x3e';
  const escSnap = GeminiUsageScraper.parseUsageHtml(escapedJsonHtml, { nowMs: FIXED_NOW_MS });
  assert.equal(escSnap.ok, true);
  assert.equal(escSnap.fiveHourPct, 62);
  assert.equal(escSnap.weeklyPct, 14);

  const scaleAndRatioHtml = [
    "\x3csection\x3e\x3ch2\x3e5-hour usage\x3c/h2\x3e",
    "\x3cdiv class='mdc-linear-progress__bar-inner' style='transform: scaleX(0.55)'\x3e\x3c/div\x3e\x3c/section\x3e",
    "\x3csection\x3e\x3ch2\x3eWeekly usage\x3c/h2\x3e\x3cp\x3e18 / 40 prompts\x3c/p\x3e\x3c/section\x3e",
  ].join("\n");
  const srSnap = GeminiUsageScraper.parseUsageHtml(scaleAndRatioHtml, { nowMs: FIXED_NOW_MS });
  assert.equal(srSnap.ok, true);
  assert.equal(srSnap.fiveHourPct, 55);
  assert.equal(srSnap.weeklyPct, 45);
});

test("test_parseUsageDom_progressbars", () => {
  const mockNodes = [
    {
      tagName: "SECTION",
      textContent: "5-hour usage",
      getAttribute: () => null,
    },
    {
      tagName: "DIV",
      textContent: "",
      style: { transform: "scaleX(0.72)" },
      getAttribute: () => null,
    },
    {
      tagName: "SECTION",
      textContent: "Weekly usage",
      getAttribute: () => null,
    },
    {
      tagName: "PROGRESS",
      value: 3,
      max: 10,
      textContent: "",
      getAttribute: () => null,
    },
  ];
  const mockDoc = {
    location: { href: "https://gemini.google.com/u/2/usage" },
    querySelectorAll: () => mockNodes,
  };
  const snap = GeminiUsageScraper.parseUsageDom(mockDoc, { nowMs: FIXED_NOW_MS });
  assert.equal(snap.ok, true);
  assert.equal(snap.accountSlot, 2);
  assert.equal(snap.fiveHourPct, 72);
  assert.equal(snap.weeklyPct, 30);
});
