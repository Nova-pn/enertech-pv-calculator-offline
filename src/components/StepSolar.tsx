import { useState } from 'react';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { Field, NumberInput } from './Fields';
import { Spec } from './Fields';
import StepHeader from './StepHeader';
import StepNav from './StepNav';
import EquipmentPicker from './EquipmentPicker';
import { useI18n } from '../i18n';
import { panelCatalog, type PanelCatalogItem } from '../data/catalog';
import { SOLAR_CITY_PRESETS } from '../data/presets';
import AutomaticRecommendation, { RecommendationOptions } from './AutomaticRecommendation';
import { selectionnerPanneauAutomatique } from '../engine/automaticSizing';
import {
  calculerBilan,
  calculerPuissancePV,
  calculerNombrePanneaux,
  trouverConfigurationSeriParallele,
  construireConfigurationPVManuelle,
} from '../engine/calculations';

export default function StepSolar() {
  const { state, updateSolaire, updateInfo, updatePanneau, updateLimites, updateConfigurationPVManuelle, setPanneauChoisi } = useProject();
  const { isExpert, setMode } = useUiMode();
  const { t } = useI18n();
  const [selectedCityId, setSelectedCityId] = useState('');

  const bilan = calculerBilan(state.appareils);
  const puissancePvW = calculerPuissancePV(bilan.energieJourWh, state.solaire.hsp, state.solaire.rendementGlobal);
  const dimensionnement = calculerNombrePanneaux(puissancePvW, state.panneau);
  const autoConfig = trouverConfigurationSeriParallele(state.panneau, dimensionnement.nombrePanneaux, state.limites);
  const recommandation = selectionnerPanneauAutomatique(panelCatalog, puissancePvW, state.limites);
  const [candidateId, setCandidateId] = useState(recommandation.equipement?.id ?? '');
  const config = state.configurationPVManuelle
    ? construireConfigurationPVManuelle(state.panneau, state.configurationPVManuelle.enSerie, state.configurationPVManuelle.enParallele, state.limites)
    : autoConfig;

  const valide = state.solaire.hsp > 0 && state.solaire.rendementGlobal > 0 && state.solaire.rendementGlobal <= 1 && state.panneau.puissanceW > 0;

  const choisirPanneau = (p: PanelCatalogItem) => {
    setPanneauChoisi(p);
    updatePanneau({ puissanceW: p.powerWp, voc: p.voc, vmp: p.vmp, isc: p.isc, imp: p.imp });
  };

  return (
    <div className="max-w-3xl">
      <StepHeader num="3" titre={t('solarParams')} description={t('solarDescription')} />

      <div className="mb-6 rounded-lg border border-forest-200 bg-forest-50/50 p-4">
        <label className="block text-xs font-medium text-forest-900 mb-1.5" htmlFor="solar-city-preset">
          Zone / ville de référence (pré-remplit le HSP moyen)
        </label>
        <select
          id="solar-city-preset"
          value={selectedCityId}
          onChange={(e) => {
            const id = e.target.value;
            setSelectedCityId(id);
            const preset = SOLAR_CITY_PRESETS.find((c) => c.id === id);
            if (preset) {
              updateSolaire({ hsp: preset.hsp });
              if (!state.info.localisation.trim()) {
                updateInfo({ localisation: `${preset.city}, ${preset.country}` });
              }
            }
          }}
          className="w-full sm:max-w-sm rounded-md border border-forest-200 bg-white px-3 py-2 text-sm focus:border-forest-500"
        >
          <option value="">Choisir une ville (optionnel)…</option>
          {SOLAR_CITY_PRESETS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.city} ({c.country}) — {c.hsp.toFixed(1).replace('.', ',')} kWh/m²/j
            </option>
          ))}
        </select>
      </div>

      <div className="grid sm:grid-cols-2 gap-6 mb-8">
        <Field label={t('solarPeakHours')} hint={t('peakSunHint')}>
          <NumberInput value={state.solaire.hsp} min={0.1} onChange={(v) => { setSelectedCityId(''); updateSolaire({ hsp: v }); }} />
        </Field>
        <Field label={t('globalEfficiency')} hint={t('efficiencyHint')}>
          <NumberInput value={state.solaire.rendementGlobal} min={0.01} max={1} step={0.01} onChange={(v) => updateSolaire({ rendementGlobal: v })} />
        </Field>
      </div>

      {isExpert && (
        <div className="border border-forest-200 rounded-lg bg-white p-5 mb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display font-medium text-forest-950">Orientation, inclinaison et ombrage</h3>
              <p className="text-xs text-ink/60">Correction pédagogique ; elle ne remplace pas une étude météo locale.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Azimut (°)" hint="0° = sud ; ±90° = est/ouest"><NumberInput value={state.solaire.azimutDeg} min={-180} max={180} step={1} onChange={(v) => updateSolaire({ azimutDeg: v })} /></Field>
            <Field label="Inclinaison (°)" hint="Inclinaison du plan"><NumberInput value={state.solaire.inclinaisonDeg} min={0} max={90} step={1} onChange={(v) => updateSolaire({ inclinaisonDeg: v })} /></Field>
            <Field label="Ombrage (%)" hint="Pertes moyennes estimées"><NumberInput value={state.solaire.ombragePourcent} min={0} max={95} step={1} onChange={(v) => updateSolaire({ ombragePourcent: v })} /></Field>
          </div>
          <div className="mt-5">
            <p className="text-xs text-ink/60 mb-2">Profil mensuel HSP relatif (1,00 = moyenne saisie)</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {state.solaire.profilMensuelHsp.map((value, index) => <label key={index} className="text-[11px] text-ink/60">{['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'][index]}<NumberInput value={value} min={0} max={3} step={0.01} onChange={(v) => { const profile = [...state.solaire.profilMensuelHsp]; profile[index] = v; updateSolaire({ profilMensuelHsp: profile }); }} /></label>)}
            </div>
          </div>
        </div>
      )}

      <div className="bg-forest-100 rounded-md px-4 py-3 mb-8 text-sm">
        {t('theoreticalPv')} : <span className="font-mono-num font-semibold">{isFinite(puissancePvW) ? puissancePvW.toFixed(0) : '—'} W</span>
        {' '}({(puissancePvW / 1000).toFixed(2)} kWc)
      </div>
      {(!Number.isFinite(state.solaire.hsp) || state.solaire.hsp <= 0 || !Number.isFinite(state.solaire.rendementGlobal) || state.solaire.rendementGlobal <= 0 || state.solaire.rendementGlobal > 1 || state.solaire.ombragePourcent < 0 || state.solaire.ombragePourcent > 95) && <div className="rounded-md border border-alert/40 bg-alert/5 px-4 py-3 mb-6 text-sm text-alert" role="alert">Vérifiez les paramètres solaires : HSP et rendement doivent être positifs, le rendement ne peut pas dépasser 100 % et l’ombrage doit rester entre 0 et 95 %.</div>}

      <AutomaticRecommendation title="Panneau et configuration proposés" candidates={recommandation.candidatsCompatibles} reason={recommandation.raisons[0]} applied={state.panneauChoisi?.id === candidateId} disabled={!recommandation.equipement || !recommandation.configuration} onApply={() => { const selected = recommandation.configurations.find(({ item }) => item.id === candidateId); if (selected) { choisirPanneau(selected.item); updateConfigurationPVManuelle(null); } }}>
        {recommandation.equipement && recommandation.configuration ? <><p><strong>{recommandation.configurations.find(({ item }) => item.id === candidateId)?.item.manufacturer} {recommandation.configurations.find(({ item }) => item.id === candidateId)?.item.model}</strong> — {recommandation.configurations.find(({ item }) => item.id === candidateId)?.item.powerWp} Wc, {recommandation.configurations.find(({ item }) => item.id === candidateId)?.configuration.totalPanneaux} panneaux ({recommandation.configurations.find(({ item }) => item.id === candidateId)?.configuration.enSerie}S × {recommandation.configurations.find(({ item }) => item.id === candidateId)?.configuration.enParallele}P), {((recommandation.configurations.find(({ item }) => item.id === candidateId)?.configuration.puissanceChamp ?? 0) / 1000).toFixed(2)} kWc.</p><RecommendationOptions options={recommandation.configurations.map(({ item, configuration }) => ({ id: item.id, label: `${item.manufacturer} ${item.model} — ${configuration.totalPanneaux} panneaux, ${(configuration.puissanceChamp / 1000).toFixed(2)} kWc` }))} value={candidateId} onChange={setCandidateId} /></> : <p>Aucun panneau suffisamment documenté et compatible avec les limites actuelles.</p>}
      </AutomaticRecommendation>

      <h3 className="font-display font-medium text-forest-950 mb-3">{t('choosePanel')}</h3>
      <EquipmentPicker
        items={panelCatalog}
        getId={(p) => p.id}
        getLabel={(p) => `${p.manufacturer} ${p.model} — ${p.powerWp} Wc`}
        getSearchText={(p) => `${p.manufacturer} ${p.model} ${p.technology}`}
        onSelect={choisirPanneau}
        onClear={() => setPanneauChoisi(null)}
        placeholder={t('searchPanel')}
        renderDetails={(p) => (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
            <Spec label="Voc" value={`${p.voc} V`} />
            <Spec label="Vmp" value={`${p.vmp} V`} />
            <Spec label="Isc" value={`${p.isc} A`} />
            <Spec label="Imp" value={`${p.imp} A`} />
            <Spec label={t('technology')} value={p.technology} mono={false} />
            <Spec label="Poids" value={p.weightKg ? `${p.weightKg} kg` : '—'} />
          </dl>
        )}
      />
      {isExpert && (
        <>
          <p className="text-xs text-ink/50 mt-2 mb-8">
            {t('editableFields')}
          </p>

          <h3 className="font-display font-medium text-forest-950 mb-3">{t('panelFeatures')}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
            <Field label={t('editablePanelPower')}>
              <NumberInput value={state.panneau.puissanceW} min={1} onChange={(v) => updatePanneau({ puissanceW: v })} />
            </Field>
            <Field label="Voc (V)">
              <NumberInput value={state.panneau.voc} min={0} onChange={(v) => updatePanneau({ voc: v })} />
            </Field>
            <Field label="Vmp (V)">
              <NumberInput value={state.panneau.vmp} min={0} onChange={(v) => updatePanneau({ vmp: v })} />
            </Field>
            <Field label="Isc (A)">
              <NumberInput value={state.panneau.isc} min={0} onChange={(v) => updatePanneau({ isc: v })} />
            </Field>
            <Field label="Imp (A)">
              <NumberInput value={state.panneau.imp} min={0} onChange={(v) => updatePanneau({ imp: v })} />
            </Field>
          </div>
        </>
      )}

      <div className={`grid grid-cols-2 sm:grid-cols-3 gap-4 ${isExpert ? 'mb-8' : 'my-8'}`}>
        <Stat label={t('panelCount')} value={dimensionnement.nombrePanneaux.toString()} />
        <Stat label={t('installedPower')} value={`${(dimensionnement.puissanceInstalleeW / 1000).toFixed(2)} kWc`} />
        <Stat label={t('gapNeed')} value={`${dimensionnement.ecartPourcent >= 0 ? '+' : ''}${dimensionnement.ecartPourcent.toFixed(1)} %`} />
      </div>

      {isExpert && (
        <>
          <div className="border border-forest-200 rounded-lg bg-white p-5 mb-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <h3 className="font-display font-medium text-forest-950">{t('manualPvConfiguration')}</h3>
              {state.configurationPVManuelle && <button type="button" onClick={() => updateConfigurationPVManuelle(null)} className="text-xs text-alert hover:underline">{t('useAutomaticConfiguration')}</button>}
            </div>
            <p className="text-xs text-ink/60 mb-4">{t('manualPvConfigurationHint')}</p>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('panelsInSeries')}>
                <NumberInput value={state.configurationPVManuelle?.enSerie ?? (autoConfig.enSerie || 1)} min={1} step={1} onChange={(v) => updateConfigurationPVManuelle({ enSerie: Math.max(1, Math.round(v)), enParallele: state.configurationPVManuelle?.enParallele ?? (autoConfig.enParallele || 1) })} />
              </Field>
              <Field label={t('branchesInParallel')}>
                <NumberInput value={state.configurationPVManuelle?.enParallele ?? (autoConfig.enParallele || 1)} min={1} step={1} onChange={(v) => updateConfigurationPVManuelle({ enSerie: state.configurationPVManuelle?.enSerie ?? (autoConfig.enSerie || 1), enParallele: Math.max(1, Math.round(v)) })} />
              </Field>
            </div>
          </div>

          <h3 className="font-display font-medium text-forest-950 mb-3">{t('inverterLimits')}</h3>
          <p className="text-xs text-ink/55 mb-4 max-w-lg">{t('inverterLimitsNote')}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <Field label={t('pvMaxVoltage')}>
              <NumberInput value={state.limites.tensionPvMax} min={0} onChange={(v) => updateLimites({ tensionPvMax: v })} />
            </Field>
            <Field label="MPPT min (V)">
              <NumberInput value={state.limites.tensionMpptMin} min={0} onChange={(v) => updateLimites({ tensionMpptMin: v })} />
            </Field>
            <Field label="MPPT max (V)">
              <NumberInput value={state.limites.tensionMpptMax} min={0} onChange={(v) => updateLimites({ tensionMpptMax: v })} />
            </Field>
            <Field label={t('pvMaxCurrent')}>
              <NumberInput value={state.limites.courantPvMax} min={0} onChange={(v) => updateLimites({ courantPvMax: v })} />
            </Field>
          </div>
        </>
      )}

      <div className="rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/40 space-y-1.5">
        {config.totalPanneaux > 0 && (
          <p className="font-mono-num text-xs">
            {config.enSerie}S × {config.enParallele}P — Vmp {config.vmpChamp.toFixed(1)} V, Voc {config.vocChamp.toFixed(1)} V, {config.courantChamp.toFixed(1)} A, {(config.puissanceChamp / 1000).toFixed(2)} kWc
          </p>
        )}
        {!isExpert && (
          <p className="text-xs text-ink/60">
            Configuration calculée automatiquement.{' '}
            <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
              Mode Expert : orientation, profil mensuel, série/parallèle et limites MPPT
            </button>
          </p>
        )}
      </div>

      <StepNav
        prevTo="/dimensionnement/consommation"
        nextTo="/dimensionnement/batterie"
        nextLabel={t('continueBattery')}
        nextDisabled={!valide}
      />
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
