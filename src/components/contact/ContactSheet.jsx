import { useId, useState } from 'react';
import { CircleCheck, MessageCircle, Phone } from 'lucide-react';
import { Btn, Field, Input, Sheet, TextArea } from '../ui/Controls.jsx';
import { sendContactMessage } from '../../services/siteApi.js';
import { digits, waLink } from '../../pages/public/publicFormat.js';
import s from './contact.module.css';

// رسالة للمركز بلا حساب (الموقع والتطبيق): تصل للإدارة، والرد على رقم الهاتف
export default function ContactSheet({ contact, name = '', onClose }) {
  const id = useId();
  const [v, setV] = useState({ name, phone: '', message: '', website: '' });
  const [state, setState] = useState({ busy: false, field: '', error: '', sent: false });
  const set = (key) => (e) => { setV((x) => ({ ...x, [key]: e.target.value })); setState((x) => ({ ...x, field: '', error: '' })); };
  const fail = (field, error) => { setState({ busy: false, field, error, sent: false }); if (field) document.getElementById(id + field)?.focus(); };

  const submit = async (e) => {
    e.preventDefault();
    if (v.name.trim().length < 3) return fail('name', 'اكتب اسمك.');
    if (!/^[\d\s+٠-٩-]{10,16}$/.test(v.phone.trim())) return fail('phone', 'اكتب رقم هاتف صحيحًا مثل 01012345678.');
    if (v.message.trim().length < 5) return fail('message', 'اكتب رسالتك.');
    setState({ busy: true, field: '', error: '', sent: false });
    try { await sendContactMessage(v); return setState({ busy: false, field: '', error: '', sent: true }); } catch (x) { return fail('', x.message); }
  };
  const bind = (key) => ({ id: id + key, value: v[key], onChange: set(key), invalid: state.field === key, 'aria-describedby': state.field === key ? `${id}error` : undefined });

  if (state.sent) {
    return (
      <Sheet title="تواصل مع المركز" onClose={onClose} footer={<Btn block large onClick={onClose}>تم</Btn>}>
        <div className={s.sent} role="status"><CircleCheck size={52} aria-hidden="true" /><strong>وصلت رسالتك</strong><p>سيتواصل معك المركز على رقم <bdi dir="ltr">{v.phone.trim()}</bdi>.</p></div>
      </Sheet>
    );
  }
  return (
    <Sheet title="تواصل مع المركز" subtitle="اكتب رسالتك، والرد يصلك على رقم هاتفك." onClose={onClose}
      footer={<Btn block large type="submit" form={`${id}form`} disabled={state.busy}>{state.busy ? 'جاري الإرسال' : 'إرسال الرسالة'}</Btn>}>
      {(contact?.whatsapp || contact?.phone) && (
        <div className={s.quick}>
          {contact.whatsapp && <a href={waLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} aria-hidden="true" />واتساب</a>}
          {contact.phone && <a href={`tel:${digits(contact.phone)}`}><Phone size={19} aria-hidden="true" />اتصال</a>}
        </div>
      )}
      <form id={`${id}form`} className={s.form} onSubmit={submit} noValidate>
        <Field label="الاسم" htmlFor={`${id}name`}><Input {...bind('name')} maxLength={80} autoComplete="name" /></Field>
        <Field label="رقم الهاتف" htmlFor={`${id}phone`}><Input {...bind('phone')} type="tel" maxLength={16} autoComplete="tel" /></Field>
        <Field label="الرسالة" htmlFor={`${id}message`}><TextArea {...bind('message')} rows={4} maxLength={1000} placeholder="سؤال عن الحلقات، اقتراح، أو أي استفسار" /></Field>
        <div className={s.trap} aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} /></label></div>
        <p id={`${id}error`} role="alert" className={s.error}>{state.error}</p>
      </form>
    </Sheet>
  );
}
