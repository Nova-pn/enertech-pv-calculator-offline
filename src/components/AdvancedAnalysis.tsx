import { useProject } from '../context/ProjectContext';
import { useResults } from '../engine/useResults';
import { NumberInput, Field } from './Fields';
import { comparerScenarios } from '../engine/financialAnalysis';

export default function AdvancedAnalysis() {
  const { state, updateEconomie } = useProject();
  const results = useResults(state);
  const simulation = results.simulationMensuelle;
  const maxBar = Math.max(1, ...simulation.rows.map((row) => Math.max(row.consumptionWh, row.pvProductionWh)));
  const financial = results.analyseEconomique;
  const scenarioResults = comparerScenarios({ annualConsumptionWh: simulation.annualConsumptionWh, annualProductionWh: simulation.annualProductionWh, annualSurplusWh: simulation.annualSurplusWh, annualDeficitWh: simulation.annualDeficitWh }, [
    { ...state.economie, nom: 'Tarifs actuels' },
    { ...state.economie, nom: 'Tarif achat +20 %', tarifAchatKwh: state.economie.tarifAchatKwh * 1.2 },
  ]);
  return <section className="space-y-6 mb-8">
    <div className="rounded-lg border border-forest-200 bg-white p-5">
      <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1">ANALYSE MENSUELLE</p>
      <h3 className="font-display text-xl font-semibold text-forest-950">Production, consommation et autonomie</h3>
      <p className="text-sm text-ink/65 mt-1 mb-5">Estimation pédagogique à partir des HSP, des pertes, de l’orientation et du profil mensuel saisis. Les conditions météo réelles peuvent varier.</p>
      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          <div className="flex items-end gap-2 h-44 border-b border-forest-200 px-2">
            {simulation.rows.map((row) => <div key={row.month} className="flex-1 flex items-end gap-0.5 h-full" title={`${row.label} : PV ${(row.pvProductionWh / 1000).toFixed(0)} kWh / consommation ${(row.consumptionWh / 1000).toFixed(0)} kWh`}>
              <div className="w-1/2 bg-forest-500 rounded-t" style={{ height: `${Math.max(2, row.pvProductionWh / maxBar * 100)}%` }} />
              <div className="w-1/2 bg-sun-dark rounded-t" style={{ height: `${Math.max(2, row.consumptionWh / maxBar * 100)}%` }} />
            </div>)}
          </div>
          <div className="flex gap-2 px-2 mt-1">{simulation.rows.map((row) => <span key={row.month} className="flex-1 text-center text-[10px] text-ink/55">{row.label}</span>)}</div>
          <div className="flex gap-4 mt-3 text-xs text-ink/65"><span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-forest-500 mr-1" />Production PV</span><span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-sun-dark mr-1" />Consommation</span></div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
        <Metric label="Couverture solaire" value={`${(simulation.solarCoverageRate * 100).toFixed(0)} %`} />
        <Metric label="Autoconsommation PV" value={`${(simulation.selfConsumptionRate * 100).toFixed(0)} %`} />
        <Metric label="Surplus annuel" value={`${(simulation.annualSurplusWh / 1000).toFixed(0)} kWh`} />
        <Metric label="Déficit annuel" value={`${(simulation.annualDeficitWh / 1000).toFixed(0)} kWh`} />
      </div>
    </div>

    <div className="rounded-lg border border-forest-200 bg-white p-5">
      <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1">ANALYSE ÉCONOMIQUE</p>
      <h3 className="font-display text-xl font-semibold text-forest-950">Paramètres locaux et retour estimé</h3>
      <p className="text-sm text-ink/65 mt-1 mb-5">Saisissez les prix de votre pays et votre devise. Laissez l’investissement à 0 pour masquer les indicateurs financiers.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Field label="Investissement initial"><NumberInput value={state.economie.investissementInitial} min={0} onChange={(v) => updateEconomie({ investissementInitial: v })} /></Field>
        <Field label="Tarif achat / kWh"><NumberInput value={state.economie.tarifAchatKwh} min={0} step={0.01} onChange={(v) => updateEconomie({ tarifAchatKwh: v })} /></Field>
        <Field label="Tarif injection / kWh"><NumberInput value={state.economie.tarifInjectionKwh} min={0} step={0.01} onChange={(v) => updateEconomie({ tarifInjectionKwh: v })} /></Field>
        <Field label="Maintenance (%/an)"><NumberInput value={state.economie.maintenanceAnnuellePourcent} min={0} max={20} step={0.1} onChange={(v) => updateEconomie({ maintenanceAnnuellePourcent: v })} /></Field>
        <Field label="Durée (ans)"><NumberInput value={state.economie.dureeAnalyseAnnees} min={1} max={50} step={1} onChange={(v) => updateEconomie({ dureeAnalyseAnnees: v })} /></Field>
        <Field label="Actualisation (%)"><NumberInput value={state.economie.tauxActualisationPourcent} min={0} max={30} step={0.1} onChange={(v) => updateEconomie({ tauxActualisationPourcent: v })} /></Field>
        <Field label="Coût remplacement"><NumberInput value={state.economie.coutRemplacement} min={0} onChange={(v) => updateEconomie({ coutRemplacement: v })} /></Field>
        <Field label="Année remplacement"><NumberInput value={state.economie.anneeRemplacement} min={0} max={50} step={1} onChange={(v) => updateEconomie({ anneeRemplacement: v })} /></Field>
      </div>
      {financial.available ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5"><Metric label="Économie annuelle" value={financial.annualSavings.toFixed(0)} /><Metric label="Retour simple" value={financial.simplePaybackYears === null ? '—' : `${financial.simplePaybackYears.toFixed(1)} ans`} /><Metric label="VAN estimée" value={financial.npv === null ? '—' : financial.npv.toFixed(0)} /><Metric label="CO₂ évité / an" value={`${financial.co2AvoidedKgPerYear.toFixed(0)} kg`} /></div> : <p className="mt-4 rounded bg-sun/20 p-3 text-sm text-ink/70">Renseignez un investissement initial et un tarif pour activer l’analyse économique.</p>}
      {financial.available && <div className="mt-5"><p className="text-sm font-medium text-forest-900 mb-2">Comparaison rapide de scénarios</p><div className="grid sm:grid-cols-2 gap-3">{scenarioResults.map(({ scenario, analyse }) => <div key={scenario} className="rounded border border-forest-200 p-3 text-sm"><p className="font-medium text-forest-950">{scenario}</p><p className="text-xs text-ink/60 mt-1">VAN : {analyse.npv === null ? '—' : analyse.npv.toFixed(0)} · retour : {analyse.simplePaybackYears === null ? '—' : `${analyse.simplePaybackYears.toFixed(1)} ans`}</p></div>)}</div></div>}
    </div>
  </section>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="border-l-2 border-forest-500 pl-3"><p className="text-xs text-ink/55">{label}</p><p className="font-mono-num text-lg font-semibold text-forest-950">{value}</p></div>; }
