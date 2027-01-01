import { Track } from 'livekit-client';
import { metaOf } from './useLiveRoom.js';

// من يعرض شاشته الآن
export function screenOf(participants) {
  return participants.map((p) => ({ p, pub: p.getTrackPublication(Track.Source.ScreenShare) })).find((x) => x.pub?.track && !x.pub.isMuted);
}

// من يظهر في النافذة العائمة: من يعرض شاشته، ثم القارئ، ثم آخر من تكلم، ثم المعلم
export function focusOf(participants, state, talked) {
  const others = participants.filter((p) => !p.isLocal);
  const reciter = state?.currentReciter && String(state.currentReciter.user);
  return screenOf(participants)?.p || others.find((p) => p.identity === reciter) || others.find((p) => p.identity === talked) || others.find((p) => metaOf(p).moderator) || others[0] || participants[0];
}
