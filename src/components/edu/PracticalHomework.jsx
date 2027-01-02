import { Plus, X } from 'lucide-react';
import PointsStepper from './MistakesStepper.jsx';
import { MAX_PRACTICAL, newPracticalItem } from '../../utils/practicalHomework.js';
import edu from './edu.module.css';
import s from './practical.module.css';

// قائمة واجبات عملية (ورد قراءة، أذكار، نشاط...) لكل واحد نصه وموعد تسليمه ونقاط بونص اختيارية
export default function PracticalHomework({ items, onChange, defaultDueDay, minDay, maxDay }) {
  const patch = (key, value) => onChange(items.map((item) => (item.key === key ? { ...item, ...value } : item)));
  return (
    <div className={s.list}>
      {items.map((item, i) => (
        <div key={item.key ?? 'old'} className={s.item}>
          <div className={edu.sectionHead}>
            <span>واجب {items.length > 1 ? i + 1 : ''}</span>
            <button type="button" className={s.link} aria-label={`حذف الواجب ${i + 1}`} onClick={() => onChange(items.filter((x) => x.key !== item.key))}><X size={15} aria-hidden="true" />حذف</button>
          </div>
          <textarea className={edu.textarea} rows={2} maxLength={300} value={item.description} aria-label={`نص الواجب ${i + 1}`}
            placeholder="مثال: ورد قراءة صفحتين، أو أذكار الصباح والمساء" onChange={(e) => patch(item.key, { description: e.target.value })} />
          <div className={s.meta}>
            <div className={edu.fieldLabel}>
              نقاط بونص لو أنجزه
              <PointsStepper label={`نقاط بونص للواجب ${i + 1}`} value={item.points} max={10} onChange={(points) => patch(item.key, { points })} />
            </div>
            <label className={edu.fieldLabel}>
              موعد التسليم
              <input className={edu.input} type="date" min={minDay} max={maxDay} value={item.dueDay} onChange={(e) => patch(item.key, { dueDay: e.target.value })} />
            </label>
          </div>
        </div>
      ))}
      {items.length < MAX_PRACTICAL && (
        <button type="button" className={s.add} onClick={() => onChange([...items, newPracticalItem(defaultDueDay)])}>
          <Plus size={16} aria-hidden="true" />{items.length ? 'إضافة واجب تاني' : 'إضافة واجب'}
        </button>
      )}
    </div>
  );
}
