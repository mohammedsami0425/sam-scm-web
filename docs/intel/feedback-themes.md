# Feedback Themes — recurring user complaints across all 12 competitors

Researched 27 Dec 2026, public sources only (G2/Capterra/TrustRadius summaries, Reddit via secondary summaries, independent comparisons). Counts are review-platform mention counts where given; thin bases flagged. Full per-vendor evidence: `competitor-flaws.md`.

## Theme ranking (by recurrence × severity in public feedback)

### 1. "Too complex to learn, too specialist to run" — 12/12 vendors
SAP (learning 28 + difficult learning 21 mentions), Oracle (steep for non-Oracle teams), Kinaxis (workbook/logic complexity, dedicated admins), o9 (overwhelming, needs mentor), Blue Yonder (MOCA, months to proficiency), Manhattan (dense, SI-mediated; thin evidence), project44 (setup learning curve for smaller ops), FourKites (driver/carrier burden), Coupa (admin modules, supplier onboarding), GEP (training burden, thin materials), E2open (steep, fragmented), Anaplan (model-builder scarcity).
**User sentence:** "We bought software and hired a priesthood to operate it."
**ORBIT counter:** plain ontology, explain-this-screen, guided first run, career/learning layer none of them offer.

### 2. "Pricing is opaque and renewals punish loyalty" — 11/12 (Oracle partly excepted: list fragments public, still steep)
No rate card: Kinaxis, o9, Blue Yonder, Manhattan, FourKites, Coupa, GEP, E2open, Anaplan. Documented renewal pain: Coupa 7–12% post-Thoma Bravo uplifts, 5–7% escalation clauses, "exploitive" (G2 Apr 2026); Anaplan post-Thoma Bravo r/FPandA frustration, workspace consumption unforecastable; E2open contact only on pricing; GEP premium/high fees; o9 maintenance "unaffordable at times"; project44 "more expensive side", steep for smaller ops; FourKites emerging-market pricing; SAP ROI justification.
**User sentence:** "We can't budget what we can't see, and leaving costs more than staying."
**ORBIT counter:** published pricing, no renewal ambush, export-your-data promise. (Only claim once true.)

### 3. "Implementation is long, SI-led, and year-one cost dwarfs licence" — 10/12
SAP ~7 mo implement / 16 mo ROI (G2 avg); Oracle lengthy/resource-intensive, services dominate year one; Kinaxis 6–18 mo (secondary); o9 12–24 mo at 2–3× licence (single secondary teardown — directional); Blue Yonder 9–36 mo by scope (prior intel estimates); Manhattan 9–18 mo first DC, services-heavy; Coupa 6 mo avg, 9–18 multi-module, year-one 50–150% over licence; GEP configuration time, bundled services; E2open long services-heavy; Anaplan 6–18 mo, services can exceed $1M. Visibility pair are faster but carrier onboarding stretches "go-live" into quarters.
**User sentence:** "The demo took an hour; the value took a year."
**ORBIT counter:** minutes-to-first-answer on own CSV; coexist-first, no rip-and-replace (see `migration-playbook.md`).

### 4. "Slow / buggy at real data volume" — 10/12
SAP Excel add-in lag; Oracle volume slowdown; Kinaxis heavy updates/workbook errors; o9 tenant hangs/slow loading; Blue Yonder filter/dashboard issues; project44 heavy view-switching; FourKites laggy search; GEP slow uploads/extracts/crashes; E2open freezes/restarts; Anaplan model degradation/workspace limits. (Manhattan/Coupa: less performance, more rigidity/support.)
**ORBIT counter:** client-side/in-browser tools are instant at demo scale — but be honest: ORBIT has not proven enterprise data volume. Claim speed of *comprehension*, not throughput supremacy.

### 5. "I don't trust the data / can't see how the number was made" — visibility + planning
FourKites stale/missing loads, silent carrier time edits; project44 conflicting milestones, inaccurate ETAs, no proactive accuracy work; Kinaxis inconsistent/not-real-time data (anecdote), opaque calculations; Anaplan undocumented contractor logic; E2open module inconsistency; SAP "garbage in, garbage out" with no guardrails; o9 bad ingestion → bad planning outcome.
**User sentence:** "The system is confident; I am not."
**ORBIT counter:** staleness badges, source labels, formula transparency, audit trail, sample-vs-real labelling. This is ORBIT's single most defensible differentiator.

### 6. "Reporting/analytics is paywalled, rigid, or custom-dev" — 8/12
Oracle OTBI/third-party reporting wall; Blue Yonder & Manhattan dashboards/portals = custom dev/BI; Anaplan NUX < BI, formatting/reporting weak; GEP cluttered non-intuitive reports, cross-module failures; Coupa advanced analytics separate SKU; project44 limited report customisation, unsaveable filters; FourKites thin dashboard insight; E2open reporting not class-leading, data-out hard.
**ORBIT counter:** reporting in the box, every view exportable, saved views/filters default.

### 7. "Support is slow, uneven, or sales-shaped" — 8/12
E2open harshest (Reddit via Alloy: "customer service sucks", months-long enhancement tickets); project44 slow/inconsistent (9–20 mentions by cut); Coupa slow tickets, Trustpilot 1.1 vs G2 4.2 split; FourKites slow responses, uneven product knowledge; Anaplan slow/formulaic, multi-tier escalation; o9 mixed; GEP varies by delivery centre (prior intel); Blue Yonder SaaS support lacks client docs; Oracle company-level support negativity (Trustpilot — not product-specific).
**ORBIT counter:** none credible at scale yet — do not claim superior support. Claim superior *self-serve comprehension* (docs in-product) instead.

### 8. "Rigid — process bends to software" — 7/12
SAP rigid schema (Reddit summary); Oracle multi-tenant customisation ceiling; Coupa rigid forms/approvals; GEP rigid workflows; E2open process-shape mismatch; Manhattan fixed workflows → SOP workarounds (secondary); Anaplan architecture lock-in (flexible to build, rigid to change once built badly).
**ORBIT counter:** configurable without code; honest limit — configurability ≠ deep custom logic.

### 9. "The weakest persona gets the worst experience" — periphery pain
FourKites drivers (app, permissions, 3–30 min resets); Coupa suppliers (onboarding/network invite); project44 carriers (clunky onboarding, no friendly instructions, churn); GEP suppliers (password/account friction in adjacent-suite reviews); SAP/Oracle new hires (codes, clicks).
**ORBIT counter:** design supplier/driver/requester flows first-class, no-install, link-based.

### 10. "Acquisition / ownership churn creates roadmap + commercial uncertainty"
Coupa & Anaplan (Thoma Bravo), E2open (WiseTech 2025 delist), Blue Yonder (JDA/Panasonic legacy codebases), GEP (SMART→Quantum rename confusion), Kinaxis (Maestro rebrand, CEO change Jan 2026 per secondary), Oracle/SAP estate gravity.
**ORBIT counter:** independence + transparent roadmap; weak moat, don't oversell.

### 11. "Planning, execution, visibility and spend don't meet" — category structure
Kinaxis/o9/Anaplan no execution; Manhattan/Blue Yonder execution-first; project44/FourKites visibility-only (need TMS); Coupa/GEP spend-only (direct procurement weak in Coupa, P2P weak in GEP — mirror flaws); E2open broad but fragmented, no WMS; SAP/Oracle broad but estate-bound.
**ORBIT counter:** one shell across plan/source/make/deliver/return — genuinely unusual; depth per module is the honest caveat.

### 12. "Excel is still where thinking happens" — the shadow competitor
SAP users live in the Excel add-in; Kinaxis grid imitates Excel without formula ownership; o9 ships an Excel plugin despite "eliminate spreadsheets" pitch; Anaplan Excel add-in criticised; S&OP survey 81.1% Excel/Sheets vs 5.1% dedicated platforms (164 practitioners, Nov 2025, secondary).
**ORBIT counter:** meet planners in CSV/Excel shape (Your Data), then earn the move — don't preach spreadsheet abolition.

## Sentiment splits worth knowing (don't average them away)
- **Coupa:** G2 4.2 (~569) / Capterra 4.0 (~131) / TrustRadius 7.4/10 (164) / Trustpilot 1.1 (133). Enterprise core happy; periphery/support angry.
- **Oracle:** G2 4.0 (88) vs TrustRadius ~3.0 (61, aggregation) vs company Trustpilot 1.2 (189). Product ≠ company sentiment.
- **GEP:** G2 4.3 (27, all 4–5★) / Capterra 4.6 (7) / Gartner 4.6 (391). No critical G2 review exists — curated-looking base.
- **Blue Yonder:** G2 WMS 4.2 (21) vs Gartner planning 4.5 (255, secondary). Different products/personas.
- **project44/FourKites:** high ratings (4.7/~700; 4.5/269) *with* data-trust cons — users value visibility and distrust its freshness simultaneously.
- **Anaplan:** 4.6 (~490) *with* licensing as top complaint — loved tool, resented commercials.
- **Thin-base warning:** o9 (19), Kinaxis (14), Manhattan (10), E2open (~5–25) — themes above lean on secondary sources for these; verify before quoting externally.

## Sources (verbatim, selection — full lists in competitor-flaws.md)
- https://www.g2.com/products/sap-integrated-business-planning/reviews?filters%5Bsentiment_snippet%5D=2269974&page=3&qs=pros-and-cons#reviews
- https://www.g2.com/products/project44/reviews?qs=pros-and-cons
- https://www.g2.com/products/fourkites/reviews?filters%5Bsentiment_snippet%5D=1954882&qs=pros-and-cons
- https://www.g2.com/products/o9-solutions/reviews?qs=pros-and-cons
- https://www.g2.com/products/gep-quantum-intelligence/reviews?filters%5Bsentiment_snippet%5D=2280704&qs=pros-and-cons
- https://marketintelligencetools.com/reviews/coupa/
- https://checkthat.ai/brands/anaplan/alternatives
- https://alloy.ai/e2open-review
- https://www.getaperture.co/blog/planning-tools-back-to-excel
- https://zapro.ai/pricing-guides/gep-smart-reviews/
