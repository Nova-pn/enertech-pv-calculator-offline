import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { Field, NumberInput, Spec } from './Fields';
import StepHeader from './StepHeader';
import EquipmentPicker from './EquipmentPicker';
import { useI18n } from '../i18n';
import { regulatorCatalog, type RegulatorCatalogItem } from '../data/catalog';
import { useResults } from '../engine/useResults';
import { selectionnerRegulateurAutomatique } from '../engine/automaticSizing';
import AutomaticRecommendation, { RecommendationOptions } from './AutomaticRecommendation';

const calibresCourants = [40, 50, 60, 80, 100, 120, 150];

export default function StepRegulator() {
  const { state, updateRegulateurParams, setRegulateurChoisi } = useProject();
  const { isExpert, setMode } = useUiMode();
  const [candidateId, setCandidateId] = useState('');
  // Résultats calculés une seule fois, à partir des mêmes données de champ PV que la page Résultats et le PDF.
  const results = useResults(state);
  const { t } = useI18n();
  if (state.info.architectureSysteme === 'Hybride') return <Navigate to="/dimensionnement/cablage" replace />;
  const { configPV, dimensionnementPanneaux, regulateur: res, courantIscChampA } = results;

  const type = state.regulateurParams.type;
  const champDimensionne = dimensionnementPanneaux.nombrePanneaux > 0 && configPV.totalPanneaux > 0;

  const catalogueFiltre = regulatorCatalog.filter((r) => r.type === type);
  const recommandation = selectionnerRegulateurAutomatique(catalogueFiltre, { type, tensionBatterieV: Number(state.info.tensionSysteme), courantRecommandeA: res.courantAvecMargeA, tensionPvVocV: configPV.vocChamp, puissancePvW: configPV.puissanceChamp });
  const activeCandidateId = candidateId || recommandation.equipement?.id || '';

  const choisirRegulateur = (r: RegulatorCatalogItem) => {
    setRegulateurChoisi(r);
    updateRegulateurParams({ calibreChoisi: r.maxChargeCurrentA });
  };

  return (
    <div className="max-w-2xl">
      <StepHeader num="6" titre={t('controllerSizing')} description={t('controllerDescription')} />

      <Field label={t('controllerType')}>
        <div className="flex gap-2">
          {(['MPPT', 'PWM'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                updateRegulateurParams({ type: t });
                setRegulateurChoisi(null);
              }}
              className={`px-4 py-2 rounded-md text-sm border transition-colors ${
                type === t ? 'bg-forest-900 text-white border-forest-900' : 'border-forest-200 hover:border-forest-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </Field>

      <p className="text-xs text-ink/55 mt-2 mb-6 max-w-lg leading-relaxed">
        {type === 'MPPT'
          ? t('mpptExplanation')
          : t('pwmExplanation')}
      </p>

      {isExpert ? (
        <Field label={t('sizingMargin')}>
          <div className="max-w-[160px]">
            <NumberInput value={state.regulateurParams.margePourcent} min={0} max={200} onChange={(v) => updateRegulateurParams({ margePourcent: v })} />
          </div>
        </Field>
      ) : (
        <p className="text-xs text-ink/60">
          Marge de sécurité appliquée : <span className="font-mono-num font-medium">{state.regulateurParams.margePourcent} %</span>.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 my-8">
        {!champDimensionne ? (
          <>
            <Stat label={t('currentTheoretical')} value={t('insufficientData')} />
            <Stat label={t('currentRecommended')} value={t('insufficientData')} />
          </>
        ) : type === 'MPPT' ? (
          <>
            <Stat label={t('currentTheoretical')} value={`${'courantTheoriqueA' in res ? res.courantTheoriqueA.toFixed(1) : '—'} A`} />
            <Stat label={t('currentMargin')} value={`${res.courantAvecMargeA.toFixed(1)} A`} />
          </>
        ) : (
          <>
            <Stat label="Isc" value={`${courantIscChampA.toFixed(1)} A`} />
            <Stat label={t('currentMargin')} value={`${res.courantAvecMargeA.toFixed(1)} A`} />
          </>
        )}
      </div>

      <AutomaticRecommendation title="Régulateur proposé" candidates={recommandation.candidatsCompatibles} reason={recommandation.raisons[0]} applied={state.regulateurChoisi?.id === activeCandidateId} disabled={!champDimensionne || !recommandation.equipement} onApply={() => { const selected = recommandation.candidats.find((item) => item.id === activeCandidateId); if (selected) choisirRegulateur(selected); }}>
        {recommandation.equipement ? <><p><strong>{recommandation.candidats.find((item) => item.id === activeCandidateId)?.manufacturer} {recommandation.candidats.find((item) => item.id === activeCandidateId)?.model}</strong> — calibre {recommandation.candidats.find((item) => item.id === activeCandidateId)?.maxChargeCurrentA} A, type {recommandation.candidats.find((item) => item.id === activeCandidateId)?.type}.</p><RecommendationOptions options={recommandation.candidats.map((item) => ({ id: item.id, label: `${item.manufacturer} ${item.model} — ${item.maxChargeCurrentA} A` }))} value={activeCandidateId} onChange={setCandidateId} /></> : <p>Aucun régulateur suffisamment documenté ne couvre le courant, la tension et les limites PV demandés.</p>}
      </AutomaticRecommendation>

      {isExpert ? (
        <>
          <h3 className="font-display font-medium text-forest-950 mb-3">{t('chooseController', { type })}</h3>
          <EquipmentPicker
            key={type}
            items={catalogueFiltre}
            getId={(r) => r.id}
            getLabel={(r) => `${r.manufacturer} ${r.model} — ${r.maxChargeCurrentA} A`}
            getSearchText={(r) => `${r.manufacturer} ${r.model}`}
            onSelect={choisirRegulateur}
            onClear={() => setRegulateurChoisi(null)}
            placeholder={`${t('search')} ${type}…`}
            renderDetails={(r) => (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
                <Spec label={t('maxCurrent')} value={`${r.maxChargeCurrentA} A`} />
                <Spec label={t('pvMaxVoltage')} value={r.maxPvVoltageV != null ? `${r.maxPvVoltageV} V` : r.maxPvVoltageVRaw || '—'} />
                <Spec label={t('batteryVoltage')} value={r.batteryVoltage || '—'} mono={false} />
                <Spec label={t('maxEfficiency')} value={r.maxEfficiencyPct ? `${r.maxEfficiencyPct} %` : '—'} />
                <Spec label={t('weight')} value={r.weightKg ? `${r.weightKg} kg` : '—'} />
                <Spec label={t('verification')} value={r.verificationLevel || '—'} mono={false} />
              </dl>
            )}
          />

          <Field label={t('controllerRating')} hint={t('controllerRating')}>
            <div className="flex flex-wrap gap-2 mt-1">
              {calibresCourants.map((c) => (
                <button
                  key={c}
                  onClick={() => updateRegulateurParams({ calibreChoisi: c })}
                  className={`px-4 py-2 rounded-md text-sm font-mono-num border transition-colors ${
                    state.regulateurParams.calibreChoisi === c ? 'bg-forest-900 text-white border-forest-900' : 'border-forest-200 hover:border-forest-500'
                  }`}
                >
                  {c} A
                </button>
              ))}
            </div>
          </Field>
        </>
      ) : (
        <div className="space-y-2 mt-2">
          {state.regulateurChoisi && (
            <p className="rounded-md border border-forest-200 bg-forest-50 px-3 py-2 text-xs font-medium text-forest-950">
              Modèle sélectionné : {state.regulateurChoisi.manufacturer} {state.regulateurChoisi.model} ({state.regulateurChoisi.maxChargeCurrentA} A)
            </p>
          )}
          <p className="text-xs text-ink/60">
            <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
              Mode Expert : modifier la marge, choisir dans le catalogue ou forcer le calibre
            </button>
          </p>
        </div>
      )}

      {type === 'MPPT' && (
        <p className="text-xs text-ink/55 mt-4 max-w-lg leading-relaxed">
          {t('controllerMpptHint', { vmp: configPV.vmpChamp.toFixed(1) })}
        </p>
      )}

      <div className="mt-8 flex justify-end">
        <Link to="/dimensionnement/cablage" className="bg-forest-900 hover:bg-forest-700 hover:shadow-md text-white font-medium px-5 py-2.5 rounded-md transition-all">
          {t('continueCabling')}
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l-2 border-forest-500 pl-3">
      <p className="text-xs text-ink/55">{label}</p>
      <p className="font-mono-num text-lg font-semibold text-forest-950">{value}</p>
    </div>
  );
}
