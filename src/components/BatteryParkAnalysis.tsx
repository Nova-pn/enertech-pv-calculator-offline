import { useState } from 'react';
import type { BatteryConfigurationOption, BatteryOptimizationResult } from '../engine/batteryOptimization';
import type { BatteryOptimizationSettings, ConfigurationBatterie } from '../types';
import { Field, NumberInput } from './Fields';

interface Props {
  analysis: BatteryOptimizationResult;
  config: ConfigurationBatterie;
  settings: BatteryOptimizationSettings;
  batteryId: string | null;
  batteryTechnology: string;
  onSettingsChange: (patch: Partial<BatteryOptimizationSettings>) => void;
  onThresholdChange: (patch: Partial<BatteryOptimizationSettings['seuils']>) => void;
  onApplyConfiguration: (option: BatteryConfigurationOption, acceptDeficit: boolean, mode?: BatteryOptimizationSettings['mode']) => void;
}

const diagnosisStyle: Record<string, string> = {
  'Dimensionnement équilibré': 'border-forest-300 bg-forest-50 text-forest-900',
  'Surplus modéré': 'border-forest-300 bg-forest-50 text-forest-900',
  'Déficit faible': 'border-yellow-300 bg-yellow-50 text-yellow-950',
  'Surdimensionnement': 'border-yellow-300 bg-yellow-50 text-yellow-950',
  'Validation nécessaire': 'border-orange-300 bg-orange-50 text-orange-950',
  'Déficit excessif': 'border-red-300 bg-red-50 text-red-950',
  'Surdimensionnement important': 'border-red-300 bg-red-50 text-red-950',
};

function hoursAndMinutes(days: number | null): string {
  if (days === null || !Number.isFinite(days) || days < 0) return 'Non disponible';
  const totalMinutes = Math.round(days * 24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours} h ${String(minutes).padStart(2, '0')} min`;
}

export default function BatteryParkAnalysis({ analysis, config, settings, batteryId, batteryTechnology, onSettingsChange, onThresholdChange, onApplyConfiguration }: Props) {
  const [pendingDeficit, setPendingDeficit] = useState<BatteryConfigurationOption | null>(null);
  const activeId = `${batteryId ?? 'custom'}:${config.enParallele}`;
  const active = analysis.configurations.find((option) => option.id === activeId) ?? null;
  const recommendation = analysis.recommandee;
  const coverage = active?.couverturePourcent ?? 0;
  const estimated = active?.autonomieEstimeeJours ?? null;
  const requestedHours = settings.mode === 'strict' && active ? active.autonomieDemandeeJours * 24 : (active?.autonomieDemandeeJours ?? 0) * 24;
  const estimatedHours = estimated === null ? null : estimated * 24;
  const barScale = Math.max(requestedHours, estimatedHours ?? 0, 1);

  const selectConfiguration = (option: BatteryConfigurationOption) => {
    if (option.deficitAh > 0) setPendingDeficit(option);
    else onApplyConfiguration(option, false);
  };

  return (
    <section className="mt-7 space-y-5 rounded-xl border border-forest-200 bg-white p-4 sm:p-6" aria-labelledby="battery-park-title">
      <div>
        <p className="font-mono-num text-xs tracking-widest text-forest-700">AIDE À LA DÉCISION</p>
        <h3 id="battery-park-title" className="font-display text-xl font-semibold text-forest-950">Analyse du parc batteries</h3>
        <p className="mt-1 text-sm text-ink/65">Les configurations comparées utilisent des batteries homogènes par référence. Un déficit reste un choix à valider, jamais une conformité automatique.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Mode de dimensionnement batterie">
        {([
          ['strict', 'Strict', 'Dimensionne la batterie choisie pour couvrir le besoin, sans déficit accepté.'],
          ['optimise', 'Optimisé', 'Applique la meilleure option comparable couvrant le besoin et ses limites documentées.'],
          ['manuel', 'Manuel', 'Choix des branches et validation explicite.'],
        ] as const).map(([mode, label, description]) => (
          <button key={mode} type="button" onClick={() => {
            if (mode === 'optimise' && recommendation) onApplyConfiguration(recommendation, false, 'optimise');
            else onSettingsChange({ mode, branchesParallelesManuel: mode === 'manuel' ? settings.branchesParallelesManuel : null, deficitAccepte: false });
          }}
            aria-pressed={settings.mode === mode}
            className={`rounded-md border p-3 text-left transition-colors ${settings.mode === mode ? 'border-forest-700 bg-forest-50 ring-1 ring-forest-600' : 'border-forest-200 hover:border-forest-400'}`}>
            <span className="block text-sm font-semibold text-forest-950">{label}</span>
            <span className="mt-1 block text-xs leading-relaxed text-ink/65">{description}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tolérance maximale au déficit candidat (%)" hint="Valeur initiale : 6 %. Cela ne valide jamais le déficit." >
          <NumberInput value={settings.toleranceDeficitPourcent} min={0} max={100} step={0.5} onChange={(value) => Number.isFinite(value) && onSettingsChange({ toleranceDeficitPourcent: value, deficitAccepte: false })} />
        </Field>
        {settings.mode === 'manuel' && (
          <Field label="Branches en parallèle pour la batterie choisie" hint="Le nombre en série reste déterminé par la compatibilité de tension." >
            <NumberInput value={config.enParallele > 0 ? config.enParallele : 1} min={1} max={100} step={1}
              onChange={(value) => Number.isInteger(value) && value >= 1 && value <= 100 && onSettingsChange({ branchesParallelesManuel: value, deficitAccepte: false })} />
          </Field>
        )}
      </div>

      <details className="rounded-md border border-forest-100 bg-forest-50/40 p-3">
        <summary className="cursor-pointer text-sm font-medium text-forest-900">Seuils d’aide à la décision — modifiables</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Déficit faible, max (%)"><NumberInput value={settings.seuils.deficitFaibleMaxPourcent} min={0} max={100} onChange={(value) => Number.isFinite(value) && onThresholdChange({ deficitFaibleMaxPourcent: value })} /></Field>
          <Field label="Validation nécessaire, max (%)"><NumberInput value={settings.seuils.deficitValidationMaxPourcent} min={0} max={100} onChange={(value) => Number.isFinite(value) && onThresholdChange({ deficitValidationMaxPourcent: value })} /></Field>
          <Field label="Surplus modéré, max (%)"><NumberInput value={settings.seuils.surplusModereMaxPourcent} min={0} max={500} onChange={(value) => Number.isFinite(value) && onThresholdChange({ surplusModereMaxPourcent: value })} /></Field>
          <Field label="Surdimensionnement, max (%)"><NumberInput value={settings.seuils.surdimensionnementMaxPourcent} min={0} max={1000} onChange={(value) => Number.isFinite(value) && onThresholdChange({ surdimensionnementMaxPourcent: value })} /></Field>
        </div>
        <p className="mt-2 text-xs text-ink/60">Ces seuils sont des repères paramétrables d’aide à la décision, pas des normes techniques.</p>
      </details>

      {active ? (
        <div className="space-y-4 rounded-lg border border-forest-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink/55">Parc actuellement calculé · {batteryTechnology}</p>
              <p className="mt-1 text-lg font-semibold text-forest-950">{active.configuration.totalBatteries} batteries — {active.configuration.enSerie}S × {active.configuration.enParallele}P</p>
              <p className="text-sm text-ink/70">{active.configuration.tensionTotale} V · {active.configuration.capaciteTotaleAh.toFixed(1)} Ah installés · besoin {active.capaciteRequiseAh.toFixed(1)} Ah</p>
            </div>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${diagnosisStyle[active.diagnostic] ?? 'border-gray-300 bg-gray-50 text-gray-800'}`}>{active.diagnostic}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Écart signé" value={`${active.ecartAh > 0 ? '+' : ''}${active.ecartAh.toFixed(1)} Ah (${active.ecartPourcent > 0 ? '+' : ''}${active.ecartPourcent.toFixed(2)} %)`} />
            <Metric label="Déficit / surplus" value={active.deficitAh > 0 ? `Déficit ${active.deficitAh.toFixed(1)} Ah` : active.surplusAh > 0 ? `Surplus ${active.surplusAh.toFixed(1)} Ah` : 'Aucun écart'} />
            <Metric label="Série × parallèle" value={`${active.configuration.enSerie}S × ${active.configuration.enParallele}P`} />
          </div>

          <div>
            <div className="mb-1 flex justify-between gap-2 text-sm"><span>Couverture de capacité</span><strong>{coverage.toFixed(2)} %</strong></div>
            <div className="h-3 overflow-hidden rounded-full bg-forest-100" role="meter" aria-valuenow={Math.round(coverage)} aria-valuemin={0} aria-valuemax={Math.max(100, Math.ceil(coverage))} aria-label="Couverture du besoin batterie">
              <div className={`h-full rounded-full ${active.deficitAh > 0 ? 'bg-orange-500' : active.diagnostic === 'Dimensionnement équilibré' ? 'bg-forest-600' : 'bg-forest-400'}`} style={{ width: `${Math.min(100, Math.max(0, coverage))}%` }} />
            </div>
            {coverage > 100 && <p className="mt-1 text-xs text-forest-800">Le besoin est couvert; le surplus représente {(coverage - 100).toFixed(2)} % du besoin au-delà de la barre de référence.</p>}
            {coverage <= 100 && <p className="mt-1 text-xs text-ink/60">Capacité requise {active.capaciteRequiseAh.toFixed(1)} Ah · installée {active.configuration.capaciteTotaleAh.toFixed(1)} Ah.</p>}
          </div>

          <div className="rounded-md bg-forest-50/70 p-3">
            <h4 className="text-sm font-semibold text-forest-950">Comparaison des autonomies (estimation indicative)</h4>
            <div className="mt-3 space-y-3 text-xs">
              <AutonomyBar label="Demandée" hours={requestedHours} scale={barScale} color="bg-forest-700" />
              {estimatedHours === null ? <p className="text-ink/60">Autonomie estimée non disponible : données énergétiques insuffisantes.</p> : <AutonomyBar label="Estimée" hours={estimatedHours} scale={barScale} color={estimatedHours < requestedHours ? 'bg-orange-500' : 'bg-sun-dark'} />}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink/70">
              <span>Demandée : <strong>{hoursAndMinutes(active.autonomieDemandeeJours)}</strong></span>
              <span>Estimée : <strong>{hoursAndMinutes(estimated)}</strong></span>
              <span>{active.ecartAutonomieJours === null ? 'Écart : non disponible' : `${active.ecartAutonomieJours < 0 ? 'Perte' : 'Gain'} : ${hoursAndMinutes(Math.abs(active.ecartAutonomieJours))}`}</span>
            </div>
            <p className="mt-2 text-xs text-ink/60">{active.autonomieEstimation === 'fiche-fabricant' ? 'Basée sur l’énergie utilisable publiée au catalogue.' : 'Estimation proportionnelle à l’énergie calculée et aux hypothèses DoD/rendement actuelles; ce n’est pas une garantie réelle.'}</p>
          </div>

          <div className={`rounded-md border p-3 text-sm ${active.deficitAh > 0 ? 'border-orange-300 bg-orange-50 text-orange-950' : 'border-forest-200 bg-forest-50 text-forest-950'}`}>
            <p className="font-semibold">Décision recommandée</p>
            <p className="mt-1">{active.recommandation}</p>
            {active.deficitAh > 0 && <p className="mt-1 font-medium">{settings.deficitAccepte ? 'Déficit explicitement accepté par l’utilisateur; l’avertissement reste actif.' : 'Déficit non accepté : la configuration n’est pas présentée comme conforme.'}</p>}
            {recommendation && <p className="mt-2 text-xs">Meilleure configuration couvrant le besoin parmi les candidats comparés : <strong>{recommendation.reference}, {recommendation.configuration.totalBatteries} unités, {recommendation.configuration.capaciteTotaleAh.toFixed(1)} Ah</strong>. La sélection réelle reste à votre décision.</p>}
          </div>
          {active.contraintes.length > 0 && <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-950"><strong>Limite technique documentée :</strong><ul className="mt-1 list-disc pl-5">{active.contraintes.map((reason) => <li key={reason}>{reason}</li>)}</ul><p className="mt-1">Cette option ne peut pas être appliquée comme configuration recommandée.</p></div>}

          {active.deficitAh > 0 && active.contraintes.length === 0 && !settings.deficitAccepte && (
            <button type="button" onClick={() => onSettingsChange({ deficitAccepte: true })} className="rounded-md border border-orange-500 px-4 py-2 text-sm font-semibold text-orange-950 hover:bg-orange-100">
              Confirmer explicitement l’acceptation de ce déficit
            </button>
          )}
          {active.deficitAh > 0 && settings.deficitAccepte && <p role="status" className="text-sm font-medium text-orange-900">Décision enregistrée : déficit accepté par l’utilisateur, sous sa responsabilité et sans validation technique automatique.</p>}
        </div>
      ) : (
        <p className="rounded-md border border-orange-300 bg-orange-50 p-3 text-sm text-orange-950">Aucune configuration actuellement sélectionnée n’est calculable. Vérifiez les capacités et la tension nominale de la batterie.</p>
      )}

      {analysis.contraintesBloquantes.map((reason) => <p key={reason} role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{reason}</p>)}

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div><h4 className="font-display text-lg font-semibold text-forest-950">Comparaison des configurations</h4><p className="text-xs text-ink/60">{analysis.configurations.length} option(s) calculable(s) à partir du catalogue et de la batterie personnalisée.</p></div>
          {!analysis.prixDisponible && <span className="text-xs text-ink/60">Prix non comparé : aucun prix unitaire documenté.</span>}
        </div>
        {analysis.configurations.length === 0 ? <p className="rounded-md border border-orange-300 bg-orange-50 p-3 text-sm text-orange-950">Aucune configuration ne satisfait la compatibilité de tension avec des données de capacité suffisantes.</p> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {analysis.configurations.map((option) => {
              const isActive = option.id === activeId;
              return <article key={option.id} className={`rounded-lg border p-4 ${isActive ? 'border-forest-500 bg-forest-50/40 ring-1 ring-forest-300' : 'border-forest-200 bg-white'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-semibold text-forest-950">{option.reference}</p><p className="text-xs text-ink/65">{option.batterie.technologie} · {option.batterie.tensionNominale} V / {option.batterie.capaciteAh} Ah</p></div>
                  <span className={`rounded-full border px-2 py-1 text-xs font-medium ${diagnosisStyle[option.diagnostic] ?? ''}`}>{option.diagnostic}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-ink/75">
                  <span>Parc : <strong>{option.configuration.totalBatteries} unités ({option.configuration.enSerie}S × {option.configuration.enParallele}P)</strong></span>
                  <span>Tension : <strong>{option.configuration.tensionTotale} V</strong></span>
                  <span>Capacité : <strong>{option.configuration.capaciteTotaleAh.toFixed(1)} Ah</strong></span>
                  <span>Couverture : <strong>{option.couverturePourcent.toFixed(2)} %</strong></span>
                  <span>{option.deficitAh ? `Déficit : ${option.deficitAh.toFixed(1)} Ah` : `Surplus : ${option.surplusAh.toFixed(1)} Ah`}</span>
                  <span>Autonomie : <strong>{hoursAndMinutes(option.autonomieEstimeeJours)}</strong></span>
                  <span>Coût total : <strong>{option.coutTotal === null ? 'Non disponible' : option.coutTotal.toLocaleString()}</strong></span>
                  <span>Écart : <strong>{option.ecartPourcent > 0 ? '+' : ''}{option.ecartPourcent.toFixed(2)} %</strong></span>
                </div>
                {option.deficitAh > 0 && option.dansToleranceDeficit && <p className="mt-2 text-xs font-medium text-orange-900">Dans la tolérance candidat configurée ({settings.toleranceDeficitPourcent} %), mais exige toujours une validation explicite.</p>}
                <p className="mt-2 text-xs leading-relaxed text-ink/70">{option.recommandation}</p>
                {option.contraintes.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-red-900">{option.contraintes.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
                <button type="button" disabled={isActive || option.contraintes.length > 0} onClick={() => selectConfiguration(option)} className="mt-3 rounded-md border border-forest-400 px-3 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-100 disabled:cursor-default disabled:border-forest-200 disabled:text-forest-600">
                  {isActive ? 'Configuration active' : option.contraintes.length > 0 ? 'Option bloquée par une limite technique' : 'Retenir cette configuration'}
                </button>
              </article>;
            })}
          </div>
        )}
      </div>

      {pendingDeficit && (
        <div role="alertdialog" aria-label="Confirmer le choix déficitaire" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-lg rounded-xl border border-orange-400 bg-white p-5 shadow-xl">
            <p className="text-lg font-semibold text-orange-950">Confirmer une configuration déficitaire</p>
            <p className="mt-2 text-sm text-ink/80">La configuration « {pendingDeficit.reference} » présente un déficit de {pendingDeficit.deficitAh.toFixed(1)} Ah ({Math.abs(pendingDeficit.ecartPourcent).toFixed(2)} %). Son autonomie est indicative et inférieure ou non garantie par rapport à la demande.</p>
            <p className="mt-2 text-sm font-medium text-orange-950">Ce choix ne sera pas considéré conforme automatiquement. Confirmez-vous votre choix manuel ?</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPendingDeficit(null)} className="rounded-md border border-gray-300 px-4 py-2 text-sm">Annuler</button>
              <button type="button" onClick={() => { onApplyConfiguration(pendingDeficit, true); setPendingDeficit(null); }} className="rounded-md bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800">Confirmer le choix déficitaire</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md bg-forest-50/60 p-3"><p className="text-xs text-ink/60">{label}</p><p className="mt-1 font-mono-num text-sm font-semibold text-forest-950">{value}</p></div>;
}

function AutonomyBar({ label, hours, scale, color }: { label: string; hours: number; scale: number; color: string }) {
  return <div className="grid grid-cols-[5rem_1fr_7rem] items-center gap-2"><span>{label}</span><div className="h-2 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, (hours / scale) * 100))}%` }} /></div><strong className="text-right">{hoursAndMinutes(hours / 24)}</strong></div>;
}
