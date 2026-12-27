import { useId, useState } from 'react';
import { Btn, Field, Input, Sheet, Switch } from '../ui/Controls.jsx';
import { resetPassword } from '../../services/api.js';

const MIN_LENGTH = 8;

// استعادة كلمة المرور من شاشة الدخول (الموقع والتطبيق): الرقم + كود الاستعادة + كلمة جديدة
export default function ResetPasswordSheet({ phone = '', onClose, onDone, children }) {
  const id = useId();
  const [v, setV] = useState({ phone, code: '', password: '' });
  const [shown, setShown] = useState(false);
  const [state, setState] = useState({ busy: false, field: '', error: '' });
  const set = (key) => (e) => { setV((x) => ({ ...x, [key]: e.target.value })); setState({ busy: false, field: '', error: '' }); };
  const fail = (field, error) => { setState({ busy: false, field, error }); if (field) document.getElementById(id + field)?.focus(); };

  const submit = async (e) => {
    e.preventDefault();
    if (!v.phone.trim()) return fail('phone', 'اكتب رقم الهاتف أو كود الطالب.');
    if (!v.code.trim()) return fail('code', 'اكتب كود الاستعادة.');
    if (v.password.length < MIN_LENGTH) return fail('password', `كلمة المرور الجديدة ${MIN_LENGTH} أحرف أو أرقام على الأقل.`);
    setState({ busy: true, field: '', error: '' });
    try {
      await resetPassword(v.phone.trim(), v.code.trim(), v.password);
      return onDone(v.phone.trim());
    } catch (x) { return fail(x.code === 'RESET_CODE_INVALID' ? 'code' : '', x.message); }
  };
  const input = (key, props) => <Input id={id + key} value={v[key]} onChange={set(key)} invalid={state.field === key} aria-describedby={state.field === key ? `${id}error` : undefined} {...props} />;

  return (
    <Sheet title="نسيت كلمة المرور" subtitle="كود الاستعادة تأخذه من إدارة المركز." onClose={onClose}
      footer={<Btn block large type="submit" form={`${id}form`} disabled={state.busy}>{state.busy ? 'جاري الحفظ' : 'حفظ كلمة المرور الجديدة'}</Btn>}>
      <form id={`${id}form`} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <Field label="رقم الهاتف أو كود الطالب" htmlFor={`${id}phone`}>{input('phone', { inputMode: 'numeric', autoComplete: 'username' })}</Field>
        <Field label="كود الاستعادة" htmlFor={`${id}code`}>{input('code', { inputMode: 'text', dir: 'ltr', autoComplete: 'one-time-code', autoCapitalize: 'none' })}</Field>
        <Field label="كلمة المرور الجديدة" htmlFor={`${id}password`} help={`${MIN_LENGTH} أحرف أو أرقام على الأقل. كل الأجهزة المفتوحة بالكلمة القديمة ستخرج.`}>{input('password', { type: shown ? 'text' : 'password', autoComplete: 'new-password' })}</Field>
        <Switch checked={shown} onChange={() => setShown(!shown)}>إظهار كلمة المرور</Switch>
        <p id={`${id}error`} role="alert" style={{ margin: 0, minHeight: 22, color: 'var(--color-error)', fontSize: 14 }}>{state.error}</p>
      </form>
      {children}
    </Sheet>
  );
}
