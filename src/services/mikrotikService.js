// Service Mikrotik — appels API RouterOS pour le ping.
// ⚠️ Le navigateur ne peut pas appeler directement l'API TCP de RouterOS (binaire).
// On utilise un endpoint proxy HTTPS minimaliste que l'administrateur peut
// déployer sur un petit serveur gratuit (ex: Cloudflare Worker) qui relaie vers
// l'API RouterOS via REST/HTTPS. Si aucun endpoint n'est configuré, on retourne
// un mode "démo" qui simule un ping (utile pour les tests terrain sans infra).
//
// Format attendu du proxy (très simple, optionnel) :
//   POST {MIKROTIK_PROXY}/ping
//   { "host": "...", "user": "...", "pass": "...", "ip": "10.50.1.x" }
//   -> { "ok": true, "latencyMs": 12, "raw": "..." }

const PROXY_URL = import.meta.env.VITE_MIKROTIK_PROXY_URL || '';

export const pingClient = async ({ mikrotik, ip, demo = false }) => {
  if (demo || !PROXY_URL) {
    // Mode démo — simule un ping réaliste (succès dans 80% des cas).
    await new Promise(r => setTimeout(r, 600 + Math.random() * 800));
    const ok = Math.random() > 0.2;
    return {
      ok,
      latencyMs: ok ? Math.floor(8 + Math.random() * 60) : null,
      raw: ok ? `PING ${ip}: 64 bytes, time=${Math.floor(8 + Math.random() * 60)}ms` : `Request timeout for ${ip}`,
      demo: true
    };
  }
  try {
    const res = await fetch(`${PROXY_URL}/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host: mikrotik.host, user: mikrotik.user, pass: mikrotik.pass, ip
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    return { ok: false, latencyMs: null, raw: String(e.message || e), error: true };
  }
};
