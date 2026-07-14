import { useEffect, useState, useCallback } from 'react';
import { isOnline, sleep } from '../utils/helpers';
import { pendingCount, getMeta } from '../db';
import { performFullSync } from '../services/sync';
import { useAuth } from './useAuth';

// Hook principal de synchronisation
// - Écoute online/offline
// - Lance un sync dès la reconnexion
// - Expose un compteur d'éléments en attente
export const useSync = () => {
  const { user } = useAuth();
  const [online, setOnline] = useState(isOnline());
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [lastError, setLastError] = useState(null);

  const refreshPending = useCallback(async () => {
    try {
      const n = await pendingCount();
      setPending(n);
    } catch {}
  }, []);

  const runSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setLastError(null);
    try {
      const r = await performFullSync(user);
      setLastSync(Date.now());
      await refreshPending();
      return r;
    } catch (e) {
      setLastError(e.message || String(e));
    } finally {
      setSyncing(false);
    }
  }, [user, syncing, refreshPending]);

  useEffect(() => {
    const onOnline = async () => {
      setOnline(true);
      await sleep(500);
      await runSync();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    refreshPending();
    getMeta('lastSyncAt').then(v => setLastSync(v || null));
    // Sync périodique (60s) si en ligne
    const t = setInterval(() => { if (isOnline()) runSync(); }, 60000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(t);
    };
  }, [runSync, refreshPending]);

  return { online, pending, syncing, lastSync, lastError, runSync, refreshPending };
};
