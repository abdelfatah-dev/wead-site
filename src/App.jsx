import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';

import LoginPage from './pages/LoginPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';

import DashboardLayout from './pages/dashboard/DashboardLayout.jsx';
import DashboardHome from './pages/dashboard/DashboardHome.jsx';

import ChildrenPage from './pages/dashboard/ChildrenPage.jsx';
import ChildProfilePage from './pages/dashboard/ChildProfilePage.jsx';
import AdminDirectoryPage from './pages/dashboard/AdminDirectoryPage.jsx';
import AdminOverviewPage from './pages/dashboard/admin/AdminOverviewPage.jsx';
import SystemStatusPage from './pages/dashboard/admin/SystemStatusPage.jsx';

import {
  PASSWORD_CHANGE_EVENT, SESSION_EXPIRED_EVENT, getUserRole, hasSession, mustChangePassword,
} from './services/api.js';

function ProtectedRoute({ children }) {
  if (!hasSession()) return <Navigate to="/" replace />;
  // كلمة المرور المؤقتة لازم تتغير الأول (والـbackend بيرفض باقي الطلبات لحد ما تتغير)
  if (mustChangePassword()) return <Navigate to="/change-password" replace />;
  return children;
}

function SessionRoute({ children }) {
  if (!hasSession()) return <Navigate to="/" replace />;
  return children;
}

// إخفاء الصفحات عن الأدوار الأخرى في الواجهة؛ الحماية الفعلية في الـbackend
function RoleRoute({ roles, children }) {
  if (!roles.includes(getUserRole())) return <Navigate to="/dashboard" replace />;
  return children;
}

const HomeByRole = () => (getUserRole() === 'admin' ? <AdminOverviewPage /> : <DashboardHome />);

// انتهاء الجلسة أو طلب تغيير كلمة المرور من أي صفحة → توجيه واحد واضح بدون حلقات
function SessionEvents() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const onExpired = () => {
      if (pathname !== '/') navigate('/', { replace: true, state: { sessionExpired: true } });
    };
    const onPasswordChange = () => {
      if (pathname !== '/change-password') navigate('/change-password', { replace: true });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    };
  }, [navigate, pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionEvents />
      <Routes>
        <Route path="/" element={<LoginPage />} />

        <Route
          path="/change-password"
          element={
            <SessionRoute>
              <ChangePasswordPage />
            </SessionRoute>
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
          <Route path="system" element={<RoleRoute roles={['admin']}><SystemStatusPage /></RoleRoute>} />
          <Route path="admin/:section" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />
          <Route path="admin/:section/:recordId" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />
          {/* الصفحات غير المكتملة ومعاينات البيانات الوهمية غير متاحة في التشغيل الفعلي */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
