import { useEffect, useRef } from 'react';
import { Hand, MicOff, MonitorUp, Pin, PinOff, Star } from 'lucide-react';
import { Track } from 'livekit-client';
import { screenOf } from './stage.js';
import { metaOf } from './useLiveRoom.js';
import l from './live.module.css';

const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || '؟';

function TrackView({ track, mirror, fit = 'cover' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!track || !el) return undefined;
    track.attach(el);
    return () => { track.detach(el); };
  }, [track]);
  return <video ref={ref} className={l.video} data-mirror={mirror || undefined} style={{ objectFit: fit }} autoPlay playsInline muted />;
}

// أصوات المشاركين البعيدين (عناصر صوت مخفية)
export function RemoteAudio({ room, tick }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (!room || !box) return undefined;
    const attached = [];
    room.remoteParticipants.forEach((p) => p.audioTrackPublications.forEach((pub) => {
      if (pub.track) { const el = pub.track.attach(); box.appendChild(el); attached.push([pub.track, el]); }
    }));
    return () => attached.forEach(([t, el]) => { t.detach(el); el.remove(); });
  }, [room, tick]);
  return <div ref={ref} hidden />;
}

export function Tile({ p, speaking, hand, reciter, big, quality, pinned, onPin }) {
  const cam = p.getTrackPublication(Track.Source.Camera);
  const mic = p.getTrackPublication(Track.Source.Microphone);
  const meta = metaOf(p);
  const video = cam?.track && !cam.isMuted ? cam.track : null;
  const name = p.name || p.identity;
  return (
    <figure className={l.tile} data-speaking={speaking || undefined} data-big={big || undefined} data-reciter={reciter || undefined}>
      {video ? <TrackView track={video} mirror={p.isLocal} /> : <span className={l.avatar} aria-hidden="true">{initials(name)}</span>}
      <figcaption className={l.caption}>
        {(!mic || mic.isMuted) && <MicOff size={14} aria-label="الميكروفون مغلق" />}
        <span>{name}{p.isLocal ? ' (أنت)' : ''}</span>
        {meta.moderator && <span className={l.roleTag}>مدير</span>}
        {meta.companion && <span className={l.roleTag}>مرافق</span>}
        {reciter && <span className={l.roleTag} data-tone="reciter"><Star size={12} aria-hidden="true" /> يقرأ الآن</span>}
      </figcaption>
      {onPin && <button type="button" className={l.pin} onClick={() => onPin(pinned ? '' : p.identity)} aria-pressed={pinned} aria-label={`${pinned ? 'إلغاء تكبير' : 'تكبير'} ${name}`}>{pinned ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}</button>}
      {hand && <span className={l.handBadge} aria-label="رفع يده"><Hand size={16} /></span>}
      {quality === 'poor' && p.isLocal && <span className={l.qualityBadge}>اتصال ضعيف</span>}
    </figure>
  );
}

export function ScreenView({ screen, small }) {
  return (
    <div className={l.screen}>
      <TrackView track={screen.pub.track} fit="contain" />
      {!small && <span className={l.screenLabel}><MonitorUp size={14} aria-hidden="true" /> {screen.p.name} يعرض شاشته</span>}
    </div>
  );
}

/*
 * المسرح: شبكة، متحدث نشط، مشاركة شاشة، أو وضع التسميع (القارئ + المعلم).
 * mobile: اثنان فقط ← الآخر بملء الشاشة وأنت في ركن. compact: شريط صغير فوق لوحة مفتوحة.
 */
export default function RoomStage({ participants, layout, speakers, state, quality, mobile, compact, pin, onPin }) {
  const hands = new Set((state?.hands || []).map((h) => String(h.user)));
  const reciterId = state?.currentReciter ? String(state.currentReciter.user) : '';
  const screen = screenOf(participants);
  const pinned = participants.find((p) => p.identity === pin);
  const tile = (p, big) => <Tile key={p.identity} p={p} big={big} speaking={speakers.includes(p.identity)} hand={hands.has(p.identity)} reciter={reciterId === p.identity} quality={quality} pinned={pin === p.identity} onPin={compact || participants.length < 3 ? undefined : onPin} />;

  if (compact) return <div className={l.strip}>{[...participants].sort((a, b) => speakers.includes(b.identity) - speakers.includes(a.identity) || a.isLocal - b.isLocal).slice(0, 12).map((p) => tile(p))}</div>;
  if (screen) {
    return (
      <div className={l.stageScreen}>
        <ScreenView screen={screen} />
        <div className={l.strip}>{participants.slice(0, 8).map((p) => tile(p))}</div>
      </div>
    );
  }
  if (mobile && participants.length === 2 && layout === 'grid') {
    const [me, other] = participants[0].isLocal ? participants : [participants[1], participants[0]];
    return <div className={l.duo}>{tile(other, true)}<div>{tile(me)}</div></div>;
  }
  let focus = pinned || null;
  if (!focus && layout === 'recitation' && reciterId) focus = participants.find((p) => p.identity === reciterId);
  if (!focus && layout === 'speaker') focus = participants.find((p) => speakers.includes(p.identity) && !p.isLocal) || participants.find((p) => metaOf(p).moderator && !p.isLocal) || null;
  if (focus) {
    const rest = participants.filter((p) => p !== focus);
    return (
      <div className={l.stageFocus}>
        <div className={l.focusMain}>{tile(focus, true)}</div>
        <div className={l.strip}>{rest.slice(0, 12).map((p) => tile(p))}{rest.length > 12 && <span className={l.more}>+{rest.length - 12}</span>}</div>
      </div>
    );
  }
  const shown = participants.slice(0, 25);
  return (
    <div className={l.grid} data-count={Math.min(shown.length, 9)}>
      {shown.map((p) => tile(p))}
      {participants.length > 25 && <span className={l.more}>+{participants.length - 25} مشارك</span>}
    </div>
  );
}
