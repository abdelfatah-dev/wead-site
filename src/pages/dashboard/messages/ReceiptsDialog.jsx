import { useEffect, useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import Loader from '../../../components/ui/Loader.jsx';
import { getMessageReceipts } from '../../../services/api.js';
import { ROLE_LABELS } from './chatUtils.js';
import s from './messages.module.css';

const GROUPS = [
  ['read', 'شافوها', <CheckCheck key="i" size={17} className={s.tickRead} aria-hidden="true" />],
  ['delivered', 'وصلتهم ولم يفتحوها', <CheckCheck key="i" size={17} className={s.tick} aria-hidden="true" />],
  ['pending', 'لم تصلهم بعد', <Check key="i" size={17} className={s.tick} aria-hidden="true" />],
];

// live يتغير مع كل قراءة أو وصول، فتتحدث القائمة وهي مفتوحة
export default function ReceiptsDialog({ message, live, onClose }) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let current = true;
    getMessageReceipts(message.id).then((data) => current && setState({ data, error: '' }), (e) => current && setState({ data: null, error: e.message }));
    return () => { current = false; };
  }, [message.id, live]);
  const { data, error } = state;
  return (
    <Modal title="مين شاف الرسالة" size="sm" onClose={onClose}>
      {error ? <p role="alert">{error}</p> : !data ? <Loader text="جاري التحميل" /> : (
        <div className={s.receipts}>
          {GROUPS.filter(([key]) => data[key].length).map(([key, label, icon]) => (
            <section key={key}>
              <h3>{icon}{label} ({data[key].length.toLocaleString('ar-EG')})</h3>
              <ul className={s.memberList}>
                {data[key].map((m) => <li key={m.id}><span className={s.avatarSm} aria-hidden="true">{m.name.trim().charAt(0)}</span><span>{m.name}</span><small>{ROLE_LABELS[m.role]}</small></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}
