// Configuration Firebase — Bit PWA
// Les clés sont chargées depuis .env (Vite) pour rester 100% Spark gratuit.
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAQbYTh6V5AX9bu_-iFqcRZgtY1pEUtLaQ',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'bitapp-9466b.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'bitapp-9466b',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'bitapp-9466b.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '762237688418',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:762237688418:web:5a5ae995130f4ea50c0f3b'
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

export const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export default firebaseConfig;
