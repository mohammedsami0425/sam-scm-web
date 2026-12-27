# User Experience Pain — what using the incumbents actually feels like

Researched 27 Dec 2026, public sources only. Companion to `competitor-flaws.md` (evidence + URLs there; key UX sources repeated here). Persona lens: planner, warehouse/transport operator, procurement requester/supplier, executive, admin/model-builder.

## The five UX taxes every incumbent charges

1. **Time-to-first-answer tax.** No trial, sales call, SI scoping, data modelling, training — months before a planner answers their first real question. Kinaxis/o9/Anaplan/SAP/Oracle/Blue Yonder/Manhattan implementations run 6–36 months by scope; even visibility (project44/FourKites) needs carrier onboarding before data is trustworthy; Coupa/GEP need supplier onboarding before spend flows.
2. **Vocabulary tax.** SAP planning areas/key figures, Kinaxis workbooks, o9 knowledge-graph hierarchies, Anaplan modules/lists/dimensions, Blue Yonder MOCA, Oracle FBDI/ADFDI/OTBI. Users must learn the vendor's ontology before doing their own job. G2 learning-curve mentions: SAP IBP 28 + difficult learning 21; o9 interface overwhelming (5 mentions, thin base); Kinaxis "not user-friendly… only know more if you are in the industry".
3. **Density tax.** Blue Yonder "messy and busy", "too much unnecessary information causing information overload"; project44 data-heavy interface overwhelming (12 mentions); GEP cluttered dashboards/reports; Manhattan dense for new users (secondary); Oracle heavy screens. Dense ≠ powerful to a new hire on shift.
4. **Trust tax.** FourKites stale/missing loads with no staleness sign; carriers silently editing times; project44 conflicting milestones/inaccurate ETAs with no proactive accuracy investigation; Kinaxis "data is not real time, or consistent" (one G2 review) and opaque calculation fields; E2open module-to-module inconsistency. Users build shadow Excel because they can't tell what's fresh or how a number was derived. Survey signal: 81.1% of 164 S&OP practitioners (54 countries, Nov 2025, via secondary source) still run S&OP in Excel/Sheets; dedicated planning platforms 5.1%.
5. **Change tax.** Every meaningful change needs a specialist: SAP consultant, Kinaxis admin, o9 implementor/mentor, Anaplan model builder, Blue Yonder MOCA developer, Manhattan SI, Oracle PaaS. Business users can *view*; they cannot *reshape*. Anaplan concurrency "blue box" literally blocks entry while processes run.

## Per-vendor UX, by persona

### SAP IBP / S/4HANA
- Planner: Excel add-in is the comfort blanket — and it lags/freezes on large planning areas during tight cycles. Crowded menus, fragmented planning views, memorised transaction codes ("challenging to remember all the codes… barrier").
- New hire: architecture concepts before planning concepts; 6–12 months to comfort (Reddit summary, sentiment only).
- Executive: ROI story hard; pricing justification is a recurring review theme.
- Sources: https://www.g2.com/products/sap-integrated-business-planning/reviews?page=7#reviews · https://www.trustmebro.reviews/p/sap-fe7c1d4d?list=6izvk3d1&i=28

### Oracle SCM Cloud
- Operator: lengthy transaction processes (receipt accounting/costing named), "lots of unnecessary button clicks", beginners find it complicated; some screens Redwood-modern, others heavy/dated.
- Analyst: reporting wall — custom views and third-party reporting are the pain; extract effort high.
- Admin: setup/customisation not straightforward; many setups to configure; supplier qualification "a lot manual"; PaaS to manage for customisation ("not entirely SaaS").
- Sources: https://www.g2.com/products/oracle-oracle-supply-chain-management-scm-cloud/reviews?filters%5Bnps_score%5D%5B0%5D=5&page=5 · https://www.selecthub.com/supply-chain-management-software/oracle-scm-cloud-vs-manhattan-supply-chain/

### Kinaxis Maestro
- Planner: grid looks like Excel (praised) but Excel commands/formula ownership don't transfer — "will not give you the functionalities that Excel can" (secondary quote); many buttons; weeks of learning curve; heavy/slow updates contradict "Rapid" branding for some users.
- Admin: workbook errors at data volume, opaque calculations, poor script logs, debugging via worksheet creation.
- Note honestly: r/supplychain quotes found are positive on scenario sandbox/alerts/UoM rotation. UX pain is onboarding/maintenance, not scenario power.
- Sources: https://www.g2.com/products/kinaxis/reviews · https://www.getaperture.co/blog/planning-tools-back-to-excel · https://marketintelligencetools.com/reviews/kinaxis/

### o9 Solutions
- Planner: extensive features overwhelm; navigation/filters awkward; slow views; persona views not simplistic enough; needs mentor.
- Non-developer: training required before productive use; knowledge base shallow.
- Admin/IT: tenant hangs stop work; data-source integration is expert work; dedicated IT for updates.
- Thin base (19 G2) — directional.
- Sources: https://www.g2.com/products/o9-solutions/reviews?qs=pros-and-cons

### Blue Yonder
- Warehouse/transport operator: messy/busy screens, TMS cluttered, filters unclear/non-functional, dashboards under-expose inventory, mobile web glitchy, ungrouped notification emails = junk mail.
- Planner: replenishment/forecasting over-engineered, information overload.
- Developer: MOCA proprietary language, months to proficiency; documentation severely lacking, features undocumented for years, dig through old-version docs.
- Sources: https://www.g2.com/products/blue-yonder-warehouse-management/reviews?qs=pros-and-cons · https://ledgersupply.com/review/blue-yonder/

### Manhattan Active WM
- Evidence thin (10 G2). Secondary: dense/dated for new users, reporting adequate not best, fixed workflows → SOP workarounds, external/KPI reporting needs custom dev. Do not over-claim; the UX story is *unverifiable publicly + consultant-mediated*.
- Sources: https://www.rfp.wiki/supply-chain-logistics-transportation/warehouse-management-systems/manhattan-associates-manhattan-active-wm/velostics

### project44
- Transport operator: data-heavy, overwhelming; heavy switching views/filters; unsaveable filter selections → repeat work daily; conflicting milestones; missing regional shipments.
- Carrier/vendor: onboarding clunky, instructions not carrier-friendly, churn = re-onboarding forever.
- Support seeker: slow, inconsistent, hard to understand.
- Counterweight: 4.7/5 across ~700 G2 — interface also praised as straightforward by many. Pain concentrates in data quality + onboarding, not basic navigation.
- Sources: https://www.g2.com/products/project44/reviews?qs=pros-and-cons · https://www.g2.com/products/project44/reviews?filters%5Bnps_score%5D%5B%5D=5&page=3

### FourKites
- Transport operator: stale/missing loads indistinguishable from live ones; slow order search; filters unfriendly/broken; reload to see loads; dashboard insight thin → manual vendor checks.
- Driver (the forgotten persona): app download difficulty, permissions, 3–30 min guided reset/restore for non-tech-savvy drivers; carrier fear/resistance.
- Customer-service user: discrepancies destroy internal buy-in.
- Sources: https://www.g2.com/products/fourkites/reviews?filters%5Bsentiment_snippet%5D=1954882&qs=pros-and-cons · https://www.g2.com/products/fourkites/reviews?page=8&qs=pros-and-cons

### Coupa
- Requester: dated/clunky vs modern intake; rigid forms/approvals; tedious PO receiving; edits invalidate orders; confusing invoice layout.
- Supplier: onboarding/network invitation painful — the persona with least power gets the worst UX, and Trustpilot (1.1/5) likely over-represents them vs G2 enterprise buyers (4.2/5).
- Admin: Risk/SIM learning curve; documentation criticised (prior intel); analytics paywalled as separate SKU.
- Sources: https://lightsource.ai/product/compare/coupa-vs-workday-strategic-sourcing · https://marketintelligencetools.com/reviews/coupa/ · https://scoutsaas.com/software/coupa

### GEP SMART / Quantum
- Procurement user: attractive UI, hard navigation; cluttered dashboards/reports; hard to find needed items; slow loading at volume; cross-module report failures; crashes on large extracts.
- Learner: training/study burden, learning materials underdeveloped.
- Thin/skewed base (27 G2 all 4–5★; 7 Capterra).
- Sources: https://www.g2.com/products/gep-quantum-intelligence/reviews?filters%5Bsentiment_snippet%5D=2280704&qs=pros-and-cons · https://zapro.ai/pricing-guides/gep-smart-reviews/

### E2open
- Operator: moving between acquired modules feels like different products; dated surfaces; freezes on historical search → restart; peak-hour slowness.
- Support seeker: worst theme — slow/no resolution, contact only on pricing (Reddit via Alloy, second-hand).
- Integrator: third-party tools needed; data extraction out is hard.
- Sources: https://alloy.ai/e2open-review · https://www.g2.com/products/e2open-global-trade-application-suite/reviews?source=search

### Anaplan
- Business user: dashboards less polished than BI; formatting/visualisation weak; row names not frozen (one review); complex/intimidating for new users.
- Model builder: formula editor/module config need specialist training; no formula test sandbox (requested); architecture mistakes punish later; workspace limits slow models; blue-box concurrency blocks entry.
- Executive/buyer: licensing nobody can track (24 complaints in secondary mining); cost rises as models grow.
- Sources: https://www.g2.com/products/anaplan/reviews?page=2&qs=pros-and-cons+ · https://www.1dea.io/products/anaplan · https://checkthat.ai/brands/anaplan/alternatives

## What "good" would feel like (ORBIT design implications, honest scope)
1. **First answer in minutes, labelled sample vs real** — attacks time-to-first-answer + trust taxes. (CSV→answer; never pretend sample is live.)
2. **Plain-language ontology** — Plan/Source/Make/Deliver/Return, explain-this-screen, formula transparency on every KPI. Attacks vocabulary + calculation-opacity (Kinaxis/Anaplan) pain.
3. **Staleness/confidence on every data point** — attacks FourKites/project44 trust flaw directly; incumbents show data, ORBIT should show data *age and source*.
4. **Change without a specialist** — sliders/scenarios a planner owns (War Room pattern), no model-builder ticket. Attacks change tax. Honest limit: scenario play ≠ optimisation engine.
5. **Supplier/driver-light flows** — no app-install, no 30-min walkthrough for the weakest persona. Attacks Coupa/FourKites periphery pain.
6. **Reporting built in, export always** — no analytics SKU, no OTBI wall, CSV out of everything. Attacks reporting tax + E2open data-out pain.
7. **Density discipline** — exception-first home (steal project44's), progressive disclosure, saveable filters/views (project44 users beg for this), frozen headers/labels (Anaplan complaint).
8. **No silent edits** — audit trail on manual changes (FourKites carrier-time flaw) as a visible feature.
