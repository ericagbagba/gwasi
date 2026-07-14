import { useSync } from '../../hooks/useSync';
import { useState } from 'react';
import { formatDate } from '../../utils/helpers';

export default function OfflineIndicator() {
  const { online, pending, syncing, lastSync, runSync, lastError } = useSync();
  const [open, setOpen] = useState(false);

  const color = !online ? 'bg-red-600' : pending > 0 ? 'bg-amber-500' : 'bg-emerald-500';
  const label = !online
    ? 'Hors ligne'
    : syncing
      ? 'Synchronisation…'
      : pending > 0
        ? `${pending} en attente`
        : 'Synchronisé';

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-white text-xs font-semibold ${color}`}
      >
        <span className={`w-2 h-2 rounded-full bg-white ${syncing ? 'animate-pulse' : ''}`} />
        {label}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-72 card shadow-elev z-50 text-sm">
          <div className="font-semibold mb-1">État de synchronisation</div>
          <div className="text-ink-600 text-xs mb-2">
            {online ? 'En ligne' : 'Hors ligne'} · {pending} élément{pending > 1 ? 's' : ''} en attente
          </div>
          <div className="text-xs text-ink-500">
            Dernière sync : {lastSync ? formatDate(lastSync) : 'jamais'}
          </div>
          {lastError && <div className="text-xs text-red-600 mt-1">Erreur : {lastError}</div>}
          <div className="flex gap-2 mt-3">
            <button onClick={runSync} disabled={syncing || !online}
              className="btn-primary text-xs flex-1 py-1.5">
              Forcer la sync
            </button>
            <button onClick={() => setOpen(false)} className="btn-ghost text-xs flex-1 py-1.5">
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
