import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom';

import { loginWithNext, withNext } from './utils/safeNext.js';
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const PublicHome = lazy(() => import('./pages/public/PublicHome.jsx'));
const QuranPage = lazy(() => import('./pages/dashboard/quran/QuranPage.jsx'));
const FinancePage = lazy(() => import('./pages/dashboard/finance/FinancePage.jsx'));
const MySalaryPage = lazy(() => import('./pages/dashboard/finance/MySalaryPage.jsx'));
const AwardsPage = lazy(() => import('./pages/dashboard/awards/AwardsPage.jsx'));
const InitiativesPage = lazy(() => import('./pages/dashboard/initiatives/InitiativesPage.jsx'));
const InitiativeDetailPage = lazy(() => import('./pages/dashboard/initiatives/InitiativeDetailPage.jsx'));
const SiteContentPage = lazy(() => import('./pages/dashboard/site/SiteContentPage.jsx'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage.jsx'));
const DashboardLayout = lazy(() => import('./pages/dashboard/DashboardLayout.jsx'));
const DashboardHome = lazy(() => import('./pages/dashboard/DashboardHome.jsx'));
const ChildrenPage = lazy(() => import('./pages/dashboard/ChildrenPage.jsx'));
const ChildProfilePage = lazy(() => import('./pages/dashboard/ChildProfilePage.jsx'));
const AdminDirectoryPage = lazy(() => import('./pages/dashboard/AdminDirectoryPage.jsx'));
const AdminOverviewPage = lazy(() => import('./pages/dashboard/admin/AdminOverviewPage.jsx'));
const SystemStatusPage = lazy(() => import('./pages/dashboard/admin/SystemStatusPage.jsx'));
const TeacherHome = lazy(() => import('./pages/dashboard/teacher/TeacherHome.jsx'));
const HalaqasPage = lazy(() => import('./pages/dashboard/teacher/HalaqasPage.jsx'));
const HalaqaPage = lazy(() => import('./pages/dashboard/teacher/HalaqaPage.jsx'));
const StudentsPage = lazy(() => import('./pages/dashboard/teacher/StudentsPage.jsx'));
const StudentProfilePage = lazy(() => import('./pages/dashboard/teacher/StudentProfilePage.jsx'));
const SessionPage = lazy(() => import('./pages/dashboard/teacher/SessionPage.jsx'));
const ReportsPage = lazy(() => import('./pages/dashboard/teacher/ReportsPage.jsx'));
const AuditPage = lazy(() => import('./pages/dashboard/admin/AuditPage.jsx'));
const RequestsPage = lazy(() => import('./pages/dashboard/requests/RequestsPage.jsx'));
const NewRequestPage = lazy(() => import('./pages/dashboard/requests/NewRequestPage.jsx'));
const RequestDetailPage = lazy(() => import('./pages/dashboard/requests/RequestDetailPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/dashboard/NotificationsPage.jsx'));
const AccountPage = lazy(() => import('./pages/dashboard/AccountPage.jsx'));
const StudentHome = lazy(() => import('./pages/dashboard/student/StudentHome.jsx'));
const StudentHomeworkPage = lazy(() => import('./pages/dashboard/student/StudentHomeworkPage.jsx'));
const StudentProgressPage = lazy(() => import('./pages/dashboard/student/StudentProgressPage.jsx'));
const MyListeningPage = lazy(() => import('./pages/dashboard/listening/MyListeningPage.jsx'));
const ProgramsPage = lazy(() => import('./pages/dashboard/programs/ProgramsPage.jsx'));
const NewProgramPage = lazy(() => import('./pages/dashboard/programs/ProgramForm.jsx'));
const ProgramDetailPage = lazy(() => import('./pages/dashboard/programs/ProgramDetailPage.jsx'));
const MessagesPage = lazy(() => import('./pages/dashboard/messages/MessagesPage.jsx'));
const ChatRoomsPage = lazy(() => import('./pages/dashboard/messages/ChatRoomsPage.jsx'));
const InitiativePage = lazy(() => import('./pages/public/InitiativePage.jsx'));
const ServicesLayout = lazy(() => import('./pages/public/services/PublicServices.jsx').then((m) => ({ default: m.ServicesLayout })));
const ServicesHub = lazy(() => import('./pages/public/services/PublicServices.jsx').then((m) => ({ default: m.ServicesHub })));
const PublicServicePage = lazy(() => import('./pages/public/services/PublicServices.jsx').then((m) => ({ default: m.PublicServicePage })));
const EducationV2Page = lazy(() => import('./pages/dashboard/education/EducationV2Page.jsx'));
const AnalyticsPage = lazy(() => import('./pages/dashboard/analytics/AnalyticsPage.jsx'));
const LivePage = lazy(() => import('./pages/dashboard/live/LivePage.jsx'));
const LiveSlot = lazy(() => import('./pages/dashboard/live/LiveSlot.jsx'));
const PeriodReportsPage = lazy(() => import('./pages/dashboard/period-reports/PeriodReportsPage.jsx'));
const PeriodReportPage = lazy(() => import('./pages/dashboard/period-reports/PeriodReportPage.jsx'));

import {
  PASSWORD_CHANGE_EVENT, SESSION_EXPIRED_EVENT, getUserRole, hasSession, hasPermission, mustChangePassword,
} from './services/api.js';
import { pageTitle } from './utils/pageTitle.js';
import { useLiveStatus } from './services/liveStatus.js';
import { DialogProvider } from './components/dashboard/DialogProvider.jsx';
import { ConnectionBanner, UpdateNotice } from './components/pwa/PwaUi.jsx';
import SetupGuide from './components/pwa/SetupGuide.jsx';
import { listenForPushNavigation } from './pwa/pushNavigation.js';
import Loader from './components/ui/Loader.jsx';
import LiveHost from './pages/dashboard/live/LiveHost.jsx';
import { applyTheme } from './utils/theme.js';

function ProtectedRoute({ children }) {
  const location = useLocation();
  if (!hasSession()) return <Navigate to={loginWithNext(location)} replace />;
  // كلمة المرور المؤقتة لازم تتغير الأول (والـbackend بيرفض باقي الطلبات لحد ما تتغير)
  if (mustChangePassword()) return <Navigate to={withNext('/change-password', location.pathname + location.search)} replace />;
  return children;
}

function SessionRoute({ children }) {
  if (!hasSession()) return <Navigate to="/login" replace />;
  return children;
}

// صفحة لصلاحية محددة (الإدارة أو من مُنح الصلاحية)
function PermissionRoute({ permission, children }) {
  if (!hasPermission(permission)) return <Navigate to="/dashboard" replace />;
  return children;
}

// إخفاء الصفحات عن الأدوار الأخرى في الواجهة؛ الحماية الفعلية في الـbackend
// WAED Live: متاحة فقط بعد تأكيد الخادم أنها مفعّلة؛ الخاملة أو غير المعروفة ← الرئيسية
function LiveRoute({ children }) {
  const status = useLiveStatus();
  if (status === 'unknown') return null;
  if (status !== 'on') return <Navigate to="/dashboard" replace />;
  return children;
}

function RoleRoute({ roles, children }) {
  if (!roles.includes(getUserRole())) return <Navigate to="/dashboard" replace />;
  return children;
}

const EDUCATORS = ['teacher', 'supervisor'];
const STAFF = ['admin', 'teacher', 'supervisor'];
const INBOX = ['parent', 'admin', 'supervisor'];
const CHAT = ['admin', 'teacher', 'supervisor', 'parent'];

function SplashReady() {
  useEffect(() => {
    const splash = document.getElementById('app-splash');
    splash?.classList.add('is-ready');
    const timer = setTimeout(() => splash?.remove(), 300);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

function RouteLoading() {
  return <Loader page text="جاري فتح الصفحة" />;
}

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

// فتح صفحة جديدة يبدأ من أولها؛ الرجوع للخلف يترك للمتصفح استعادة مكانه، وتغيير الفلاتر (replace) لا يحرك الصفحة
function PageStart() {
  const { pathname, hash, key } = useLocation();
  const type = useNavigationType();
  const last = useRef(pathname);
  useLayoutEffect(() => { applyTheme(); }, []);
  useLayoutEffect(() => {
    const moved = last.current !== pathname;
    last.current = pathname;
    if (type === 'POP' || hash || (type === 'REPLACE' && !moved)) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, key, type]);
  return null;
}

// الضغط على إشعار الجهاز والتطبيق مفتوح: الـService Worker يطلب التنقل داخل التطبيق بلا إعادة تحميل
function PushNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    return listenForPushNavigation(navigate);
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
      if (window.location.pathname !== '/login') navigate(loginWithNext(window.location), { replace: true, state: { sessionExpired: true } });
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
      <SetupGuide />
      <SessionEvents />
      <PushNavigation />
      <DocumentTitle />
      <PageStart />
      <Suspense fallback={<RouteLoading />}><Routes>
        <Route path="/" element={<PublicHome />} />
        <Route path="/initiative/:id" element={<InitiativePage />} />
        <Route path="/services" element={<ServicesLayout />}>
          <Route index element={<ServicesHub />} />
          <Route path=":service" element={<PublicServicePage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />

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
          <Route path="listening" element={<RoleRoute roles={['student', 'parent']}><MyListeningPage /></RoleRoute>} />
          <Route path="messages" element={<RoleRoute roles={CHAT}><MessagesPage /></RoleRoute>} />
          <Route path="messages/rooms" element={<RoleRoute roles={['admin']}><ChatRoomsPage /></RoleRoute>} />
          <Route path="messages/:conversationId" element={<RoleRoute roles={CHAT}><MessagesPage /></RoleRoute>} />
          <Route path="programs" element={<ProgramsPage />} />
          <Route path="programs/new" element={<RoleRoute roles={['admin']}><NewProgramPage /></RoleRoute>} />
          <Route path="programs/:programId" element={<RoleRoute roles={STAFF}><ProgramDetailPage /></RoleRoute>} />
          <Route path="quran" element={<QuranPage />} />
          <Route path="education" element={<RoleRoute roles={STAFF}><EducationV2Page /></RoleRoute>} />
          <Route path="analytics" element={<RoleRoute roles={STAFF}><AnalyticsPage /></RoleRoute>} />
          <Route path="live" element={<LiveRoute><LivePage /></LiveRoute>} />
          <Route path="live/:meetingId" element={<LiveRoute><LiveSlot /></LiveRoute>} />
          <Route path="period-reports" element={<RoleRoute roles={[...STAFF, 'parent', 'student']}><PeriodReportsPage /></RoleRoute>} />
          <Route path="period-reports/:reportId" element={<RoleRoute roles={[...STAFF, 'parent', 'student']}><PeriodReportPage /></RoleRoute>} />
          <Route path="finance" element={<PermissionRoute permission="finance"><FinancePage /></PermissionRoute>} />
          <Route path="finance/:section" element={<PermissionRoute permission="finance"><FinancePage /></PermissionRoute>} />
          <Route path="my-salary" element={<RoleRoute roles={['teacher', 'supervisor']}><MySalaryPage /></RoleRoute>} />
          <Route path="awards" element={<PermissionRoute permission="student_affairs"><AwardsPage /></PermissionRoute>} />
          <Route path="awards/:section" element={<PermissionRoute permission="student_affairs"><AwardsPage /></PermissionRoute>} />
          <Route path="initiatives" element={<InitiativesPage />} />
          <Route path="initiatives/:initiativeId" element={<InitiativeDetailPage />} />
          <Route path="site" element={<PermissionRoute permission="site_content"><SiteContentPage /></PermissionRoute>} />
          <Route path="site/:section" element={<PermissionRoute permission="site_content"><SiteContentPage /></PermissionRoute>} />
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
      </Routes><SplashReady /></Suspense>
      <LiveHost />
      </DialogProvider>
    </BrowserRouter>
  );
}
