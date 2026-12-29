import { Track } from 'livekit-client';

/*
 * الغرف داخل الاجتماع: كلهم على نفس اتصال البث، فالانتقال فوري والحضور متصل.
 * العزل من الطرفين: كل متصفح يسمح لخادم البث بتوصيل صوته وصورته لأهل غرفته فقط، ولا يستقبل إلا منهم.
 * التوزيع نفسه من خادم واعد (state.breakouts)، ومن ليس في غرفة فهو في الغرفة الرئيسية.
 */
const idStr = (x) => String(x || '');

export const roomsOf = (state) => state?.breakouts || [];
export const roomIdOf = (state, identity) => roomsOf(state).find((r) => r.members.some((m) => idStr(m.user) === identity))?.id || null;

// هل يسمع ويرى listener المشاركَ speaker الآن؟
export function reaches(state, speaker, listener) {
  if (!roomsOf(state).length || idStr(state.announcer) === speaker) return true;
  return roomIdOf(state, speaker) === roomIdOf(state, listener);
}

export function syncRooms(room, state, dataSaver) {
  if (!room) return;
  const me = room.localParticipant;
  const others = [...room.remoteParticipants.values()];
  others.forEach((p) => {
    const near = reaches(state, p.identity, me.identity);
    p.trackPublications.forEach((pub) => {
      const want = near && !(dataSaver && pub.kind === Track.Kind.Video && pub.source === Track.Source.Camera);
      if (pub.isDesired !== want) pub.setSubscribed(want);
    });
  });
  const open = !roomsOf(state).length || idStr(state.announcer) === me.identity;
  // أهل الغرفة من القائمة نفسها (حتى من انقطع اتصاله وسيعود)، وأهل الرئيسية ممن في الاجتماع الآن
  const known = new Set([...others.map((p) => p.identity), ...roomsOf(state).flatMap((r) => r.members.map((m) => idStr(m.user)))]);
  const allowed = open ? [] : [...known].filter((id) => id !== me.identity && reaches(state, me.identity, id)).sort();
  const key = open ? '*' : allowed.join();
  if (room.waedAllowed === key || (open && room.waedAllowed === undefined)) return;
  room.waedAllowed = key;
  me.setTrackSubscriptionPermissions(open, allowed.map((participantIdentity) => ({ participantIdentity, allowAll: true })));
}

// توزيع متساوٍ عشوائي
export function spread(list, count) {
  const mixed = list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return Array.from({ length: count }, (_, i) => mixed.filter((_x, j) => j % count === i));
}
