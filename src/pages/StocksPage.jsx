import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  fetchStocks, fetchAgencyStocks, fetchAll
} from '../services/dataService';
import {
  approveRestock, rejectRestock, ensureCentralStocks, getAgencyStockSnapshot, createRestockRequest
} from '../services/stockService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { STOCK_CATEGORIES, AGENCY_STOCK_CATEGORIES, RESTOCK_STATUS, RESTOCK_STATUS_LABELS } from '../utils/constants';
import { canApproveRestock, canRequestRestock, isControleur, isDirector, isChefAgence } from '../utils/roles';
import { formatDate, cls } from '../utils/helpers';

export default function StocksPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [central, setCentral] = useState([]);
  const [agencyStocks, setAgencyStocks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reqModal, setReqModal] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      const [s, a, r, ag] = await Promise.all([
        fetchStocks(),
        fetchAgencyStocks(profile.agencyId),
        fetchAll('restockRequests'),
        fetchAll('agencies')
      ]);
      setCentral(s); setAgencyStocks(a); setRequests(r); setAgencies(ag);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (canApproveRestock(profile)) ensureCentralStocks().catch(() => {});
    refresh();
  }, [profile.agencyId]);

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Stocks</h1>
        {canRequestRestock(profile) && (
          <button onClick={() => setReqModal(true)} className="btn-primary">+ Demande d'approvisionnement</button>
        )}
      </div>

      {canApproveRestock(profile) && (
        <Section title="📦 Stock central">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STOCK_CATEGORIES.map(cat => {
              const s = central.find(x => x.category === cat.id);
              const qty = s?.quantity || 0;
              const min = s?.minThreshold || 0;
              const low = qty < min;
              return (
                <div key={cat.id} className={cls('card border-l-4', low ? 'border-l-red-500' : 'border-l-emerald-500')}>
                  <div className="text-sm text-ink-500">{cat.label}</div>
                  <div className="text-2xl font-bold mt-1">{qty}</div>
                  <div className="text-xs text-ink-500">Seuil min : {min}</div>
                  {low && <div className="badge-red mt-2 inline-block">⚠️ Stock bas</div>}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {profile.agencyId && (
        <Section title={`🏢 Stock agence — ${agencies.find(a => a.id === profile.agencyId)?.name || ''}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {AGENCY_STOCK_CATEGORIES.map(cat => {
              const s = agencyStocks.find(x => x.category === cat.id);
              const qty = s?.quantity || 0;
              const min = s?.minThreshold || 0;
              const low = qty < min;
              return (
                <div key={cat.id} className={cls('card border-l-4', low ? 'border-l-amber-500' : 'border-l-emerald-500')}>
                  <div className="text-sm text-ink-500">{cat.label}</div>
                  <div className="text-2xl font-bold mt-1">{qty}</div>
                  <div className="text-xs text-ink-500">Seuil min : {min}</div>
                  {low && <div className="badge-yellow mt-2 inline-block">⚠️ À réapprovisionner</div>}
                </div>
              );
            })}
            <div className="card bg-ink-100 text-xs text-ink-500 flex items-center">
              ℹ️ Les routeurs Mikrotik ne sont jamais stockés au niveau agence (un par base, géré au central).
            </div>
          </div>
        </Section>
      )}

      {canApproveRestock(profile) && (
        <Section title="📥 Demandes d'approvisionnement à traiter">
          {requests.filter(r => r.status === RESTOCK_STATUS.PENDING).length === 0 ? (
            <div className="card text-ink-500 text-sm text-center py-6">Aucune demande en attente.</div>
          ) : (
            <div className="space-y-2">
              {requests.filter(r => r.status === RESTOCK_STATUS.PENDING).map(r => (
                <div key={r.id} className="card flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="font-bold">
                      {r.quantity}× {STOCK_CATEGORIES.find(c => c.id === r.category)?.label || r.category}
                    </div>
                    <div className="text-xs text-ink-500">
                      {agencies.find(a => a.id === r.agencyId)?.name} · demandé par {r.requestedByName} · {formatDate(r.createdAt)}
                    </div>
                    <div className="text-sm mt-1"><b>Motif :</b> {r.motif}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={async () => {
                      try { await approveRestock(r, profile); toast.success('Approuvé'); refresh(); }
                      catch (e) { toast.error(e.message); }
                    }} className="btn-success text-xs">✓ Approuver</button>
                    <button onClick={async () => {
                      const reason = prompt('Motif du refus ?'); if (reason === null) return;
                      try { await rejectRestock(r, profile, reason); toast.info('Refusé'); refresh(); }
                      catch (e) { toast.error(e.message); }
                    }} className="btn-danger text-xs">✕ Refuser</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="📜 Historique des demandes">
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Agence</th>
                <th>Catégorie</th>
                <th>Qté</th>
                <th>Demandé par</th>
                <th>Statut</th>
                <th>Traité par</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 && <tr><td colSpan={7} className="text-center text-ink-500 py-4">Aucune demande.</td></tr>}
              {requests.sort((a,b) => (b.createdAt?.toMillis?.()||0) - (a.createdAt?.toMillis?.()||0)).map(r => (
                <tr key={r.id}>
                  <td className="text-xs">{formatDate(r.createdAt)}</td>
                  <td>{agencies.find(a => a.id === r.agencyId)?.name || '—'}</td>
                  <td>{STOCK_CATEGORIES.find(c => c.id === r.category)?.label || r.category}</td>
                  <td className="font-bold">{r.quantity}</td>
                  <td className="text-xs">{r.requestedByName}</td>
                  <td><span className={r.status === 'approved' ? 'badge-green' : r.status === 'rejected' ? 'badge-red' : 'badge-yellow'}>
                    {RESTOCK_STATUS_LABELS[r.status]}
                  </span></td>
                  <td className="text-xs">{r.approvedByName || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {reqModal && (
        <RestockRequestModal
          profile={profile}
          onClose={() => setReqModal(false)}
          onDone={() => { setReqModal(false); refresh(); }}
        />
      )}
    </div>
  );
}

const Section = ({ title, children }) => (
  <div>
    <h2 className="font-bold text-lg mb-2">{title}</h2>
    {children}
  </div>
);

function RestockRequestModal({ profile, onClose, onDone }) {
  const toast = useToast();
  const [category, setCategory] = useState(AGENCY_STOCK_CATEGORIES[0].id);
  const [quantity, setQuantity] = useState(1);
  const [motif, setMotif] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!motif.trim()) { toast.error('Le motif est obligatoire'); return; }
    setBusy(true);
    try {
      await createRestockRequest({
        agencyId: profile.agencyId, category,
        quantity: Number(quantity), motif, user: profile
      });
      toast.success('Demande envoyée au contrôleur');
      onDone();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-md shadow-elev">
        <div className="p-4 border-b font-bold">Demande d'approvisionnement</div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold">Matériel</label>
            <select className="input" value={category} onChange={e => setCategory(e.target.value)}>
              {AGENCY_STOCK_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <p className="text-xs text-ink-500 mt-1">Le stock agence ne gère pas les routeurs Mikrotik.</p>
          </div>
          <div>
            <label className="text-xs font-semibold">Quantité</label>
            <input type="number" min={1} className="input" value={quantity} onChange={e => setQuantity(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold">Motif <span className="text-red-600">*</span></label>
            <textarea className="input" rows={3} value={motif} onChange={e => setMotif(e.target.value)} required
              placeholder="Ex: Connecteurs épuisés suite à forte activité terrain" />
            <p className="text-xs text-ink-500 mt-1">Le motif est obligatoire quelle que soit la quantité demandée.</p>
          </div>
        </div>
        <div className="p-4 border-t flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">Annuler</button>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? '…' : 'Envoyer'}</button>
        </div>
      </form>
    </div>
  );
}
