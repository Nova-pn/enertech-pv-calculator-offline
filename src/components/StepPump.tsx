import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { Field, NumberInput, TextInput } from './Fields';
import { dimensionnerPompeSolaire, type ParametresPompeSolaire } from '../engine/pumpSizing';
import { saveProject } from '../lib/projectStorage';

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
  const { state, updatePompe, resetPompe, markSaved, activeProjectId } = useProject();
  const params = state.pompe ?? defaults;
  const [projectName, setProjectName] = useState(state.info.nomProjet || 'Dimensionnement pompe');
  const [message, setMessage] = useState('');
  const result = useMemo(() => dimensionnerPompeSolaire(params), [params]);
  const update = (patch: Partial<ParametresPompeSolaire>) => updatePompe(patch);

  const save = async () => {
    const saved = await saveProject(projectName || 'Dimensionnement pompe', { ...state, pompe: params }, undefined, activeProjectId);
    markSaved(saved.id);
    setProjectName(saved.name);
    setMessage(`Projet « ${saved.name} » sauvegardé dans Mes projets.`);
  };

  const handleNewPumpSizing = () => {
    resetPompe();
    setProjectName('Dimensionnement pompe');
    setMessage('Nouveau dimensionnement de pompe prêt.');
  };

  return (
    <div>
      <div className="mb-8 border-b border-forest-200 pb-5">
        <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-1.5">SESSION 02</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">Dimensionnement des pompes solaires</h2>
        <p className="text-sm text-ink/65 mt-2 max-w-2xl">Renseignez les données connues. Les unités sont affichées dans chaque champ et les résultats se mettent à jour immédiatement.</p>
      </div>

      <div className="mb-6 rounded-lg border border-forest-200 bg-white p-5">
        <h3 className="font-display text-lg font-semibold text-forest-950 mb-1">1. Identifier la sauvegarde</h3>
        <p className="text-sm text-ink/60 mb-3">La sauvegarde ira dans le même espace « Mes projets » que les dimensionnements PV.</p>
        <Field label="Nom du projet"><TextInput value={projectName} onChange={setProjectName} placeholder="Ex. Forage école de Koudougou" /></Field>
      </div>

      <div className="mb-6 rounded-lg border border-forest-200 bg-white p-5">
        <h3 className="font-display text-lg font-semibold text-forest-950 mb-1">2. Données hydrauliques et solaires</h3>
        <p className="text-sm text-ink/60 mb-4">Si une donnée n’est pas connue, demandez la fiche technique de la pompe ou faites valider l’hypothèse par le formateur.</p>
        <div className="grid md:grid-cols-2 gap-5">
          <Field label="Débit demandé (m³/h)" hint="Volume d’eau souhaité par heure."><NumberInput value={params.debitM3H} min={0} step={0.1} onChange={(debitM3H) => update({ debitM3H })} /></Field>
          <Field label="Hauteur manométrique totale (m)" hint="Hauteur statique + pertes de charge dans les conduites."><NumberInput value={params.hauteurManometriqueM} min={0} step={0.5} onChange={(hauteurManometriqueM) => update({ hauteurManometriqueM })} /></Field>
          <Field label="Fonctionnement quotidien (h/jour)" hint="Durée pendant laquelle la pompe fonctionne chaque jour."><NumberInput value={params.heuresFonctionnementJour} min={0} max={24} step={0.5} onChange={(heuresFonctionnementJour) => update({ heuresFonctionnementJour })} /></Field>
          <Field label="Rendement pompe + moteur" hint="Exemple : 0,60 signifie 60 %. Valeur entre 0 et 1."><NumberInput value={params.rendementPompe} min={0} max={1} step={0.01} onChange={(rendementPompe) => update({ rendementPompe })} /></Field>
          <Field label="HSP du site (heures/jour)" hint="Heures solaires de pointe du lieu d’installation."><NumberInput value={params.hsp} min={0} step={0.1} onChange={(hsp) => update({ hsp })} /></Field>
          <Field label="Rendement global PV → pompe" hint="Pertes du champ, câbles, contrôleur et conversion. Exemple : 0,75."><NumberInput value={params.rendementSysteme} min={0} max={1} step={0.01} onChange={(rendementSysteme) => update({ rendementSysteme })} /></Field>
          <Field label="Marge de dimensionnement (%)" hint="Réserve ajoutée au champ PV recommandé."><NumberInput value={params.margePourcent} min={0} step={1} onChange={(margePourcent) => update({ margePourcent })} /></Field>
        </div>
      </div>

      {!result.valide && <div className="mb-5 rounded-md border border-alert/40 bg-alert/5 px-4 py-3 text-sm text-alert" role="alert">{result.messages.join(' ')}</div>}
      {result.valide && (
        <section aria-labelledby="pump-results-title" className="mb-8">
          <h3 id="pump-results-title" className="font-display text-lg font-semibold text-forest-950 mb-3">3. Résultats estimés</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <ResultCard label="Puissance hydraulique" value={`${result.puissanceHydrauliqueW.toFixed(0)} W`} />
            <ResultCard label="Puissance moteur estimée" value={`${result.puissanceMoteurW.toFixed(0)} W`} />
            <ResultCard label="Énergie quotidienne" value={`${(result.energieJourWh / 1000).toFixed(2)} kWh/j`} />
            <ResultCard label="Champ PV recommandé" value={`${(result.puissancePVAvecMargeW / 1000).toFixed(2)} kWp`} />
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <button type="button" onClick={() => void save()} className="bg-sun hover:bg-sun-dark text-forest-950 font-semibold text-sm px-5 py-3 rounded-md">Sauvegarder ce projet</button>
        <button type="button" onClick={handleNewPumpSizing} className="border border-forest-300 hover:border-forest-600 text-forest-950 text-sm font-medium px-4 py-2.5 rounded-md">Nouveau dimensionnement</button>
        <Link to="/projets" className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">Mes projets</Link>
        <Link to="/dimensionnement/projet" className="border border-forest-200 hover:border-forest-500 text-sm font-medium px-4 py-2.5 rounded-md">Revenir à la Session 01 (PV)</Link>
      </div>
      {message && <p className="mt-3 text-sm text-forest-800" role="status">{message}</p>}
    </div>
  );
}

function ResultCard({ label, value }: { label: string; value: string }) {
  return <div className="border border-forest-200 rounded-lg p-5 bg-white"><p className="text-xs text-ink/55 mb-2">{label}</p><p className="font-mono-num text-2xl font-semibold text-forest-950">{value}</p></div>;
}
