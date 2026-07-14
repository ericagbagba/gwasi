// Alerte de régularisation : affiche les codes "trous" dans la séquence numérique.
// Visible tant qu'aucune régularisation n'est faite.
export default function RegularizationAlert({ gaps, onClick }) {
  if (!gaps || gaps.length === 0) return null;
  return (
    <button
      onClick={onClick}
      className="w-full card border-l-4 border-amber-500 bg-amber-50 text-left hover:bg-amber-100 transition"
    >
      <div className="flex items-start gap-3">
        <div className="text-2xl">⚠️</div>
        <div className="flex-1">
          <div className="font-bold text-amber-900">
            {gaps.length} case{gaps.length > 1 ? 's' : ''} non régularisée{gaps.length > 1 ? 's' : ''}
          </div>
          <div className="text-xs text-amber-800 mt-1">
            Intervention requise — routeur probablement installé mais fiche non complétée.
          </div>
          <div className="text-xs text-amber-700 mt-1 font-mono">
            Case(s) concernée(s) : {gaps.slice(0, 12).join(', ')}{gaps.length > 12 ? '…' : ''}
          </div>
        </div>
      </div>
    </button>
  );
}
