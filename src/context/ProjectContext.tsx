import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ProjectState, Appareil } from '../types';
import { DEFAULT_BATTERY_OPTIMIZATION_SETTINGS } from '../engine/batteryOptimization';

const defaultState: ProjectState = {
  info: {
    nomProjet: '',
    nomClient: '',
    localisation: '',
    typeInstallation: 'Résidentielle',
    tensionSysteme: 24,
    objectif: 'Autoconsommation',
    architectureSysteme: 'Simple',
  },
  appareils: [
    { id: crypto.randomUUID(), nom: 'Réfrigérateur', puissanceW: 150, quantite: 1, heuresParJour: 10, coefficient: 1, demarrageImportant: true, puissanceDemarrageW: null },
    { id: crypto.randomUUID(), nom: 'Ampoule LED', puissanceW: 10, quantite: 6, heuresParJour: 6, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null },
  ],
  solaire: { hsp: 5, rendementGlobal: 0.75, azimutDeg: 0, inclinaisonDeg: 25, ombragePourcent: 0, profilMensuelHsp: [0.82, 0.86, 0.94, 1.02, 1.08, 1.12, 1.14, 1.12, 1.04, 0.96, 0.86, 0.82], profilConsommationMensuel: Array(12).fill(1) },
  panneau: { puissanceW: 550, voc: 49.5, vmp: 41.5, isc: 14.0, imp: 13.3 },
  panneauChoisi: null,
  limites: { tensionPvMax: 500, tensionMpptMin: 120, tensionMpptMax: 450, courantPvMax: 30 },
  configurationPVManuelle: null,
  batterieParams: { autonomieJours: 1, dod: 0.5, rendementBatterie: 0.95 },
  batterie: { tensionNominale: 12, capaciteAh: 200, technologie: 'AGM', dodRecommande: 0.5, rendement: 0.9 },
  batterieChoisie: null,
  optimisationBatterie: DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
  onduleurParams: { margePourcent: 20 },
  onduleurChoisi: null,
  regulateurParams: { type: 'MPPT', margePourcent: 25, calibreChoisi: 60 },
  regulateurChoisi: null,
  cablage: { longueurAllerM: 10, chuteTensionMaxPourcent: 3 },
  cableChoisi: null,
  protectionChoisie: null,
  pompe: null,
  economie: { investissementInitial: 0, tarifAchatKwh: 150, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 1, coutRemplacement: 0, anneeRemplacement: 10, dureeAnalyseAnnees: 20, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 },
};

const DRAFT_KEY = 'enertech-project-draft:v2';

function getBatteryOptimizationSettings(state: ProjectState): ProjectState['optimisationBatterie'] {
  return {
    ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
    ...(state.optimisationBatterie || {}),
    seuils: { ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS.seuils, ...(state.optimisationBatterie?.seuils || {}) },
  };
}

function loadDraft(): ProjectState {
  if (typeof localStorage === 'undefined') return defaultState;
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as Partial<ProjectState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultState;
    const savedBatteryOptimization = parsed.optimisationBatterie;
    return {
      ...defaultState,
      ...parsed,
      info: { ...defaultState.info, ...(parsed.info || {}) },
      solaire: { ...defaultState.solaire, ...(parsed.solaire || {}) },
      economie: { ...defaultState.economie, ...(parsed.economie || {}) },
      optimisationBatterie: {
        ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
        ...(savedBatteryOptimization || {}),
        seuils: { ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS.seuils, ...(savedBatteryOptimization?.seuils || {}) },
      },
    };
  } catch {
    return defaultState;
  }
}

interface ProjectContextValue {
  state: ProjectState;
  setState: React.Dispatch<React.SetStateAction<ProjectState>>;
  updateInfo: (patch: Partial<ProjectState['info']>) => void;
  updateSolaire: (patch: Partial<ProjectState['solaire']>) => void;
  updatePanneau: (patch: Partial<ProjectState['panneau']>) => void;
  updateLimites: (patch: Partial<ProjectState['limites']>) => void;
  updateConfigurationPVManuelle: (patch: Partial<NonNullable<ProjectState['configurationPVManuelle']>> | null) => void;
  updateBatterieParams: (patch: Partial<ProjectState['batterieParams']>) => void;
  updateBatterie: (patch: Partial<ProjectState['batterie']>) => void;
  updateOptimisationBatterie: (patch: Partial<ProjectState['optimisationBatterie']>) => void;
  updateOnduleurParams: (patch: Partial<ProjectState['onduleurParams']>) => void;
  updateRegulateurParams: (patch: Partial<ProjectState['regulateurParams']>) => void;
  updateCablage: (patch: Partial<ProjectState['cablage']>) => void;
  updatePompe: (patch: Partial<NonNullable<ProjectState['pompe']>>) => void;
  updateEconomie: (patch: Partial<ProjectState['economie']>) => void;
  setPanneauChoisi: (v: ProjectState['panneauChoisi']) => void;
  setBatterieChoisie: (v: ProjectState['batterieChoisie']) => void;
  setOnduleurChoisi: (v: ProjectState['onduleurChoisi']) => void;
  setRegulateurChoisi: (v: ProjectState['regulateurChoisi']) => void;
  setCableChoisi: (v: ProjectState['cableChoisi']) => void;
  setProtectionChoisie: (v: ProjectState['protectionChoisie']) => void;
  addAppareil: () => void;
  updateAppareil: (id: string, patch: Partial<Appareil>) => void;
  removeAppareil: (id: string) => void;
  reset: () => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProjectState>(loadDraft);
  useEffect(() => {
    const handle = window.setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify({ schemaVersion: 2, savedAt: new Date().toISOString(), ...state })), 350);
    return () => window.clearTimeout(handle);
  }, [state]);

  const updateInfo: ProjectContextValue['updateInfo'] = (patch) =>
    setState((s) => ({ ...s, info: { ...s.info, ...patch } }));
  const updateSolaire: ProjectContextValue['updateSolaire'] = (patch) =>
    setState((s) => ({ ...s, solaire: { ...s.solaire, ...patch } }));
  const updatePanneau: ProjectContextValue['updatePanneau'] = (patch) =>
    setState((s) => ({ ...s, panneau: { ...s.panneau, ...patch } }));
  const updateLimites: ProjectContextValue['updateLimites'] = (patch) =>
    setState((s) => ({ ...s, limites: { ...s.limites, ...patch } }));
  const updateConfigurationPVManuelle: ProjectContextValue['updateConfigurationPVManuelle'] = (patch) =>
    setState((s) => ({ ...s, configurationPVManuelle: patch === null ? null : { ...(s.configurationPVManuelle ?? { enSerie: 1, enParallele: 1 }), ...patch } }));
  const updateBatterieParams: ProjectContextValue['updateBatterieParams'] = (patch) =>
    setState((s) => ({ ...s, batterieParams: { ...s.batterieParams, ...patch }, optimisationBatterie: { ...getBatteryOptimizationSettings(s), deficitAccepte: false } }));
  const updateBatterie: ProjectContextValue['updateBatterie'] = (patch) =>
    setState((s) => ({ ...s, batterie: { ...s.batterie, ...patch }, optimisationBatterie: { ...getBatteryOptimizationSettings(s), deficitAccepte: false } }));
  const updateOptimisationBatterie: ProjectContextValue['updateOptimisationBatterie'] = (patch) =>
    setState((s) => {
      const current = getBatteryOptimizationSettings(s);
      return { ...s, optimisationBatterie: { ...current, ...patch, seuils: { ...current.seuils, ...(patch.seuils || {}) } } };
    });
  const updateOnduleurParams: ProjectContextValue['updateOnduleurParams'] = (patch) =>
    setState((s) => ({ ...s, onduleurParams: { ...s.onduleurParams, ...patch } }));
  const updateRegulateurParams: ProjectContextValue['updateRegulateurParams'] = (patch) =>
    setState((s) => ({ ...s, regulateurParams: { ...s.regulateurParams, ...patch } }));
  const updateCablage: ProjectContextValue['updateCablage'] = (patch) =>
    setState((s) => ({ ...s, cablage: { ...s.cablage, ...patch } }));
  const updatePompe: ProjectContextValue['updatePompe'] = (patch) =>
    setState((s) => ({ ...s, pompe: { ...(s.pompe ?? { debitM3H: 3, hauteurManometriqueM: 30, heuresFonctionnementJour: 6, rendementPompe: 0.6, hsp: 5, rendementSysteme: 0.75, margePourcent: 20 }), ...patch } }));
  const updateEconomie: ProjectContextValue['updateEconomie'] = (patch) =>
    setState((s) => ({ ...s, economie: { ...s.economie, ...patch } }));

  const setPanneauChoisi: ProjectContextValue['setPanneauChoisi'] = (v) => setState((s) => ({ ...s, panneauChoisi: v }));
  const setBatterieChoisie: ProjectContextValue['setBatterieChoisie'] = (v) => setState((s) => ({
    ...s,
    batterieChoisie: v,
    optimisationBatterie: v?.id === s.batterieChoisie?.id ? getBatteryOptimizationSettings(s) : { ...getBatteryOptimizationSettings(s), branchesParallelesManuel: null, deficitAccepte: false },
  }));
  const setOnduleurChoisi: ProjectContextValue['setOnduleurChoisi'] = (v) => setState((s) => ({ ...s, onduleurChoisi: v }));
  const setRegulateurChoisi: ProjectContextValue['setRegulateurChoisi'] = (v) => setState((s) => ({ ...s, regulateurChoisi: v }));
  const setCableChoisi: ProjectContextValue['setCableChoisi'] = (v) => setState((s) => ({ ...s, cableChoisi: v }));
  const setProtectionChoisie: ProjectContextValue['setProtectionChoisie'] = (v) => setState((s) => ({ ...s, protectionChoisie: v }));

  const addAppareil = () =>
    setState((s) => ({
      ...s,
      appareils: [
        ...s.appareils,
        { id: crypto.randomUUID(), nom: 'Nouvel appareil', puissanceW: 0, quantite: 0, heuresParJour: 1, coefficient: 1, demarrageImportant: false, puissanceDemarrageW: null },
      ],
    }));

  const updateAppareil = (id: string, patch: Partial<Appareil>) =>
    setState((s) => ({ ...s, appareils: s.appareils.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

  const removeAppareil = (id: string) =>
    setState((s) => ({ ...s, appareils: s.appareils.filter((a) => a.id !== id) }));

  const reset = () => setState(defaultState);

  return (
    <ProjectContext.Provider
      value={{
        state,
        setState,
        updateInfo,
        updateSolaire,
        updatePanneau,
        updateLimites,
        updateConfigurationPVManuelle,
        updateBatterieParams,
        updateBatterie,
        updateOptimisationBatterie,
        updateOnduleurParams,
        updateRegulateurParams,
        updateCablage,
        updatePompe,
        updateEconomie,
        setPanneauChoisi,
        setBatterieChoisie,
        setOnduleurChoisi,
        setRegulateurChoisi,
        setCableChoisi,
        setProtectionChoisie,
        addAppareil,
        updateAppareil,
        removeAppareil,
        reset,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject doit être utilisé dans un ProjectProvider');
  return ctx;
}
