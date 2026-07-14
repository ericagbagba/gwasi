// Grille interactive des codes d'une base (disponibles / utilisés)
import { cls } from '../../utils/helpers';
import { CODE_STATUS } from '../../utils/constants';

export default function CodeGrid({ codes, selectedId, onSelect, disabled = false }) {
  if (!codes?.length) {
    return <div className="text-sm text-ink-500 italic">Aucun code dans le pool de cette base.</div>;
  }
  // Tri alphabétique
  const sorted = [...codes].sort((a, b) => a.code.localeCompare(b.code));
  return (
    <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
      {sorted.map(c => {
        const used = c.status === CODE_STATUS.USED;
        const selected = c.id === selectedId;
        return (
          <button
            key={c.id}
            disabled={disabled || used}
            onClick={() => onSelect(c)}
            className={cls(
              'aspect-square flex items-center justify-center rounded-md text-xs font-mono font-semibold border transition',
              used
                ? 'bg-ink-200 text-ink-500 border-ink-300 cursor-not-allowed line-through'
                : selected
                  ? 'bg-brand-600 text-white border-brand-700 scale-105 shadow-elev'
                  : 'bg-white text-ink-900 border-ink-300 hover:border-brand-500 hover:bg-brand-50',
              disabled && 'opacity-50'
            )}
            title={used ? `Utilisé par client ${c.assignedClientId || '?'}` : `Disponible — ${c.code}`}
          >
            {used ? '✓' : c.code}
          </button>
        );
      })}
    </div>
  );
}
