import { useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { PALETTES, TEMPLATES, drawAward } from '../../../components/awards/certificateTemplates.js';
import { getAwardTemplates, saveAwardTemplates } from '../../../services/awardsApi.js';
import { Btn } from '../../../components/ui/Controls.jsx';
import d from '../../../components/awards/awards.module.css';
import s from './awards.module.css';

// معاينة بنصوص توضيحية عامة (ليست بيانات طالب)
const SAMPLE = { type: 'halaqa_knight', title: 'فارس الحلقة', student: { fullName: 'اسم الطالب' }, halaqa: { name: 'اسم الحلقة' }, period: { from: '2026-01-01', to: '2026-01-31' } };
const GROUPS = { male: 'تكريمات البنين', female: 'تكريمات البنات' };

function Preview({ template }) {
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    const target = document.createElement('canvas');
    drawAward(target, SAMPLE, { templateId: template.id, paletteId: template.palette }).then(() => {
      if (!alive || !ref.current) return;
      ref.current.width = target.width; ref.current.height = target.height;
      ref.current.getContext('2d').drawImage(target, 0, 0);
    }).catch(() => {});
    return () => { alive = false; };
  }, [template.id, template.palette]);
  return <div className={d.preview}><canvas ref={ref} className={d.canvas} role="img" aria-label="معاينة القالب" /></div>;
}

function Editor({ data, onSaved }) {
  const { toast } = useDialogs();
  const [value, setValue] = useState({ male: data.male, female: data.female });
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify({ male: data.male, female: data.female });
  const set = (g, key, v) => setValue((x) => ({ ...x, [g]: { ...x[g], [key]: v } }));
  const save = async () => {
    setBusy(true);
    try {
      const res = await saveAwardTemplates(value);
      onSaved(res.data);
      toast(res.message || 'تم حفظ القوالب');
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); }
    setBusy(false);
  };
  return (
    <Card title="القالب الافتراضي للبنين والبنات">
      <p className={s.hint}>يُطبَّق تلقائيًا عند إنشاء تكريم جديد حسب نوع الطالب، ويمكن تغييره لكل تكريم قبل النشر. التكريمات السابقة لا تتغير.</p>
      <div className={s.templateGroups}>
        {Object.entries(GROUPS).map(([g, label]) => (
          <section key={g} className={s.templateGroup} aria-label={label}>
            <h3>{label}</h3>
            <Preview template={value[g]} />
            <fieldset className={d.fieldset}>
              <legend>القالب</legend>
              <div className={d.chipRow}>
                {TEMPLATES.map((t) => <button key={t.id} type="button" className={`${d.chip} ${value[g].id === t.id ? d.chipOn : ''}`} aria-pressed={value[g].id === t.id} onClick={() => set(g, 'id', t.id)}>{t.label}</button>)}
              </div>
            </fieldset>
            <fieldset className={d.fieldset}>
              <legend>الألوان</legend>
              <div className={d.chipRow}>
                {Object.entries(PALETTES).map(([id, p]) => (
                  <button key={id} type="button" className={`${d.swatch} ${value[g].palette === id ? d.swatchOn : ''}`} aria-pressed={value[g].palette === id} onClick={() => set(g, 'palette', id)}>
                    <span style={{ background: `linear-gradient(135deg, ${p.primary} 55%, ${p.accent} 55%)` }} aria-hidden="true" />{p.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </section>
        ))}
      </div>
      <div className={s.actions}>
        <Btn icon={Save} onClick={save} disabled={!dirty || busy}>{busy ? 'جاري الحفظ…' : 'حفظ القوالب'}</Btn>
      </div>
    </Card>
  );
}

export default function TemplateDefaults() {
  const { data, error, loading, setData } = useLoader(getAwardTemplates, []);
  if (loading && !data) return <Card title="القالب الافتراضي للبنين والبنات"><EmptyState>جاري التحميل…</EmptyState></Card>;
  if (error) return <Card title="القالب الافتراضي للبنين والبنات"><p className={s.error} role="alert">{error}</p></Card>;
  return <Editor key={JSON.stringify(data)} data={data} onSaved={setData} />;
}
