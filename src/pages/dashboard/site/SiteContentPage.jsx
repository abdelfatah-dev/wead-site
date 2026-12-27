import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Globe, Plus, Save, Trash2 } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import LoadState from '../../../components/dashboard/LoadState.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Loader from '../../../components/ui/Loader.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { listPrograms } from '../../../services/api.js';
import { getSiteContent, saveSiteContent } from '../../../services/siteApi.js';
import { listInitiatives } from '../../../services/initiativesApi.js';
import { SERVICES } from '../../public/services/serviceData.js';
import { META } from '../../public/services/serviceMeta.js';
import ImagePicker from './ImagePicker.jsx';
import JoinRequestsPanel from './JoinRequestsPanel.jsx';
import ContactMessagesPanel from './ContactMessagesPanel.jsx';
import s from './site.module.css';

const SECTIONS = [
  ['content', 'الواجهة والتعريف'],
  ['programs', 'البرامج المنشورة'],
  ['initiatives', 'المبادرات'],
  ['news', 'الأخبار والأرقام'],
  ['faq', 'الأسئلة الشائعة'],
  ['contact', 'بيانات التواصل'],
  ['services', 'الخدمات العامة'],
  ['requests', 'طلبات الانضمام'],
  ['messages', 'رسائل الزوار'],
];
const MODE = { in_person: 'حضوري', online: 'أونلاين', hybrid: 'حضوري وأونلاين' };
const STATUS = { draft: 'مسودة', open: 'مفتوح للتسجيل', closed: 'مغلق', running: 'جارٍ', completed: 'مكتمل', paused: 'متوقف' };

// تحويل المحتوى المخزن إلى مسودة قابلة للتعديل (المعرفات نصوص)
const id = (value) => (value ? String(value._id || value) : null);
function toDraft(c) {
  return {
    hero: { visible: c.hero?.visible !== false, title: c.hero?.title || '', subtitle: c.hero?.subtitle || '', imageId: id(c.hero?.imageId) },
    about: { visible: Boolean(c.about?.visible), text: c.about?.text || '', vision: c.about?.vision || '', mission: c.about?.mission || '' },
    features: { visible: Boolean(c.features?.visible), items: (c.features?.items || []).map((i) => ({ title: i.title || '', text: i.text || '' })) },
    programs: { visible: Boolean(c.programs?.visible), items: (c.programs?.items || []).map((i) => ({ program: id(i.program), published: Boolean(i.published), summary: i.summary || '', imageId: id(i.imageId), imageAlt: i.imageAlt || '' })) },
    initiatives: { visible: Boolean(c.initiatives?.visible), items: (c.initiatives?.items || []).map((i) => ({ initiative: id(i.initiative), published: Boolean(i.published), summary: i.summary || '', imageId: id(i.imageId), imageAlt: i.imageAlt || '' })) },
    news: { visible: Boolean(c.news?.visible), items: (c.news?.items || []).map((i) => ({ _id: id(i._id), title: i.title || '', body: i.body || '', day: i.day || '', imageId: id(i.imageId), published: Boolean(i.published) })) },
    faq: { visible: Boolean(c.faq?.visible), items: (c.faq?.items || []).map((i) => ({ q: i.q || '', a: i.a || '' })) },
    contact: {
      visible: Boolean(c.contact?.visible), phone: c.contact?.phone || '', whatsapp: c.contact?.whatsapp || '', email: c.contact?.email || '',
      address: c.contact?.address || '', mapUrl: c.contact?.mapUrl || '',
      socials: { facebook: '', instagram: '', youtube: '', telegram: '', ...(c.contact?.socials || {}) },
    },
    join: { enabled: c.join?.enabled !== false, intro: c.join?.intro || '' },
    stats: { visible: Boolean(c.stats?.visible) },
    services: { visible: c.services?.visible !== false, items: (c.services?.items?.length ? c.services.items : SERVICES.map((x) => x[0]).map((key, order) => ({ key, visible: true, order }))).map((i) => ({ key: i.key, visible: i.visible !== false, order: i.order || 0 })) },
  };
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className={s.toggle}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={s.switch} aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

function Field({ label, value, onChange, multiline, rows = 3, max, hint, ...rest }) {
  return (
    <label className={s.field}>
      <span className={s.label}>{label}</span>
      {multiline
        ? <textarea rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
        : <input maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />}
      {hint && <small className={s.hint}>{hint}</small>}
    </label>
  );
}

// قائمة عناصر مرتبة مع إضافة وحذف وتحريك
function ItemList({ items, onChange, render, empty, addLabel, blank, confirmRemove }) {
  const move = (index, delta) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  };
  const remove = async (index) => {
    if (await confirmRemove(index)) onChange(items.filter((_, i) => i !== index));
  };
  return (
    <div className={s.itemList}>
      {!items.length && <EmptyState>{empty}</EmptyState>}
      {items.map((item, index) => (
        <div key={item._key || index} className={s.item}>
          <div className={s.itemTools}>
            <span>#{index + 1}</span>
            <button type="button" className={s.iconBtn} onClick={() => move(index, -1)} disabled={index === 0} aria-label="تحريك لأعلى"><ArrowUp size={15} /></button>
            <button type="button" className={s.iconBtn} onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="تحريك لأسفل"><ArrowDown size={15} /></button>
            {confirmRemove && <button type="button" className={s.iconDanger} onClick={() => remove(index)} aria-label="حذف"><Trash2 size={15} /></button>}
          </div>
          {render(item, (patch) => onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it))))}
        </div>
      ))}
      {addLabel && <button type="button" className={s.btn} onClick={() => onChange([...items, { ...blank }])}><Plus size={16} aria-hidden="true" />{addLabel}</button>}
    </div>
  );
}

export default function SiteContentPage() {
  const { section = 'content' } = useParams();
  const { toast, confirm } = useDialogs();
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [programs, setPrograms] = useState(null);
  const [initiatives, setInitiatives] = useState(null); // null: تحميل، false: لا صلاحية

  const load = useCallback(() => {
    getSiteContent().then((data) => {
      const next = toDraft(data.content);
      setDraft(next);
      setSaved(JSON.stringify(next));
      setError('');
    }).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (section !== 'programs' || programs) return;
    listPrograms().then(setPrograms).catch(() => setPrograms([]));
  }, [section, programs]);
  useEffect(() => {
    if (section !== 'initiatives' || initiatives !== null) return;
    listInitiatives().then(setInitiatives).catch(() => setInitiatives(false));
  }, [section, initiatives]);

  const dirty = draft && JSON.stringify(draft) !== saved;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (key, patch) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } }));
  const confirmRemove = (what) => () => confirm({ title: 'حذف العنصر', description: `سيُحذف ${what} من الموقع بعد الحفظ.`, confirmLabel: 'حذف' });

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveSiteContent(draft);
      const next = toDraft(result.data.content);
      setDraft(next);
      setSaved(JSON.stringify(next));
      toast(result.message || 'تم حفظ محتوى الموقع');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const programMap = useMemo(() => new Map((programs || []).map((p) => [String(p._id), p])), [programs]);

  if (error) return <LoadState title="الموقع العام" error={error} onRetry={() => { setError(''); load(); }} />;
  if (!draft) return <LoadState title="الموقع العام" loading />;

  const freeInitiatives = (initiatives || []).filter((x) => !draft.initiatives.items.some((i) => i.initiative === String(x.id)));
  const unpublishedPrograms = (programs || []).filter((p) => !draft.programs.items.some((i) => i.program === String(p._id)));

  return (
    <div className={s.page}>
      <div className={s.heading}>
        <div className={s.titleGroup}>
          <span className={s.icon}><Globe size={22} aria-hidden="true" /></span>
          <div>
            <h2>الموقع العام</h2>
            <p>المحتوى الظاهر للزوار على waed.site. الأقسام المخفية أو الفارغة لا تظهر.</p>
          </div>
        </div>
        <a className={s.btn} href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />معاينة الموقع</a>
      </div>

      <nav className={s.tabs} aria-label="أقسام الموقع">
        {SECTIONS.map(([key, label]) => (
          <NavLink key={key} to={`/dashboard/site/${key}`} className={() => `${s.tab} ${section === key ? s.tabOn : ''}`} aria-current={section === key ? 'page' : undefined}>{label}</NavLink>
        ))}
      </nav>

      {section === 'requests' ? <JoinRequestsPanel /> : section === 'messages' ? <ContactMessagesPanel /> : (
        <>
          {section === 'content' && (
            <>
              <Card title="الواجهة الرئيسية" action={<Toggle checked={draft.hero.visible} onChange={(v) => set('hero', { visible: v })} label="مخصصة" />}>
                <div className={s.formGrid}>
                  <Field label="العنوان الرئيسي" value={draft.hero.title} max={120} onChange={(v) => set('hero', { title: v })} hint="اتركه فارغًا لاستخدام: مركز واعد لتعليم القرآن الكريم" />
                  <Field label="النص التعريفي" multiline value={draft.hero.subtitle} max={400} onChange={(v) => set('hero', { subtitle: v })} />
                  <ImagePicker label="صورة الواجهة (اختيارية)" value={draft.hero.imageId} onChange={(v) => set('hero', { imageId: v })} />
                </div>
              </Card>
              <Card title="عن المركز والرؤية والرسالة" action={<Toggle checked={draft.about.visible} onChange={(v) => set('about', { visible: v })} label="ظاهر" />}>
                <div className={s.formGrid}>
                  <Field label="التعريف بالمركز" multiline rows={4} value={draft.about.text} max={2000} onChange={(v) => set('about', { text: v })} />
                  <Field label="الرؤية" multiline value={draft.about.vision} max={600} onChange={(v) => set('about', { vision: v })} />
                  <Field label="الرسالة" multiline value={draft.about.mission} max={600} onChange={(v) => set('about', { mission: v })} />
                </div>
              </Card>
              <Card title="مميزات المركز" action={<Toggle checked={draft.features.visible} onChange={(v) => set('features', { visible: v })} label="ظاهر" />}>
                <ItemList items={draft.features.items} onChange={(items) => set('features', { items })} addLabel="إضافة ميزة" blank={{ title: '', text: '' }}
                  empty="لم تُضف مميزات بعد." confirmRemove={confirmRemove('هذه الميزة')}
                  render={(item, update) => (
                    <div className={s.formGrid}>
                      <Field label="العنوان" value={item.title} max={80} onChange={(v) => update({ title: v })} />
                      <Field label="الوصف" multiline rows={2} value={item.text} max={300} onChange={(v) => update({ text: v })} />
                    </div>
                  )} />
              </Card>
              <Card title="طلبات الانضمام من الموقع" action={<Toggle checked={draft.join.enabled} onChange={(v) => set('join', { enabled: v })} label="مفعّل" />}>
                <Field label="نص تعريفي فوق النموذج (اختياري)" multiline value={draft.join.intro} max={500} onChange={(v) => set('join', { intro: v })} />
              </Card>
            </>
          )}

          {section === 'programs' && (
            <Card title="البرامج المعروضة للعامة" action={<Toggle checked={draft.programs.visible} onChange={(v) => set('programs', { visible: v })} label="القسم ظاهر" />}>
              <p className={s.hint}>النشر هنا مستقل عن حالة البرنامج في الإدارة. يظهر للزوار: الاسم والملخص والفئة وطريقة الدراسة والتواريخ فقط.</p>
              {programs === null ? <EmptyState>جاري تحميل البرامج...</EmptyState> : (
                <>
                  <ItemList items={draft.programs.items} onChange={(items) => set('programs', { items })} addLabel="إضافة برنامج" blank={{ program: '', published: false, summary: '', imageId: null, imageAlt: '' }}
                    empty="لم يُختر أي برنامج للعرض." confirmRemove={confirmRemove('هذا البرنامج من قائمة العرض')}
                    render={(item, update) => {
                      const program = programMap.get(item.program);
                      const choices = item.program ? [program, ...unpublishedPrograms].filter(Boolean) : unpublishedPrograms;
                      return (
                        <div className={s.formGrid}>
                          <label className={s.field}>
                            <span className={s.label}>البرنامج</span>
                            <Select value={item.program || ''} onChange={(e) => update({ program: e.target.value })} aria-label="اختر البرنامج">
                              <option value="">اختر البرنامج</option>
                              {choices.map((p) => <option key={p._id} value={String(p._id)}>{p.name}</option>)}
                            </Select>
                            {program && <small className={s.hint}>{MODE[program.deliveryMode] || ''} · الحالة الإدارية: {STATUS[program.status] || program.status}</small>}
                          </label>
                          <Field label="ملخص للزوار (اختياري — الافتراضي وصف البرنامج)" multiline rows={2} value={item.summary} max={400} onChange={(v) => update({ summary: v })} />
                          <ImagePicker label="صورة مختلفة للموقع (اختيارية)" value={item.imageId} onChange={(v) => update({ imageId: v })} />
                          {!item.imageId && program && <small className={s.hint}>{program.imageId ? 'هتظهر صورة البرنامج نفسه.' : 'البرنامج من غير صورة. تقدر تضيفها من صفحة البرنامج، أو ترفع صورة هنا.'}</small>}
                          {item.imageId && <Field label="وصف الصورة لقارئ الشاشة (اختياري)" value={item.imageAlt} max={120} onChange={(v) => update({ imageAlt: v })} />}
                          <Toggle checked={item.published} onChange={(v) => update({ published: v })} label="منشور للعامة" />
                        </div>
                      );
                    }} />
                  {!programs.length && <p className={s.hint}>لا توجد برامج بعد. أنشئ البرامج من صفحة «البرامج».</p>}
                </>
              )}
            </Card>
          )}
          {section === 'initiatives' && (
            <Card title="المبادرات المعروضة للعامة" action={<Toggle checked={draft.initiatives.visible} onChange={(v) => set('initiatives', { visible: v })} label="القسم ظاهر" />}>
              <p className={s.hint}>المبادرة المفتوحة للجميع يظهر عليها زر «شارك الآن» ويدخلها أي زائر باسمه بدون حساب. فعّل ذلك من: المبادرات، ثم المبادرة، ثم الإعدادات.</p>
              {initiatives === null ? <Loader text="جاري تحميل المبادرات" /> : (
                <>
                  {initiatives === false && <p className={s.error}>قائمة المبادرات تحتاج صلاحية شؤون الطلاب. يمكنك تعديل الصور والملخصات فقط.</p>}
                  <ItemList items={draft.initiatives.items} onChange={(items) => set('initiatives', { items })} addLabel={freeInitiatives.length ? 'إضافة مبادرة' : undefined}
                    blank={{ initiative: '', published: true, summary: '', imageId: null, imageAlt: '' }}
                    empty={initiatives && !initiatives.length ? 'لا توجد مبادرات بعد. أنشئ واحدة من صفحة «المبادرات».' : 'لم تُختر أي مبادرة للعرض.'}
                    confirmRemove={confirmRemove('هذه المبادرة من قائمة العرض')}
                    render={(item, update) => {
                      const current = (initiatives || []).find((x) => String(x.id) === item.initiative);
                      const choices = [current, ...freeInitiatives].filter(Boolean);
                      return (
                        <div className={s.formGrid}>
                          <label className={s.field}>
                            <span className={s.label}>المبادرة</span>
                            {initiatives === false ? <strong>مبادرة منشورة</strong> : (
                              <Select value={item.initiative || ''} onChange={(e) => update({ initiative: e.target.value })} aria-label="اختر المبادرة">
                                <option value="">اختر المبادرة</option>
                                {choices.map((x) => <option key={x.id} value={String(x.id)}>{x.name}</option>)}
                              </Select>
                            )}
                            {current && <small className={s.hint}>{current.status === 'draft' ? 'مسودة: لن تظهر للزوار حتى تفعّلها.' : current.publicJoin ? 'مفتوحة للجميع' : 'للعرض فقط، والمشاركة لطلاب الحلقات'}</small>}
                          </label>
                          <Field label="ملخص للزوار (اختياري، والافتراضي وصف المبادرة)" multiline rows={2} value={item.summary} max={400} onChange={(v) => update({ summary: v })} />
                          <ImagePicker label="صورة المبادرة (اختيارية)" value={item.imageId} onChange={(v) => update({ imageId: v })} />
                          {item.imageId && <Field label="وصف الصورة لقارئ الشاشة (اختياري)" value={item.imageAlt} max={120} onChange={(v) => update({ imageAlt: v })} />}
                          <Toggle checked={item.published} onChange={(v) => update({ published: v })} label="منشورة للعامة" />
                        </div>
                      );
                    }} />
                </>
              )}
            </Card>
          )}
          {section === 'services' && (
            <Card title="الخدمات العامة" action={<Toggle checked={draft.services.visible} onChange={(v) => set('services', { visible: v })} label="ظاهرة في الموقع" />}>
              <p className={s.hint}>رتّب الخدمات وحدد ما يظهر للزوار دون التأثير على بيانات الحسابات.</p>
              <ItemList items={draft.services.items} onChange={(items) => set('services', { items: items.map((x, order) => ({ ...x, order })) })}
                render={(item, patch) => <div className={s.formGrid}><strong>{META[item.key]?.[1] || item.key}</strong><Toggle checked={item.visible} onChange={(visible) => patch({ visible })} label="ظاهرة" /></div>} />
            </Card>
          )}

          {section === 'news' && (
            <Card title="واعد بالأرقام" action={<Toggle checked={draft.stats.visible} onChange={(v) => set('stats', { visible: v })} label="القسم ظاهر" />}>
              <p className={s.hint}>قسم في الصفحة الرئيسية بيعرض أرقام مجمّعة من المنصة بس: عدد الطلاب النشطين، والحلقات، والجلسات المسجلة، والآيات اللي اتحفظت. مفيش أي أسماء. الأرقام بتتحدث كل كام ساعة.</p>
            </Card>
          )}
          {section === 'news' && (
            <Card title="الأخبار والإنجازات" action={<Toggle checked={draft.news.visible} onChange={(v) => set('news', { visible: v })} label="القسم ظاهر" />}>
              <p className={s.hint}>اكتب فقط أخبارًا وإنجازات حقيقية. لا تنشر أسماء الأطفال أو صورهم دون موافقة صريحة.</p>
              <ItemList items={draft.news.items} onChange={(items) => set('news', { items })} addLabel="إضافة خبر" blank={{ title: '', body: '', day: '', imageId: null, published: false }}
                empty="لا توجد أخبار بعد." confirmRemove={confirmRemove('هذا الخبر')}
                render={(item, update) => (
                  <div className={s.formGrid}>
                    <Field label="العنوان" value={item.title} max={120} onChange={(v) => update({ title: v })} />
                    <Field label="التاريخ" type="date" value={item.day} onChange={(v) => update({ day: v })} />
                    <Field label="التفاصيل" multiline rows={3} value={item.body} max={1500} onChange={(v) => update({ body: v })} />
                    <ImagePicker value={item.imageId} onChange={(v) => update({ imageId: v })} />
                    <Toggle checked={item.published} onChange={(v) => update({ published: v })} label="منشور" />
                  </div>
                )} />
            </Card>
          )}

          {section === 'faq' && (
            <Card title="الأسئلة الشائعة" action={<Toggle checked={draft.faq.visible} onChange={(v) => set('faq', { visible: v })} label="القسم ظاهر" />}>
              <ItemList items={draft.faq.items} onChange={(items) => set('faq', { items })} addLabel="إضافة سؤال" blank={{ q: '', a: '' }}
                empty="لا توجد أسئلة بعد." confirmRemove={confirmRemove('هذا السؤال')}
                render={(item, update) => (
                  <div className={s.formGrid}>
                    <Field label="السؤال" value={item.q} max={200} onChange={(v) => update({ q: v })} />
                    <Field label="الإجابة" multiline rows={3} value={item.a} max={1000} onChange={(v) => update({ a: v })} />
                  </div>
                )} />
            </Card>
          )}

          {section === 'contact' && (
            <Card title="بيانات التواصل" action={<Toggle checked={draft.contact.visible} onChange={(v) => set('contact', { visible: v })} label="القسم ظاهر" />}>
              <div className={s.formGrid2}>
                <Field label="رقم الهاتف" value={draft.contact.phone} max={32} dir="ltr" inputMode="tel" onChange={(v) => set('contact', { phone: v })} />
                <Field label="رقم واتساب" value={draft.contact.whatsapp} max={32} dir="ltr" inputMode="tel" onChange={(v) => set('contact', { whatsapp: v })} />
                <Field label="البريد الإلكتروني" type="email" value={draft.contact.email} max={120} dir="ltr" onChange={(v) => set('contact', { email: v })} />
                <Field label="رابط الخريطة (https)" value={draft.contact.mapUrl} max={500} dir="ltr" onChange={(v) => set('contact', { mapUrl: v })} />
                <div className={s.span2}><Field label="العنوان" multiline rows={2} value={draft.contact.address} max={300} onChange={(v) => set('contact', { address: v })} /></div>
                {[['facebook', 'فيسبوك'], ['instagram', 'إنستجرام'], ['youtube', 'يوتيوب'], ['telegram', 'تيليجرام']].map(([key, label]) => (
                  <Field key={key} label={`${label} (رابط https)`} value={draft.contact.socials[key] || ''} max={300} dir="ltr"
                    onChange={(v) => set('contact', { socials: { ...draft.contact.socials, [key]: v } })} />
                ))}
              </div>
              <p className={s.hint}>الروابط غير المبدوءة بـ https:// لا تُحفظ.</p>
            </Card>
          )}

          <div className={`${s.saveBar} ${dirty ? s.saveBarDirty : ''}`}>
            <span>{dirty ? 'لديك تعديلات غير محفوظة' : 'كل التعديلات محفوظة'}</span>
            <button type="button" className={s.btnPrimary} onClick={save} disabled={!dirty || saving}>
              <Save size={16} aria-hidden="true" />{saving ? 'جاري الحفظ...' : 'حفظ ونشر'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
