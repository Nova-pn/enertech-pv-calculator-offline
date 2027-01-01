import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { Field, NumberInput, SelectInput, Spec } from './Fields';
import StepHeader from './StepHeader';
import EquipmentPicker from './EquipmentPicker';
import { useI18n } from '../i18n';
import { batteryCatalog, mapBatteryTechnology, type BatteryCatalogItem } from '../data/catalog';
import { useResults } from '../engine/useResults';
import BatteryParkAnalysis from './BatteryParkAnalysis';
import { proposerOptionsBatterieProches } from '../engine/batteryOptimization';

const technologies = ['Lithium', 'AGM', 'GEL', 'Plomb', 'Autre'] as const;

export default function StepBattery() {
  const { state, updateBatterieParams, updateBatterie, setBatterieChoisie, updateOptimisationBatterie } = useProject();
  const { isExpert, setMode } = useUiMode();
  const navigate = useNavigate();
  const { t } = useI18n();

  const results = useResults(state);
  const besoin = results.besoinBatterie;
  const config = results.configBatterie;
  const tensionSysteme = Number(state.info.tensionSysteme);

  const proposals = useMemo(
    () =>
      proposerOptionsBatterieProches({
        batterie: state.batterie,
        articleCatalogueChoisi: state.batterieChoisie,
        catalogue: batteryCatalog,
        capaciteRequiseAh: besoin.capaciteAh,
        tensionSystemeV: tensionSysteme,
      }),
    [state.batterie, state.batterieChoisie, besoin.capaciteAh, tensionSysteme],
  );

  const valide =
    state.batterieParams.dod > 0 &&
    state.batterieParams.dod <= 1 &&
    state.batterieParams.rendementBatterie > 0 &&
    state.batterie.tensionNominale > 0 &&
    state.batterie.capaciteAh > 0;

  const choisirBatterie = (b: BatteryCatalogItem) => {
    setBatterieChoisie(b);
    updateBatterie({
      ...(b.nominalVoltage !== null && b.nominalVoltage > 0 ? { tensionNominale: b.nominalVoltage } : {}),
      ...(b.nominalCapacityAh !== null && b.nominalCapacityAh > 0 ? { capaciteAh: b.nominalCapacityAh } : {}),
      technologie: mapBatteryTechnology(b.technology),
      ...(b.maxDoD !== null ? { dodRecommande: b.maxDoD / 100 } : {}),
    });
    updateOptimisationBatterie({ branchesParallelesManuel: null, deficitAccepte: false });
  };

  const modifierBatterieManuelle = (patch: Partial<typeof state.batterie>) => {
    setBatterieChoisie(null);
    updateBatterie(patch);
    updateOptimisationBatterie({ branchesParallelesManuel: null, deficitAccepte: false });
  };

  const catalogueFiltre = batteryCatalog.filter((b) => mapBatteryTechnology(b.technology) === state.batterie.technologie);

  return (
    <div className="max-w-3xl">
      <StepHeader num="4" titre={t('batterySizing')} description={t('batteryDescription', { voltage: state.info.tensionSysteme })} />

      <div className={`grid gap-6 mb-8 ${isExpert ? 'sm:grid-cols-3' : 'max-w-xs'}`}>
        <Field label={t('autonomy')} hint={!isExpert ? `DoD utilisé : ${Math.round(state.batterieParams.dod * 100)} % · rendement : ${Math.round(state.batterieParams.rendementBatterie * 100)} %` : undefined}>
          <NumberInput value={state.batterieParams.autonomieJours} min={0.1} onChange={(v) => updateBatterieParams({ autonomieJours: v })} />
        </Field>
        {isExpert && (
          <>
            <Field label={t('depthDischarge')} hint="Entre 0 et 1.">
              <NumberInput
                value={state.batterieParams.dod}
                min={0.01}
                max={1}
                step={0.05}
                onChange={(v) => {
                  updateBatterieParams({ dod: v });
                  updateBatterie({ dodRecommande: v });
                }}
              />
            </Field>
            <Field label={t('batteryEfficiency')}>
              <NumberInput
                value={state.batterieParams.rendementBatterie}
                min={0.01}
                max={1}
                step={0.01}
                onChange={(v) => {
                  updateBatterieParams({ rendementBatterie: v });
                  updateBatterie({ rendement: v });
                }}
              />
            </Field>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <Stat label={t('requiredEnergy')} value={`${besoin.energieBatterieKWh.toFixed(2)} kWh`} />
        <Stat label={t('requiredCapacity')} value={`${besoin.capaciteAh.toFixed(0)} Ah`} />
        <Stat label={t('under')} value={`${state.info.tensionSysteme} V`} />
      </div>

      <div className="rounded-xl border border-forest-200 bg-white p-4 sm:p-6 space-y-5">
        <div>
          <h3 className="font-display font-medium text-forest-950">{t('chosenBattery')}</h3>
          <p className="text-xs text-ink/60 mt-0.5">
            Renseignez la tension et la capacité de votre batterie pour voir les configurations et alternatives proches de votre besoin.
          </p>
        </div>

        <Field label={t('batteryTechnology')}>
          <div className="flex flex-wrap gap-2">
            {technologies.map((tech) => (
              <button
                key={tech}
                type="button"
                onClick={() => modifierBatterieManuelle({ technologie: tech })}
                className={`px-4 py-2 rounded-md text-sm border transition-colors ${
                  state.batterie.technologie === tech ? 'bg-forest-900 text-white border-forest-900' : 'border-forest-200 hover:border-forest-500'
                }`}
              >
                {tech}
              </button>
            ))}
          </div>
        </Field>

        {isExpert ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label={t('batteryVoltage')}>
                <NumberInput value={state.batterie.tensionNominale} min={1} onChange={(v) => modifierBatterieManuelle({ tensionNominale: v })} />
              </Field>
              <Field label={t('batteryCapacity')}>
                <NumberInput value={state.batterie.capaciteAh} min={1} onChange={(v) => modifierBatterieManuelle({ capaciteAh: v })} />
              </Field>
              <Field label={t('recommendedDod')}>
                <NumberInput
                  value={state.batterie.dodRecommande}
                  min={0.01}
                  max={1}
                  step={0.05}
                  onChange={(v) => {
                    updateBatterie({ dodRecommande: v });
                    updateBatterieParams({ dod: v });
                  }}
                />
              </Field>
              <Field label={t('technology')}>
                <SelectInput value={state.batterie.technologie} onChange={(v) => modifierBatterieManuelle({ technologie: v })} options={technologies} />
              </Field>
            </div>

            {state.batterieChoisie && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-forest-200 bg-forest-50 px-3 py-2 text-xs">
                <span className="font-medium text-forest-950">
                  Modèle sélectionné : {state.batterieChoisie.manufacturer} {state.batterieChoisie.model}
                </span>
                <button
                  type="button"
                  onClick={() => setBatterieChoisie(null)}
                  className="text-forest-800 underline hover:text-forest-950"
                >
                  Retirer
                </button>
              </div>
            )}

            <details className="rounded-md border border-forest-100 bg-forest-50/40 p-3">
              <summary className="cursor-pointer text-sm font-medium text-forest-900">
                {t('chooseBattery', { technology: state.batterie.technologie })} (optionnel)
              </summary>
              <div className="mt-3">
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
                {catalogueFiltre.length === 0 && <p className="text-xs text-ink/50 mt-2">{t('noResults')}</p>}
              </div>
            </details>
          </>
        ) : (
          <div className="space-y-2">
            {state.batterieChoisie && (
              <p className="rounded-md border border-forest-200 bg-forest-50 px-3 py-2 text-xs font-medium text-forest-950">
                Modèle sélectionné : {state.batterieChoisie.manufacturer} {state.batterieChoisie.model} ({state.batterie.tensionNominale} V / {state.batterie.capaciteAh} Ah)
              </p>
            )}
            <p className="text-xs text-ink/60">
              Choisissez directement une proposition recommandée ci-dessous.{' '}
              <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
                Mode Expert : ajuster le DoD, le rendement ou saisir un modèle manuellement
              </button>
            </p>
          </div>
        )}
      </div>

      <BatteryParkAnalysis
        proposals={proposals}
        config={config}
        requiredAh={besoin.capaciteAh}
        systemVoltage={tensionSysteme}
        chosenBatteryId={state.batterieChoisie?.id ?? null}
        chosenVoltage={state.batterie.tensionNominale}
        chosenCapacityAh={state.batterie.capaciteAh}
        chosenTechnology={state.batterie.technologie}
        deficitAccepted={results.optimisationBatterie.deficitAccepte}
        onSelectProposal={(proposal, acceptDeficit) => {
          setBatterieChoisie(proposal.articleCatalogue);
          updateBatterie(proposal.batterie);
          updateOptimisationBatterie({
            mode: 'manuel',
            branchesParallelesManuel: proposal.configuration.enParallele,
            deficitAccepte: acceptDeficit,
          });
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
