import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Megaphone, MessageSquarePlus, Search } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getUserRole, listAssignees, listHalaqas, listRequests, sendAnnouncement } from '../../../services/api.js';
import { REQUEST_STATUS, REQUEST_TYPES, REQUEST_TYPE_LABELS, requestStatusLabel } from '../../../utils/labels.js';
import { formatDate } from '../../../utils/format.js';
import { Pager, RequestRow, RequestStatus, Tabs } from '../family/shared.jsx';
import s from '../family/family.module.css';
import Select from '../../../components/ui/Select.jsx';

const PARENT_VIEWS = [{ key: '', label: 'كل الطلبات' }, { key: 'open', label: 'المفتوحة' }, { key: 'done', label: 'المنتهية' }];

// الفلاتر في الرابط حتى تبقى عند الرجوع من صفحة الطلب
function useQueryState() {
  const [params, setParams] = useSearchParams();
  const get = (key) => params.get(key) || '';
  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };
  return { get, set };
}

export default function RequestsPage() {
  return getUserRole() === 'parent' ? <ParentRequests /> : <StaffInbox />;
}

function ParentRequests() {
  const { get, set } = useQueryState();
  const query = { view: get('view'), status: get('status'), type: get('type'), page: get('page') || 1 };
  const { data, error, loading } = useLoader(() => listRequests(query), [JSON.stringify(query)]);
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div>
          <h2>طلباتي</h2>
          <p>استفساراتك وشكاواك ومتابعة ردود المركز عليها.</p>
        </div>
        <Link to="/dashboard/requests/new" className={s.btnPrimary}><MessageSquarePlus size={17} aria-hidden="true" />طلب جديد</Link>
      </div>
      <Tabs tabs={PARENT_VIEWS} value={query.view} onChange={(view) => set({ view })} label="تصفية الطلبات" />
      <div className={s.filters}>
        <Select className={s.select} value={query.type} onChange={(e) => set({ type: e.target.value })} aria-label="نوع الطلب">
          <option value="">كل الأنواع</option>
          {REQUEST_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </Select>
        <Select className={s.select} value={query.status} onChange={(e) => set({ status: e.target.value })} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.keys(REQUEST_STATUS).map((key) => <option key={key} value={key}>{requestStatusLabel(key)}</option>)}
        </Select>
      </div>
      <Card>
        {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState>
          : data.data.length ? <ul className={s.list}>{data.data.map((request) => <RequestRow key={request.id} request={request} />)}</ul>
            : <EmptyState>{query.view || query.type || query.status ? 'لا توجد طلبات بهذه التصفية.' : 'لم ترسل أي طلب بعد.'}</EmptyState>}
        {data && <Pager page={data.page} pages={data.pages} onChange={(page) => set({ page: String(page) })} disabled={loading} />}
      </Card>
    </div>
  );
}

const STAFF_VIEWS = [
  { key: 'open', label: 'المفتوحة', countKey: 'open' },
  { key: 'new', label: 'الجديدة', countKey: 'new' },
  { key: 'overdue', label: 'المتأخرة', countKey: 'overdue' },
  { key: 'mine', label: 'المسندة لي', countKey: 'mine' },
  { key: 'all', label: 'الكل' },
];

function StaffInbox() {
  const role = getUserRole();
  const { get, set } = useQueryState();
  const view = get('view') || 'open';
  const query = {
    view: view === 'all' ? '' : view, status: get('status'), type: get('type'), assignee: get('assignee'), q: get('q'), sort: get('sort'), page: get('page') || 1,
  };
  const [keyword, setKeyword] = useState(query.q);
  const [announce, setAnnounce] = useState(false);
  const { data, error, loading } = useLoader(() => listRequests(query), [JSON.stringify(query)]);
  const assignees = useLoader(() => (role === 'admin' ? listAssignees() : Promise.resolve([])), []);
  const counts = data?.counts || {};

  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div>
          <h2>طلبات أولياء الأمور</h2>
          <p>{role === 'admin' ? 'الاستفسارات والشكاوى والطلبات الواردة من أولياء الأمور.' : 'الطلبات التعليمية لطلاب حلقاتك والطلبات المسندة إليك.'}</p>
        </div>
        {role === 'admin' && <button type="button" className={s.btn} onClick={() => setAnnounce(true)}><Megaphone size={17} aria-hidden="true" />رسالة لأولياء الأمور</button>}
      </div>

      <Tabs tabs={STAFF_VIEWS.map((item) => ({ ...item, count: item.countKey ? counts[item.countKey] : 0 }))} value={view} onChange={(next) => set({ view: next })} label="عرض الطلبات" />

      <div className={s.filters}>
        <form className={s.search} onSubmit={(e) => { e.preventDefault(); set({ q: keyword.trim() }); }} role="search">
          <label className={s.searchBox}>
            <Search size={17} aria-hidden="true" />
            <input className={s.input} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="رقم الطلب أو العنوان أو اسم ولي الأمر/الطالب" aria-label="بحث في الطلبات" />
          </label>
        </form>
        <Select className={s.select} value={query.type} onChange={(e) => set({ type: e.target.value })} aria-label="نوع الطلب">
          <option value="">كل الأنواع</option>
          {REQUEST_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </Select>
        <Select className={s.select} value={query.status} onChange={(e) => set({ status: e.target.value })} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.keys(REQUEST_STATUS).map((key) => <option key={key} value={key}>{requestStatusLabel(key, true)}</option>)}
        </Select>
        {role === 'admin' && (
          <Select className={s.select} value={query.assignee} onChange={(e) => set({ assignee: e.target.value })} aria-label="المسؤول">
            <option value="">كل المسؤولين</option>
            <option value="none">بدون مسؤول</option>
            {(assignees.data || []).map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </Select>
        )}
        <Select className={s.select} value={query.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="الترتيب">
          <option value="">آخر تحديث</option>
          <option value="created">الأحدث إرسالًا</option>
          <option value="waiting">الأطول انتظارًا</option>
        </Select>
      </div>

      <Card>
        {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : data.data.length ? (
          <ul className={s.list}>
            {data.data.map((request) => (
              <li key={request.id}>
                <Link to={`/dashboard/requests/${request.id}`} className={s.itemLink}>
                  <div className={`${s.item} ${request.overdue ? s.unreadItem : ''}`}>
                    <div className={s.itemMain}>
                      <strong>#{request.number} · {request.subject}</strong>
                      <small>
                        {REQUEST_TYPE_LABELS[request.type]} · {request.parent?.name}{request.student ? ` · الطالب: ${request.student.name}` : ''}
                      </small>
                      <small>
                        أُرسل {formatDate(request.createdAt)} · آخر تحديث {formatDate(request.updatedAt)}
                        {request.assignee ? ` · المسؤول: ${request.assignee.name}` : ' · بدون مسؤول'}
                        {request.overdue ? ' · متأخر' : ''}
                      </small>
                    </div>
                    <RequestStatus status={request.status} staff />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا توجد طلبات في هذا العرض.</EmptyState>}
        {data && <Pager page={data.page} pages={data.pages} onChange={(page) => set({ page: String(page) })} disabled={loading} />}
      </Card>

      {announce && <AnnounceDialog onClose={() => setAnnounce(false)} />}
    </div>
  );
}

// رسالة مهمة من الإدارة لكل أولياء الأمور أو لأولياء أمور حلقة (تصل كإشعار)
function AnnounceDialog({ onClose }) {
  const halaqas = useLoader(() => listHalaqas({ active: true }), []);
  const [form, setForm] = useState({ title: '', body: '', halaqa: '' });
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: '' });
    try {
      const result = await sendAnnouncement({ title: form.title, body: form.body, ...(form.halaqa ? { halaqa: form.halaqa } : {}) });
      setState({ busy: false, error: '', done: result.message });
    } catch (err) {
      setState({ busy: false, error: err.message, done: '' });
    }
  };
  return (
    <Modal title="رسالة لأولياء الأمور" onClose={onClose}>
      {state.done ? (
        <div className={s.form}>
          <p className={s.success} role="status">{state.done}</p>
          <button type="button" className={s.btnPrimary} onClick={onClose}>تم</button>
        </div>
      ) : (
        <form className={s.form} onSubmit={submit}>
          <label className={s.field}>إلى
            <Select className={s.select} value={form.halaqa} onChange={(e) => setForm({ ...form, halaqa: e.target.value })}>
              <option value="">كل أولياء الأمور</option>
              {(halaqas.data || []).map((h) => <option key={h._id} value={h._id}>أولياء أمور {h.name}</option>)}
            </Select>
          </label>
          <label className={s.field}>العنوان
            <input className={s.input} value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </label>
          <label className={s.field}>نص الرسالة
            <textarea className={s.textarea} value={form.body} maxLength={400} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
            <small>{form.body.length}/400 — تصل كإشعار داخل المنصة.</small>
          </label>
          {state.error && <p className={s.error} role="alert">{state.error}</p>}
          <div className={s.actions}>
            <button type="submit" className={s.btnPrimary} disabled={state.busy}>{state.busy ? 'جاري الإرسال...' : 'إرسال'}</button>
            <button type="button" className={s.btn} onClick={onClose}>إلغاء</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
