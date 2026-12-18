import { useState, type FormEvent } from 'react';
import { CheckCircle2, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';

export function SettingsPage() {
  const { user, isGuestDemo, displayName, updateProfile, isSupabaseReady } = useAuth();
  const { theme, setTheme } = useTheme();
  const { mode, setMode } = useApp();

  const [nameInput, setNameInput] = useState(displayName);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaved(null);
    setError(null);
    const res = await updateProfile(nameInput);
    if (res.error) setError(res.error);
    else setSaved('Profile updated.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Settings &amp; Profile</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage appearance, inference mode, and account preferences.
        </p>
      </div>

      {/* Theme Preference (3-state: Dark, Light, System) */}
      <div className="surface-card p-6">
        <h3 className="text-sm font-semibold">Color Theme</h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Dark mode is enabled by default for low-glare medical imaging review.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id as 'dark' | 'light' | 'system')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--border-accent)] bg-[#00D4C8]/12 text-[#00D4C8]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inference Mode */}
      <div className="surface-card p-6">
        <h3 className="text-sm font-semibold">Inference Mode</h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Demonstration Mode uses bundled simulation fixtures. Real Inference
          Mode requires the FastAPI backend and a verified PyTorch checkpoint.
        </p>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => setMode('demo')}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
              mode === 'demo'
                ? 'border-[var(--border-accent)] bg-[#00D4C8]/12 text-[#00D4C8]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            Demonstration Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('real')}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
              mode === 'real'
                ? 'border-[#4F8CFF]/50 bg-[#4F8CFF]/15 text-[#4F8CFF]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            Real Inference Mode
          </button>
        </div>
      </div>

      {/* Profile Management */}
      <div className="surface-card p-6">
        <h3 className="text-sm font-semibold">User Profile</h3>
        {isGuestDemo || !isSupabaseReady || !user ? (
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            Currently operating in Guest Demonstration Mode. Sign in with a
            Supabase account to edit and persist profile metadata.
          </p>
        ) : (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block text-xs text-[var(--text-secondary)]"
              >
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user.email ?? ''}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs opacity-70"
              />
            </div>
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1 block text-xs text-[var(--text-secondary)]"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs outline-none focus:border-[#00D4C8]"
              />
            </div>
            {error && <p className="text-xs text-[#EF4444]">{error}</p>}
            {saved && (
              <p className="flex items-center gap-1.5 text-xs text-[#00D4C8]">
                <CheckCircle2 className="h-3.5 w-3.5" /> {saved}
              </p>
            )}
            <button
              type="submit"
              className="rounded-xl bg-[#00D4C8] px-4 py-2 text-xs font-semibold text-[#060B14]"
            >
              Save Profile
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
