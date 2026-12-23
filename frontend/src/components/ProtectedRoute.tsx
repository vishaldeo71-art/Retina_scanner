import { AppProvider } from '../contexts/AppContext';
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isGuestDemo, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] text-sm text-[var(--text-secondary)]">
        Verifying session...
      </div>
    );
  }

  if (!user && !isGuestDemo) {
    return <Navigate to="/auth" replace />;
  }

  return <AppProvider key={user?.id ?? 'guest'}>{children}</AppProvider>;
}
