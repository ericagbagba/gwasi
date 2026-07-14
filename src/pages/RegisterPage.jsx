import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/UI/Toast';

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();
  const toast = useToast();

  const onChange = (k) => (e) => setForm(s => ({ ...s, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Mot de passe : 6 caractères minimum');
      return;
    }
    setLoading(true);
    try {
      await register(form.email, form.password, form.displayName);
      toast.success('Compte créé. En attente de validation par un directeur.');
      nav('/');
    } catch (e) {
      toast.error(e.message?.includes('email-already-in-use')
        ? 'Cet email est déjà utilisé'
        : 'Erreur lors de la création du compte');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-600 via-brand-700 to-ink-900 flex items-center justify-center p-4">
      <div className="card w-full max-w-md shadow-elev">
        <h1 className="text-2xl font-bold mb-1">Créer un compte</h1>
        <p className="text-sm text-ink-600 mb-4">
          Votre compte sera créé sans rôle. Un <b>directeur</b> devra vous attribuer un rôle et une agence avant que vous puissiez utiliser l'application.
        </p>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-ink-700">Nom complet</label>
            <input value={form.displayName} onChange={onChange('displayName')} className="input" required />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-700">Email</label>
            <input type="email" value={form.email} onChange={onChange('email')} className="input" required />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-700">Mot de passe</label>
            <input type="password" value={form.password} onChange={onChange('password')} className="input" required minLength={6} />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-700">Confirmer</label>
            <input type="password" value={form.confirm} onChange={onChange('confirm')} className="input" required minLength={6} />
          </div>
          <button disabled={loading} className="btn-primary w-full">
            {loading ? 'Création…' : 'Créer mon compte'}
          </button>
        </form>
        <div className="text-center text-sm mt-4 text-ink-600">
          Déjà inscrit ? <Link to="/login" className="text-brand-600 font-semibold">Se connecter</Link>
        </div>
      </div>
    </div>
  );
}
