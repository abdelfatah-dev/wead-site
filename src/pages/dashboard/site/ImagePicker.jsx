import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { fetchSiteImagePreview, uploadSiteImage } from '../../../services/siteApi.js';
import s from './site.module.css';

const MAX = 3 * 1024 * 1024;

// اختيار صورة للموقع العام: رفع (يُفحص على الخادم) + معاينة. value = معرّف الصورة
export default function ImagePicker({ value, onChange, onBusy, label = 'الصورة' }) {
  const { toast } = useDialogs();
  const input = useRef(null);
  const [loaded, setLoaded] = useState({ id: null, url: null });
  const preview = value && loaded.id === value ? loaded.url : null;
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let url = null;
    let alive = true;
    if (value) fetchSiteImagePreview(value).then((result) => { url = result; if (alive) setLoaded({ id: value, url: result }); });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [value]);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast('المسموح صور JPG أو PNG أو WebP فقط', 'error'); return; }
    if (file.size > MAX) { toast('حجم الصورة أكبر من 3 ميجابايت', 'error'); return; }
    setBusy(true);
    onBusy?.(true);
    try {
      const result = await uploadSiteImage(file);
      onChange(String(result.id));
      toast(result.scanStatus === 'clean' ? 'تم رفع الصورة وفحصها' : 'تم رفع الصورة، وستظهر للزوار بعد اكتمال فحصها', result.scanStatus === 'clean' ? 'success' : 'warning');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  };

  return (
    <div className={s.imagePicker}>
      <span className={s.label}>{label}</span>
      <div className={s.imageRow}>
        <div className={s.thumb}>{preview ? <img src={preview} alt="معاينة الصورة" /> : <ImagePlus size={26} aria-hidden="true" />}</div>
        <div className={s.imageActions}>
          <button type="button" className={s.btn} onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'جاري الرفع والفحص...' : value ? 'تغيير الصورة' : 'رفع صورة'}
          </button>
          {value && <button type="button" className={s.btnDanger} onClick={() => onChange(null)} disabled={busy}><Trash2 size={15} aria-hidden="true" />إزالة</button>}
          <small>JPG أو PNG أو WebP حتى 3 ميجابايت. لا تنشر صور الأطفال دون موافقة صريحة من أولياء الأمور.</small>
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
    </div>
  );
}
