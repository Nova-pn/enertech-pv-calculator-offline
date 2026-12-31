import type { ProjectState } from '../types';
import type { Results } from '../engine/useResults';

export const QUOTE_STORAGE_KEY = 'enertech-quote-draft-v1';

export const CURRENCY_OPTIONS = [
  { code: 'XOF', label: 'Franc CFA BCEAO', symbol: 'FCFA' },
  { code: 'XAF', label: 'Franc CFA BEAC', symbol: 'FCFA' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'USD', label: 'Dollar américain', symbol: '$' },
  { code: 'GBP', label: 'Livre sterling', symbol: '£' },
  { code: 'CAD', label: 'Dollar canadien', symbol: 'CA$' },
  { code: 'AUD', label: 'Dollar australien', symbol: 'A$' },
  { code: 'CHF', label: 'Franc suisse', symbol: 'CHF' },
  { code: 'MAD', label: 'Dirham marocain', symbol: 'MAD' },
  { code: 'DZD', label: 'Dinar algérien', symbol: 'DZD' },
  { code: 'TND', label: 'Dinar tunisien', symbol: 'TND' },
  { code: 'NGN', label: 'Naira nigérian', symbol: '₦' },
  { code: 'GHS', label: 'Cedi ghanéen', symbol: 'GH₵' },
  { code: 'KES', label: 'Shilling kényan', symbol: 'KES' },
  { code: 'TZS', label: 'Shilling tanzanien', symbol: 'TZS' },
  { code: 'UGX', label: 'Shilling ougandais', symbol: 'UGX' },
  { code: 'ZAR', label: 'Rand sud-africain', symbol: 'R' },
  { code: 'BRL', label: 'Real brésilien', symbol: 'R$' },
  { code: 'CNY', label: 'Yuan chinois', symbol: '元' },
  { code: 'INR', label: 'Roupie indienne', symbol: '₹' },
  { code: 'JPY', label: 'Yen japonais', symbol: '¥' },
  { code: 'AED', label: 'Dirham des Émirats arabes unis', symbol: 'AED' },
  { code: 'SAR', label: 'Riyal saoudien', symbol: 'SAR' },
] as const;

export type CurrencyCode = typeof CURRENCY_OPTIONS[number]['code'];

const CURRENCY_BY_REGION: Record<string, CurrencyCode> = {
  BJ: 'XOF', BF: 'XOF', CI: 'XOF', GW: 'XOF', ML: 'XOF', NE: 'XOF', SN: 'XOF', TG: 'XOF',
  CM: 'XAF', CF: 'XAF', CG: 'XAF', GA: 'XAF', GQ: 'XAF', TD: 'XAF',
  FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', PT: 'EUR', BE: 'EUR', NL: 'EUR', LU: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR',
  US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', CH: 'CHF', MA: 'MAD', DZ: 'DZD', TN: 'TND', NG: 'NGN', GH: 'GHS', KE: 'KES', TZ: 'TZS', UG: 'UGX', ZA: 'ZAR', BR: 'BRL', CN: 'CNY', IN: 'INR', JP: 'JPY', AE: 'AED', SA: 'SAR',
};

/** Détecte une devise locale sans Internet à partir de la région du navigateur et du fuseau horaire. */
export function detectLocalCurrency(): CurrencyCode {
  try {
    const locale = typeof navigator !== 'undefined' ? navigator.language : '';
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (timezone.startsWith('Africa/')) {
      if (timezone.includes('Lagos')) return 'NGN';
      if (timezone.includes('Accra')) return 'GHS';
      if (timezone.includes('Nairobi')) return 'KES';
      if (timezone.includes('Dar_es_Salaam')) return 'TZS';
      if (timezone.includes('Kampala')) return 'UGX';
      if (timezone.includes('Johannesburg')) return 'ZAR';
      return 'XOF';
    }
    if (timezone.startsWith('Europe/')) return 'EUR';
    if (timezone.startsWith('America/')) return timezone.includes('Toronto') || timezone.includes('Vancouver') ? 'CAD' : 'USD';
    if (timezone.startsWith('Australia/')) return 'AUD';
    const region = locale.match(/[-_]([A-Z]{2})$/i)?.[1]?.toUpperCase();
    if (region && CURRENCY_BY_REGION[region]) return CURRENCY_BY_REGION[region];
  } catch { /* Environnement sans API régionale : valeur par défaut hors ligne. */ }
  return 'XOF';
}

export function getCurrencyLabel(code: CurrencyCode): string {
  return CURRENCY_OPTIONS.find((currency) => currency.code === code)?.label ?? code;
}

export interface QuoteLine {
  id: string;
  /** Type du composant (ex. Panneau solaire, Batterie, Onduleur, Convertisseur hybride, Régulateur MPPT, Câble solaire, Protection DC). */
  description: string;
  /** Référence exacte du modèle choisi ou de ses caractéristiques. */
  reference?: string;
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
  currency: CurrencyCode;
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
  const add = (id: string, description: string, reference: string, quantity: number) => {
    if (quantity > 0) lines.push({ id, description, reference, quantity, unitPrice: 0, source: 'equipment' });
  };

  const hybride = state.info.architectureSysteme === 'Hybride';
  const totalPanneaux = results.configPV.totalPanneaux > 0 ? results.configPV.totalPanneaux : results.dimensionnementPanneaux.nombrePanneaux;
  if (totalPanneaux > 0) {
    const refPanneau = state.panneauChoisi
      ? `${state.panneauChoisi.manufacturer} ${state.panneauChoisi.model} (${state.panneauChoisi.powerWp} Wc)`
      : `${state.panneau.puissanceW} Wc (Voc ${state.panneau.voc} V)`;
    add('panel', 'Panneau solaire', refPanneau, totalPanneaux);
  }

  if (results.configBatterie.totalBatteries > 0) {
    const refBatterie = state.batterieChoisie
      ? `${state.batterieChoisie.manufacturer} ${state.batterieChoisie.model}`
      : `${state.batterie.technologie} ${state.batterie.tensionNominale} V / ${state.batterie.capaciteAh} Ah`;
    add('battery', 'Batterie', refBatterie, Math.max(1, results.configBatterie.totalBatteries));
  }

  if (state.onduleurChoisi) {
    const designationOnduleur = hybride ? 'Convertisseur hybride' : 'Onduleur';
    const refOnduleur = state.onduleurChoisi.id === 'manual-hybrid-inverter'
      ? `${(state.onduleurChoisi.nominalPowerW / 1000).toFixed(2)} kW${state.onduleurChoisi.mpptVoltageRange ? ` · MPPT ${state.onduleurChoisi.mpptVoltageRange}` : ''}`
      : `${state.onduleurChoisi.manufacturer} ${state.onduleurChoisi.model}`;
    add('inverter', designationOnduleur, refOnduleur, 1);
  }

  if (state.regulateurChoisi) {
    add('regulator', `Régulateur ${state.regulateurParams.type}`, `${state.regulateurChoisi.manufacturer} ${state.regulateurChoisi.model}`, 1);
  } else if (!hybride && state.regulateurParams.calibreChoisi > 0) {
    add('regulator', `Régulateur ${state.regulateurParams.type}`, `Calibre ${state.regulateurParams.calibreChoisi} A (${state.info.tensionSysteme} V)`, 1);
  }

  if (state.cableChoisi) {
    const longueurAR = state.cablage.longueurAllerM > 0 ? Math.max(1, Math.ceil(state.cablage.longueurAllerM * 2)) : 1;
    add('cable', 'Câble solaire', `${state.cableChoisi.manufacturer} ${state.cableChoisi.model} (${state.cableChoisi.crossSectionMm2} mm²)`, longueurAR);
  }

  if (state.protectionChoisie) {
    const refProt = `${state.protectionChoisie.manufacturer} ${state.protectionChoisie.model}${state.protectionChoisie.ratedCurrentARaw ? ` (${state.protectionChoisie.ratedCurrentARaw} A)` : ''}`;
    add('protection', 'Protection DC', refProt, 1);
  }

  return {
    quoteNumber: `DEV-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}`,
    date: new Date().toISOString().slice(0, 10),
    validDays: 30,
    clientName: state.info.nomClient,
    clientContact: '',
    currency: detectLocalCurrency(),
    lines,
    labour: 0,
    transport: 0,
    discount: 0,
    taxRate: 0,
  };
}

/** Remplace les équipements du dimensionnement sans perdre les lignes manuelles ni leurs prix unitaires. */
export function syncQuoteEquipmentLines(quote: QuoteDraft, state: ProjectState, results: Results): QuoteDraft {
  const ids = ['panel', 'battery', 'inverter', 'regulator', 'cable', 'protection'];
  const previous = new Map(quote.lines.filter((line) => line.source === 'equipment' || ids.includes(line.id)).map((line) => [line.id, line]));
  const equipment = createQuoteFromProject(state, results).lines.map((line) => ({
    ...line,
    unitPrice: previous.get(line.id)?.unitPrice ?? line.unitPrice,
  }));
  const manual = quote.lines
    .filter((line) => line.source === 'manual' || line.id.startsWith('manual-'))
    .map((line) => ({ ...line, reference: line.reference ?? '' }));
  return { ...quote, clientName: quote.clientName || state.info.nomClient, lines: [...equipment, ...manual] };
}

export function loadQuoteDraft(): QuoteDraft | null {
  try {
    const raw = localStorage.getItem(QUOTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuoteDraft;
    const currency = CURRENCY_OPTIONS.some((item) => item.code === parsed.currency) ? parsed.currency : 'XOF';
    const lines = Array.isArray(parsed.lines)
      ? parsed.lines.map((line) => ({ ...line, reference: line.reference ?? '' }))
      : [];
    return { ...parsed, currency, lines };
  } catch { return null; }
}

export function saveQuoteDraft(quote: QuoteDraft): void {
  localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(quote));
}

export function formatXof(value: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(value));
}

export function formatCurrency(value: number, currency: CurrencyCode): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, currencyDisplay: 'symbol', maximumFractionDigits: 0 }).format(Math.round(value));
  } catch {
    return `${formatXof(value)} ${getCurrencyLabel(currency)}`;
  }
}

const PDF_SAFE_CURRENCY_SYMBOLS: Partial<Record<CurrencyCode, string>> = {
  XOF: 'FCFA',
  XAF: 'FCFA',
  EUR: '€',
  USD: '$',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'A$',
  CHF: 'CHF',
  BRL: 'R$',
  ZAR: 'R',
};

/** Formate un montant avec espaces ASCII standards et symbole compatible Helvetica (sans débordement ni caractère cassé dans jsPDF). */
export function formatCurrencyPdf(value: number, currency: CurrencyCode): string {
  const safeVal = Number.isFinite(value) ? Math.round(value) : 0;
  const formattedNumber = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
    .format(safeVal)
    .replace(/[\u00a0\u202f]/g, ' ');
  const label = PDF_SAFE_CURRENCY_SYMBOLS[currency] ?? currency;
  return `${formattedNumber} ${label}`;
}

function positive(value: number): number { return Number.isFinite(value) && value > 0 ? value : 0; }
