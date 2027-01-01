import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { useResults } from '../engine/useResults';
import { generateReport } from '../pdf/generateReport';
import { useI18n } from '../i18n';
import { saveProject } from '../lib/projectStorage';
import { loadBranding, type ReportBranding } from '../lib/branding';
import BrandingEditor from './BrandingEditor';
import ReportEditor from './ReportEditor';
import { loadReportEdits, type ReportEdits } from '../lib/reportEdits';
import QuoteBuilder from './QuoteBuilder';
import AdvancedAnalysis from './AdvancedAnalysis';

type ResultsTab = 'synthese' | 'rapport' | 'devis';

export default function Results() {
  const { state, reset, markSaved, activeProjectId } = useProject();
  const { isExpert, setMode } = useUiMode();
  const { language, t } = useI18n();
  const results = useResults(state);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ResultsTab>('synthese');
  const [branding, setBranding] = useState<ReportBranding>(loadBranding);
  const [reportEdits, setReportEdits] = useState<ReportEdits>(loadReportEdits);
  const [saveMessage, setSaveMessage] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);

  const handleGeneratePdf = async () => {
    setPdfBusy(true);
    setPdfError('');
    try {
      await generateReport(state, results, language, branding, reportEdits);
    } catch (error) {
      console.error('EnerTech PDF generation failed', error);
      setPdfError('Impossible de créer ou partager le PDF. Fermez le menu de partage, puis réessayez.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleSaveCurrent = async () => {
    const saved = await saveProject(state.info.nomProjet || 'Dimensionnement sans nom', state, undefined, activeProjectId);
    markSaved(saved.id);
    setSaveMessage(t('projectSaved'));
  };

  const startFreshSizing = async (saveFirst: boolean) => {
    if (saveFirst) {
      await saveProject(state.info.nomProjet || 'Dimensionnement sans nom', state, undefined, activeProjectId);
    }
    setConfirmNewOpen(false);
    reset();
    navigate('/dimensionnement/projet');
  };

  const tabs: { id: ResultsTab; label: string }[] = [
    { id: 'synthese', label: 'Synthèse' },
    { id: 'rapport', label: 'Rapport PDF' },
    { id: 'devis', label: 'Devis' },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6 pb-5 border-b border-forest-200">
        <div>
          <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1.5">{t('results')}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">
            {state.info.nomProjet || t('defaultSizing')}
          </h2>
          <p className="text-sm text-ink/60 mt-1">
            {state.info.localisation || t('unknownLocation')} — {state.info.typeInstallation} — {state.info.tensionSysteme} V
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void handleGeneratePdf()}
            disabled={pdfBusy}
            className="bg-forest-900 hover:bg-forest-700 hover:shadow-md text-white text-sm font-medium px-4 py-2.5 rounded-md transition-all"
          >
            {pdfBusy ? 'Génération…' : t('generatePdf')}
          </button>
          <button
            onClick={() => void handleSaveCurrent()}
            className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md transition-colors"
          >
            {t('saveProject')}
          </button>
          <button
            onClick={() => setConfirmNewOpen(true)}
            className="bg-sun hover:bg-sun-dark text-forest-950 text-sm font-semibold px-4 py-2.5 rounded-md transition-colors"
          >
            Nouveau dimensionnement
          </button>
        </div>
      </div>

      {saveMessage && <p className="text-sm text-forest-800 mb-4" role="status">{saveMessage}</p>}
      {pdfError && <p className="text-sm text-red-700 mb-4" role="alert">{pdfError}</p>}

      {/* Onglets pour éviter une page interminable */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-forest-200 pb-3" role="tablist" aria-label="Sections des résultats">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-forest-900 text-white'
                : 'border border-forest-200 bg-white text-forest-900 hover:border-forest-500'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'synthese' && (
        <div>
          <div className="grid sm:grid-cols-2 gap-5 mb-8">
            <Card titre={t('energyBalance')}>
              <BigStat value={`${(results.bilan.energieJourWh / 1000).toFixed(2)}`} unit={t('energyDay')} />
              <p className="text-xs text-ink/55 mt-2">{(results.bilan.energieMoisWh / 1000).toFixed(1)} {t('energyMonth')} · {(results.bilan.energieAnneeWh / 1000).toFixed(0)} {t('energyYear')}</p>
            </Card>

            <Card titre={t('solar')}>
              <BigStat value={(results.dimensionnementPanneaux.puissanceInstalleeW / 1000).toFixed(2)} unit={t('installedPv')} />
              <p className="text-xs text-ink/55 mt-2">
                {results.dimensionnementPanneaux.nombrePanneaux} × {state.panneau.puissanceW} W ({t('need')}: {results.puissancePvW.toFixed(0)} W)
              </p>
              {state.panneauChoisi && (
                <p className="text-xs text-forest-800 mt-1">{state.panneauChoisi.manufacturer} {state.panneauChoisi.model}</p>
              )}
            </Card>

            <Card titre={t('battery')}>
              <BigStat value={results.besoinBatterie.capaciteAh.toFixed(0)} unit={t('neededAh')} />
              <p className="text-xs text-ink/55 mt-2">
                {state.batterie.technologie} — {results.configBatterie.enSerie}S × {results.configBatterie.enParallele}P
              </p>
              <p className="text-xs text-forest-800 mt-1">
                {state.batterieChoisie
                  ? `${state.batterieChoisie.manufacturer} ${state.batterieChoisie.model}`
                  : results.recommandationsAutomatiques.batterie.equipement
                    ? `Suggéré : ${results.recommandationsAutomatiques.batterie.equipement.manufacturer} ${results.recommandationsAutomatiques.batterie.equipement.model}`
                    : ''}
              </p>
            </Card>

            <Card titre={state.info.architectureSysteme === 'Hybride' ? t('hybridSizing') : t('inverter')}>
              <BigStat value={(results.onduleur.puissanceMinRecommandeeW / 1000).toFixed(2)} unit={t('minimumKw')} />
              <p className="text-xs text-ink/55 mt-2">
                {t('nominal')} {(results.onduleur.puissanceContinueW / 1000).toFixed(2)} kW
                {results.onduleur.puissanceDemarrageConnue && ` — ${t('startup')} ${(results.onduleur.puissanceDemarrageTotaleW / 1000).toFixed(2)} kW`}
              </p>
              <p className="text-xs text-forest-800 mt-1">
                {state.onduleurChoisi
                  ? `${state.onduleurChoisi.manufacturer} ${state.onduleurChoisi.model}`
                  : results.recommandationsAutomatiques.onduleur.equipement
                    ? `Suggéré : ${results.recommandationsAutomatiques.onduleur.equipement.manufacturer} ${results.recommandationsAutomatiques.onduleur.equipement.model}`
                    : results.onduleur.aChargesDemarrage
                      ? t('importantStartup')
                      : t('noResults')}
              </p>
            </Card>

            {state.info.architectureSysteme === 'Simple' && (
              <Card titre={`${t('controller')} ${state.regulateurParams.type}`}>
                <BigStat value={results.regulateur.courantAvecMargeA.toFixed(1)} unit={t('recommendedA')} />
                <p className="text-xs text-ink/55 mt-2">
                  {state.regulateurParams.type} — {t('selectedRating')}: {state.regulateurParams.calibreChoisi} A
                </p>
                <p className="text-xs text-forest-800 mt-1">
                  {state.regulateurChoisi
                    ? `${state.regulateurChoisi.manufacturer} ${state.regulateurChoisi.model}`
                    : results.recommandationsAutomatiques.regulateur.equipement
                      ? `Suggéré : ${results.recommandationsAutomatiques.regulateur.equipement.manufacturer} ${results.recommandationsAutomatiques.regulateur.equipement.model}`
                      : ''}
                </p>
              </Card>
            )}

            {state.info.architectureSysteme === 'Hybride' && state.onduleurChoisi && (
              <Card titre={t('integratedControl')}>
                <p className="text-sm text-ink/70">{t('integratedControlText')}</p>
                <p className="text-xs text-ink/55 mt-2">{t('maxPvPower')}: {state.onduleurChoisi.maxPvPowerW ? `${(state.onduleurChoisi.maxPvPowerW / 1000).toFixed(2)} kWc` : t('unknownData')} · {t('mpptInputs')}: {state.onduleurChoisi.mpptCount ?? t('unknownData')}</p>
              </Card>
            )}

            <Card titre={t('compatibleConfig')}>
              <BigStat value={results.configPV.enSerie.toString()} unit={t('panelsInSeries')} />
              <p className="text-xs text-ink/55 mt-2">{results.configPV.enParallele} {t('branchesInParallel')} — {results.configPV.totalPanneaux} {t('panelsTotal')}</p>
            </Card>

            {(state.cableChoisi || state.protectionChoisie) && (
              <Card titre={t('cablingProtection')}>
                {results.chuteDeTension && (
                  <BigStat value={results.chuteDeTension.chutePourcent.toFixed(2)} unit="% de chute en ligne" />
                )}
                <p className="text-xs text-ink/55 mt-2">
                  {state.cableChoisi ? `${t('cable')} : ${state.cableChoisi.model}` : `${t('cable')} — ${t('noResults')}`}
                  {' — '}
                  {state.protectionChoisie ? `${t('protection')} : ${state.protectionChoisie.model}` : `${t('protection')} — ${t('noResults')}`}
                </p>
                <p className="text-xs text-ink/55 mt-1">{t('recommendedProtection')} : {results.calibreProtectionRecommandeeA.toFixed(1)} A</p>
              </Card>
            )}
          </div>

          <section className="mb-8 rounded-lg border border-forest-200 bg-white p-5" aria-label="Vérifications">
            <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1">VÉRIFICATIONS</p>
            <h3 className="font-display text-xl font-semibold text-forest-950 mb-3">Vérifications</h3>
            <div className="space-y-2">
              {results.verifications.length === 0 && <p className="text-sm text-forest-800">Aucun problème détecté avec les données actuellement saisies.</p>}
              {results.verifications.map((verification) => <VerificationRow key={verification.id} verification={verification} />)}
            </div>
          </section>

          {isExpert ? (
            <AdvancedAnalysis />
          ) : (
            <div className="mb-8 rounded-lg border border-forest-200 bg-forest-50/70 px-4 py-3 text-sm text-ink/75 flex flex-wrap items-center justify-between gap-2">
              <span>La simulation mensuelle, l’analyse économique (LCOE, TRI, retour) et le bilan CO₂ sont disponibles en mode Expert.</span>
              <button
                type="button"
                onClick={() => setMode('expert')}
                className="text-sm font-medium text-forest-900 underline hover:text-forest-950"
              >
                Activer le mode Expert
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/dimensionnement/cablage')}
              className="border border-forest-200 hover:border-forest-500 text-forest-900 text-sm font-medium px-4 py-2.5 rounded-md transition-colors"
            >
              ← Modifier le dimensionnement
            </button>
            <button
              type="button"
              onClick={() => navigate('/fournisseurs')}
              className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md transition-colors"
            >
              {t('findSuppliers')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dimensionnement/pompes')}
              className="border border-forest-200 hover:border-forest-500 text-forest-900 text-sm font-medium px-4 py-2.5 rounded-md transition-colors"
            >
              Session 02 (Pompes)
            </button>
          </div>
        </div>
      )}

      {activeTab === 'rapport' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-forest-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-forest-950">Rapport de dimensionnement PDF</h3>
              <p className="text-sm text-ink/65 mt-0.5">Personnalisez votre logo, vos coordonnées et les textes avant de générer le fichier.</p>
            </div>
            <button
              type="button"
              onClick={() => void handleGeneratePdf()}
              disabled={pdfBusy}
              className="bg-forest-900 hover:bg-forest-700 text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors"
            >
              {pdfBusy ? 'Génération…' : t('generatePdf')}
            </button>
          </div>
          <BrandingEditor onSaved={setBranding} />
          <ReportEditor onSaved={setReportEdits} />
        </div>
      )}

      {activeTab === 'devis' && (
        <QuoteBuilder />
      )}

      <p className="mt-8 text-xs text-ink/55 border-t border-forest-100 pt-4">
        {t('resultsDisclaimer')}
      </p>

      {confirmNewOpen && (
        <div role="alertdialog" aria-modal="true" aria-label="Créer un nouveau dimensionnement" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md rounded-xl border border-forest-200 bg-white p-5 shadow-xl">
            <p className="font-display text-lg font-semibold text-forest-950">Nouveau dimensionnement</p>
            <p className="mt-2 text-sm text-ink/75">
              Voulez-vous sauvegarder le dimensionnement actuel dans Mes projets avant d’en démarrer un nouveau ?
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmNewOpen(false)}
                className="rounded-md border border-forest-200 px-3.5 py-2 text-sm font-medium text-ink/80 hover:border-forest-400"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void startFreshSizing(false)}
                className="rounded-md border border-forest-300 px-3.5 py-2 text-sm font-medium text-forest-950 hover:bg-forest-50"
              >
                Sans sauvegarder
              </button>
              <button
                type="button"
                onClick={() => void startFreshSizing(true)}
                className="rounded-md bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700"
              >
                Sauvegarder et nouveau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="border border-forest-200 rounded-lg p-5 bg-white hover:shadow-md hover:border-forest-300 transition-all">
      <p className="text-xs text-ink/55 mb-2">{titre}</p>
      {children}
    </div>
  );
}

function BigStat({ value, unit }: { value: string; unit: string }) {
  return (
    <p className="font-mono-num text-2xl font-semibold text-forest-950">
      {value} <span className="text-sm font-body font-normal text-ink/60">{unit}</span>
    </p>
  );
}

function VerificationRow({ verification }: { verification: { niveau: 'securite' | 'conseil' | 'ok'; titre: string; probleme: string; pourquoi: string; solution: string } }) {
  const security = verification.niveau === 'securite';
  const ok = verification.niveau === 'ok';
  return (
    <details className={`rounded-md border ${security ? 'border-red-300 bg-red-50' : ok ? 'border-forest-200 bg-forest-50' : 'border-orange-300 bg-orange-50'}`}>
      <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium">
        <span className={`mr-2 inline-block h-2 w-2 rounded-full ${security ? 'bg-red-600' : ok ? 'bg-forest-600' : 'bg-orange-500'}`} aria-hidden="true" />
        {security ? 'Sécurité / norme — ' : ok ? 'Vérifié — ' : 'Conseil — '}{verification.titre} : {verification.probleme}
      </summary>
      <div className="border-t border-current/10 px-3 py-3 text-sm leading-relaxed text-ink/80">
        <p><strong>Pourquoi :</strong> {verification.pourquoi}</p>
        <p className="mt-1"><strong>Solution :</strong> {verification.solution}</p>
      </div>
    </details>
  );
}
