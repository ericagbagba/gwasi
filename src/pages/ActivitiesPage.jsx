import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchActivities, ACTIVITY_LABELS } from '../services/activities';
import { fetchAll } from '../services/dataService';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';
import { canViewDashboard } from '../utils/roles';
import { formatDate, diffObjects, cls } from '../utils/helpers';
import { ACTIVITY_TYPES } from '../utils/constants';

export default function ActivitiesPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [activities, setActivities] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ agencyId: '', type: '', userId: '' });

  const refresh = async () => {
    setLoading(true);
    try {
      const f = {};
      if (filters.agencyId) f.agencyId = filters.agencyId;
      if (filters.userId) f.userId = filters.userId;
      if (filters.type) f.type = filters.type;
      const [a, ag, u] = await Promise.all([
        fetchActivities(f),
        fetchAll('agencies'),
        fetchAll('users')
      ]);
      setActivities(a);
      setAgencies(ag);
      setUsers(u);
    } catch (e) { toast.error('Erreur de chargement'); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, [filters.agencyId, filters.userId, filters.type]);

  if (!canViewDashboard(profile)) {
    return <div className="card text-center text-ink-500">Accès réservé aux directeurs/contrôleurs.</div>;
  }
  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Journal d'audit</h1>

      <div className="card grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-semibold">Agence</label>
          <select className="input" value={filters.agencyId} onChange={e => setFilters(f => ({ ...f, agencyId: e.target.value }))}>
            <option value="">Toutes</option>
            {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold">Type d'action</label>
          <select className="input" value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
            <option value="">Tous</option>
            {Object.values(ACTIVITY_TYPES).map(t => <option key={t} value={t}>{ACTIVITY_LABELS[t] || t}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold">Utilisateur</label>
          <select className="input" value={filters.userId} onChange={e => setFilters(f => ({ ...f, userId: e.target.value }))}>
            <option value="">Tous</option>
            {users.map(u => <option key={u.uid} value={u.uid}>{u.email}</option>)}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {activities.length === 0 && <div className="card text-center text-ink-500 py-6">Aucune activité.</div>}
        {activities.map(a => {
          const changes = a.before && a.after ? diffObjects(a.before, a.after) : null;
          return (
            <div key={a.id} className="card">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <span className="badge-blue">{ACTIVITY_LABELS[a.type] || a.type}</span>
                  <span className="ml-2 text-sm font-semibold">{a.description || a.type}</span>
                </div>
                <div className="text-xs text-ink-500">
                  {a.userName} · {formatDate(a.createdAt)}
                </div>
              </div>
              {changes && Object.keys(changes).length > 0 && (
                <details className="mt-2">
                  <summary className="text-xs text-brand-600 cursor-pointer">Voir les changements ({Object.keys(changes).length})</summary>
                  <div className="mt-2 space-y-1 text-xs">
                    {Object.entries(changes).map(([k, v]) => (
                      <div key={k} className="border-l-2 border-ink-300 pl-2">
                        <div className="font-mono text-ink-700">{k}</div>
                        <div className="text-red-600 line-through">- {JSON.stringify(v.before)}</div>
                        <div className="text-emerald-600">+ {JSON.stringify(v.after)}</div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
