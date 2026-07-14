import { createContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, updateProfile
} from 'firebase/auth';
import { auth, db } from '../firebase/config';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { fetchUser } from '../services/dataService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u) => {
    if (!u) { setProfile(null); return; }
    try {
      const p = await fetchUser(u.uid);
      setProfile(p);
    } catch (e) {
      console.warn('Profil inaccessible', e);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await loadProfile(u);
      setLoading(false);
    });
    return () => unsub();
  }, [loadProfile]);

  const login = async (email, password) => {
    if (!auth) throw new Error('Firebase non configuré');
    return signInWithEmailAndPassword(auth, email, password);
  };

  const register = async (email, password, displayName) => {
    if (!auth) throw new Error('Firebase non configuré');
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(cred.user, { displayName });
    }
    // Crée le profil utilisateur SANS rôle (en attente de validation par un directeur)
    await setDoc(doc(db, 'users', cred.user.uid), {
      email, displayName: displayName || '',
      role: null, agencyId: null,
      createdAt: serverTimestamp()
    });
    await loadProfile(cred.user);
    return cred.user;
  };

  const logout = async () => {
    if (auth) await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = async () => loadProfile(user);

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}
