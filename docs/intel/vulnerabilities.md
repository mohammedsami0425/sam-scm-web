# Vulnerabilities & Limitations — security, resilience, structural

Researched 27 Dec 2026, public sources only. **Scope honesty:** "vulnerabilities" here = (a) publicly reported CVEs/incidents, (b) resilience/single-point-of-failure exposure, (c) structural limitations users can't configure away. Absence of a public CVE ≠ secure; SaaS vendors patch server-side invisibly, and several vendors below have *no* meaningful public CVE record found — that is stated, not spun. Do not use this file to claim competitors are "insecure" in marketing; use it for risk-aware positioning and due-diligence questions.

## Summary table

| Vendor | Public CVE / incident found | Resilience exposure | Structural limitation |
|---|---|---|---|
| SAP | **Yes — exploited in wild, CISA KEV** (NetWeaver 2025) | On-prem/portal estates patch-lag | Estate lock-in, rigid schema, consultant tax |
| Oracle | **Yes — EBS zero-days exploited, extortion** (2025) | Internet-facing EBS; Fusion SaaS vendor-patched | Multi-tenant customisation ceiling |
| Kinaxis | None found in sources reviewed | Single shared planning model = single point of planning failure | No execution; specialist admins |
| o9 | None found | SI/mentor dependency; tenant hangs reported | No execution; ingestion fragility |
| Blue Yonder | **Yes — ransomware Nov 2024, customers down** | Managed-hosted env = customers wait on vendor | MOCA lock-in, legacy codebases, docs gap |
| Manhattan | None found (trust center exists) | Cloud DC execution dependency | Opaque pricing; thin public evidence |
| project44 | None found (routine maintenance notices only) | Carrier-data dependency; network gaps | Visibility only; data quality not in its control |
| FourKites | None found | Driver-phone tracking fragility | Visibility only; silent manual edits (integrity) |
| Coupa | **Yes — 2026 Supplier Portal CVEs** (SSRF/XSS/CSV injection) | Supplier network = attack surface; SaaS patch dependency | Rigid S2P; renewal economics; direct-procurement gap |
| GEP | None found | Services-bundled dependency | P2P depth; rename/roadmap confusion |
| E2open | None found | Acquired-module fragmentation; ownership transition | No WMS; support; data-out difficulty |
| Anaplan | None found | Model-architecture fragility; workspace limits | No execution; builder dependency; licensing opacity |

## 1. SAP — exploited NetWeaver flaws (estate risk, not IBP SaaS per se)
- CVE-2025-31324 (NetWeaver Visual Composer, CVSS 10.0): unauthenticated executable upload; emergency fix 24 Apr 2025; CISA KEV added 29 Apr 2025; exploitation reported, nation-state attribution assessed by EclecticIQ (secondary). Follow-on CVE-2025-42999 (9.1, deserialization), KEV 15 May 2025; chained exploit publicly shared.
- CVE-2025-42944 (AS Java RMI-P4, 10.0), CVE-2025-42922 (9.9), CVE-2025-42958 (9.1) patched Sep 2025; CVE-2025-42957 (S/4HANA, 9.9) reported exploited by SecurityBridge (secondary).
- CVE-2025-42884 (Enterprise Portal JNDI injection): SAP rated 6.5, researcher (Onapsis) 10.0 for full RCE chain; patched Nov 2025 (Note 3660969), CISA KEV Nov 2026 after exploitation attempts — a severity-scoring/patch-urgency lesson: medium-rated notes can hide critical chains, and patch lag >1 year left estates exposed.
- **Limitation read:** risk concentrates in self-hosted NetWeaver/portal estates around the SCM core. ORBIT angle: smaller attack surface / no portal estate — only if ORBIT's own security posture is documented; otherwise say nothing.
- Sources: https://www.rescana.com/post/critical-sap-netweaver-cvss-10-and-sap-s-4hana-vulnerabilities-apt-exploitation-and-urgent-patchi · https://secureline.in/case-studies/cve-2025-42884-sap-netweaver-portal-kev/ · https://runward.com.mx/sap-netweaver-cve-2025-42884-en.html

## 2. Oracle — EBS extortion campaign (legacy estate); Fusion different risk shape
- CVE-2025-61882 (EBS 12.2.3–12.2.14, CVSS 9.8): unauthenticated RCE via XSLT injection chain (SSRF + CRLF + BI Publisher); exploited since ~Jul/Aug 2025, Cl0p extortion campaign, exploit leaked publicly; Oracle Security Alert 4 Oct 2025; prerequisite Oct 2023 CPU.
- CVE-2025-61884 (7.5): unauthenticated sensitive-data access, Runtime UI/Configurator; emergency patch Oct 2025.
- **Limitation read:** Fusion SCM Cloud is vendor-patched SaaS — EBS CVEs do not indict Fusion. The vulnerability is *estate drag*: customers who can't leave EBS carry internet-facing RCE risk. ORBIT angle: migration/coexistence for EBS-trapped SCM teams (see playbook), never "Oracle Cloud is vulnerable".
- Sources: https://www.sonicwall.com/blog/oracle-e-business-suite-under-siege-active-exploitation-of-dual-zero-days · https://www.bleepingcomputer.com/news/security/oracle-releases-emergency-patch-for-new-e-business-suite-flaw/ · https://www.attackiq.com/2025/10/09/response-to-cve-2025-61882/ · https://its.ny.gov/2025-093

## 3. Kinaxis — no public CVE found; concentration risk
- One secondary review states "No known vulnerabilities found in the sources reviewed… No public vulnerabilities; runs enterprise security program" (shouldiuse.io, Oct 2026). Thin evidence either way.
- Structural: single in-memory model across demand/supply/inventory/capacity = brilliant concurrency, single point of planning failure; exit = multi-module migration; dedicated admins = key-person risk; calculation opacity = audit risk.
- Source: https://shouldiuse.io/r/kinaxis · https://marketintelligencetools.com/reviews/kinaxis/

## 4. o9 — no public CVE found; dependency risk
- No CVE/incident surfaced in searches. Reported tenant hangs/slow loading = availability annoyance, not security.
- Structural: outcomes depend on implementor quality + data ingestion correctness; mentor/IT dependency; knowledge-graph skills scarcity = key-person/SI lock-in.
- Sources: https://www.g2.com/products/o9-solutions/reviews?qs=pros-and-cons

## 5. Blue Yonder — ransomware outage Nov 2024 (resilience case study)
- 21 Nov 2024: ransomware disrupted managed-services hosted environment. Starbucks (~11,000 North American stores: scheduling/pay manual), Morrisons (fresh-produce warehouse on backup systems), Sainsbury's, BIC reportedly affected; customers themselves not breached — vendor hosting was the failure point. Termite group claimed 680 GB stolen (databases, emails, 200K+ insurance documents) — attacker claim, treat as unverified quantity. Starbucks platform back ~11 Dec (20 days); Morrisons normal ~6 Dec. Blue Yonder said Azure public-cloud env showed no suspicious activity; initial access never published; denied Cleo link Dec 2024.
- **Limitation read:** managed-hosted = customer cannot restore own backup, waits on vendor, at peak season. ORBIT angle: offline/client-side continuity, exportable data, manual-fallback design — a resilience story, not a "they got hacked" taunt.
- Sources: https://www.darkreading.com/cyberattacks-data-breaches/ransomware-attack-blue-yonder-starbucks-supermarkets?_mc=NL_DR_EDT_DR_weekly_20241127&cid=NL_DR_EDT_DR_weekly_20241127&sp_aid=127015&elq_cid=47478090&sp_eh=4aa0b4874f247fd42f0f6653d69609b74102614f620a1e4d5b52ebc8d929f2e3&sp_eh=4aa0b4874f247fd42f0f6653d69609b74102614f620a1e4d5b52ebc8d929f2e3&utm_source=eloqua&utm_medium=email&utm_campaign=DR_NL_Dark%20Reading%20Weekly_11.27.24&sp_cid=55978&utm_content=DR_NL_Dark%20Reading%20Weekly_11.27.24 · https://www.itpro.com/security/cyber-attacks/blue-yonder-ransomware-attack-disrupts-grocery-retail-and-hospitality-firms · https://attackgraph.io/incident/2024-11-vendor-blue-yonder/

## 6. Manhattan — no public CVE/incident found
- Searches surfaced a trust center (annual audits, pen testing, DR plan, bug bounty/disclosure per its summary, updated Mar 2026) and generic risk-factor language; no breach/CVE. Evidence thin overall (see flaws file).
- Structural: DC execution dependency on cloud WMS; opaque commercials; consultant concentration.
- Source: https://trustcenter.manh.com/

## 7. project44 — no CVE found; data-integrity dependency
- Only routine carrier-maintenance/status notices surfaced. Risk is not breach, it's *truth*: carrier/regional data gaps, conflicting milestones, ETA inaccuracy, webhook/API inconsistency (prior intel), onboarding churn. A visibility layer is only as honest as its weakest carrier feed — and users report no proactive accuracy investigation.
- Structural: no booking/execution core (needs TMS/ERP); network coverage uneven (regional ocean/Asia, UK ports).
- Sources: https://www.g2.com/products/project44/reviews?qs=pros-and-cons

## 8. FourKites — no CVE found; integrity + fragility flaws
- Silent manual time edits by carriers with no change record = data-integrity vulnerability by design (audit failure), even if not a CVE.
- Driver-phone tracking: permissions/app fragility, reset burden, carrier resistance = coverage holes exactly where freight is messiest.
- Stale data without staleness indicator = decision risk (users act on dead data confidently).
- Sources: https://www.g2.com/products/fourkites/reviews?filters%5Bsentiment_snippet%5D=1954882&qs=pros-and-cons

## 9. Coupa — 2026 Supplier Portal CVEs (SaaS patch dependency)
- CVE-2026-111036 (CVSS 4.0: 8.4 High): SSRF in Supplier Portal document conversion (Contracts > Templates, Aspose.Words DOCX→PDF external-resource handling); potential disclosure of config/system files, credentials, env vars, internal endpoints. Not known-exploited in sources.
- CVE-2026-111038 (7.3 High): CSV formula injection in Supplier Portal export (Tenders data unsanitised) — exported spreadsheets can execute formulas on open. No exploitation reported; EPSS <1%.
- CVE-2026-111037 (5.1 Medium): reflected XSS in Tenders module (`list_item_function` in JS event-handler context); low-privileged attacker, victim interaction.
- CVE-2026-111040: persistent HTML injection via TinyMCE editable fields (5.1, per OpenCVE listing).
- Note conflict: one vendor-risk page (Aug 2026 review) found "no platform specific CVE" — the Nov 2026 CVE batch postdates it. Multi-tenant SaaS = customers cannot self-patch; supplier portal = large external attack surface holding banking/payment data.
- **ORBIT lesson (apply to self):** CSV export must neutralise formula injection (`= + - @` prefixing) — ORBIT is CSV-centric; this is a direct build requirement, not just competitor intel.
- Sources: https://app.opencve.io/cve/?vendor=coupa · https://hol.org/guard/security/cves/CVE-2026-111036-multiple-vulnerabilities-in-coupas-total-spend · https://veriom.io/cves/CVE-2026-111038 · https://cve.zaage.it/CVE-2026-111037 · https://softtech-reviews.com/risk-profile/coupa

## 10. GEP — no public CVE found
- No breach/CVE surfaced. Structural: services bundling (data + people dependency), P2P depth, slow-at-volume/crashes (availability), SMART→Quantum rename confusion (procurement/roadmap risk), thin independent review base = diligence risk.
- Sources: https://zapro.ai/pricing-guides/gep-smart-reviews/

## 11. E2open — no public CVE found; fragmentation risk
- No CVE/incident surfaced. Structural: 12+ acquired modules, inconsistent UX/data model, uneven module maturity = uneven patching/support surface (inference — label as such); WiseTech transition roadmap/packaging uncertainty; data-out difficulty = exit risk; support delays = incident-response risk in operations.
- Sources: https://www.techvendorindex.com/software/supply-chain-management/e2open/ · https://alloy.ai/e2open-review

## 12. Anaplan — no public CVE found; model fragility
- No CVE/incident surfaced. Structural: architecture mistakes degrade performance/security of logic over time; contractor-built undocumented models = audit/key-person risk; workspace limits; concurrency blocking; licensing opacity = budget risk; no execution system = integration surface elsewhere.
- Sources: https://checkthat.ai/brands/anaplan/alternatives · https://www.1dea.io/products/anaplan

## Cross-cutting limitations ORBIT must not repeat
1. CSV formula injection on export (Coupa CVE-2026-111038 pattern) — sanitise every export.
2. Silent edits (FourKites) — audit trail + change visibility everywhere.
3. Stale data presented as live (FourKites/project44) — age/source/confidence labels.
4. Opaque calculations (Kinaxis/Anaplan) — formula transparency, explain-this-number.
5. Hosted single point of failure (Blue Yonder) — offline/client-side fallback, full data export, no hostage data.
6. Severity understatement / patch lag (SAP CVE-2025-42884) — honest severity, fast patching, public status.
7. Supplier/driver portal attack surface (Coupa) — least-privilege external access, XSS/SSRF hygiene on uploads/conversions.
8. Key-person priesthood (all) — documentation in-product; a new hire productive without a certified specialist.

## Due-diligence questions this file justifies asking any vendor (incl. ORBIT)
Patch SLA + severity policy? Data export completeness + exit test? Audit trail on manual edits? Staleness signalling? Offline/manual fallback during vendor outage? External-portal pen-test scope? Sub-processor/hosting concentration? Renewal cap in writing?
