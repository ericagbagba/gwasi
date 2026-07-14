import { Outlet, Link, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import { useAuth } from '../../hooks/useAuth';
import { canReportFault } from '../../utils/roles';
import { useNavigate } from 'react-router-dom';

export default function Layout() {
  const { profile } = useAuth();
  const location = useLocation();
  const nav = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-ink-100">
      <Navbar />
      {canReportFault(profile) && (
        <div className="sticky top-16 z-30 bg-gradient-to-r from-red-600 to-red-500 text-white shadow">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between">
            <div className="text-sm font-medium">
              🚨 Une panne à signaler ?
            </div>
            <button
              onClick={() => nav('/faults/new')}
              className="bg-white text-red-700 font-semibold px-3 py-1 rounded-full text-sm hover:bg-red-50"
            >
              + Signaler une panne
            </button>
          </div>
        </div>
      )}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 pb-24">
        <Outlet />
      </main>
      <footer className="text-center text-xs text-ink-500 py-3 border-t bg-white">
        Bit PWA · 100% gratuit (plan Firebase Spark) · offline-first
      </footer>
    </div>
  );
}
