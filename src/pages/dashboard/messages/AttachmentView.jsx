import { useState } from 'react';
import { Download, ExternalLink, FileText, FileSpreadsheet, Film, ImageOff, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import AudioPlayer from './AudioPlayer.jsx';
import { downloadUrl, loadAttachment, useAttachmentUrl } from './useAttachment.js';
import { formatDuration, formatSize } from './chatUtils.js';
import s from './messages.module.css';

// عرض المرفق داخل الرسالة. الملفات تُحمّل بالتوكن (لا روابط عامة)، والكبيرة (فيديو/PDF/مستند) عند الطلب فقط.
const SCAN_TEXT = {
  pending: 'جاري فحص الملف للتأكد من سلامته...',
  failed: 'تعذر فحص الملف حاليًا، وسيُعاد فحصه تلقائيًا. لا يمكن فتحه قبل التأكد من سلامته.',
  infected: 'تم حظر هذا الملف لأن الفحص كشف أنه غير آمن.',
  unavailable: 'الملف لم يعد متاحًا.',
};

// الملف لا يُعرض للآخرين قبل اكتمال الفحص (clean). رافع الملف يرى معاينته المحلية مع حالة الفحص.
function ScanCard({ attachment }) {
  const status = attachment.scanStatus;
  const danger = status === 'infected';
  return (
    <div className={`${s.fileCard} ${danger ? s.scanDanger : ''}`} role="status">
      <span className={`${s.fileIcon} ${danger ? s.pdfIcon : ''}`}>{status === 'pending' ? <span className={s.spinner} aria-hidden="true" /> : danger ? <ShieldAlert size={20} aria-hidden="true" /> : <ShieldCheck size={20} aria-hidden="true" />}</span>
      <span className={s.fileText}>
        <strong className={s.fileName} dir="auto">{attachment.name}</strong>
        <small>{SCAN_TEXT[status] || SCAN_TEXT.pending}</small>
      </span>
    </div>
  );
}

export default function AttachmentView({ attachment, localUrl, tone }) {
  const { kind } = attachment;
  const scan = attachment.scanStatus || (attachment.id ? 'pending' : 'local');
  if (scan === 'infected' || scan === 'unavailable' || (attachment.id && scan !== 'clean' && !localUrl)) return <ScanCard attachment={{ ...attachment, scanStatus: scan }} />;
  const note = attachment.id && scan !== 'clean' ? <small className={s.scanNote} role="status">{SCAN_TEXT[scan]}</small> : null;
  if (note) {
    return (
      <div className={s.audioWrap}>
        {kind === 'image' ? <ImageAttachment attachment={attachment} localUrl={localUrl} /> : <FileAttachment attachment={attachment} localUrl={localUrl} />}
        {note}
      </div>
    );
  }
  if (kind === 'image') return <ImageAttachment attachment={attachment} localUrl={localUrl} />;
  if (kind === 'video') return <VideoAttachment attachment={attachment} localUrl={localUrl} />;
  if (kind === 'audio' || kind === 'voice') return <AudioAttachment attachment={attachment} localUrl={localUrl} tone={tone} />;
  return <FileAttachment attachment={attachment} localUrl={localUrl} />;
}

function ImageAttachment({ attachment, localUrl }) {
  const remote = useAttachmentUrl(attachment.id, !localUrl);
  const url = localUrl || remote.url;
  const [open, setOpen] = useState(false);
  if (remote.error && !localUrl) return <div className={s.fileCard}><ImageOff size={20} aria-hidden="true" /><span>{remote.error}</span></div>;
  return (
    <>
      <button type="button" className={s.imageBtn} onClick={() => url && setOpen(true)} aria-label={`عرض الصورة ${attachment.name || ''}`}>
        {url ? <img src={url} alt={attachment.name || 'صورة'} className={s.image} /> : <span className={s.imagePlaceholder}><span className={s.spinner} aria-hidden="true" /></span>}
      </button>
      {open && (
        <Modal title={attachment.name || 'صورة'} onClose={() => setOpen(false)}>
          <div className={s.lightbox}>
            <img src={url} alt={attachment.name || 'صورة'} />
            <button type="button" className={s.secondaryBtn} onClick={() => downloadUrl(url, attachment.name)}><Download size={16} aria-hidden="true" />تنزيل الصورة</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function VideoAttachment({ attachment, localUrl }) {
  const [requested, setRequested] = useState(Boolean(localUrl));
  const remote = useAttachmentUrl(attachment.id, requested && !localUrl);
  const url = localUrl || remote.url;
  if (!requested) {
    return (
      <button type="button" className={s.videoPoster} onClick={() => setRequested(true)}>
        <span className={s.videoPlay}><Play size={22} aria-hidden="true" /></span>
        <span className={s.videoInfo}><Film size={14} aria-hidden="true" />فيديو{attachment.duration ? ` · ${formatDuration(attachment.duration)}` : ''} · {formatSize(attachment.size)}</span>
      </button>
    );
  }
  if (remote.error && !localUrl) return <div className={s.fileCard}><Film size={20} aria-hidden="true" /><span>{remote.error}</span></div>;
  return url ? (
    <div className={s.videoWrap}>
      <video src={url} controls autoPlay playsInline preload="metadata" className={s.video} />
      <button type="button" className={s.linkBtn} onClick={() => downloadUrl(url, attachment.name)}><Download size={14} aria-hidden="true" />تنزيل</button>
    </div>
  ) : <div className={s.videoPoster}><span className={s.spinner} aria-hidden="true" /><span className={s.videoInfo}>جاري تحميل الفيديو...</span></div>;
}

function AudioAttachment({ attachment, localUrl, tone }) {
  const voice = attachment.kind === 'voice';
  // الرسائل الصوتية صغيرة فتُحمّل مباشرة، والملفات الصوتية عند الضغط على تشغيل
  const [requested, setRequested] = useState(voice || Boolean(localUrl));
  const remote = useAttachmentUrl(attachment.id, requested && !localUrl);
  return (
    <div className={s.audioWrap}>
      <AudioPlayer src={localUrl || remote.url} duration={attachment.duration} loading={requested && !localUrl && remote.loading} error={remote.error}
        onRequest={() => setRequested(true)} voice={voice} tone={tone} />
      {!voice && <span className={s.fileName} dir="auto">{attachment.name} · {formatSize(attachment.size)}</span>}
    </div>
  );
}

function FileAttachment({ attachment, localUrl }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState(null);
  const isPdf = attachment.kind === 'pdf';
  const Icon = /sheet|excel/.test(attachment.mime) ? FileSpreadsheet : FileText;
  const get = async (mode) => {
    setBusy(mode); setError('');
    try {
      const url = localUrl || (await loadAttachment(attachment.id));
      if (mode === 'view') setViewer(url); else downloadUrl(url, attachment.name);
    } catch (err) { setError(err.message); } finally { setBusy(''); }
  };
  return (
    <>
      <div className={s.fileCard}>
        <span className={`${s.fileIcon} ${isPdf ? s.pdfIcon : ''}`}><Icon size={20} aria-hidden="true" /></span>
        <span className={s.fileText}>
          <strong className={s.fileName} dir="auto">{attachment.name}</strong>
          <small>{isPdf ? 'PDF' : 'مستند'} · {formatSize(attachment.size)}</small>
          {error && <small className={s.audioError} role="alert">{error}</small>}
        </span>
        <span className={s.fileActions}>
          {isPdf && <button type="button" className={s.iconBtnSm} onClick={() => get('view')} disabled={Boolean(busy)} aria-label="عرض الملف">{busy === 'view' ? <span className={s.spinner} /> : <ExternalLink size={16} aria-hidden="true" />}</button>}
          <button type="button" className={s.iconBtnSm} onClick={() => get('download')} disabled={Boolean(busy)} aria-label="تنزيل الملف">{busy === 'download' ? <span className={s.spinner} /> : <Download size={16} aria-hidden="true" />}</button>
        </span>
      </div>
      {viewer && (
        <Modal title={attachment.name} onClose={() => setViewer(null)}>
          <div className={s.pdfViewer}>
            <iframe src={viewer} title={attachment.name} />
            <p className={s.hint}>لو لم يظهر الملف على هاتفك، افتحه أو نزّله:</p>
            <div className={s.row}>
              <a className={s.secondaryBtn} href={viewer} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />فتح في نافذة</a>
              <button type="button" className={s.secondaryBtn} onClick={() => downloadUrl(viewer, attachment.name)}><Download size={16} aria-hidden="true" />تنزيل</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
