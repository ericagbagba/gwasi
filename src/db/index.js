// Dexie (IndexedDB) — cache offline-first Bit
import Dexie from 'dexie';

export const db = new Dexie('BitPWA');

db.version(1).stores({
  // Miroirs locaux des collections Firestore.
  // _pendingSync: 1 si modifications hors ligne non encore synchronisées
  // _localId: identifiant local (utile pour les conflits)
  agencies: 'id, name',
  users: 'uid, email, role, agencyId',
  bases: 'id, agencyId, name, _pendingSync',
  codes: 'id, baseId, code, status, _pendingSync, [baseId+status]',
  clients: 'id, agencyId, baseId, code, name, _pendingSync',
  faults: 'id, agencyId, baseId, clientId, status, _pendingSync',
  topologies: 'id, agencyId, baseId, _pendingSync',
  stocks: 'id, category, agencyId', // stocks centraux (agencyId=null) + agence
  restockRequests: 'id, agencyId, status, _pendingSync',
  sessions: 'id, baseId, status, _pendingSync',
  activities: 'id, agencyId, type, createdAt',
  conflicts: 'id, createdAt, resolved',
  notifications: 'id, agencyId, read, createdAt',
  meta: 'key' // clé/valeur (ex: lastSyncAt)
});

export const setMeta = async (key, value) => {
  await db.meta.put({ key, value });
};
export const getMeta = async (key) => {
  const r = await db.meta.get(key);
  return r?.value;
};

export const markPending = (obj) => ({ ...obj, _pendingSync: 1 });
export const markSynced = (obj) => {
  if (!obj) return obj;
  const { _pendingSync, ...rest } = obj;
  return rest;
};

export const pendingCount = async () => {
  const tables = ['bases', 'codes', 'clients', 'faults', 'topologies', 'restockRequests', 'sessions'];
  let total = 0;
  for (const t of tables) {
    total += await db[t].where('_pendingSync').equals(1).count();
  }
  return total;
};
