import { useCallback, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock, Sunrise } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import LoadState from '../../../components/dashboard/LoadState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getUserRole } from '../../../services/api.js';
import { getInitiative, getInitiativeMine } from '../../../services/initiativesApi.js';
import { Tabs } from '../family/shared.jsx';
import ParticipatePanel, { HistoryPanel } from './ParticipatePanel.jsx';
import LeaderboardPanel from './LeaderboardPanel.jsx';
import GuestsPanel from './GuestsPanel.jsx';
import ReviewPanel from './ReviewPanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import { hhmmText, shortDay, windowMessage } from './labels.js';
import fam from '../family/family.module.css';
import s from './initiatives.module.css';

// مشاركة الطالب أو ابن ولي الأمر + سجله
function Participant({ initiative, studentId, role, tab }) {
  const { data, error, loading, reload, setData } = useLoader(async () => {
    const started = Date.now();
    const mine = await getInitiativeMine(initiative.id, role === 'parent' ? studentId : undefined);
    // فرق ساعة الجهاز عن الخادم (تقريبي بمنتصف زمن الطلب) — العدّاد فقط، والقرار دائمًا في الخادم
    return { mine, offset: Date.parse(mine.windowState.serverNow) - (started + Date.now()) / 2 };
  }, [initiative.id, studentId]);
  const refresh = useCallback(() => { setData(null); reload(); }, [reload, setData]);
  if ((loading && !data) || error) return <LoadState title="المشاركة" loading={loading && !data} error={error} onRetry={reload} />;
  if (!data) return null;
  return tab === 'history'
    ? <HistoryPanel mine={data.mine} />
    : <ParticipatePanel key={studentId} initiative={initiative} mine={data.mine} studentId={studentId} role={role} offset={data.offset} onChanged={refresh} />;
}

export default function InitiativeDetailPage() {
  const { initiativeId } = useParams();
  const role = getUserRole();
  const [params, setParams] = useSearchParams();
  const { data: initiative, error, loading, reload } = useLoader(() => getInitiative(initiativeId), [initiativeId]);
  const [student, setStudent] = useState(null);

  const participant = role === 'parent' || role === 'student';
  const tabs = useMemo(() => {
    if (!initiative) return [];
    if (initiative.access.manager) return [{ key: 'leaderboard', label: 'الترتيب' }, { key: 'review', label: 'المراجعة' }, ...(initiative.publicJoin ? [{ key: 'guests', label: 'الزوار' }] : []), { key: 'settings', label: 'الإعدادات' }];
    if (participant) return [{ key: 'today', label: 'مشاركة اليوم' }, { key: 'leaderboard', label: 'الترتيب' }, { key: 'history', label: 'السجل' }];
    return [{ key: 'leaderboard', label: 'الترتيب' }];
  }, [initiative, participant]);
  const tab = tabs.some((t) => t.key === params.get('tab')) ? params.get('tab') : tabs[0]?.key;
  // رابط الإشعار (?student=) يفتح على الابن المقصود مباشرة
  const linked = params.get('student');
  const setTab = (value) => setParams({ tab: value, ...(linked ? { student: linked } : {}) }, { replace: true });

  if ((loading && !initiative) || error) return <LoadState title="المبادرة" loading={loading && !initiative} error={error} onRetry={reload} />;
  if (!initiative) return null;
  const studentId = student
    || (linked && initiative.students.some((st) => String(st.id) === linked) ? initiative.students.find((st) => String(st.id) === linked).id : null)
    || initiative.students[0]?.id;

  return (
    <div className={fam.page}>
      <Link to="/dashboard/initiatives" className={fam.back}><ArrowRight size={16} aria-hidden="true" />كل المبادرات</Link>
      <section className={s.hero}>
        <h2>{initiative.preset === 'fajr' && <Sunrise size={22} aria-hidden="true" />}{initiative.name}</h2>
        {initiative.description && <p>{initiative.description}</p>}
        <div className={s.heroMeta}>
          <span className={s.heroChip}><CalendarDays size={14} aria-hidden="true" />{shortDay(initiative.startDay)} — {shortDay(initiative.endDay)}</span>
          <span className={s.heroChip}><Clock size={14} aria-hidden="true" />يوميًا من {hhmmText(initiative.window?.opensAt)} حتى {hhmmText(initiative.window?.closesAt)}</span>
          {initiative.status === 'active' && <span className={s.heroChip}>{windowMessage(initiative.windowState)}</span>}
        </div>
      </section>
      {role === 'parent' && initiative.students.length > 1 && (
        <div className={s.chips} role="group" aria-label="اختر الابن">
          {initiative.students.map((st) => (
            <button key={st.id} type="button" className={`${s.chip} ${studentId === st.id ? s.chipOn : ''}`} aria-pressed={studentId === st.id} onClick={() => setStudent(st.id)}>{st.name}</button>
          ))}
        </div>
      )}
      {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} label="أقسام المبادرة" />}
      {(tab === 'today' || tab === 'history') && (studentId
        ? <Participant initiative={initiative} studentId={studentId} role={role} tab={tab} />
        : <Card><EmptyState>لا يوجد طالب مشارك في هذه المبادرة.</EmptyState></Card>)}
      {tab === 'leaderboard' && <LeaderboardPanel initiativeId={initiative.id} initiative={initiative} />}
      {tab === 'review' && <ReviewPanel initiativeId={initiative.id} />}
      {tab === 'guests' && <GuestsPanel initiativeId={initiative.id} />}
      {tab === 'settings' && <SettingsPanel key={initiative.id} initiative={initiative} onSaved={reload} />}
    </div>
  );
}
