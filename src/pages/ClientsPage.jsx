import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, createClient, updateClient, deleteClient } from '../services/dataService';
import { fetchCodesForBase, assignCodeToClient, releaseCode, computeRegularizationGaps } from '../services/codePoolService';
import { calcIP, timeAgo, formatDate, cls } from '../utils/helpers';
import { useToast } from '../components/UI/Toast';
import CodeGrid from '../components/UI/CodeGrid';
import Loading from '../components/UI/Loading';
import RegularizationAlert from '../components/UI/RegularizationAlert';
import { canEditClient, canDeleteClient, isControleur, isDirector } from '../utils/roles';
import { logActivity } from '../services/activities';
import { ACTIVITY_TYPES } from '../utils/constants';
import { pingClient } from '../services/mikrotikService';

export default function ClientsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [bases, setBases] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterBase, setFilterBase] = useState('all');
  const [search, setSearch] = useState('');
  const [wizard, setWizard] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const [b, c] = await Promise.all([fetchAll('bases'), fetchAll('clients')]);
      setBases(b); setClients(c);
    } catch (e) {
      toast.error('Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  // Pour chaque base, on calcule les "trous" de régularisation
  const regularizationByBase = useMemo(() => {
    const out = {};
    bases.forEach(base => {
      const baseClients = clients.filter(c => c.baseId === base.id);
      // On simule la liste des codes attendus depuis les codes clients
      const codes = baseClients.map(c => ({ code: c.code, status: 'utilise' }));
      out[base.id] = computeRegularizationGaps(codes);
    });
    return out;
  }, [bases, clients]);

  const filtered = clients.filter(c => {
    if (filterBase !== 'all' && c.baseId !== filterBase) return false;
    if (search) {
      const s = search.toLowerCase();
      return (c.name?.toLowerCase().includes(s)
        || c.code?.toLowerCase().includes(s)
        || c.phone?.includes(s));
    }
    return true;
  });

  const onDelete = async (c) => {
    if (!canDeleteClient(profile)) return;
    if (!confirm(`Supprimer définitivement le client ${c.name} ?`)) return;
    try {
      await deleteClient(c.id);
      // Libère le code associé si possible
      if (c.code) {
        const codes = await fetchCodesForBase(c.baseId);
        const code = codes.find(x => x.code === c.code);
        if (code) await releaseCode(code.id);
      }
      await logActivity({
        type: ACTIVITY_TYPES.DELETE_CLIENT,
        agencyId: c.agencyId,
        userId: profile.uid, userName: profile.displayName || profile.email,
        description: `Suppression client ${c.name} (${c.code})`,
        target: c.id, before: c
      });
      toast.success('Client supprimé');
      refresh();
    } catch (e) {
      toast.error('Erreur lors de la suppression');
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">Clients</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <select className="input max-w-xs" value={filterBase} onChange={e => setFilterBase(e.target.value)}>
            <option value="all">Toutes les bases</option>
            {bases.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <input className="input max-w-xs" placeholder="🔍 Rechercher…" value={search} onChange={e => setSearch(e.target.value)} />
          <button className="btn-primary" onClick={() => setWizard({ step: 1 })}>+ Nouveau client</button>
        </div>
      </div>

      {/* Alertes de régularisation */}
      {Object.entries(regularizationByBase)
        .filter(([_, gaps]) => gaps.length > 0)
        .map(([baseId, gaps]) => {
          const base = bases.find(b => b.id === baseId);
          return (
            <RegularizationAlert
              key={baseId}
              gaps={gaps}
              onClick={() => { setFilterBase(baseId); }}
            />
          );
        })}

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Code</th>
              <th>Nom</th>
              <th>IP</th>
              <th>Base</th>
              <th>Téléphone</th>
              <th>MAC (4)</th>
              <th>Créé</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="text-center text-ink-500 py-6">Aucun client.</td></tr>
            )}
            {filtered.map(c => {
              const base = bases.find(b => b.id === c.baseId);
              return (
                <tr key={c.id}>
                  <td className="font-mono font-bold">{c.code}</td>
                  <td>{c.name}</td>
                  <td className="font-mono text-xs">{calcIP(c.code)}</td>
                  <td className="text-xs">{base?.name || '—'}</td>
                  <td>{c.phone || '—'}</td>
                  <td className="font-mono text-xs">{c.mac4 || '—'}</td>
                  <td className="text-xs text-ink-500">{timeAgo(c.createdAt)}</td>
                  <td>
                    <div className="flex gap-1">
                      {canEditClient(profile) && (
                        <button onClick={() => setWizard({ step: 1, edit: c })}
                          className="text-xs px-2 py-1 rounded bg-ink-200 hover:bg-ink-300">✏️</button>
                      )}
                      {canDeleteClient(profile) && (
                        <button onClick={() => onDelete(c)}
                          className="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200">🗑️</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {wizard && (
        <ClientWizard
          wizard={wizard}
          onClose={() => setWizard(null)}
          onDone={() => { setWizard(null); refresh(); }}
          bases={bases}
          profile={profile}
        />
      )}
    </div>
  );
}

// ---------- WIZARD 5 ÉTAPES ----------
function ClientWizard({ wizard, onClose, onDone, bases, profile }) {
  const toast = useToast();
  const [step, setStep] = useState(wizard.edit ? 1 : 1);
  const [data, setData] = useState(wizard.edit ? {
    baseId: wizard.edit.baseId,
    code: wizard.edit.code,
    name: wizard.edit.name || '',
    phone: wizard.edit.phone || '',
    mac4: wizard.edit.mac4 || '',
    lat: wizard.edit.lat || null,
    lng: wizard.edit.lng || null
  } : {
    baseId: bases[0]?.id || null,
    code: null,
    name: '', phone: '', mac4: '', lat: null, lng: null
  });
  const [codes, setCodes] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (data.baseId) {
      fetchCodesForBase(data.baseId).then(setCodes);
    }
  }, [data.baseId]);

  const selectedCode = codes.find(c => c.id === data.code);

  const next = () => setStep(s => Math.min(5, s + 1));
  const prev = () => setStep(s => Math.max(1, s - 1));

  const submit = async () => {
    setSubmitting(true);
    try {
      const base = bases.find(b => b.id === data.baseId);
      const codeDoc = codes.find(c => c.id === data.code);
      if (!wizard.edit) {
        // Création
        const clientId = await createClient({
          agencyId: base.agencyId,
          baseId: data.baseId,
          code: codeDoc?.code,
          name: data.name,
          phone: data.phone,
          mac4: data.mac4,
          lat: data.lat,
          lng: data.lng,
          ip: calcIP(codeDoc?.code)
        });
        if (codeDoc) {
          try {
            await assignCodeToClient({ codeId: codeDoc.id, clientId });
          } catch (e) {
            // Conflit : on lève une alerte
            toast.error(`Conflit sur le code ${codeDoc.code} : ${e.message}`);
            setSubmitting(false);
            return;
          }
        }
        await logActivity({
          type: ACTIVITY_TYPES.CREATE_CLIENT,
          agencyId: base.agencyId,
          userId: profile.uid, userName: profile.displayName || profile.email,
          description: `Création client ${data.name} (code ${codeDoc?.code})`,
          target: clientId
        });
        toast.success('Client enregistré avec succès');
      } else {
        await updateClient(wizard.edit.id, {
          name: data.name,
          phone: data.phone,
          mac4: data.mac4,
          lat: data.lat, lng: data.lng
        });
        await logActivity({
          type: ACTIVITY_TYPES.UPDATE_CLIENT,
          agencyId: wizard.edit.agencyId,
          userId: profile.uid, userName: profile.displayName || profile.email,
          description: `Modification client ${data.name} (${codeDoc?.code})`,
          target: wizard.edit.id
        });
        toast.success('Client mis à jour');
      }
      onDone();
    } catch (e) {
      toast.error('Erreur : ' + (e.message || 'inconnue'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-2xl shadow-elev max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex items-center justify-between sticky top-0 bg-white">
          <h2 className="font-bold">{wizard.edit ? 'Modifier' : 'Nouveau'} client — étape {step}/5</h2>
          <button onClick={onClose} className="text-ink-500 text-xl">✕</button>
        </div>
        <div className="p-4">
          {/* Stepper visuel */}
          <div className="flex gap-1 mb-4">
            {[1,2,3,4,5].map(n => (
              <div key={n} className={cls('flex-1 h-1.5 rounded-full', n <= step ? 'bg-brand-600' : 'bg-ink-200')} />
            ))}
          </div>

          {step === 1 && (
            <div>
              <label className="text-xs font-semibold">Base</label>
              <select className="input mb-3" value={data.baseId || ''} onChange={e => setData(d => ({ ...d, baseId: e.target.value, code: null }))}>
                {bases.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <div className="text-xs text-ink-500 mb-2">
                Sélectionnez un code disponible (gris = déjà utilisé).
                {wizard.edit && <span className="text-amber-700"> · En modification, le code reste celui d'origine.</span>}
              </div>
              <CodeGrid
                codes={wizard.edit
                  ? codes.map(c => c.id === wizard.edit.code ? { ...c, status: 'disponible' } : c)
                  : codes}
                selectedId={data.code}
                onSelect={(c) => setData(d => ({ ...d, code: c.id }))}
                disabled={Boolean(wizard.edit)}
              />
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="bg-ink-100 rounded-lg p-3 mb-3 text-sm">
                <div>Code : <b className="font-mono">{selectedCode?.code || '—'}</b></div>
                <div>IP auto : <b className="font-mono">{calcIP(selectedCode?.code)}</b></div>
              </div>
              <label className="text-xs font-semibold">Nom complet</label>
              <input className="input" value={data.name} onChange={e => setData(d => ({ ...d, name: e.target.value }))}
                placeholder="Ex: Kossi AGBA" autoFocus />
            </div>
          )}

          {step === 3 && (
            <div>
              <label className="text-xs font-semibold">Téléphone</label>
              <input className="input" inputMode="tel" type="tel" value={data.phone}
                onChange={e => setData(d => ({ ...d, phone: e.target.value }))}
                placeholder="+228 90 00 00 00" autoFocus />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold">Adresse MAC (4 derniers caractères)</label>
                <input className="input font-mono uppercase" maxLength={4} value={data.mac4}
                  onChange={e => setData(d => ({ ...d, mac4: e.target.value.toUpperCase() }))}
                  placeholder="A1B2" />
              </div>
              <div>
                <label className="text-xs font-semibold">Localisation GPS</label>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => {
                    if (!navigator.geolocation) { toast.error('Géolocalisation indisponible'); return; }
                    navigator.geolocation.getCurrentPosition(
                      (pos) => setData(d => ({ ...d, lat: pos.coords.latitude, lng: pos.coords.longitude })),
                      () => toast.error('Impossible d\'obenir la position')
                    );
                  }}>📍 Capturer ma position</button>
                  {data.lat && data.lng && (
                    <span className="text-xs text-ink-600 self-center font-mono">
                      {data.lat.toFixed(5)}, {data.lng.toFixed(5)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-2 text-sm">
              <h3 className="font-bold mb-2">Récapitulatif</h3>
              <Row k="Code" v={<span className="font-mono">{selectedCode?.code || '—'}</span>} />
              <Row k="IP" v={<span className="font-mono">{calcIP(selectedCode?.code)}</span>} />
              <Row k="Nom" v={data.name || '—'} />
              <Row k="Téléphone" v={data.phone || '—'} />
              <Row k="MAC (4)" v={<span className="font-mono">{data.mac4 || '—'}</span>} />
              <Row k="GPS" v={data.lat && data.lng ? `${data.lat.toFixed(5)}, ${data.lng.toFixed(5)}` : '—'} />
              <Row k="Base" v={bases.find(b => b.id === data.baseId)?.name || '—'} />
            </div>
          )}
        </div>

        <div className="p-4 border-t flex justify-between gap-2 sticky bottom-0 bg-white">
          <button onClick={prev} disabled={step === 1} className="btn-ghost">← Précédent</button>
          {step < 5 ? (
            <button onClick={next} disabled={!canProceed(step, data)} className="btn-primary">Suivant →</button>
          ) : (
            <button onClick={submit} disabled={submitting} className="btn-success">
              {submitting ? 'Enregistrement…' : (wizard.edit ? 'Mettre à jour' : '✓ Valider')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between border-b border-ink-200 py-1.5">
    <span className="text-ink-500">{k}</span>
    <span className="font-semibold text-right">{v}</span>
  </div>
);

function canProceed(step, data) {
  if (step === 1) return Boolean(data.baseId && data.code);
  if (step === 2) return Boolean(data.name?.trim());
  if (step === 3) return Boolean(data.phone?.trim());
  if (step === 4) return Boolean(data.mac4 && data.lat && data.lng);
  return true;
}
