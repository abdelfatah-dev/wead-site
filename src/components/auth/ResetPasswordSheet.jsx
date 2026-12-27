import { useEffect, useId, useRef, useState } from 'react';
import { Btn, Field, Input, Sheet, Switch } from '../ui/Controls.jsx';
import { checkResetCode, resetPassword } from '../../services/api.js';
import CodeInput from './CodeInput.jsx';
import s from './reset.module.css';

const MIN_LENGTH = 8;
const CODE_LENGTH = 4;
const STEPS = {
  phone: ['نسيت كلمة المرور', 'اكتب الرقم الذي تدخل به.'],
  code: ['أدخل الكود', `الكود ${CODE_LENGTH} أرقام.`],
  password: ['كلمة مرور جديدة', 'كل الأجهزة المفتوحة بالكلمة القديمة ستخرج.'],
};
const ORDER = Object.keys(STEPS);

// استعادة كلمة المرور من شاشة الدخول (الموقع والتطبيق): الرقم، ثم الكود، ثم كلمة جديدة. children: مساعدة من ليس معه كود
export default function ResetPasswordSheet({ phone: initial = '', onClose, onDone, children }) {
  const id = useId();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState(initial);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [status, setStatus] = useState(''); // '' | busy | wrong | right
  const [error, setError] = useState('');
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  useEffect(() => { document.getElementById(id + step)?.focus({ preventScroll: true }); }, [id, step]);

  const clear = () => { setStatus(''); setError(''); };
  const go = (next) => { clear(); setStep(next); };
  const fail = (message) => { setStatus('wrong'); setError(message); document.getElementById(id + step)?.focus({ preventScroll: true }); };
  // الكود اكتمل: نتحقق منه مباشرة بلا زر
  const check = async (value) => {
    setStatus('busy');
    try {
      await checkResetCode(phone.trim(), value);
      setStatus('right');
      setTimeout(() => open.current && go('password'), 450);
    } catch (x) { fail(x.message); }
  };
  const typeCode = (value) => {
    clear();
    setCode(value);
    if (value.length === CODE_LENGTH && value !== code) check(value);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'busy' || status === 'right') return;
    if (step === 'phone') {
      if (!phone.trim()) fail('اكتب رقم الهاتف أو كود الطالب.');
      else { setCode(''); go('code'); }
    } else if (step === 'code') {
      if (code.length < CODE_LENGTH) fail(`اكتب الأرقام الـ${CODE_LENGTH} كاملة.`);
      else check(code);
    } else if (password.length < MIN_LENGTH) fail(`كلمة المرور ${MIN_LENGTH} أحرف أو أرقام على الأقل.`);
    else {
      setStatus('busy');
      try { await resetPassword(phone.trim(), code, password); onDone(phone.trim()); } catch (x) {
        if (x.code === 'RESET_CODE_INVALID') { setCode(''); setStep('code'); }
        setStatus('wrong'); setError(x.message);
      }
    }
  };
  const busy = status === 'busy';
  const field = { 'aria-describedby': error ? `${id}error` : undefined, invalid: status === 'wrong' };
  const label = { phone: 'التالي', code: busy ? 'جاري التحقق' : 'تأكيد الكود', password: busy ? 'جاري الحفظ' : 'حفظ كلمة المرور' }[step];

  return (
    <Sheet title={STEPS[step][0]} subtitle={STEPS[step][1]} onClose={onClose}
      footer={<Btn block large type="submit" form={`${id}form`} disabled={busy || status === 'right'}>{label}</Btn>}>
      <form id={`${id}form`} className={s.form} onSubmit={submit} noValidate>
        <div className={s.steps} role="img" aria-label={`الخطوة ${ORDER.indexOf(step) + 1} من ${ORDER.length}`}>{ORDER.map((x, i) => <i key={x} className={i <= ORDER.indexOf(step) ? s.on : undefined} />)}</div>
        {step === 'phone' && <Field label="رقم الهاتف أو كود الطالب" htmlFor={`${id}phone`}><Input id={`${id}phone`} value={phone} onChange={(e) => { setPhone(e.target.value); clear(); }} inputMode="numeric" autoComplete="username" {...field} /></Field>}
        {step === 'code' && <>
          <p className={s.who}>للحساب <bdi dir="ltr">{phone.trim()}</bdi> <button type="button" onClick={() => go('phone')}>تغيير</button></p>
          <CodeInput id={`${id}code`} length={CODE_LENGTH} value={code} onChange={typeCode} state={status} describedBy={error ? `${id}error` : undefined} />
        </>}
        {step === 'password' && <>
          <input type="text" name="username" autoComplete="username" value={phone.trim()} readOnly hidden />
          <Field label="كلمة المرور الجديدة" htmlFor={`${id}password`} help={`${MIN_LENGTH} أحرف أو أرقام على الأقل.`}><Input id={`${id}password`} value={password} onChange={(e) => { setPassword(e.target.value); clear(); }} type={shown ? 'text' : 'password'} autoComplete="new-password" {...field} /></Field>
          <Switch checked={shown} onChange={() => setShown(!shown)}>إظهار كلمة المرور</Switch>
        </>}
        <p id={`${id}error`} role="alert" className={s.error}>{error}</p>
      </form>
      {step === 'code' && children}
    </Sheet>
  );
}
