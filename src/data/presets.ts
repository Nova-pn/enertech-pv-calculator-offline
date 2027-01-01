import type { Appareil, ProjectState } from '../types';
import { DEFAULT_BATTERY_OPTIMIZATION_SETTINGS } from '../engine/batteryOptimization';

export interface AppliancePreset {
  id: string;
  label: string;
  nom: string;
  puissanceW: number;
  quantite: number;
  heuresParJour: number;
  demarrageImportant: boolean;
  puissanceDemarrageW: number | null;
}

export const APPLIANCE_PRESETS: AppliancePreset[] = [
  { id: 'led', label: 'Ampoule LED (10 W)', nom: 'Ampoule LED', puissanceW: 10, quantite: 4, heuresParJour: 6, demarrageImportant: false, puissanceDemarrageW: null },
  { id: 'fan', label: 'Ventilateur (60 W)', nom: 'Ventilateur', puissanceW: 60, quantite: 1, heuresParJour: 8, demarrageImportant: true, puissanceDemarrageW: 120 },
  { id: 'tv', label: 'Télévision (100 W)', nom: 'Télévision', puissanceW: 100, quantite: 1, heuresParJour: 5, demarrageImportant: false, puissanceDemarrageW: null },
  { id: 'wifi', label: 'Box Wi-Fi (12 W)', nom: 'Box Wi-Fi', puissanceW: 12, quantite: 1, heuresParJour: 24, demarrageImportant: false, puissanceDemarrageW: null },
  { id: 'laptop', label: 'Ordinateur (65 W)', nom: 'Ordinateur portable', puissanceW: 65, quantite: 1, heuresParJour: 6, demarrageImportant: false, puissanceDemarrageW: null },
  { id: 'fridge', label: 'Réfrigérateur (150 W)', nom: 'Réfrigérateur', puissanceW: 150, quantite: 1, heuresParJour: 10, demarrageImportant: true, puissanceDemarrageW: 900 },
  { id: 'freezer', label: 'Congélateur (250 W)', nom: 'Congélateur', puissanceW: 250, quantite: 1, heuresParJour: 8, demarrageImportant: true, puissanceDemarrageW: 1200 },
  { id: 'pump', label: 'Pompe à eau (750 W)', nom: 'Pompe à eau', puissanceW: 750, quantite: 1, heuresParJour: 2, demarrageImportant: true, puissanceDemarrageW: 2250 },
  { id: 'ac', label: 'Climatiseur (1200 W)', nom: 'Climatiseur split', puissanceW: 1200, quantite: 1, heuresParJour: 5, demarrageImportant: true, puissanceDemarrageW: 2800 },
];

export interface SolarCityPreset {
  id: string;
  city: string;
  country: string;
  hsp: number;
}

export const SOLAR_CITY_PRESETS: SolarCityPreset[] = [
  { id: 'cotonou', city: 'Cotonou', country: 'Bénin', hsp: 5.0 },
  { id: 'parakou', city: 'Parakou', country: 'Bénin', hsp: 5.6 },
  { id: 'lome', city: 'Lomé', country: 'Togo', hsp: 5.1 },
  { id: 'abidjan', city: 'Abidjan', country: 'Côte d’Ivoire', hsp: 4.8 },
  { id: 'bouake', city: 'Bouaké', country: 'Côte d’Ivoire', hsp: 5.3 },
  { id: 'dakar', city: 'Dakar', country: 'Sénégal', hsp: 5.8 },
  { id: 'ouaga', city: 'Ouagadougou', country: 'Burkina Faso', hsp: 6.0 },
  { id: 'bamako', city: 'Bamako', country: 'Mali', hsp: 5.9 },
  { id: 'niamey', city: 'Niamey', country: 'Niger', hsp: 6.1 },
  { id: 'accra', city: 'Accra', country: 'Ghana', hsp: 5.0 },
  { id: 'lagos', city: 'Lagos', country: 'Nigeria', hsp: 4.7 },
  { id: 'douala', city: 'Douala', country: 'Cameroun', hsp: 4.3 },
  { id: 'yaounde', city: 'Yaoundé', country: 'Cameroun', hsp: 4.8 },
  { id: 'libreville', city: 'Libreville', country: 'Gabon', hsp: 4.4 },
  { id: 'kinshasa', city: 'Kinshasa', country: 'RDC', hsp: 4.6 },
  { id: 'casablanca', city: 'Casablanca', country: 'Maroc', hsp: 5.4 },
  { id: 'paris', city: 'Paris', country: 'France', hsp: 3.3 },
];

export interface DemoProjectTemplate {
  id: string;
  name: string;
  summary: string;
  badge: string;
  buildState: () => ProjectState;
}

function makeDevice(data: Omit<Appareil, 'id'>): Appareil {
  return { ...data, id: crypto.randomUUID() };
}

const DEFAULT_MONTHLY_HSP = [0.88, 0.92, 0.98, 1.03, 1.06, 1.08, 1.08, 1.05, 1.02, 0.98, 0.93, 0.89];

export const DEMO_PROJECTS: DemoProjectTemplate[] = [
  {
    id: 'demo-petite-maison',
    name: 'Petite maison autonome (12 V)',
    summary: 'Éclairage LED, ventilateurs, télévision et box Wi-Fi — idéal pour découvrir l’outil.',
    badge: '12 V · Simple',
    buildState: () => ({
      info: {
        nomProjet: 'Petite maison autonome',
        nomClient: 'Client exemple',
        localisation: 'Cotonou, Bénin',
        typeInstallation: 'Résidentielle',
        tensionSysteme: 12,
        objectif: 'Site isolé',
        architectureSysteme: 'Simple',
      },
      appareils: [
        makeDevice({ nom: 'Ampoule LED', puissanceW: 10, quantite: 6, heuresParJour: 6, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Ventilateur', puissanceW: 60, quantite: 2, heuresParJour: 8, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: 120 }),
        makeDevice({ nom: 'Télévision', puissanceW: 80, quantite: 1, heuresParJour: 4, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Box Wi-Fi', puissanceW: 12, quantite: 1, heuresParJour: 24, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
      ],
      solaire: { hsp: 5.0, rendementGlobal: 0.75, azimutDeg: 0, inclinaisonDeg: 12, ombragePourcent: 0, profilMensuelHsp: DEFAULT_MONTHLY_HSP, profilConsommationMensuel: Array(12).fill(1) },
      panneau: { puissanceW: 550, voc: 49.5, vmp: 41.5, isc: 14.0, imp: 13.3 },
      panneauChoisi: null,
      limites: { tensionPvMax: 150, tensionMpptMin: 30, tensionMpptMax: 120, courantPvMax: 60 },
      configurationPVManuelle: null,
      batterieParams: { autonomieJours: 1, dod: 0.5, rendementBatterie: 0.95 },
      batterie: { tensionNominale: 12, capaciteAh: 200, technologie: 'GEL', dodRecommande: 0.5, rendement: 0.9 },
      batterieChoisie: null,
      optimisationBatterie: DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
      onduleurParams: { margePourcent: 20 },
      onduleurChoisi: null,
      regulateurParams: { type: 'MPPT', margePourcent: 25, calibreChoisi: 60 },
      regulateurChoisi: null,
      cablage: { longueurAllerM: 8, chuteTensionMaxPourcent: 3 },
      cableChoisi: null,
      protectionChoisie: null,
      pompe: null,
      economie: { investissementInitial: 0, tarifAchatKwh: 150, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 1, coutRemplacement: 0, anneeRemplacement: 10, dureeAnalyseAnnees: 20, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 },
    }),
  },
  {
    id: 'demo-villa-familiale',
    name: 'Villa familiale avec frigo (24 V)',
    summary: 'Réfrigérateur, éclairage, ventilateurs, TV et informatique pour un foyer complet.',
    badge: '24 V · Simple',
    buildState: () => ({
      info: {
        nomProjet: 'Villa familiale 24 V',
        nomClient: 'Client exemple',
        localisation: 'Abidjan, Côte d’Ivoire',
        typeInstallation: 'Résidentielle',
        tensionSysteme: 24,
        objectif: 'Autoconsommation',
        architectureSysteme: 'Simple',
      },
      appareils: [
        makeDevice({ nom: 'Réfrigérateur', puissanceW: 150, quantite: 1, heuresParJour: 10, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: 900 }),
        makeDevice({ nom: 'Ampoule LED', puissanceW: 10, quantite: 8, heuresParJour: 6, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Ventilateur', puissanceW: 60, quantite: 3, heuresParJour: 8, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: 120 }),
        makeDevice({ nom: 'Télévision', puissanceW: 100, quantite: 1, heuresParJour: 5, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Box Wi-Fi', puissanceW: 12, quantite: 1, heuresParJour: 24, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
      ],
      solaire: { hsp: 4.8, rendementGlobal: 0.75, azimutDeg: 0, inclinaisonDeg: 10, ombragePourcent: 0, profilMensuelHsp: DEFAULT_MONTHLY_HSP, profilConsommationMensuel: Array(12).fill(1) },
      panneau: { puissanceW: 550, voc: 49.5, vmp: 41.5, isc: 14.0, imp: 13.3 },
      panneauChoisi: null,
      limites: { tensionPvMax: 250, tensionMpptMin: 60, tensionMpptMax: 220, courantPvMax: 40 },
      configurationPVManuelle: null,
      batterieParams: { autonomieJours: 1, dod: 0.8, rendementBatterie: 0.95 },
      batterie: { tensionNominale: 24, capaciteAh: 200, technologie: 'Lithium', dodRecommande: 0.8, rendement: 0.95 },
      batterieChoisie: null,
      optimisationBatterie: DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
      onduleurParams: { margePourcent: 20 },
      onduleurChoisi: null,
      regulateurParams: { type: 'MPPT', margePourcent: 25, calibreChoisi: 80 },
      regulateurChoisi: null,
      cablage: { longueurAllerM: 12, chuteTensionMaxPourcent: 3 },
      cableChoisi: null,
      protectionChoisie: null,
      pompe: null,
      economie: { investissementInitial: 0, tarifAchatKwh: 150, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 1, coutRemplacement: 0, anneeRemplacement: 10, dureeAnalyseAnnees: 20, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 },
    }),
  },
  {
    id: 'demo-boutique-hybride',
    name: 'Boutique & bureau hybride (48 V)',
    summary: 'Système hybride 48 V avec congélateur, climatiseur, ordinateurs et éclairage.',
    badge: '48 V · Hybride',
    buildState: () => ({
      info: {
        nomProjet: 'Boutique & bureau hybride',
        nomClient: 'Entreprise exemple',
        localisation: 'Dakar, Sénégal',
        typeInstallation: 'Commerciale',
        tensionSysteme: 48,
        objectif: 'Système hybride',
        architectureSysteme: 'Hybride',
      },
      appareils: [
        makeDevice({ nom: 'Climatiseur split', puissanceW: 1200, quantite: 1, heuresParJour: 5, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: 2800 }),
        makeDevice({ nom: 'Congélateur', puissanceW: 250, quantite: 1, heuresParJour: 8, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: 1200 }),
        makeDevice({ nom: 'Ordinateur portable', puissanceW: 65, quantite: 3, heuresParJour: 8, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Ampoule LED', puissanceW: 15, quantite: 10, heuresParJour: 8, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
        makeDevice({ nom: 'Box Wi-Fi', puissanceW: 15, quantite: 1, heuresParJour: 24, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null }),
      ],
      solaire: { hsp: 5.8, rendementGlobal: 0.75, azimutDeg: 0, inclinaisonDeg: 15, ombragePourcent: 0, profilMensuelHsp: DEFAULT_MONTHLY_HSP, profilConsommationMensuel: Array(12).fill(1) },
      panneau: { puissanceW: 550, voc: 49.5, vmp: 41.5, isc: 14.0, imp: 13.3 },
      panneauChoisi: null,
      limites: { tensionPvMax: 500, tensionMpptMin: 120, tensionMpptMax: 450, courantPvMax: 30 },
      configurationPVManuelle: null,
      batterieParams: { autonomieJours: 1, dod: 0.8, rendementBatterie: 0.95 },
      batterie: { tensionNominale: 48, capaciteAh: 200, technologie: 'Lithium', dodRecommande: 0.8, rendement: 0.95 },
      batterieChoisie: null,
      optimisationBatterie: DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
      onduleurParams: { margePourcent: 20 },
      onduleurChoisi: null,
      regulateurParams: { type: 'MPPT', margePourcent: 25, calibreChoisi: 100 },
      regulateurChoisi: null,
      cablage: { longueurAllerM: 15, chuteTensionMaxPourcent: 3 },
      cableChoisi: null,
      protectionChoisie: null,
      pompe: null,
      economie: { investissementInitial: 0, tarifAchatKwh: 150, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 1, coutRemplacement: 0, anneeRemplacement: 10, dureeAnalyseAnnees: 20, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 },
    }),
  },
];
