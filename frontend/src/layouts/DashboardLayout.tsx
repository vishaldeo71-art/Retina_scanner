import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/new-scan', label: 'New Scan', icon: PlusCircle },
  { to: '/dashboard/history', label: 'Scan History', icon: History },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/model-performance', label: 'Model Performance', icon: Cpu },
  { to: '/dashboard/reports', label: 'Reports', icon: FileText },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const routeTitles: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/new-scan': 'New Retinal Scan',
  '/dashboard/history': 'Scan History',
  '/dashboard/analytics': 'Screening Analytics',
  '/dashboard/model-performance': 'Model Performance',
  '/dashboard/reports': 'Screening Reports',
  '/dashboard/settings': 'Settings & Profile',
};

export function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, displayName, isGuestDemo, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { mode, setMode, backendOnline, connecting, modelStatus } = useApp();

  const pageTitle =
    routeTitles[location.pathname] ||
    (location.pathname.includes('/dashboard/results')
      ? 'Scan Analysis Results'
      : 'Dashboard');

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-accent)] bg-[#00D4C8]/12 text-[#00D4C8]">
              <Eye className="h-5 w-5" />
            </span>
            {!collapsed && (
              <span className="font-display truncate text-base font-bold">
                RetinaScan <span className="text-[#00D4C8]">AI</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav aria-label="Dashboard sidebar" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border border-[var(--border-accent)] bg-[#00D4C8]/12 text-[#00D4C8]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[#EF4444]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-4">
              <span className="font-display text-base font-bold">
                RetinaScan <span className="text-[#00D4C8]">AI</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1 text-[var(--text-secondary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#00D4C8]/12 text-[#00D4C8]'
                          : 'text-[var(--text-secondary)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-[var(--border-subtle)] p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-[#EF4444]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              {pageTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mode Switch */}
            <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  mode === 'demo'
                    ? 'bg-[#00D4C8]/18 text-[#00D4C8]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Demo
              </button>
              <button
                type="button"
                onClick={() => setMode('real')}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  mode === 'real'
                    ? 'bg-[#4F8CFF]/20 text-[#4F8CFF]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Real Model
              </button>
            </div>

            {/* Backend Connection Status */}
            <div className="hidden items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 font-mono-tech text-[11px] sm:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendOnline ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                }`}
              />
              <span className="text-[var(--text-secondary)]">
                API: {backendOnline ? 'Online' : connecting ? 'Connecting...' : 'Offline'}
              </span>
            </div>

            {/* Model Availability */}
            <div className="hidden items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 font-mono-tech text-[11px] md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  modelStatus.checkpoint_loaded ? 'bg-[#00D4C8]' : 'bg-[#F59E0B]'
                }`}
              />
              <span className="text-[var(--text-secondary)]">
                {modelStatus.checkpoint_loaded
                  ? modelStatus.active_model
                  : 'Model: Checkpoint Pending'}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link
              to="/dashboard/settings"
              className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#4F8CFF]/20 font-mono-tech text-[10px] text-[#4F8CFF]">
                {displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-[120px] truncate sm:inline">
                {displayName}
              </span>
              {isGuestDemo && (
                <span className="rounded bg-[#00D4C8]/15 px-1.5 py-0.5 font-mono-tech text-[10px] text-[#00D4C8]">
                  GUEST
                </span>
              )}
            </Link>
          </div>
        </header>

        {mode === 'demo' && (
          <div className="border-b border-[var(--border-accent)] bg-[#00D4C8]/8 px-4 py-2 text-xs text-[#00D4C8] sm:px-6">
            <strong>Demonstration Mode Active:</strong> Displaying bundled simulation
            fixtures. Simulated results are not real clinical inference.
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6">
          {user && (
            <p className="mb-4 break-words text-sm text-[var(--text-secondary)]">
              Signed in as <strong>{displayName}</strong> · {user.email}
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
