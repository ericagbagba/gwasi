// Constantes globales de l'application Bit
export const ROLES = {
  DIRECTEUR: 'directeur',
  CONTROLEUR: 'controleur',
  SUPERVISEUR: 'superviseur',
  CHEF_AGENCE: 'chef_agence',
  OPERATEUR: 'operateur',
  TECHNICIEN: 'technicien'
};

export const ROLE_LABELS = {
  directeur: 'Directeur',
  controleur: 'Contrôleur',
  superviseur: 'Superviseur',
  chef_agence: "Chef d'agence",
  operateur: 'Opérateur',
  technicien: 'Technicien'
};

export const FAULT_STATUS = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CANCELLED: 'cancelled'
};

export const FAULT_STATUS_LABELS = {
  open: 'Ouverte',
  in_progress: 'En cours',
  resolved: 'Résolue',
  cancelled: 'Annulée'
};

export const FAULT_STATUS_BADGE = {
  open: 'badge-red',
  in_progress: 'badge-yellow',
  resolved: 'badge-green',
  cancelled: 'badge-gray'
};

export const CODE_STATUS = {
  AVAILABLE: 'disponible',
  USED: 'utilise'
};

export const STOCK_CATEGORIES = [
  { id: 'connecteur', label: 'Connecteurs' },
  { id: 'domino', label: 'Dominos' },
  { id: 'attache', label: 'Attaches' },
  { id: 'routeur_simple', label: 'Routeurs simples' },
  { id: 'routeur_mikrotik', label: 'Routeurs Mikrotik' }
];

// Catégories que le stock agence peut détenir (jamais de Mikrotik)
export const AGENCY_STOCK_CATEGORIES = STOCK_CATEGORIES.filter(
  c => c.id !== 'routeur_mikrotik'
);

export const RESTOCK_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
};

export const RESTOCK_STATUS_LABELS = {
  pending: 'En attente',
  approved: 'Approuvée',
  rejected: 'Refusée'
};

export const ACTIVITY_TYPES = {
  CREATE_CLIENT: 'create_client',
  UPDATE_CLIENT: 'update_client',
  DELETE_CLIENT: 'delete_client',
  CREATE_FAULT: 'create_fault',
  RESOLVE_FAULT: 'resolve_fault',
  STOCK_MOVE: 'stock_move',
  ROLE_CHANGE: 'role_change',
  BASE_CLOSE: 'base_close',
  BASE_REOPEN: 'base_reopen',
  CONFLICT_RESOLVED: 'conflict_resolved',
  RESTOCK_REQUEST: 'restock_request',
  RESTOCK_APPROVED: 'restock_approved',
  RESTOCK_REJECTED: 'restock_rejected',
  SESSION_OPEN: 'session_open',
  SESSION_CLOSE: 'session_close'
};

export const NETWORK_PREFIX = '10.50.1.';
