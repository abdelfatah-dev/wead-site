import { useState } from 'react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getProgram, getProgramsReport, listPrograms, listUsers } from '../../../services/api.js';
import { addDays, todayDay } from '../../../utils/education.js';
import { DELIVERY, ENROLLMENT_STATUS, programStatusLabel } from './programLabels.js';
import s from '../family/family.module.css';
import p from './programs.module.css';
import Select from '../../../components/ui/Select.jsx';

const pct = (value) => (value === null || value === undefined ? '—' : `${value}%`);

// تقرير البرامج: فلترة بالبرنامج والمجموعة والمعلم والمشرف والفترة وحالة التسجيل.
// fixedProgram: داخل صفحة برنامج واحد.
export default function ProgramsReport({ admin, fixedProgram }) {
  const today = todayDay();
  const [filters, setFilters] = useState({ program: fixedProgram || '', group: '', teacher: '', supervisor: '', status: '', from: addDays(today, -29), to: today });
  const programs = useLoader(() => (fixedProgram ? Promise.resolve([]) : listPrograms()), [fixedProgram]);
  const groups = useLoader(() => (filters.program ? getProgram(filters.program).then((item) => item.groups) : Promise.resolve([])), [filters.program]);
  const teachers = useLoader(() => (admin ? listUsers({ role: 'teacher' }) : Promise.resolve([])), [admin]);
  const supervisors = useLoader(() => (admin ? listUsers({ role: 'supervisor' }) : Promise.resolve([])), [admin]);
  const { data, error, loading } = useLoader(() => getProgramsReport(filters), [JSON.stringify(filters)]);
  const set = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value, ...(key === 'program' ? { group: '' } : {}) }));

  return (
    <Card title={fixedProgram ? 'تقرير البرنامج' : 'تقارير البرامج'}>
      <div className={s.filters} style={{ marginBottom: 14 }}>
        {!fixedProgram && (
          <Select className={s.select} value={filters.program} onChange={set('program')} aria-label="البرنامج">
            <option value="">كل البرامج</option>
            {(programs.data || []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
          </Select>
        )}
        <Select className={s.select} value={filters.group} onChange={set('group')} aria-label="المجموعة" disabled={!filters.program}>
          <option value="">كل المجموعات</option>
          {(groups.data || []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
        </Select>
        {admin && (
          <>
            <Select className={s.select} value={filters.teacher} onChange={set('teacher')} aria-label="المعلم">
              <option value="">كل المعلمين</option>
              {(teachers.data || []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </Select>
            <Select className={s.select} value={filters.supervisor} onChange={set('supervisor')} aria-label="المشرف">
              <option value="">كل المشرفين</option>
              {(supervisors.data || []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </Select>
          </>
        )}
        <Select className={s.select} value={filters.status} onChange={set('status')} aria-label="حالة التسجيل">
          <option value="">كل حالات التسجيل</option>
          {Object.entries(ENROLLMENT_STATUS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
        </Select>
        <label className={p.row}>من <input className={s.input} style={{ width: 'auto' }} type="date" value={filters.from} max={filters.to} onChange={set('from')} /></label>
        <label className={p.row}>إلى <input className={s.input} style={{ width: 'auto' }} type="date" value={filters.to} min={filters.from} onChange={set('to')} /></label>
      </div>
      {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : (
        <div style={{ opacity: loading ? 0.6 : 1, display: 'grid', gap: 16 }}>
          <div className={`${s.stats} ${s.stats4}`}>
            {['enrolled', 'awaiting_group', 'requested', 'completed'].map((key) => (
              <div key={key} className={s.stat}><small>{ENROLLMENT_STATUS[key].label}</small><strong>{data.totals[key] || 0}</strong></div>
            ))}
          </div>
          {!fixedProgram && data.programs.length > 0 && (
            <div className={p.tableWrap}>
              <table className={p.table}>
                <thead><tr><th>البرنامج</th><th>الحالة</th><th>النوع</th><th>المجموعات</th><th>الملتحقون</th><th>الجلسات</th></tr></thead>
                <tbody>
                  {data.programs.map((row) => (
                    <tr key={row._id}>
                      <td>{row.name}</td><td>{programStatusLabel(row.status)}</td><td>{row.type || '—'}</td>
                      <td>{row.groups}</td><td>{row.enrollments.enrolled || 0}</td><td>{row.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.groups.length ? (
            <div className={p.tableWrap}>
              <table className={p.table}>
                <thead><tr><th>المجموعة</th><th>المعلم</th><th>المشرف</th><th>التقديم</th><th>الملتحقون</th><th>الجلسات</th><th>الحضور</th><th>إنجاز الواجبات</th></tr></thead>
                <tbody>
                  {data.groups.map((row) => (
                    <tr key={row._id}>
                      <td>{row.name}</td><td>{row.teacher?.name || '—'}</td><td>{row.supervisor?.name || '—'}</td>
                      <td>{DELIVERY[row.deliveryMode] || '—'}</td><td>{row.enrollments.enrolled || 0}</td>
                      <td>{row.sessions}</td><td>{pct(row.attendanceRate)}</td><td>{pct(row.homeworkRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState>لا توجد مجموعات بهذه التصفية.</EmptyState>}
          <p className={s.note}>الفترة: {data.period.from} إلى {data.period.to}. الحضور ونسبة الواجبات من الجلسات المسجلة فعلًا.</p>
        </div>
      )}
    </Card>
  );
}
