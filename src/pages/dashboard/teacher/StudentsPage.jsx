import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search, Users } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUserRole, listHalaqas, listStudents } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { ATTENDANCE_OPTIONS, ATTENDANCE_TONES, portionSummary, relativeDay } from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';
import Select from '../../../components/ui/Select.jsx';

const ATT_LABEL = Object.fromEntries(ATTENDANCE_OPTIONS);

function lastText(last) {
  if (!last) return 'لا توجد متابعة بعد';
  const parts = [relativeDay(last.day)];
  if (last.memorization?.surah) parts.push(`حفظ: ${portionSummary(last.memorization)}`);
  else if (last.review?.surah) parts.push(`مراجعة: ${portionSummary(last.review)}`);
  return parts.join(' · ');
}

// طلاب المعلم/المشرف مع آخر متابعة — بحث وتصفية بالحلقة
export default function StudentsPage() {
  const isTeacher = getUserRole() === 'teacher';
  const [query, setQuery] = useState('');
  const [keyword, setKeyword] = useState('');
  const [halaqa, setHalaqa] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const halaqas = useLoader(() => listHalaqas({ active: 'true' }), []);
  const params = useMemo(() => ({ keyword, halaqa, active: 'true' }), [keyword, halaqa]);
  const { data, loading, error, reload } = useLoader(() => listStudents(params), [params]);
  const students = data ?? [];

  return (
    <div className={s.page}>
      <header className={admin.heading}>
        <div className={admin.titleGroup}>
          <span className={admin.icon}><Users size={22} /></span>
          <div><h2>{isTeacher ? 'طلابي' : 'الطلاب'}</h2><p>افتح ملف الطالب لمتابعة حفظه وحضوره وواجباته.</p></div>
        </div>
      </header>
      <Card>
        <div className={admin.filters}>
          <label className={admin.search}>
            <Search size={18} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث باسم الطالب" aria-label="البحث باسم الطالب" />
          </label>
          {(halaqas.data?.length ?? 0) > 1 && (
            <label className={admin.statusFilter}>
              <span>الحلقة</span>
              <Select value={halaqa} onChange={(event) => setHalaqa(event.target.value)}>
                <option value="">كل الحلقات</option>
                {halaqas.data.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
              </Select>
            </label>
          )}
        </div>
        {error ? (
          <div className={admin.loadError} role="alert"><span>{error}</span>
            <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
          </div>
        ) : loading && !data ? (
          <EmptyState>جاري التحميل...</EmptyState>
        ) : students.length ? (
          <ul className={edu.list}>
            {students.map((student) => (
              <li key={student._id}>
                <Link className={edu.item} to={`/dashboard/students/${student._id}`}>
                  <span className={edu.itemMain}>
                    <strong>{student.fullName}</strong>
                    <small>{student.halaqa?.name ?? 'بدون حلقة'}{student.level ? ` · ${student.level}` : ''}</small>
                    <small>{lastText(student.lastFollowUp)}</small>
                  </span>
                  {student.lastFollowUp && (
                    <span className={edu.itemSide}>
                      <Badge tone={ATTENDANCE_TONES[student.lastFollowUp.attendance]}>{ATT_LABEL[student.lastFollowUp.attendance]}</Badge>
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Users}>{keyword || halaqa ? 'لا توجد نتائج مطابقة.' : 'لا يوجد طلاب في حلقاتك بعد.'}</EmptyState>
        )}
        {!error && data && <p className={admin.count}>عدد الطلاب: {students.length}</p>}
      </Card>
    </div>
  );
}
