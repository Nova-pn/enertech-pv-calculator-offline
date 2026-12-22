import type { ReactNode } from 'react';
export default function AutomaticRecommendation({ title, children, candidates, reason, onApply, disabled = false, applied = false }: { title: string; children: ReactNode; candidates: number; reason?: string; onApply: () => void; disabled?: boolean; applied?: boolean }) {
  return <section aria-label={title} className={`mb-6 rounded-lg border-2 p-4 ${applied ? 'border-forest-400 bg-forest-100/70' : 'border-sun-dark/40 bg-sun/10'}`}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-sun-dark">{applied ? 'SÉLECTION APPLIQUÉE' : 'RECOMMANDATION AUTOMATIQUE'}</p><h3 className="font-display font-medium text-forest-950">{title}</h3></div><span className="rounded-full bg-white px-2.5 py-1 text-xs text-ink/65">{candidates} candidat{candidates > 1 ? 's' : ''} compatible{candidates > 1 ? 's' : ''}</span></div><div className="mt-3 text-sm">{children}</div>{reason && <p className="mt-2 text-xs leading-relaxed text-ink/65">{reason}</p>}{applied ? <p className="mt-4 text-sm font-medium text-forest-900">✓ Recommandation appliquée. Vous pouvez encore modifier le choix ci-dessous.</p> : <button type="button" disabled={disabled} onClick={onApply} className="mt-4 rounded-md bg-forest-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-700 disabled:cursor-not-allowed disabled:bg-forest-300">Appliquer cette recommandation</button>}</section>;
}

export function RecommendationOptions({ options, value, onChange }: { options: Array<{ id: string; label: string }>; value: string; onChange: (id: string) => void }) {
  if (options.length === 0) return null;
  return <label className="mt-3 block text-xs font-medium text-forest-900">Choisir parmi les {Math.min(10, options.length)} modèles compatibles
    <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-md border border-forest-300 bg-white px-3 py-2 text-sm font-normal text-ink">
      {options.slice(0, 10).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </label>;
}
