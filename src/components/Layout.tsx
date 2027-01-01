import { NavLink, Outlet, useLocation } from 'react-router-dom';
import LogoMark from './LogoMark';
import { languages, useI18n } from '../i18n';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { useEffect, useRef, useState } from 'react';
import PwaStatus from './PwaStatus';

export default function Layout() {
  const location = useLocation();
  const { language, setLanguage, t } = useI18n();
  const { state, autosaveNotice, dismissAutosaveNotice } = useProject();
  const { isExpert, toggleMode } = useUiMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopVersion, setDesktopVersion] = useState<string | null>(null);
  const [desktopUpdateStatus, setDesktopUpdateStatus] = useState<DesktopUpdateStatus | null>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const dansSessionPompe = location.pathname.startsWith('/dimensionnement/pompes');
  const dansLeWizard = location.pathname.startsWith('/dimensionnement') || location.pathname === '/resultats';

  useEffect(() => {
    const bridge = window.enertechDesktop;
    if (!bridge?.isDesktop) return;
    void bridge.getVersion().then((version) => setDesktopVersion(version));
    return bridge.onUpdateStatus((status) => setDesktopUpdateStatus(status));
  }, []);
  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [menuOpen]);

  const translatedSteps = [
    { to: '/dimensionnement/projet', label: t('project'), done: state.info.nomProjet.trim() !== '' && Number(state.info.tensionSysteme) > 0 },
    { to: '/dimensionnement/consommation', label: t('consumption'), done: state.appareils.some((a) => a.puissanceW > 0 && a.quantite >= 1) },
    { to: '/dimensionnement/solaire', label: t('solar'), done: state.solaire.hsp > 0 && state.panneau.puissanceW > 0 },
    { to: '/dimensionnement/batterie', label: t('battery'), done: state.batterie.capaciteAh > 0 && state.batterie.tensionNominale > 0 },
    { to: '/dimensionnement/onduleur', label: state.info.architectureSysteme === 'Hybride' ? t('hybridSizing') : t('inverter'), done: Boolean(state.onduleurChoisi) },
    ...(state.info.architectureSysteme === 'Simple' ? [{ to: '/dimensionnement/regulateur', label: t('controller'), done: Boolean(state.regulateurChoisi) || state.regulateurParams.calibreChoisi > 0 }] : []),
    { to: '/dimensionnement/cablage', label: t('cabling'), done: Boolean(state.cableChoisi) || state.cablage.longueurAllerM > 0 },
    { to: '/resultats', label: t('results'), done: false },
  ].map((step, index) => ({ ...step, num: String(index + 1) }));

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-forest-950 text-forest-100 border-b border-forest-700/60 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <NavLink to="/" className="flex items-center gap-2.5">
            <LogoMark size={26} onDark />
            <span className="flex flex-col leading-none">
              <span className="font-display font-semibold text-lg tracking-tight">EnerTech</span>
              <span className="hidden sm:inline text-[11px] text-forest-200/70 font-body tracking-wide">PV CALCULATOR</span>
            </span>
          </NavLink>
          <nav className="flex flex-wrap items-center justify-end gap-3 sm:gap-5 text-sm font-body">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'text-sun font-medium' : 'text-forest-200 hover:text-white transition-colors')}>
              {t('home')}
            </NavLink>
            <details ref={menuRef} open={menuOpen} className="relative">
              <summary onClick={(event) => { event.preventDefault(); setMenuOpen((open) => !open); }} className={`cursor-pointer list-none transition-colors ${dansLeWizard || ['/fournisseurs', '/projets', '/a-propos'].includes(location.pathname) ? 'text-sun font-medium' : 'text-forest-200 hover:text-white'}`}>
                {t('menu')} <span aria-hidden="true">▾</span>
              </summary>
              <div className="absolute right-0 z-30 mt-2 min-w-56 rounded-md border border-forest-700 bg-forest-950 p-2 shadow-xl">
                <NavLink onClick={() => setMenuOpen(false)} to="/dimensionnement/projet" className="block rounded px-3 py-2 text-sm text-forest-100 hover:bg-forest-800">{t('sizing')}</NavLink>
                <NavLink onClick={() => setMenuOpen(false)} to="/dimensionnement/pompes" className="block rounded px-3 py-2 text-sm text-forest-100 hover:bg-forest-800">Pompes solaires</NavLink>
                <NavLink onClick={() => setMenuOpen(false)} to="/projets" className="block rounded px-3 py-2 text-sm text-forest-100 hover:bg-forest-800">{t('savedProjects')}</NavLink>
                <NavLink onClick={() => setMenuOpen(false)} to="/fournisseurs" className="block rounded px-3 py-2 text-sm text-forest-100 hover:bg-forest-800">{t('supplierDirectory')}</NavLink>
                <NavLink onClick={() => setMenuOpen(false)} to="/a-propos" className="block rounded px-3 py-2 text-sm text-forest-100 hover:bg-forest-800">{t('about')}</NavLink>
              </div>
            </details>
            <label className="inline-flex items-center gap-1.5 text-forest-100/80" title={t('language')}>
              <span aria-hidden="true">{languages.find((item) => item.value === language)?.flag}</span>
              <select aria-label={t('language')} value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} className="bg-forest-900 border border-forest-700 rounded px-1.5 py-1 text-xs text-white">
                {languages.map((item) => <option key={item.value} value={item.value}>{item.flag} {item.label}</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={toggleMode}
              aria-pressed={isExpert}
              className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                isExpert
                  ? 'border-sun bg-sun text-forest-950 hover:bg-sun-dark'
                  : 'border-forest-600 bg-forest-900 text-forest-100 hover:bg-forest-800'
              }`}
              title={isExpert ? 'Passer en mode Débutant (interface guidée)' : 'Passer en mode Expert (réglages avancés et analyses)'}
            >
              {isExpert ? 'Expert' : 'Débutant'}
            </button>
          </nav>
        </div>
      </header>

      {dansLeWizard ? (
        <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 grid grid-cols-1 md:grid-cols-[225px_1fr] gap-6 md:gap-10">
          <aside className="md:sticky md:top-8 md:self-start space-y-4">
            <div className="rounded-lg border border-forest-200 bg-white p-1.5 grid grid-cols-2 md:grid-cols-1 gap-1" role="navigation" aria-label="Changer de session">
              <NavLink
                to="/dimensionnement/projet"
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  !dansSessionPompe ? 'bg-forest-900 text-white' : 'text-forest-900 hover:bg-forest-100'
                }`}
              >
                <span className="block font-mono-num text-[10px] opacity-80">SESSION 01</span>
                <span>Champ PV</span>
              </NavLink>
              <NavLink
                to="/dimensionnement/pompes"
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  dansSessionPompe ? 'bg-forest-900 text-white' : 'text-forest-900 hover:bg-forest-100'
                }`}
              >
                <span className="block font-mono-num text-[10px] opacity-80">SESSION 02</span>
                <span>Pompes solaires</span>
              </NavLink>
            </div>

            {!dansSessionPompe ? (
              <ol className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                {translatedSteps.map((s) => (
                  <li key={s.to} className="shrink-0">
                    <NavLink
                      to={s.to}
                      className={({ isActive }) =>
                        `flex items-start min-w-0 gap-2.5 px-3 py-2 rounded-md text-sm font-body whitespace-normal break-words border-l-2 md:border-l-4 transition-colors ${
                          isActive
                            ? 'border-sun bg-forest-100 text-forest-950 font-medium'
                            : 'border-transparent text-ink/70 hover:bg-forest-100/60'
                        }`
                      }
                    >
                      <span className="font-mono-num text-xs text-forest-700">{s.num}</span>
                      <span className="min-w-0 flex-1">{s.label}</span>
                      {s.done && (
                        <span
                          className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-forest-600"
                          title="Étape renseignée"
                          aria-label="renseignée"
                        />
                      )}
                    </NavLink>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="hidden md:block rounded-lg border border-forest-200 bg-forest-100/40 p-3 text-xs text-ink/70 space-y-2">
                <p className="font-semibold text-forest-950">Pompes solaires</p>
                <p>Vos données de la Session 01 (PV) restent conservées lorsque vous changez de session.</p>
                <NavLink to="/dimensionnement/projet" className="inline-block font-medium text-forest-800 underline hover:text-forest-950">
                  Revenir à la Session 01
                </NavLink>
              </div>
            )}
          </aside>

          <main className="min-w-0">
            <Outlet />
          </main>
        </div>
      ) : (
        <main className="flex-1 w-full">
          <Outlet />
        </main>
      )}

      <footer className="border-t border-forest-200 py-6 text-center text-xs text-ink/50 font-body space-y-2">
        <p>{t('footer')}</p>
        {window.enertechDesktop?.isDesktop && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-forest-800">
            {desktopVersion && <span className="font-mono-num">Version {desktopVersion}</span>}
            <button
              type="button"
              onClick={() => void window.enertechDesktop?.checkForUpdate()}
              disabled={desktopUpdateStatus?.state === 'checking' || desktopUpdateStatus?.state === 'downloading'}
              className="rounded border border-forest-300 bg-white px-2.5 py-1 font-medium text-forest-900 hover:bg-forest-100 disabled:opacity-60"
            >
              {desktopUpdateStatus?.state === 'checking'
                ? 'Vérification…'
                : desktopUpdateStatus?.state === 'downloading'
                  ? `Téléchargement… ${desktopUpdateStatus.percent ?? 0} %`
                  : desktopUpdateStatus?.state === 'launching'
                    ? 'Lancement de l’installateur…'
                    : 'Vérifier les mises à jour'}
            </button>
          </div>
        )}
      </footer>
      {autosaveNotice && (
        <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border border-forest-300 bg-forest-950 px-4 py-3 text-sm text-white shadow-lg">
          <span className="inline-block h-2 w-2 rounded-full bg-sun" aria-hidden="true" />
          <span>{autosaveNotice}</span>
          <button
            type="button"
            onClick={dismissAutosaveNotice}
            aria-label="Fermer la notification"
            className="ml-1 text-forest-200 hover:text-white"
          >
            ×
          </button>
        </div>
      )}
      <PwaStatus />
    </div>
  );
}
