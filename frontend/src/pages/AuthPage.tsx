import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, FlaskConical, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode =
    searchParams.get('mode') === 'reset' ? 'reset' : 'signin';

  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [emailLimited, setEmailLimited] = useState(false);
  const sendingEmail = authMode === 'signup' || authMode === 'forgot';
  const blocked = sendingEmail && emailLimited;

  useEffect(() => {
    if (!emailLimited) return;
    const timer = window.setTimeout(() => setEmailLimited(false), 60000);
    return () => window.clearTimeout(timer);
  }, [emailLimited]);
  const [submitting, setSubmitting] = useState(false);

  const {
    isSupabaseReady,
    signIn,
    signUp,

    signInWithGoogle,
    sendPasswordReset,
    updatePassword,
    enterGuestDemo,
  } = useAuth();
  const navigate = useNavigate();

  const changeMode = (mode: AuthMode) => {
    setError(null);
    setNotice(null);
    setAuthMode(mode);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || blocked) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (authMode === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) throw new Error(res.error);
        else navigate('/dashboard');
      } else if (authMode === 'signup') {
        const res = await signUp(email.trim(), password, displayName.trim() || email.trim().split('@')[0]);
        if (res.error) throw new Error(res.error);
        else if (res.needsConfirmation) {
          setAuthMode('signin');
          setNotice('Check your inbox and spam for a confirmation link. If you already confirmed this email, sign in below.');
        }
        else navigate('/dashboard');
      } else if (authMode === 'forgot') {
        const res = await sendPasswordReset(email);
        if (res.error) throw new Error(res.error);
        else {
          setAuthMode('signin');
          setNotice('Check your inbox and spam for reset instructions if an account exists.');
        }
      } else if (authMode === 'reset') {
        const res = await updatePassword(password);
        if (res.error) throw new Error(res.error);
        else {
          setNotice('Password updated. Redirecting to dashboard...');
          setTimeout(() => navigate('/dashboard'), 900);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach the sign-in service.';
      if (/email rate limit exceeded/i.test(message)) {
        setEmailLimited(true);
        setError('The site has reached its email limit. Check your inbox and spam for an earlier link. If your email is confirmed, sign in with your password. Otherwise, try again in about an hour.');
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestMode = () => {
    enterGuestDemo();
    navigate('/dashboard');
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg-primary)] px-4 py-12 text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to RetinaScan AI
        </Link>

        <div className="surface-card p-7">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-accent)] bg-[#00D4C8]/12 text-[#00D4C8]">
              <Eye className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold">
                {authMode === 'signin' && 'Sign in to RetinaScan AI'}
                {authMode === 'signup' && 'Create research account'}
                {authMode === 'forgot' && 'Reset your password'}
                {authMode === 'reset' && 'Set a new password'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {isSupabaseReady
                  ? 'Authenticated via Supabase'
                  : 'Supabase env not configured — Guest Demo available'}
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#00D4C8]/40 bg-[#00D4C8]/10 p-3 text-xs text-[#00D4C8]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {authMode === 'signup' && (
              <div>
                <label
                  htmlFor="display-name"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Display Name
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Dr. A. Sharma"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-sm outline-none focus:border-[#00D4C8]"
                />
              </div>
            )}

            {authMode !== 'reset' && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@institute.org"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-sm outline-none focus:border-[#00D4C8]"
                />
              </div>
            )}

            {authMode !== 'forgot' && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {authMode === 'reset' ? 'New Password' : 'Password'}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-sm outline-none focus:border-[#00D4C8]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || blocked}
              className="w-full rounded-xl bg-[#00D4C8] py-2.5 text-sm font-semibold text-[#060B14] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {blocked ? 'Email temporarily limited' : submitting
                ? 'Processing...'
                : authMode === 'signin'
                  ? 'Sign In'
                  : authMode === 'signup'
                    ? 'Create Account'
                    : authMode === 'forgot'
                      ? 'Send Reset Link'
                      : 'Update Password'}
            </button>
          </form>

          {isSupabaseReady && import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true' && authMode === 'signin' && (
            <button
              type="button"
              onClick={async () => {
                const res = await signInWithGoogle();
                if (res.error) setError(res.error);
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-2.5 text-sm font-medium transition-colors hover:border-[var(--border-accent)]"
            >
              <Mail className="h-4 w-4 text-[#4F8CFF]" />
              Continue with Google OAuth
            </button>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            {authMode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => changeMode('signup')}
                  className="hover:text-[var(--text-primary)]"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => changeMode('forgot')}
                  className="hover:text-[var(--text-primary)]"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => changeMode('signin')}
                className="hover:text-[var(--text-primary)]"
              >
                Back to sign in
              </button>
            )}
          </div>

          <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
            <button
              type="button"
              onClick={handleGuestMode}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-accent)] bg-[#00D4C8]/10 py-2.5 text-sm font-semibold text-[#00D4C8] transition-colors hover:bg-[#00D4C8]/18"
            >
              <FlaskConical className="h-4 w-4" />
              Continue in Guest Demonstration Mode
            </button>
            <p className="mt-2 text-center text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Guest Demonstration Mode uses simulated fixtures and does not store
              sensitive medical data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
