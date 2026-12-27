# Google AI Subscription Capabilities & Project Leverage Guide (LOOKAT.md)

- Updated: 2026-11-25
- Owner: Wade Holst, PhD
- Purpose: Practical, zero-hype map of features included in Google AI Pro
  ($19.99 USD/mo), Google AI Ultra 5x ($99.99 USD/mo), and Google AI Ultra 20x
  ($199.99 USD/mo) mapped to HCIP, MetaClaw / wmc, Hays 75th Anniversary,
  Metamedia, and Personal Quantified Self workflows — highlighting lock-in risk
  if downgrading from $199.99 -> $99.99 -> $19.99 later.

---

## 0. At-a-Glance Tier Matrix & Downgrade Lock-In Warning

| Capability / Allowance | Tier 1: AI Pro ($19.99/mo) | Tier 2: AI Ultra 5x ($99.99/mo) | Tier 3: AI Ultra 20x ($199.99/mo) | Downgrade Lock-In Risk |
| :--- | :--- | :--- | :--- | :--- |
| Gemini Web 5-Hr & Weekly Quota | 1x Pro baseline (4x Free) | 5x Pro (~same $/unit as Pro) | 20x Pro (50% cheaper $/unit!) | Low (pure throughput; workflows still run, just slower) |
| Top Reasoning Models (Web) | Gemini 4 Argon, Hydrogen, Pro | + Highest Carbon & Deep Think | Highest Carbon & Deep Think (4x 5x) | Medium if relying on Carbon High all day |
| AI Studio / Cloud API Credits | $10 USD/mo (stacks 12 mos) | $40 USD/mo (stacks 12 mos) | $100 USD/mo (stacks 12 mos) | Low (banked credits stay valid 12 mos from issue) |
| AI Studio Direct Model Tier | Hydrogen, Neon | + Gemini 4 Carbon in AI Studio | + Gemini 4 Carbon in AI Studio | Low (paid API key still accesses Carbon via credits) |
| Google Antigravity (IDE + agy) | 5-hr rolling Pro agent quota | Priority + Higher agent limits | Priority + Highest agent limits | Low (same tools; only 5-hr concurrency/rate changes) |
| Google Flow (Video/Image/Music) | 1,000 AI credits/mo | 10,000 AI credits/mo + 4K/Omni | 25,000 AI credits/mo + 4K/Omni | Low (batch Hays 75th renders while on Ultra) |
| Gemini Spark (24/7 Agent) | Not included | Included (check CA regional rollout) | Included (check CA regional rollout) | High if building daily habits on Spark |
| Project Genie (Interactive 3D) | Not included | Check tier/CA geo-availability | Included (US/supported regions, 18+) | Low (experimental showcase, not core infra) |
| Google Storage (Drive/Photos) | 5 TB | 20 TB (family-shareable up to 5) | 30 TB (family-shareable up to 5) | HIGH if storing > 20 TB (or > 5 TB on Pro) |
| YouTube Subscription Included | YouTube Premium Lite (1 user) | YouTube Premium Family (up to 6!) | YouTube Premium Family (up to 6!) | Medium if sharing 6-person YT Family w/ family |
| Google Colab Compute Units | Standard / pay-as-you-go | Higher CCU tier | ~2,000 CCUs/mo | Low (local DGX Sparks + EVO-X2 cover GPU needs) |
| Health & Smart Home Perks | Health Prem + Home Standard | Health Prem + Home Prem Advanced | Health Prem + Home Prem Advanced | Medium if relying on Home Advanced video history |

---

## 1. Google AI Pro ($19.99 USD/mo) — Safe Long-Term Baseline Features

Everything in this section survives even if you eventually step all the way
down to the $19.99/mo plan after heavy construction/software sprints conclude:

### 1.1 $10/Month Stacking Google Cloud & Gemini API Credits (MetaClaw, Metamedia, Hays 75th)
- How to Activate (One-Time Setup):
  1. Sign in to https://aistudio.google.com/billing with your primary personal
     @gmail.com subscriber account (Workspace accounts are ineligible).
  2. Link or create a Prepay Cloud Billing account and deposit at least $5 USD
     (promotional credits ONLY apply while your paid Prepay balance stays > $0,
     and Google draws down promotional credits first).
  3. Click Claim free API credits / Redeem in AI Studio, or visit
     https://me.developers.google.com/benefits, select that Cloud Billing
     account, and check Always use this billing account.
  4. Set a monthly spend cap on AI Studio's Spend page so your $5 deposit never
     hits $0.
- Project Applications:
  - Metamedia & Hays 75th Hosting: Covers Cloud Run, Cloud Storage snapshots,
    Artifact Registry, and App Engine micro-charges beyond Always-Free tiers.
  - MetaClaw Cloud Fallback Key: Provides a paid-tier Gemini API key (with higher
    RPM and zero free-tier data-logging) when friends/family queries on OpenClaw
    need cloud escalation beyond your local DGX Sparks / EVO-X2.
  - Google Earth Engine Ask Assistant: Powers natural-language Sentinel-2 and
    Landsat geospatial script generation in the Earth Engine Code Editor.

### 1.2 Gemini Notebook / NotebookLM Plus-Pro Limits (Hays 75th Book & HCIP Due Diligence)
- Up to hundreds of sources per notebook with strict source-citation grounding,
  Audio Overviews (two-host conversational podcasts), and mind-map/briefing
  synthesis.
- Project Applications:
  - Hays 75th Anniversary Book: Upload every pioneer family submission, scanned
    1950s-1970s newspaper clipping, and audiox interview transcript into one
    master Hays 75th Notebook to query dates, cross-check family spellings,
    flag timeline contradictions, and generate 10-minute "Stories of Hays"
    Audio Overview MP3s that elderly residents can listen to on their phones.
  - HCIP Regulatory & Counterparty Prep: Load Alberta MGA, AUC Rule 007/012,
    HEEA, and BRID bylaws into a dedicated statutory notebook for zero-
    confabulation citation checks, or generate plain-language 8-minute Audio
    Overviews of HCIP updates for family members who prefer listening while
    driving farm equipment.

### 1.3 Google Antigravity Desktop App, IDE, & agy CLI (MetaClaw & wmc Suite)
- Includes 5-hour rolling agent quota across the Antigravity desktop app,
  VS Code-based IDE, and terminal agy CLI, including Orchestrator mode (pairing
  a read-only Planner model like Gemini 4 Neon/Argon or Claude Opus 5.5 with a
  fast Executor like Gemini 4 Hydrogen/3.5 Flash or Claude Sonnet 5.5), OS
  sandboxing, MCP client support, and Remote cloud background agents.
- Project Applications:
  - Benchmark agy against gemx on single-project refactors by symlinking
    ~/.gemini/config/skills to your shared OpenClaw skills folder and exposing
    hodo-serve (127.0.0.1:8766) as a local MCP server.

### 1.4 Google Flow (1,000 Monthly Credits), Deep Research, & Google Health Premium
- Flow (1,000 credits/mo): Enough for occasional promotional graphics (Nano
  Banana Pro) and short storyboard video clips for hays-ab-ca.appspot.com/75th/.
- Deep Research: Multi-step autonomous web research reports for vendor market
  scans, grant eligibility sweeps, and agrivoltaic literature reviews.
- Google Health Premium: Syncs with Fitbit / Pixel Watch metrics in your
  Quantified Self (qs) health pillar.

---

## 2. Google AI Ultra 5x ($99.99 USD/mo) — Sustained Builder & Family Sweet Spot

Stepping up from $19.99 Pro to $99.99 Ultra 5x is the sustainable steady-state
sweet spot if you downgrade from $199.99 after the initial software sprint push.
Every benefit below is RETAINED on the $99.99 plan:

### 2.1 Direct Bill Replacements That Offset Much of the $99.99 Cost
- YouTube Premium Family Included ($26.99 USD / ~C$29.99 value): Ultra 5x (and
  20x) includes a full 6-member YouTube Premium Family plan (whereas $19.99 Pro
  only includes 1-person Premium Lite). Cancel your standalone YouTube Premium
  Individual subscription so you stop double-paying, and optionally add up to 5
  family members (e.g., Mom & Dad) for ad-free YouTube.
- $40 USD/Month (~C$55/mo) Stacking Cloud & Gemini API Credits: Covers $480
  USD/yr of Cloud Run, GCS, Maps/Earth API, and paid MetaClaw Gemini API tokens.
- 20 TB Shareable Cloud Storage + Google Home Premium Advanced: Massive headroom
  for raw Hays 75th community video/photo submissions and family backups (just
  keep total usage <= 20 TB even while on 30 TB Ultra 20x so downgrading to
  $99.99 never requires deleting data!).

### 2.2 Gemini 4 Carbon High Access (5x Pro Limits) & AI Studio Carbon Unlock
- Unlocks top-tier Gemini 4 Carbon + Deep Think in Gemini Web at 5x Pro's
  5-hour and weekly rolling quotas, and unlocks direct Gemini 4 Carbon access
  inside Google AI Studio without touching paid credits.
- Project Applications: Comfortably supports daily HCIP legal/tax/financial
  red-teaming, rfq email drafting, audiox meeting rollups, and moderate daily
  gemx / agy coding sprints once our codebase is modularized.

### 2.3 10,000 Monthly Flow Credits + 4K Upscaling + Gemini Omni + Flow Music
- 10x Pro's creative credit pool at half the unit cost, unlocking 4K upscaling,
  Frames-to-Video, Ingredients-to-Video, Gemini Omni subject consistency, and
  custom Flow Music generation.
- Project Applications:
  - Hays 75th Anniversary Promos & Documentary Shorts: 4K-upscale faded 1952
    homestead, school, and rodeo photographs; generate tasteful subtle-motion
    documentary transitions ("Then & Now in Hays"); and score 60-second social/
    website video teasers with royalty-free acoustic prairie soundtracks.
  - HCIP Community & Investor Visuals: Generate clean, snow-drift-free winter
    and summer aerial visualizations of the 1.5-acre Nordic ETFE greenhouse,
    sheep-grazed solar trackers, and Concrete-Lego equipment pockets from your
    2D SiteBlueprintRenderer exports.

### 2.4 Maximum 600-Source Notebooks & Priority Antigravity / Gemini Spark
- Expands NotebookLM / Gemini Notebook to 600 sources per notebook with highest
  Audio/Video Overview limits, raises Antigravity agent rate limits, and
  unlocks Gemini Spark (Google's persistent 24/7 background assistant, subject
  to Canadian account rollout).

---

## 3. Google AI Ultra 20x ($199.99 USD/mo) — Heavy Sprint & Production Surge Tier

What you gain specifically on the $199.99 tier (and what you would give up if
you step back down to $99.99 Ultra 5x later):

### 3.1 4x Gemini Carbon & Antigravity Throughput for 2x the Price (Half Cost/Token)
- Ultra 5x ($99.99) gives 5x Pro's usage for 5x the price ($20 per Pro-unit).
  Ultra 20x ($199.99) gives 20x Pro's usage for 10x the price ($10 per Pro-unit
  — a 50% marginal discount on heavy compute).
- When It Justifies Keeping $199.99: Any month where you are running back-to-
  back autonomous [SPRINT] builds in gemx, full C1-C5 v12/v13 compactorx suite
  compilations, multi-hour audiox batch runs, or parallel Antigravity Swarm
  agents and hitting the 5-hour wall on 5x. Once MetaClaw + HCIP v12 software
  stabilizes into maintenance mode, you can drop to $99.99 at the end of a
  billing cycle with zero workflow breakage.

### 3.2 $100 USD/Month ($1,200 USD/yr) Stacking Google Cloud & Gemini API Credits
- 2.5x the monthly Cloud/API grant of Ultra 5x ($100/mo vs $40/mo).
- High-Leverage Tip Before Downgrading: Because every monthly $100 grant stacks
  and stays valid for 12 months from the date issued, every month you stay on
  Ultra 20x banks $100 USD (~C$138) of real Cloud Run + MetaClaw Gemini API
  runway that remains spendable for a full year even AFTER you downgrade to
  $99.99 or $19.99!

### 3.3 25,000 Monthly Flow Credits, ~2,000 Colab CCUs, 30 TB Storage, & Project Genie
- 25,000 Flow Credits: Ideal for batch-producing all Hays 75th video promos,
  4K photo restorations, and HCIP visual walkthroughs in a concentrated 1-to-2
  month production push without worrying about failed takes.
- ~2,000 Colab Compute Units/mo: Cloud A100/L4 notebook burst capacity when
  traveling if your Southern Alberta home compute cluster is offline or busy.
- Project Genie: Early access to interactive real-time 3D world generation
  (verify Canadian geo-enablement on your profile; treat as exploratory fun
  rather than a production dependency).
- 30 TB Storage Guardrail: Keep actual stored bytes under 20 TB (or < 5 TB if
  you might ever return to Pro) so downgrading from 20x to 5x requires zero
  file migration.
