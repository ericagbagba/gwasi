import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useState } from 'react';
import { ROLE_LABEL, roleBadge, canViewDashboard, canManageUsers, canManageStocks } from '../../utils/roles';
import OfflineIndicator from '../UI/OfflineIndicator';

const Item = ({ to, label, end }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      `px-3 py-2 rounded-md text-sm font-medium transition ${
        isActive
          ? 'bg-brand-600 text-white'
          : 'text-ink-700 hover:bg-ink-200'
      }`
    }
  >
    {label}
  </NavLink>
);

export default function Navbar() {
  const { profile, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = useNavigate();

  return (
    <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-ink-200 shadow-card">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-extrabold">B</div>
            <span className="font-bold text-lg hidden sm:block">Bit</span>
          </Link>
          <OfflineIndicator />
        </div>

        <div className="hidden md:flex items-center gap-1">
          <Item to="/" label="Dashboard" end />
          <Item to="/faults" label="Pannes" />
          <Item to="/clients" label="Clients" />
          <Item to="/bases" label="Bases" />
          <Item to="/topologies" label="Topologies" />
          <Item to="/stocks" label="Stocks" />
          {canViewDashboard(profile) && <Item to="/activities" label="Audit" />}
        </div>

        <div className="flex items-center gap-2">
          {canManageUsers(profile) && (
            <Link to="/users" className="hidden md:inline-flex btn-ghost text-xs">Utilisateurs</Link>
          )}
          {canManageStocks(profile) && (
            <Link to="/agencies" className="hidden md:inline-flex btn-ghost text-xs">Agences</Link>
          )}
          <div className="relative">
            <button
              onClick={() => setMenuOpen(o => !o)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-ink-200"
            >
              <div className="w-8 h-8 rounded-full bg-ink-200 flex items-center justify-center font-bold text-ink-700 text-sm">
                {(profile?.displayName || profile?.email || '?').charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold leading-tight">{profile?.displayName || 'Mon compte'}</div>
                <div className={`text-[10px] ${roleBadge(profile?.role)}`}>{ROLE_LABEL(profile?.role)}</div>
              </div>
            </button>
            {menuOpen && (
              <div
                className="absolute right-0 mt-2 w-48 card shadow-elev z-50 py-1"
                onMouseLeave={() => setMenuOpen(false)}
              >
                <Link to="/profile" className="block px-3 py-2 text-sm hover:bg-ink-100">Mon profil</Link>
                <Link to="/settings" className="block px-3 py-2 text-sm hover:bg-ink-100">Paramètres</Link>
                <button
                  onClick={async () => { await logout(); nav('/login'); }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-red-50 text-red-700 border-t"
                >
                  Se déconnecter
                </button>
              </div>
            )}
          </div>
          <button className="md:hidden btn-ghost p-2" onClick={() => setMenuOpen(o => !o)}>☰</button>
        </div>
      </div>
      {/* Mobile nav */}
      <div className="md:hidden border-t border-ink-200 px-2 py-2 flex gap-1 overflow-x-auto scrollbar-hide">
        <Item to="/" label="Dashboard" end />
        <Item to="/faults" label="Pannes" />
        <Item to="/clients" label="Clients" />
        <Item to="/bases" label="Bases" />
        <Item to="/topologies" label="Topologies" />
        <Item to="/stocks" label="Stocks" />
        {canViewDashboard(profile) && <Item to="/activities" label="Audit" />}
      </div>
    </nav>
  );
}
