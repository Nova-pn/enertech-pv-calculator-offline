import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProjectState, Appareil } from '../types';
import { DEFAULT_BATTERY_OPTIMIZATION_SETTINGS } from '../engine/batteryOptimization';
import { saveProject } from '../lib/projectStorage';

function createDefaultState(): ProjectState {
  return {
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
}

const DRAFT_KEY = 'enertech-project-draft:v2';
const ACTIVE_PROJECT_ID_KEY = 'enertech-active-project-id';
const AUTOSAVE_INTERVAL_MS = 5 * 60 * 1000;

function getBatteryOptimizationSettings(state: ProjectState): ProjectState['optimisationBatterie'] {
  return {
    ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS,
    ...(state.optimisationBatterie || {}),
    seuils: { ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS.seuils, ...(state.optimisationBatterie?.seuils || {}) },
  };
}

function loadDraft(): ProjectState {
  const defaultState = createDefaultState();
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

function loadActiveProjectId(): string | undefined {
  if (typeof localStorage === 'undefined') return undefined;
  const saved = localStorage.getItem(ACTIVE_PROJECT_ID_KEY);
  return saved && saved.trim() ? saved : undefined;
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
  addPresetAppareil: (preset: Omit<Appareil, 'id' | 'coefficient'> & { coefficient?: number }) => void;
  updateAppareil: (id: string, patch: Partial<Appareil>) => void;
  removeAppareil: (id: string) => void;
  reset: () => void;
  resetPompe: () => void;
  autosaveNotice: string | null;
  lastSavedAt: string | null;
  dismissAutosaveNotice: () => void;
  markSaved: (projectId?: string) => void;
  activeProjectId: string | undefined;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProjectState>(loadDraft);
  const [autosaveNotice, setAutosaveNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | undefined>(loadActiveProjectId);

  const activeProjectIdRef = useRef<string | undefined>(activeProjectId);
  const latestStateRef = useRef<ProjectState>(state);
  const dirtyRef = useRef(false);
  const isFirstRenderRef = useRef(true);
  const noticeTimerRef = useRef<number | null>(null);

  const showAutosaveNotice = useCallback((message: string) => {
    setAutosaveNotice(message);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setAutosaveNotice(null);
      noticeTimerRef.current = null;
    }, 6000);
  }, []);

  const dismissAutosaveNotice = useCallback(() => {
    setAutosaveNotice(null);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  const markSaved = useCallback((projectId?: string) => {
    if (projectId) {
      activeProjectIdRef.current = projectId;
      setActiveProjectId(projectId);
      try { localStorage.setItem(ACTIVE_PROJECT_ID_KEY, projectId); } catch { /* ignore storage errors */ }
    }
    dirtyRef.current = false;
    setLastSavedAt(new Date().toISOString());
  }, []);

  // Fast local draft persistence (350 ms debounce)
  useEffect(() => {
    latestStateRef.current = state;
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
    } else {
      dirtyRef.current = true;
    }
    const handle = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ schemaVersion: 2, savedAt: new Date().toISOString(), ...state }));
      } catch {
        // Ignore quota errors; IndexedDB autosave runs on the 5-minute interval.
      }
    }, 350);
    return () => window.clearTimeout(handle);
  }, [state]);

  // Automatic durable save every 5 minutes max with visible notification
  useEffect(() => {
    const performAutosave = async () => {
      if (!dirtyRef.current) return;
      const snapshot = latestStateRef.current;
      const defaultName = snapshot.info.nomProjet.trim() || (snapshot.pompe ? 'Dimensionnement pompe (auto)' : 'Dimensionnement en cours');
      try {
        const saved = await saveProject(defaultName, snapshot, undefined, activeProjectIdRef.current);
        activeProjectIdRef.current = saved.id;
        setActiveProjectId(saved.id);
        try { localStorage.setItem(ACTIVE_PROJECT_ID_KEY, saved.id); } catch { /* ignore */ }
        dirtyRef.current = false;
        const now = new Date();
        setLastSavedAt(now.toISOString());
        const heure = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        showAutosaveNotice(`Données sauvegardées automatiquement à ${heure}.`);
      } catch {
        // Ignore transient storage errors and retry on next cycle.
      }
    };

    const intervalId = window.setInterval(() => {
      void performAutosave();
    }, AUTOSAVE_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, [showAutosaveNotice]);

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

  const addPresetAppareil: ProjectContextValue['addPresetAppareil'] = (preset) =>
    setState((s) => ({
      ...s,
      appareils: [
        ...s.appareils,
        {
          id: crypto.randomUUID(),
          nom: preset.nom,
          puissanceW: preset.puissanceW,
          quantite: preset.quantite,
          heuresParJour: preset.heuresParJour,
          coefficient: preset.coefficient ?? 1,
          demarrageImportant: preset.demarrageImportant,
          puissanceDemarrageW: preset.puissanceDemarrageW ?? null,
        },
      ],
    }));

  const updateAppareil = (id: string, patch: Partial<Appareil>) =>
    setState((s) => ({ ...s, appareils: s.appareils.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

  const removeAppareil = (id: string) =>
    setState((s) => ({ ...s, appareils: s.appareils.filter((a) => a.id !== id) }));

  const reset = () => {
    activeProjectIdRef.current = undefined;
    setActiveProjectId(undefined);
    try { localStorage.removeItem(ACTIVE_PROJECT_ID_KEY); } catch { /* ignore */ }
    dirtyRef.current = false;
    setState(createDefaultState());
  };

  const resetPompe = () => {
    setState((s) => ({ ...s, pompe: null }));
  };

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
        addPresetAppareil,
        updateAppareil,
        removeAppareil,
        reset,
        resetPompe,
        autosaveNotice,
        lastSavedAt,
        dismissAutosaveNotice,
        markSaved,
        activeProjectId,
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
