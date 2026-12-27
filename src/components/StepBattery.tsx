import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { Field, NumberInput, SelectInput, Spec } from './Fields';
import StepHeader from './StepHeader';
import EquipmentPicker from './EquipmentPicker';
import { useI18n } from '../i18n';
import { batteryCatalog, mapBatteryTechnology, type BatteryCatalogItem } from '../data/catalog';
import { useResults } from '../engine/useResults';
import { calculerCourantCharge, limiteChargeBatterie } from '../engine/verifications';
import AutomaticRecommendation, { RecommendationOptions } from './AutomaticRecommendation';
import BatteryParkAnalysis from './BatteryParkAnalysis';
import { canApplyBatteryConfiguration } from '../engine/batteryOptimization';

const technologies = ['Lithium', 'AGM', 'GEL', 'Plomb', 'Autre'] as const;

export default function StepBattery() {
  const { state, updateBatterieParams, updateBatterie, setBatterieChoisie, updateOptimisationBatterie } = useProject();
  const navigate = useNavigate();
  const { t } = useI18n();

  const results = useResults(state);
  const besoin = results.besoinBatterie;
  const recommandation = results.recommandationsAutomatiques.batterie;
  const [candidateId, setCandidateId] = useState(recommandation.equipement?.id ?? '');
  const config = results.configBatterie;
  const candidatSelectionne = recommandation.configurations.find(({ item }) => item.id === candidateId) ?? recommandation.configurations[0];
  const puissancePvWc = results.configPV.puissanceChamp || results.dimensionnementPanneaux.puissanceInstalleeW;
  const courantChargeA = calculerCourantCharge(puissancePvWc, Number(state.info.tensionSysteme));
  const ratioBatterie = results.ratioBatterie;
  const limiteCharge = limiteChargeBatterie(state.batterieChoisie, state.batterie.capaciteAh);
  const suggestionsBatteries = recommandation.configurations
    .filter(({ item, ratio }) => item.id !== state.batterieChoisie?.id && ratio <= 1.25)
    .slice(0, 5);

  const valide = state.batterieParams.dod > 0 && state.batterieParams.dod <= 1 && state.batterieParams.rendementBatterie > 0 && state.batterie.tensionNominale > 0 && state.batterie.capaciteAh > 0;

  const choisirBatterie = (b: BatteryCatalogItem) => {
    setBatterieChoisie(b);
    updateBatterie({
      ...(b.nominalVoltage !== null && b.nominalVoltage > 0 ? { tensionNominale: b.nominalVoltage } : {}),
      ...(b.nominalCapacityAh !== null && b.nominalCapacityAh > 0 ? { capaciteAh: b.nominalCapacityAh } : {}),
      technologie: mapBatteryTechnology(b.technology),
      ...(b.maxDoD !== null ? { dodRecommande: b.maxDoD / 100 } : {}),
      // Le rendement n'est pas systématiquement fourni par les fiches fabricants : on ne l'écrase pas ici.
    });
  };

  const catalogueFiltre = batteryCatalog.filter((b) => mapBatteryTechnology(b.technology) === state.batterie.technologie);

  return (
    <div className="max-w-3xl">
      <StepHeader num="4" titre={t('batterySizing')} description={t('batteryDescription', { voltage: state.info.tensionSysteme })} />

      <div className="grid sm:grid-cols-3 gap-6 mb-8">
        <Field label={t('autonomy')}>
          <NumberInput value={state.batterieParams.autonomieJours} min={0.1} onChange={(v) => updateBatterieParams({ autonomieJours: v })} />
        </Field>
        <Field label={t('depthDischarge')} hint="Entre 0 et 1.">
          <NumberInput value={state.batterieParams.dod} min={0.01} max={1} step={0.05} onChange={(v) => { updateBatterieParams({ dod: v }); updateBatterie({ dodRecommande: v }); }} />
        </Field>
        <Field label={t('batteryEfficiency')}>
          <NumberInput value={state.batterieParams.rendementBatterie} min={0.01} max={1} step={0.01} onChange={(v) => { updateBatterieParams({ rendementBatterie: v }); updateBatterie({ rendement: v }); }} />
        </Field>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <Stat label={t('requiredEnergy')} value={`${besoin.energieBatterieKWh.toFixed(2)} kWh`} />
        <Stat label={t('requiredCapacity')} value={`${besoin.capaciteAh.toFixed(0)} Ah`} />
        <Stat label={t('under')} value={`${state.info.tensionSysteme} V`} />
      </div>

      <Field label={t('batteryTechnology')} hint={t('batteryTechnology')}>
        <div className="flex flex-wrap gap-2">
          {technologies.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => updateBatterie({ technologie: t })}
              className={`px-4 py-2 rounded-md text-sm border transition-colors ${
                state.batterie.technologie === t ? 'bg-forest-900 text-white border-forest-900' : 'border-forest-200 hover:border-forest-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </Field>

      <AutomaticRecommendation title="Batterie proposée pour le besoin calculé" candidates={recommandation.candidatsCompatibles} reason={recommandation.raisons[0]} applied={state.batterieChoisie?.id === candidateId} disabled={!recommandation.equipement} onApply={() => { const selected = recommandation.candidats.find((item) => item.id === candidateId); if (selected) choisirBatterie(selected); }}>
        {recommandation.equipement && candidatSelectionne ? <><p><strong>{candidatSelectionne.item.manufacturer} {candidatSelectionne.item.model}</strong> — {candidatSelectionne.configuration.totalBatteries} unité(s), {candidatSelectionne.configuration.enSerie}S × {candidatSelectionne.configuration.enParallele}P, {candidatSelectionne.configuration.capaciteTotaleAh.toFixed(0)} Ah, ratio {candidatSelectionne.ratio.toFixed(2)}.</p><RecommendationOptions options={recommandation.candidats.map((item) => ({ id: item.id, label: `${item.manufacturer} ${item.model} — ${item.nominalVoltage ?? '—'} V / ${item.nominalCapacityAh ?? '—'} Ah` }))} value={candidateId} onChange={setCandidateId} /></> : <p>Aucun modèle avec tension, capacité et DoD suffisamment documentés n'est recommandable automatiquement.</p>}
      </AutomaticRecommendation>

      <h3 className="font-display font-medium text-forest-950 mb-3 mt-6">{t('chooseBattery', { technology: state.batterie.technologie })}</h3>
      <EquipmentPicker
        key={state.batterie.technologie}
        items={catalogueFiltre}
        getId={(b) => b.id}
        getLabel={(b) => `${b.manufacturer} ${b.model} — ${b.nominalVoltage ?? '—'} V / ${b.nominalCapacityAh ?? '—'} Ah`}
        getSearchText={(b) => `${b.manufacturer} ${b.model} ${b.technology}`}
        onSelect={choisirBatterie}
        onClear={() => setBatterieChoisie(null)}
        isSelectable={() => true}
        placeholder={`${t('search')} ${state.batterie.technologie}…`}
        renderDetails={(b) => (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
            <Spec label={t('technology')} value={b.technology} mono={false} />
            <Spec label="DoD max" value={b.maxDoD === null ? 'Non documenté' : `${b.maxDoD} %`} />
            <Spec label={t('nominalEnergy')} value={b.nominalEnergyKWh ? `${b.nominalEnergyKWh} kWh` : '—'} />
            <Spec label="Cycles" value={b.cycleLife ? `${b.cycleLife}` : '—'} />
            <Spec label="Poids" value={b.weightKg ? `${b.weightKg} kg` : '—'} />
          </dl>
        )}
      />
      {state.batterieChoisie && state.batterieChoisie.maxDoD === null && (
        <p className="text-xs text-sun-dark mt-2">{t('batteryDodNotDocumented')}</p>
      )}
      {state.batterieChoisie && !hasSizingData(state.batterieChoisie) && (
        <p className="text-xs text-sun-dark mt-2">{t('batteryCatalogIncomplete')}</p>
      )}
      {catalogueFiltre.length === 0 && (
        <p className="text-xs text-ink/50 mt-2">{t('noResults')}</p>
      )}
      <p className="text-xs text-ink/50 mt-2 mb-8">
        {t('batteryEfficiencyNote')}
      </p>

      <h3 className="font-display font-medium text-forest-950 mb-3">{t('chosenBattery')}</h3>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
        <Field label={t('batteryVoltage')}>
          <NumberInput value={state.batterie.tensionNominale} min={1} onChange={(v) => updateBatterie({ tensionNominale: v })} />
        </Field>
        <Field label={t('batteryCapacity')}>
          <NumberInput value={state.batterie.capaciteAh} min={1} onChange={(v) => updateBatterie({ capaciteAh: v })} />
        </Field>
        <Field label={t('technology')}>
          <SelectInput value={state.batterie.technologie} onChange={(v) => updateBatterie({ technologie: v })} options={technologies} />
        </Field>
        <Field label={t('recommendedDod')}>
          <NumberInput value={state.batterie.dodRecommande} min={0.01} max={1} step={0.05} onChange={(v) => updateBatterie({ dodRecommande: v })} />
        </Field>
        <Field label={t('efficiency')}>
          <NumberInput value={state.batterie.rendement} min={0.01} max={1} step={0.01} onChange={(v) => updateBatterie({ rendement: v })} />
        </Field>
      </div>

      <div className="rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/40">
        {config.totalBatteries > 0 && (
          <p className="font-mono-num text-xs">
            {config.enSerie}S × {config.enParallele}P = {config.totalBatteries} {t('batteries')} — {config.tensionTotale} V, {config.capaciteTotaleAh.toFixed(0)} Ah, {(config.energieUtilisableWh / 1000).toFixed(2)} kWh {t('usable')}
          </p>
        )}
      </div>

      <BatteryVerification ratio={ratioBatterie} requiredAh={besoin.capaciteAh} installedAh={config.capaciteTotaleAh} chargeA={courantChargeA} parallelBranches={config.enParallele} limit={limiteCharge} suggestions={suggestionsBatteries} />

      <BatteryParkAnalysis
        analysis={results.analyseParcBatterie}
        config={config}
        settings={results.optimisationBatterie}
        batteryId={state.batterieChoisie?.id ?? null}
        batteryTechnology={state.batterie.technologie}
        onSettingsChange={(patch) => updateOptimisationBatterie(patch)}
        onThresholdChange={(patch) => updateOptimisationBatterie({ seuils: { ...results.optimisationBatterie.seuils, ...patch } })}
        onApplyConfiguration={(option, acceptDeficit, mode = 'manuel') => {
          if (!canApplyBatteryConfiguration(option, acceptDeficit)) return;
          if (option.articleCatalogue) {
            setBatterieChoisie(option.articleCatalogue);
            updateBatterie(option.batterie);
          }
          updateOptimisationBatterie({ mode, branchesParallelesManuel: mode === 'strict' ? null : option.configuration.enParallele, deficitAccepte: acceptDeficit });
        }}
      />

      <div className="mt-8 flex justify-end">
        <button
          disabled={!valide}
          onClick={() => navigate('/dimensionnement/onduleur')}
          className="bg-forest-900 disabled:bg-forest-200 disabled:text-ink/40 hover:bg-forest-700 hover:shadow-md text-white font-medium px-5 py-2.5 rounded-md transition-all"
        >
          {t('continueInverter')}
        </button>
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

function hasSizingData(b: BatteryCatalogItem): boolean {
  return b.nominalVoltage !== null && b.nominalCapacityAh !== null && b.nominalVoltage > 0 && b.nominalCapacityAh > 0;
}

function BatteryVerification({
  ratio,
  requiredAh,
  installedAh,
  chargeA,
  parallelBranches,
  limit,
  suggestions,
}: {
  ratio: number | null;
  requiredAh: number;
  installedAh: number;
  chargeA: number;
  parallelBranches: number;
  limit: { minA: number; maxA: number; source: string } | null;
  suggestions: Array<{ item: BatteryCatalogItem; configuration: { totalBatteries: number; enSerie: number; enParallele: number; capaciteTotaleAh: number }; ratio: number }>;
}) {
  const ratioProblem = ratio !== null && (ratio < 1 || ratio > 1.25);
  const chargePerBranch = chargeA / Math.max(1, parallelBranches);
  const chargeProblem = limit !== null && (chargePerBranch < limit.minA || chargePerBranch > limit.maxA);
  const ok = !ratioProblem && !chargeProblem;

  return (
    <section className={`mt-4 rounded-md border p-4 ${ok ? 'border-forest-200 bg-forest-50' : 'border-orange-300 bg-orange-50'}`} aria-label="Vérification de la batterie">
      <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1">VÉRIFICATION BATTERIE</p>
      <h3 className="font-display font-medium text-forest-950 mb-2">La batterie actuellement choisie couvre-t-elle le besoin ?</h3>
      <p className="text-sm text-ink/80">
        Capacité installée : <strong>{installedAh.toFixed(0)} Ah</strong> · nécessaire : <strong>{requiredAh.toFixed(0)} Ah</strong> · ratio : <strong>{ratio === null ? '—' : ratio.toFixed(2)}</strong>
      </p>
      <p className="text-sm text-ink/80 mt-1">
        Courant de charge estimé : <strong>{chargeA.toFixed(1)} A total / {chargePerBranch.toFixed(1)} A par branche</strong>{limit ? ` · limite ${limit.minA.toFixed(1)} à ${Number.isFinite(limit.maxA) ? limit.maxA.toFixed(1) : '∞'} A par branche` : ' · aucune limite de fiche disponible'}
      </p>
      {(ratioProblem || chargeProblem) ? (
        <div className="mt-3 space-y-2">
          {ratioProblem && <details className="rounded-md border border-orange-300 bg-white/60">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-orange-900">Conseil — Choix de batterie à corriger</summary>
            <div className="border-t border-orange-200 px-3 py-3 text-sm leading-relaxed text-ink/80">
              <p><strong>Problème :</strong> le ratio est de {ratio?.toFixed(2)}, alors que la plage conseillée est de 1 à 1,25.</p>
              <p className="mt-1"><strong>Pourquoi :</strong> la capacité installée ne couvre pas correctement le besoin calculé, ou elle est inutilement élevée.</p>
              <p className="mt-1"><strong>Solution :</strong> sélectionner une batterie de capacité supérieure si le ratio est inférieur à 1, ou choisir la recommandation proposée avec le bouton « Appliquer » si le ratio dépasse 1,25.</p>
            </div>
          </details>}
          {ratio !== null && ratio > 1.5 && <div className="rounded-md border border-forest-300 bg-forest-50/70 px-3 py-3 text-sm">
            <p className="font-medium text-forest-950">Suggestions du catalogue pour éviter le surdimensionnement</p>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">
              Le ratio actuel dépasse 1,50. Voici des batteries documentées qui peuvent couvrir le besoin avec une configuration plus proche de 1 à 1,25. Ces suggestions ne changent pas votre choix automatiquement.
            </p>
            {suggestions.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {suggestions.map(({ item, configuration, ratio: suggestionRatio }) => (
                  <li key={item.id} className="rounded-md border border-forest-200 bg-white px-3 py-2">
                    <p className="font-medium text-forest-950">{item.manufacturer} {item.model}</p>
                    <p className="text-xs text-ink/70">
                      {configuration.totalBatteries} unité(s) — {configuration.enSerie}S × {configuration.enParallele}P — {configuration.capaciteTotaleAh.toFixed(0)} Ah — ratio {suggestionRatio.toFixed(2)}
                    </p>
                    <p className="mt-1 text-xs text-ink/60">Pour l’utiliser, sélectionnez ce modèle dans le catalogue ou dans la recommandation automatique, puis cliquez sur « Appliquer ».</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-orange-900">Aucune autre batterie suffisamment documentée ne permet de revenir dans la plage conseillée. Consultez le catalogue pour un modèle de capacité adaptée.</p>
            )}
          </div>}
          {chargeProblem && <details className="rounded-md border border-orange-300 bg-white/60">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-orange-900">Conseil — Courant de charge à vérifier</summary>
            <div className="border-t border-orange-200 px-3 py-3 text-sm leading-relaxed text-ink/80">
              <p><strong>Problème :</strong> le courant de charge est de {chargePerBranch.toFixed(1)} A par branche, hors de la plage documentée.</p>
              <p className="mt-1"><strong>Pourquoi :</strong> la fiche indique {limit?.minA.toFixed(1)} à {Number.isFinite(limit?.maxA ?? Infinity) ? limit?.maxA.toFixed(1) : '∞'} A.</p>
              <p className="mt-1"><strong>Solution :</strong> choisir une autre batterie compatible ou revoir la puissance PV, après validation de la fiche fabricant.</p>
            </div>
          </details>}
        </div>
      ) : (
        <p className="mt-2 text-sm text-forest-800">Vérifié : la capacité et le courant de charge sont dans les repères disponibles.</p>
      )}
    </section>
  );
}
