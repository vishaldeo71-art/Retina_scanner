import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../services/supabase';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isGuestDemo: boolean;
  isLoading: boolean;
  isSupabaseReady: boolean;
  displayName: string;
  enterGuestDemo: () => void;
  exitGuestDemo: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  updateProfile: (displayName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GUEST_KEY = 'retinascan_guest_demo';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isGuestDemo, setIsGuestDemo] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        setIsGuestDemo(false);
      }
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        setIsGuestDemo(false);
        try {
          localStorage.removeItem(GUEST_KEY);
        } catch {
          // ignore
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const enterGuestDemo = () => {
    setIsGuestDemo(true);
    try {
      localStorage.setItem(GUEST_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const exitGuestDemo = () => {
    setIsGuestDemo(false);
    try {
      localStorage.removeItem(GUEST_KEY);
    } catch {
      // ignore
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Use Guest Demonstration Mode.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Use Guest Demonstration Mode.' };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName }, emailRedirectTo: window.location.origin + '/dashboard' },
    });
    if (error) return { error: error.message };
    return { error: null, needsConfirmation: !data.session };
  };

  const signInWithGoogle = async () => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    return { error: error?.message ?? null };
  };

  const sendPasswordReset = async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    return { error: error?.message ?? null };
  };

  const updatePassword = async (newPassword: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error?.message ?? null };
  };

  const updateProfile = async (displayName: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.updateUser({
      data: { display_name: displayName },
    });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    exitGuestDemo();
  };

  const displayName =
    [user?.user_metadata?.display_name, user?.user_metadata?.full_name, user?.user_metadata?.name]
      .find(value => typeof value === 'string' && value.trim() && value.trim() !== 'Researcher')?.trim() ||
    user?.email?.split('@')[0] ||
    (isGuestDemo ? 'Guest Researcher (Demo)' : 'Guest');

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isGuestDemo,
        isLoading,
        isSupabaseReady: isSupabaseConfigured,
        displayName,
        enterGuestDemo,
        exitGuestDemo,
        signIn,
        signUp,
        signInWithGoogle,
        sendPasswordReset,
        updatePassword,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
