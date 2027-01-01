import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import GlowCursor from './components/GlowCursor';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OverviewPage } from './pages/OverviewPage';
import { NewScanPage } from './pages/NewScanPage';
import { ResultsPage } from './pages/ResultsPage';
import { ScanHistoryPage } from './pages/ScanHistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function GlowCursorOverlay() {
  const { resolvedTheme } = useTheme();
  const light = resolvedTheme === 'light';

  return (
    <GlowCursor
      color={light ? '#64748b' : '#cbd5e1'}
      secondaryColor={light ? '#94a3b8' : '#94a3b8'}
      intensity={light ? 0.28 : 0.32}
      trailWidth={1.6}
      linger={0.55}
      glow={0}
      hotspot={0.12}
      clickBurst={false}
      blendMode={light ? 'multiply' : 'screen'}
      theme={resolvedTheme}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        pointerEvents: 'none',
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
          <GlowCursorOverlay />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<OverviewPage />} />
                <Route path="new-scan" element={<NewScanPage />} />
                <Route path="results/:id" element={<ResultsPage />} />
                <Route path="history" element={<ScanHistoryPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="model-performance" element={<ModelPerformancePage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
