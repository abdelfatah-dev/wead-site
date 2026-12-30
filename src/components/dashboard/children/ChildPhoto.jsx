import { useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import StudentPhoto from '../../edu/StudentPhoto.jsx';
import { useDialogs } from '../DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { deleteStudentPhoto, getStudent, uploadStudentPhoto } from '../../../services/api.js';
import s from '../../../pages/dashboard/family/family.module.css';

// صورة الابن: ولي الأمر يضيفها وتظهر في كروت الحلقة (أول الحاضرين والفرسان). للأولاد بس؛ كروت البنات من غير صور.
export default function ChildPhoto({ childId, name, fallback }) {
  const { toast } = useDialogs();
  const { data, reload } = useLoader(() => getStudent(childId), [childId]);
  const [busy, setBusy] = useState(false);
  if (data?.gender !== 'male') return fallback;

  const run = async (action, message) => {
    setBusy(true);
    try {
      await action();
      toast(message);
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    }
    setBusy(false);
  };
  const pick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) run(async () => uploadStudentPhoto(childId, await shrink(file)), 'تم حفظ الصورة');
  };

  return (
    <div className={s.childPhoto}>
      <StudentPhoto id={childId} version={data.photoVersion} name={name} size={64} />
      <label className={s.heroBtn}>
        <Camera size={16} aria-hidden="true" />{busy ? 'جاري الرفع...' : data.photoVersion ? 'غيّر الصورة' : 'أضف صورته'}
        <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
      </label>
      {data.photoVersion && (
        <button type="button" className={s.heroBtn} disabled={busy} aria-label="حذف الصورة"
          onClick={() => run(() => deleteStudentPhoto(childId), 'تم حذف الصورة')}><Trash2 size={16} aria-hidden="true" /></button>
      )}
    </div>
  );
}

// صور الموبايل كبيرة: تتصغر لأقصى ضلع 800 بكسل قبل الرفع (الخادم يقبل حتى 3 ميجا)
async function shrink(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return blob || file;
  } catch {
    return file;
  }
}
