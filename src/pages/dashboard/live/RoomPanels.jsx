import { useEffect, useRef, useState } from 'react';
import { Check, Hand, ListOrdered, Lock, MessageSquareOff, Mic, MicOff, MoreVertical, Send, SkipForward, Star, Trash2, Unlock, UserMinus, UserPlus, VideoOff, Video, X } from 'lucide-react';
import { Btn, IconButton, Input } from '../../../components/ui/Controls.jsx';
import MushafViewer from '../../../components/quran/MushafViewer.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { sendChat } from '../../../services/liveApi.js';
import { metaOf } from './useLiveRoom.js';
import { roomIdOf, roomsOf } from './rooms.js';
import { ar, timeOnly } from './liveUtils.js';
import l from './live.module.css';

const idStr = (x) => String(x?._id || x || '');

function PersonMenu({ p, state, mod, isHost }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const id = p.identity;
  const speaker = (state.speakers || []).map(idStr).includes(id);
  const blocked = (state.videoBlocked || []).map(idStr).includes(id);
  const queued = (state.queue || []).some((q) => idStr(q.user) === id);
  const restricted = state.settings?.speakingMode === 'restricted';
  const act = (body, opts) => { setOpen(false); mod({ ...body, target: id }, opts); };
  return (
    <div className={l.menuWrap} ref={ref}>
      <IconButton icon={MoreVertical} label={`إجراءات ${p.name}`} small onClick={() => setOpen(!open)} aria-expanded={open} />
      {open && (
        <ul className={l.menu} role="menu">
          <li><button type="button" role="menuitem" onClick={() => act({ action: 'mute', source: 'microphone' }, { done: `كُتم ${p.name}` })}><MicOff size={15} />كتم الميكروفون</button></li>
          {restricted && !speaker && <li><button type="button" role="menuitem" onClick={() => act({ action: 'speak_grant' }, { done: `مُنح ${p.name} إذن التحدث` })}><Mic size={15} />السماح بالتحدث</button></li>}
          {restricted && speaker && <li><button type="button" role="menuitem" onClick={() => act({ action: 'speak_revoke' })}><MicOff size={15} />سحب إذن التحدث</button></li>}
          {!blocked ? <li><button type="button" role="menuitem" onClick={() => act({ action: 'video_block' })}><VideoOff size={15} />إيقاف الكاميرا والمشاركة</button></li>
            : <li><button type="button" role="menuitem" onClick={() => act({ action: 'video_allow' })}><Video size={15} />السماح بالكاميرا</button></li>}
          {!queued && <li><button type="button" role="menuitem" onClick={() => act({ action: 'queue_add' })}><ListOrdered size={15} />إضافة لدور التسميع</button></li>}
          <li><button type="button" role="menuitem" onClick={() => act({ action: 'set_reciter' })}><Star size={15} />يقرأ الآن</button></li>
          {isHost && metaOf(p).role !== 'student' && metaOf(p).role !== 'parent' && <li><button type="button" role="menuitem" onClick={() => act({ action: 'cohost_add' }, { done: 'أصبح مساعدًا في الإدارة' })}><UserPlus size={15} />تعيين مساعدًا</button></li>}
          <li><button type="button" role="menuitem" className={l.danger} onClick={() => act({ action: 'remove' }, { ask: { title: `إزالة ${p.name}؟`, description: 'لن يتمكن من الدخول مرة أخرى إلى هذا الاجتماع.', confirmLabel: 'إزالة', danger: true }, done: 'تمت الإزالة' })}><UserMinus size={15} />إزالة من الاجتماع</button></li>
        </ul>
      )}
    </div>
  );
}

export function ParticipantsPanel({ participants, state, moderator, isHost, mod }) {
  const hands = new Set((state.hands || []).map((h) => idStr(h.user)));
  const roomName = (id) => roomsOf(state).find((r) => r.id === roomIdOf(state, id))?.name;
  const sorted = [...participants].sort((a, b) => (hands.has(b.identity) - hands.has(a.identity)) || (metaOf(b).moderator - metaOf(a).moderator));
  return (
    <div className={l.panelBody}>
      {moderator && state.waiting?.length > 0 && (
        <section className={l.waiting}>
          <header><strong>في الانتظار ({ar(state.waiting.length)})</strong><Btn variant="soft" onClick={() => mod({ action: 'admit_all' })}>قبول الجميع</Btn></header>
          <ul>
            {state.waiting.map((w) => (
              <li key={idStr(w.user)}>
                <span>{w.name}</span>
                <IconButton icon={Check} label={`قبول ${w.name}`} small onClick={() => mod({ action: 'admit', target: idStr(w.user) })} />
                <IconButton icon={X} label={`رفض ${w.name}`} small onClick={() => mod({ action: 'reject', target: idStr(w.user) })} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {moderator && (
        <div className={l.modBar}>
          <Btn variant="outline" icon={state.locked ? Unlock : Lock} onClick={() => mod({ action: state.locked ? 'unlock' : 'lock' }, { done: state.locked ? 'فُتح الاجتماع' : 'قُفل الاجتماع: لا دخول جديد' })}>{state.locked ? 'فتح' : 'قفل'}</Btn>
          <Btn variant="outline" icon={Mic} onClick={() => mod({ action: 'speaking_mode', mode: state.settings?.speakingMode === 'restricted' ? 'open' : 'restricted' })}>{state.settings?.speakingMode === 'restricted' ? 'التحدث للجميع' : 'التحدث بإذن'}</Btn>
          {hands.size > 0 && <Btn variant="outline" icon={Hand} onClick={() => mod({ action: 'lower_all' })}>إنزال الأيدي</Btn>}
        </div>
      )}
      <ul className={l.people}>
        {sorted.map((p) => {
          const meta = metaOf(p);
          const mic = p.getTrackPublication?.('microphone');
          return (
            <li key={p.identity}>
              <span className={l.personName}>
                <strong>{p.name}{p.isLocal ? ' (أنت)' : ''}</strong>
                <small>{meta.label || ''}{meta.moderator ? ' · مدير' : ''}{roomName(p.identity) ? ` · ${roomName(p.identity)}` : ''}</small>
              </span>
              {hands.has(p.identity) && <Hand size={16} className={l.handIcon} aria-label="رفع يده" />}
              {(!mic || mic.isMuted) ? <MicOff size={15} aria-label="الميكروفون مغلق" className={l.faint} /> : <Mic size={15} aria-label="الميكروفون يعمل" />}
              {moderator && !p.isLocal && hands.has(p.identity) && <IconButton icon={Mic} label={`السماح لـ ${p.name} بالتحدث`} small onClick={() => mod({ action: 'speak_grant', target: p.identity })} />}
              {moderator && !p.isLocal && <PersonMenu p={p} state={state} mod={mod} isHost={isHost} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ChatPanel({ meetingId, chat, state, moderator, mod, me }) {
  const { toast } = useDialogs();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat.length]);
  const off = state.settings?.chat === false;
  const inRooms = roomsOf(state).length > 0;
  const mine = roomsOf(state).find((r) => r.id === roomIdOf(state, me));
  const toAll = !inRooms || (moderator && !mine);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try { await sendChat(meetingId, text.trim()); setText(''); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };
  return (
    <div className={`${l.panelBody} ${l.chatBody}`}>
      <p className={l.muted}>{toAll ? 'رسائل عامة لكل المشاركين' : `رسائلك هنا لمن في ${mine?.name || 'الغرفة الرئيسية'} والمديرين`}، لا تُحفظ بعد انتهاء الاجتماع. لا توجد رسائل خاصة.</p>
      {moderator && <Btn variant="outline" icon={MessageSquareOff} onClick={() => mod({ action: off ? 'chat_on' : 'chat_off' })}>{off ? 'تشغيل الدردشة' : 'إيقاف الدردشة للطلاب'}</Btn>}
      <ul className={l.chat} aria-live="polite">
        {chat.map((m) => (
          <li key={m.id} data-mine={m.from === me || undefined}>
            <span className={l.chatHead}><strong>{m.name}</strong>{m.moderator && <small>مدير</small>}{m.room && <small>{m.room}</small>}<time>{timeOnly(m.at)}</time>
              {moderator && <IconButton icon={Trash2} small label="حذف الرسالة" onClick={() => mod({ action: 'chat_delete', messageId: m.id })} />}
            </span>
            <p>{m.text}</p>
          </li>
        ))}
        <li ref={end} aria-hidden="true" />
      </ul>
      {off && !moderator ? <p className={l.muted}>أوقف المعلم الدردشة حاليًا.</p> : (
        <form className={l.chatForm} onSubmit={send}>
          <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={toAll ? 'اكتب رسالة للجميع' : 'اكتب رسالة للغرفة'} aria-label="رسالة" />
          <IconButton icon={Send} label="إرسال" type="submit" disabled={busy || !text.trim()} />
        </form>
      )}
    </div>
  );
}

// المصحف: يتبع موضع المعلم؛ المدير يحدد الموضع بالضغط على آية
export function QuranPanel({ state, moderator, mod }) {
  const ref = state.reference;
  const focus = ref?.surah ? { surah: ref.surah, fromAyah: ref.ayah || 1, toAyah: ref.ayah || 1 } : null;
  return (
    <div className={l.quranBody}>
      <MushafViewer compact fill page={ref?.page || 1} focus={focus} selectedAyah={ref?.surah ? { surah: ref.surah, ayah: ref.ayah || 1 } : null}
        onAyahSelect={moderator ? ({ surah, ayah, page }) => mod({ action: 'reference', reference: { surah, ayah, page } }) : undefined} />
    </div>
  );
}

export function QueuePanel({ state, moderator, mod, onRecord, canRecord }) {
  const q = state.queue || [];
  const cur = state.currentReciter;
  return (
    <div className={l.panelBody}>
      <section className={l.current}>
        <span>القارئ الآن</span>
        <strong>{cur?.name || '—'}</strong>
        {moderator && cur && <div className={l.modBar}>
          {canRecord && <Btn icon={Star} onClick={onRecord}>تسجيل التسميع</Btn>}
          <Btn variant="outline" onClick={() => mod({ action: 'clear_reciter' })}>إنهاء دوره</Btn>
        </div>}
      </section>
      {moderator && <Btn icon={SkipForward} onClick={() => mod({ action: 'queue_next' })} disabled={!q.length}>الطالب التالي</Btn>}
      <ol className={l.queue}>
        {q.map((x, i) => (
          <li key={idStr(x.user)}>
            <span>{ar(i + 1)}. {x.name}</span>
            {moderator && <IconButton icon={X} small label={`حذف ${x.name} من الدور`} onClick={() => mod({ action: 'queue_remove', target: idStr(x.user) })} />}
          </li>
        ))}
      </ol>
      {!q.length && <p className={l.muted}>{moderator ? 'أضف الطلاب للدور من قائمة المشاركين (⋮) أو من الأيدي المرفوعة.' : 'لا يوجد دور تسميع الآن.'}</p>}
    </div>
  );
}
