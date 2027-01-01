import { useNavigate } from 'react-router-dom';

interface StepNavProps {
  prevTo?: string;
  prevLabel?: string;
  nextTo?: string;
  nextLabel: string;
  nextDisabled?: boolean;
}

export default function StepNav({
  prevTo,
  prevLabel = 'Précédent',
  nextTo,
  nextLabel,
  nextDisabled = false,
}: StepNavProps) {
  const navigate = useNavigate();

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-forest-100">
      {prevTo ? (
        <button
          type="button"
          onClick={() => navigate(prevTo)}
          className="border border-forest-200 hover:border-forest-500 text-forest-900 font-medium px-4 py-2.5 rounded-md transition-colors text-sm"
        >
          ← {prevLabel}
        </button>
      ) : (
        <span />
      )}
      {nextTo && (
        <button
          type="button"
          disabled={nextDisabled}
          onClick={() => navigate(nextTo)}
          className="bg-forest-900 disabled:bg-forest-200 disabled:text-ink/40 hover:bg-forest-700 hover:shadow-md text-white font-medium px-5 py-2.5 rounded-md transition-all text-sm"
        >
          {nextLabel}
        </button>
      )}
    </div>
  );
}
