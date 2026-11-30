import { describe, expect, it } from 'vitest';
import { dimensionnerPompeSolaire } from './pumpSizing';
import { selectionnerBatterieAutomatique, selectionnerOnduleurAutomatique, selectionnerRegulateurAutomatique, selectionnerPanneauAutomatique } from './automaticSizing';
import type { BatteryCatalogItem, InverterCatalogItem, PanelCatalogItem, RegulatorCatalogItem } from '../data/catalog';

describe('dimensionnement pompe solaire', () => {
  it('convertit le débit et applique la formule hydraulique', () => {
    const result = dimensionnerPompeSolaire({
      debitM3H: 3.6,
      hauteurManometriqueM: 10,
      heuresFonctionnementJour: 5,
      rendementPompe: 0.6,
      hsp: 5,
      rendementSysteme: 0.8,
      margePourcent: 20,
    });
    expect(result.valide).toBe(true);
    expect(result.debitM3S).toBeCloseTo(0.001, 8);
    expect(result.puissanceHydrauliqueW).toBeCloseTo(98.1, 5);
    expect(result.puissanceMoteurW).toBeCloseTo(163.5, 5);
    expect(result.energieJourWh).toBeCloseTo(817.5, 5);
    expect(result.puissancePVAvecMargeW).toBeCloseTo(245.25, 5);
  });

  it('refuse les paramètres hydrauliques invalides', () => {
    const result = dimensionnerPompeSolaire({ debitM3H: 0, hauteurManometriqueM: 10, heuresFonctionnementJour: 5, rendementPompe: 0.6, hsp: 5, rendementSysteme: 0.8, margePourcent: 20 });
    expect(result.valide).toBe(false);
    expect(result.puissancePVAvecMargeW).toBe(0);
  });
});

describe('sélection automatique des équipements', () => {
  const battery = (id: string, capacity: number): BatteryCatalogItem => ({ id, manufacturer: 'Test', model: id, technology: 'LiFePO4', nominalVoltage: 48, nominalCapacityAh: capacity, nominalEnergyKWh: (capacity * 48) / 1000, maxDoD: 95, maxPower: capacity * 48 });
  const inverter = (id: string, power: number): InverterCatalogItem => ({ id, manufacturer: 'Test', model: id, type: 'Hybrid', nominalPowerW: power, maxPvPowerW: power * 1.5, maxAcPowerW: power, batteryVoltageRange: '48-600 V' });
  const panel = (id: string, powerWp: number): PanelCatalogItem => ({ id, manufacturer: 'Test', model: id, technology: 'Mono', powerWp, voc: 50, vmp: 42, isc: 14, imp: 13 });
  const regulator = (id: string, current: number): RegulatorCatalogItem => ({ id, type: 'MPPT', manufacturer: 'Test', model: id, batteryVoltage: '48 V', maxChargeCurrentA: current, maxPvVoltageV: 150, maxPvPowerW48v: current * 48 });


  it('retient le panneau compatible avec le plus faible excédent', () => {
    const result = selectionnerPanneauAutomatique([panel('550W', 550), panel('450W', 450)], 900, { tensionPvMax: 500, tensionMpptMin: 0, tensionMpptMax: 500, courantPvMax: 30 });
    expect(result.equipement?.id).toBe('450W');
    expect(result.configuration?.totalPanneaux).toBe(2);
  });

  it('retourne une recommandation vide si aucune configuration PV ne respecte les limites', () => {
    const result = selectionnerPanneauAutomatique([panel('550W', 550)], 1000, { tensionPvMax: 40, tensionMpptMin: 0, tensionMpptMax: 500, courantPvMax: 30 });
    expect(result.equipement).toBeNull();
    expect(result.candidatsCompatibles).toBe(0);
  });

  it('retient la batterie couvrant le besoin avec le moins de capacité excédentaire', () => {
    const result = selectionnerBatterieAutomatique([battery('petite', 100), battery('grande', 200)], 150, 48);
    expect(result.equipement?.id).toBe('grande');
    expect(result.configuration?.capaciteTotaleAh).toBe(200);
  });

  it('ne sélectionne jamais un onduleur sous-dimensionné', () => {
    const result = selectionnerOnduleurAutomatique([inverter('5k', 5000), inverter('8k', 8000)], { puissanceMinW: 5200, puissancePvW: 7000, tensionBatterieV: 48, architectureHybride: true });
    expect(result.equipement?.id).toBe('8k');
  });

  it('retient le calibre MPPT minimal suffisant', () => {
    const result = selectionnerRegulateurAutomatique([regulator('60A', 60), regulator('100A', 100)], { type: 'MPPT', tensionBatterieV: 48, courantRecommandeA: 70, tensionPvVocV: 100, puissancePvW: 3000 });
    expect(result.equipement?.id).toBe('100A');
  });
});
