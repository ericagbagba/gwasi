// Gestion du pool de codes par base
import {
  doc, getDoc, getDocs, query, where, runTransaction, serverTimestamp, addDoc, collection, updateDoc
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { generateCodeBatch, isValidCode, numericSuffix } from '../utils/codeGenerator';
import { CODE_STATUS, ACTIVITY_TYPES } from '../utils/constants';
import { logActivity } from './activities';

// --- Création d'une base + génération/import des codes ---

export const createBaseWithCodes = async ({
  name, agencyId, mikrotikHost, mikrotikUser, mikrotikPass, mikrotikPort = 8728,
  mode, // 'auto' | 'import'
  count = 0,         // pour mode = 'auto'
  codesToImport = [], // pour mode = 'import'
  user
}) => {
  // 1) Crée la base
  const baseRef = await addDoc(collection(db, 'bases'), {
    name, agencyId,
    mikrotik: { host: mikrotikHost, user: mikrotikUser, pass: mikrotikPass, port: mikrotikPort },
    sessionOpen: false, sessionClosed: false, currentSessionId: null,
    codeMode: mode,
    createdAt: serverTimestamp(),
    createdBy: user.uid
  });
  const baseId = baseRef.id;

  // 2) Génère ou importe les codes
  let codes = [];
  if (mode === 'auto') {
    codes = generateCodeBatch(Math.max(1, count), 5);
  } else {
    codes = codesToImport.map(c => String(c).toUpperCase().trim()).filter(isValidCode);
    if (codes.length === 0) throw new Error('Aucun code valide à importer.');
    // Dédoublonnage
    codes = Array.from(new Set(codes));
  }

  // 3) Batch create des codes
  const batch = codes.map(code => addDoc(collection(db, 'codes'), {
    code, baseId, agencyId,
    status: CODE_STATUS.AVAILABLE,
    assignedClientId: null,
    createdAt: serverTimestamp()
  }));
  await Promise.all(batch);

  return { baseId, count: codes.length };
};

export const extendPool = async (baseId, agencyId, count, user) => {
  const codes = generateCodeBatch(Math.max(1, count), 5);
  await Promise.all(codes.map(code => addDoc(collection(db, 'codes'), {
    code, baseId, agencyId,
    status: CODE_STATUS.AVAILABLE,
    assignedClientId: null,
    createdAt: serverTimestamp()
  })));
  await logActivity({
    type: 'extend_pool',
    agencyId, userId: user.uid, userName: user.displayName || user.email,
    description: `Extension du pool: +${count} codes sur base ${baseId}`,
    target: baseId
  });
  return codes.length;
};

export const fetchCodesForBase = async (baseId) => {
  const q = query(collection(db, 'codes'), where('baseId', '==', baseId));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

// --- Clôture / réouverture d'une session ---
export const closeSession = async ({ baseId, agencyId, user, reason = '' }) => {
  const baseRef = doc(db, 'bases', baseId);
  const sessionRef = await addDoc(collection(db, 'sessions'), {
    baseId, agencyId,
    status: 'closed',
    closedBy: user.uid, closedByName: user.displayName || user.email,
    closedAt: serverTimestamp(),
    reason
  });
  await updateDoc(baseRef, {
    sessionClosed: true, sessionOpen: false, currentSessionId: sessionRef.id
  });
  await logActivity({
    type: ACTIVITY_TYPES.BASE_CLOSE, agencyId,
    userId: user.uid, userName: user.displayName || user.email,
    description: `Clôture de la base ${baseId}${reason ? ` (${reason})` : ''}`,
    target: baseId
  });
  return sessionRef.id;
};

export const reopenSession = async ({ baseId, agencyId, user, reason = '' }) => {
  const baseRef = doc(db, 'bases', baseId);
  await updateDoc(baseRef, {
    sessionClosed: false, sessionOpen: true
  });
  await logActivity({
    type: ACTIVITY_TYPES.BASE_REOPEN, agencyId,
    userId: user.uid, userName: user.displayName || user.email,
    description: `Réouverture de la base ${baseId}${reason ? ` (${reason})` : ''}`,
    target: baseId
  });
};

// --- Alertes de régularisation ---
// Compare les codes utilisés avec l'ordre numérique attendu et retourne les trous
// Ex : si la base s'attend à 1..90 mais que le code correspondant à l'index 15 manque.
export const computeRegularizationGaps = (codes) => {
  // On regarde les codes UTILISÉS et on extrait leur suffixe numérique
  const usedSuffixes = codes
    .filter(c => c.status === CODE_STATUS.USED)
    .map(c => ({ raw: c.code, n: Number(numericSuffix(c.code)) }))
    .filter(x => !isNaN(x.n))
    .sort((a, b) => a.n - b.n);
  if (usedSuffixes.length === 0) return [];
  const max = usedSuffixes[usedSuffixes.length - 1].n;
  const present = new Set(usedSuffixes.map(x => x.n));
  const gaps = [];
  for (let i = 1; i <= max; i++) {
    if (!present.has(i)) gaps.push(i);
  }
  return gaps;
};

// --- Assignation d'un code à un client (transaction atomique) ---
// Cas critique : si deux techniciens essaient d'assigner le même code,
// on NE résout PAS automatiquement. La transaction détecte le conflit et lève une erreur.
export const assignCodeToClient = async ({ codeId, clientId }) => {
  const cRef = doc(db, 'codes', codeId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(cRef);
    if (!snap.exists()) throw new Error('Code introuvable');
    const data = snap.data();
    if (data.status !== CODE_STATUS.AVAILABLE) {
      throw new Error(`Code déjà utilisé (conflit: assigné à ${data.assignedClientId || '?'})`);
    }
    tx.update(cRef, {
      status: CODE_STATUS.USED,
      assignedClientId: clientId,
      assignedAt: serverTimestamp()
    });
  });
};

// Libère un code (ex : suppression client)
export const releaseCode = async (codeId) => {
  await updateDoc(doc(db, 'codes', codeId), {
    status: CODE_STATUS.AVAILABLE,
    assignedClientId: null,
    assignedAt: null
  });
};
