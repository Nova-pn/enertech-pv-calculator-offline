import { describe, expect, it } from 'vitest';
import type { BatteryCatalogItem } from '../data/catalog';
import type { Batterie } from '../types';
import { construireConfigurationBatterie } from './calculations';
import {
  analyserConfigurationsBatterie,
  buildBatteryReportWarning,
  canApplyBatteryConfiguration,
  classifyBatterySizing,
  DEFAULT_BATTERY_DECISION_THRESHOLDS,
  proposerOptionsBatterieProches,
  type BatteryOptimizationInput,
} from './batteryOptimization';

const battery: Batterie = { tensionNominale: 12, capaciteAh: 200, technologie: 'AGM', dodRecommande: 0.5, rendement: 0.9 };

function input(overrides: Partial<BatteryOptimizationInput> = {}): BatteryOptimizationInput {
  return {
    batterie: battery,
    articleCatalogueChoisi: null,
    catalogue: [],
    capaciteRequiseAh: 211,
    tensionSystemeV: 24,
    autonomieDemandeeJours: 1,
    energieJourWh: 1000,
    toleranceDeficitPourcent: 6,
    seuils: DEFAULT_BATTERY_DECISION_THRESHOLDS,
    ...overrides,
  };
}

function catalogBattery(overrides: Partial<BatteryCatalogItem> = {}): BatteryCatalogItem {
  return {
    id: 'agm-200', manufacturer: 'Test', model: 'AGM 200', technology: 'AGM',
    nominalVoltage: 12, nominalCapacityAh: 200, nominalEnergyKWh: 2.4,
    usableEnergyKWh: null, maxDoD: 50, recommendedDoD: 50,
    ...overrides,
  };
}

describe('analyse du parc batteries', () => {
  it('vérifie série et parallèle sans multiplier les Ah en série', () => {
    const two = construireConfigurationBatterie(battery, 1, 24);
    expect(two.enSerie).toBe(2);
    expect(two.enParallele).toBe(1);
    expect(two.totalBatteries).toBe(2);
    expect(two.tensionTotale).toBe(24);
    expect(two.capaciteTotaleAh).toBe(200);

    const four = construireConfigurationBatterie(battery, 2, 24);
    expect(four.enSerie).toBe(2);
    expect(four.enParallele).toBe(2);
    expect(four.totalBatteries).toBe(4);
    expect(four.tensionTotale).toBe(24);
    expect(four.capaciteTotaleAh).toBe(400);
  });

  it('compare le déficit de 200 Ah et le surplus de 400 Ah pour un besoin de 211 Ah', () => {
    const result = analyserConfigurationsBatterie(input());
    const oneBranch = result.configurations.find((option) => option.id === 'custom:1');
    const twoBranches = result.configurations.find((option) => option.id === 'custom:2');
    expect(oneBranch?.configuration.capaciteTotaleAh).toBe(200);
    expect(oneBranch?.deficitAh).toBe(11);
    expect(oneBranch?.ecartPourcent).toBeCloseTo(-5.21327, 4);
    expect(oneBranch?.couverturePourcent).toBeCloseTo(94.7867, 3);
    expect(oneBranch?.diagnostic).toBe('Validation nécessaire');
    expect(twoBranches?.configuration.capaciteTotaleAh).toBe(400);
    expect(twoBranches?.surplusAh).toBe(189);
    expect(twoBranches?.ecartPourcent).toBeCloseTo(89.5735, 3);
    expect(twoBranches?.diagnostic).toBe('Surdimensionnement important');
    expect(oneBranch?.dansToleranceDeficit).toBe(true);
    expect(result.recommandee?.id).toBe('custom:2');
  });

  it('classifie les seuils de déficit et de surplus, y compris les limites', () => {
    expect(classifyBatterySizing(200, 200)).toBe('Dimensionnement équilibré');
    expect(classifyBatterySizing(210, 200)).toBe('Déficit faible');
    expect(classifyBatterySizing(200, 190)).toBe('Validation nécessaire');
    expect(classifyBatterySizing(200, 179)).toBe('Déficit excessif');
    expect(classifyBatterySizing(200, 220)).toBe('Surplus modéré');
    expect(classifyBatterySizing(200, 250)).toBe('Surdimensionnement');
    expect(classifyBatterySizing(200, 251)).toBe('Surdimensionnement important');
  });

  it('produit une configuration exacte et plusieurs branches pour un besoin élevé', () => {
    const exact = analyserConfigurationsBatterie(input({ capaciteRequiseAh: 200 }));
    expect(exact.configurations.find((option) => option.id === 'custom:1')?.diagnostic).toBe('Dimensionnement équilibré');
    const multi = analyserConfigurationsBatterie(input({ capaciteRequiseAh: 650 }));
    expect(multi.configurations.find((option) => option.id === 'custom:4')?.configuration.capaciteTotaleAh).toBe(800);
    expect(multi.configurations.find((option) => option.id === 'custom:3')?.configuration.enParallele).toBe(3);
  });

  it('rejette les tensions incompatibles sans arrondir le nombre en série', () => {
    const result = analyserConfigurationsBatterie(input({ tensionSystemeV: 25 }));
    expect(result.configurations).toHaveLength(0);
    expect(result.recommandee).toBeNull();
    expect(result.contraintesBloquantes).toContain('Aucune référence comparable n’a une tension nominale compatible avec le système et une capacité documentée.');
  });

  it('signale une capacité requise nulle ou négative', () => {
    expect(analyserConfigurationsBatterie(input({ capaciteRequiseAh: 0 })).contraintesBloquantes[0]).toMatch(/strictement positive/);
    expect(analyserConfigurationsBatterie(input({ capaciteRequiseAh: -2 })).configurations).toHaveLength(0);
  });

  it('ignore les références catalogue sans tension ou capacité et laisse les coûts indisponibles', () => {
    const incomplete = catalogBattery({ id: 'missing', nominalVoltage: null, nominalCapacityAh: null });
    const result = analyserConfigurationsBatterie(input({ catalogue: [incomplete] }));
    expect(result.configurations.length).toBeGreaterThan(0); // batterie personnalisée conservée
    expect(result.prixDisponible).toBe(false);
    expect(result.configurations.every((option) => option.coutTotal === null)).toBe(true);
  });

  it('calcule les coûts uniquement si un prix catalogue documenté existe', () => {
    const priced = catalogBattery({ id: 'priced', unitPrice: 125 });
    const result = analyserConfigurationsBatterie(input({ articleCatalogueChoisi: priced, batterie: battery, catalogue: [priced] }));
    expect(result.prixDisponible).toBe(true);
    expect(result.configurations.find((option) => option.id === 'priced:2')?.coutTotal).toBe(500);
  });

  it('compare les prix de références distinctes même si leurs caractéristiques électriques sont identiques', () => {
    const expensive = catalogBattery({ id: 'expensive', unitPrice: 125 });
    const cheaper = catalogBattery({ id: 'cheaper', unitPrice: 100 });
    const result = analyserConfigurationsBatterie(input({ articleCatalogueChoisi: expensive, catalogue: [expensive, cheaper] }));
    expect(result.configurations.find((option) => option.id === 'cheaper:2')?.coutTotal).toBe(400);
    expect(result.configurations.find((option) => option.id === 'expensive:2')?.coutTotal).toBe(500);
    expect(result.recommandee?.id).toBe('cheaper:2');
  });

  it('n’utilise pas la profondeur maximale de décharge comme profondeur recommandée', () => {
    const maxOnly = catalogBattery({ id: 'max-only', nominalCapacityAh: 100, maxDoD: 80, recommendedDoD: null });
    const result = analyserConfigurationsBatterie(input({ capaciteRequiseAh: 100, catalogue: [maxOnly] }));
    const option = result.configurations.find((candidate) => candidate.id === 'max-only:1')!;
    expect(option.autonomieEstimation).toBe('hypothese');
    expect(option.autonomieEstimeeJours).toBeCloseTo(1.08, 3);
  });

  it('ne recommande pas une option dont les limites de courant ou de puissance documentées sont dépassées', () => {
    const limited = catalogBattery({ id: 'limited', maxPower: 100, maxChargeCurrent: 20 });
    const result = analyserConfigurationsBatterie(input({
      articleCatalogueChoisi: limited,
      batterie: battery,
      catalogue: [limited],
      puissanceRequiseBatterieW: 500,
      courantChargeA: 50,
    }));
    const limitedTwoBranches = result.configurations.find((option) => option.id === 'limited:2')!;
    expect(limitedTwoBranches.contraintes).toHaveLength(2);
    expect(canApplyBatteryConfiguration(limitedTwoBranches, true)).toBe(false);
    expect(result.recommandee?.contraintes).toHaveLength(0);
  });

  it('recalcule instantanément les options quand le nombre de branches manuelles change', () => {
    const oneBranch = analyserConfigurationsBatterie(input({ branchesManuelles: 1 }));
    const twoBranches = analyserConfigurationsBatterie(input({ branchesManuelles: 2 }));
    expect(oneBranch.configurations.find((option) => option.id === 'custom:1')?.deficitAh).toBe(11);
    expect(twoBranches.configurations.find((option) => option.id === 'custom:2')?.surplusAh).toBe(189);
    expect(oneBranch.configurations.find((option) => option.id === 'custom:1')?.autonomieEstimeeJours).not.toBe(twoBranches.configurations.find((option) => option.id === 'custom:2')?.autonomieEstimeeJours);
  });

  it('n’autorise pas une décision déficitaire sans confirmation explicite', () => {
    const deficit = analyserConfigurationsBatterie(input()).configurations.find((option) => option.id === 'custom:1')!;
    const balanced = analyserConfigurationsBatterie(input({ capaciteRequiseAh: 200 })).configurations.find((option) => option.id === 'custom:1')!;
    expect(canApplyBatteryConfiguration(deficit, false)).toBe(false);
    expect(canApplyBatteryConfiguration(deficit, true)).toBe(true);
    expect(canApplyBatteryConfiguration(balanced, false)).toBe(true);
  });

  it('garde un avertissement visible dans le texte de rapport en cas de déficit', () => {
    const deficit = analyserConfigurationsBatterie(input()).configurations.find((option) => option.id === 'custom:1')!;
    expect(buildBatteryReportWarning(deficit, true, [], false)).toContain('AVERTISSEMENT : déficit de 11.0 Ah');
    expect(buildBatteryReportWarning(deficit, true, [], false)).toContain('Déficit non accepté par l’utilisateur');
    expect(buildBatteryReportWarning(deficit, true, [], true)).toContain('accepté explicitement');
    expect(buildBatteryReportWarning(undefined, false, ['Tension incompatible'], false)).toContain('Tension incompatible');
  });

  it('propose 2S×1P (déficit 11 Ah) vs 2S×2P (surplus 189 Ah) et des alternatives 220/230 Ah pour 211 Ah sous 24 V', () => {
    const result = proposerOptionsBatterieProches({
      batterie: battery,
      articleCatalogueChoisi: null,
      catalogue: [
        catalogBattery({ id: 'agm-230', model: 'AGM 230', nominalVoltage: 12, nominalCapacityAh: 230 }),
        catalogBattery({ id: 'agm-50', model: 'AGM 50', nominalVoltage: 12, nominalCapacityAh: 50 }),
      ],
      capaciteRequiseAh: 211,
      tensionSystemeV: 24,
    });
    expect(result.tensionCompatible).toBe(true);
    expect(result.configurationsChoisies).toHaveLength(2);
    expect(result.configurationsChoisies[0].configuration.enSerie).toBe(2);
    expect(result.configurationsChoisies[0].configuration.enParallele).toBe(1);
    expect(result.configurationsChoisies[0].deficitAh).toBeCloseTo(11, 5);
    expect(result.configurationsChoisies[1].configuration.enParallele).toBe(2);
    expect(result.configurationsChoisies[1].surplusAh).toBeCloseTo(189, 5);

    const caps = result.alternativesProches.map((a) => a.configuration.capaciteTotaleAh);
    expect(caps).toContain(220);
    expect(caps).toContain(230);
    expect(result.alternativesProches.every((a) => a.ecartPourcent >= -20 && a.ecartPourcent <= 40)).toBe(true);
    const agm230 = result.alternativesProches.find((a) => a.batterie.capaciteAh === 230 && a.configuration.enParallele === 1);
    expect(agm230?.isCatalog).toBe(true);
    expect(agm230?.surplusAh).toBeCloseTo(19, 5);
  });

  it('écarte les déficits excessifs de type 1 batterie sur un besoin de 671,5 Ah en 48 V', () => {
    const lithium48: Batterie = { tensionNominale: 48, capaciteAh: 100, technologie: 'Lithium', dodRecommande: 0.8, rendement: 0.95 };
    const result = proposerOptionsBatterieProches({
      batterie: lithium48,
      articleCatalogueChoisi: null,
      catalogue: [
        catalogBattery({ id: 'li-50', model: 'US2000C', technology: 'LiFePO4', nominalVoltage: 48, nominalCapacityAh: 50 }),
        catalogBattery({ id: 'li-74', model: 'US3000C', technology: 'LiFePO4', nominalVoltage: 48, nominalCapacityAh: 74 }),
        catalogBattery({ id: 'li-130', model: 'Li 130', technology: 'LiFePO4', nominalVoltage: 48, nominalCapacityAh: 130 }),
        catalogBattery({ id: 'li-222', model: 'Li 222', technology: 'LiFePO4', nominalVoltage: 48, nominalCapacityAh: 222 }),
      ],
      capaciteRequiseAh: 671.5,
      tensionSystemeV: 48,
    });
    expect(result.configurationsChoisies.map((c) => c.configuration.enParallele)).toEqual([6, 7]);
    expect(result.alternativesProches.every((a) => a.ecartPourcent >= -20 && a.ecartPourcent <= 40)).toBe(true);
    expect(result.alternativesProches.some((a) => a.configuration.capaciteTotaleAh === 666)).toBe(true);
  });

  it('signale une tension incompatible sans bloquer les alternatives compatibles', () => {
    const result = proposerOptionsBatterieProches({
      batterie: battery,
      articleCatalogueChoisi: null,
      catalogue: [],
      capaciteRequiseAh: 211,
      tensionSystemeV: 25,
    });
    expect(result.tensionCompatible).toBe(false);
    expect(result.configurationsChoisies).toHaveLength(0);
  });
});
