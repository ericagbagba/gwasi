import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, createAgency, updateAgency, deleteAgency } from '../services/dataService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { canManageUsers } from '../utils/roles';

export default function AgenciesPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try { setAgencies(await fetchAll('agencies')); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Agences</h1>
        {canManageUsers(profile) && (
          <button onClick={() => setEditing({})} className="btn-primary">+ Nouvelle agence</button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {agencies.map(a => (
          <div key={a.id} className="card">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-bold text-lg">{a.name}</div>
                <div className="text-xs text-ink-500">{a.location || '—'}</div>
                {a.phone && <div className="text-xs">📞 {a.phone}</div>}
              </div>
              {canManageUsers(profile) && (
                <div className="flex gap-1">
                  <button onClick={() => setEditing(a)} className="text-xs px-2 py-1 rounded bg-ink-200 hover:bg-ink-300">✏️</button>
                  <button onClick={async () => {
                    if (!confirm(`Supprimer l'agence ${a.name} ?`)) return;
                    try { await deleteAgency(a.id); toast.success('Supprimée'); refresh(); }
                    catch (e) { toast.error(e.message); }
                  }} className="text-xs px-2 py-1 rounded bg-red-100 text-red-700">🗑️</button>
                </div>
              )}
            </div>
          </div>
        ))}
        {agencies.length === 0 && <div className="card text-center text-ink-500 py-8 col-span-2">Aucune agence.</div>}
      </div>
      {editing && (
        <AgencyEditor
          agency={editing}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); refresh(); }}
        />
      )}
    </div>
  );
}

function AgencyEditor({ agency, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: agency.name || '', location: agency.location || '', phone: agency.phone || '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (agency.id) await updateAgency(agency.id, form);
      else await createAgency(form, { uid: 'admin' });
      toast.success('Enregistrée');
      onDone();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-md shadow-elev">
        <div className="p-4 border-b font-bold">{agency.id ? 'Modifier' : 'Nouvelle'} agence</div>
        <div className="p-4 space-y-3">
          <div><label className="text-xs font-semibold">Nom</label><input required className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div><label className="text-xs font-semibold">Localisation</label><input className="input" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></div>
          <div><label className="text-xs font-semibold">Téléphone</label><input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
        </div>
        <div className="p-4 border-t flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? '…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  );
}
