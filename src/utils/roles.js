// Helpers de rôles — utilisés côté UI (la sécurité réelle reste dans firestore.rules).
import { ROLES, ROLE_LABELS } from './constants';

export { ROLES, ROLE_LABELS };
export const ROLES_LIST = Object.values(ROLES);
export const ROLE_LABEL = (r) => ROLE_LABELS[r] || r || '—';

export const isDirector = (u) => u?.role === ROLES.DIRECTEUR;
export const isControleur = (u) => u?.role === ROLES.CONTROLEUR;
export const isSuperviseur = (u) => u?.role === ROLES.SUPERVISEUR;
export const isChefAgence = (u) => u?.role === ROLES.CHEF_AGENCE;
export const isOperateur = (u) => u?.role === ROLES.OPERATEUR;
export const isTechnicien = (u) => u?.role === ROLES.TECHNICIEN;
export const isStaff = (u) => Boolean(u?.role);

export const isPendingValidation = (u) =>
  u && isStaff(u) === false; // utilisateur existe mais sans rôle

export const canManageRoles = (u) => isDirector(u);
export const canManageUsers = (u) => isDirector(u);
export const canManageStocks = (u) => isDirector(u) || isControleur(u);
export const canApproveRestock = (u) => isDirector(u) || isControleur(u);
export const canViewDashboard = (u) => isDirector(u) || isControleur(u);
export const canManageBases = (u) =>
  isDirector(u) || isChefAgence(u) || isSuperviseur(u);
export const canReportFault = (u) =>
  isDirector(u) || isTechnicien(u) || isOperateur(u)
  || isSuperviseur(u) || isChefAgence(u);
export const canResolveFault = (u) =>
  isTechnicien(u) || isOperateur(u) || isSuperviseur(u) || isChefAgence(u);
export const canEditClient = (u) =>
  isDirector(u) || isOperateur(u) || isChefAgence(u) || isSuperviseur(u);
export const canDeleteClient = (u) =>
  isDirector(u) || isOperateur(u);
export const canRequestRestock = (u) =>
  isChefAgence(u) || isSuperviseur(u);
export const canConsumeAgencyStock = (u) =>
  isTechnicien(u) || isOperateur(u) || isChefAgence(u) || isSuperviseur(u);
export const canReopenSession = (u) => isDirector(u);
export const canCloseSession = (u) =>
  isDirector(u) || isChefAgence(u) || isSuperviseur(u);

export const agenciesForUser = (u, agencies) => {
  if (!u) return [];
  if (isDirector(u) || isControleur(u)) return agencies;
  return agencies.filter(a => a.id === u.agencyId);
};

export const roleBadge = (r) => {
  const map = {
    directeur: 'badge-purple',
    controleur: 'badge-blue',
    superviseur: 'badge-blue',
    chef_agence: 'badge-yellow',
    operateur: 'badge-green',
    technicien: 'badge-green'
  };
  return map[r] || 'badge-gray';
};
