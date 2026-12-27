import {
  Home, MessageSquare, Radar, CalendarRange, TrendingUp, Calculator, Network, Database,
  Handshake, ShieldAlert, Factory, Cog, BadgeCheck, Wrench, Ship, Warehouse, ThermometerSnowflake,
  Undo2, Leaf, BarChart3, BookOpen, Briefcase, Wallet, FlaskConical, FileSpreadsheet, Swords, ShieldCheck, NotebookPen, Wand2,
} from 'lucide-react';

export type View =
  | 'home' | 'copilot' | 'control' | 'inventory' | 'procurement' | 'logistics' | 'warehouse'
  | 'sop' | 'analytics' | 'career' | 'knowledge'
  | 'demand' | 'mrp' | 'production' | 'quality' | 'maintenance' | 'returns' | 'sustainability'
  | 'risk' | 'finance' | 'masterdata' | 'network' | 'coldchain' | 'lab' | 'yourdata' | 'warroom' | 'trust' | 'journal' | 'migration';

export type Group = 'Command' | 'Plan' | 'Source' | 'Make' | 'Deliver' | 'Return' | 'Intelligence' | 'Concept Lab';
export const GROUPS: Group[] = ['Command', 'Plan', 'Source', 'Make', 'Deliver', 'Return', 'Intelligence', 'Concept Lab'];

export interface ModuleDef {
  id: View; label: string; icon: any; desc: string; group: Group; keywords: string;
}

export const MODULES: ModuleDef[] = [
  { id: 'home', label: 'Command Center', icon: Home, desc: 'Your personalised supply chain universe at a glance', group: 'Command', keywords: 'home dashboard overview kpi' },
  { id: 'warroom', label: 'War Room', icon: Swords, desc: 'Chaos Monkey, scenario comparator, bullwhip, ROI ticker', group: 'Command', keywords: 'chaos monkey war room scenario comparator bullwhip tariff fva abc xyz roi audit boardroom preset' },
  { id: 'control', label: 'Control Tower', icon: Radar, desc: 'Shipment risk board, exceptions, OTIF gauge', group: 'Command', keywords: 'exceptions otif shipments risk board' },
  { id: 'copilot', label: 'AI Copilot', icon: MessageSquare, desc: 'Expert chat + Notes Forge, history saved', group: 'Command', keywords: 'ai chat ask notes assistant' },

  { id: 'demand', label: 'Demand Planning', icon: TrendingUp, desc: 'Forecast accuracy, bias, FVA and signal quality', group: 'Plan', keywords: 'forecast mape bias wmape fva demand' },
  { id: 'sop', label: 'S&OP / IBP Studio', icon: CalendarRange, desc: 'Forecast + scenario simulator, gap verdicts', group: 'Plan', keywords: 'sop ibp scenario supply demand balance' },
  { id: 'inventory', label: 'Inventory Suite', icon: Calculator, desc: 'EOQ, safety stock, ABC, DIO, landed cost', group: 'Plan', keywords: 'eoq safety stock reorder abc dio fill rate landed cost' },
  { id: 'network', label: 'Network Design', icon: Network, desc: 'DC location scoring and footprint trade-offs', group: 'Plan', keywords: 'dc location warehouse network footprint scoring' },

  { id: 'procurement', label: 'Procurement Studio', icon: Handshake, desc: 'Supplier scorecard, should-cost, RFQ builder', group: 'Source', keywords: 'supplier scorecard should cost rfq sourcing' },
  { id: 'risk', label: 'Risk & Resilience', icon: ShieldAlert, desc: 'Supplier risk heatmap and mitigation plays', group: 'Source', keywords: 'risk heatmap resilience disruption supplier' },
  { id: 'finance', label: 'Supply Chain Finance', icon: Wallet, desc: 'Working capital and cash-to-cash cycle', group: 'Source', keywords: 'working capital cash to cash c2c dso dpo dio' },

  { id: 'mrp', label: 'Supply & MRP', icon: Factory, desc: 'BOM explosion, net requirements, planned orders', group: 'Make', keywords: 'mrp bom explosion net requirements planned order' },
  { id: 'production', label: 'Production / OEE', icon: Cog, desc: 'OEE, availability, performance, quality losses', group: 'Make', keywords: 'oee production availability performance quality losses' },
  { id: 'quality', label: 'Quality & CAPA', icon: BadgeCheck, desc: 'Defect PPM, DPMO and CAPA action board', group: 'Make', keywords: 'quality ppm dpmo capa defects sigma' },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench, desc: 'MTBF, MTTR, availability and spares criticality', group: 'Make', keywords: 'mtbf mttr maintenance reliability spares' },

  { id: 'logistics', label: 'Logistics & Trade', icon: Ship, desc: 'Incoterms, CBM/container, freight comparator', group: 'Deliver', keywords: 'incoterms freight container cbm customs trade' },
  { id: 'warehouse', label: 'Warehouse Studio', icon: Warehouse, desc: 'Slotting, capacity, pick productivity', group: 'Deliver', keywords: 'warehouse slotting capacity picking productivity' },
  { id: 'coldchain', label: 'Cold Chain', icon: ThermometerSnowflake, desc: 'Temperature excursion checker and stability budget', group: 'Deliver', keywords: 'cold chain temperature excursion pharma food' },

  { id: 'returns', label: 'Returns & Reverse', icon: Undo2, desc: 'RMA triage, disposition and recovery value', group: 'Return', keywords: 'returns reverse rma disposition refurbish' },
  { id: 'sustainability', label: 'Sustainability', icon: Leaf, desc: 'CO₂e calculator across Scope 3 categories', group: 'Return', keywords: 'co2 carbon scope 3 emissions sustainability esg' },

  { id: 'analytics', label: 'Analytics & Benchmarks', icon: BarChart3, desc: 'KPI dictionary + global benchmark bands', group: 'Intelligence', keywords: 'kpi benchmarks dictionary metrics' },
  { id: 'masterdata', label: 'Master Data', icon: Database, desc: 'Data quality score and golden-record health', group: 'Intelligence', keywords: 'master data quality golden record mdm duplicates' },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen, desc: 'Searchable SCM glossary, 40 terms', group: 'Intelligence', keywords: 'glossary terms definitions learn' },
  { id: 'career', label: 'Career Studio', icon: Briefcase, desc: 'Interview prep, email & resume polish', group: 'Intelligence', keywords: 'interview resume email career' },
  { id: 'migration', label: 'Migration Wizard', icon: Wand2, desc: 'SAP / Oracle / NetSuite / Excel import with auto column mapping', group: 'Intelligence', keywords: 'migration import sap oracle netsuite excel matnr menge erp csv mapping wizard onboard' },
  { id: 'yourdata', label: 'Your Data', icon: FileSpreadsheet, desc: 'Upload your SKU CSV — ABC, safety stock, landed cost live', group: 'Intelligence', keywords: 'csv upload your data sku spreadsheet abc safety stock landed papaparse' },
  { id: 'journal', label: 'Decision Journal', icon: NotebookPen, desc: 'Decisions, scenario branching, data-quality cockpit, audit export', group: 'Command', keywords: 'decision journal audit export scenario branching fork compare data quality governance' },
  { id: 'trust', label: 'Trust Center', icon: ShieldCheck, desc: 'Security, data handling and AI providers — stated as implemented', group: 'Intelligence', keywords: 'trust security privacy sso soc2 data ai providers compliance' },
  { id: 'lab', label: 'Concept Lab', icon: FlaskConical, desc: '50 concept mock-ups — pilot builds on your data', group: 'Concept Lab', keywords: 'innovation lab future ai twin autonomous carbon negotiation auction' },
];

export const moduleById = (id: View) => MODULES.find((m) => m.id === id)!;
