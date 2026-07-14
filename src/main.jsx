import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './styles/index.css';
import { isFirebaseConfigured } from './firebase/config';

if ('serviceWorker' in navigator) {
  // Vite PWA plugin s'occupe de l'enregistrement via registerType: 'autoUpdate'
  import('virtual:pwa-register').then(({ registerSW }) => {
    if (isFirebaseConfigured) registerSW({ immediate: true });
  }).catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
