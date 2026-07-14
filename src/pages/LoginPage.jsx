import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/UI/Toast';
import Loading from '../components/UI/Loading';

export default function LoginPage() {
  const { login, profile, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();
  const toast = useToast();

  if (user && profile) {
    nav('/');
    return null;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Connexion réussie');
      nav('/');
    } catch (e) {
      toast.error('Identifiants incorrects ou problème réseau');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-600 via-brand-700 to-ink-900 flex items-center justify-center p-4">
      <div className="card w-full max-w-md shadow-elev">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-extrabold text-2xl">B</div>
          <div>
            <h1 className="text-2xl font-bold">Bit</h1>
            <p className="text-xs text-ink-500">Gestion opérationnelle d'agences</p>
          </div>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-ink-700">Email</label>
            <input
              type="email" required autoFocus
              value={email} onChange={e => setEmail(e.target.value)}
              className="input" placeholder="vous@agence.com"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-700">Mot de passe</label>
            <input
              type="password" required
              value={password} onChange={e => setPassword(e.target.value)}
              className="input" placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
        <div className="text-center text-sm mt-4 text-ink-600">
          Pas encore de compte ? <Link to="/register" className="text-brand-600 font-semibold">Créer un compte</Link>
        </div>
        <div className="mt-4 text-xs text-ink-400 text-center">
          Application 100% gratuite · plan Firebase Spark
        </div>
      </div>
    </div>
  );
}
