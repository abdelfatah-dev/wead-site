import { useEffect, useMemo, useState } from 'react';
import { MessageSquarePlus, Search } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import { listChatContacts, openDirectChat } from '../../../services/api.js';
import { normalizeSearch } from '../../../utils/search.js';
import s from './messages.module.css';

// بدء محادثة خاصة: القائمة تعرض فقط من يسمح الخادم بمراسلته (معلم ابنك، مشرفك، الإدارة...)
export default function NewChatDialog({ onClose, onOpened }) {
  const [contacts, setContacts] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => { listChatContacts().then(setContacts).catch((err) => setError(err.message)); }, []);
  const list = useMemo(() => {
    const q = normalizeSearch(query);
    return (contacts || []).filter((c) => !q || normalizeSearch(`${c.name} ${c.roleLabel}`).includes(q));
  }, [contacts, query]);
  const open = async (contact) => {
    setBusy(contact.id); setError('');
    try {
      const { id } = await openDirectChat(contact.id);
      onOpened(id);
      onClose();
    } catch (err) { setError(err.message); setBusy(''); }
  };
  return (
    <Modal title="محادثة جديدة" onClose={onClose}>
      <div className={s.dialogBody}>
        <label className={s.searchField}>
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم" aria-label="البحث عن شخص" autoFocus />
        </label>
        {error && <p className={s.composerError} role="alert">{error}</p>}
        {!contacts && !error && <p className={s.listState}><span className={s.spinner} aria-hidden="true" />جاري التحميل...</p>}
        {contacts && !list.length && <p className={s.listState}>{query ? 'لا يوجد أشخاص مطابقون.' : 'لا يوجد أشخاص متاحون للمراسلة حاليًا.'}</p>}
        <ul className={s.contactList}>
          {list.map((c) => (
            <li key={c.id}>
              <button type="button" className={s.contact} onClick={() => open(c)} disabled={Boolean(busy)}>
                <span className={s.avatar} aria-hidden="true">{c.name.trim().charAt(0)}</span>
                <span className={s.itemBody}><strong>{c.name}</strong><small className={s.subtle}>{c.roleLabel}</small></span>
                {busy === c.id ? <span className={s.spinner} aria-hidden="true" /> : <MessageSquarePlus size={18} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
