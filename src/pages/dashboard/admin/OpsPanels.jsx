import { useEffect, useState } from 'react';
import { BellRing, ShieldCheck } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { getAutoReminders, getJobsStatus, getReminderSettings, updateAutoReminder, updateReminderSettings } from '../../../services/api.js';
import styles from './SystemStatusPage.module.css';

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);
const hourLabel = (h) => new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', hour12: true }).format(new Date(2000, 0, 1, h));
const JOB_LABELS = { 'homework-reminders': 'تذكيرات الواجبات', 'session-reminders': 'تذكير تسجيل الجلسة', 'fee-reminders': 'تذكير الاشتراك', 'scan-retry': 'إعادة فحص المرفقات', 'upload-cleanup': 'تنظيف الملفات' };
const STATUS = { ok: ['success', 'نجح'], failed: ['danger', 'فشل'], skipped: ['neutral', 'تخطي'] };
const when = (d) => new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d));

// إعدادات تذكيرات الواجبات المجدولة (الإدارة): التفعيل والوقت وأي واجبات يُذكَّر بها
export function RemindersPanel() {
  const { toast } = useDialogs();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { getReminderSettings().then((d) => { setData(d); setForm(d.settings); }).catch((e) => setError(e.message)); }, []);
  const save = async () => {
    setSaving(true);
    try { const settings = await updateReminderSettings(form); setForm(settings); toast('تم حفظ إعدادات التذكير'); } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  return (
    <Card title={<span className={styles.cardTitle}><BellRing size={18} aria-hidden="true" />تذكيرات الواجبات</span>}>
      {error ? <p className={styles.muted}>{error}</p> : !form ? <p className={styles.muted}>جاري التحميل...</p> : (
        <div className={styles.opsForm}>
          <p className={styles.muted}>يرسل الخادم تذكيرًا يوميًا لولي الأمر (وللطالب إن كان له حساب) بالواجبات المستحقة غير المنجزة، حتى لو لم يفتح المنصة. لا يتكرر التذكير لنفس الواجب. التوقيت حسب {data.timezone === 'Africa/Cairo' ? 'توقيت القاهرة' : data.timezone}.</p>
          <label className={styles.check}><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />تفعيل التذكيرات</label>
          <label className={styles.opsRow}><span>وقت الإرسال</span>
            <Select value={String(form.hour)} onChange={(e) => setForm({ ...form, hour: Number(e.target.value) })} disabled={!form.enabled} aria-label="وقت الإرسال">
              {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </Select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={form.tomorrow} disabled={!form.enabled} onChange={(e) => setForm({ ...form, tomorrow: e.target.checked })} />تذكير بواجبات الغد</label>
          <label className={styles.check}><input type="checkbox" checked={form.today} disabled={!form.enabled} onChange={(e) => setForm({ ...form, today: e.target.checked })} />تذكير بواجبات اليوم</label>
          <div><button type="button" className={styles.saveBtn} onClick={save} disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</button></div>
          {data.runs?.length > 0 && (
            <ul className={styles.runs}>{data.runs.slice(0, 5).map((r) => (
              <li key={r._id}><Badge tone={STATUS[r.status]?.[0]}>{STATUS[r.status]?.[1]}</Badge><span>{when(r.startedAt)}</span>{r.summary && <small>{r.summary.created} تذكير لـ {r.summary.students} طالب</small>}{r.error && <small>{r.error}</small>}</li>
            ))}</ul>
          )}
        </div>
      )}
    </Card>
  );
}

const AFTER = [30, 60, 90, 120, 180, 240];
const REPEAT = [3, 5, 7, 10, 14, 30];

// التذكيرات التلقائية: المعلم يسجل الجلسة، وتذكير ولي الأمر بالاشتراك المتأخر (مقفول لحد ما الإدارة تفتحه)
export function AutoRemindersPanel() {
  const { toast } = useDialogs();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  useEffect(() => { getAutoReminders().then(setForm).catch((e) => setError(e.message)); }, []);
  const set = (kind, patch) => setForm((f) => ({ ...f, [kind]: { ...f[kind], ...patch } }));
  const save = async (kind) => {
    setSaving(kind);
    try { const value = await updateAutoReminder(kind, form[kind]); set(kind, value); toast('اتحفظت الإعدادات'); } catch (e) { toast(e.message, 'error'); } finally { setSaving(''); }
  };
  const s = form?.session; const f = form?.fees;
  return (
    <Card title={<span className={styles.cardTitle}><BellRing size={18} aria-hidden="true" />تذكيرات تلقائية</span>}>
      {error ? <p className={styles.muted}>{error}</p> : !form ? <p className={styles.muted}>جاري التحميل...</p> : (
        <div className={styles.opsForm}>
          <h4>تذكير المعلم بتسجيل الجلسة</h4>
          <p className={styles.muted}>لو يوم الحلقة وعدّى على موعدها الوقت المحدد ومفيش جلسة متسجلة، المعلم بياخد إشعار مرة واحدة. ولو اليوم خلص من غير جلسة، المشرف بياخد تنبيه تاني يوم.</p>
          <label className={styles.check}><input type="checkbox" checked={s.enabled} onChange={(e) => set('session', { enabled: e.target.checked })} />تفعيل</label>
          <label className={styles.opsRow}><span>بعد موعد الحلقة بـ</span>
            <Select value={String(s.afterMinutes)} disabled={!s.enabled} onChange={(e) => set('session', { afterMinutes: Number(e.target.value) })} aria-label="وقت التذكير">
              {[...new Set([...AFTER, s.afterMinutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m < 60 ? `${m} دقيقة` : `${m / 60} ساعة`}</option>)}
            </Select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={s.escalate} disabled={!s.enabled} onChange={(e) => set('session', { escalate: e.target.checked })} />نبّه المشرف تاني يوم</label>
          <div><button type="button" className={styles.saveBtn} onClick={() => save('session')} disabled={saving === 'session'}>{saving === 'session' ? 'جاري الحفظ...' : 'حفظ'}</button></div>

          <h4>تذكير ولي الأمر بالاشتراك المتأخر</h4>
          <p className={styles.muted}>إشعار لولي الأمر اللي عليه مبلغ متأخر بعد مهلة السماح في إعدادات المالية. بيتكرر كل كام يوم لحد ما يدفع.</p>
          <label className={styles.check}><input type="checkbox" checked={f.enabled} onChange={(e) => set('fees', { enabled: e.target.checked })} />تفعيل</label>
          <label className={styles.opsRow}><span>وقت الإرسال</span>
            <Select value={String(f.hour)} disabled={!f.enabled} onChange={(e) => set('fees', { hour: Number(e.target.value) })} aria-label="وقت إرسال تذكير الاشتراك">
              {HOURS.filter((h) => h >= 8 && h <= 21).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </Select>
          </label>
          <label className={styles.opsRow}><span>كرّر كل</span>
            <Select value={String(f.repeatDays)} disabled={!f.enabled} onChange={(e) => set('fees', { repeatDays: Number(e.target.value) })} aria-label="تكرار تذكير الاشتراك">
              {[...new Set([...REPEAT, f.repeatDays])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d} يوم</option>)}
            </Select>
          </label>
          <div><button type="button" className={styles.saveBtn} onClick={() => save('fees')} disabled={saving === 'fees'}>{saving === 'fees' ? 'جاري الحفظ...' : 'حفظ'}</button></div>
          {form.runs?.length > 0 && (
            <ul className={styles.runs}>{form.runs.slice(0, 5).map((r) => (
              <li key={r._id}><Badge tone={STATUS[r.status]?.[0]}>{STATUS[r.status]?.[1]}</Badge><span>{JOB_LABELS[r.name] || r.name}</span><small>{when(r.startedAt)}</small>{r.summary?.created !== undefined && <small>{r.summary.created} إشعار</small>}</li>
            ))}</ul>
          )}
        </div>
      )}
    </Card>
  );
}

// حالة المهام الخلفية وفحص المرفقات
export function JobsPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getJobsStatus().then(setData).catch((e) => setError(e.message)); }, []);
  const scannerText = { socket: 'متصل بـ ClamAV', tcp: 'متصل بـ ClamAV', none: 'غير مُعد — المرفقات تبقى مقفولة حتى يُعد الفحص', 'dev-bypass': 'تجاوز للتطوير فقط' };
  return (
    <Card title={<span className={styles.cardTitle}><ShieldCheck size={18} aria-hidden="true" />المهام الخلفية وفحص المرفقات</span>}>
      {error ? <p className={styles.muted}>{error}</p> : !data ? <p className={styles.muted}>جاري التحميل...</p> : (
        <div className={styles.opsForm}>
          <dl className={styles.opsList}>
            <div><dt>المجدول</dt><dd>{data.scheduler === 'enabled' ? 'يعمل' : 'متوقف'}</dd></div>
            <div><dt>فحص الفيروسات</dt><dd>{scannerText[data.scanner.mode] || data.scanner.mode}</dd></div>
            <div><dt>المرفقات</dt><dd>سليمة {data.scan.clean || 0} · قيد الفحص {data.scan.pending || 0} · تعذر فحصها {data.scan.failed || 0} · محظورة {data.scan.infected || 0}</dd></div>
            <div><dt>تنظيف الملفات</dt><dd>{data.cleanup.apply ? 'حذف فعلي مفعّل' : 'تشغيل تجريبي (بدون حذف)'}</dd></div>
            <div><dt>إشعارات الجهاز</dt><dd>{data.push.configured ? 'مفعّلة' : 'غير مُعدة على الخادم'}</dd></div>
          </dl>
          {data.runs.length > 0 && (
            <ul className={styles.runs}>{data.runs.slice(0, 8).map((r) => (
              <li key={r._id}><Badge tone={STATUS[r.status]?.[0]}>{STATUS[r.status]?.[1]}</Badge><span>{JOB_LABELS[r.name] || r.name}</span><small>{when(r.startedAt)}</small></li>
            ))}</ul>
          )}
        </div>
      )}
    </Card>
  );
}
