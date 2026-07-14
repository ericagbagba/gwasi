import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { fetchAll, createFault, pushNotification } from '../services/dataService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { isControleur, isDirector } from '../utils/roles';
import { logActivity } from '../services/activities';
import { ACTIVITY_TYPES } from '../utils/constants';

export default function FaultFormPage() {
  const { profile } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [agencies, setAgencies] = useState([]);
  const [bases, setBases] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [agencyId, setAgencyId] = useState(profile.agencyId);
  const [baseId, setBaseId] = useState(null);
  const [clientId, setClientId] = useState(null);
  const [motif, setMotif] = useState('');
  const [divergence, setDivergence] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [a, b, c] = await Promise.all([fetchAll('agencies'), fetchAll('bases'), fetchAll('clients')]);
        setAgencies(a); setBases(b); setClients(c);
      } finally { setLoading(false); }
    })();
  }, []);

  const isAdminRole = isDirector(profile) || isControleur(profile);

  // Pour admin : démarre à l'agence. Pour staff : l'agence est imposée.
  useEffect(() => {
    if (!isAdminRole && profile.agencyId) {
      setAgencyId(profile.agencyId);
    }
  }, [isAdminRole, profile.agencyId]);

  if (loading) return <Loading />;

  const filteredBases = bases.filter(b => !agencyId || b.agencyId === agencyId);
  const filteredClients = clients.filter(c => c.baseId === baseId);

  const submit = async () => {
    if (!motif.trim()) { toast.error('Le motif est obligatoire'); return; }
    setBusy(true);
    try {
      const client = clients.find(c => c.id === clientId);
      const faultId = await createFault({
        agencyId, baseId, clientId,
        clientCode: client?.code,
        clientName: client?.name,
        motif: motif.trim(),
        divergence: divergence.trim() || null,
        reportedBy: profile.uid,
        reportedByName: profile.displayName || profile.email,
        status: 'open'
      });
      // Notifier tous les membres de l'agence (reproducteur de l'effet groupe WhatsApp)
      try {
        await pushNotification({
          agencyId,
          type: 'fault',
          title: `Panne signalée — ${client?.name || 'client'}`,
          message: motif.slice(0, 100),
          faultId,
          severity: 'high'
        });
      } catch {}
      await logActivity({
        type: ACTIVITY_TYPES.CREATE_FAULT,
        agencyId,
        userId: profile.uid, userName: profile.displayName || profile.email,
        description: `Panne signalée sur ${client?.name} (${client?.code}) — ${motif}`,
        target: faultId
      });
      toast.success('Panne signalée — notification envoyée à l\'agence');
      nav('/faults');
    } catch (e) {
      toast.error(e.message || 'Erreur');
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Signaler une panne</h1>

      <div className="card space-y-3">
        {isAdminRole && (
          <div>
            <label className="text-xs font-semibold">1. Agence</label>
            <select className="input" value={agencyId || ''} onChange={e => { setAgencyId(e.target.value); setBaseId(null); setClientId(null); }}>
              <option value="">— Choisir —</option>
              {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold">{isAdminRole ? '2' : '1'}. Base</label>
          <select className="input" value={baseId || ''} onChange={e => { setBaseId(e.target.value); setClientId(null); }} disabled={!agencyId}>
            <option value="">— Choisir —</option>
            {filteredBases.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold">{isAdminRole ? '3' : '2'}. Client</label>
          {baseId ? (
            filteredClients.length === 0 ? (
              <div className="text-sm text-ink-500 italic">Aucun client sur cette base.</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
                {filteredClients.map(c => (
                  <button key={c.id} type="button"
                    onClick={() => setClientId(c.id)}
                    className={`p-2 rounded-lg border text-left text-sm ${clientId === c.id ? 'bg-brand-600 text-white border-brand-700' : 'bg-white border-ink-300 hover:border-brand-500'}`}>
                    <div className="font-mono text-xs">{c.code}</div>
                    <div className="font-semibold truncate">{c.name}</div>
                  </button>
                ))}
              </div>
            )
          ) : <div className="text-xs text-ink-400">Sélectionnez d'abord une base.</div>}
        </div>

        <div>
          <label className="text-xs font-semibold">{isAdminRole ? '4' : '3'}. Motif <span className="text-red-600">*</span></label>
          <textarea className="input" rows={3} value={motif} onChange={e => setMotif(e.target.value)}
            placeholder="Ex: Plus de connexion depuis ce matin, voyant éteint" required />
        </div>

        <div>
          <label className="text-xs font-semibold">Divergence appelant (optionnel)</label>
          <input className="input" value={divergence} onChange={e => setDivergence(e.target.value)}
            placeholder="Ex: Le voisin appelle pour la maison du code X7K2P" />
          <p className="text-xs text-ink-500 mt-1">Si la personne qui signale n'est pas le client enregistré, notez-le ici (sans modifier la fiche client).</p>
        </div>

        <button onClick={submit} disabled={!clientId || !motif.trim() || busy} className="btn-primary w-full">
          {busy ? 'Envoi…' : '🚨 Signaler la panne'}
        </button>
      </div>
    </div>
  );
}
