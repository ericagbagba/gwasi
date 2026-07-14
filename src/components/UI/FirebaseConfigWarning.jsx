export default function FirebaseConfigWarning() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-100 p-4">
      <div className="card max-w-lg w-full">
        <h1 className="text-2xl font-bold text-red-700 mb-3">⚠️ Configuration Firebase manquante</h1>
        <p className="text-ink-700 mb-3">
          Aucune clé Firebase n'a été détectée. L'application ne peut pas démarrer sans configuration.
        </p>
        <ol className="text-sm text-ink-700 list-decimal pl-5 space-y-1 mb-4">
          <li>Créez un fichier <code className="bg-ink-200 px-1 rounded">.env</code> à la racine du projet.</li>
          <li>Copiez-y le contenu de <code className="bg-ink-200 px-1 rounded">.env.example</code>.</li>
          <li>Renseignez les variables <code>VITE_FIREBASE_*</code>.</li>
          <li>Redémarrez <code>npm run dev</code>.</li>
        </ol>
        <a className="btn-primary w-full" href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">
          Ouvrir la console Firebase
        </a>
      </div>
    </div>
  );
}
