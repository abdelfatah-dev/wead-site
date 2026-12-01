
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import LoginPage from './pages/LoginPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';

import DashboardLayout from './pages/dashboard/DashboardLayout.jsx';
import DashboardHome from './pages/dashboard/DashboardHome.jsx';
import PlaceholderPage from './pages/dashboard/PlaceholderPage.jsx';

import ChildrenPage from './pages/dashboard/ChildrenPage.jsx';
import ChildProfilePage from './pages/dashboard/ChildProfilePage.jsx';
import WorkspacesPage from './pages/dashboard/WorkspacesPage.jsx';
import AdminDirectoryPage from './pages/dashboard/AdminDirectoryPage.jsx';

import { NAV_ITEMS } from './config/navigation.js';
import { hasSession } from './services/api.js';

function ProtectedRoute({ children }) {
  if (!hasSession()) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />

        <Route
          path="/change-password"
          element={
            <ProtectedRoute>
              <ChangePasswordPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHome />} />
          <Route path="children" element={<ChildrenPage />} />
          <Route path="children/:childId" element={<ChildProfilePage />} />
          <Route path="workspaces" element={<WorkspacesPage />} />
          <Route path="workspaces/:role" element={<WorkspacesPage />} />
          <Route path="admin/:section" element={<AdminDirectoryPage />} />
          <Route path="admin/:section/:recordId" element={<AdminDirectoryPage />} />

          {NAV_ITEMS.filter((i) => !i.end && !i.ready).map((item) => (
            <Route
              key={item.key}
              path={item.to.replace('/dashboard/', '')}
              element={<PlaceholderPage item={item} />}
            />
          ))}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
