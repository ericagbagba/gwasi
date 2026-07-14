import { useState } from 'react';
import { useToast } from '../components/UI/Toast';
import { useSync } from '../hooks/useSync';
import { formatDate } from '../utils/helpers';
import { db as localDB } from '../db';

export default function SettingsPage() {
  const toast = useToast();
  const sync = useSync();
  const [clearing, setClearing] = useState(false);

  const clearCache = async () => {
    if (!confirm('Vider le cache local (Dexie) ? Les données en attente de synchronisation seront perdues.')) return;
    setClearing(true);
    try {
      await localDB.delete();
      toast.success('Cache vidé — rechargement…');
      setTimeout(() => location.reload(), 1000);
    } catch (e) { toast.error('Erreur : ' + e.message); }
    finally { setClearing(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Paramètres</h1>

      <div className="card">
        <h2 className="font-bold mb-2">Synchronisation</h2>
        <div className="text-sm space-y-1">
          <div>État : <b className={sync.online ? 'text-emerald-600' : 'text-red-600'}>{sync.online ? 'En ligne' : 'Hors ligne'}</b></div>
          <div>En attente : <b>{sync.pending}</b> élément(s)</div>
          <div>Dernière sync : <b>{sync.lastSync ? formatDate(sync.lastSync) : 'jamais'}</b></div>
        </div>
        <button onClick={sync.runSync} disabled={!sync.online || sync.syncing} className="btn-primary mt-3">
          {sync.syncing ? 'Synchronisation…' : 'Forcer la synchronisation'}
        </button>
      </div>

      <div className="card">
        <h2 className="font-bold mb-2">Stockage local</h2>
        <p className="text-sm text-ink-600 mb-3">
          Le cache local (IndexedDB) contient les données miroir de Firestore. En cas de problème persistant de synchronisation, vous pouvez le vider.
        </p>
        <button onClick={clearCache} disabled={clearing} className="btn-danger">
          {clearing ? 'Suppression…' : 'Vider le cache local'}
        </button>
      </div>

      <div className="card">
        <h2 className="font-bold mb-2">À propos</h2>
        <p className="text-sm text-ink-600">
          Bit PWA v1.0 — Application 100% gratuite fonctionnant sur le plan Firebase Spark (sans carte bancaire).
          Toutes les opérations critiques sont protégées par les règles Firestore (cf. <code>firestore.rules</code>).
        </p>
      </div>
    </div>
  );
}
