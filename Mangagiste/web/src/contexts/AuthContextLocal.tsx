import React, { createContext, useContext, ReactNode } from 'react';
import { User } from '../types';

// Version locale (sans serveur) : pas de compte, un seul utilisateur implicite
// sur l'appareil. Même interface que la version cloud (AuthContext).
interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isInitializing: boolean;
}

const LOCAL_USER: User = { id: 'local', email: '', username: 'Moi' };

const value: AuthContextType = {
  user: LOCAL_USER,
  login: async () => ({ success: true }),
  logout: async () => {},
  isAuthenticated: true,
  isInitializing: false,
};

const AuthContext = createContext<AuthContextType>(value);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => (
  <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
);
