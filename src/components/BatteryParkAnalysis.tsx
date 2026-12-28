import { useState } from 'react';
import type { BatteryProposal, CloseBatteryProposals } from '../engine/batteryOptimization';
import type { ConfigurationBatterie } from '../types';

interface Props {
  proposals: CloseBatteryProposals;
  config: ConfigurationBatterie;
  requiredAh: number;
  systemVoltage: number;
  chosenBatteryId: string | null;
  chosenVoltage: number;
  chosenCapacityAh: number;
  chosenTechnology: string;
  deficitAccepted: boolean;
  onSelectProposal: (proposal: BatteryProposal, acceptDeficit: boolean) => void;
}

function formatAh(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1).replace('.', ',');
}

function formatPct(value: number): string {
  const abs = Math.abs(value);
  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${abs.toFixed(1).replace('.', ',')} %`;
}

function gapBadge(deficitAh: number, surplusAh: number, ecartPourcent: number): { label: string; className: string } {
  if (deficitAh > 0.05) {
    return {
      label: `Déficit : ${formatAh(deficitAh)} Ah (${formatPct(ecartPourcent)})`,
      className: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }
  if (surplusAh > 0.05) {
    return {
      label: `Surplus : ${formatAh(surplusAh)} Ah (${formatPct(ecartPourcent)})`,
      className: 'border-forest-300 bg-forest-50 text-forest-900',
    };
  }
  return {
    label: 'Besoin exact',
    className: 'border-forest-400 bg-forest-100 text-forest-950',
  };
}

export default function BatteryParkAnalysis({
  proposals,
  config,
  requiredAh,
  systemVoltage,
  chosenBatteryId,
  chosenVoltage,
  chosenCapacityAh,
  chosenTechnology,
  deficitAccepted,
  onSelectProposal,
}: Props) {
  const [pendingDeficit, setPendingDeficit] = useState<BatteryProposal | null>(null);

  const isProposalActive = (proposal: BatteryProposal): boolean => {
    const sameId = proposal.isCatalog
      ? proposal.articleCatalogue?.id === chosenBatteryId
      : chosenBatteryId === null;
    return (
      sameId &&
      Math.abs(proposal.batterie.tensionNominale - chosenVoltage) < 0.01 &&
      Math.abs(proposal.batterie.capaciteAh - chosenCapacityAh) < 0.01 &&
      proposal.configuration.enParallele === config.enParallele
    );
  };

  const handleChoose = (proposal: BatteryProposal) => {
    if (proposal.deficitAh > 0.05) {
      setPendingDeficit(proposal);
    } else {
      onSelectProposal(proposal, false);
    }
  };

  const activeDelta = config.capaciteTotaleAh - requiredAh;
  const activeDeficit = Math.max(0, -activeDelta);
  const activeSurplus = Math.max(0, activeDelta);
  const activePct = requiredAh > 0 ? (activeDelta / requiredAh) * 100 : 0;
  const activeBadge = gapBadge(activeDeficit, activeSurplus, activePct);

  return (
    <section className="mt-8 space-y-6" aria-labelledby="battery-proposals-title">
      {config.compatible && config.totalBatteries > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-forest-200 bg-forest-100/50 px-4 py-3">
          <div>
            <p className="text-xs text-ink/60">Parc retenu · {chosenTechnology}</p>
            <p className="font-mono-num text-sm font-semibold text-forest-950">
              {config.totalBatteries} batterie{config.totalBatteries > 1 ? 's' : ''} ({config.enSerie}S × {config.enParallele}P) · {config.tensionTotale} V · {formatAh(config.capaciteTotaleAh)} Ah
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md border px-2.5 py-1 font-mono-num text-xs font-medium ${activeBadge.className}`}>
              {activeBadge.label}
            </span>
            {activeDeficit > 0.05 && deficitAccepted && (
              <span className="text-xs font-medium text-amber-900">Déficit confirmé</span>
            )}
          </div>
        </div>
      )}

      <div>
        <h3 id="battery-proposals-title" className="font-display font-medium text-forest-950">
          Configurations pour votre batterie ({chosenVoltage} V / {chosenCapacityAh} Ah)
        </h3>
        {!proposals.tensionCompatible ? (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            La tension {chosenVoltage} V ne permet pas d’atteindre {systemVoltage} V avec un nombre entier de batteries en série. Choisissez une tension compatible ci-dessous.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {proposals.configurationsChoisies.map((option) => (
              <ProposalCard
                key={option.id}
                proposal={option}
                active={isProposalActive(option)}
                onChoose={() => handleChoose(option)}
              />
            ))}
          </div>
        )}
      </div>

      {proposals.alternativesProches.length > 0 && (
        <div>
          <h3 className="font-display font-medium text-forest-950">
            Autres batteries proches du besoin ({formatAh(requiredAh)} Ah)
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {proposals.alternativesProches.map((option) => (
              <ProposalCard
                key={option.id}
                proposal={option}
                active={isProposalActive(option)}
                showBatteryLabel
                onChoose={() => handleChoose(option)}
              />
            ))}
          </div>
        </div>
      )}

      {pendingDeficit && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirmer le choix avec déficit"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-w-md rounded-xl border border-amber-300 bg-white p-5 shadow-xl">
            <p className="font-display text-lg font-semibold text-forest-950">Confirmer ce choix</p>
            <p className="mt-2 text-sm text-ink/80">
              <strong>{pendingDeficit.label}</strong> ({pendingDeficit.configuration.enSerie}S × {pendingDeficit.configuration.enParallele}P · {formatAh(pendingDeficit.configuration.capaciteTotaleAh)} Ah) présente un déficit de <strong>{formatAh(pendingDeficit.deficitAh)} Ah</strong> ({formatPct(pendingDeficit.ecartPourcent)}).
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeficit(null)}
                className="rounded-md border border-forest-200 px-4 py-2 text-sm font-medium text-ink/80 hover:border-forest-400"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectProposal(pendingDeficit, true);
                  setPendingDeficit(null);
                }}
                className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ProposalCard({
  proposal,
  active,
  showBatteryLabel = false,
  onChoose,
}: {
  proposal: BatteryProposal;
  active: boolean;
  showBatteryLabel?: boolean;
  onChoose: () => void;
}) {
  const { configuration } = proposal;
  const badge = gapBadge(proposal.deficitAh, proposal.surplusAh, proposal.ecartPourcent);

  return (
    <article
      className={`flex flex-col justify-between gap-3 rounded-lg border p-4 transition-colors ${
        active ? 'border-forest-700 bg-forest-50/70 ring-1 ring-forest-600' : 'border-forest-200 bg-white hover:border-forest-400'
      }`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {showBatteryLabel ? (
              <>
                <p className="font-semibold text-forest-950">{proposal.label}</p>
                <p className="font-mono-num text-xs text-ink/60">
                  {configuration.totalBatteries} batterie{configuration.totalBatteries > 1 ? 's' : ''} · {configuration.enSerie}S × {configuration.enParallele}P
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-forest-950">
                  {configuration.totalBatteries} batterie{configuration.totalBatteries > 1 ? 's' : ''} ({configuration.enSerie}S × {configuration.enParallele}P)
                </p>
                <p className="font-mono-num text-xs text-ink/60">
                  {configuration.tensionTotale} V
                </p>
              </>
            )}
          </div>
          <span className={`rounded-md border px-2 py-0.5 font-mono-num text-xs font-medium whitespace-nowrap ${badge.className}`}>
            {badge.label}
          </span>
        </div>

        <p className="font-mono-num text-sm text-ink/80">
          Capacité : <strong>{formatAh(configuration.capaciteTotaleAh)} Ah</strong>
          {showBatteryLabel ? ` · ${configuration.tensionTotale} V` : ''}
        </p>
      </div>

      <button
        type="button"
        disabled={active}
        onClick={onChoose}
        className={`w-full rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
          active
            ? 'cursor-default border-forest-300 bg-forest-100 text-forest-900'
            : proposal.deficitAh > 0.05
              ? 'border-amber-400 bg-white text-amber-900 hover:bg-amber-50'
              : 'border-forest-700 bg-forest-900 text-white hover:bg-forest-700'
        }`}
      >
        {active ? 'Choisie' : 'Choisir'}
      </button>
    </article>
  );
}
