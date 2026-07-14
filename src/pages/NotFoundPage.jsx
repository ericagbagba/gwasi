import { Link } from 'react-router-dom';
export default function NotFoundPage() {
  return (
    <div className="text-center py-16">
      <div className="text-6xl mb-3">🗺️</div>
      <h1 className="text-2xl font-bold mb-2">Page introuvable</h1>
      <p className="text-ink-600 mb-4">Cette route n'existe pas dans Bit.</p>
      <Link to="/" className="btn-primary">Retour à l'accueil</Link>
    </div>
  );
}
