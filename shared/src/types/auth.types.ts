export type UserRole = 'student' | 'admin';

export interface UserStats {
  battlesPlayed: number;
  wins: number;
  totalRedPoints: number;
  totalBluePoints: number;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  teamId: string | null;
  isBanned: boolean;
  stats: UserStats;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}
