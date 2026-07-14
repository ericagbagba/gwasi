import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { fetchAll } from '../services/dataService';
import Loading from '../components/UI/Loading';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  LineChart, Line
} from 'recharts';
import { FAULT_STATUS, FAULT_STATUS_LABELS } from '../utils/constants';
import { timeAgo } from '../utils/helpers';
import { canViewDashboard } from '../utils/roles';

const startOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

export default function DashboardPage() {
  const { profile } = useAuth();
  const [faults, setFaults] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [f, c] = await Promise.all([fetchAll('faults'), fetchAll('clients')]);
        setFaults(f); setClients(c);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (!canViewDashboard(profile)) {
    return <NoStatsView faults={faults} clients={clients} />;
  }

  if (loading) return <Loading />;

  // --- Statistiques mensuelles ---
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

  const inMonth = (ts, m, y) => {
    if (!ts) return false;
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.getMonth() === m && d.getFullYear() === y;
  };

  const cur = faults.filter(f => inMonth(f.createdAt, currentMonth, currentYear));
  const prev = faults.filter(f => inMonth(f.createdAt, prevMonth, prevYear));
  const variation = prev.length === 0 ? null :
    Math.round(((cur.length - prev.length) / prev.length) * 100);

  // --- Hebdomadaire (4 dernières semaines) ---
  const weekly = [];
  for (let w = 3; w >= 0; w--) {
    const start = daysAgo((w + 1) * 7);
    const end = daysAgo(w * 7);
    const count = faults.filter(f => {
      const d = f.createdAt?.toDate ? f.createdAt.toDate() : new Date(f.createdAt);
      return d >= start && d < end;
    }).length;
    weekly.push({ name: `S${4 - w}`, pannes: count });
  }

  // --- Cumul quotidien (mois en cours vs précédent) ---
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const cumul = [];
  let curCumul = 0, prevCumul = 0;
  for (let day = 1; day <= daysInMonth; day++) {
    const dayStart = new Date(currentYear, currentMonth, day);
    const dayEnd = new Date(currentYear, currentMonth, day + 1);
    curCumul += cur.filter(f => {
      const d = f.createdAt?.toDate ? f.createdAt.toDate() : new Date(f.createdAt);
      return d >= dayStart && d < dayEnd;
    }).length;
    prevCumul += prev.filter(f => {
      const d = f.createdAt?.toDate ? f.createdAt.toDate() : new Date(f.createdAt);
      const dd = new Date(d); dd.setMonth(dd.getMonth() + 1);
      return dd >= dayStart && dd < dayEnd;
    }).length;
    if (day <= Math.min(daysInMonth, now.getDate())) {
      cumul.push({ day, actuel: curCumul, precedent: prevCumul });
    }
  }

  // --- Ouvertes & ancienneté ---
  const open = faults.filter(f => f.status === FAULT_STATUS.OPEN || f.status === FAULT_STATUS.IN_PROGRESS);
  const now_ = Date.now();
  const buckets = { '>24h': 0, '>48h': 0, '>7j': 0 };
  open.forEach(f => {
    const d = f.createdAt?.toDate ? f.createdAt.toDate() : new Date(f.createdAt);
    const h = (now_ - d.getTime()) / 3600000;
    if (h > 168) buckets['>7j']++;
    else if (h > 48) buckets['>48h']++;
    else if (h > 24) buckets['>24h']++;
  });

  // --- Temps moyen de résolution ---
  const resolved = faults.filter(f => f.status === FAULT_STATUS.RESOLVED);
  let avgMin = 0;
  if (resolved.length > 0) {
    const total = resolved.reduce((acc, f) => {
      const c = f.createdAt?.toDate ? f.createdAt.toDate() : new Date(f.createdAt);
      const r = f.resolvedAt?.toDate ? f.resolvedAt.toDate() : new Date(f.resolvedAt);
      return acc + (r - c);
    }, 0);
    avgMin = total / resolved.length / 60000;
  }
  const resolutionRate = faults.length > 0
    ? Math.round((resolved.length / faults.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Tableau de bord</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Pannes ce mois" value={cur.length} sub={variation !== null ? `${variation >= 0 ? '+' : ''}${variation}% vs précédent` : 'Pas de comparatif'} subColor={variation > 0 ? 'text-red-600' : 'text-emerald-600'} />
        <StatCard label="Pannes ouvertes" value={open.length} sub={`${buckets['>24h']} >24h · ${buckets['>7j']} >7j`} />
        <StatCard label="Temps moyen résolution" value={avgMin < 60 ? `${Math.round(avgMin)} min` : `${(avgMin / 60).toFixed(1)} h`} />
        <StatCard label="Taux de résolution" value={`${resolutionRate}%`} sub={`${resolved.length}/${faults.length} résolues`} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartCard title="Pannes — 4 dernières semaines">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="pannes" fill="#0284c7" radius={[6,6,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Cumul quotidien vs mois précédent">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={cumul}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="actuel" stroke="#0284c7" strokeWidth={2} />
              <Line type="monotone" dataKey="precedent" stroke="#94a3b8" strokeDasharray="4 4" />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Ancienneté des pannes ouvertes">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={Object.entries(buckets).map(([k,v]) => ({ name: k, count: v }))}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill="#f59e0b" radius={[6,6,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="card">
        <h2 className="font-bold mb-2">Pannes récentes</h2>
        {faults.length === 0 ? (
          <div className="text-sm text-ink-500 italic">Aucune panne enregistrée.</div>
        ) : (
          <div className="space-y-1">
            {faults.slice(0, 5).map(f => (
              <div key={f.id} className="flex items-center justify-between border-b border-ink-200 py-2 last:border-0">
                <div>
                  <div className="font-semibold text-sm">{f.clientName || 'Client'} — {f.motif?.slice(0, 50) || '—'}</div>
                  <div className="text-xs text-ink-500">{timeAgo(f.createdAt)} · signalé par {f.reportedByName || '—'}</div>
                </div>
                <span className={FAULT_STATUS_LABELS[f.status] ? `badge ${f.status === 'open' ? 'badge-red' : f.status === 'in_progress' ? 'badge-yellow' : 'badge-green'}` : 'badge-gray'}>
                  {FAULT_STATUS_LABELS[f.status] || f.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const StatCard = ({ label, value, sub, subColor = 'text-ink-500' }) => (
  <div className="card">
    <div className="text-xs text-ink-500 uppercase tracking-wide">{label}</div>
    <div className="text-2xl font-bold mt-1">{value}</div>
    {sub && <div className={`text-xs mt-1 ${subColor}`}>{sub}</div>}
  </div>
);

const ChartCard = ({ title, children }) => (
  <div className="card">
    <h2 className="font-bold mb-2 text-sm">{title}</h2>
    {children}
  </div>
);

const NoStatsView = ({ faults, clients }) => (
  <div className="space-y-3">
    <h1 className="text-2xl font-bold">Bienvenue 👋</h1>
    <div className="grid grid-cols-2 gap-3">
      <div className="card">
        <div className="text-xs text-ink-500">Pannes ouvertes</div>
        <div className="text-2xl font-bold">
          {faults.filter(f => f.status === 'open' || f.status === 'in_progress').length}
        </div>
      </div>
      <div className="card">
        <div className="text-xs text-ink-500">Clients enregistrés</div>
        <div className="text-2xl font-bold">{clients.length}</div>
      </div>
    </div>
  </div>
);
