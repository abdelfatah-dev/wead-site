import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getMyAttendance, getMyProgress } from '../../../services/api.js';
import { AttendancePanel, ProgressPanel } from '../family/shared.jsx';
import s from '../family/family.module.css';
import ReportExportPanel from '../../../components/report/ReportExportPanel.jsx';
import Achievements from '../../../components/report/Achievements.jsx';

// حفظي وتقدمي: السور والمراجعة والإنجازات والحضور — من السجلات المكتملة فقط
export default function StudentProgressPage() {
  const { data, error } = useLoader(getMyProgress, []);
  return (
    <div className={s.page}>
      <div className={s.pageHead}><div><h2>حفظي وتقدمي</h2><p>ما حفظته وراجعته كما سجله معلمك.</p></div></div>
      {error ? <Card><EmptyState>{error}</EmptyState></Card> : !data ? <Card><EmptyState>جاري التحميل...</EmptyState></Card> : <ProgressPanel data={data} self />}
      <Achievements studentId="me" />
      <AttendancePanel load={getMyAttendance} />
      <ReportExportPanel studentId="me" allowShare={false} />
    </div>
  );
}
