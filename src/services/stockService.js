// Service Stock — transactions Firestore atomiques
// Crédit/débit simultané entre Stock central et Stock Agence, protégé par firestore.rules.
import {
  doc, getDoc, runTransaction, serverTimestamp, addDoc, collection
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { logActivity } from './activities';
import { ACTIVITY_TYPES, STOCK_CATEGORIES, RESTOCK_STATUS } from '../utils/constants';
import { uid } from '../utils/helpers';

const stockRef = (category) => doc(db, 'stocks', category);
const agencyStockRef = (agencyId, category) =>
  doc(db, 'agencyStocks', `${agencyId}_${category}`);

export const getStockSnapshot = async (category) => {
  const snap = await getDoc(stockRef(category));
  return snap.exists() ? snap.data() : { category, quantity: 0, minThreshold: 0 };
};

export const getAgencyStockSnapshot = async (agencyId, category) => {
  const snap = await getDoc(agencyStockRef(agencyId, category));
  return snap.exists()
    ? snap.data()
    : { agencyId, category, quantity: 0, minThreshold: 0 };
};

export const listStockCategories = () => STOCK_CATEGORIES;

// ---------- Restock (approbation = transaction atomique) ----------
export const approveRestock = async (request, approver) => {
  const reqRef = doc(db, 'restockRequests', request.id);
  const centralRef = stockRef(request.category);
  const agRef = agencyStockRef(request.agencyId, request.category);

  await runTransaction(db, async (tx) => {
    const req = await tx.get(reqRef);
    if (!req.exists()) throw new Error('Demande introuvable');
    if (req.data().status !== RESTOCK_STATUS.PENDING) {
      throw new Error('Demande déjà traitée');
    }
    const central = await tx.get(centralRef);
    const centralQty = central.exists() ? (central.data().quantity || 0) : 0;
    if (centralQty < request.quantity) {
      throw new Error(`Stock central insuffisant (${centralQty} dispo)`);
    }
    const ag = await tx.get(agRef);
    const agQty = ag.exists() ? (ag.data().quantity || 0) : 0;
    const agThreshold = ag.exists() ? (ag.data().minThreshold || 0) : 0;

    tx.set(centralRef, {
      category: request.category,
      quantity: centralQty - request.quantity,
      minThreshold: central.exists() ? (central.data().minThreshold || 0) : 0,
      updatedAt: serverTimestamp()
    }, { merge: true });

    tx.set(agRef, {
      agencyId: request.agencyId,
      category: request.category,
      quantity: agQty + request.quantity,
      minThreshold: agThreshold,
      updatedAt: serverTimestamp()
    }, { merge: true });

    tx.update(reqRef, {
      status: RESTOCK_STATUS.APPROVED,
      approvedBy: approver.uid,
      approvedByName: approver.displayName || approver.email,
      approvedAt: serverTimestamp()
    });
  });

  await logActivity({
    type: ACTIVITY_TYPES.RESTOCK_APPROVED,
    agencyId: request.agencyId,
    userId: approver.uid,
    userName: approver.displayName || approver.email,
    description: `Approbation: ${request.quantity}× ${request.category} → agence ${request.agencyId}`,
    target: request.id
  });
};

export const rejectRestock = async (request, approver, reason = '') => {
  const reqRef = doc(db, 'restockRequests', request.id);
  await runTransaction(db, async (tx) => {
    const req = await tx.get(reqRef);
    if (!req.exists()) throw new Error('Demande introuvable');
    if (req.data().status !== RESTOCK_STATUS.PENDING) {
      throw new Error('Demande déjà traitée');
    }
    tx.update(reqRef, {
      status: RESTOCK_STATUS.REJECTED,
      approvedBy: approver.uid,
      approvedByName: approver.displayName || approver.email,
      rejectionReason: reason,
      approvedAt: serverTimestamp()
    });
  });
  await logActivity({
    type: ACTIVITY_TYPES.RESTOCK_REJECTED,
    agencyId: request.agencyId,
    userId: approver.uid,
    userName: approver.displayName || approver.email,
    description: `Refus: ${request.quantity}× ${request.category} (${reason || 'sans motif'})`,
    target: request.id
  });
};

// ---------- Consommation (résolution de panne) ----------
// Débite le stock agence de la quantité consommée.
export const consumeAgencyStock = async ({ agencyId, category, quantity, faultId, user }) => {
  if (quantity <= 0) return;
  const agRef = agencyStockRef(agencyId, category);
  await runTransaction(db, async (tx) => {
    const ag = await tx.get(agRef);
    const agQty = ag.exists() ? (ag.data().quantity || 0) : 0;
    if (agQty < quantity) {
      throw new Error(`Stock agence insuffisant (${agQty} dispo)`);
    }
    tx.set(agRef, {
      agencyId, category,
      quantity: agQty - quantity,
      minThreshold: ag.exists() ? (ag.data().minThreshold || 0) : 0,
      updatedAt: serverTimestamp()
    }, { merge: true });
  });
  await logActivity({
    type: ACTIVITY_TYPES.STOCK_MOVE,
    agencyId,
    userId: user.uid,
    userName: user.displayName || user.email,
    description: `Consommation: ${quantity}× ${category} (panne ${faultId})`,
    target: faultId,
    after: { agencyId, category, quantity: -quantity }
  });
};

// ---------- Création d'une demande ----------
export const createRestockRequest = async ({ agencyId, category, quantity, motif, user }) => {
  if (!motif || !motif.trim()) {
    throw new Error('Le motif est obligatoire pour toute demande d\'approvisionnement.');
  }
  const ref = await addDoc(collection(db, 'restockRequests'), {
    agencyId, category, quantity: Number(quantity), motif: motif.trim(),
    status: RESTOCK_STATUS.PENDING,
    requestedBy: user.uid,
    requestedByName: user.displayName || user.email,
    createdAt: serverTimestamp()
  });
  await logActivity({
    type: ACTIVITY_TYPES.RESTOCK_REQUEST,
    agencyId,
    userId: user.uid,
    userName: user.displayName || user.email,
    description: `Demande: ${quantity}× ${category} — ${motif}`,
    target: ref.id
  });
  return ref.id;
};

// ---------- Init (admin) : créer les catégories de stock central si absentes ----------
export const ensureCentralStocks = async () => {
  for (const c of STOCK_CATEGORIES) {
    const ref = stockRef(c.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await ref.set({ category: c.id, quantity: 0, minThreshold: 0, updatedAt: serverTimestamp() });
    }
  }
};
