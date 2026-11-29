import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Field, NumberInput } from './Fields';
import { dimensionnerPompeSolaire, type ParametresPompeSolaire } from '../engine/pumpSizing';

const defaults: ParametresPompeSolaire = {
  debitM3H: 3,
  hauteurManometriqueM: 30,
  heuresFonctionnementJour: 6,
  rendementPompe: 0.6,
  hsp: 5,
  rendementSysteme: 0.75,
  margePourcent: 20,
};

export default function StepPump() {
  const [params, setParams] = useState(defaults);
  const result = useMemo(() => dimensionnerPompeSolaire(params), [params]);
  const update = (patch: Partial<ParametresPompeSolaire>) => setParams((current) => ({ ...current, ...patch }));

  return (
    <div>
      <div className="mb-8 border-b border-forest-200 pb-5">
        <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1.5">SESSION 02</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">Dimensionnement des pompes solaires</h2>
        <p className="text-sm text-ink/65 mt-2 max-w-2xl">Calculez la puissance hydraulique, la puissance moteur, l’énergie quotidienne et la puissance photovoltaïque nécessaire à partir du débit et de la hauteur manométrique.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-5 mb-6">
        <Field label="Débit demandé (m³/h)"><NumberInput value={params.debitM3H} min={0} step={0.1} onChange={(debitM3H) => update({ debitM3H })} /></Field>
        <Field label="Hauteur manométrique totale (m)" hint="Hauteur statique + pertes de charge dans les conduites."><NumberInput value={params.hauteurManometriqueM} min={0} step={0.5} onChange={(hauteurManometriqueM) => update({ hauteurManometriqueM })} /></Field>
        <Field label="Fonctionnement quotidien (h/jour)"><NumberInput value={params.heuresFonctionnementJour} min={0} max={24} step={0.5} onChange={(heuresFonctionnementJour) => update({ heuresFonctionnementJour })} /></Field>
        <Field label="Rendement pompe + moteur" hint="Valeur entre 0 et 1, par exemple 0,60 pour 60 %. "><NumberInput value={params.rendementPompe} min={0} max={1} step={0.01} onChange={(rendementPompe) => update({ rendementPompe })} /></Field>
        <Field label="HSP du site (heures/jour)"><NumberInput value={params.hsp} min={0} step={0.1} onChange={(hsp) => update({ hsp })} /></Field>
        <Field label="Rendement global PV → pompe" hint="Pertes du champ, câbles, contrôleur et conversion. "><NumberInput value={params.rendementSysteme} min={0} max={1} step={0.01} onChange={(rendementSysteme) => update({ rendementSysteme })} /></Field>
        <Field label="Marge de dimensionnement (%)"><NumberInput value={params.margePourcent} min={0} step={1} onChange={(margePourcent) => update({ margePourcent })} /></Field>
      </div>

      {!result.valide && <div className="mb-5 rounded-md border border-alert/40 bg-alert/5 px-4 py-3 text-sm text-alert">{result.messages.join(' ')}</div>}
      {result.valide && (
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          <ResultCard label="Puissance hydraulique" value={`${result.puissanceHydrauliqueW.toFixed(0)} W`} />
          <ResultCard label="Puissance moteur estimée" value={`${result.puissanceMoteurW.toFixed(0)} W`} />
          <ResultCard label="Énergie quotidienne" value={`${(result.energieJourWh / 1000).toFixed(2)} kWh/j`} />
          <ResultCard label="Champ PV recommandé" value={`${(result.puissancePVAvecMargeW / 1000).toFixed(2)} kWp`} />
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link to="/dimensionnement/projet" className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">Session PV autonome</Link>
        <Link to="/" className="bg-forest-900 hover:bg-forest-700 text-white text-sm font-medium px-4 py-2.5 rounded-md">Accueil</Link>
      </div>
    </div>
  );
}

function ResultCard({ label, value }: { label: string; value: string }) {
  return <div className="border border-forest-200 rounded-lg p-5 bg-white"><p className="text-xs text-ink/55 mb-2">{label}</p><p className="font-mono-num text-2xl font-semibold text-forest-950">{value}</p></div>;
}
