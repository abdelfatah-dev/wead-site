import { Award, Wallet } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { listAwards } from '../../../services/awardsApi.js';
import { getStatement } from '../../../services/financeApi.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';

const money = (v) => `${Number(v || 0).toLocaleString('ar-EG')} ج.م`;

// إضافات الملف الشامل للطالب: التكريمات والاشتراك. كل كارت بيختفي لو المستخدم مالوش صلاحية عليه.
export default function StudentExtras({ studentId }) {
  const awards = useLoader(() => listAwards({ student: studentId }).catch(() => null), [studentId]);
  const statement = useLoader(() => getStatement(studentId).catch(() => null), [studentId]);
  const list = (Array.isArray(awards.data) ? awards.data : []).filter((a) => a.status !== 'cancelled');
  const st = statement.data;
  const lastPayment = st?.payments?.find((p) => p.status !== 'voided');
  return (
    <>
      {awards.data && (
        <Card title={<span><Award size={18} aria-hidden="true" /> التكريمات ({list.length})</span>}>
          {!list.length ? <p className={admin.muted}>لسه مفيش تكريمات للطالب.</p> : (
            <ul className={admin.simpleList}>
              {list.slice(0, 12).map((a) => (
                <li key={a.id}><strong>{a.title}</strong><small>{a.period?.from ? formatDate(a.period.from) : ''}</small><Badge tone={a.status === 'published' ? 'success' : 'neutral'}>{a.statusLabel}</Badge></li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {st && (
        <Card title={<span><Wallet size={18} aria-hidden="true" /> الاشتراك</span>}>
          <dl className={admin.details}>
            <div><dt>الاشتراك</dt><dd>{st.subscription ? `${money(st.subscription.amount)} ${st.subscription.cycleLabel || ''}` : 'بدون اشتراك'}</dd></div>
            <div><dt>المستحق</dt><dd>{money(st.due)}</dd></div>
            <div><dt>منه متأخر</dt><dd>{st.overdue > 0 ? <Badge tone="danger">{money(st.overdue)}</Badge> : 'لا'}</dd></div>
            <div><dt>آخر دفعة</dt><dd>{lastPayment ? `${money(lastPayment.amount)} — ${formatDate(lastPayment.day)}` : 'مفيش'}</dd></div>
          </dl>
        </Card>
      )}
    </>
  );
}
