import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchUsers, updateUser, fetchAll } from '../services/dataService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { ROLES, ROLE_LABELS, ROLE_LABEL, roleBadge } from '../utils/roles';
import { canManageRoles } from '../utils/roles';
import { logActivity } from '../services/activities';
import { ACTIVITY_TYPES } from '../utils/constants';
import { formatDate } from '../utils/helpers';

export default function UsersPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const [u, a] = await Promise.all([fetchUsers(), fetchAll('agencies')]);
      setUsers(u); setAgencies(a);
    } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  if (!canManageRoles(profile)) {
    return <div className="card text-center text-ink-500">Accès réservé aux directeurs.</div>;
  }
  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Utilisateurs</h1>
      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Email</th>
              <th>Nom</th>
              <th>Rôle</th>
              <th>Agence</th>
              <th>Créé</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && <tr><td colSpan={6} className="text-center text-ink-500 py-4">Aucun utilisateur.</td></tr>}
            {users.map(u => (
              <tr key={u.uid}>
                <td className="font-mono text-xs">{u.email}</td>
                <td>{u.displayName || '—'}</td>
                <td>
                  {u.role
                    ? <span className={roleBadge(u.role)}>{ROLE_LABEL(u.role)}</span>
                    : <span className="badge-yellow">⏳ En attente</span>}
                </td>
                <td className="text-xs">{agencies.find(a => a.id === u.agencyId)?.name || '—'}</td>
                <td className="text-xs text-ink-500">{formatDate(u.createdAt)}</td>
                <td>
                  <button onClick={() => setEditing(u)} className="text-xs px-2 py-1 rounded bg-ink-200 hover:bg-ink-300">
                    {u.role ? 'Modifier' : '⚡ Attribuer rôle'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <UserEditor
          user={editing}
          agencies={agencies}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); refresh(); }}
        />
      )}
    </div>
  );
}

function UserEditor({ user, agencies, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ role: user.role || '', agencyId: user.agencyId || '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateUser(user.uid, {
        role: form.role || null,
        agencyId: form.agencyId || null
      });
      await logActivity({
        type: ACTIVITY_TYPES.ROLE_CHANGE,
        agencyId: form.agencyId,
        userId: 'admin',
        userName: 'Directeur',
        description: `${user.email} → ${ROLE_LABEL(form.role) || 'sans rôle'}${form.agencyId ? ` (${agencies.find(a => a.id === form.agencyId)?.name})` : ''}`,
        target: user.uid
      });
      toast.success('Utilisateur mis à jour');
      onDone();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-md shadow-elev">
        <div className="p-4 border-b font-bold">Attribuer rôle — {user.email}</div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold">Rôle</label>
            <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              <option value="">— Aucun (en attente) —</option>
              {Object.values(ROLES).map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold">Agence</label>
            <select className="input" value={form.agencyId} onChange={e => setForm(f => ({ ...f, agencyId: e.target.value }))}>
              <option value="">— Aucune —</option>
              {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <p className="text-xs text-ink-500 mt-1">Directeur et contrôleur n'ont pas besoin d'être rattachés à une agence.</p>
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
