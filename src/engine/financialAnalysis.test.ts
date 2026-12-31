import { describe, expect, it } from 'vitest';
import { analyserEconomie, comparerScenarios } from './financialAnalysis';

const parameters = { investissementInitial: 1000, tarifAchatKwh: 100, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 1, coutRemplacement: 0, anneeRemplacement: 10, dureeAnalyseAnnees: 10, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 };

describe('analyse économique', () => {
  it('calcule économies, VAN et émissions évitées', () => {
    const result = analyserEconomie({ annualConsumptionWh: 12000, annualProductionWh: 15000, annualSurplusWh: 1000, annualDeficitWh: 0, parameters });
    expect(result.available).toBe(true);
    expect(result.annualSavings).toBe(1200);
    expect(result.npv).not.toBeNull();
    expect(result.co2AvoidedKgPerYear).toBe(6);
  });
  it('reste explicite quand l’investissement n’est pas renseigné', () => {
    const result = analyserEconomie({ annualConsumptionWh: 1000, annualProductionWh: 1000, annualSurplusWh: 0, annualDeficitWh: 0, parameters: { ...parameters, investissementInitial: 0 } });
    expect(result.available).toBe(false);
    expect(result.simplePaybackYears).toBeNull();
  });
  it('compare plusieurs scénarios', () => {
    const result = comparerScenarios({ annualConsumptionWh: 1000, annualProductionWh: 1000, annualSurplusWh: 0, annualDeficitWh: 0 }, [{ ...parameters, nom: 'Base' }, { ...parameters, nom: 'Optimisé', investissementInitial: 800 }]);
    expect(result).toHaveLength(2);
    expect(result[1].analyse.npv).toBeGreaterThan(result[0].analyse.npv as number);
  });
  it('actualise la maintenance et le remplacement dans le calcul du LCOE', () => {
    const p = { ...parameters, investissementInitial: 1000, maintenanceAnnuellePourcent: 10, coutRemplacement: 500, anneeRemplacement: 5, dureeAnalyseAnnees: 10, tauxActualisationPourcent: 10 };
    const result = analyserEconomie({ annualConsumptionWh: 1000000, annualProductionWh: 1000000, annualSurplusWh: 0, annualDeficitWh: 0, parameters: p });
    const discEnergy = Array.from({ length: 10 }, (_, i) => 1000 / Math.pow(1.1, i + 1)).reduce((a, b) => a + b, 0);
    const discMaint = Array.from({ length: 10 }, (_, i) => 100 / Math.pow(1.1, i + 1)).reduce((a, b) => a + b, 0);
    const discRepl = 500 / Math.pow(1.1, 5);
    expect(result.lcoe).toBeCloseTo((1000 + discMaint + discRepl) / discEnergy, 6);
  });
});
