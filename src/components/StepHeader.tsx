import { useI18n } from '../i18n';
import { useProject } from '../context/ProjectContext';

export default function StepHeader({ num, titre, description }: { num: string; titre: string; description?: string }) {
  const { t } = useI18n();
  const { state } = useProject();
  const isHybrid = state.info.architectureSysteme === 'Hybride';
  const totalSteps = isHybrid ? 7 : 8;
  const rawStep = parseInt(num, 10);
  // In hybrid mode, step 6 (regulator) is skipped so cabling becomes step 6 of 7
  const displayStep = Number.isFinite(rawStep)
    ? (isHybrid && rawStep >= 7 ? rawStep - 1 : rawStep)
    : 1;
  const pct = Math.min(100, Math.max(0, Math.round((displayStep / totalSteps) * 100)));

  return (
    <div className="mb-7 pb-5 border-b border-forest-200">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="font-mono-num text-xs tracking-widest text-forest-700">
          {t('step', { n: String(displayStep) })} / {totalSteps}
        </p>
        <span className="font-mono-num text-[11px] text-ink/50">{pct} %</span>
      </div>
      <div className="h-1 w-full rounded-full bg-forest-100 overflow-hidden mb-4" aria-hidden="true">
        <div className="h-full bg-forest-600 transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">{titre}</h2>
      {description && <p className="text-sm text-ink/65 mt-2 max-w-lg leading-relaxed">{description}</p>}
    </div>
  );
}
