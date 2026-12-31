import { describe, expect, it } from 'vitest';
import {
  calculateQuoteTotals,
  createQuoteFromProject,
  CURRENCY_OPTIONS,
  detectLocalCurrency,
  formatCurrency,
  formatCurrencyPdf,
  syncQuoteEquipmentLines,
  type QuoteDraft,
} from './quoteEngine';

const quote: QuoteDraft = {
  quoteNumber: 'DEV-1', date: '2026-11-28', validDays: 30, clientName: '', clientContact: '', currency: 'XOF',
  lines: [
    { id: 'panel', description: 'Panneau solaire', reference: 'Test 550', quantity: 4, unitPrice: 85000 },
    { id: 'battery', description: 'Batterie', reference: 'AGM 200', quantity: 2, unitPrice: 1250000 },
  ], labour: 400000, transport: 50000, discount: 100000, taxRate: 0,
};

describe('quoteEngine', () => {
  it('calcule les lignes, frais, remise et total', () => {
    expect(calculateQuoteTotals(quote)).toEqual({ subtotal: 2840000, beforeTax: 3190000, tax: 0, total: 3190000 });
  });
  it('applique la taxe après la remise', () => {
    expect(calculateQuoteTotals({ ...quote, taxRate: 18 })).toMatchObject({ subtotal: 2840000, beforeTax: 3190000, tax: 574200, total: 3764200 });
  });
  it('ne laisse pas les valeurs négatives réduire le montant', () => {
    expect(calculateQuoteTotals({ ...quote, discount: 99999999, labour: -500 })).toMatchObject({ beforeTax: 0, total: 0 });
  });
  it('propose les principales devises et formate un montant dans la devise choisie', () => {
    expect(CURRENCY_OPTIONS.map((item) => item.code)).toEqual(expect.arrayContaining(['XOF', 'EUR', 'USD', 'GBP']));
    expect(formatCurrency(1250, 'EUR')).toContain('€');
    expect(formatCurrency(1250, 'USD')).toContain('$');
  });
  it('détecte toujours une devise supportée sans accès réseau', () => {
    expect(CURRENCY_OPTIONS.map((item) => item.code)).toContain(detectLocalCurrency());
  });
  it('sépare désignation et référence pour chaque composant du dimensionnement et conserve les prix lors de la sync', () => {
    const state = {
      info: { nomProjet: 'Site A', nomClient: 'Client Test', localisation: 'Cotonou', typeInstallation: 'Résidentielle', tensionSysteme: 24, objectif: 'Site isolé', architectureSysteme: 'Hybride' },
      panneau: { puissanceW: 550, voc: 49.5, vmp: 41.5, isc: 14, imp: 13.3 },
      panneauChoisi: { id: 'p1', manufacturer: 'Jinko', model: 'Tiger 550', powerWp: 550, voc: 49.5, vmp: 41.5, isc: 14, imp: 13.3, technology: 'Mono' },
      batterie: { tensionNominale: 12, capaciteAh: 200, technologie: 'AGM', dodRecommande: 0.5, rendement: 0.9 },
      batterieChoisie: { id: 'b1', manufacturer: 'Victron', model: 'AGM 200Ah', technology: 'AGM', nominalVoltage: 12, nominalCapacityAh: 200, nominalEnergyKWh: 2.4, maxDoD: 50 },
      onduleurChoisi: { id: 'i1', manufacturer: 'Deye', model: 'SUN-5K', type: 'Hybrid', nominalPowerW: 5000, maxPvPowerW: 6500, maxAcPowerW: 5000 },
      regulateurParams: { type: 'MPPT', margePourcent: 25, calibreChoisi: 60 },
      regulateurChoisi: null,
      cablage: { longueurAllerM: 12, chuteTensionMaxPourcent: 3 },
      cableChoisi: { id: 'c1', manufacturer: 'SolarCable', model: 'PV1-F', crossSectionMm2: 6, resistanceOhmPerKm: 3.3, currentCarryingCapacityA: 55, maxVoltageDcV: 1500 },
      protectionChoisie: { id: 'pr1', manufacturer: 'Schneider', model: 'DC-32A', ratedCurrentARaw: '32', ratedCurrentMinA: 32, ratedCurrentMaxA: 32, ratedVoltageDcV: 500 },
    } as any;
    const results = {
      configPV: { totalPanneaux: 4 },
      dimensionnementPanneaux: { nombrePanneaux: 4 },
      configBatterie: { totalBatteries: 2 },
    } as any;

    const draft = createQuoteFromProject(state, results);
    expect(draft.lines.map((l) => [l.id, l.description, l.reference, l.quantity])).toEqual([
      ['panel', 'Panneau solaire', 'Jinko Tiger 550 (550 Wc)', 4],
      ['battery', 'Batterie', 'Victron AGM 200Ah', 2],
      ['inverter', 'Convertisseur hybride', 'Deye SUN-5K', 1],
      ['cable', 'Câble solaire', 'SolarCable PV1-F (6 mm²)', 24],
      ['protection', 'Protection DC', 'Schneider DC-32A (32 A)', 1],
    ]);

    const withPrice: QuoteDraft = {
      ...draft,
      lines: [
        ...draft.lines.map((l) => (l.id === 'panel' ? { ...l, unitPrice: 95000 } : l)),
        { id: 'manual-1', description: 'Structure', reference: 'Rail alu', quantity: 1, unitPrice: 120000, source: 'manual' },
      ],
    };
    const synced = syncQuoteEquipmentLines(withPrice, state, { ...results, configPV: { totalPanneaux: 6 } } as any);
    expect(synced.lines.find((l) => l.id === 'panel')).toMatchObject({ quantity: 6, unitPrice: 95000, description: 'Panneau solaire' });
    expect(synced.lines.find((l) => l.id === 'manual-1')).toMatchObject({ description: 'Structure', reference: 'Rail alu', unitPrice: 120000 });
  });
  it('formate les montants PDF sans espace insécable problématique pour Helvetica', () => {
    const out = formatCurrencyPdf(3764200, 'XOF');
    expect(out).toBe('3 764 200 FCFA');
    expect(out).not.toMatch(/[\u00a0\u202f]/);
    expect(formatCurrencyPdf(50000, 'NGN')).toBe('50 000 NGN');
  });
});
