import { useState } from 'react';
import { Info, Trophy } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getInitiativeLeaderboard } from '../../../services/initiativesApi.js';
import { Tabs } from '../family/shared.jsx';
import { shortDay } from './labels.js';
import s from './initiatives.module.css';

const RANGES = [{ key: 'week', label: 'هذا الأسبوع' }, { key: 'month', label: 'هذا الشهر' }, { key: 'all', label: 'كامل المبادرة' }];
const fmt = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 }).format(n);

// ترتيب داخلي فقط: بلا صور أو تسجيلات، وبلا ذكر لغير المشاركين
export default function LeaderboardPanel({ initiativeId }) {
  const [range, setRange] = useState('week');
  const { data, error, loading } = useLoader(() => getInitiativeLeaderboard(initiativeId, range), [initiativeId, range]);
  const order = data?.top?.length === 3 ? [data.top[1], data.top[0], data.top[2]] : data?.top || [];
  return (
    <div className={s.stack}>
      <Tabs tabs={RANGES} value={range} onChange={setRange} label="فترة الترتيب" />
      {loading && !data && <Card><EmptyState>جاري تحميل الترتيب…</EmptyState></Card>}
      {error && <Card><EmptyState>{error}</EmptyState></Card>}
      {data && (
        <>
          <Card title="الأوائل">
            {data.top.length ? (
              <div className={s.podium}>
                {order.map((row) => (
                  <div key={row.rank} className={`${s.place} ${row.rank === 1 ? s.place1 : ''}`}>
                    <span className={s.medal}>{row.rank === 1 ? <Trophy size={17} aria-label="الأول" /> : fmt(row.rank)}</span>
                    <strong>{row.name}</strong>
                    <small>{fmt(row.points)} نقطة · {fmt(row.approvedDays)} يوم</small>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={Trophy}>لا توجد مشاركات معتمدة في هذه الفترة بعد.</EmptyState>}
            {data.mine?.length > 0 && (
              <ul className={s.list} style={{ marginTop: 12 }}>
                {data.mine.map((m) => (
                  <li key={m.id} className={s.item}>
                    <div><strong>{m.name}</strong><small>{m.rank ? `الترتيب ${fmt(m.rank)} من ${fmt(data.participantCount)}` : 'لم تُحتسب له مشاركات في هذه الفترة'}</small></div>
                    <small>{fmt(m.points)} نقطة · استمرارية {fmt(m.streak)}</small>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="الحلقات حسب نسبة المشاركة">
            {data.halaqas.length ? data.halaqas.map((g) => (
              <div key={g.id} className={s.rateRow}>
                <div className={s.rateHead}><strong>{fmt(g.rank)}. {g.name}</strong><span>{fmt(g.rate)}٪ <small>({fmt(g.approved)} من {fmt(g.possible)})</small></span></div>
                <div className={s.bar} aria-hidden="true"><span style={{ width: `${Math.min(100, g.rate)}%` }} /></div>
              </div>
            )) : <EmptyState>لا توجد حلقات مشاركة.</EmptyState>}
            <p className={s.note} style={{ marginTop: 10 }}><Info size={15} aria-hidden="true" />
              {data.period.from <= data.period.to ? `الفترة من ${shortDay(data.period.from)} إلى ${shortDay(data.period.to)} · ${fmt(data.elapsedDays)} يوم محتسب. ` : ''}{data.rules}
            </p>
          </Card>
          {data.participants && (
            <Card title={`كل المشاركين (${fmt(data.participantCount)})`}>
              {data.participants.length ? (
                <div className={s.tableWrap}>
                  <table>
                    <thead><tr><th>#</th><th>الطالب</th><th>النقاط</th><th>الأيام</th><th>الاستمرارية</th></tr></thead>
                    <tbody>{data.participants.map((r) => <tr key={r.rank}><td>{fmt(r.rank)}</td><td>{r.name}</td><td>{fmt(r.points)}</td><td>{fmt(r.approvedDays)}</td><td>{fmt(r.streak)}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <EmptyState>لا يوجد مشاركون في هذه الفترة.</EmptyState>}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
