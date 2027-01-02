import { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import AnimatedList from '../components/AnimatedList';
import BlurText from '../components/BlurText';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CloudUpload,
  Cpu,
  Eye,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import './workspace.css';

const items = [
  ['', 'Overview', LayoutDashboard],
  ['/new-scan', 'Upload scan', CloudUpload],
  ['/reports', 'Reports', FileText],
  ['/history', 'My scans', FolderOpen],
  ['/analytics', 'Analytics', BarChart3],
  ['/model-performance', 'Model performance', Cpu],
  ['/settings', 'Settings', Settings],
] as const;

export function PageHead({
  title,
  description,
  children,
}: {
  tag: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="pagehead">
      <div>
        <h1>{reduced ? title : <BlurText text={title} blur={3} distance={5} stepDuration={0.12} delay={24} trigger="load" />}</h1>
        <p>{description}</p>
      </div>
      {children ?? (
        <Link className="primary" to="/dashboard/new-scan">
          <CloudUpload size={17} />
          Upload new scan
        </Link>
      )}
    </div>
  );
}

export function DashboardLayout() {
  const palette = useRef<HTMLDialogElement>(null);
  const [quick, setQuick] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuick(v => !v);
      }
      if (event.key === 'Escape') show(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (quick) {
      palette.current?.showModal();
      palette.current?.querySelector<HTMLElement>('[role=listbox]')?.focus();
    } else palette.current?.close();
  }, [quick]);
  const [collapsed, collapse] = useState(false);
  const [open, show] = useState(false);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { displayName, isGuestDemo, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { mode, setMode, backendOnline, connecting, modelStatus, scans } =
    useApp();
  const name = isGuestDemo ? 'Guest Researcher' : displayName;
  const account = (
    <>
      <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
      <span className="identity">
        {name}
        <small>{isGuestDemo ? 'Guest' : 'Researcher'}</small>
      </span>
    </>
  );
  const ready = backendOnline && modelStatus.checkpoint_loaded;
  return (
    <div
      className={'desk ' + (collapsed ? 'mini ' : '') + (open ? 'shown' : '')}
    >
      <dialog className="jump" ref={palette} aria-label="Go to dashboard page" onClose={()=>setQuick(false)}
        onClick={e=>{if(e.target===e.currentTarget)setQuick(false)}}>
        <div className="p-4">
          <div className="flex items-center justify-between px-2 pb-3"><strong>Go to</strong><button onClick={()=>setQuick(false)} aria-label="Close shortcuts"><X size={18}/></button></div>
          {quick && <AnimatedList items={items.map(([path,title,Icon])=>({id:path,title,icon:<Icon size={17}/>}))}
            theme={resolvedTheme} width="100%" maxHeight="60vh" frame={false} showGradients={false} initialSelectedIndex={0}
            animation={reduced?'none':'fade'} stagger={18} accentColor="var(--jade)"
            onItemSelect={(_,i)=>{setQuick(false);show(false);navigate('/dashboard'+items[i][0]);}}/>}
        </div>
      </dialog>
      {open && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => show(false)}
        />
      )}
      <aside>
        <div className="brand">
          <Link to="/">
            <Eye size={32} />
            <span>
              retina<b>scan</b>
            </span>
          </Link>
          <button
            aria-label="Close"
            className="lg:hidden"
            onClick={() => show(false)}
          >
            <X />
          </button>
        </div>
        <label className="switch">
          <span className="avatar">{mode === 'demo' ? 'D' : 'R'}</span>
          <span>
            Workspace
            <strong>{mode === 'demo' ? 'Demo lab' : 'Real model'}</strong>
          </span>
          <ChevronDown size={15} />
          <select
            aria-label="Workspace mode"
            value={mode}
            onChange={(e) => {
              if (pathname.includes('/results/')) navigate('/dashboard');
              setMode(e.target.value === 'demo' ? 'demo' : 'real');
            }}
          >
            <option value="demo">Demo lab</option>
            <option value="real">Real model</option>
          </select>
        </label>
        <button className="quicklink" title="Go to page (Ctrl + K)" onClick={()=>setQuick(true)}><Search size={16}/><span>Go to</span><kbd>Ctrl K</kbd></button>
        <nav>
          {items.map(([path, label, Icon], i) => (
            <div key={path}>
              {(i === 0 || i === 6) && (
                <div className="navtag">{i ? 'Manage' : 'Workspace'}</div>
              )}
              <NavLink
                end={!i}
                title={label}
                to={'/dashboard' + path}
                onClick={() => show(false)}
              >
                {!reduced && pathname === '/dashboard'+path && <motion.i className="rail-mark" layoutId="rail-mark" transition={{type:'spring',stiffness:420,damping:36}}/>}
                <Icon size={18} />
                <span>{label}</span>

              </NavLink>
            </div>
          ))}
        </nav>
        <Link to="/#workflow" className="guide">
          <CircleHelp size={18} />
          <span>
            Screening guide ↗
          </span>
        </Link>
        <Link
          className="profile"
          to="/dashboard/settings"
          onClick={() => show(false)}
        >
          {account}
        </Link>
        <button
          className="collapsebar"
          title="Toggle sidebar"
          onClick={() => collapse(!collapsed)}
        >
          <PanelLeftClose size={17} />
          <span>Collapse sidebar</span>
        </button>
      </aside>
      <div className="work">
        <header className="topbar">
          <button
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => show(true)}
          >
            <Menu size={21} />
          </button>
          <span className="hidden md:inline">
            {mode === 'demo' ? 'Demo workspace' : 'Research workspace'}
          </span>
          <ChevronRight size={14} className="hidden md:inline" />
          <strong className="mr-auto">
            {items.find(([path]) => pathname === '/dashboard' + path)?.[1] ??
              'Scan results'}
          </strong>
          <Link
            to="/dashboard/model-performance"
            className={'health ' + (ready ? 'ready' : '')}
          >
            {ready
              ? 'Model online'
              : connecting
                ? 'Connecting'
                : backendOnline
                  ? 'Model unavailable'
                  : 'API offline'}
          </Link>
          <Link to="/dashboard/history?search=1" title="Search scans">
            <Search size={18} />
          </Link>
          <Link
            className="relative"
            to="/dashboard/history?filter=review"
            title="Scans flagged for review"
          >
            <Bell size={18} />
            {scans.some((s) => s.analysis_status === 'flagged_for_review') && (
              <i className="absolute -top-0.5 right-0 size-2 rounded-full bg-red-400" />
            )}
          </Link>
          <button onClick={toggleTheme} title="Toggle theme">
            {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <details key={pathname}>
            <summary>
              {account}
              <ChevronDown size={15} />
            </summary>
            <div className="surface-card absolute right-0 top-12 w-44 p-3 shadow-xl">
              <Link className="block p-2" to="/dashboard/settings">
                Settings
              </Link>
              <button
                className="flex items-center gap-2 p-2"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
              >
                <LogOut size={15} />
                Sign out
              </button>
            </div>
          </details>
        </header>
        <main key={pathname+search}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
