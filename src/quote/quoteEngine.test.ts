import { describe, expect, it } from 'vitest';
import { calculateQuoteTotals, type QuoteDraft } from './quoteEngine';

const quote: QuoteDraft = {
  quoteNumber: 'DEV-1', date: '2026-11-28', validDays: 30, clientName: '', clientContact: '', currency: 'XOF',
  lines: [
    { id: 'panel', description: 'Panneau', quantity: 4, unitPrice: 85000 },
    { id: 'battery', description: 'Batterie', quantity: 2, unitPrice: 1250000 },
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
});
