import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout/Layout';
import Loading from './components/UI/Loading';
import FirebaseConfigWarning from './components/UI/FirebaseConfigWarning';
import { ToastProvider } from './components/UI/Toast';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ClientsPage from './pages/ClientsPage';
import BasesPage from './pages/BasesPage';
import TopologiesPage from './pages/TopologiesPage';
import FaultsPage from './pages/FaultsPage';
import FaultFormPage from './pages/FaultFormPage';
import StocksPage from './pages/StocksPage';
import AgenciesPage from './pages/AgenciesPage';
import UsersPage from './pages/UsersPage';
import ActivitiesPage from './pages/ActivitiesPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import NotFoundPage from './pages/NotFoundPage';
import { isFirebaseConfigured } from './firebase/config';

const Private = ({ children }) => {
  const { user, profile, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!profile?.role) return <PendingValidation />;
  return children;
};

const PendingValidation = () => {
  const { logout, user } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-100 p-4">
      <div className="card max-w-md w-full text-center">
        <div className="text-5xl mb-3">⏳</div>
        <h1 className="text-xl font-bold mb-2">Compte en attente de validation</h1>
        <p className="text-ink-600 mb-4 text-sm">
          Bonjour <b>{user?.email}</b>, votre compte a bien été créé mais aucun rôle ne vous a encore été
          attribué. Un directeur doit valider votre accès avant que vous puissiez utiliser l'application.
        </p>
        <button onClick={logout} className="btn-secondary w-full">Se déconnecter</button>
      </div>
    </div>
  );
};

export default function App() {
  if (!isFirebaseConfigured) return <FirebaseConfigWarning />;
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<Private><Layout /></Private>}>
          <Route index element={<DashboardPage />} />
          <Route path="agencies" element={<AgenciesPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="bases" element={<BasesPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="topologies" element={<TopologiesPage />} />
          <Route path="faults" element={<FaultsPage />} />
          <Route path="faults/new" element={<FaultFormPage />} />
          <Route path="stocks" element={<StocksPage />} />
          <Route path="activities" element={<ActivitiesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
