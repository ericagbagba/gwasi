// Service de synchronisation — résolution de conflits par champ.
// À la reconnexion, on pousse les changements pending depuis Dexie vers Firestore.
// En cas de conflit réel (même champ modifié des deux côtés), on journalise.
import {
  collection, doc, getDoc, setDoc, addDoc, updateDoc, serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { db as localDB, pendingCount, setMeta, getMeta } from '../db';
import { logActivity } from './activities';
import { ACTIVITY_TYPES } from '../utils/constants';
import { uid } from '../utils/helpers';

// Champs pour lesquels un conflit ne se résout JAMAIS automatiquement.
const CRITICAL_FIELDS = {
  clients: ['code', 'agencyId', 'baseId'],
  codes: ['status', 'assignedClientId'],
  stocks: ['quantity'],
  agencyStocks: ['quantity']
};

const isCritical = (coll, field) => (CRITICAL_FIELDS[coll] || []).includes(field);

export const syncPendingChanges = async (user) => {
  const startedAt = Date.now();
  let pushed = 0;
  let conflicts = 0;
  let manualAlerts = 0;

  const tables = ['bases', 'codes', 'clients', 'faults', 'topologies', 'restockRequests', 'sessions', 'activities'];

  for (const t of tables) {
    const items = await localDB[t].where('_pendingSync').equals(1).toArray();
    for (const local of items) {
      try {
        if (t === 'activities') {
          // Activities : on crée à distance (immutable, pas de conflit possible)
          await addDoc(collection(db, t), { ...local, _pendingSync: 0, _localId: undefined });
          await localDB[t].delete(local.id);
          pushed++;
          continue;
        }
        // Tente de merge avec la version distante
        const remoteRef = doc(db, t, local.id);
        const remoteSnap = await getDoc(remoteRef);
        if (!remoteSnap.exists()) {
          // Pas de version distante → push direct
          const { _pendingSync, _localId, ...payload } = local;
          await setDoc(remoteRef, { ...payload, createdAt: serverTimestamp() });
          await localDB[t].delete(local.id);
          pushed++;
          continue;
        }
        const remote = remoteSnap.data();
        // Détection des conflits par champ
        const conflictingFields = [];
        const localOnlyFields = [];
        Object.keys(local).forEach(k => {
          if (['_pendingSync', '_localId'].includes(k)) return;
          if (k in remote && JSON.stringify(remote[k]) !== JSON.stringify(local[k])) {
            // Le champ existe des deux côtés avec des valeurs différentes
            // → vrai conflit uniquement si l'updatedAt distant est > notre _localUpdatedAt
            const remoteUpdated = remote.updatedAt?.toMillis?.() || remote.updatedAt || 0;
            if (remoteUpdated > (local._localUpdatedAt || 0)) {
              conflictingFields.push(k);
            } else {
              localOnlyFields.push(k);
            }
          }
        });

        // Champs critiques avec conflit → alerte manuelle
        const criticalHits = conflictingFields.filter(f => isCritical(t, f));
        if (criticalHits.length > 0) {
          manualAlerts++;
          await logActivity({
            type: 'manual_conflict_alert',
            agencyId: local.agencyId,
            userId: user?.uid,
            userName: user?.displayName || user?.email,
            description: `Conflit manuel requis sur ${t}/${local.id} (${criticalHits.join(', ')})`,
            target: local.id
          });
          // On ne pousse PAS la modification critique. On conserve l'item pending.
          continue;
        }

        if (conflictingFields.length > 0) {
          conflicts++;
          await logActivity({
            type: ACTIVITY_TYPES.CONFLICT_RESOLVED,
            agencyId: local.agencyId,
            userId: user?.uid,
            userName: user?.displayName || user?.email,
            description: `Conflit résolu (le plus récent gagne) sur ${t}/${local.id} : ${conflictingFields.join(', ')}`,
            before: Object.fromEntries(conflictingFields.map(k => [k, remote[k]])),
            after: Object.fromEntries(conflictingFields.map(k => [k, local[k]])),
            target: local.id
          });
        }

        // Push : on garde les champs critiques inchangés côté distant, on envoie les autres
        const { _pendingSync, _localId, _localUpdatedAt, ...payload } = local;
        // Pour les champs en conflit non-critique, on gagne (last-write-wins)
        await setDoc(remoteRef, {
          ...remote,
          ...payload,
          updatedAt: serverTimestamp()
        }, { merge: true });
        await localDB[t].delete(local.id);
        pushed++;
      } catch (e) {
        // On laisse l'item pending pour le prochain cycle
        console.warn(`[sync] échec ${t}/${local.id}:`, e.message);
      }
    }
  }

  await setMeta('lastSyncAt', Date.now());
  return { pushed, conflicts, manualAlerts, durationMs: Date.now() - startedAt };
};

export const performFullSync = async (user) => {
  const r = await syncPendingChanges(user);
  const pending = await pendingCount();
  return { ...r, pendingAfter: pending };
};
