// Journal d'audit (Activities)
import {
  collection, addDoc, getDocs, query, where, orderBy, serverTimestamp, doc, updateDoc
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { db as localDB, markPending } from '../db';
import { ACTIVITY_TYPES } from '../utils/constants';
import { uid } from '../utils/helpers';

export const logActivity = async ({
  type, agencyId = null, userId, userName, target = null, before = null, after = null, description = '', meta = {}
}) => {
  const payload = {
    type, agencyId, userId, userName,
    target, before, after, description, meta,
    createdAt: serverTimestamp(),
    _localId: uid()
  };
  try {
    const ref = await addDoc(collection(db, 'activities'), payload);
    return ref.id;
  } catch (e) {
    // Hors ligne : on stocke localement, sync.js s'occupera de la reprise.
    await localDB.activities.put(markPending({ id: payload._localId, ...payload }));
    return payload._localId;
  }
};

export const fetchActivities = async (filters = {}) => {
  const conds = [];
  if (filters.agencyId) conds.push(where('agencyId', '==', filters.agencyId));
  if (filters.userId) conds.push(where('userId', '==', filters.userId));
  if (filters.type) conds.push(where('type', '==', filters.type));
  if (!filters.noOrder) conds.push(orderBy('createdAt', 'desc'));
  const q = conds.length ? query(collection(db, 'activities'), ...conds) : collection(db, 'activities');
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const ACTIVITY_LABELS = {
  create_client: 'Création client',
  update_client: 'Modification client',
  delete_client: 'Suppression client',
  create_fault: 'Signalement panne',
  resolve_fault: 'Résolution panne',
  stock_move: 'Mouvement de stock',
  role_change: 'Changement de rôle',
  base_close: 'Clôture base',
  base_reopen: 'Réouverture base',
  conflict_resolved: 'Conflit de synchronisation',
  restock_request: 'Demande d\'approvisionnement',
  restock_approved: 'Approvisionnement approuvé',
  restock_rejected: 'Approvisionnement refusé',
  session_open: 'Session d\'enregistrement ouverte',
  session_close: 'Session d\'enregistrement clôturée'
};

export const buildActivity = (type, extra = {}) => ({
  type,
  ...extra
});
