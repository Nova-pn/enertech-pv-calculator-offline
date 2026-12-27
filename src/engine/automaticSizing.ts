import type { BatteryCatalogItem, InverterCatalogItem, PanelCatalogItem, RegulatorCatalogItem } from '../data/catalog';
import { parseVoltageRange } from '../data/catalog';
import type { Batterie, ConfigurationBatterie, LimitesOnduleurRegulateur } from '../types';
import { calculerNombrePanneaux, trouverConfigurationBatterie, trouverConfigurationSeriParallele } from './calculations';

export interface SelectionAutomatique<T> {
  equipement: T | null;
  candidats: T[];
  raisons: string[];
  candidatsCompatibles: number;
}

export interface RecommendationBatterie extends SelectionAutomatique<BatteryCatalogItem> {
  configuration: ConfigurationBatterie | null;
  ratio: number | null;
  ratioCibleRespecte: boolean;
  configurations: Array<{ item: BatteryCatalogItem; configuration: ConfigurationBatterie; ratio: number; ratioCibleRespecte: boolean }>;
}

export function selectionnerPanneauAutomatique(items: PanelCatalogItem[], puissancePvRequiseW: number, limites: LimitesOnduleurRegulateur): SelectionAutomatique<PanelCatalogItem> & { configuration: ReturnType<typeof trouverConfigurationSeriParallele> | null; configurations: Array<{ item: PanelCatalogItem; configuration: ReturnType<typeof trouverConfigurationSeriParallele> }> } {
  const candidats = items.flatMap((item) => {
    const panneau = { puissanceW: item.powerWp, voc: item.voc, vmp: item.vmp, isc: item.isc, imp: item.imp };
    const sizing = calculerNombrePanneaux(puissancePvRequiseW, panneau);
    const configuration = trouverConfigurationSeriParallele(panneau, sizing.nombrePanneaux, limites);
    return configuration.compatible ? [{ item, configuration }] : [];
  }).sort((a, b) => a.configuration.puissanceChamp - b.configuration.puissanceChamp || a.item.powerWp - b.item.powerWp);
  return { equipement: candidats[0]?.item ?? null, candidats: candidats.map(({ item }) => item), configurations: candidats, configuration: candidats[0]?.configuration ?? null, candidatsCompatibles: candidats.length, raisons: candidats[0] ? ['Panneau retenu avec la plus faible puissance installée compatible avec la demande et les limites électriques.'] : ['Aucun panneau du catalogue ne permet une configuration série/parallèle compatible avec les limites saisies.'] };
}

export interface BesoinOnduleurAutomatique {
  puissanceMinW: number;
  puissancePvW: number;
  tensionBatterieV?: number;
  architectureHybride?: boolean;
}

export interface BesoinRegulateurAutomatique {
  type: 'MPPT' | 'PWM';
  tensionBatterieV: number;
  courantRecommandeA: number;
  tensionPvVocV?: number;
  puissancePvW?: number;
}

function voltageSupports(value: string | number | null | undefined, target: number): boolean {
  if (typeof value === 'number') return value >= target;
  if (!value) return false;
  const range = parseVoltageRange(value);
  if (range) return target >= range.min && target <= range.max;
  const voltages = value.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return voltages.some((v) => Math.abs(v - target) < 0.51);
}

function batteryAsEngineInput(item: BatteryCatalogItem): Batterie | null {
  if (!item.nominalVoltage || !item.nominalCapacityAh || item.nominalVoltage <= 0 || item.nominalCapacityAh <= 0) return null;
  const maxDod = item.recommendedDoD ?? item.maxDoD;
  if (!maxDod || maxDod <= 0 || maxDod > 100) return null;
  return {
    tensionNominale: item.nominalVoltage,
    capaciteAh: item.nominalCapacityAh,
    technologie: item.technology.toLowerCase().includes('lithium') || item.technology.toLowerCase().includes('lifepo') ? 'Lithium' :
      item.technology.toLowerCase().includes('agm') ? 'AGM' : item.technology.toLowerCase().includes('gel') ? 'GEL' :
      item.technology.toLowerCase().includes('plomb') || item.technology.toLowerCase().includes('lead') ? 'Plomb' : 'Autre',
    dodRecommande: maxDod / 100,
    rendement: item.technology.toLowerCase().includes('lithium') || item.technology.toLowerCase().includes('lifepo') ? 0.95 : 0.9,
  };
}

/** Choisit d'abord un ratio 1–1,25 avec au plus deux branches parallèles, puis la configuration la plus proche. */
export function selectionnerBatterieAutomatique(
  items: BatteryCatalogItem[],
  capaciteAhRequise: number,
  tensionSysteme: number,
  puissanceOnduleurW?: number,
): RecommendationBatterie {
  const candidats = items.flatMap((item) => {
    const input = batteryAsEngineInput(item);
    if (!input) return [];
    const config = trouverConfigurationBatterie(input, capaciteAhRequise, tensionSysteme);
    if (!config.compatible || config.enParallele < 1) return [];
    const puissanceMax = item.maxPower ?? (item.maxDischargeCurrent && item.nominalVoltage ? item.maxDischargeCurrent * item.nominalVoltage : null);
    if (puissanceOnduleurW && (!puissanceMax || puissanceMax * config.totalBatteries < puissanceOnduleurW)) return [];
    const ratio = config.capaciteTotaleAh / capaciteAhRequise;
    return [{ item, config, ratio, ratioCibleRespecte: config.enParallele <= 2 && ratio >= 1 && ratio <= 1.25 }];
  });
  const sorted = candidats.sort((a, b) =>
    Number(b.ratioCibleRespecte) - Number(a.ratioCibleRespecte) ||
    Number(a.config.enParallele > 2) - Number(b.config.enParallele > 2) ||
    a.config.totalBatteries - b.config.totalBatteries ||
    Math.abs(a.ratio - 1.125) - Math.abs(b.ratio - 1.125) ||
    (a.item.nominalEnergyKWh ?? Number.POSITIVE_INFINITY) - (b.item.nominalEnergyKWh ?? Number.POSITIVE_INFINITY),
  );
  return {
    equipement: sorted[0]?.item ?? null,
    candidats: sorted.map(({ item }) => item),
    configuration: sorted[0]?.config ?? null,
    ratio: sorted[0]?.ratio ?? null,
    ratioCibleRespecte: sorted[0]?.ratioCibleRespecte ?? false,
    configurations: sorted.map(({ item, config, ratio, ratioCibleRespecte }) => ({ item, configuration: config, ratio, ratioCibleRespecte })),
    candidatsCompatibles: sorted.length,
    raisons: sorted[0] ? [sorted[0].ratioCibleRespecte ? 'Batterie retenue dans la plage de ratio 1 à 1,25 avec au plus deux branches parallèles.' : 'Aucune configuration ne respecte entièrement la plage 1 à 1,25 avec au plus deux branches parallèles : voici la plus proche.'] : ['Aucune batterie du catalogue ne couvre simultanément la tension, la capacité et la puissance demandées.'],
  };
}

/** Choisit le plus petit onduleur couvrant la puissance continue, le champ PV et la batterie si nécessaire. */
export function selectionnerOnduleurAutomatique(
  items: InverterCatalogItem[],
  besoin: BesoinOnduleurAutomatique,
): SelectionAutomatique<InverterCatalogItem> {
  const candidats = items.filter((item) => {
    if (!Number.isFinite(item.nominalPowerW) || item.nominalPowerW < besoin.puissanceMinW) return false;
    if (!Number.isFinite(item.maxPvPowerW) || item.maxPvPowerW < besoin.puissancePvW) return false;
    if (besoin.architectureHybride && besoin.tensionBatterieV && !voltageSupports(item.batteryVoltageRange, besoin.tensionBatterieV)) return false;
    return true;
  }).sort((a, b) => a.nominalPowerW - b.nominalPowerW || a.maxPvPowerW - b.maxPvPowerW);
  return {
    equipement: candidats[0] ?? null,
    candidats,
    candidatsCompatibles: candidats.length,
    raisons: candidats[0] ? ['Onduleur compatible retenu au plus près de la puissance requise, sans sous-dimensionnement.'] : ['Aucun onduleur du catalogue ne couvre simultanément la puissance AC, la puissance PV et la tension batterie demandées.'],
  };
}

/** Choisit le calibre MPPT minimal couvrant courant, Voc et puissance à la tension système. */
export function selectionnerRegulateurAutomatique(
  items: RegulatorCatalogItem[],
  besoin: BesoinRegulateurAutomatique,
): SelectionAutomatique<RegulatorCatalogItem> {
  const candidats = items.filter((item) => {
    if (item.type !== besoin.type || item.maxChargeCurrentA < besoin.courantRecommandeA) return false;
    if (!voltageSupports(item.batteryVoltage, besoin.tensionBatterieV)) return false;
    if (besoin.tensionPvVocV && (typeof item.maxPvVoltageV !== 'number' || item.maxPvVoltageV < besoin.tensionPvVocV)) return false;
    const maxPower = besoin.tensionBatterieV === 12 ? item.maxPvPowerW12v : besoin.tensionBatterieV === 24 ? item.maxPvPowerW24v : item.maxPvPowerW48v;
    if (besoin.puissancePvW && maxPower !== null && maxPower !== undefined && maxPower < besoin.puissancePvW) return false;
    return true;
  }).sort((a, b) => a.maxChargeCurrentA - b.maxChargeCurrentA || (Number(a.maxPvVoltageV) || Infinity) - (Number(b.maxPvVoltageV) || Infinity));
  return {
    equipement: candidats[0] ?? null,
    candidats,
    candidatsCompatibles: candidats.length,
    raisons: candidats[0] ? ['Contrôleur compatible retenu avec le plus petit calibre couvrant le courant et les limites PV.'] : ['Aucun contrôleur du catalogue ne couvre simultanément la tension batterie, le courant et les limites PV demandés.'],
  };
}
