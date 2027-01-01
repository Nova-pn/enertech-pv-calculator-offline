import { Link } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { Field, NumberInput, Spec } from './Fields';
import StepHeader from './StepHeader';
import EquipmentPicker from './EquipmentPicker';
import {
  cableCatalog,
  protectionCatalog,
  type CableCatalogItem,
  type ProtectionCatalogItem,
} from '../data/catalog';
import { calculerSectionTheorique, RESISTIVITE_CUIVRE_OHM_MM2_PAR_M } from '../engine/calculations';
import { useResults } from '../engine/useResults';
import { useI18n } from '../i18n';
import AutomaticRecommendation from './AutomaticRecommendation';

export default function StepCabling() {
  const { state, updateCablage, setCableChoisi, setProtectionChoisie } = useProject();
  const { isExpert, setMode } = useUiMode();
  const { t } = useI18n();
  // Mêmes données de champ PV que les étapes MPPT/PWM et la page Résultats — aucun second calcul du champ ici.
  const results = useResults(state);
  const { configPV, dimensionnementPanneaux, courantIscChampA, calibreProtectionRecommandeeA, chuteDeTension: chute } = results;

  const champDimensionne = dimensionnementPanneaux.nombrePanneaux > 0 && configPV.totalPanneaux > 0;
  const tensionReference = configPV.vmpChamp || null;

  const chuteVoltsAdmissible =
    tensionReference && state.cablage.chuteTensionMaxPourcent > 0 ? (tensionReference * state.cablage.chuteTensionMaxPourcent) / 100 : null;

  const sectionTheorique =
    champDimensionne && chuteVoltsAdmissible
      ? calculerSectionTheorique(state.cablage.longueurAllerM, courantIscChampA, chuteVoltsAdmissible)
      : null;

  const cablesCompatibles = sectionTheorique !== null
    ? cableCatalog
      .filter((cable) => cable.crossSectionMm2 >= sectionTheorique && cable.currentCarryingCapacityA >= courantIscChampA && (!configPV.vocChamp || cable.maxVoltageDcV >= configPV.vocChamp))
      .sort((a, b) => a.crossSectionMm2 - b.crossSectionMm2 || a.currentCarryingCapacityA - b.currentCarryingCapacityA)
    : [];
  const cableRecommande = cablesCompatibles[0] ?? null;
  const protectionsCompatibles = champDimensionne
    ? protectionCatalog
      .filter((protection) => protection.ratedCurrentMaxA !== null && protection.ratedCurrentMaxA >= calibreProtectionRecommandeeA && protection.ratedVoltageDcV >= (configPV.vocChamp || 0))
      .sort((a, b) => (a.ratedCurrentMaxA as number) - (b.ratedCurrentMaxA as number))
    : [];
  const protectionRecommandee = protectionsCompatibles[0] ?? null;


  return (
    <div className="max-w-2xl">
      <StepHeader
        num="7"
        titre={t('cablingProtection')}
        description={t('cablingDescription')}
      />

      <div className="grid grid-cols-2 gap-4 mb-8">
        <Stat label={t('fieldCurrent')} value={champDimensionne ? `${courantIscChampA.toFixed(1)} A` : t('insufficientData')} />
        <Stat label={t('recommendedProtection')} value={champDimensionne ? `${calibreProtectionRecommandeeA.toFixed(1)} A` : t('insufficientData')} />
      </div>
      <p className="text-xs text-ink/55 -mt-4 mb-8">
        {t('voltageArrayNote', { parallel: configPV.enParallele || '—' })}
      </p>

      <div className="grid gap-4 mb-8">
        <AutomaticRecommendation
          title="Câble PV principal recommandé"
          candidates={cablesCompatibles.length}
          reason={cableRecommande
            ? `La section couvre le calcul de chute de tension (${sectionTheorique?.toFixed(2)} mm²), le courant du champ (${courantIscChampA.toFixed(1)} A) et la tension DC du champ. À valider par un électricien qualifié.`
            : 'Aucun câble du catalogue ne couvre simultanément la section calculée, le courant admissible et la tension DC du champ.'}
          disabled={!cableRecommande}
          applied={state.cableChoisi?.id === cableRecommande?.id}
          onApply={() => { if (cableRecommande) setCableChoisi(cableRecommande); }}
        >
          {cableRecommande ? <p><strong>{cableRecommande.manufacturer} {cableRecommande.model}</strong> — {cableRecommande.crossSectionMm2} mm², {cableRecommande.currentCarryingCapacityA} A admissibles, {cableRecommande.maxVoltageDcV} V DC.</p> : <p>{t('noCableCovers')}</p>}
        </AutomaticRecommendation>

        <AutomaticRecommendation
          title="Protection PV principale recommandée"
          candidates={protectionRecommandee ? 1 : 0}
          reason={protectionRecommandee
            ? `Le calibre suit la règle UTE C 15-712-2 : 1,1 × chaînes en parallèle × 1,25 × Isc, avec un calibre normalisé supérieur. Ne pas dépasser le courant admissible du câble ; à valider par un électricien qualifié.`
            : 'Aucune protection du catalogue ne couvre le calibre calculé et la tension du champ.'}
          disabled={!protectionRecommandee}
          applied={state.protectionChoisie?.id === protectionRecommandee?.id}
          onApply={() => { if (protectionRecommandee) setProtectionChoisie(protectionRecommandee); }}
        >
          {protectionRecommandee ? <p><strong>{protectionRecommandee.manufacturer} {protectionRecommandee.model}</strong> — {protectionRecommandee.ratedCurrentARaw} A, {protectionRecommandee.ratedVoltageDcV} V DC.</p> : <p>{t('noProtectionCovers')}</p>}
        </AutomaticRecommendation>
      </div>

      <h3 className="font-display font-medium text-forest-950 mb-3">{t('cable')}</h3>
      <div className={`grid gap-6 mb-4 ${isExpert ? 'sm:grid-cols-2' : 'max-w-xs'}`}>
        <Field label={t('cableLength')} hint={!isExpert ? `Chute max autorisée : ${state.cablage.chuteTensionMaxPourcent} %` : t('cableLength')}>
          <NumberInput value={state.cablage.longueurAllerM} min={0} onChange={(v) => updateCablage({ longueurAllerM: v })} />
        </Field>
        {isExpert && (
          <Field label={t('maxVoltageDrop')}>
            <NumberInput value={state.cablage.chuteTensionMaxPourcent} min={0.1} step={0.1} onChange={(v) => updateCablage({ chuteTensionMaxPourcent: v })} />
          </Field>
        )}
      </div>

      {isExpert && (
        <>
          <div className="rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/40 mb-4">
            {sectionTheorique === null ? (
              <p>{t('insufficientData')}</p>
            ) : (
              <>
                <p>
                  {t('theoreticalSectionText', { resistivity: RESISTIVITE_CUIVRE_OHM_MM2_PAR_M })}{' '}
                  <span className="font-mono-num font-medium">{sectionTheorique.toFixed(2)} mm²</span>
                </p>
                {!state.cableChoisi && <p className="mt-1">
                  {t('catalogRecommended')}{' '}
                  <span className="font-mono-num font-medium">
                    {cableRecommande ? `${cableRecommande.crossSectionMm2} mm² (${cableRecommande.manufacturer} ${cableRecommande.model})` : t('noCableCovers')}
                  </span>
                </p>}
              </>
            )}
          </div>

          <EquipmentPicker
            items={cableCatalog}
            getId={(c) => c.id}
            getLabel={(c: CableCatalogItem) => `${c.model} (${c.manufacturer})`}
            getSearchText={(c) => `${c.manufacturer} ${c.model} ${c.crossSectionMm2}mm2`}
            onSelect={(c) => setCableChoisi(c)}
            onClear={() => setCableChoisi(null)}
            placeholder={t('chooseCable')}
            renderDetails={(c) => (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
                <Spec label={t('section')} value={`${c.crossSectionMm2} mm²`} />
                <Spec label={t('resistance')} value={`${c.resistanceOhmPerKm} Ω/km`} />
                <Spec label={t('allowableCurrent')} value={`${c.currentCarryingCapacityA} A`} />
                <Spec label={t('maxDcVoltage')} value={`${c.maxVoltageDcV} V`} />
                <Spec label={t('standard')} value={c.standard || '—'} mono={false} />
              </dl>
            )}
          />
        </>
      )}

      {chute && (
        <div className={`mt-4 rounded-md px-4 py-3 text-sm border ${chute.acceptable ? 'border-forest-500 bg-forest-100' : 'border-sun-dark/50 bg-sun/10'}`}>
          {t('cableDropText')} <span className="font-mono-num font-medium">{chute.chutePourcent.toFixed(2)} %</span> ({chute.chuteVoltsV.toFixed(2)} V)
          {!chute.acceptable && ` — ${t('aboveTarget')}`}
          {state.cableChoisi && courantIscChampA > state.cableChoisi.currentCarryingCapacityA && (
            <p className="mt-1 text-alert">
              {t('cableOverload', { current: courantIscChampA.toFixed(1), max: state.cableChoisi.currentCarryingCapacityA })}
            </p>
          )}
        </div>
      )}

      {isExpert ? (
        <>
          <h3 className="font-display font-medium text-forest-950 mb-3 mt-10">{t('protection')}</h3>
          <div className="rounded-md px-4 py-3 text-sm border border-forest-200 bg-forest-100/40 mb-4">
            {!champDimensionne ? (
              <p>{t('insufficientData')}</p>
            ) : (
              <p>
                {!state.protectionChoisie && <>{t('protectionCatalog')}{' '}
                  <span className="font-mono-num font-medium">
                    {protectionRecommandee ? `${protectionRecommandee.manufacturer} ${protectionRecommandee.model} (${protectionRecommandee.ratedCurrentARaw} A)` : t('noProtectionCovers')}
                  </span></>}
              </p>
            )}
          </div>

          <EquipmentPicker
            items={protectionCatalog}
            getId={(p) => p.id}
            getLabel={(p: ProtectionCatalogItem) => `${p.model} (${p.manufacturer})`}
            getSearchText={(p) => `${p.manufacturer} ${p.model}`}
            onSelect={(p) => setProtectionChoisie(p)}
            onClear={() => setProtectionChoisie(null)}
            placeholder={t('chooseProtection')}
            renderDetails={(p) => (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs font-mono-num">
                <Spec label={t('ratingRange')} value={p.ratedCurrentARaw ? `${p.ratedCurrentARaw} A` : '—'} />
                <Spec label={t('maxDcVoltage')} value={`${p.ratedVoltageDcV} V`} />
                <Spec label={t('breakingCapacity')} value={p.breakingCapacitykA ? `${p.breakingCapacitykA} kA` : '—'} />
                <Spec label={t('poles')} value={p.poles ? `${p.poles}` : '—'} />
                <Spec label={t('standard')} value={p.standard || '—'} mono={false} />
              </dl>
            )}
          />
        </>
      ) : (
        <div className="mt-5 space-y-2">
          {(state.cableChoisi || state.protectionChoisie) && (
            <p className="rounded-md border border-forest-200 bg-forest-50 px-3 py-2 text-xs text-forest-950">
              {state.cableChoisi && <>Câble : <strong>{state.cableChoisi.model}</strong> ({state.cableChoisi.crossSectionMm2} mm²)</>}
              {state.cableChoisi && state.protectionChoisie && ' · '}
              {state.protectionChoisie && <>Protection : <strong>{state.protectionChoisie.model}</strong> ({state.protectionChoisie.ratedCurrentARaw} A)</>}
            </p>
          )}
          <p className="text-xs text-ink/60">
            <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
              Mode Expert : régler la chute de tension max et choisir câble/protection manuellement
            </button>
          </p>
        </div>
      )}


      <div className="mt-8 flex justify-end">
        <Link to="/resultats" className="bg-forest-900 hover:bg-forest-700 hover:shadow-md text-white font-medium px-5 py-2.5 rounded-md transition-all">
          {t('seeResults')}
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
