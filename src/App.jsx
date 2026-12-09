import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';

import LoginPage from './pages/LoginPage.jsx';
import { loginWithNext, safeNext, withNext } from './utils/safeNext.js';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';

import DashboardLayout from './pages/dashboard/DashboardLayout.jsx';
import DashboardHome from './pages/dashboard/DashboardHome.jsx';

import ChildrenPage from './pages/dashboard/ChildrenPage.jsx';
import ChildProfilePage from './pages/dashboard/ChildProfilePage.jsx';
import AdminDirectoryPage from './pages/dashboard/AdminDirectoryPage.jsx';
import AdminOverviewPage from './pages/dashboard/admin/AdminOverviewPage.jsx';
import SystemStatusPage from './pages/dashboard/admin/SystemStatusPage.jsx';
import TeacherHome from './pages/dashboard/teacher/TeacherHome.jsx';
import HalaqasPage from './pages/dashboard/teacher/HalaqasPage.jsx';
import HalaqaPage from './pages/dashboard/teacher/HalaqaPage.jsx';
import StudentsPage from './pages/dashboard/teacher/StudentsPage.jsx';
import StudentProfilePage from './pages/dashboard/teacher/StudentProfilePage.jsx';
import SessionPage from './pages/dashboard/teacher/SessionPage.jsx';
import ReportsPage from './pages/dashboard/teacher/ReportsPage.jsx';
import AuditPage from './pages/dashboard/admin/AuditPage.jsx';
import RequestsPage from './pages/dashboard/requests/RequestsPage.jsx';
import NewRequestPage from './pages/dashboard/requests/NewRequestPage.jsx';
import RequestDetailPage from './pages/dashboard/requests/RequestDetailPage.jsx';
import NotificationsPage from './pages/dashboard/NotificationsPage.jsx';
import AccountPage from './pages/dashboard/AccountPage.jsx';
import StudentHome from './pages/dashboard/student/StudentHome.jsx';
import StudentHomeworkPage from './pages/dashboard/student/StudentHomeworkPage.jsx';
import StudentProgressPage from './pages/dashboard/student/StudentProgressPage.jsx';
import ProgramsPage from './pages/dashboard/programs/ProgramsPage.jsx';
import NewProgramPage from './pages/dashboard/programs/ProgramForm.jsx';
import ProgramDetailPage from './pages/dashboard/programs/ProgramDetailPage.jsx';
import MessagesPage from './pages/dashboard/messages/MessagesPage.jsx';
import ChatRoomsPage from './pages/dashboard/messages/ChatRoomsPage.jsx';

import {
  PASSWORD_CHANGE_EVENT, SESSION_EXPIRED_EVENT, getUserRole, hasSession, mustChangePassword,
} from './services/api.js';
import { pageTitle } from './utils/pageTitle.js';
import { DialogProvider } from './components/dashboard/DialogProvider.jsx';
import { ConnectionBanner, UpdateNotice } from './components/pwa/PwaUi.jsx';

function ProtectedRoute({ children }) {
  const location = useLocation();
  if (!hasSession()) return <Navigate to={loginWithNext(location)} replace />;
  // كلمة المرور المؤقتة لازم تتغير الأول (والـbackend بيرفض باقي الطلبات لحد ما تتغير)
  if (mustChangePassword()) return <Navigate to={withNext('/change-password', location.pathname + location.search)} replace />;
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

const EDUCATORS = ['teacher', 'supervisor'];
const STAFF = ['admin', 'teacher', 'supervisor'];
const INBOX = ['parent', 'admin', 'supervisor'];
const CHAT = ['admin', 'teacher', 'supervisor', 'parent'];

function HomeByRole() {
  const role = getUserRole();
  if (role === 'admin') return <AdminOverviewPage />;
  if (EDUCATORS.includes(role)) return <TeacherHome />;
  if (role === 'student') return <StudentHome />;
  return <DashboardHome />;
}

// عنوان تاب المتصفح يتبع الصفحة الحالية (يتحدث مع كل تنقل بدون reload)
function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pageTitle(pathname, getUserRole());
  }, [pathname]);
  return null;
}

// الضغط على إشعار الجهاز والتطبيق مفتوح: الـService Worker يطلب التنقل داخل التطبيق بلا إعادة تحميل
function PushNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (event) => {
      if (event.data?.type !== 'waed:navigate') return;
      const next = safeNext(event.data.url);
      if (next && next !== window.location.pathname + window.location.search) navigate(next);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);
  return null;
}

// انتهاء الجلسة أو طلب تغيير كلمة المرور من أي صفحة → توجيه واحد واضح بدون حلقات
function SessionEvents() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const onExpired = () => {
      // بعد إعادة الدخول يعود المستخدم لنفس المكان (إن كان مسارًا داخليًا آمنًا)
      // نقرأ المسار الحالي فعليًا: عدة طلبات قد تفشل معًا، وأولها ينقل لصفحة الدخول فلا نُسقط next بالثاني
      if (window.location.pathname !== '/') navigate(loginWithNext(window.location), { replace: true, state: { sessionExpired: true } });
    };
    const onPasswordChange = () => {
      if (pathname !== '/change-password') navigate(withNext('/change-password', window.location.pathname + window.location.search), { replace: true });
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
      <DialogProvider>
      <ConnectionBanner />
      <UpdateNotice />
      <SessionEvents />
      <PushNavigation />
      <DocumentTitle />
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
          <Route path="requests" element={<RoleRoute roles={INBOX}><RequestsPage /></RoleRoute>} />
          <Route path="requests/new" element={<RoleRoute roles={['parent']}><NewRequestPage /></RoleRoute>} />
          <Route path="requests/:requestId" element={<RoleRoute roles={INBOX}><RequestDetailPage /></RoleRoute>} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="homework" element={<RoleRoute roles={['student']}><StudentHomeworkPage /></RoleRoute>} />
          <Route path="progress" element={<RoleRoute roles={['student']}><StudentProgressPage /></RoleRoute>} />
          <Route path="messages" element={<RoleRoute roles={CHAT}><MessagesPage /></RoleRoute>} />
          <Route path="messages/rooms" element={<RoleRoute roles={['admin']}><ChatRoomsPage /></RoleRoute>} />
          <Route path="messages/:conversationId" element={<RoleRoute roles={CHAT}><MessagesPage /></RoleRoute>} />
          <Route path="programs" element={<ProgramsPage />} />
          <Route path="programs/new" element={<RoleRoute roles={['admin']}><NewProgramPage /></RoleRoute>} />
          <Route path="programs/:programId" element={<RoleRoute roles={STAFF}><ProgramDetailPage /></RoleRoute>} />
          <Route path="system" element={<RoleRoute roles={['admin']}><SystemStatusPage /></RoleRoute>} />
          <Route path="audit" element={<RoleRoute roles={['admin']}><AuditPage /></RoleRoute>} />
          {/* المعلم والمشرف (والإدارة للصفحات التفصيلية والتقارير) — الصلاحيات الفعلية في الـbackend */}
          <Route path="halaqas" element={<RoleRoute roles={EDUCATORS}><HalaqasPage /></RoleRoute>} />
          <Route path="halaqas/:halaqaId" element={<RoleRoute roles={STAFF}><HalaqaPage /></RoleRoute>} />
          <Route path="students" element={<RoleRoute roles={EDUCATORS}><StudentsPage /></RoleRoute>} />
          <Route path="students/:studentId" element={<RoleRoute roles={STAFF}><StudentProfilePage /></RoleRoute>} />
          <Route path="sessions/:sessionId" element={<RoleRoute roles={STAFF}><SessionPage /></RoleRoute>} />
          <Route path="reports" element={<RoleRoute roles={STAFF}><ReportsPage /></RoleRoute>} />
          <Route path="admin/:section" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />
          <Route path="admin/:section/:recordId" element={<RoleRoute roles={['admin']}><AdminDirectoryPage /></RoleRoute>} />
          {/* الصفحات غير المكتملة ومعاينات البيانات الوهمية غير متاحة في التشغيل الفعلي */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </DialogProvider>
    </BrowserRouter>
  );
}
