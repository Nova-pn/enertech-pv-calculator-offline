import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { Field, NumberInput, Spec } from './Fields';
import StepHeader from './StepHeader';
import EquipmentPicker from './EquipmentPicker';
import { useI18n } from '../i18n';
import { inverterCatalog, type InverterCatalogItem } from '../data/catalog';
import { calculerOnduleur } from '../engine/calculations';
import { calculerPuissancePV, calculerBilan as calculerBilanLocal } from '../engine/calculations';
import { selectionnerOnduleurAutomatique } from '../engine/automaticSizing';
import AutomaticRecommendation, { RecommendationOptions } from './AutomaticRecommendation';

export default function StepInverter() {
  const { state, updateOnduleurParams, setOnduleurChoisi } = useProject();
  const { isExpert, setMode } = useUiMode();
  const navigate = useNavigate();
  const { t } = useI18n();
  const res = calculerOnduleur(state.appareils, state.onduleurParams.margePourcent);

  const hybride = state.info.architectureSysteme === 'Hybride';
  const titreEquipement = hybride ? t('hybridConverter') : t('inverter');
  const catalogueFiltre = hybride
    ? inverterCatalog.filter((o) => isHybridWithPvInput(o) && o.maxPvPowerW > 0)
    : inverterCatalog;

  const puissancePvW = calculerPuissancePV(calculerBilanLocal(state.appareils).energieJourWh, state.solaire.hsp, state.solaire.rendementGlobal);
  const recommandation = selectionnerOnduleurAutomatique(catalogueFiltre, { puissanceMinW: res.puissanceMinRecommandeeW, puissancePvW, tensionBatterieV: Number(state.info.tensionSysteme), architectureHybride: hybride });
  const [candidateId, setCandidateId] = useState(recommandation.equipement?.id ?? '');

  const choisi = state.onduleurChoisi;
  const saisieManuelle = choisi?.id === 'manual-hybrid-inverter';

  const choisirOnduleur = (o: InverterCatalogItem) => setOnduleurChoisi(o);
  const activerSaisieManuelle = () => setOnduleurChoisi({
    id: 'manual-hybrid-inverter',
    manufacturer: 'Saisie manuelle',
    model: 'Convertisseur hybride personnalisé',
    type: 'Hybrid',
    nominalPowerW: res.puissanceMinRecommandeeW,
    maxPvPowerW: 0,
    maxAcPowerW: 0,
    mpptVoltageRange: '',
  });

  return (
    <div className="max-w-2xl">
      <StepHeader
        num="5"
        titre={hybride ? t('hybridSizing') : t('inverterSizing')}
        description={t('inverterDescription')}
      />

      {hybride && (
        <div className="mb-6 rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/60">
          {t('hybridNote')}
        </div>
      )}

      {isExpert ? (
        <Field label={t('sizingMargin')}>
          <div className="max-w-[160px]">
            <NumberInput value={state.onduleurParams.margePourcent} min={0} max={200} onChange={(v) => updateOnduleurParams({ margePourcent: v })} />
          </div>
        </Field>
      ) : (
        <p className="text-xs text-ink/60">
          Marge de sécurité appliquée : <span className="font-mono-num font-medium">{state.onduleurParams.margePourcent} %</span>.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 my-8">
        <Stat label={t('totalNominalPower')} value={`${(res.puissanceContinueW / 1000).toFixed(2)} kW`} />
        <Stat
          label={t('totalStartupPower')}
          value={res.puissanceDemarrageConnue ? `${(res.puissanceDemarrageTotaleW / 1000).toFixed(2)} kW` : t('startupUnknown')}
        />
      </div>

      <div className="rounded-md px-4 py-3 text-sm border border-forest-500 bg-forest-100 mb-6">
        {t('recommendedMinimum')} : <span className="font-mono-num font-semibold">{(res.puissanceMinRecommandeeW / 1000).toFixed(2)} kW</span>
        <p className="text-xs text-ink/60 mt-1">
          {res.puissanceDemarrageConnue
            ? t('startupCompared')
            : t('startupOnlyNominal')}
        </p>
      </div>

      {res.aChargesDemarrage && (
        <div className="rounded-md px-4 py-3 text-sm border border-sun-dark/50 bg-sun/10 mb-6">
          <p className="font-medium mb-1">{t('importantLoads')}</p>
          <p className="text-xs leading-relaxed">
            {t('importantLoadsText')}
          </p>
        </div>
      )}

      <AutomaticRecommendation title="Onduleur / convertisseur proposé" candidates={recommandation.candidatsCompatibles} reason={recommandation.raisons[0]} applied={choisi?.id === candidateId} disabled={!recommandation.equipement} onApply={() => { const selected = recommandation.candidats.find((item) => item.id === candidateId); if (selected) choisirOnduleur(selected); }}>
        {recommandation.equipement ? <><p><strong>{recommandation.candidats.find((item) => item.id === candidateId)?.manufacturer} {recommandation.candidats.find((item) => item.id === candidateId)?.model}</strong> — {((recommandation.candidats.find((item) => item.id === candidateId)?.nominalPowerW ?? 0) / 1000).toFixed(2)} kW nominal, {((recommandation.candidats.find((item) => item.id === candidateId)?.maxPvPowerW ?? 0) / 1000).toFixed(2)} kWc PV maximum.</p><RecommendationOptions options={recommandation.candidats.map((item) => ({ id: item.id, label: `${item.manufacturer} ${item.model} — ${(item.nominalPowerW / 1000).toFixed(2)} kW` }))} value={candidateId} onChange={setCandidateId} /></> : <p>Aucun modèle compatible avec la puissance AC et le champ PV actuels.</p>}
      </AutomaticRecommendation>

      {isExpert ? (
        <>
          {hybride && (
            <div className="mb-6 rounded-md border border-forest-200 bg-white px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-forest-950">Convertisseur non présent dans le catalogue ?</p>
                <button type="button" onClick={saisieManuelle ? () => setOnduleurChoisi(null) : activerSaisieManuelle} className="text-sm text-forest-800 hover:underline">
                  {saisieManuelle ? 'Utiliser le catalogue' : 'Renseigner manuellement'}
                </button>
              </div>
              {saisieManuelle && choisi && (
                <div className="grid sm:grid-cols-2 gap-4 mt-4">
                  <Field label="Puissance nominale (kW)">
                    <NumberInput value={choisi.nominalPowerW / 1000} min={0} step={0.01} onChange={(v) => setOnduleurChoisi({ ...choisi, nominalPowerW: Number.isFinite(v) ? v * 1000 : 0 })} />
                  </Field>
                  <Field label="Plage de tension MPPT">
                    <input value={choisi.mpptVoltageRange || ''} onChange={(e) => setOnduleurChoisi({ ...choisi, mpptVoltageRange: e.target.value })} placeholder="Ex. 120–450 V" className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-sm focus:border-forest-500" />
                  </Field>
                </div>
              )}
            </div>
          )}

          {!saisieManuelle && <h3 className="font-display font-medium text-forest-950 mb-3">{t('chooseInverter', { equipment: titreEquipement })}</h3>}
          {!saisieManuelle && <EquipmentPicker
            items={catalogueFiltre}
            getId={(o) => o.id}
            getLabel={(o) => `${o.manufacturer} ${o.model} — ${(o.nominalPowerW / 1000).toFixed(1)} kW`}
            getSearchText={(o) => `${o.manufacturer} ${o.model} ${o.type}`}
            onSelect={choisirOnduleur}
            onClear={() => setOnduleurChoisi(null)}
            placeholder={`${t('search')} ${titreEquipement}…`}
            renderDetails={(o) => (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
                <Spec label="Type" value={o.type} mono={false} />
                <Spec label={t('nominalPowerShort')} value={`${(o.nominalPowerW / 1000).toFixed(2)} kW`} />
                <Spec label={t('maxAcPower')} value={o.maxAcPowerW ? `${(o.maxAcPowerW / 1000).toFixed(2)} kW` : '—'} />
                <Spec label={t('maxPvPower')} value={o.maxPvPowerW ? `${(o.maxPvPowerW / 1000).toFixed(2)} kWc` : '—'} />
                <Spec label={t('mpptInputs')} value={o.mpptCount ? `${o.mpptCount}` : '—'} />
                <Spec label={t('maxDcVoltage')} value={o.maxDcVoltage ? `${o.maxDcVoltage} V` : '—'} />
                {hybride && <Spec label={t('batteryVoltageRange')} value={o.batteryVoltageRange || '—'} mono={false} />}
              </dl>
            )}
          />}
          {hybride && catalogueFiltre.length === 0 && (
            <p className="text-xs text-ink/50 mt-2">{t('noHybrid')}</p>
          )}
        </>
      ) : (
        <div className="space-y-2">
          {choisi && (
            <p className="rounded-md border border-forest-200 bg-forest-50 px-3 py-2 text-xs font-medium text-forest-950">
              Modèle sélectionné : {choisi.manufacturer} {choisi.model} ({(choisi.nominalPowerW / 1000).toFixed(2)} kW)
            </p>
          )}
          <p className="text-xs text-ink/60">
            <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
              Mode Expert : modifier la marge, choisir manuellement dans le catalogue ou saisir un modèle personnalisé
            </button>
          </p>
        </div>
      )}

      {hybride && choisi && (
        <div className="mt-3 rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/40">
          {t('batteryCompatibility')}: {choisi.batteryVoltageRange || t('unknownData')}
        </div>
      )}

      <div className="mt-8 flex justify-end">
        <button
          onClick={() => navigate(hybride ? '/dimensionnement/cablage' : '/dimensionnement/regulateur')}
          className="bg-forest-900 hover:bg-forest-700 hover:shadow-md text-white font-medium px-5 py-2.5 rounded-md transition-all"
        >
          {hybride ? t('continueCabling') : t('continueController')}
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


function isHybridWithPvInput(inverter: InverterCatalogItem): boolean {
  return inverter.type.toLowerCase().includes('hybrid');
}
