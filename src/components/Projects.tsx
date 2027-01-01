import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { clearAllSavedProjects, createProjectsBackup, deleteSavedProject, downloadProjectsBackup, listSavedProjects, restoreProjectsBackup, saveProject, type SavedProject } from '../lib/projectStorage';
import { DEMO_PROJECTS, type DemoProjectTemplate } from '../data/presets';
import { useI18n } from '../i18n';

type PendingConfirm =
  | { type: 'delete'; id: string; name: string }
  | { type: 'clear-all' }
  | null;

export default function Projects() {
  const { state, setState, markSaved } = useProject();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [name, setName] = useState(state.info.nomProjet);
  const [message, setMessage] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => setProjects(await listSavedProjects());
  useEffect(() => { void refresh(); }, []);

  const save = async () => {
    const saved = await saveProject(name || state.info.nomProjet, state);
    markSaved(saved.id);
    setName(saved.name);
    setMessage(t('projectSaved'));
    await refresh();
  };

  const duplicate = async (project: SavedProject) => {
    const copyName = `${project.name} (copie)`;
    const clonedState = {
      ...project.state,
      info: { ...project.state.info, nomProjet: copyName },
    };
    await saveProject(copyName, clonedState);
    setMessage(`Copie créée : « ${copyName} ».`);
    await refresh();
  };

  const exportAll = async () => {
    downloadProjectsBackup(await createProjectsBackup());
    setMessage(t('projectsExported'));
  };

  const importBackup = async (file: File) => {
    try {
      const result = await restoreProjectsBackup(JSON.parse(await file.text()));
      setMessage(t('projectsImported', result));
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t('projectsImportFailed'));
    }
  };

  const load = (project: SavedProject) => {
    markSaved(project.id);
    setState((current) => ({
      ...current,
      ...project.state,
      solaire: { ...current.solaire, ...project.state.solaire },
      economie: { ...current.economie, ...project.state.economie },
    }));
    navigate(project.state.pompe ? '/dimensionnement/pompes' : '/resultats');
  };

  const loadDemo = (demo: DemoProjectTemplate) => {
    markSaved(undefined);
    setState(demo.buildState());
    navigate('/dimensionnement/consommation');
  };

  const executeConfirm = async () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.type === 'delete') {
      await deleteSavedProject(pendingConfirm.id);
      setMessage(`Projet « ${pendingConfirm.name} » supprimé.`);
    } else {
      await clearAllSavedProjects();
      setMessage('Toutes les sauvegardes locales ont été effacées.');
    }
    setPendingConfirm(null);
    await refresh();
  };

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8 pb-5 border-b border-forest-200">
        <div>
          <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1.5">{t('project')}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">{t('savedProjects')}</h2>
          <p className="text-sm text-ink/60 mt-1">{t('localProjectHint')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/dimensionnement/projet" className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">{t('newProject')}</Link>
          <button type="button" onClick={() => void exportAll()} className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">{t('exportProjects')}</button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">{t('importProjects')}</button>
          {projects.length > 0 && (
            <button type="button" onClick={() => setPendingConfirm({ type: 'clear-all' })} className="border border-alert/40 text-alert text-sm font-medium px-4 py-2.5 rounded-md hover:bg-alert/5">Effacer toutes les données</button>
          )}
          <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importBackup(file); event.target.value = ''; }} />
        </div>
      </div>

      <div className="border border-forest-200 rounded-lg bg-white p-5 mb-6">
        <label className="block text-sm font-medium">
          {t('projectName')}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('projectNamePlaceholder')} className="mt-1 w-full border border-forest-200 rounded-md px-3 py-2" />
        </label>
        <button type="button" onClick={() => void save()} className="mt-4 bg-forest-900 hover:bg-forest-700 text-white font-medium px-4 py-2.5 rounded-md">{t('saveProject')}</button>
        {message && <p className="text-sm text-forest-800 mt-3" role="status">{message}</p>}
      </div>

      <section className="mb-8" aria-labelledby="demo-projects-title">
        <h3 id="demo-projects-title" className="font-display text-lg font-semibold text-forest-950 mb-1">Projets d’exemple</h3>
        <p className="text-xs text-ink/60 mb-3">Chargez un scénario complet en un clic pour tester ou présenter l’application.</p>
        <div className="grid sm:grid-cols-3 gap-3">
          {DEMO_PROJECTS.map((demo) => (
            <article key={demo.id} className="rounded-lg border border-forest-200 bg-forest-50/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="font-mono-num text-[11px] font-medium text-forest-800">{demo.badge}</span>
                <h4 className="font-display font-semibold text-forest-950 mt-1">{demo.name}</h4>
                <p className="text-xs text-ink/65 mt-1 leading-relaxed">{demo.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => loadDemo(demo)}
                className="w-full rounded-md border border-forest-300 bg-white px-3 py-2 text-xs font-medium text-forest-900 hover:bg-forest-900 hover:text-white transition-colors"
              >
                Charger cet exemple
              </button>
            </article>
          ))}
        </div>
      </section>

      <h3 className="font-display text-lg font-semibold text-forest-950 mb-3">Sauvegardes locales</h3>
      {projects.length === 0 ? (
        <div className="border border-sun-dark/40 bg-sun/10 rounded-md p-5 text-sm">{t('noSavedProjects')}</div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <article key={project.id} className="border border-forest-200 rounded-lg bg-white p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-block rounded bg-forest-100 px-2 py-0.5 text-xs font-medium text-forest-900">
                  {project.state.pompe ? t('sessionPump') : t('sessionPv')}
                </span>
                <h3 className="font-display font-semibold text-forest-950 mt-2">{project.name}</h3>
                <p className="text-xs text-ink/55 mt-1">{t('lastModified')}: {new Date(project.updatedAt).toLocaleString()}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => load(project)} className="bg-forest-900 hover:bg-forest-700 text-white text-sm px-3 py-2 rounded">{t('openProject')}</button>
                <button type="button" onClick={() => void duplicate(project)} className="border border-forest-200 hover:border-forest-500 text-forest-900 text-sm px-3 py-2 rounded">Dupliquer</button>
                <button type="button" onClick={() => setPendingConfirm({ type: 'delete', id: project.id, name: project.name })} className="border border-alert/40 text-alert text-sm px-3 py-2 rounded hover:bg-alert/5">{t('deleteProject')}</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {pendingConfirm && (
        <div role="alertdialog" aria-modal="true" aria-label="Confirmer la suppression" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md w-full rounded-xl border border-alert/30 bg-white p-5 shadow-xl">
            <p className="font-display text-lg font-semibold text-forest-950">
              {pendingConfirm.type === 'clear-all' ? 'Tout effacer ?' : 'Supprimer ce projet ?'}
            </p>
            <p className="mt-2 text-sm text-ink/75">
              {pendingConfirm.type === 'clear-all'
                ? 'Toutes vos sauvegardes locales seront définitivement supprimées. Exportez-les avant si nécessaire.'
                : `Le projet « ${pendingConfirm.name} » sera définitivement supprimé de cet appareil.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-md border border-forest-200 px-3.5 py-2 text-sm font-medium text-ink/80 hover:border-forest-400"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void executeConfirm()}
                className="rounded-md bg-alert px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
