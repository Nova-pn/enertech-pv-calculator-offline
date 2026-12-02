import { describe, expect, it } from 'vitest';
import { simulerProductionMensuelle } from './monthlySimulation';

const solaire = { hsp: 5, rendementGlobal: 0.8, azimutDeg: 0, inclinaisonDeg: 25, ombragePourcent: 0, profilMensuelHsp: Array(12).fill(1), profilConsommationMensuel: Array(12).fill(1) };

describe('simulation mensuelle', () => {
  it('produit douze mois et agrège correctement une installation valide', () => {
    const result = simulerProductionMensuelle({ appareils: [{ id: 'a', nom: 'Lampe', puissanceW: 100, quantite: 1, heuresParJour: 5, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }], puissancePvW: 1000, solaire, energieBatterieUtilisableWh: 1000 });
    expect(result.rows).toHaveLength(12);
    expect(result.annualProductionWh).toBeGreaterThan(0);
    expect(result.annualConsumptionWh).toBe(182500);
    expect(result.annualDeficitWh).toBeGreaterThanOrEqual(0);
  });
  it('ne crée pas une production artificielle avec des paramètres invalides', () => {
    const result = simulerProductionMensuelle({ appareils: [], puissancePvW: -100, solaire: { ...solaire, hsp: -2 }, energieBatterieUtilisableWh: -1 });
    expect(result.annualProductionWh).toBe(0);
    expect(result.annualConsumptionWh).toBe(0);
  });
});
