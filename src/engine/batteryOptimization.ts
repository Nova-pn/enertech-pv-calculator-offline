import type { BatteryCatalogItem } from '../data/catalog';
import { mapBatteryTechnology } from '../data/catalog';
import type {
  Batterie,
  BatteryDecisionThresholds,
  BatteryOptimizationSettings,
  ConfigurationBatterie,
} from '../types';
import { construireConfigurationBatterie } from './calculations';

export const DEFAULT_BATTERY_DECISION_THRESHOLDS: BatteryDecisionThresholds = {
  deficitFaibleMaxPourcent: 5,
  deficitValidationMaxPourcent: 10,
  surplusModereMaxPourcent: 10,
  surdimensionnementMaxPourcent: 25,
};

export const DEFAULT_BATTERY_OPTIMIZATION_SETTINGS: BatteryOptimizationSettings = {
  mode: 'optimise',
  toleranceDeficitPourcent: 6,
  seuils: DEFAULT_BATTERY_DECISION_THRESHOLDS,
  branchesParallelesManuel: null,
  deficitAccepte: false,
};

export type BatteryDiagnosis =
  | 'Déficit excessif'
  | 'Validation nécessaire'
  | 'Déficit faible'
  | 'Dimensionnement équilibré'
  | 'Surplus modéré'
  | 'Surdimensionnement'
  | 'Surdimensionnement important';

export interface BatteryConfigurationOption {
  id: string;
  reference: string;
  batterie: Batterie;
  articleCatalogue: BatteryCatalogItem | null;
  configuration: ConfigurationBatterie;
  capaciteRequiseAh: number;
  ecartAh: number;
  ecartPourcent: number;
  deficitAh: number;
  surplusAh: number;
  couverturePourcent: number;
  diagnostic: BatteryDiagnosis;
  dansToleranceDeficit: boolean;
  autonomieEstimeeJours: number | null;
  autonomieDemandeeJours: number;
  ecartAutonomieJours: number | null;
  autonomieEstimation: 'fiche-fabricant' | 'hypothese' | 'indisponible';
  coutTotal: number | null;
  contraintes: string[];
  recommandation: string;
}

export interface BatteryOptimizationResult {
  configurations: BatteryConfigurationOption[];
  recommandee: BatteryConfigurationOption | null;
  contraintesBloquantes: string[];
  prixDisponible: boolean;
}

export function canApplyBatteryConfiguration(option: BatteryConfigurationOption, acceptDeficit: boolean): boolean {
  return option.configuration.compatible && option.contraintes.length === 0 && (option.deficitAh <= 0 || acceptDeficit);
}

export function buildBatteryReportWarning(
  option: BatteryConfigurationOption | undefined,
  configCompatible: boolean,
  compatibilityReasons: string[],
  deficitAccepted: boolean,
): string {
  if (!configCompatible || !option) {
    const reason = compatibilityReasons.join(' ') || 'Capacité ou autonomie non disponible avec les données saisies.';
    return `AVERTISSEMENT : configuration batterie non validée. ${reason}`;
  }
  const technicalWarning = option.contraintes.length > 0 ? `Limite technique documentée : ${option.contraintes.join(' ')}` : '';
  if (technicalWarning) {
    const capacityWarning = option.deficitAh > 0
      ? `Déficit de ${option.deficitAh.toFixed(1)} Ah (${Math.abs(option.ecartPourcent).toFixed(2)} %); ${deficitAccepted ? 'accepté explicitement par l’utilisateur, sans validation technique.' : 'non accepté; validation requise.'}`
      : '';
    return `AVERTISSEMENT : configuration non validée. ${technicalWarning} ${capacityWarning}`.trim();
  }
  if (option.deficitAh > 0) {
    return `AVERTISSEMENT : déficit de ${option.deficitAh.toFixed(1)} Ah (${Math.abs(option.ecartPourcent).toFixed(2)} %). ${deficitAccepted ? 'Déficit accepté explicitement par l’utilisateur; cela ne constitue pas une validation technique.' : 'Déficit non accepté par l’utilisateur; la configuration n’est pas conforme au besoin calculé.'}`;
  }
  if (option.contraintes.length > 0) return `AVERTISSEMENT : configuration non validée. ${technicalWarning}`;
  if (option.diagnostic === 'Surdimensionnement important') {
    return `AVERTISSEMENT : surplus important de ${option.surplusAh.toFixed(1)} Ah (${option.ecartPourcent.toFixed(2)} %). Comparer les références disponibles avant décision.`;
  }
  return 'Aucun déficit de capacité détecté dans le parc retenu; les contraintes fabricant et hypothèses restent à vérifier.';
}

export interface BatteryOptimizationInput {
  batterie: Batterie;
  articleCatalogueChoisi: BatteryCatalogItem | null;
  catalogue: BatteryCatalogItem[];
  capaciteRequiseAh: number;
  tensionSystemeV: number;
  autonomieDemandeeJours: number;
  energieJourWh: number;
  toleranceDeficitPourcent: number;
  seuils: BatteryDecisionThresholds;
  branchesManuelles?: number | null;
  puissanceRequiseBatterieW?: number;
  courantChargeA?: number;
}

const MAX_PARALLEL_BRANCHES_TO_COMPARE = 100;

export function classifyBatterySizing(
  requiredAh: number,
  installedAh: number,
  thresholds: BatteryDecisionThresholds = DEFAULT_BATTERY_DECISION_THRESHOLDS,
): BatteryDiagnosis {
  if (!(requiredAh > 0) || !Number.isFinite(requiredAh) || !Number.isFinite(installedAh) || installedAh < 0) return 'Validation nécessaire';
  const deficitValidationThreshold = Math.max(0, thresholds.deficitFaibleMaxPourcent, thresholds.deficitValidationMaxPourcent);
  const deficitLowThreshold = Math.max(0, Math.min(thresholds.deficitFaibleMaxPourcent, deficitValidationThreshold));
  const moderateSurplusThreshold = Math.max(0, thresholds.surplusModereMaxPourcent);
  const oversizeThreshold = Math.max(moderateSurplusThreshold, thresholds.surdimensionnementMaxPourcent);
  const deltaPct = ((installedAh - requiredAh) / requiredAh) * 100;
  if (deltaPct < 0) {
    const deficitPct = Math.abs(deltaPct);
    if (deficitPct > deficitValidationThreshold) return 'Déficit excessif';
    if (deficitPct >= deficitLowThreshold) return 'Validation nécessaire';
    return 'Déficit faible';
  }
  if (deltaPct === 0) return 'Dimensionnement équilibré';
  if (deltaPct <= moderateSurplusThreshold) return 'Surplus modéré';
  if (deltaPct <= oversizeThreshold) return 'Surdimensionnement';
  return 'Surdimensionnement important';
}

export function analyserConfigurationsBatterie(input: BatteryOptimizationInput): BatteryOptimizationResult {
  const { capaciteRequiseAh, tensionSystemeV, energieJourWh, autonomieDemandeeJours, seuils } = input;
  const configurations: BatteryConfigurationOption[] = [];
  const blocking: string[] = [];

  if (!(capaciteRequiseAh > 0) || !Number.isFinite(capaciteRequiseAh)) blocking.push('La capacité requise doit être strictement positive et disponible.');
  if (!(tensionSystemeV > 0) || !Number.isFinite(tensionSystemeV)) blocking.push('La tension du système doit être strictement positive et disponible.');
  if (blocking.length > 0) return { configurations, recommandee: null, contraintesBloquantes: blocking, prixDisponible: false };

  const candidates: Array<{ id: string; reference: string; batterie: Batterie; item: BatteryCatalogItem | null }> = [];
  const chosenItem = input.articleCatalogueChoisi;
  candidates.push({
    id: chosenItem?.id ?? 'custom',
    reference: chosenItem ? `${chosenItem.manufacturer} ${chosenItem.model}` : `Batterie personnalisée ${input.batterie.tensionNominale} V / ${input.batterie.capaciteAh} Ah`,
    batterie: input.batterie,
    item: chosenItem,
  });

  const alreadyIncluded = new Set(chosenItem ? [chosenItem.id] : []);
  for (const item of input.catalogue) {
    if (alreadyIncluded.has(item.id)) continue;
    if (mapBatteryTechnology(item.technology) !== input.batterie.technologie) continue;
    if (!(item.nominalVoltage && item.nominalVoltage > 0 && item.nominalCapacityAh && item.nominalCapacityAh > 0)) continue;

    candidates.push({
      id: item.id,
      reference: `${item.manufacturer} ${item.model}`,
      batterie: {
        tensionNominale: item.nominalVoltage,
        capaciteAh: item.nominalCapacityAh,
        technologie: mapBatteryTechnology(item.technology),
        dodRecommande: item.recommendedDoD !== null && item.recommendedDoD !== undefined
          ? item.recommendedDoD / 100
          : input.batterie.dodRecommande,
        rendement: input.batterie.rendement,
      },
      item,
    });
  }

  for (const candidate of candidates) {
    const ratio = tensionSystemeV / candidate.batterie.tensionNominale;
    const series = Math.round(ratio);
    const voltageCompatible = series > 0 && Math.abs(series * candidate.batterie.tensionNominale - tensionSystemeV) <= 0.01;
    if (!voltageCompatible) continue;

    const lower = Math.floor(capaciteRequiseAh / candidate.batterie.capaciteAh);
    const upper = Math.ceil(capaciteRequiseAh / candidate.batterie.capaciteAh);
    const branches = [...new Set([Math.max(1, lower), Math.max(1, upper), Math.max(1, upper + 1), ...(candidate.id === (chosenItem?.id ?? 'custom') && input.branchesManuelles ? [input.branchesManuelles] : [])])]
      .filter((count) => count <= MAX_PARALLEL_BRANCHES_TO_COMPARE)
      .sort((a, b) => a - b);

    for (const parallel of branches) {
      const configuration = construireConfigurationBatterie(candidate.batterie, parallel, tensionSystemeV);
      if (!configuration.compatible) continue;
      const installedAh = configuration.capaciteTotaleAh;
      const signedDeltaAh = installedAh - capaciteRequiseAh;
      const signedDeltaPct = (signedDeltaAh / capaciteRequiseAh) * 100;
      const deficitAh = Math.max(0, -signedDeltaAh);
      const surplusAh = Math.max(0, signedDeltaAh);
      const diagnosis = classifyBatterySizing(capaciteRequiseAh, installedAh, seuils);
      const constraints: string[] = [];
      const batteryPowerLimit = candidate.item?.maxPower ?? (candidate.item?.maxDischargeCurrent && candidate.item.nominalVoltage
        ? candidate.item.maxDischargeCurrent * candidate.item.nominalVoltage
        : null);
      if (input.puissanceRequiseBatterieW && batteryPowerLimit !== null && batteryPowerLimit !== undefined &&
          batteryPowerLimit * configuration.totalBatteries < input.puissanceRequiseBatterieW) {
        constraints.push(`La puissance de décharge documentée de la configuration (${(batteryPowerLimit * configuration.totalBatteries).toFixed(0)} W) est inférieure au besoin (${input.puissanceRequiseBatterieW.toFixed(0)} W).`);
      }
      const maxChargeCurrent = candidate.item?.maxChargeCurrent ?? candidate.item?.chargeCurrentA ?? null;
      const chargeCurrentPerBranch = (input.courantChargeA ?? 0) / configuration.enParallele;
      if (maxChargeCurrent !== null && maxChargeCurrent !== undefined && maxChargeCurrent > 0 && chargeCurrentPerBranch > maxChargeCurrent) {
        constraints.push(`Le courant de charge estimé par branche (${chargeCurrentPerBranch.toFixed(1)} A) dépasse la limite documentée (${maxChargeCurrent.toFixed(1)} A).`);
      }
      const publishedUsableEnergy = candidate.item?.usableEnergyKWh;
      const usableEnergyWh = publishedUsableEnergy !== null && publishedUsableEnergy !== undefined && publishedUsableEnergy > 0
        ? publishedUsableEnergy * 1000 * configuration.totalBatteries
        : configuration.energieUtilisableWh;
      const autonomyAvailable = energieJourWh > 0 && Number.isFinite(usableEnergyWh) && usableEnergyWh >= 0;
      const autonomy = autonomyAvailable ? usableEnergyWh / energieJourWh : null;
      const autonomyBasis = !autonomyAvailable ? 'indisponible' : publishedUsableEnergy ? 'fiche-fabricant' : 'hypothese';
      const unitPrice = candidate.item?.unitPrice;
      const cost = typeof unitPrice === 'number' && Number.isFinite(unitPrice) && unitPrice >= 0
        ? unitPrice * configuration.totalBatteries
        : null;
      const tolerance = Number.isFinite(input.toleranceDeficitPourcent) ? Math.max(0, input.toleranceDeficitPourcent) : 0;
      const withinTolerance = deficitAh > 0 && Math.abs(signedDeltaPct) <= tolerance;

      let recommendation: string;
      if (deficitAh > 0) {
        recommendation = withinTolerance
          ? `Déficit de ${deficitAh.toFixed(1)} Ah (${Math.abs(signedDeltaPct).toFixed(2)} %). Candidate dans la tolérance paramétrée, mais à valider explicitement; elle n’est pas conforme automatiquement.`
          : `Déficit de ${deficitAh.toFixed(1)} Ah (${Math.abs(signedDeltaPct).toFixed(2)} %). Ne couvre pas le besoin sans validation de l’utilisateur.`;
      } else if (surplusAh > 0) {
        recommendation = `Couvre le besoin avec un surplus de ${surplusAh.toFixed(1)} Ah (${signedDeltaPct.toFixed(2)} %). Vérifier l’intérêt du surplus et les limites fabricant.`;
      } else {
        recommendation = 'La capacité installée correspond au besoin, sous réserve des contraintes techniques et des hypothèses retenues.';
      }
      if (autonomy !== null) recommendation += ` Autonomie indicative : ${autonomy.toFixed(2)} jour(s), non garantie.`;

      configurations.push({
        id: `${candidate.id}:${parallel}`,
        reference: candidate.reference,
        batterie: candidate.batterie,
        articleCatalogue: candidate.item,
        configuration,
        capaciteRequiseAh,
        ecartAh: signedDeltaAh,
        ecartPourcent: signedDeltaPct,
        deficitAh,
        surplusAh,
        couverturePourcent: (installedAh / capaciteRequiseAh) * 100,
        diagnostic: diagnosis,
        dansToleranceDeficit: withinTolerance,
        autonomieEstimeeJours: autonomy,
        autonomieDemandeeJours,
        ecartAutonomieJours: autonomy === null ? null : autonomy - autonomieDemandeeJours,
        autonomieEstimation: autonomyBasis,
        coutTotal: cost,
        contraintes: constraints,
        recommandation: recommendation,
      });
    }
  }

  const compatible = configurations.filter((option) => option.configuration.compatible);
  const covered = compatible.filter((option) => option.deficitAh === 0 && option.contraintes.length === 0);
  covered.sort((a, b) => a.surplusAh - b.surplusAh ||
    Math.abs(a.ecartAutonomieJours ?? 0) - Math.abs(b.ecartAutonomieJours ?? 0) ||
    a.configuration.totalBatteries - b.configuration.totalBatteries ||
    (a.coutTotal ?? Number.POSITIVE_INFINITY) - (b.coutTotal ?? Number.POSITIVE_INFINITY));

  const allWithCompatibleVoltage = compatible.length > 0;
  if (!allWithCompatibleVoltage) blocking.push('Aucune référence comparable n’a une tension nominale compatible avec le système et une capacité documentée.');
  const hasPrices = compatible.some((option) => option.coutTotal !== null);
  return {
    configurations: compatible.sort((a, b) =>
      Number(a.deficitAh > 0) - Number(b.deficitAh > 0) ||
      Math.abs(a.ecartAh) - Math.abs(b.ecartAh) ||
      a.configuration.totalBatteries - b.configuration.totalBatteries ||
      (a.coutTotal ?? Number.POSITIVE_INFINITY) - (b.coutTotal ?? Number.POSITIVE_INFINITY)),
    recommandee: covered[0] ?? null,
    contraintesBloquantes: blocking,
    prixDisponible: hasPrices,
  };
}

export const STANDARD_BATTERY_CAPACITIES_AH = [
  50, 65, 75, 80, 90, 100, 110, 120, 130, 140, 150,
  165, 180, 200, 220, 230, 240, 250, 260, 280, 300,
  314, 330, 350, 400, 450, 500,
];

export interface BatteryProposal {
  id: string;
  label: string;
  isCatalog: boolean;
  articleCatalogue: BatteryCatalogItem | null;
  batterie: Batterie;
  configuration: ConfigurationBatterie;
  capaciteRequiseAh: number;
  ecartAh: number;
  ecartPourcent: number;
  deficitAh: number;
  surplusAh: number;
}

export interface CloseBatteryProposals {
  tensionCompatible: boolean;
  configurationsChoisies: BatteryProposal[];
  alternativesProches: BatteryProposal[];
}

export function proposerOptionsBatterieProches(input: {
  batterie: Batterie;
  articleCatalogueChoisi: BatteryCatalogItem | null;
  catalogue: BatteryCatalogItem[];
  capaciteRequiseAh: number;
  tensionSystemeV: number;
  maxAlternatives?: number;
}): CloseBatteryProposals {
  const { batterie, articleCatalogueChoisi, catalogue, capaciteRequiseAh, tensionSystemeV, maxAlternatives = 6 } = input;
  if (!(capaciteRequiseAh > 0) || !Number.isFinite(capaciteRequiseAh) || !(tensionSystemeV > 0) || !Number.isFinite(tensionSystemeV)) {
    return { tensionCompatible: false, configurationsChoisies: [], alternativesProches: [] };
  }

  const buildProposal = (
    id: string,
    label: string,
    candidate: Batterie,
    parallel: number,
    item: BatteryCatalogItem | null,
  ): BatteryProposal | null => {
    const configuration = construireConfigurationBatterie(candidate, parallel, tensionSystemeV);
    if (!configuration.compatible) return null;
    const ecartAh = configuration.capaciteTotaleAh - capaciteRequiseAh;
    const ecartPourcent = (ecartAh / capaciteRequiseAh) * 100;
    return {
      id,
      label,
      isCatalog: item !== null,
      articleCatalogue: item,
      batterie: candidate,
      configuration,
      capaciteRequiseAh,
      ecartAh,
      ecartPourcent,
      deficitAh: Math.max(0, -ecartAh),
      surplusAh: Math.max(0, ecartAh),
    };
  };

  // 1. Closest configurations (lower / upper parallel branches) for the battery chosen by the user.
  const chosenValid = Number.isFinite(batterie.tensionNominale) && batterie.tensionNominale > 0 &&
    Number.isFinite(batterie.capaciteAh) && batterie.capaciteAh > 0;
  const chosenSeries = chosenValid ? Math.round(tensionSystemeV / batterie.tensionNominale) : 0;
  const tensionCompatible = chosenSeries >= 1 && Math.abs(chosenSeries * batterie.tensionNominale - tensionSystemeV) <= 0.01;

  const configurationsChoisies: BatteryProposal[] = [];
  const chosenId = articleCatalogueChoisi?.id ?? 'custom';
  const chosenLabel = articleCatalogueChoisi
    ? `${articleCatalogueChoisi.manufacturer} ${articleCatalogueChoisi.model}`
    : `${batterie.technologie} ${batterie.tensionNominale} V / ${batterie.capaciteAh} Ah`;

  if (tensionCompatible) {
    const lower = Math.max(1, Math.floor(capaciteRequiseAh / batterie.capaciteAh));
    const upper = Math.max(1, Math.ceil(capaciteRequiseAh / batterie.capaciteAh));
    const branches = [...new Set([lower, upper])].filter((n) => n <= MAX_PARALLEL_BRANCHES_TO_COMPARE).sort((a, b) => a - b);
    for (const parallel of branches) {
      const proposal = buildProposal(`${chosenId}:${parallel}`, chosenLabel, batterie, parallel, articleCatalogueChoisi);
      if (proposal) configurationsChoisies.push(proposal);
    }
  }

  // 2. Alternative batteries close to the required capacity (catalog models + standard market capacities).
  const rawAlternatives: BatteryProposal[] = [];
  const seenKeys = new Set<string>();
  const keyOf = (p: BatteryProposal) =>
    `${p.batterie.tensionNominale}|${p.batterie.capaciteAh}|${p.configuration.enSerie}|${p.configuration.enParallele}`;

  for (const cfg of configurationsChoisies) {
    seenKeys.add(keyOf(cfg));
  }

  // Real catalog items matching the selected technology (prioritized over generic standards).
  for (const item of catalogue) {
    if (articleCatalogueChoisi && item.id === articleCatalogueChoisi.id) continue;
    if (mapBatteryTechnology(item.technology) !== batterie.technologie) continue;
    if (!(item.nominalVoltage && item.nominalVoltage > 0 && item.nominalCapacityAh && item.nominalCapacityAh > 0)) continue;
    const series = Math.round(tensionSystemeV / item.nominalVoltage);
    if (series < 1 || Math.abs(series * item.nominalVoltage - tensionSystemeV) > 0.01) continue;

    const candidate: Batterie = {
      tensionNominale: item.nominalVoltage,
      capaciteAh: item.nominalCapacityAh,
      technologie: mapBatteryTechnology(item.technology),
      dodRecommande: item.recommendedDoD !== null && item.recommendedDoD !== undefined
        ? item.recommendedDoD / 100
        : batterie.dodRecommande,
      rendement: batterie.rendement,
    };
    const lower = Math.max(1, Math.floor(capaciteRequiseAh / item.nominalCapacityAh));
    const upper = Math.max(1, Math.ceil(capaciteRequiseAh / item.nominalCapacityAh));
    const branches = [...new Set([lower, upper])].filter((n) => n <= MAX_PARALLEL_BRANCHES_TO_COMPARE);
    for (const parallel of branches) {
      const proposal = buildProposal(
        `${item.id}:${parallel}`,
        `${item.manufacturer} ${item.model}`,
        candidate,
        parallel,
        item,
      );
      if (proposal) rawAlternatives.push(proposal);
    }
  }

  // Standard capacities for the user's chosen voltage (or compatible standard voltages if chosen voltage is incompatible).
  const candidateVoltages = tensionCompatible
    ? [batterie.tensionNominale]
    : [12, 24, 48].filter((v) => {
        const s = Math.round(tensionSystemeV / v);
        return s >= 1 && Math.abs(s * v - tensionSystemeV) <= 0.01;
      });

  for (const voltage of candidateVoltages) {
    for (const capacityAh of STANDARD_BATTERY_CAPACITIES_AH) {
      const candidate: Batterie = {
        ...batterie,
        tensionNominale: voltage,
        capaciteAh: capacityAh,
      };
      const lower = Math.max(1, Math.floor(capaciteRequiseAh / capacityAh));
      const upper = Math.max(1, Math.ceil(capaciteRequiseAh / capacityAh));
      const branches = [...new Set([lower, upper])].filter((n) => n <= MAX_PARALLEL_BRANCHES_TO_COMPARE);
      for (const parallel of branches) {
        const proposal = buildProposal(
          `std-${voltage}-${capacityAh}:${parallel}`,
          `${batterie.technologie} ${voltage} V / ${capacityAh} Ah`,
          candidate,
          parallel,
          null,
        );
        if (proposal) rawAlternatives.push(proposal);
      }
    }
  }

  // Keep only genuinely close options (no extreme deficits like -85% and no huge oversizing).
  const close = rawAlternatives.filter((p) => {
    const pct = p.ecartPourcent;
    return pct >= -20 && pct <= 40;
  });

  // Sort by proximity to the real need, preferring catalog items, fewer parallel branches, and fewer units on ties.
  close.sort((a, b) =>
    Math.abs(a.ecartAh) - Math.abs(b.ecartAh) ||
    Number(b.isCatalog) - Number(a.isCatalog) ||
    a.configuration.enParallele - b.configuration.enParallele ||
    a.configuration.totalBatteries - b.configuration.totalBatteries,
  );

  // Deduplicate by electrical configuration (same voltage, capacity, series, parallel).
  const deduped: BatteryProposal[] = [];
  for (const option of close) {
    const key = keyOf(option);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(option);
  }

  // Return a balanced shortlist: closest deficit options + closest surplus/exact options.
  const deficits = deduped.filter((p) => p.deficitAh > 0).slice(0, 2);
  const surplus = deduped.filter((p) => p.deficitAh === 0).slice(0, Math.max(0, maxAlternatives - deficits.length));
  const combined = [...deficits, ...surplus];
  if (combined.length < maxAlternatives) {
    const usedIds = new Set(combined.map((p) => p.id));
    for (const option of deduped) {
      if (combined.length >= maxAlternatives) break;
      if (!usedIds.has(option.id)) {
        combined.push(option);
        usedIds.add(option.id);
      }
    }
  }

  combined.sort((a, b) =>
    Math.abs(a.ecartAh) - Math.abs(b.ecartAh) ||
    a.configuration.totalBatteries - b.configuration.totalBatteries,
  );

  return {
    tensionCompatible,
    configurationsChoisies,
    alternativesProches: combined,
  };
}
