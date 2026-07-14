import { createContext, useCallback, useContext, useState } from 'react';

const ToastCtx = createContext(null);

export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const show = useCallback((message, type = 'info', timeout = 3500) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), timeout);
  }, []);

  const api = {
    info: (m, t) => show(m, 'info', t),
    success: (m, t) => show(m, 'success', t),
    error: (m, t) => show(m, 'error', t || 5000),
    warn: (m, t) => show(m, 'warn', t)
  };

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`card shadow-elev text-sm border-l-4 animate-[slideIn_0.2s_ease-out] ${
              t.type === 'success' ? 'border-emerald-500' :
              t.type === 'error' ? 'border-red-500' :
              t.type === 'warn' ? 'border-amber-500' : 'border-brand-500'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
