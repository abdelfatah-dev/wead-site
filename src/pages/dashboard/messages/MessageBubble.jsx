import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCheck, Clock3, Copy, CornerUpLeft, Eye, MoreVertical, RotateCcw, Trash2, X } from 'lucide-react';
import AttachmentView from './AttachmentView.jsx';
import MessageMenu from './MessageMenu.jsx';
import { SystemCard } from './SystemCards.jsx';
import { formatTime, REACTIONS, ROLE_LABELS } from './chatUtils.js';
import s from './messages.module.css';

const KIND_TEXT = { image: 'صورة', video: 'فيديو', audio: 'ملف صوتي', voice: 'رسالة صوتية', pdf: 'ملف PDF', document: 'مستند' };

function Status({ message, read, delivered }) {
  if (message.status === 'sending' || message.status === 'uploading') return <Clock3 size={13} className={s.tick} aria-label="جاري الإرسال" />;
  if (message.status === 'failed') return <AlertCircle size={13} className={s.tickFailed} aria-label="لم تُرسل" />;
  if (read) return <CheckCheck size={14} className={s.tickRead} aria-label="تمت القراءة" />;
  if (delivered) return <CheckCheck size={14} className={s.tick} aria-label="وصلت" />;
  return <Check size={14} className={s.tick} aria-label="تم الإرسال" />;
}

export default function MessageBubble({ message, mine, showSender, read, delivered, onInfo, canDelete, onReply, onDelete, onRetry, onCancel, highlighted, onJump, me, onReact }) {
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setMenu(false); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', onKey, true); };
  }, [menu]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* المتصفح منع النسخ */ }
    setMenu(false);
  };

  const pending = message.status === 'sending' || message.status === 'uploading' || message.status === 'failed';
  const roleLabel = ROLE_LABELS[message.sender?.role];

  return (
    <div className={`${s.msgRow} ${mine ? s.mine : ''}`} id={`msg-${message.id}`}>
      <div ref={ref} className={`${s.bubble} ${mine ? s.bubbleOut : s.bubbleIn} ${message.deleted ? s.bubbleDeleted : ''} ${highlighted ? s.highlight : ''}`}>
        {showSender && !mine && (
          <div className={s.sender}>{message.sender?.name}{roleLabel && <span className={s.senderRole}> · {roleLabel}</span>}</div>
        )}
        {message.replyTo && (
          <button type="button" className={s.quote} onClick={() => onJump?.(message.replyTo.id)}>
            <strong>{message.replyTo.senderName}</strong>
            <span>{message.replyTo.deleted ? 'تم حذف هذه الرسالة' : message.replyTo.text || KIND_TEXT[message.replyTo.attachmentKind] || 'مرفق'}</span>
          </button>
        )}
        {message.deleted ? (
          <p className={s.deletedText}>تم حذف هذه الرسالة</p>
        ) : (
          <>
            {message.attachment && <AttachmentView attachment={message.attachment} localUrl={message.localUrl} tone={mine ? 'out' : 'in'} />}
            {message.status === 'uploading' && (
              <div className={s.uploadBar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((message.progress || 0) * 100)} aria-label="نسبة الرفع">
                <span style={{ width: `${Math.round((message.progress || 0) * 100)}%` }} />
              </div>
            )}
            {message.payload && ['session_report', 'first_attendees', 'fajr_call', 'month_knights', 'hemma_day', 'initiative_board', 'halaqa_knights'].includes(message.kind)
              ? <SystemCard message={message} />
              : message.text && <p className={s.text} dir="auto">{message.text}</p>}
          </>
        )}
        <div className={s.meta}>
          {copied && <span className={s.copied}>تم النسخ</span>}
          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          {mine && !message.deleted && <Status message={message} read={read} delivered={delivered} />}
        </div>
        {!message.deleted && message.reactions?.length > 0 && (
          <div className={s.reactions}>
            {message.reactions.map((r) => {
              const own = r.users.some((id) => String(id) === me);
              return (
                <button key={r.emoji} type="button" className={own ? s.reactionOwn : ''} aria-pressed={own} disabled={!onReact} onClick={() => onReact(message, own ? null : r.emoji)}
                  aria-label={`${REACTIONS.find(([e]) => e === r.emoji)?.[1] || r.emoji}: ${r.count}${own ? '، اضغط لإزالة تفاعلك' : ''}`}>
                  <span aria-hidden="true">{r.emoji}</span>{r.count > 1 && <b aria-hidden="true">{r.count}</b>}
                </button>
              );
            })}
          </div>
        )}
        {message.status === 'failed' && (
          <div className={s.failedRow} role="alert">
            <span>{message.error || 'لم تُرسل الرسالة'}</span>
            <button type="button" className={s.linkBtn} onClick={() => onRetry(message)}><RotateCcw size={13} aria-hidden="true" />إعادة المحاولة</button>
            <button type="button" className={s.linkBtn} onClick={() => onCancel(message)}><X size={13} aria-hidden="true" />إلغاء</button>
          </div>
        )}
        {!message.deleted && !pending && (
          <button type="button" className={s.moreBtn} onClick={() => setMenu((v) => !v)} aria-label="خيارات الرسالة" aria-haspopup="menu" aria-expanded={menu}>
            <MoreVertical size={15} aria-hidden="true" />
          </button>
        )}
        {menu && (
          <MessageMenu onClose={() => setMenu(false)}>
            {onReact && (
              <div className={s.reactPicker} role="group" aria-label="تفاعل مع الرسالة">
                {REACTIONS.map(([emoji, label]) => <button key={emoji} type="button" role="menuitem" aria-label={label} title={label} onClick={() => { onReact(message, emoji); setMenu(false); }}>{emoji}</button>)}
              </div>
            )}
            <button type="button" role="menuitem" onClick={() => { onReply(message); setMenu(false); }}><CornerUpLeft size={15} aria-hidden="true" />رد</button>
            {message.text && <button type="button" role="menuitem" onClick={copy}><Copy size={15} aria-hidden="true" />نسخ النص</button>}
            {onInfo && <button type="button" role="menuitem" onClick={() => { onInfo(message); setMenu(false); }}><Eye size={15} aria-hidden="true" />مين شاف الرسالة</button>}
            {canDelete && <button type="button" role="menuitem" className={s.danger} onClick={() => { setMenu(false); onDelete(message); }}><Trash2 size={15} aria-hidden="true" />حذف الرسالة</button>}
          </MessageMenu>
        )}
      </div>
    </div>
  );
}
