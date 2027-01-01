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
      color={light ? '#1d4ed8' : '#5f8bff'}
      secondaryColor={light ? '#0f766e' : '#00d4c8'}
      intensity={light ? 0.65 : 1.3}
      trailWidth={light ? 2.4 : 3}
      linger={light ? 0.95 : 1.4}
      glow={light ? 0.35 : 1.2}
      hotspot={light ? 0.25 : 0.8}
      clickBurst={!light}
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
