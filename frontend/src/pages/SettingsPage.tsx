import { PageHead } from '../layouts/DashboardLayout';
import { useState, type FormEvent } from 'react';
import { CheckCircle2, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';

export function SettingsPage() {
  const { user, isGuestDemo, displayName, updateProfile, isSupabaseReady } =
    useAuth();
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
    <div className="space-y-6">
      <PageHead
        tag="Workspace settings"
        title="Settings"
        description="Manage your profile, appearance and analysis preferences."
      >
        {false}
      </PageHead>
      <div className="grid gap-5 xl:grid-cols-[2fr_1fr] items-start">
        <div className="flex flex-col gap-4">
          {/* Theme Preference (3-state: Dark, Light, System) */}
          <div className="surface-card p-6">
            <h3 className="text-sm font-semibold">Appearance</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Dark mode is enabled by default for low-glare medical imaging
              review.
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
                    onClick={() =>
                      setTheme(opt.id as 'dark' | 'light' | 'system')
                    }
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

          {/* Analysis mode */}
          <div className="surface-card p-6">
            <h3 className="text-sm font-semibold">Analysis mode</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Demo mode uses simulated results. Real model analysis requires the
              scan server and a loaded research model.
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
                Real Analysis mode
              </button>
            </div>
          </div>

          {/* Profile Management */}
          <div className="surface-card p-6 order-first">
            <h3 className="text-sm font-semibold">Profile &amp; permissions</h3>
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
        <section className="surface-card p-6 space-y-4">
          <span className="tile">
            <CheckCircle2 size={20} />
          </span>
          <h2>Workspace access</h2>
          <p>{isGuestDemo ? 'Guest session' : 'Signed in as ' + displayName}</p>
          <p>
            {mode === 'demo'
              ? 'Demo results use simulated data.'
              : 'Real model scores are for research use only.'}
          </p>
          <p>
            Saving private scan history requires a signed-in account and
            explicit consent for each upload.
          </p>
        </section>
      </div>
    </div>
  );
}
