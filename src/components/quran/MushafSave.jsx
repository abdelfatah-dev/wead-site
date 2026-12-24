import { Check, Download, X } from 'lucide-react';
import { PAGE_COUNT, juzOf } from './quranIndex.js';
import { allPages, juzPages, savePages, sizeText, stopSaving, useMushafStore } from './mushafStore.js';
import { riwayahInfo } from '../../utils/riwayat.js';
import styles from './MushafViewer.module.css';

// حفظ المصحف على الجهاز: الجزء الحالي أو المصحف كله
export default function MushafSave({ page, riwayah = 'hafs' }) {
  const { ready, saved, job, error } = useMushafStore(riwayah);
  const label = (text) => (riwayah === 'hafs' ? text : `${text} (${riwayahInfo(riwayah).short})`);
  const juz = juzOf(page);
  const juzLeft = juzPages(juz).filter((p) => !saved.has(p)).length;
  const allLeft = PAGE_COUNT - saved.size;
  return (
    <div className={styles.save}>
      <p>أي صفحة تفتحها بتتحفظ على جهازك وتفتح بعد كده على طول. ولو عايز تقرا من غير إنترنت احفظ مقدمًا:</p>
      {job ? (
        <div className={styles.saveJob} role="status">
          <span>جاري حفظ {job.label}: {job.done} من {job.total} صفحة</span>
          <div className={styles.saveBar}><i style={{ inlineSize: `${job.total ? (job.done / job.total) * 100 : 100}%` }} /></div>
          <button type="button" className={styles.saveBtn} onClick={stopSaving}><X size={16} aria-hidden="true" />إيقاف</button>
        </div>
      ) : (
        <div className={styles.saveRow}>
          <button type="button" className={styles.saveBtn} disabled={!ready || !juzLeft} onClick={() => savePages(juzPages(juz), label(`الجزء ${juz}`), riwayah)}>
            {juzLeft ? <Download size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            <span>{juzLeft ? `الجزء ${juz}` : `الجزء ${juz} محفوظ`}{juzLeft > 0 && <small>{sizeText(juzLeft)}</small>}</span>
          </button>
          <button type="button" className={styles.saveBtn} disabled={!ready || !allLeft} onClick={() => savePages(allPages(), label('المصحف كله'), riwayah)}>
            {allLeft ? <Download size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            <span>{allLeft ? 'المصحف كله' : 'المصحف كله محفوظ'}{allLeft > 0 && <small>{sizeText(allLeft)} — يُفضل على واي فاي</small>}</span>
          </button>
        </div>
      )}
      {ready && <small className={styles.saveNote}>المحفوظ الآن: {saved.size} من {PAGE_COUNT} صفحة</small>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
