import { useAuth } from '../hooks/useAuth';
import { ROLE_LABEL, roleBadge } from '../utils/roles';
import { useToast } from '../components/UI/Toast';

export default function ProfilePage() {
  const { profile, user, refreshProfile } = useAuth();
  const toast = useToast();

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Mon profil</h1>
      <div className="card space-y-3">
        <Field k="Email" v={user?.email} />
        <Field k="Nom" v={profile?.displayName || '—'} />
        <Field k="Rôle" v={profile?.role ? <span className={roleBadge(profile.role)}>{ROLE_LABEL(profile.role)}</span> : '⏳ En attente'} />
        <Field k="Agence" v={profile?.agencyId || '—'} />
      </div>
      <button onClick={async () => { await refreshProfile(); toast.success('Profil rechargé'); }} className="btn-secondary">
        🔄 Rafraîchir
      </button>
    </div>
  );
}

const Field = ({ k, v }) => (
  <div className="flex justify-between border-b border-ink-200 py-2">
    <span className="text-ink-500 text-sm">{k}</span>
    <span className="font-semibold">{v}</span>
  </div>
);
