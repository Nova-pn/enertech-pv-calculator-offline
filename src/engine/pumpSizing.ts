export interface ParametresPompeSolaire {
  /** Débit demandé en m³/h. */
  debitM3H: number;
  /** Hauteur statique + pertes de charge, en mètres de colonne d'eau. */
  hauteurManometriqueM: number;
  /** Durée quotidienne de fonctionnement, en heures. */
  heuresFonctionnementJour: number;
  /** Rendement global pompe + moteur, entre 0 et 1. */
  rendementPompe: number;
  /** Heures équivalentes de soleil plein par jour. */
  hsp: number;
  /** Rendement global champ PV → alimentation de la pompe, entre 0 et 1. */
  rendementSysteme: number;
  /** Marge de dimensionnement appliquée à la puissance calculée. */
  margePourcent: number;
}

export interface DimensionnementPompeSolaire {
  valide: boolean;
  messages: string[];
  debitM3S: number;
  puissanceHydrauliqueW: number;
  puissanceMoteurW: number;
  energieJourWh: number;
  puissancePVRequiseW: number;
  puissancePVAvecMargeW: number;
}

const RHO_EAU_KG_M3 = 1000;
const GRAVITE_M_S2 = 9.81;

/**
 * Dimensionne la puissance hydraulique et le champ PV d'une pompe.
 * P hydraulique = ρ × g × Q × H ; Q est converti de m³/h en m³/s.
 */
export function dimensionnerPompeSolaire(params: ParametresPompeSolaire): DimensionnementPompeSolaire {
  const messages: string[] = [];
  const finitePositive = (value: number) => Number.isFinite(value) && value > 0;

  if (!finitePositive(params.debitM3H)) messages.push('Le débit doit être supérieur à 0 m³/h.');
  if (!finitePositive(params.hauteurManometriqueM)) messages.push('La hauteur manométrique doit être supérieure à 0 m.');
  if (!finitePositive(params.heuresFonctionnementJour) || params.heuresFonctionnementJour > 24) messages.push('Les heures de fonctionnement doivent être comprises entre 0 et 24.');
  if (!finitePositive(params.rendementPompe) || params.rendementPompe > 1) messages.push('Le rendement de la pompe doit être compris entre 0 et 1.');
  if (!finitePositive(params.hsp)) messages.push('Les HSP doivent être supérieures à 0.');
  if (!finitePositive(params.rendementSysteme) || params.rendementSysteme > 1) messages.push('Le rendement système doit être compris entre 0 et 1.');
  if (!Number.isFinite(params.margePourcent) || params.margePourcent < 0) messages.push('La marge doit être positive ou nulle.');

  if (messages.length > 0) {
    return { valide: false, messages, debitM3S: 0, puissanceHydrauliqueW: 0, puissanceMoteurW: 0, energieJourWh: 0, puissancePVRequiseW: 0, puissancePVAvecMargeW: 0 };
  }

  const debitM3S = params.debitM3H / 3600;
  const puissanceHydrauliqueW = RHO_EAU_KG_M3 * GRAVITE_M_S2 * debitM3S * params.hauteurManometriqueM;
  const puissanceMoteurW = puissanceHydrauliqueW / params.rendementPompe;
  const energieJourWh = puissanceMoteurW * params.heuresFonctionnementJour;
  const puissancePVRequiseW = energieJourWh / (params.hsp * params.rendementSysteme);
  const puissancePVAvecMargeW = puissancePVRequiseW * (1 + params.margePourcent / 100);

  return { valide: true, messages: [], debitM3S, puissanceHydrauliqueW, puissanceMoteurW, energieJourWh, puissancePVRequiseW, puissancePVAvecMargeW };
}
