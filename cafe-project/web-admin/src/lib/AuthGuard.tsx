import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from './supabaseClient';

type AuthState = 'loading' | 'authenticated' | 'unauthenticated' | 'forbidden';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>('loading');

  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        if (!cancelled) setAuthState('unauthenticated');
        return;
      }

      // Verify that the logged-in user has the 'admin' role
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single();

      if (error || !profile || profile.role !== 'admin') {
        if (!cancelled) setAuthState('forbidden');
        return;
      }

      if (!cancelled) setAuthState('authenticated');
    };

    checkAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAuthState('unauthenticated');
      } else {
        // Re-check role when auth state changes
        checkAuth();
      }
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (authState === 'loading') {
    return <p style={{ padding: 24, textAlign: 'center' }}>Memuat...</p>;
  }

  if (authState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  if (authState === 'forbidden') {
    return (
      <div style={{ maxWidth: 400, margin: '80px auto', textAlign: 'center' }}>
        <h2>Akses Ditolak</h2>
        <p style={{ color: '#888', marginBottom: 16 }}>
          Akun Anda tidak memiliki hak akses admin.
        </p>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            setAuthState('unauthenticated');
          }}
          style={{ padding: '8px 16px' }}
        >
          Logout &amp; Kembali ke Login
        </button>
      </div>
    );
  }

  return <>{children}</>;
}