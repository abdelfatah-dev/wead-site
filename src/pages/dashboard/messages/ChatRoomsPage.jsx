import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, MessageSquareText, Plus, Search, UserMinus, UserPlus, Users } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import PickRow, { PickList } from '../../../components/ui/PickRow.jsx';
import {
  addRoomMembers, createChatRoom, getChatRoom, listChatRooms, listCustomGroupCandidates, listRoomCandidates, removeRoomMember, updateChatRoom,
} from '../../../services/api.js';
import { formatDate } from '../../../utils/format.js';
import s from './messages.module.css';
import r from './rooms.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

const TYPE_LABELS = { halaqa: 'غرفة حلقة', admin_teachers: 'الإدارة والمعلمون', admin_supervisors: 'الإدارة والمشرفون', custom: 'مجموعة مخصصة' };
const STATUS_TONE = { active: 'success', paused: 'warning', closed: 'neutral', archived: 'neutral' };
const STATUS_LABEL = { active: 'نشطة', paused: 'موقوفة مؤقتًا', closed: 'مغلقة', archived: 'مؤرشفة' };
const ROLE_LABEL = { admin: 'الإدارة', teacher: 'معلم', supervisor: 'مشرف', parent: 'ولي أمر' };

// إدارة الغرف والأعضاء (الإدارة فقط — الخادم يفرض ذلك أيضًا)
export default function ChatRoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({ q: '', type: '', status: '' });
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(searchParams.get('create') === '1');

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
        <button type="button" className={s.primaryBtnSm} onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" />مجموعة جديدة</button>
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
      {creating && <CreateRoomDialog onClose={() => { setCreating(false); setSearchParams({}, { replace: true }); }} onCreated={(id) => { setCreating(false); setSearchParams({}, { replace: true }); setSelected(id); }} />}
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
  const [candidateQuery, setCandidateQuery] = useState('');
  const [picked, setPicked] = useState([]);
  const [title, setTitle] = useState('');

  const load = useCallback(() => {
    getChatRoom(id).then((data) => { setRoom(data); setTitle(data.title); setError(''); }).catch((err) => setError(err.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setTimeout(() => listRoomCandidates(id, candidateQuery.trim() || undefined).then(setCandidates).catch(() => setCandidates([])), 250);
    return () => clearTimeout(timer);
  }, [id, candidateQuery, room?.members.length]);

  const act = async (fn, message) => {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); setNotice(message); setPicked([]); load(); } catch (err) { setError(err.message); } finally { setBusy(false); }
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

      {room.type === 'custom' && <Card title="اسم المجموعة">
        <div className={r.addRow}>
          <input className={r.input} value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={100} aria-label="اسم المجموعة" />
          <button type="button" className={s.primaryBtnSm} disabled={busy || title.trim() === room.title} onClick={() => act(() => updateChatRoom(id, { title: title.trim() }), 'تم تغيير اسم المجموعة')}>حفظ الاسم</button>
        </div>
      </Card>}

      <Card title="حالة الغرفة">
        <div className={s.row}>
          {room.status !== 'active' && <button type="button" className={s.secondaryBtn} disabled={busy || halaqaStopped} onClick={() => act(() => updateChatRoom(id, { status: 'active' }), 'تم تفعيل الغرفة')}>تفعيل الغرفة</button>}
          {room.status === 'active' && <button type="button" className={s.secondaryBtn} disabled={busy} onClick={() => act(() => updateChatRoom(id, { status: 'paused' }), 'تم إيقاف الغرفة مؤقتًا. الأعضاء يقرؤون فقط.')}>إيقاف مؤقت</button>}
          {room.status !== 'closed' && <button type="button" className={`${s.secondaryBtn} ${r.danger}`} disabled={busy} onClick={async () => (await confirm({ title: 'إغلاق الغرفة؟', description: 'إغلاق الغرفة؟ يبقى السجل للاطلاع ولا يمكن الإرسال.', confirmLabel: 'إغلاق الغرفة' })) && act(() => updateChatRoom(id, { status: 'closed' }), 'تم إغلاق الغرفة')}>إغلاق الغرفة</button>}
          {room.type === 'custom' && room.status !== 'archived' && <button type="button" className={s.secondaryBtn} disabled={busy} onClick={async () => (await confirm({ title: 'أرشفة المجموعة؟', description: 'تبقى الرسائل متاحة للقراءة فقط ويمكن إعادة تفعيل المجموعة لاحقًا.', confirmLabel: 'أرشفة' })) && act(() => updateChatRoom(id, { status: 'archived' }), 'تمت أرشفة المجموعة')}>أرشفة</button>}
        </div>
        <p className={s.hint}>الإيقاف والإغلاق يجعلان الغرفة للقراءة فقط، والرسائل لا تُحذف. {room.type === 'halaqa' ? 'غرفة الحلقة تُغلق تلقائيًا عند إيقاف الحلقة وتعود عند تفعيلها.' : ''}</p>
      </Card>

      <Card title={`الأعضاء الحاليون (${room.members.length})`}>
        <label className={s.searchField}><Search size={16} aria-hidden="true" /><input value={candidateQuery} onChange={(e) => setCandidateQuery(e.target.value)} placeholder="ابحث بالاسم أو رقم الهاتف" aria-label="البحث عن أعضاء لإضافتهم" /></label>
        {!!candidates.length && <PickList label="نتائج البحث">{candidates.map((c) => <PickRow key={c.id} checked={picked.includes(c.id)} onChange={() => setPicked((p) => p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id])} title={c.name} meta={`${c.roleLabel} · ${c.phone}`} />)}</PickList>}
        <div className={r.addActions}><span>{picked.length} محدد</span><button type="button" className={s.primaryBtnSm} disabled={!picked.length || busy} onClick={() => act(() => addRoomMembers(id, picked), `تمت إضافة ${picked.length} عضو`)}><UserPlus size={16} aria-hidden="true" />إضافة المحددين</button></div>
        <p className={s.hint}>لا يمكن إضافة الطلاب إلى أي غرفة.</p>
        <ul className={r.members}>
          {room.members.map((m) => (
            <li key={m.id}>
              <span className={s.avatarSm} aria-hidden="true">{m.user?.name?.trim().charAt(0)}</span>
              <span className={s.itemBody}>
                <strong>{m.user?.name}</strong>
                <small className={s.subtle}>{m.user?.roleLabel}{m.user?.phone ? ` · ${m.user.phone}` : ''} · {m.source === 'manual' ? `أضافه ${m.addedBy || 'الإدارة'}` : 'تلقائي'}{m.user && !m.user.active ? ' · حساب موقوف' : ''}</small>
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
  const [form, setForm] = useState({ title: '', type: 'custom' });
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState(null);
  const [picked, setPicked] = useState([]);
  const [pickedUsers, setPickedUsers] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => listCustomGroupCandidates(query.trim() || undefined).then(setUsers).catch((err) => setError(err.message)), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { const room = await createChatRoom({ ...form, members: picked }); onCreated(room.id); } catch (err) { setError(err.message); setBusy(false); }
  };
  const toggle = (user) => {
    setPicked((current) => current.includes(user.id) ? current.filter((id) => id !== user.id) : [...current, user.id]);
    setPickedUsers((current) => {
      if (!current[user.id]) return { ...current, [user.id]: user };
      const next = { ...current }; delete next[user.id]; return next;
    });
  };
  return (
    <Modal title="إنشاء مجموعة جديدة" onClose={onClose}>
      <form className={r.form} onSubmit={submit}>
        <label className={r.field}>اسم الغرفة
          <input className={r.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={100} placeholder="مثال: لجنة الاختبارات" />
        </label>
        <label className={`${s.searchField} ${r.memberSearch}`}><Search size={16} aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم أو رقم الهاتف" aria-label="البحث عن أعضاء" /></label>
        <div className={r.field}>
          <span>الأعضاء ({picked.length})</span>
          {!users ? <p className={s.listState}><span className={s.spinner} aria-hidden="true" /></p> : !users.length ? <p className={s.hint}>لا توجد نتائج مطابقة.</p> : (
            <PickList label="الأعضاء">
              {users.map((u) => <PickRow key={u.id} checked={picked.includes(u.id)} onChange={() => toggle(u)} title={u.name} meta={`${u.roleLabel} · ${u.phone}`} />)}
            </PickList>
          )}
          {!!picked.length && <div className={r.selectedBox}>
            <strong>{picked.length} عضو محدد</strong>
            <ul>{picked.map((id) => <li key={id}>{pickedUsers[id]?.name} <button type="button" onClick={() => toggle(pickedUsers[id])} aria-label={`إلغاء اختيار ${pickedUsers[id]?.name}`}>×</button></li>)}</ul>
          </div>}
        </div>
        {error && <p className={s.composerError} role="alert">{error}</p>}
        <button type="submit" className={s.primaryBtnSm} disabled={busy || !picked.length}>{busy ? 'جاري الإنشاء...' : 'إنشاء الغرفة'}</button>
      </form>
    </Modal>
  );
}
