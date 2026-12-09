import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, MessageSquareText, Plus, Search, UserMinus, UserPlus, Users } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import PickRow, { PickList } from '../../../components/ui/PickRow.jsx';
import {
  addRoomMember, createChatRoom, getChatRoom, listChatRooms, listRoomCandidates, listUsers, removeRoomMember, updateChatRoom,
} from '../../../services/api.js';
import { formatDate } from '../../../utils/format.js';
import s from './messages.module.css';
import r from './rooms.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

const TYPE_LABELS = { halaqa: 'غرفة حلقة', admin_teachers: 'الإدارة والمعلمون', admin_supervisors: 'الإدارة والمشرفون' };
const STATUS_TONE = { active: 'success', paused: 'warning', closed: 'neutral' };
const STATUS_LABEL = { active: 'نشطة', paused: 'موقوفة مؤقتًا', closed: 'مغلقة' };
const ROLE_LABEL = { admin: 'الإدارة', teacher: 'معلم', supervisor: 'مشرف', parent: 'ولي أمر' };

// إدارة الغرف والأعضاء (الإدارة فقط — الخادم يفرض ذلك أيضًا)
export default function ChatRoomsPage() {
  const [filters, setFilters] = useState({ q: '', type: '', status: '' });
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    listChatRooms({ q: filters.q.trim() || undefined, type: filters.type || undefined, status: filters.status || undefined })
      .then((data) => { setRooms(data); setError(''); })
      .catch((err) => setError(err.message));
  }, [filters]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  if (selected) return <RoomDetail id={selected} onBack={() => { setSelected(null); load(); }} />;

  return (
    <div className={r.page}>
      <header className={r.head}>
        <div>
          <Link to="/dashboard/messages" className={s.linkBtn}><ArrowRight size={14} aria-hidden="true" />الرسائل</Link>
          <h2>غرف المحادثة</h2>
          <p className={s.subtle}>غرف الحلقات تُنشأ تلقائيًا مع كل حلقة. من هنا تدير الأعضاء وحالة كل غرفة.</p>
        </div>
        <button type="button" className={s.primaryBtnSm} onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" />غرفة إدارية جديدة</button>
      </header>
      <Card>
        <div className={r.filters}>
          <label className={`${s.searchField} ${r.search}`}>
            <Search size={16} aria-hidden="true" />
            <input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="ابحث باسم الغرفة أو باسم عضو" aria-label="البحث في الغرف" />
          </label>
          <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })} aria-label="نوع الغرفة">
            <option value="">كل الأنواع</option>
            {Object.entries(TYPE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
          <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} aria-label="حالة الغرفة">
            <option value="">كل الحالات</option>
            {Object.entries(STATUS_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </div>
        {error ? <p className={s.composerError} role="alert">{error}</p> : !rooms ? (
          <p className={s.listState}><span className={s.spinner} aria-hidden="true" />جاري التحميل...</p>
        ) : !rooms.length ? <p className={s.listState}>لا توجد غرف مطابقة.</p> : (
          <ul className={r.rooms}>
            {rooms.map((room) => (
              <li key={room.id}>
                <button type="button" className={r.room} onClick={() => setSelected(room.id)}>
                  <span className={`${s.avatar} ${s.avatarRoom}`} aria-hidden="true">{room.type === 'halaqa' ? <BookOpenCheck size={18} /> : <Users size={18} />}</span>
                  <span className={s.itemBody}>
                    <strong>{room.title}</strong>
                    <small className={s.subtle}>{room.program ? 'مجموعة برنامج' : TYPE_LABELS[room.type]}{room.autoMembers ? ' · العضوية تلقائية' : ''} · {room.memberCount} عضو</small>
                  </span>
                  <Badge tone={STATUS_TONE[room.status]}>{STATUS_LABEL[room.status]}</Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {creating && <CreateRoomDialog onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); setSelected(id); }} />}
    </div>
  );
}

function RoomDetail({ id, onBack }) {
  const { confirm } = useDialogs();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [candidate, setCandidate] = useState('');

  const load = useCallback(() => {
    getChatRoom(id).then((data) => { setRoom(data); setError(''); }).catch((err) => setError(err.message));
    listRoomCandidates(id).then(setCandidates).catch(() => setCandidates([]));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, message) => {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); setNotice(message); setCandidate(''); load(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (!room) return <div className={r.page}>{error ? <p className={s.composerError} role="alert">{error}</p> : <p className={s.listState}><span className={s.spinner} aria-hidden="true" />جاري التحميل...</p>}</div>;
  const halaqaStopped = room.halaqa && !room.halaqa.active;

  return (
    <div className={r.page}>
      <header className={r.head}>
        <div>
          <button type="button" className={s.linkBtn} onClick={onBack}><ArrowRight size={14} aria-hidden="true" />كل الغرف</button>
          <h2>{room.title} <Badge tone={STATUS_TONE[room.status]}>{STATUS_LABEL[room.status]}</Badge></h2>
          <p className={s.subtle}>{room.program ? 'مجموعة برنامج' : TYPE_LABELS[room.type]}{room.autoMembers ? ' · العضوية تتحدث تلقائيًا من الحلقة/الأدوار' : ''}{halaqaStopped ? ' · الحلقة متوقفة' : ''}</p>
        </div>
        <Link to={`/dashboard/messages/${room.id}`} className={s.secondaryBtn}><MessageSquareText size={16} aria-hidden="true" />فتح المحادثة</Link>
      </header>
      {error && <p className={s.composerError} role="alert">{error}</p>}
      {notice && <p className={r.notice} role="status">{notice}</p>}

      <Card title="حالة الغرفة">
        <div className={s.row}>
          {room.status !== 'active' && <button type="button" className={s.secondaryBtn} disabled={busy || halaqaStopped} onClick={() => act(() => updateChatRoom(id, { status: 'active' }), 'تم تفعيل الغرفة')}>تفعيل الغرفة</button>}
          {room.status === 'active' && <button type="button" className={s.secondaryBtn} disabled={busy} onClick={() => act(() => updateChatRoom(id, { status: 'paused' }), 'تم إيقاف الغرفة مؤقتًا. الأعضاء يقرؤون فقط.')}>إيقاف مؤقت</button>}
          {room.status !== 'closed' && <button type="button" className={`${s.secondaryBtn} ${r.danger}`} disabled={busy} onClick={async () => (await confirm({ title: 'إغلاق الغرفة؟', description: 'إغلاق الغرفة؟ يبقى السجل للاطلاع ولا يمكن الإرسال.', confirmLabel: 'إغلاق الغرفة' })) && act(() => updateChatRoom(id, { status: 'closed' }), 'تم إغلاق الغرفة')}>إغلاق الغرفة</button>}
        </div>
        <p className={s.hint}>الإيقاف والإغلاق يجعلان الغرفة للقراءة فقط، والرسائل لا تُحذف. {room.type === 'halaqa' ? 'غرفة الحلقة تُغلق تلقائيًا عند إيقاف الحلقة وتعود عند تفعيلها.' : ''}</p>
      </Card>

      <Card title={`الأعضاء الحاليون (${room.members.length})`}>
        <div className={r.addRow}>
          <Select value={candidate} onChange={(e) => setCandidate(e.target.value)} aria-label="اختر عضوًا لإضافته" searchPlaceholder="ابحث بالاسم...">
            <option value="">اختر عضوًا لإضافته...</option>
            {candidates.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.roleLabel}</option>)}
          </Select>
          <button type="button" className={s.primaryBtnSm} disabled={!candidate || busy} onClick={() => act(() => addRoomMember(id, candidate), 'تمت إضافة العضو')}><UserPlus size={16} aria-hidden="true" />إضافة</button>
        </div>
        <p className={s.hint}>لا يمكن إضافة الطلاب إلى أي غرفة.</p>
        <ul className={r.members}>
          {room.members.map((m) => (
            <li key={m.id}>
              <span className={s.avatarSm} aria-hidden="true">{m.user?.name?.trim().charAt(0)}</span>
              <span className={s.itemBody}>
                <strong>{m.user?.name}</strong>
                <small className={s.subtle}>{m.user?.roleLabel} · {m.source === 'manual' ? `أضافه ${m.addedBy || 'الإدارة'}` : 'تلقائي'}{m.user && !m.user.active ? ' · حساب موقوف' : ''}</small>
              </span>
              <button type="button" className={`${s.iconBtnSm} ${r.danger}`} disabled={busy}
                onClick={async () => (await confirm({ title: 'إزالة العضو من الغرفة؟', description: `إزالة ${m.user?.name} من الغرفة؟ يفقد الوصول للرسائل، ويبقى السجل.`, confirmLabel: 'إزالة' })) && act(() => removeRoomMember(id, m.user.id), `تمت إزالة ${m.user?.name}`)}
                aria-label={`إزالة ${m.user?.name}`}><UserMinus size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="سجل العضوية">
        <ul className={r.history}>
          {room.history.map((h) => (
            <li key={h.id}>
              <strong>{h.user?.name || 'مستخدم'}</strong>
              <span>{ROLE_LABEL[h.user?.role] || ''}</span>
              <span>انضم {formatDate(h.joinedAt)}{h.source === 'manual' ? ` (أضافه ${h.addedBy || 'الإدارة'})` : ''}</span>
              {h.leftAt && <span className={r.left}>خرج {formatDate(h.leftAt)} — {h.leftReasonLabel}{h.removedBy ? ` (${h.removedBy})` : ''}</span>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function CreateRoomDialog({ onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', type: 'admin_teachers' });
  const [users, setUsers] = useState(null);
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const role = form.type === 'admin_teachers' ? 'teacher' : 'supervisor';
  useEffect(() => {
    listUsers({ role, active: 'true', limit: 200 }).then((data) => setUsers(Array.isArray(data) ? data : data?.data || [])).catch((err) => setError(err.message));
  }, [role]);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { const room = await createChatRoom({ ...form, members: picked }); onCreated(room.id); } catch (err) { setError(err.message); setBusy(false); }
  };
  const toggle = (uid) => setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : [...p, uid]));
  return (
    <Modal title="غرفة إدارية جديدة" onClose={onClose}>
      <form className={r.form} onSubmit={submit}>
        <label className={r.field}>اسم الغرفة
          <input className={r.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={100} placeholder="مثال: لجنة الاختبارات" />
        </label>
        <label className={r.field}>مع من؟
          <Select value={form.type} onChange={(e) => { setForm({ ...form, type: e.target.value }); setUsers(null); setPicked([]); }}>
            <option value="admin_teachers">معلمون</option>
            <option value="admin_supervisors">مشرفون</option>
          </Select>
        </label>
        <div className={r.field}>
          <span>الأعضاء ({picked.length})</span>
          {!users ? <p className={s.listState}><span className={s.spinner} aria-hidden="true" /></p> : !users.length ? <p className={s.hint}>لا يوجد {role === 'teacher' ? 'معلمون' : 'مشرفون'} نشطون.</p> : (
            <PickList label="الأعضاء">
              {users.map((u) => <PickRow key={u._id} checked={picked.includes(u._id)} onChange={() => toggle(u._id)} title={u.name} meta={ROLE_LABEL[u.role]} />)}
            </PickList>
          )}
        </div>
        {error && <p className={s.composerError} role="alert">{error}</p>}
        <button type="submit" className={s.primaryBtnSm} disabled={busy || !picked.length}>{busy ? 'جاري الإنشاء...' : 'إنشاء الغرفة'}</button>
      </form>
    </Modal>
  );
}
