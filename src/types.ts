export type UserRole = 'admin' | 'officer';

export interface UserProfile {
  uid: string;
  name: string;
  fullName?: string;
  matriculaCpf?: string;
  email: string;
  role: UserRole;
  createdAt: number;
  customPasswordOverride?: string;
  unrestrictedAccess?: boolean;
  updatedAt?: number;
}

export interface Shift {
  id: string;
  label: string;
  name: string; // Name of assigned officer (or empty string if available)
  officerUid?: string; // UID of assigned officer
  periodo: 'Diurno' | 'Noturno';
  horario: string;
  motivo?: string;
  claimedAt?: number | string; // Timestamp ISO string or ms when vacancy was claimed
  createdAt?: number;
  createdBy?: string;
}

export interface EscalaData {
  shifts: Record<string, Shift[]>; // Key is date string "YYYY-MM-DD"
  users?: Record<string, UserProfile>;
}
