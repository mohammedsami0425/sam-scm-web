// Sample / demo datasets — clearly labelled in the UI. Replace with live feeds in production.

export const TICKER = [
  'Shanghai → Rotterdam 40ft spot $2,140 ▼3.2%',
  'Brent crude $82.4 ▲0.8%',
  'Drewry WCI composite 2,184 ▼1.6%',
  'Air freight PVG→FRA $4.62/kg ▲2.1%',
  'EU ETS carbon €71/t ▲1.4%',
  'US diesel $3.86/gal ▼0.5%',
  'Copper $9,412/t ▲1.1%',
  'Baltic Dry Index 1,742 ▲2.4%',
  'EUR/USD 1.084 ▲0.2%',
  'Semiconductor lead times 14.2 wks ▼0.6',
];

export interface Shipment {
  id: string; lane: string; mode: string; eta: string; status: 'On track' | 'At risk' | 'Delayed';
  risk: number; value: string; issue: string;
}
export const SHIPMENTS: Shipment[] = [
  { id: 'SHP-88412', lane: 'Shenzhen → Hamburg', mode: 'Ocean FCL', eta: 'Jan 06', status: 'At risk', risk: 72, value: '$412k', issue: 'Port congestion +4d' },
  { id: 'SHP-88409', lane: 'Chennai → Jebel Ali', mode: 'Ocean LCL', eta: 'Jan 03', status: 'On track', risk: 18, value: '$96k', issue: '—' },
  { id: 'SHP-88397', lane: 'Frankfurt → Chicago', mode: 'Air', eta: 'Dec 29', status: 'On track', risk: 11, value: '$1.2M', issue: '—' },
  { id: 'SHP-88391', lane: 'Guadalajara → Dallas', mode: 'Road FTL', eta: 'Dec 30', status: 'Delayed', risk: 88, value: '$240k', issue: 'Border inspection hold' },
  { id: 'SHP-88388', lane: 'Busan → Long Beach', mode: 'Ocean FCL', eta: 'Jan 09', status: 'At risk', risk: 64, value: '$530k', issue: 'Blank sailing risk' },
  { id: 'SHP-88380', lane: 'Warsaw → Lyon', mode: 'Road LTL', eta: 'Dec 31', status: 'On track', risk: 22, value: '$58k', issue: '—' },
  { id: 'SHP-88374', lane: 'Ho Chi Minh → Rotterdam', mode: 'Ocean FCL', eta: 'Jan 12', status: 'At risk', risk: 57, value: '$365k', issue: 'Transshipment dwell' },
  { id: 'SHP-88369', lane: 'Toronto → Atlanta', mode: 'Rail intermodal', eta: 'Jan 02', status: 'On track', risk: 15, value: '$174k', issue: '—' },
];

export const EXCEPTIONS = [
  { id: 'EX-221', title: 'Safety stock breach — SKU A-1042', detail: 'Cover 6 days vs 14-day lead time. Expedite or split order.', severity: 'High' },
  { id: 'EX-220', title: 'Supplier OTIF drop — NordWerk GmbH', detail: 'OTIF 81% this month vs 94% target. Review open POs.', severity: 'High' },
  { id: 'EX-219', title: 'Customs document mismatch', detail: 'HS code on invoice ≠ packing list for SHP-88412.', severity: 'Medium' },
  { id: 'EX-218', title: 'Warehouse capacity 91%', detail: 'Zone C near full ahead of January inbound wave.', severity: 'Medium' },
  { id: 'EX-217', title: 'Forecast bias +12% — Category Home', detail: '3 consecutive months over-forecast. Adjust baseline.', severity: 'Low' },
];

export const SUPPLIERS = [
  { name: 'NordWerk GmbH', country: 'Germany', category: 'Machined parts', quality: 92, delivery: 81, cost: 74, service: 85, risk: 30 },
  { name: 'Shenzhen Brightron', country: 'China', category: 'Electronics', quality: 88, delivery: 90, cost: 93, service: 79, risk: 55 },
  { name: 'Apex Polymers Inc', country: 'USA', category: 'Resins', quality: 95, delivery: 93, cost: 68, service: 90, risk: 22 },
  { name: 'Deccan Castings', country: 'India', category: 'Castings', quality: 84, delivery: 86, cost: 91, service: 82, risk: 40 },
  { name: 'Vistula Packaging', country: 'Poland', category: 'Packaging', quality: 90, delivery: 95, cost: 84, service: 88, risk: 18 },
];

export const KPI_DICT = [
  { kpi: 'OTIF', def: 'On-Time In-Full: % orders delivered on promised date with complete quantity.', formula: 'Orders OTIF ÷ total orders', target: '≥ 95%', area: 'Service' },
  { kpi: 'Fill Rate', def: 'Share of demand met from available stock without backorder.', formula: 'Units filled ÷ units demanded', target: '≥ 97%', area: 'Service' },
  { kpi: 'DIO', def: 'Days Inventory Outstanding: days of COGS held in stock.', formula: 'Avg inventory ÷ COGS × 365', target: 'Industry-specific', area: 'Inventory' },
  { kpi: 'Inventory Turns', def: 'How many times inventory is sold and replaced per year.', formula: 'COGS ÷ avg inventory', target: 'Higher is leaner', area: 'Inventory' },
  { kpi: 'Cash-to-Cash Cycle', def: 'Days between paying suppliers and collecting from customers.', formula: 'DIO + DSO − DPO', target: 'Lower / negative best', area: 'Finance' },
  { kpi: 'Forecast Accuracy (MAPE)', def: 'Mean absolute percentage error of demand forecast.', formula: 'Σ|actual−forecast| ÷ Σactual', target: '≤ 20% SKU level', area: 'Planning' },
  { kpi: 'Perfect Order Rate', def: 'Orders delivered on time, complete, damage-free, correct docs.', formula: 'Perfect orders ÷ total orders', target: '≥ 90%', area: 'Service' },
  { kpi: 'Cost to Serve', def: 'Total supply chain cost per unit/order/customer.', formula: 'SC cost ÷ units shipped', target: 'Trending down', area: 'Finance' },
  { kpi: 'Supplier OTIF', def: 'Supplier deliveries on time and in full vs PO promise.', formula: 'OTIF POs ÷ total POs', target: '≥ 94%', area: 'Procurement' },
  { kpi: 'PPV', def: 'Purchase Price Variance vs standard/should-cost.', formula: '(Actual − standard) × qty', target: '≤ 0 favourable', area: 'Procurement' },
  { kpi: 'Dock-to-Stock', def: 'Hours from goods arrival to available-for-pick.', formula: 'Avg receipt→putaway time', target: '≤ 24h', area: 'Warehouse' },
  { kpi: 'Pick Accuracy', def: 'Order lines picked without error.', formula: 'Correct lines ÷ total lines', target: '≥ 99.8%', area: 'Warehouse' },
  { kpi: 'Freight Cost per Unit', def: 'Transport spend normalised by shipped volume.', formula: 'Freight spend ÷ units', target: 'Trending down', area: 'Logistics' },
  { kpi: 'Lead Time Variability', def: 'Std deviation of actual vs planned lead time.', formula: 'σ(actual lead times)', target: 'Lower = less buffer', area: 'Planning' },
  { kpi: 'SLOB', def: 'Slow-moving & obsolete stock as % of inventory value.', formula: 'SLOB value ÷ inventory value', target: '≤ 5%', area: 'Inventory' },
  { kpi: 'CO₂ per Shipment', def: 'Scope 3 transport emissions per shipment/tonne-km.', formula: 't-km × emission factor', target: 'Trending down', area: 'Sustainability' },
];

export const BENCHMARKS = [
  { metric: 'OTIF %', p25: 88, median: 93, p75: 97, unit: '%' },
  { metric: 'Fill rate %', p25: 92, median: 96, p75: 98.5, unit: '%' },
  { metric: 'DIO (days)', p25: 78, median: 55, p75: 38, unit: 'd' },
  { metric: 'Forecast MAPE %', p25: 34, median: 24, p75: 16, unit: '%' },
  { metric: 'Pick accuracy %', p25: 99.2, median: 99.7, p75: 99.95, unit: '%' },
  { metric: 'Supplier OTIF %', p25: 85, median: 91, p75: 96, unit: '%' },
];

export const GLOSSARY: { term: string; cat: string; def: string }[] = [
  { term: 'ABC Analysis', cat: 'Inventory', def: 'Classify SKUs by annual consumption value: A ≈ top 70% value, B next 20%, C last 10%. Control intensity follows class.' },
  { term: 'ATP', cat: 'Planning', def: 'Available-to-Promise: uncommitted inventory + planned receipts you can promise to new orders.' },
  { term: 'Backorder', cat: 'Service', def: 'Customer order accepted but not fulfilled from stock; waits for replenishment.' },
  { term: 'Bill of Lading (B/L)', cat: 'Trade', def: 'Carrier-issued document: receipt of goods, contract of carriage, and (if negotiable) title to goods.' },
  { term: 'Bullwhip Effect', cat: 'Planning', def: 'Demand variability amplifies upstream as each echelon orders on distorted signals.' },
  { term: 'CBM', cat: 'Logistics', def: 'Cubic metre — volumetric measure for freight; carriers charge max(actual, volumetric weight).' },
  { term: 'Control Tower', cat: 'Visibility', def: 'Central hub monitoring end-to-end flows, exceptions and decisions across the network.' },
  { term: 'Cross-Docking', cat: 'Warehouse', def: 'Inbound goods flow directly to outbound with minimal/no storage.' },
  { term: 'Cycle Counting', cat: 'Inventory', def: 'Continuous partial stock counts by class instead of one annual wall-to-wall count.' },
  { term: 'Demand Sensing', cat: 'Planning', def: 'Short-horizon forecast using near-real-time signals (POS, orders, weather, events).' },
  { term: 'DIO / DSO / DPO', cat: 'Finance', def: 'Days inventory outstanding / sales outstanding / payables outstanding — the cash-to-cash building blocks.' },
  { term: 'Drop Shipping', cat: 'Fulfilment', def: 'Supplier ships directly to end customer; seller holds no stock.' },
  { term: 'EOQ', cat: 'Inventory', def: 'Economic Order Quantity √(2DS/H): order size minimising ordering + holding cost.' },
  { term: 'FCL / LCL', cat: 'Logistics', def: 'Full / Less than Container Load.' },
  { term: 'FEFO / FIFO', cat: 'Warehouse', def: 'First-Expired-First-Out / First-In-First-Out issuing rules.' },
  { term: 'Freight Forwarder', cat: 'Logistics', def: 'Intermediary arranging international transport, consolidation and documentation.' },
  { term: 'HS Code', cat: 'Trade', def: 'Harmonized System commodity classification used for customs duty worldwide.' },
  { term: 'Incoterms® 2020', cat: 'Trade', def: 'ICC rules defining delivery point, cost and risk split between seller and buyer.' },
  { term: 'Kanban', cat: 'Lean', def: 'Pull signal (card/bin) triggering replenishment only on consumption.' },
  { term: 'Landed Cost', cat: 'Finance', def: 'Total cost to door: product + freight + insurance + duty + clearance + handling.' },
  { term: 'Lead Time', cat: 'Planning', def: 'Elapsed time from order placement to goods available for use/sale.' },
  { term: 'MOQ', cat: 'Procurement', def: 'Minimum Order Quantity a supplier will accept per order/SKU.' },
  { term: 'MRP', cat: 'Planning', def: 'Material Requirements Planning: explodes demand through BOMs into planned orders.' },
  { term: 'OTIF', cat: 'Service', def: 'On-Time In-Full delivery performance.' },
  { term: 'Pallet / TEU / FEU', cat: 'Logistics', def: 'TEU = 20ft container equivalent; FEU = 40ft.' },
  { term: 'Perfect Order', cat: 'Service', def: 'On time, complete, damage-free, correct invoice/documents.' },
  { term: 'Reorder Point', cat: 'Inventory', def: 'Stock level triggering replenishment: demand during lead time + safety stock.' },
  { term: 'RFQ / RFP / RFI', cat: 'Procurement', def: 'Request for Quotation / Proposal / Information — structured sourcing events.' },
  { term: 'Safety Stock', cat: 'Inventory', def: 'Buffer against demand and lead-time variability at a target service level.' },
  { term: 'S&OP / IBP', cat: 'Planning', def: 'Sales & Operations Planning / Integrated Business Planning: monthly demand-supply-financial balancing.' },
  { term: 'Should-Cost', cat: 'Procurement', def: 'Bottom-up estimate of fair price: materials + conversion + overhead + margin.' },
  { term: 'Slotting', cat: 'Warehouse', def: 'Assigning SKUs to locations by velocity/ergonomics to minimise travel.' },
  { term: 'SLOB', cat: 'Inventory', def: 'Slow-moving and obsolete inventory.' },
  { term: 'SRM', cat: 'Procurement', def: 'Supplier Relationship Management: segmentation, performance, development.' },
  { term: 'TCO', cat: 'Procurement', def: 'Total Cost of Ownership beyond price: quality, logistics, risk, lifecycle.' },
  { term: 'VMI', cat: 'Inventory', def: 'Vendor-Managed Inventory: supplier monitors and replenishes customer stock.' },
  { term: 'WMS / TMS / ERP', cat: 'Systems', def: 'Warehouse / Transport Management System; Enterprise Resource Planning.' },
  { term: '3PL / 4PL', cat: 'Logistics', def: 'Third-party logistics provider; 4PL orchestrates multiple 3PLs.' },
  { term: 'Z Score (service)', cat: 'Inventory', def: 'Standard-normal factor for cycle service level: 95% → 1.65, 99% → 2.33.' },
  { term: 'Blank Sailing', cat: 'Logistics', def: 'Carrier cancels a scheduled vessel call, rolling cargo to next sailing.' },
];

export const FORECAST = [
  { month: 'Jul', actual: 412, forecast: 398 }, { month: 'Aug', actual: 438, forecast: 425 },
  { month: 'Sep', actual: 461, forecast: 452 }, { month: 'Oct', actual: 505, forecast: 489 },
  { month: 'Nov', actual: 548, forecast: 530 }, { month: 'Dec', actual: 521, forecast: 545 },
  { month: 'Jan', actual: null, forecast: 498 }, { month: 'Feb', actual: null, forecast: 512 },
  { month: 'Mar', actual: null, forecast: 545 }, { month: 'Apr', actual: null, forecast: 571 },
];
