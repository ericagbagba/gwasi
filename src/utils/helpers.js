// Helpers utilitaires Bit
import { NETWORK_PREFIX } from './constants';

export const formatDate = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
};

export const formatDateShort = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('fr-FR');
};

export const timeAgo = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return 'à l\'instant';
  const m = Math.floor(seconds / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const days = Math.floor(h / 24);
  if (days < 7) return `il y a ${days} j`;
  return formatDateShort(d);
};

export const calcIP = (codeOrNumber) => {
  // Pour un code alphanumérique, on utilise son index numérique (suffixe numérique)
  const numeric = extractNumericSuffix(codeOrNumber);
  return `${NETWORK_PREFIX}${numeric}`;
};

const extractNumericSuffix = (s) => {
  const m = String(s).match(/(\d+)$/);
  return m ? m[1] : '0';
};

export const mapsLink = (lat, lng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

export const cls = (...args) => args.filter(Boolean).join(' ');

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const isOnline = () => typeof navigator !== 'undefined' ? navigator.onLine : true;

export const diffObjects = (a = {}, b = {}) => {
  const changes = {};
  Object.keys({ ...a, ...b }).forEach(k => {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
      changes[k] = { before: a[k], after: b[k] };
    }
  });
  return changes;
};

export const pickChangedFields = (local, remote) => {
  const changed = {};
  Object.keys(local).forEach(k => {
    if (JSON.stringify(local[k]) !== JSON.stringify(remote[k])) {
      changed[k] = local[k];
    }
  });
  return changed;
};
