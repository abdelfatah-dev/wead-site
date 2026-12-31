import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadBlob } from '../awardShare.js';
import { designsFor } from './designs.js';
import { cardBlob } from './render.js';
import { roomKind, roomModel, roomPhotoTargets, roomTitle } from './roomModels.js';
import { useCardPhotos } from './useCardPhotos.js';
import s from '../awards.module.css';
import Modal from '../../dashboard/Modal.jsx';

// الكارت بيترسم لوحده جوه بطاقة الغرفة (أول شكل من الأشكال المعتمدة) لما البطاقة تظهر على الشاشة.
// لحد ما يجهز (أو لو فشل) بيظهر المحتوى العادي (children).
export default function AutoCard({ mode, data, item = null, student = null, children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => typeof window !== 'undefined' && !('IntersectionObserver' in window));
  const [card, setCard] = useState(null);
  const [open, setOpen] = useState(false);
  const photos = useCardPhotos(visible ? roomPhotoTargets(mode, data, item) : []);
  const kind = roomKind(mode, data, item);
  // التصميم اللي المعلم اختاره وقت الإرسال، وإلا أول تصميم
  const choices = designsFor(kind);
  const designId = (choices.find((d) => d.id === data.design) || choices[0])?.id;
  const model = useMemo(() => roomModel(mode, data, { photos: photos || {}, student, item }), [mode, data, photos, student, item]);
  const title = roomTitle(mode, data, item);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return undefined;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setVisible(true); }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !designId || !photos) return undefined;
    let active = true;
    let url = '';
    cardBlob(designId, model)
      .then((blob) => { if (!active) return; url = URL.createObjectURL(blob); setCard({ url, blob }); })
      .catch(() => { if (active) setCard(null); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [visible, designId, model, photos]);

  const name = `${title}-${String(data.halaqa || '').replace(/\s+/g, '-')}-${data.day || data.month || ''}.png`;
  return (
    <div ref={ref} className={s.autoCard}>
      {card ? (
        <>
          <button type="button" className={s.autoCardOpen} onClick={() => setOpen(true)} aria-label={`افتح صورة ${title}`}>
            <img src={card.url} alt={title} loading="lazy" />
          </button>
          {open && (
            <Modal title={title} onClose={() => setOpen(false)}>
              <img src={card.url} alt={title} className={s.autoCardFull} />
              <button type="button" className={s.autoCardSave} onClick={() => downloadBlob(card.blob, name)}>
                <Download size={14} aria-hidden="true" />حفظ الصورة
              </button>
            </Modal>
          )}
          <button type="button" className={s.autoCardSave} onClick={() => downloadBlob(card.blob, name)}>
            <Download size={14} aria-hidden="true" />حفظ الصورة
          </button>
        </>
      ) : children}
    </div>
  );
}
