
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
import AdminOverviewPage from './pages/dashboard/admin/AdminOverviewPage.jsx';
import SystemStatusPage from './pages/dashboard/admin/SystemStatusPage.jsx';

import { NAV_ITEMS } from './config/navigation.js';
import { getUserRole, hasSession } from './services/api.js';

function ProtectedRoute({ children }) {
  if (!hasSession()) return <Navigate to="/" replace />;
  return children;
}

// إخفاء الصفحات عن الأدوار الأخرى في الواجهة؛ الحماية الفعلية في الـbackend
function RoleRoute({ roles, children }) {
  if (!roles.includes(getUserRole())) return <Navigate to="/dashboard" replace />;
  return children;
}

const HomeByRole = () => (getUserRole() === 'admin' ? <AdminOverviewPage /> : <DashboardHome />);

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
          <Route index element={<HomeByRole />} />
          <Route path="children" element={<RoleRoute roles={['parent']}><ChildrenPage /></RoleRoute>} />
          <Route path="children/:childId" element={<RoleRoute roles={['parent']}><ChildProfilePage /></RoleRoute>} />
          <Route path="workspaces" element={<RoleRoute roles={['admin']}><WorkspacesPage /></RoleRoute>} />
          <Route path="workspaces/:role" element={<RoleRoute roles={['admin']}><WorkspacesPage /></RoleRoute>} />
          <Route path="system" element={<RoleRoute roles={['admin']}><SystemStatusPage /></RoleRoute>} />
          <Route path="admin/:section" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />
          <Route path="admin/:section/:recordId" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />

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
