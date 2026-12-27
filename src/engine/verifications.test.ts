import { describe, expect, it } from 'vitest';
import type { Appareil } from '../types';
import type { BatteryCatalogItem } from '../data/catalog';
import { calculerOnduleur } from './calculations';
import { selectionnerBatterieAutomatique } from './automaticSizing';
import { calculerCourantCharge, calculerTensionConseillee } from './verifications';

const appareil = (over: Partial<Appareil> = {}): Appareil => ({
  id: 'test',
  nom: 'Charge',
  puissanceW: 150,
  quantite: 1,
  heuresParJour: 1,
  coefficient: 1,
  coefficientDemarrage: null,
  demarrageImportant: false,
  puissanceDemarrageW: null,
  ...over,
});

const batterie = (id: string, capacite: number): BatteryCatalogItem => ({
  id,
  manufacturer: 'Test',
  model: id,
  technology: 'AGM',
  nominalVoltage: 12,
  nominalCapacityAh: capacite,
  nominalEnergyKWh: (capacite * 12) / 1000,
  maxDoD: 50,
});

describe('vérifications du scénario 2400 Wh/j', () => {
  it('calcule la pointe comme puissance totale plus le plus grand surplus de démarrage', () => {
    const result = calculerOnduleur([
      appareil({ coefficientDemarrage: 3 }),
      appareil({ id: '2', coefficientDemarrage: null }),
    ], 0);
    expect(result.puissanceContinueW).toBe(300);
    expect(result.puissanceDemarrageTotaleW).toBe(450);
    expect(result.surplusDemarrageMaxW).toBe(300);
    expect(result.puissancePointeW).toBe(600);
    expect(result.puissanceMinRecommandeeW).toBe(600);
  });

  it('conseille 24 V, retient 260 Ah en 2S et donne environ 12 % de charge', () => {
    const besoinAh = (2400 / (0.5 * 0.95)) / 24;
    expect(besoinAh).toBeCloseTo(210.526, 2);
    expect(calculerTensionConseillee(1100, 2400)).toBe(24);
    const selection = selectionnerBatterieAutomatique([batterie('200Ah', 200), batterie('260Ah', 260)], besoinAh, 24);
    expect(selection.equipement?.id).toBe('260Ah');
    expect(selection.configuration?.enSerie).toBe(2);
    expect(selection.configuration?.enParallele).toBe(1);
    expect(selection.ratio).toBeCloseTo(260 / besoinAh, 2);
    expect(selection.ratioCibleRespecte).toBe(true);
    const courant = calculerCourantCharge(1100, 24);
    expect(courant).toBeCloseTo(30.56, 2);
    expect((courant / 260) * 100).toBeCloseTo(11.75, 1);
  });
});
