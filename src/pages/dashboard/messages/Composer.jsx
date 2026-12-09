import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lock, Paperclip, Send, X } from 'lucide-react';
import VoiceRecorder, { MicButton } from './VoiceRecorder.jsx';
import { ACCEPT, precheckFile } from './chatUtils.js';
import s from './messages.module.css';

const KIND_TEXT = { image: 'صورة', video: 'فيديو', audio: 'ملف صوتي', voice: 'رسالة صوتية', pdf: 'ملف PDF', document: 'مستند' };
const coarse = () => window.matchMedia?.('(pointer: coarse)').matches;

// خانة الكتابة: نص + مرفقات + تسجيل صوتي + الرد على رسالة. النص يبقى محفوظًا لكل محادثة عند التنقل.
export default function Composer({ conversation, replyTo, onCancelReply, onSendText, onSendFile, onSendVoice, placeholder }) {
  const draftKey = `waed:chat-draft:${conversation.id}`;
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey) || '');
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const area = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => { sessionStorage.setItem(draftKey, text); }, [draftKey, text]);
  useEffect(() => { if (replyTo) area.current?.focus(); }, [replyTo]);
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  if (!conversation.canSend) {
    return (
      <div className={s.composerLocked} role="status">
        <Lock size={16} aria-hidden="true" />
        <span>{conversation.reason || 'لا يمكن الإرسال في هذه المحادثة حاليًا'}</span>
      </div>
    );
  }

  const send = () => {
    const value = text.trim();
    if (!value) return;
    onSendText(value);
    setText('');
    setError('');
    area.current?.focus();
  };

  const onKeyDown = (e) => {
    // Enter يرسل على الكمبيوتر، وعلى الهاتف سطر جديد (زر الإرسال واضح)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !coarse()) {
      e.preventDefault();
      send();
    }
  };

  const pickFiles = (e) => {
    const files = [...(e.target.files || [])].slice(0, 5);
    e.target.value = '';
    setError('');
    for (const file of files) {
      const check = precheckFile(file);
      if (check.error) { setError(`${file.name}: ${check.error}`); continue; }
      onSendFile(file, check.kind);
    }
  };

  return (
    <div className={s.composer}>
      {replyTo && (
        <div className={s.replyBar}>
          <div className={s.replyText}>
            <strong>الرد على {replyTo.sender?.name}</strong>
            <span>{replyTo.text || KIND_TEXT[replyTo.attachment?.kind] || 'مرفق'}</span>
          </div>
          <button type="button" className={s.iconBtn} onClick={onCancelReply} aria-label="إلغاء الرد"><X size={18} aria-hidden="true" /></button>
        </div>
      )}
      {error && <p className={s.composerError} role="alert">{error}</p>}
      {recording ? (
        <VoiceRecorder onSend={onSendVoice} onClose={() => setRecording(false)} onError={setError} />
      ) : (
        <div className={s.inputRow}>
          <button type="button" className={s.iconBtn} onClick={() => fileInput.current?.click()} aria-label="إرفاق ملف (صورة، فيديو، PDF، صوت، مستند)">
            <Paperclip size={20} aria-hidden="true" />
          </button>
          <input ref={fileInput} type="file" hidden multiple accept={ACCEPT} onChange={pickFiles} />
          <textarea
            ref={area}
            className={s.textarea}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-label="نص الرسالة"
            maxLength={4000}
            dir="auto"
          />
          {text.trim() ? (
            <button type="button" className={s.sendBtn} onClick={send} aria-label="إرسال"><Send size={19} aria-hidden="true" /></button>
          ) : (
            <MicButton onClick={() => { setError(''); setRecording(true); }} />
          )}
        </div>
      )}
    </div>
  );
}
