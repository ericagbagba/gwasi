import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, createBase } from '../services/dataService';
import { createBaseWithCodes, extendPool, closeSession, reopenSession, computeRegularizationGaps, fetchCodesForBase } from '../services/codePoolService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import RegularizationAlert from '../components/UI/RegularizationAlert';
import { canManageBases, canReopenSession, isDirector, isControleur } from '../utils/roles';
import { logActivity } from '../services/activities';
import { ACTIVITY_TYPES } from '../utils/constants';
import { timeAgo, cls } from '../utils/helpers';

export default function BasesPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [agencies, setAgencies] = useState([]);
  const [bases, setBases] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [extendBase, setExtendBase] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([fetchAll('agencies'), fetchAll('bases'), fetchAll('clients')]);
      setAgencies(a); setBases(b); setClients(c);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  const visibleBases = bases.filter(b => {
    if (isDirector(profile) || isControleur(profile)) return true;
    return b.agencyId === profile.agencyId;
  });

  const regByBase = useMemo(() => {
    const out = {};
    visibleBases.forEach(base => {
      const baseClients = clients.filter(c => c.baseId === base.id);
      const codes = baseClients.map(c => ({ code: c.code, status: 'utilise' }));
      out[base.id] = computeRegularizationGaps(codes);
    });
    return out;
  }, [visibleBases, clients]);

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Bases</h1>
        {canManageBases(profile) && (
          <button onClick={() => setShowCreate(true)} className="btn-primary">+ Nouvelle base</button>
        )}
      </div>

      {Object.entries(regByBase).filter(([_,g]) => g.length > 0).length > 0 && (
        <div className="space-y-2">
          {Object.entries(regByBase).filter(([_,g]) => g.length > 0).map(([bid, gaps]) => {
            const base = visibleBases.find(b => b.id === bid);
            return <RegularizationAlert key={bid} gaps={gaps}
              onClick={() => toast.info(`Base ${base?.name} : ${gaps.length} case(s) à régulariser`)} />;
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleBases.map(base => {
          const agency = agencies.find(a => a.id === base.agencyId);
          const baseClients = clients.filter(c => c.baseId === base.id);
          const used = baseClients.length;
          const gaps = regByBase[base.id] || [];
          const closed = base.sessionClosed;
          return (
            <div key={base.id} className={cls('card', closed && 'border-l-4 border-amber-500')}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="font-bold text-lg">{base.name}</div>
                  <div className="text-xs text-ink-500">{agency?.name || '—'}</div>
                </div>
                {closed && <span className="badge-yellow">🔒 Clôturée</span>}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center my-3">
                <div>
                  <div className="text-2xl font-bold text-brand-600">{baseClients.length}</div>
                  <div className="text-xs text-ink-500">utilisés</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-ink-400">{(base.codeMode === 'auto' ? 'auto' : 'import')}</div>
                  <div className="text-xs text-ink-500">mode</div>
                </div>
                <div>
                  <div className={cls('text-2xl font-bold', gaps.length > 0 ? 'text-amber-600' : 'text-emerald-600')}>
                    {gaps.length}
                  </div>
                  <div className="text-xs text-ink-500">trous</div>
                </div>
              </div>
              <div className="text-xs text-ink-500 mb-3">Créée {timeAgo(base.createdAt)}</div>
              <div className="flex gap-2 flex-wrap">
                {canManageBases(profile) && (
                  <button onClick={() => setExtendBase(base)} className="btn-ghost text-xs">+ Codes</button>
                )}
                {canManageBases(profile) && !closed && (
                  <button onClick={async () => {
                    if (!confirm('Clôturer la session d\'enregistrement de cette base ? (réversible)')) return;
                    await closeSession({ baseId: base.id, agencyId: base.agencyId, user: profile });
                    toast.success('Session clôturée');
                    refresh();
                  }} className="btn-secondary text-xs">🔒 Clôturer</button>
                )}
                {canReopenSession(profile) && closed && (
                  <button onClick={async () => {
                    await reopenSession({ baseId: base.id, agencyId: base.agencyId, user: profile });
                    toast.success('Session rouverte');
                    refresh();
                  }} className="btn-secondary text-xs">🔓 Rouvrir</button>
                )}
              </div>
            </div>
          );
        })}
        {visibleBases.length === 0 && (
          <div className="card text-ink-500 text-center py-8 col-span-2">
            Aucune base. {canManageBases(profile) && 'Cliquez sur "+ Nouvelle base" pour commencer.'}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateBaseModal
          agencies={agencies}
          profile={profile}
          onClose={() => setShowCreate(false)}
          onDone={() => { setShowCreate(false); refresh(); }}
        />
      )}
      {extendBase && (
        <ExtendPoolModal
          base={extendBase}
          profile={profile}
          onClose={() => setExtendBase(null)}
          onDone={() => { setExtendBase(null); refresh(); }}
        />
      )}
    </div>
  );
}

function CreateBaseModal({ agencies, profile, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: '',
    agencyId: profile.agencyId || agencies[0]?.id || '',
    mikrotikHost: '', mikrotikUser: '', mikrotikPass: '', mikrotikPort: 8728,
    mode: 'auto',
    count: 50,
    importText: ''
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const codesToImport = form.mode === 'import'
        ? form.importText.split(/[\n,\s]+/).map(s => s.trim()).filter(Boolean)
        : [];
      const r = await createBaseWithCodes({
        name: form.name,
        agencyId: form.agencyId,
        mikrotikHost: form.mikrotikHost,
        mikrotikUser: form.mikrotikUser,
        mikrotikPass: form.mikrotikPass,
        mikrotikPort: Number(form.mikrotikPort),
        mode: form.mode,
        count: Number(form.count),
        codesToImport,
        user: profile
      });
      await logActivity({
        type: 'create_base',
        agencyId: form.agencyId,
        userId: profile.uid, userName: profile.displayName || profile.email,
        description: `Création base ${form.name} (${r.count} codes, mode ${form.mode})`,
        target: r.baseId
      });
      toast.success(`Base créée avec ${r.count} codes`);
      onDone();
    } catch (e) {
      toast.error(e.message || 'Erreur création base');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <form onSubmit={submit} className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-2xl shadow-elev max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex items-center justify-between sticky top-0 bg-white">
          <h2 className="font-bold">Nouvelle base</h2>
          <button type="button" onClick={onClose} className="text-xl">✕</button>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold">Nom de la base</label>
            <input required className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className="text-xs font-semibold">Agence</label>
            <select required className="input" value={form.agencyId} onChange={e => setForm(f => ({ ...f, agencyId: e.target.value }))}>
              {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <details className="border rounded-lg p-2">
            <summary className="cursor-pointer text-sm font-semibold">🔧 Routeur Mikrotik (optionnel mais recommandé pour le ping)</summary>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <input className="input" placeholder="Host / IP publique" value={form.mikrotikHost} onChange={e => setForm(f => ({ ...f, mikrotikHost: e.target.value }))} />
              <input className="input" type="number" placeholder="Port API" value={form.mikrotikPort} onChange={e => setForm(f => ({ ...f, mikrotikPort: e.target.value }))} />
              <input className="input" placeholder="Utilisateur API" value={form.mikrotikUser} onChange={e => setForm(f => ({ ...f, mikrotikUser: e.target.value }))} />
              <input className="input" type="password" placeholder="Mot de passe" value={form.mikrotikPass} onChange={e => setForm(f => ({ ...f, mikrotikPass: e.target.value }))} />
            </div>
            <p className="text-xs text-ink-500 mt-1">Si vide, le test ping fonctionne en mode démo.</p>
          </details>
          <div>
            <label className="text-xs font-semibold">Mode de génération des codes</label>
            <div className="flex gap-2 mt-1">
              {['auto', 'import'].map(m => (
                <button key={m} type="button"
                  onClick={() => setForm(f => ({ ...f, mode: m }))}
                  className={cls('flex-1 py-2 rounded-lg text-sm font-semibold border',
                    form.mode === m ? 'bg-brand-600 text-white border-brand-700' : 'bg-white border-ink-300')}>
                  {m === 'auto' ? '🎲 Auto' : '📋 Import'}
                </button>
              ))}
            </div>
          </div>
          {form.mode === 'auto' ? (
            <div>
              <label className="text-xs font-semibold">Nombre de codes à générer</label>
              <input type="number" min={1} max={10000} className="input"
                value={form.count} onChange={e => setForm(f => ({ ...f, count: e.target.value }))} />
              <p className="text-xs text-ink-500 mt-1">Vous pourrez étendre le pool à tout moment (jamais de limite).</p>
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold">Codes à importer (un par ligne ou séparés par virgule)</label>
              <textarea rows={5} className="input font-mono text-sm" placeholder="A1B2C&#10;D3E4F&#10;X7K2P"
                value={form.importText} onChange={e => setForm(f => ({ ...f, importText: e.target.value }))} />
            </div>
          )}
        </div>
        <div className="p-4 border-t flex justify-end gap-2 sticky bottom-0 bg-white">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Création…' : 'Créer la base'}</button>
        </div>
      </form>
    </div>
  );
}

function ExtendPoolModal({ base, profile, onClose, onDone }) {
  const toast = useToast();
  const [count, setCount] = useState(20);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const n = await extendPool(base.id, base.agencyId, Number(count), profile);
      toast.success(`+${n} codes ajoutés au pool`);
      onDone();
    } catch (e) {
      toast.error(e.message || 'Erreur');
    } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-md shadow-elev">
        <div className="p-4 border-b font-bold">Étendre le pool — {base.name}</div>
        <div className="p-4">
          <label className="text-xs font-semibold">Nombre de codes à ajouter</label>
          <input type="number" min={1} max={5000} className="input" value={count} onChange={e => setCount(e.target.value)} />
          <p className="text-xs text-ink-500 mt-1">Codes générés aléatoirement, jamais réutilisés.</p>
        </div>
        <div className="p-4 border-t flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? '…' : 'Ajouter'}</button>
        </div>
      </form>
    </div>
  );
}
