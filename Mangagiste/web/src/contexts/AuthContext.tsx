import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isInitializing: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

function sessionToUser(session: Session | null): User | null {
  if (!session?.user) return null;
  return {
    id: session.user.id,
    email: session.user.email || '',
    username: session.user.email?.split('@')[0] || 'Moi',
  };
}

const LAST_USER_KEY = 'mangagiste_last_user';

function readLastUser(): User | null {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function saveLastUser(user: User | null) {
  try {
    if (user) localStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(LAST_USER_KEY);
  } catch {
    /* ignoré */
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Dernier utilisateur connu : permet d'afficher les données locales tout de
  // suite, sans attendre la vérification de la session auprès du serveur.
  const [user, setUser] = useState<User | null>(() => readLastUser());
  const [isInitializing, setIsInitializing] = useState(() => readLastUser() === null);

  useEffect(() => {
    // Récupère la session existante (si déjà connecté précédemment sur cet appareil)
    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = sessionToUser(session);
      saveLastUser(u);
      setUser((prev) => (prev && u && prev.id === u.id && prev.email === u.email ? prev : u));
      setIsInitializing(false);
    }).catch(() => setIsInitializing(false));

    // Reste à l'écoute des changements de connexion/déconnexion
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = sessionToUser(session);
      saveLastUser(u);
      setUser((prev) => (prev && u && prev.id === u.id && prev.email === u.email ? prev : u));
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, isAuthenticated: !!user, isInitializing }}
    >
      {children}
    </AuthContext.Provider>
  );
};
