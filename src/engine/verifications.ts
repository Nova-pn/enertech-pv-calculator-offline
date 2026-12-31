import type { BatteryCatalogItem, CableCatalogItem } from '../data/catalog';
import type { ConfigurationBatterie } from '../types';

export type VerificationNiveau = 'securite' | 'conseil' | 'ok';

export interface Verification {
  id: string;
  niveau: VerificationNiveau;
  titre: string;
  probleme: string;
  pourquoi: string;
  solution: string;
}

export const TENSION_CONSEILLEE_SEUILS = {
  niveau12: { puissanceWcMax: 800, energieWhJourMax: 1000 },
  niveau24: { puissanceWcMax: 3000, energieWhJourMax: 5000 },
} as const;

export function calculerTensionConseillee(
  puissancePvWc: number,
  energieJourWh: number,
  seuils = TENSION_CONSEILLEE_SEUILS,
): 12 | 24 | 48 {
  if (puissancePvWc <= seuils.niveau24.puissanceWcMax && energieJourWh <= seuils.niveau24.energieWhJourMax) {
    if (puissancePvWc <= seuils.niveau12.puissanceWcMax && energieJourWh <= seuils.niveau12.energieWhJourMax) return 12;
    return 24;
  }
  return 48;
}

/** Courant de charge effectif estimé côté batterie : (P_PV × 0,8 rendement) / (1,2 × V_nom tension d'absorption). Distinct du calibre MPPT (P_PV / V_nom × (1 + marge)). */
export function calculerCourantCharge(puissancePvWc: number, tensionSystemeV: number): number {
  if (puissancePvWc <= 0 || tensionSystemeV <= 0) return 0;
  return (puissancePvWc * 0.8) / (1.2 * tensionSystemeV);
}

export function calculerRatioBatterie(config: ConfigurationBatterie, capaciteAhRequise: number): number | null {
  if (capaciteAhRequise <= 0 || config.capaciteTotaleAh <= 0) return null;
  return config.capaciteTotaleAh / capaciteAhRequise;
}

export function limiteChargeBatterie(
  batterie: BatteryCatalogItem | null,
  capaciteAh: number,
): { minA: number; maxA: number; source: string } | null {
  if (!batterie || capaciteAh <= 0) return null;
  const minA = batterie.recommendedChargeCurrent ?? batterie.chargeCurrentA ?? null;
  const maxA = batterie.maxChargeCurrent ?? batterie.chargeCurrentA ?? null;
  if (minA !== null || maxA !== null) return { minA: minA ?? 0, maxA: maxA ?? Number.POSITIVE_INFINITY, source: 'fiche batterie' };
  const technology = batterie.technology.toLowerCase();
  if (technology.includes('agm')) return { minA: capaciteAh * 0.10, maxA: capaciteAh * 0.30, source: 'repère AGM 10 à 30 % faute de fiche de charge' };
  return null;
}

export function calibreNormaliseSuperieur(calibreTheoriqueA: number, calibres: number[]): number | null {
  return calibres.filter((value) => value >= calibreTheoriqueA).sort((a, b) => a - b)[0] ?? null;
}

export function verifierCourantAdmissibleCable(courantProtectionA: number, cable: CableCatalogItem | null): boolean | null {
  if (!cable || courantProtectionA <= 0) return null;
  return courantProtectionA <= cable.currentCarryingCapacityA;
}
