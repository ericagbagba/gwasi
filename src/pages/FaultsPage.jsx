import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, updateFault } from '../services/dataService';
import { consumeAgencyStock } from '../services/stockService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { FAULT_STATUS, FAULT_STATUS_LABELS, FAULT_STATUS_BADGE, STOCK_CATEGORIES } from '../utils/constants';
import { canResolveFault, canManageStocks, isTechnicien } from '../utils/roles';
import { logActivity } from '../services/activities';
import { ACTIVITY_TYPES } from '../utils/constants';
import { calcIP, formatDate, timeAgo, mapsLink, cls } from '../utils/helpers';
import { pingClient } from '../services/mikrotikService';
import { useNavigate } from 'react-router-dom';

export default function FaultsPage() {
  const { profile } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [faults, setFaults] = useState([]);
  const [clients, setClients] = useState([]);
  const [bases, setBases] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [resolveFor, setResolveFor] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const [f, c, b, a] = await Promise.all([
        fetchAll('faults'), fetchAll('clients'),
        fetchAll('bases'), fetchAll('agencies')
      ]);
      setFaults(f); setClients(c); setBases(b); setAgencies(a);
    } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  const filtered = faults.filter(f => {
    if (statusFilter !== 'all' && f.status !== statusFilter) return false;
    if (!canManageStocks(profile) && f.agencyId !== profile.agencyId) return false;
    return true;
  }).sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() || 0;
    const tb = b.createdAt?.toMillis?.() || 0;
    return tb - ta;
  });

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Pannes</h1>
        <div className="flex gap-2 items-center">
          <select className="input max-w-xs" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">Toutes</option>
            <option value={FAULT_STATUS.OPEN}>Ouvertes</option>
            <option value={FAULT_STATUS.IN_PROGRESS}>En cours</option>
            <option value={FAULT_STATUS.RESOLVED}>Résolues</option>
            <option value={FAULT_STATUS.CANCELLED}>Annulées</option>
          </select>
          <button onClick={() => nav('/faults/new')} className="btn-primary">+ Signaler</button>
        </div>
      </div>

      {filtered.length === 0 && <div className="card text-center text-ink-500 py-8">Aucune panne.</div>}

      <div className="space-y-2">
        {filtered.map(f => {
          const client = clients.find(c => c.id === f.clientId);
          const base = bases.find(b => b.id === f.baseId);
          const isExp = expanded === f.id;
          return (
            <div key={f.id} className="card p-0 overflow-hidden">
              <button
                onClick={() => setExpanded(isExp ? null : f.id)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={FAULT_STATUS_BADGE[f.status]}>{FAULT_STATUS_LABELS[f.status]}</span>
                    <span className="font-bold">{client?.name || 'Client supprimé'}</span>
                    <span className="font-mono text-xs text-ink-500">code {f.clientCode || client?.code}</span>
                  </div>
                  <div className="text-xs text-ink-500 mt-1 line-clamp-1">{f.motif}</div>
                  <div className="text-xs text-ink-400 mt-0.5">
                    {base?.name} · {timeAgo(f.createdAt)} · par {f.reportedByName || '—'}
                  </div>
                </div>
                <span className="text-ink-400 text-xl ml-2">{isExp ? '−' : '+'}</span>
              </button>

              {isExp && (
                <div className="border-t border-ink-200 p-4 bg-ink-100/50 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                    <Field k="Base" v={base?.name} />
                    <Field k="Code" v={<span className="font-mono">{f.clientCode || client?.code}</span>} />
                    <Field k="IP" v={<span className="font-mono">{calcIP(f.clientCode || client?.code)}</span>} />
                    <Field k="MAC (4)" v={<span className="font-mono">{client?.mac4 || '—'}</span>} />
                    <Field k="Téléphone" v={client?.phone || '—'} />
                    <Field k="Agence" v={agencies.find(a => a.id === f.agencyId)?.name} />
                    <Field k="Signalé par" v={f.reportedByName || '—'} />
                    <Field k="Créée" v={formatDate(f.createdAt)} />
                    <Field k="Résolue" v={f.resolvedAt ? formatDate(f.resolvedAt) : '—'} />
                  </div>

                  {client?.lat && client?.lng && (
                    <a href={mapsLink(client.lat, client.lng)} target="_blank" rel="noreferrer"
                      className="btn-secondary text-xs">
                      🗺️ Itinéraire vers la localisation
                    </a>
                  )}

                  <div>
                    <div className="text-xs font-semibold text-ink-700 mb-1">Description / motif</div>
                    <div className="text-sm whitespace-pre-wrap bg-white rounded p-2 border border-ink-200">{f.motif}</div>
                    {f.divergence && (
                      <div className="text-xs bg-amber-50 text-amber-900 border border-amber-200 rounded p-2 mt-2">
                        <b>⚠️ Divergence appelant :</b> {f.divergence}
                      </div>
                    )}
                  </div>

                  {f.status !== FAULT_STATUS.RESOLVED && f.status !== FAULT_STATUS.CANCELLED && (
                    <div className="flex gap-2 flex-wrap">
                      {canResolveFault(profile) && (
                        <button onClick={() => setResolveFor(f)} className="btn-success text-xs">
                          ✓ Marquer résolue
                        </button>
                      )}
                      {f.status === FAULT_STATUS.OPEN && (
                        <button onClick={async () => {
                          await updateFault(f.id, { status: FAULT_STATUS.IN_PROGRESS });
                          toast.info('Prise en compte');
                          refresh();
                        }} className="btn-secondary text-xs">⏵ En cours</button>
                      )}
                      <PingButton fault={f} base={base} client={client} toast={toast} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {resolveFor && (
        <ResolveModal
          fault={resolveFor}
          client={clients.find(c => c.id === resolveFor.clientId)}
          profile={profile}
          onClose={() => setResolveFor(null)}
          onDone={() => { setResolveFor(null); refresh(); }}
        />
      )}
    </div>
  );
}

const Field = ({ k, v }) => (
  <div>
    <div className="text-[10px] uppercase text-ink-500 tracking-wider">{k}</div>
    <div className="font-semibold text-sm">{v || '—'}</div>
  </div>
);

function PingButton({ fault, base, client, toast }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  if (!client || !base) return null;
  const ip = calcIP(client.code);
  const run = async () => {
    setLoading(true); setResult(null);
    const r = await pingClient({ mikrotik: base.mikrotik, ip, demo: !base.mikrotik?.host });
    setResult(r);
    setLoading(false);
    if (r.ok) toast.success(`Ping ${ip} OK — ${r.latencyMs}ms`);
    else toast.error(`Ping ${ip} : ${r.demo ? 'simulé KO' : 'échec'}`);
  };
  return (
    <div className="flex items-center gap-2">
      <button onClick={run} disabled={loading} className="btn-ghost text-xs">
        {loading ? '⏳ Ping…' : '📡 Tester la connexion'}
      </button>
      {result && (
        <span className={cls('text-xs font-mono', result.ok ? 'text-emerald-700' : 'text-red-700')}>
          {result.ok ? `${result.latencyMs}ms` : 'KO'}
        </span>
      )}
    </div>
  );
}

function ResolveModal({ fault, client, profile, onClose, onDone }) {
  const toast = useToast();
  const [consumed, setConsumed] = useState([]); // {category, quantity}
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      // Débite le stock agence
      for (const c of consumed) {
        if (c.quantity > 0) {
          await consumeAgencyStock({
            agencyId: fault.agencyId, category: c.category,
            quantity: c.quantity, faultId: fault.id, user: profile
          });
        }
      }
      await updateFault(fault.id, {
        status: FAULT_STATUS.RESOLVED,
        resolvedAt: new Date(),
        resolvedBy: profile.uid,
        resolvedByName: profile.displayName || profile.email,
        resolutionComment: comment,
        consumedStock: consumed.filter(c => c.quantity > 0)
      });
      await logActivity({
        type: ACTIVITY_TYPES.RESOLVE_FAULT,
        agencyId: fault.agencyId,
        userId: profile.uid, userName: profile.displayName || profile.email,
        description: `Résolution panne ${fault.id}${comment ? ` — ${comment}` : ''}`,
        target: fault.id
      });
      toast.success('Panne résolue');
      onDone();
    } catch (e) {
      toast.error(e.message || 'Erreur');
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <form onSubmit={submit} className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-elev max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b font-bold">Résoudre la panne</div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold">Commentaire de résolution (optionnel)</label>
            <textarea className="input" rows={3} value={comment} onChange={e => setComment(e.target.value)} />
          </div>
          <div>
            <div className="text-xs font-semibold mb-1">Matériel consommé (optionnel — débite le stock agence)</div>
            {STOCK_CATEGORIES.filter(c => c.id !== 'routeur_mikrotik').map(cat => {
              const idx = consumed.findIndex(c => c.category === cat.id);
              const q = idx >= 0 ? consumed[idx].quantity : 0;
              return (
                <div key={cat.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                  <span className="text-sm">{cat.label}</span>
                  <input type="number" min={0} className="input max-w-[100px]"
                    value={q}
                    onChange={e => {
                      const val = Math.max(0, Number(e.target.value));
                      if (val === 0 && idx >= 0) setConsumed(cs => cs.filter((_, i) => i !== idx));
                      else if (idx >= 0) setConsumed(cs => cs.map((x, i) => i === idx ? { ...x, quantity: val } : x));
                      else setConsumed(cs => [...cs, { category: cat.id, quantity: val }]);
                    }} />
                </div>
              );
            })}
          </div>
        </div>
        <div className="p-4 border-t flex justify-end gap-2 sticky bottom-0 bg-white">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-success">{busy ? '…' : 'Valider'}</button>
        </div>
      </form>
    </div>
  );
}
