import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, createTopology, updateTopology, deleteTopology } from '../services/dataService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { canEditClient, isDirector } from '../utils/roles';
import { formatDate } from '../utils/helpers';

export default function TopologiesPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [topologies, setTopologies] = useState([]);
  const [bases, setBases] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const [t, b, a] = await Promise.all([fetchAll('topologies'), fetchAll('bases'), fetchAll('agencies')]);
      setTopologies(t); setBases(b); setAgencies(a);
    } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  if (loading) return <Loading />;

  const visible = topologies.filter(t => isDirector(profile) || t.agencyId === profile.agencyId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Topologies réseau</h1>
        {canEditClient(profile) && (
          <button onClick={() => setEditing({})} className="btn-primary">+ Ajouter un élément</button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="card text-center text-ink-500 py-8">
          Aucun élément de topologie. Décrivez la structure réseau de vos bases.
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map(t => (
            <div key={t.id} className="card">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-bold">{t.label}</div>
                  <div className="text-xs text-ink-500">
                    {bases.find(b => b.id === t.baseId)?.name} · {agencies.find(a => a.id === t.agencyId)?.name}
                    {t.deviceType && ` · ${t.deviceType}`}
                    {t.parentId && ' · lié'}
                  </div>
                  {t.notes && <div className="text-sm mt-1 text-ink-700">{t.notes}</div>}
                </div>
                {canEditClient(profile) && (
                  <div className="flex gap-1">
                    <button onClick={() => setEditing(t)} className="text-xs px-2 py-1 rounded bg-ink-200 hover:bg-ink-300">✏️</button>
                    {isDirector(profile) && (
                      <button onClick={async () => {
                        if (!confirm('Supprimer ?')) return;
                        await deleteTopology(t.id); toast.success('Supprimé'); refresh();
                      }} className="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200">🗑️</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <TopologyEditor
          topo={editing}
          bases={bases}
          agencies={agencies}
          profile={profile}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); refresh(); }}
        />
      )}
    </div>
  );
}

function TopologyEditor({ topo, bases, agencies, profile, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({
    baseId: topo.baseId || bases[0]?.id || '',
    agencyId: topo.agencyId || profile.agencyId || agencies[0]?.id || '',
    label: topo.label || '',
    deviceType: topo.deviceType || 'switch',
    parentId: topo.parentId || '',
    notes: topo.notes || ''
  });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (topo.id) await updateTopology(topo.id, form);
      else await createTopology({ ...form, createdBy: profile.uid });
      toast.success('Enregistré');
      onDone();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-md shadow-elev">
        <div className="p-4 border-b font-bold">{topo.id ? 'Modifier' : 'Nouvel'} élément</div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold">Base</label>
            <select className="input" value={form.baseId} onChange={e => setForm(f => ({ ...f, baseId: e.target.value }))}>
              {bases.filter(b => !form.agencyId || b.agencyId === form.agencyId).map(b =>
                <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold">Libellé</label>
            <input className="input" value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} required />
          </div>
          <div>
            <label className="text-xs font-semibold">Type d'équipement</label>
            <select className="input" value={form.deviceType} onChange={e => setForm(f => ({ ...f, deviceType: e.target.value }))}>
              <option value="switch">Switch</option>
              <option value="mikrotik">Mikrotik</option>
              <option value="router_simple">Routeur simple</option>
              <option value="client">Client</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold">Notes</label>
            <textarea className="input" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
        </div>
        <div className="p-4 border-t flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? '…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  );
}
