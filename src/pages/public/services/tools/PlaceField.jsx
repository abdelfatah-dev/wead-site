import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field } from '../../../../components/ui/Controls.jsx';
import { CITIES, CITY_GROUPS, MY_PLACE, locate, savePlace } from '../places.js';
import t from './tools.module.css';

// اختيار المكان: محافظات مصر ثم مدن عربية، أو موقع الجهاز (يبقى على الجهاز)
export default function PlaceField({ value, onChange }) {
  const [state, setState] = useState('idle');
  const useDevice = async () => {
    setState('busy');
    try { savePlace(await locate()); setState('idle'); onChange(MY_PLACE); } catch { setState('denied'); }
  };
  return (
    <>
      <Field label="المحافظة أو المدينة">
        <Select searchable aria-label="المحافظة أو المدينة" value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {value === MY_PLACE && <option value={MY_PLACE}>موقعي الحالي</option>}
          {CITY_GROUPS.flat().map(([c, i]) => <option key={c.name} value={i}>{CITIES[i].name}</option>)}
        </Select>
      </Field>
      <Btn variant="outline" icon={LocateFixed} onClick={useDevice} disabled={state === 'busy'}>{state === 'busy' ? 'جاري تحديد الموقع…' : 'استخدام موقعي'}</Btn>
      {state === 'denied' && <p className={t.warn}>تعذر الوصول إلى الموقع. اختر أقرب مدينة من القائمة.</p>}
    </>
  );
}
