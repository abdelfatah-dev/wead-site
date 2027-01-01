import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Layers, Plus, Search, Settings2, Users } from 'lucide-react';
import { getUserRole } from '../../../services/api.js';
import { normalizeSearch } from '../../../utils/search.js';
import { formatListTime } from './chatUtils.js';
import NewChatDialog from './NewChatDialog.jsx';
import s from './messages.module.css';
import Loader from '../../../components/ui/Loader.jsx';

const ROOM_ICON = { halaqa: BookOpenCheck, admin_teachers: Users, admin_supervisors: Users, custom: Users };

export default function ConversationList({ conversations, loading, error, activeId, onOpened, onRetry, status }) {
  const role = getUserRole();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const list = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return conversations || [];
    return (conversations || []).filter((c) => normalizeSearch(`${c.title} ${c.subtitle || ''}`).includes(q));
  }, [conversations, query]);

  return (
    <aside className={s.list} aria-label="المحادثات">
      <div className={s.listHead}>
        <h2>الرسائل</h2>
        <div className={s.row}>
          {role === 'admin' && <Link to="/dashboard/messages/rooms?create=1" className={s.secondaryBtn} aria-label="إنشاء مجموعة جديدة" title="إنشاء مجموعة جديدة"><Users size={17} aria-hidden="true" /><span className={s.actionLabel}>مجموعة جديدة</span></Link>}
          {role === 'admin' && <Link to="/dashboard/messages/rooms" className={s.iconBtn} aria-label="إدارة غرف المحادثة" title="إدارة الغرف"><Settings2 size={19} aria-hidden="true" /></Link>}
          <button type="button" className={s.primaryBtnSm} onClick={() => setCreating(true)} title="محادثة جديدة"><Plus size={16} aria-hidden="true" /><span className={s.actionLabel}>محادثة جديدة</span></button>
        </div>
      </div>
      <label className={s.searchField}>
        <Search size={16} aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث باسم المحادثة أو الشخص" aria-label="البحث في المحادثات" />
      </label>
      {status === 'offline' && <p className={s.offline} role="status">انقطع الاتصال. جاري إعادة الاتصال...</p>}
      {error ? (
        <div className={s.listState} role="alert"><p>{error}</p><button type="button" className={s.secondaryBtn} onClick={onRetry}>إعادة المحاولة</button></div>
      ) : loading && !conversations ? (
        <Loader text="جاري تحميل المحادثات" />
      ) : !list.length ? (
        <div className={s.listState}>
          {query ? <p>لا توجد محادثات مطابقة.</p> : (
            <>
              <p><strong>لا توجد محادثات بعد</strong></p>
              <p className={s.subtle}>{role === 'parent' ? 'ستظهر هنا غرفة حلقة ابنك. للتواصل الخاص اضغط «محادثة جديدة» لمراسلة المشرف، أو أرسل طلبًا للإدارة.' : 'اضغط «محادثة جديدة» لبدء محادثة.'}</p>
            </>
          )}
        </div>
      ) : (
        <ul className={s.items}>
          {list.map((c) => {
            const Icon = c.program ? Layers : ROOM_ICON[c.type];
            const last = c.lastMessage;
            return (
              <li key={c.id}>
                <Link to={`/dashboard/messages/${c.id}`} className={`${s.item} ${String(activeId) === String(c.id) ? s.itemActive : ''}`} aria-current={String(activeId) === String(c.id) ? 'page' : undefined}>
                  <span className={`${s.avatar} ${Icon ? s.avatarRoom : ''}`} aria-hidden="true">{Icon ? <Icon size={18} /> : (c.title || '?').trim().charAt(0)}</span>
                  <span className={s.itemBody}>
                    <span className={s.itemTop}>
                      <strong>{c.title}</strong>
                      <time className={c.unread ? s.timeUnread : ''}>{formatListTime(c.lastMessageAt)}</time>
                    </span>
                    <span className={s.itemBottom}>
                      <span className={s.preview}>
                        {last ? `${c.type !== 'direct' && last.senderName ? `${last.senderName}: ` : ''}${last.text || ''}` : <em>{c.subtitle}</em>}
                      </span>
                      {c.unread > 0 && <span className={s.unread} aria-label={`${c.unread} رسالة غير مقروءة`}>{c.unread > 99 ? '99+' : c.unread}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {creating && <NewChatDialog onClose={() => setCreating(false)} onOpened={onOpened} />}
    </aside>
  );
}
