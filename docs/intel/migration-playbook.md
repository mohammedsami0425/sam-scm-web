# Migration Playbook — from each incumbent to ORBIT, honestly

Researched/written 27 Dec 2026. Companion to `competitor-flaws.md`, `user-experience.md`, `feedback-themes.md`, `vulnerabilities.md`.

## The honest premise (read before any pitch)

ORBIT today is a fast, readable, one-shell SCM workspace (plan/source/make/deliver/return + intelligence, CSV "Your Data" in-browser, sample data labelled, AI copilot, scenario/War Room tools). It is **not** — yet — a replacement for an ERP system of record, a WMS driving automation, a TMS tendering freight, a carrier-visibility network, an optimisation solver at Kinaxis/o9 scale, or a source-to-pay network with payments/compliance. Any playbook claiming rip-and-replace of SAP/Oracle/Manhattan/Coupa in weeks is lying and will die in diligence.

**The easy migration is therefore coexist-first, wedge-first:**
1. **Land on the pain they already feel** (comprehension, trust, reporting, time-to-answer) — not on their core transaction engine.
2. **Data moves by export/CSV/API read-only first.** No write-back until value is proven and integration is contracted.
3. **Incumbent stays system of record** during pilot; ORBIT is the readable decision layer on top / beside it.
4. **Expand module by module** only where ORBIT depth is real; keep incumbent where depth is theirs.
5. **Exit is designed in:** full CSV export, no hostage data — the exact opposite of renewal-lock-in pain (Coupa/Anaplan/E2open themes).

### Universal 4-week pilot (all vendors)
- **Week 0 — contract/data check (2 days):** renewal date + uplift clause, data-export rights, API/export entitlements, who owns extracts. Never start a pilot that breaches licence terms; read-only exports the customer already pays for are the safe path.
- **Week 1 — extract & map:** customer exports 4 files (items/SKUs, inventory by location, open orders/POs, shipments or demand history — vendor-specific lists below). Map columns once to ORBIT CSV templates; label source + extract date on every view (staleness honesty).
- **Week 2 — parallel answers:** run 5 real questions the team asked last month (stockout risk, late PO impact, ETA exceptions, spend leakage…) in both incumbent and ORBIT; time-to-answer + comprehension check with a non-specialist user.
- **Week 3 — live rhythm:** daily/weekly refresh cadence (manual CSV → scheduled export → API, in that order); exception-first home; saved views per persona.
- **Week 4 — decision gate:** keep/expand/stop against pre-agreed metrics (time-to-answer, users active without specialist help, shadow-Excel reduction). If ORBIT doesn't win on comprehension/trust, stop — credibility is the asset.

### Universal risks
- Extract quality (SAP/Oracle/E2open "garbage in" — validate row counts, totals vs incumbent reports, date formats).
- Licence/export restrictions and renewal timing (pilot before renewal negotiation = leverage; after auto-renewal = sunk cost).
- Specialist gatekeeping (model builders/admins whose status depends on complexity — recruit them as champions, don't threaten them).
- Scope creep into transactions/payments/automation ORBIT shouldn't own yet.
- Security review: in-browser CSV processing is a privacy strength; document data flow plainly, sanitise exports (CSV formula injection — see `vulnerabilities.md`).

---

## 1. From SAP (IBP / S/4HANA)
- **Trigger pain:** planner comprehension, Excel add-in lag, consultant queue for every change, ROI/renewal pressure, NetWeaver estate patch burden.
- **Stays:** S/4HANA/ECC as ERP + IBP optimisation where it earns its keep.
- **Moves first:** S&OP reading room — demand/supply/inventory exceptions, scenario play for non-SAP-fluent executives, training/onboarding layer for new planners.
- **Extracts:** material master, inventory (plant/storage), open sales + purchase orders, forecast vs actuals, safety-stock parameters. Via existing reports/Excel add-in exports the customer already uses.
- **Pilot win:** executive answers "what breaks if demand +20%?" in ORBIT without a consultant-built planning view.
- **Don't promise:** IBP solver replacement, MRP execution, SAP integration certification.

## 2. From Oracle SCM Cloud / EBS
- **Trigger pain:** reporting wall (OTBI/third-party), customisation ceiling, module×seat cost stacking, EBS security/estate drag (CVE-2025-61882 extortion context for EBS holdouts).
- **Stays:** Fusion ERP/SCM transactions; EBS until its own migration.
- **Moves first:** cross-module reporting/exception layer Oracle users extract to Excel today; EBS teams get a modern read layer while planning Fusion exit.
- **Extracts:** items, on-hand, open POs/SOs, shipments, supplier list. FBDI/OTBI exports customer already runs.
- **Pilot win:** the weekly ops pack built in ORBIT in minutes vs manual extract-merge.
- **Don't promise:** Fusion transaction replacement, PaaS custom-logic parity.

## 3. From Kinaxis Maestro
- **Trigger pain:** specialist-admin bottleneck, workbook complexity, calculation opacity, new-planner onboarding, executive incomprehension. (Respect the strength: concurrent scenario power is real; r/supplychain praise found.)
- **Stays:** Kinaxis concurrent planning engine for complex networks.
- **Moves first:** executive scenario storytelling + planner training sandbox on exported snapshots; alert/exception reading for non-Kinaxis users (sales, finance, ops) who never get seats/training.
- **Extracts:** demand/supply/inventory/capacity snapshot, exception/alert list, scenario outputs.
- **Pilot win:** 10 non-specialist stakeholders self-serve answers previously queued to 2 admins.
- **Don't promise:** concurrent replanning parity, solver depth, RapidResponse model migration (model logic does not port — snapshots do).

## 4. From o9 Solutions
- **Trigger pain:** mentor/implementor dependency, overwhelming interface, ingestion fragility, maintenance cost, thin internal skills.
- **Stays:** o9 Digital Brain planning where SI-built model works.
- **Moves first:** persona-simple views o9 reviewers ask for; S&OP/IBP meeting layer; data-quality pre-checks on extracts before they poison o9 ingestion.
- **Extracts:** demand plan, supply plan, inventory, financial translation (revenue/margin by plan version).
- **Pilot win:** business users run the monthly IBP review from ORBIT views without o9 mentor present.
- **Don't promise:** knowledge-graph/optimisation parity, production-scheduling replacement.

## 5. From Blue Yonder
- **Trigger pain:** dense UI, MOCA change queue, documentation gaps, custom reporting, resilience anxiety post-Nov-2024 ransomware outage.
- **Stays:** WMS/TMS/planning execution, especially automation-linked flows.
- **Moves first:** readable ops dashboards (inventory, picks, exceptions) + offline/manual-fallback pack (exportable daily snapshot teams can run on if hosted env is down — the Morrisons/Starbucks lesson); new-hire training layer.
- **Extracts:** inventory by location/status, open orders/waves, inbound/outbound shipments, labour/productivity summaries.
- **Pilot win:** shift supervisors run huddle from ORBIT; fallback pack tested in a tabletop outage drill.
- **Don't promise:** WMS execution, slotting/labour-engine replacement, MOCA logic porting.

## 6. From Manhattan Active WM
- **Trigger pain:** reporting/custom-dev queue, dense UI for new users, services cost, opaque commercials. (Evidence thin — qualify pain in discovery, don't assert it.)
- **Stays:** Active WM execution, slotting, labour, automation integration.
- **Moves first:** KPI/client-reporting layer (the custom-dev item), multi-site comparison views, supervisor exception board.
- **Extracts:** inventory, order/fulfilment status, labour standards vs actuals, yard/dock appointments if used.
- **Pilot win:** client KPI pack without an SI ticket.
- **Don't promise:** WMS replacement, engineered-labour-standards parity, robotics orchestration.

## 7. From project44
- **Trigger pain:** carrier onboarding drag, inconsistent/conflicting tracking data, unsaveable filters, support inconsistency, cost for smaller ops.
- **Stays:** project44 carrier network + predictive ETA where coverage is strong. ORBIT has no carrier network — never imply otherwise.
- **Moves first:** trust layer on top of their feed — staleness/confidence badges, conflicting-milestone flags, saved exception views, carrier scorecards (on-time, update frequency, gap rate) from exported shipment history.
- **Extracts:** shipment list with milestones/ETAs, carrier, lane, promised vs actual.
- **Pilot win:** ops team stops arguing about which ETA to believe; bad carriers named with evidence for QBRs.
- **Don't promise:** tracking coverage, ETA prediction parity, carrier onboarding replacement.
- **Full-switch case:** only for small ops priced out of project44, using manual/carrier-portal updates in ORBIT — label coverage honestly as manual.

## 8. From FourKites
- **Trigger pain:** stale/missing loads without warning, silent carrier time edits, driver-app fragility, slow search, thin dashboards.
- **Stays:** FourKites tracking/dock-yard visibility where data flows.
- **Moves first:** integrity layer — last-update age on every load, manual-edit audit flags (from export history deltas), missing-load reconciliation vs TMS/ERP shipment list, vendor-interaction insight dashboard reviewers request.
- **Extracts:** loads with status/ETA/last-update, appointment/dock events, carrier/vendor.
- **Pilot win:** "which loads are lying to us?" answered daily; buy-in restored with visible freshness.
- **Don't promise:** GPS/driver tracking, geofencing, appointment automation parity.

## 9. From Coupa
- **Trigger pain:** rigid forms/approvals, supplier onboarding friction, dated intake UX, analytics paywall, renewal uplift (7–12% reported) — pilot *before* renewal for leverage.
- **Stays:** Coupa P2P transactions, invoicing, payments, supplier network, compliance. ORBIT must not touch payment execution.
- **Moves first:** spend/exception analytics (the separate-SKU pain), intake triage/front-door for requesters, supplier-performance reading room, direct-materials planning view Coupa is weak at (BOM/project buying context, read-only).
- **Extracts:** POs, invoices, suppliers, contracts/renewals, approval cycle times. Sanitise exports (CSV injection lesson).
- **Pilot win:** renewal negotiation armed with usage/spend evidence + a credible partial alternative for analytics/intake.
- **Don't promise:** source-to-pay replacement, supplier-network parity, tax/e-invoicing compliance.

## 10. From GEP SMART/Quantum
- **Trigger pain:** slow-at-volume, cluttered reports, rigid workflows, P2P depth, services bundling, rename/roadmap confusion.
- **Stays:** GEP sourcing/contracts/spend core + managed services where valued.
- **Moves first:** fast reporting layer on exported spend/contract data; P2P exception board (where GEP trails specialists); category/supplier scorecards.
- **Extracts:** spend by category/supplier, contracts + expiry, sourcing events, PO/invoice status.
- **Pilot win:** monthly procurement review without slow extracts/crashes.
- **Don't promise:** S2P suite replacement, MINERVA/AI classification parity, managed-services substitution.

## 11. From E2open
- **Trigger pain:** fragmented acquired-module UX, support delays, data-out difficulty, WiseTech transition uncertainty, mid-market value.
- **Stays:** trade/customs (Amber Road heritage), ocean (INTTRA), channel data (Zyme), partner network — deep moats.
- **Moves first:** unified reading layer across modules (one coherent UX over fragmented exports); support-escalation evidence pack (exception ageing); exit-readiness data inventory (prove what can be extracted, in what shape — de-risks any future move).
- **Extracts:** orders, shipments, inventory, trade/compliance status, partner list — per module actually used.
- **Pilot win:** one screen answering cross-module questions that today need 3 logins + a support ticket.
- **Don't promise:** customs filing, partner-network, multi-enterprise collaboration parity.

## 12. From Anaplan
- **Trigger pain:** model-builder queue, licensing opacity/escalation, dashboard/reporting weakness, workspace limits, contractor knowledge gaps.
- **Stays:** Anaplan connected-planning models that work (finance xP&A especially).
- **Moves first:** SCM-specific reading/scenario layer for ops users who don't speak Anaplan; boardroom scenario play; model-output audit views (inputs → outputs with formulas explained); training sandbox for new planners.
- **Extracts:** plan versions (demand/supply/inventory/finance), assumptions/drivers, variance vs actuals.
- **Pilot win:** ops leadership interrogates the plan without booking a model builder.
- **Don't promise:** Hyperblock modelling parity, finance consolidation, model-logic migration (outputs port, models don't).

## Commercial sequencing (all vendors)
1. **Free/cheap wedge pilot** on exports — no procurement battle, no SI.
2. **Paid team layer** once weekly rhythm + non-specialist users proven.
3. **Integration tier** (scheduled exports/API read, later write-back where safe) priced transparently — the anti-Coupa/Anaplan renewal story: published price, capped uplift, export guarantee in writing.
4. **Renewal-window expansion:** time module expansion to incumbent renewal; sell *partial* displacement (analytics, intake, reporting, training, trust layer) — credible, provable, referenceable. Full displacement only where incumbent is genuinely oversized for the customer (small ops on project44/FourKites/Coupa tiers, EBS holdouts, spreadsheet-stage teams).
5. **Never:** disparage with CVE/breach taunts (see `vulnerabilities.md` scope note), claim network/solver/WMS parity, or start write-back into systems of record without contracted integration + audit design.

## Success metrics to publish (once real)
Time-to-first-answer (pilot week 1), non-specialist active users, shadow-spreadsheet count before/after, exception ageing, renewal savings where partial displacement occurred. Label sample/pilot data as such — ORBIT's honesty brand is the migration weapon.
