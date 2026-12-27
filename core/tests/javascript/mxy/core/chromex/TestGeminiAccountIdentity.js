import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {
  GeminiAccountIdentity,
  extractVerifiedAccountIdentity,
  buildAccountScopedGeminiUrl,
} from "../../../../../lib/javascript/mxy/core/chromex/GeminiAccountIdentity.js";

function makeIdentityEl(tagName, attrs = {}, parent = null) {
  const el = {
    tagName: String(tagName || "DIV").toUpperCase(),
    attrs: { ...attrs },
    parentElement: parent,
    children: [],
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? String(this.attrs[name]) : null;
    },
  };
  if (parent) parent.children.push(el);
  return el;
}

function makeMockDoc(nodes = []) {
  return {
    querySelectorAll() {
      return nodes;
    },
  };
}

test("GeminiAccountIdentity prefers direct same-origin /u/N URLs when userIndex >= 0 and falls back to ?authuser=email", () => {
  const header = makeIdentityEl("header");
  const acctLink = makeIdentityEl(
    "a",
    { "aria-label": "Google Account: Wade Holst (wade@hq.example.com)", "data-gaia-id": "109876543210987654321" },
    header
  );
  const doc = makeMockDoc([acctLink]);
  const win = {
    WIZ_global_data: {
      oPEP7c: "wade@hq.example.com",
      S06Grb: "109876543210987654321",
    },
  };

  const id = extractVerifiedAccountIdentity(doc, win, "https://gemini.google.com/u/2/app/abc123?authuser=2");
  assert.equal(id.verified, true);
  assert.equal(id.conflict, false);
  assert.equal(id.email, "wade@hq.example.com");
  assert.equal(id.gaiaId, "109876543210987654321");
  assert.equal(id.userIndex, 2);
  assert.equal(id.authuserParam, "2");
  assert.deepEqual(id.sources, ["wiz_oPEP7c", "one_google_bar", "url_u_index"]);

  const scopedUrl = buildAccountScopedGeminiUrl("https://gemini.google.com/u/2/app?authuser=2", id);
  assert.equal(scopedUrl, "https://gemini.google.com/u/2/app");
  assert.equal(buildAccountScopedGeminiUrl("/app", id), "https://gemini.google.com/u/2/app");

  const zeroIdxId = extractVerifiedAccountIdentity(doc, win, "https://gemini.google.com/u/0/app");
  assert.equal(zeroIdxId.userIndex, 0);
  assert.equal(buildAccountScopedGeminiUrl("/app", zeroIdxId), "https://gemini.google.com/u/0/app");

  const noIdxId = extractVerifiedAccountIdentity(doc, win, "https://gemini.google.com/app/chat9");
  assert.equal(noIdxId.verified, true);
  assert.equal(noIdxId.userIndex, null);
  assert.equal(
    buildAccountScopedGeminiUrl("/app", noIdxId),
    "https://gemini.google.com/app?authuser=wade%40hq.example.com"
  );

  const stringScoped = GeminiAccountIdentity.buildAccountScopedGeminiUrl("/app/xyz", "Wade <wade@hq.example.com>");
  assert.equal(stringScoped, "https://gemini.google.com/app/xyz?authuser=wade%40hq.example.com");

  const badWin = { WIZ_global_data: { oPEP7c: "other@domain.org" } };
  const conflictId = extractVerifiedAccountIdentity(doc, badWin, "https://gemini.google.com/u/1/app");
  assert.equal(conflictId.verified, false);
  assert.equal(conflictId.conflict, true);
  assert.equal(conflictId.email, "");

  const fallbackUrl = buildAccountScopedGeminiUrl("/app", conflictId);
  assert.equal(fallbackUrl, "https://gemini.google.com/u/1/app");

  const fbFromSenderUrl = buildAccountScopedGeminiUrl(
    "/app",
    null,
    "https://gemini.google.com/app/chat1?authuser=team%40metaxy.ca"
  );
  assert.equal(fbFromSenderUrl, "https://gemini.google.com/app?authuser=team%40metaxy.ca");

  const fbFromUIndexUrl = buildAccountScopedGeminiUrl(
    "/app",
    null,
    "https://gemini.google.com/u/4/app/chat1"
  );
  assert.equal(fbFromUIndexUrl, "https://gemini.google.com/u/4/app");
});

test("GeminiAccountIdentity ignores spoofed emails inside chat turns, composer, attachments, and HUD, and serializes in URL-free VM", () => {
  const userTurn = makeIdentityEl("user-query");
  const spoofUser = makeIdentityEl("a", { "data-email": "spoof1@attacker.org" }, userTurn);

  const composer = makeIdentityEl("div", { class: "ql-editor", contenteditable: "true" });
  const spoofDraft = makeIdentityEl("span", { "data-identifier": "spoof2@attacker.org" }, composer);

  const chip = makeIdentityEl("uploader-file-preview");
  const spoofChip = makeIdentityEl("span", { "aria-label": "Google Account (spoof3@attacker.org)" }, chip);

  const hud = makeIdentityEl("div", { id: "wmc-gemx-root", "data-gemx-injected": "1" });
  const spoofHud = makeIdentityEl("a", { "data-email": "spoof4@attacker.org" }, hud);

  const docSpoofOnly = makeMockDoc([spoofUser, spoofDraft, spoofChip, spoofHud]);
  const resSpoof = GeminiAccountIdentity.extractVerifiedAccountIdentity(docSpoofOnly, {}, "https://gemini.google.com/app");
  assert.equal(resSpoof.verified, false);
  assert.equal(resSpoof.email, "");

  const sandbox = {
    document: docSpoofOnly,
    window: {
      location: { href: "https://gemini.google.com/u/3/app?authuser=clean%40hq.example.com" },
      WIZ_global_data: { oPEP7c: "clean@hq.example.com", QrtxK: "9988776655443322" },
      __WMC_GEMINI_RUNTIME__: {},
    },
  };
  const bootSrc = "(" + GeminiAccountIdentity.getMainWorldBootstrap().toString() + ")()";
  vm.runInNewContext(bootSrc, sandbox);

  const rtId = sandbox.window.__WMC_GEMINI_RUNTIME__.extractVerifiedAccountIdentity();
  assert.equal(rtId.verified, true);
  assert.equal(rtId.email, "clean@hq.example.com");
  assert.equal(rtId.gaiaId, "9988776655443322");
  assert.equal(rtId.userIndex, 3);
  assert.equal(rtId.authuserParam, "clean@hq.example.com");
  assert.equal(
    sandbox.window.__WMC_GEMINI_RUNTIME__.buildAccountScopedGeminiUrl("/u/3/app?authuser=clean%40hq.example.com", rtId),
    "https://gemini.google.com/u/3/app"
  );
  assert.equal(
    sandbox.window.__WMC_GEMINI_RUNTIME__.buildAccountScopedGeminiUrl("/app", {
      verified: true,
      conflict: false,
      email: "clean@hq.example.com",
      userIndex: null,
    }),
    "https://gemini.google.com/app?authuser=clean%40hq.example.com"
  );
  assert.equal(
    sandbox.window.__WMC_GEMINI_RUNTIME__.buildAccountScopedGeminiUrl("/app", { conflict: true, userIndex: 3 }),
    "https://gemini.google.com/u/3/app"
  );
});
