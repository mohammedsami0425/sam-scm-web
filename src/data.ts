export interface Incoterm {
  code: string;
  name: string;
  group: 'Any mode' | 'Sea & inland waterway';
  risk: string;
  sellerPays: string;
  buyerPays: string;
  watch: string;
}

export const INCOTERMS: Incoterm[] = [
  { code: 'EXW', name: 'Ex Works', group: 'Any mode', risk: 'At seller premises, goods placed at buyer disposal', sellerPays: 'Packing only', buyerPays: 'Loading, export clearance, all transport, import', watch: 'Buyer carries almost everything; risky if buyer cannot handle export formalities.' },
  { code: 'FCA', name: 'Free Carrier', group: 'Any mode', risk: 'When goods handed to buyer-nominated carrier', sellerPays: 'Export clearance, delivery to carrier', buyerPays: 'Main carriage, insurance, import', watch: 'Modern default for containerised trade; on-board B/L option available.' },
  { code: 'CPT', name: 'Carriage Paid To', group: 'Any mode', risk: 'At handover to first carrier', sellerPays: 'Carriage to named destination', buyerPays: 'Insurance, import clearance and duty', watch: 'Risk and cost split at different points — insure from origin.' },
  { code: 'CIP', name: 'Carriage & Insurance Paid To', group: 'Any mode', risk: 'At handover to first carrier', sellerPays: 'Carriage + all-risk insurance (ICC A) to destination', buyerPays: 'Import clearance and duty', watch: 'Higher insurance cover than CIF; good for manufactured goods.' },
  { code: 'DAP', name: 'Delivered At Place', group: 'Any mode', risk: 'At named place, ready for unloading', sellerPays: 'Transport to destination, export clearance', buyerPays: 'Unloading, import clearance and duty', watch: 'Buyer must clear import; delays at customs hit the buyer.' },
  { code: 'DPU', name: 'Delivered At Place Unloaded', group: 'Any mode', risk: 'After unloading at named place', sellerPays: 'Transport + unloading at destination', buyerPays: 'Import clearance and duty', watch: 'Only rule where seller unloads; ensure unloading facility exists.' },
  { code: 'DDP', name: 'Delivered Duty Paid', group: 'Any mode', risk: 'At named place, ready for unloading', sellerPays: 'Everything incl. import duty and taxes', buyerPays: 'Unloading only', watch: 'Maximum seller obligation; seller may need local tax registration.' },
  { code: 'FAS', name: 'Free Alongside Ship', group: 'Sea & inland waterway', risk: 'Alongside vessel at named port', sellerPays: 'Delivery alongside ship, export clearance', buyerPays: 'Loading, ocean freight, insurance, import', watch: 'Bulk cargo classic; not for containers.' },
  { code: 'FOB', name: 'Free On Board', group: 'Sea & inland waterway', risk: 'On board vessel at named port', sellerPays: 'Loading on board, export clearance', buyerPays: 'Ocean freight, insurance, import', watch: 'Most quoted, most misused — containers should be FCA.' },
  { code: 'CFR', name: 'Cost & Freight', group: 'Sea & inland waterway', risk: 'On board vessel at origin port', sellerPays: 'Ocean freight to destination port', buyerPays: 'Insurance, import clearance and duty', watch: 'Risk passes at origin even though seller pays freight.' },
  { code: 'CIF', name: 'Cost, Insurance & Freight', group: 'Sea & inland waterway', risk: 'On board vessel at origin port', sellerPays: 'Ocean freight + minimum insurance (ICC C)', buyerPays: 'Import clearance and duty', watch: 'Minimum cover only; top up insurance for valuable cargo.' },
];

export interface PolishTerm {
  pl: string;
  en: string;
  say: string;
  cat: string;
}

export const POLISH_TERMS: PolishTerm[] = [
  { pl: 'łańcuch dostaw', en: 'supply chain', say: 'wyne-tsukh dos-tav', cat: 'Core' },
  { pl: 'magazyn', en: 'warehouse', say: 'ma-GA-zin', cat: 'Warehouse' },
  { pl: 'zapas', en: 'inventory / stock', say: 'ZA-pas', cat: 'Inventory' },
  { pl: 'dostawa', en: 'delivery', say: 'dos-TA-va', cat: 'Logistics' },
  { pl: 'zamówienie', en: 'order', say: 'za-moo-VYE-nye', cat: 'Procurement' },
  { pl: 'dostawca', en: 'supplier', say: 'dos-TAV-tsa', cat: 'Procurement' },
  { pl: 'przewoźnik', en: 'carrier', say: 'pshe-VOZH-neek', cat: 'Logistics' },
  { pl: 'wysyłka', en: 'shipment / dispatch', say: 'vi-SHIW-ka', cat: 'Logistics' },
  { pl: 'przyjęcie towaru', en: 'goods receipt', say: 'PSHI-yehn-chye to-VA-roo', cat: 'Warehouse' },
  { pl: 'wydanie towaru', en: 'goods issue', say: 'vi-DA-nye to-VA-roo', cat: 'Warehouse' },
  { pl: 'faktura', en: 'invoice', say: 'fak-TOO-ra', cat: 'Finance' },
  { pl: 'cło', en: 'customs duty', say: 'tswo', cat: 'Customs' },
  { pl: 'odprawa celna', en: 'customs clearance', say: 'od-PRA-va TSEl-na', cat: 'Customs' },
  { pl: 'termin dostawy', en: 'delivery date / lead time', say: 'TER-meen dos-TA-vi', cat: 'Planning' },
  { pl: 'prognoza popytu', en: 'demand forecast', say: 'prog-NO-za po-PI-too', cat: 'Planning' },
  { pl: 'zapas bezpieczeństwa', en: 'safety stock', say: 'ZA-pas bez-pye-CHEN-stva', cat: 'Inventory' },
  { pl: 'punkt zamówienia', en: 'reorder point', say: 'poonkt za-moo-VYE-nya', cat: 'Inventory' },
  { pl: 'rotacja zapasów', en: 'inventory turnover', say: 'ro-TA-tsya za-PA-soov', cat: 'Inventory' },
  { pl: 'kompletacja', en: 'order picking', say: 'kom-ple-TA-tsya', cat: 'Warehouse' },
  { pl: 'paleta', en: 'pallet', say: 'pa-LE-ta', cat: 'Warehouse' },
  { pl: 'wózek widłowy', en: 'forklift', say: 'VOO-zek veed-WO-vi', cat: 'Warehouse' },
  { pl: 'transport drogowy', en: 'road transport', say: 'TRANS-port dro-GO-vi', cat: 'Logistics' },
  { pl: 'spedycja', en: 'freight forwarding', say: 'spe-DI-tsya', cat: 'Logistics' },
  { pl: 'zakupy', en: 'purchasing / procurement', say: 'za-KOO-pi', cat: 'Procurement' },
  { pl: 'umowa', en: 'contract', say: 'oo-MO-va', cat: 'Procurement' },
  { pl: 'cena', en: 'price', say: 'TSE-na', cat: 'Finance' },
  { pl: 'koszt', en: 'cost', say: 'kosht', cat: 'Finance' },
  { pl: 'opóźnienie', en: 'delay', say: 'o-poozh-NYE-nye', cat: 'Logistics' },
  { pl: 'brak towaru', en: 'stockout / shortage', say: 'brak to-VA-roo', cat: 'Inventory' },
  { pl: 'planowanie produkcji', en: 'production planning', say: 'pla-no-VA-nye pro-dook-TSI', cat: 'Planning' },
];
