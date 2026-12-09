import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, Lock, LockOpen, Send } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  closeRequest, getRequest, getRequestMessages, getUserRole, listAssignees, reopenRequest, sendRequestMessage, updateRequest,
} from '../../../services/api.js';
import { REQUEST_STATUS, REQUEST_TYPE_LABELS, requestStatusLabel } from '../../../utils/labels.js';
import { formatDate } from '../../../utils/format.js';
import { RequestStatus } from '../family/shared.jsx';
import s from '../family/family.module.css';
import Select from '../../../components/ui/Select.jsx';

const dateTime = (value) => formatDate(value, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const HISTORY_TEXT = {
  created: () => 'تم إرسال الطلب',
  reply: (row, staff) => `رد ${staff ? row.by || 'المركز' : 'المركز'}${row.from !== row.to ? ` — ${requestStatusLabel(row.to, staff)}` : ''}`,
  parent_reply: (row, staff) => `رد ولي الأمر${row.from !== row.to ? ` — ${requestStatusLabel(row.to, staff)}` : ''}`,
  status: (row, staff) => `تغيرت الحالة إلى «${requestStatusLabel(row.to, staff)}»${staff && row.by ? ` بواسطة ${row.by}` : ''}`,
  assign: (row) => (row.to ? `أُسند إلى ${row.to}${row.by ? ` بواسطة ${row.by}` : ''}` : `أُلغي الإسناد${row.by ? ` بواسطة ${row.by}` : ''}`),
  close: (row, staff) => `أُغلق الطلب${staff && row.by ? ` بواسطة ${row.by}` : ''}`,
  reopen: (row, staff) => `أُعيد فتح الطلب${staff && row.by ? ` بواسطة ${row.by}` : ''}`,
};

export default function RequestDetailPage() {
  const { requestId } = useParams();
  const location = useLocation();
  const staff = getUserRole() !== 'parent';
  const { data, error, reload, setData } = useLoader(() => getRequest(requestId), [requestId]);
  const [older, setOlder] = useState({ items: [], hasMore: null, busy: false });
  const created = location.state?.created;

  if (error) return <Card><EmptyState>{error}</EmptyState></Card>;
  if (!data) return <Card><EmptyState>جاري التحميل...</EmptyState></Card>;

  const { request, messages, history, permissions } = data;
  const hasMore = older.hasMore ?? messages.hasMore;
  const thread = [...older.items, ...messages.items];
  const loadOlder = async () => {
    setOlder((o) => ({ ...o, busy: true }));
    try {
      const page = await getRequestMessages(requestId, thread[0]?.id);
      setOlder((o) => ({ items: [...page.items, ...o.items], hasMore: page.hasMore, busy: false }));
    } catch {
      setOlder((o) => ({ ...o, busy: false }));
    }
  };
  // عرض الرسالة فورًا، ثم تحديث الحالة والسجل من الخادم
  const appendMessage = (message, status) => {
    setData({
      ...data,
      request: { ...data.request, status: status ?? data.request.status },
      messages: { ...data.messages, items: [...data.messages.items, message] },
    });
    reload();
  };

  return (
    <div className={s.page}>
      <Link to="/dashboard/requests" className={s.back}><ArrowRight size={16} aria-hidden="true" />{staff ? 'العودة إلى الطلبات' : 'العودة إلى طلباتي'}</Link>
      {created && <p className={s.success} role="status">{created}. سنرد عليك في أقرب وقت.</p>}

      <Card>
        <div className={s.pageHead}>
          <div>
            <h2>#{request.number} · {request.subject}</h2>
            <p>
              {REQUEST_TYPE_LABELS[request.type]}{request.student ? ` · ${request.student.name}` : ''} · أُرسل {dateTime(request.createdAt)}
              {staff && request.parent ? ` · ولي الأمر: ${request.parent.name}${request.parent.phone ? ` (${request.parent.phone})` : ''}` : ''}
            </p>
          </div>
          <RequestStatus status={request.status} staff={staff} />
        </div>
        {!staff && request.status === 'awaiting_parent' && (
          <p className={s.alert + ' ' + s.alert_danger}>المركز يحتاج توضيحًا منك. اكتب ردك في الأسفل.</p>
        )}
      </Card>

      <div className={s.grid}>
        <Card title="المحادثة" className={s.span8}>
          {hasMore && <button type="button" className={s.linkBtn} onClick={loadOlder} disabled={older.busy}>{older.busy ? 'جاري التحميل...' : 'عرض الرسائل الأقدم'}</button>}
          <div className={s.thread}>
            {thread.map((message) => (
              <div key={message.id} className={`${s.msg} ${message.internal ? s.msgInternal : message.from === 'parent' ? s.msgParent : s.msgCenter}`}>
                <small>
                  {message.internal ? `ملاحظة داخلية — ${message.author}` : staff ? (message.from === 'parent' ? `ولي الأمر — ${message.author}` : message.author) : message.author} · {dateTime(message.createdAt)}
                </small>
                {message.body}
              </div>
            ))}
          </div>
          {permissions.reply ? (
            <Composer requestId={request.id} staff={staff} status={request.status} onSent={appendMessage} />
          ) : (
            <p className={s.note}>هذا الطلب مغلق. إذا احتجت شيئًا آخر <Link to="/dashboard/requests/new" className={s.linkBtn}>أرسل طلبًا جديدًا</Link>.</p>
          )}
        </Card>

        <div className={`${s.span4} ${s.page}`}>
          {staff && <ManagePanel request={request} permissions={permissions} onUpdated={reload} />}
          <Card title={staff ? 'سجل الطلب' : 'مراحل الطلب'}>
            <ul className={s.timeline}>
              {history.map((row, index) => (
                <li key={index}><span><b>{HISTORY_TEXT[row.action]?.(row, staff) ?? row.action}</b><br />{dateTime(row.at)}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Composer({ requestId, staff, status, onSent }) {
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [askParent, setAskParent] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });
  const closed = status === 'closed';
  const asInternal = staff && (internal || closed);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setState({ busy: true, error: '' });
    try {
      const body = { body: text, ...(asInternal ? { internal: true } : {}), ...(staff && !asInternal && askParent ? { status: 'awaiting_parent' } : {}) };
      const result = await sendRequestMessage(requestId, body);
      onSent(result.data.message, result.data.status);
      setText('');
      setAskParent(false);
      setState({ busy: false, error: '' });
    } catch (err) {
      // نحتفظ بالنص المكتوب عند الخطأ
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <form className={s.composer} onSubmit={send}>
      {staff && (
        <div className={s.modeSwitch} role="radiogroup" aria-label="نوع الرسالة">
          <button type="button" role="radio" aria-checked={!asInternal} disabled={closed} className={`${s.tab} ${!asInternal ? s.tabOn : ''}`} onClick={() => setInternal(false)}>رد لولي الأمر</button>
          <button type="button" role="radio" aria-checked={asInternal} className={`${s.tab} ${asInternal ? s.tabOn : ''}`} onClick={() => setInternal(true)}>ملاحظة داخلية</button>
        </div>
      )}
      <label className={s.field}>
        <span className="srOnly">{asInternal ? 'ملاحظة داخلية' : 'الرد'}</span>
        <textarea className={s.textarea} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
          placeholder={asInternal ? 'ملاحظة للموظفين فقط — لا يراها ولي الأمر' : staff ? 'اكتب الرد الذي سيراه ولي الأمر' : 'اكتب ردك'} />
      </label>
      {staff && !asInternal && (
        <label className={s.check}><input type="checkbox" checked={askParent} onChange={(e) => setAskParent(e.target.checked)} />أطلب توضيحًا من ولي الأمر</label>
      )}
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      <div className={s.actions}>
        <button type="submit" className={s.btnPrimary} disabled={state.busy || !text.trim()}>
          <Send size={16} aria-hidden="true" />{state.busy ? 'جاري الإرسال...' : asInternal ? 'حفظ الملاحظة' : 'إرسال الرد'}
        </button>
      </div>
    </form>
  );
}

const STATUS_CHOICES = ['new', 'in_review', 'awaiting_parent', 'answered', 'resolved'];

function ManagePanel({ request, permissions, onUpdated }) {
  const assignees = useLoader(() => (permissions.assign ? listAssignees() : Promise.resolve([])), [permissions.assign]);
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const [confirmClose, setConfirmClose] = useState(false);
  const closed = request.status === 'closed';

  const run = async (action) => {
    setState({ busy: true, error: '', message: '' });
    try {
      const result = await action();
      setState({ busy: false, error: '', message: result.message });
      setConfirmClose(false);
      onUpdated();
    } catch (err) {
      setState({ busy: false, error: err.message, message: '' });
    }
  };

  return (
    <Card title="إدارة الطلب">
      <div className={s.form}>
        <label className={s.field}>
          الحالة
          <Select className={s.select} value={closed ? 'closed' : request.status} disabled={closed || state.busy}
            onChange={(e) => run(() => updateRequest(request.id, { status: e.target.value, expectedStatus: request.status }))}>
            {closed && <option value="closed">مغلق</option>}
            {STATUS_CHOICES.map((key) => <option key={key} value={key}>{REQUEST_STATUS[key].staffLabel || REQUEST_STATUS[key].label}</option>)}
          </Select>
        </label>
        {permissions.assign && (
          <label className={s.field}>
            مسؤول المتابعة
            <Select className={s.select} value={request.assignee?.id || ''} disabled={state.busy}
              onChange={(e) => run(() => updateRequest(request.id, { assignee: e.target.value || null, expectedStatus: request.status }))}>
              <option value="">بدون مسؤول</option>
              {(assignees.data || []).map((user) => <option key={user.id} value={user.id}>{user.name}{user.role === 'supervisor' ? ' (مشرف)' : ''}</option>)}
            </Select>
          </label>
        )}
        {!permissions.assign && request.assignee && <p className={s.note}>المسؤول: {request.assignee.name}</p>}
        {permissions.close && (closed ? (
          <button type="button" className={s.btn} disabled={state.busy} onClick={() => run(() => reopenRequest(request.id))}><LockOpen size={16} aria-hidden="true" />إعادة فتح الطلب</button>
        ) : confirmClose ? (
          <div className={s.actions}>
            <span className={s.note}>إغلاق الطلب يمنع ولي الأمر من الرد عليه. متأكد؟</span>
            <button type="button" className={s.btnDanger} disabled={state.busy} onClick={() => run(() => closeRequest(request.id))}>نعم، أغلق الطلب</button>
            <button type="button" className={s.btn} onClick={() => setConfirmClose(false)}>تراجع</button>
          </div>
        ) : (
          <button type="button" className={s.btnDanger} onClick={() => setConfirmClose(true)}><Lock size={16} aria-hidden="true" />إغلاق الطلب</button>
        ))}
        {state.message && <p className={s.success} role="status">{state.message}</p>}
        {state.error && <p className={s.error} role="alert">{state.error}</p>}
        {request.overdue && <p className={s.error}>ينتظر ولي الأمر ردًا منذ أكثر من 48 ساعة.</p>}
      </div>
    </Card>
  );
}
