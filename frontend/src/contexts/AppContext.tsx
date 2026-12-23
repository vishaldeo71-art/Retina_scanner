import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';
import { DEMO_MODEL_STATUS, DEMO_SCANS } from '../data/demoFixtures';
import type { AppMode, ModelStatusResponse, ScanRecord } from '../types';

interface AppContextValue {
  mode: AppMode;
  setMode: (next: AppMode) => void;
  backendOnline: boolean;
  modelStatus: ModelStatusResponse;
  scans: ScanRecord[];
  addScanRecord: (scan: ScanRecord) => void;
  removeScanRecord: (id: string) => void;
  getScanById: (id: string) => ScanRecord | undefined;
  refreshStatus: () => Promise<void>;
  refreshScans: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [mode, setMode] = useState<AppMode>(user ? 'real' : 'demo');
  return <DashboardState key={mode} mode={mode} setMode={setMode}>{children}</DashboardState>;
}

function DashboardState({ children, mode, setMode }: React.PropsWithChildren<Pick<AppContextValue, 'mode' | 'setMode'>>) {
  const [backendOnline, setBackendOnline] = useState(false);
  const [modelStatus, setModelStatus] = useState<ModelStatusResponse>(DEMO_MODEL_STATUS);
  const [scans, setScans] = useState<ScanRecord[]>(mode === 'demo' ? DEMO_SCANS : []);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await api.getModelStatus();
      setBackendOnline(true);
      setModelStatus(status);
    } catch {
      setBackendOnline(false);
      setModelStatus(DEMO_MODEL_STATUS);
    }
  }, []);

  const refreshScans = useCallback(async () => {
    if (mode === 'demo' || !backendOnline) return;
    try {
      const res = await api.getScans({ page: 1, page_size: 50 });
      setScans(res.items.filter(scan => !scan.is_demo));
    } catch {
      // Preserve this account's current records if the API is unavailable.
    }
  }, [mode, backendOnline]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    refreshScans();
  }, [refreshScans]);

  const addScanRecord = (scan: ScanRecord) => {
    setScans((prev) => [scan, ...prev.filter((s) => s.id !== scan.id)]);
  };

  const removeScanRecord = (id: string) => {
    setScans((prev) => prev.filter((s) => s.id !== id));
  };

  const getScanById = (id: string) => scans.find((s) => s.id === id);

  return (
    <AppContext.Provider
      value={{
        mode,
        setMode,
        backendOnline,
        modelStatus,
        scans,
        addScanRecord,
        removeScanRecord,
        getScanById,
        refreshStatus,
        refreshScans,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
