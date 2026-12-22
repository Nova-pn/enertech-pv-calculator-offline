import type { ProjectState } from '../types';
import type { Results } from '../engine/useResults';

export const QUOTE_STORAGE_KEY = 'enertech-quote-draft-v1';

export interface QuoteLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  source?: 'equipment' | 'manual';
}

export interface QuoteDraft {
  quoteNumber: string;
  date: string;
  validDays: number;
  clientName: string;
  clientContact: string;
  currency: 'XOF';
  lines: QuoteLine[];
  labour: number;
  transport: number;
  discount: number;
  taxRate: number;
}

export interface QuoteTotals {
  subtotal: number;
  beforeTax: number;
  tax: number;
  total: number;
}

export function calculateQuoteTotals(quote: QuoteDraft): QuoteTotals {
  const subtotal = quote.lines.reduce((sum, line) => sum + positive(line.quantity) * positive(line.unitPrice), 0);
  const beforeTax = Math.max(0, subtotal + positive(quote.labour) + positive(quote.transport) - positive(quote.discount));
  const tax = beforeTax * (positive(quote.taxRate) / 100);
  return { subtotal, beforeTax, tax, total: beforeTax + tax };
}

export function createQuoteFromProject(state: ProjectState, results: Results): QuoteDraft {
  const lines: QuoteLine[] = [];
  const add = (id: string, description: string, quantity: number) => {
    if (quantity > 0) lines.push({ id, description, quantity, unitPrice: 0, source: 'equipment' });
  };
  if (state.panneauChoisi) add('panel', `${state.panneauChoisi.manufacturer} ${state.panneauChoisi.model}`, results.dimensionnementPanneaux.nombrePanneaux);
  if (state.batterieChoisie) add('battery', `${state.batterieChoisie.manufacturer} ${state.batterieChoisie.model}`, Math.max(1, results.configBatterie.totalBatteries));
  if (state.onduleurChoisi) add('inverter', `${state.onduleurChoisi.manufacturer} ${state.onduleurChoisi.model}`, 1);
  if (state.regulateurChoisi) add('regulator', `${state.regulateurChoisi.manufacturer} ${state.regulateurChoisi.model}`, 1);
  if (state.cableChoisi) add('cable', `${state.cableChoisi.manufacturer} ${state.cableChoisi.model} (${state.cableChoisi.crossSectionMm2} mm²)`, 1);
  if (state.protectionChoisie) add('protection', `${state.protectionChoisie.manufacturer} ${state.protectionChoisie.model}`, 1);
  return {
    quoteNumber: `DEV-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}`,
    date: new Date().toISOString().slice(0, 10),
    validDays: 30,
    clientName: state.info.nomClient,
    clientContact: '',
    currency: 'XOF',
    lines,
    labour: 0,
    transport: 0,
    discount: 0,
    taxRate: 0,
  };
}

/** Remplace les équipements du dimensionnement sans perdre les lignes manuelles ni leurs prix. */
export function syncQuoteEquipmentLines(quote: QuoteDraft, state: ProjectState, results: Results): QuoteDraft {
  const ids = ['panel', 'battery', 'inverter', 'regulator', 'cable', 'protection'];
  const previous = new Map(quote.lines.filter((line) => line.source === 'equipment' || ids.includes(line.id)).map((line) => [line.id, line]));
  const equipment = createQuoteFromProject(state, results).lines.map((line) => ({ ...line, unitPrice: previous.get(line.id)?.unitPrice ?? line.unitPrice }));
  const manual = quote.lines.filter((line) => line.source === 'manual' || line.id.startsWith('manual-'));
  return { ...quote, clientName: quote.clientName || state.info.nomClient, lines: [...equipment, ...manual] };
}

export function loadQuoteDraft(): QuoteDraft | null {
  try {
    const raw = localStorage.getItem(QUOTE_STORAGE_KEY);
    return raw ? JSON.parse(raw) as QuoteDraft : null;
  } catch { return null; }
}

export function saveQuoteDraft(quote: QuoteDraft): void {
  localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(quote));
}

export function formatXof(value: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(value));
}

function positive(value: number): number { return Number.isFinite(value) && value > 0 ? value : 0; }
