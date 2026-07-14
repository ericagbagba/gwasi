// Service principal de données — Firestore + cache Dexie
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, serverTimestamp, setDoc, onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { db as localDB, markPending, markSynced } from '../db';
import { uid } from '../utils/helpers';

// ---------- Generic helpers ----------
const COLLECTIONS = ['agencies', 'users', 'bases', 'codes', 'clients', 'faults', 'topologies', 'stocks', 'agencyStocks', 'restockRequests', 'sessions', 'notifications'];

export const fetchAll = async (coll, filters = {}) => {
  const conds = [];
  if (filters.agencyId) conds.push(where('agencyId', '==', filters.agencyId));
  if (filters.baseId) conds.push(where('baseId', '==', filters.baseId));
  if (filters.status) conds.push(where('status', '==', filters.status));
  if (filters.userId) conds.push(where('userId', '==', filters.userId));
  const q = conds.length
    ? query(collection(db, coll), ...conds)
    : collection(db, coll);
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

// ---------- Agencies ----------
export const createAgency = async (data, user) => {
  const ref = await addDoc(collection(db, 'agencies'), {
    ...data, createdAt: serverTimestamp(), createdBy: user.uid
  });
  return ref.id;
};
export const updateAgency = async (id, data) => updateDoc(doc(db, 'agencies', id), data);
export const deleteAgency = async (id) => deleteDoc(doc(db, 'agencies', id));
export const subscribeAgencies = (cb) =>
  onSnapshot(collection(db, 'agencies'), (s) => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));

// ---------- Users ----------
export const fetchUser = async (uid_) => {
  const snap = await getDoc(doc(db, 'users', uid_));
  return snap.exists() ? { uid: uid_, ...snap.data() } : null;
};
export const fetchUsers = async () => {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(d => ({ uid: d.id, ...d.data() }));
};
export const updateUser = async (uid_, data) => updateDoc(doc(db, 'users', uid_), data);
export const createUserProfile = async (uid_, data) =>
  setDoc(doc(db, 'users', uid_), { ...data, createdAt: serverTimestamp() });

// ---------- Bases ----------
export const createBase = async (data) => {
  const ref = await addDoc(collection(db, 'bases'), { ...data, createdAt: serverTimestamp() });
  return ref.id;
};
export const updateBase = async (id, data) => updateDoc(doc(db, 'bases', id), data);

// ---------- Codes (pool) ----------
export const createCode = async (data) => {
  // Tente en ligne, sinon en local
  try {
    const ref = await addDoc(collection(db, 'codes'), {
      ...data, createdAt: serverTimestamp()
    });
    return { id: ref.id, ...data, _offline: false };
  } catch (e) {
    const localId = uid();
    await localDB.codes.put(markPending({ id: localId, ...data, createdAt: Date.now() }));
    return { id: localId, ...data, _offline: true };
  }
};

export const createCodeBatch = async (codes, baseId, agencyId) => {
  // Batch : addDoc en parallèle
  const promises = codes.map(code => createCode({
    code, baseId, agencyId, status: 'disponible', assignedClientId: null
  }));
  return Promise.all(promises);
};

export const updateCode = async (id, data) => updateDoc(doc(db, 'codes', id), data);

// ---------- Clients ----------
export const createClient = async (data) => {
  const ref = await addDoc(collection(db, 'clients'), {
    ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  return ref.id;
};
export const updateClient = async (id, data) =>
  updateDoc(doc(db, 'clients', id), { ...data, updatedAt: serverTimestamp() });
export const deleteClient = async (id) => deleteDoc(doc(db, 'clients', id));

// ---------- Faults ----------
export const createFault = async (data) => {
  const ref = await addDoc(collection(db, 'faults'), {
    ...data, status: 'open', createdAt: serverTimestamp()
  });
  return ref.id;
};
export const updateFault = async (id, data) =>
  updateDoc(doc(db, 'faults', id), { ...data, updatedAt: serverTimestamp() });
export const deleteFault = async (id) => deleteDoc(doc(db, 'faults', id));

// ---------- Topologies ----------
export const createTopology = async (data) => {
  const ref = await addDoc(collection(db, 'topologies'), { ...data, createdAt: serverTimestamp() });
  return ref.id;
};
export const updateTopology = async (id, data) => updateDoc(doc(db, 'topologies', id), data);
export const deleteTopology = async (id) => deleteDoc(doc(db, 'topologies', id));

// ---------- Stocks ----------
export const fetchStocks = async () => {
  const snap = await getDocs(collection(db, 'stocks'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};
export const fetchAgencyStocks = async (agencyId) => {
  const q = query(collection(db, 'agencyStocks'), where('agencyId', '==', agencyId));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

// ---------- Sessions ----------
export const createSession = async (data) => {
  const ref = await addDoc(collection(db, 'sessions'), { ...data, createdAt: serverTimestamp() });
  return ref.id;
};
export const updateSession = async (id, data) => updateDoc(doc(db, 'sessions', id), data);

// ---------- Notifications ----------
export const pushNotification = async (data) => {
  const ref = await addDoc(collection(db, 'notifications'), {
    ...data, createdAt: serverTimestamp(), read: false
  });
  return ref.id;
};
export const markNotificationRead = async (id) =>
  updateDoc(doc(db, 'notifications', id), { read: true });
