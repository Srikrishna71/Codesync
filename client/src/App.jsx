import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

// Lazy-loaded so the heavy editor bundle (Monaco, Prettier, execution
// panel) doesn't load until someone actually opens a room, and the auth
// pages don't load for anonymous visitors who never touch them - both are
// pure Feature 6 (performance) wins with no behavior change.
const LandingPage = lazy(() => import('./pages/LandingPage'));
const EditorPage = lazy(() => import('./pages/EditorPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

function PageFallback() {
  return (
    <div className="flex min-h-full items-center justify-center bg-(--color-bg)">
      <p className="font-display text-sm text-(--color-text-muted)">Loading…</p>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        {/* Optional :roomId keeps this a single route/component instance for both
            "create" (no id yet) and "join" (id known) - the URL updates once the
            server assigns a room ID without remounting EditorPage, which previously
            caused a duplicate create-room emit after every creation. */}
        <Route path="/editor/:roomId?" element={<EditorPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}
