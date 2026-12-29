import { useCallback, useEffect, useRef, useState } from 'react';
import { ConnectionQuality, DisconnectReason, Room, RoomEvent } from 'livekit-client';
import { admission, getLiveState, joinMeeting } from '../../../services/liveApi.js';
import { roomIdOf, roomsOf, syncRooms } from './rooms.js';

/*
 * اتصال غرفة WAED Live (livekit-client مباشرة، بلا مكونات جاهزة):
 * - التوكن من خادم واعد فقط، والصلاحيات (ميكروفون/كاميرا/مشاركة) يحددها الخادم.
 * - لا تشغيل للميكروفون أو الكاميرا إلا بفعل صريح من المستخدم (زر).
 * - إشارات الحالة تصل على موضوع waed-state ← إعادة جلب الحالة من الخادم (مصدر الحقيقة).
 * - الدردشة على موضوع chat (يبثها الخادم فقط).
 */
const decoder = new TextDecoder();

export function useLiveRoom(meetingId, { onRemoved, onEnded, onNotice } = {}) {
  const roomRef = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | joining | waiting | connected | reconnecting | left | removed | ended | error
  const [error, setError] = useState('');
  const [state, setState] = useState(null);
  const [chat, setChat] = useState([]);
  const [tick, setTick] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [quality, setQuality] = useState('good');
  const [speakers, setSpeakers] = useState([]);
  const [room, setRoom] = useState(null);
  const cbs = useRef({ onRemoved, onEnded, onNotice });
  useEffect(() => { cbs.current = { onRemoved, onEnded, onNotice }; });
  const versionRef = useRef(-1);
  const stopWait = useRef(false);
  const dataSaverRef = useRef(false);
  const stateRef = useRef(null);

  // كل تغيير في الغرفة: من يصلني صوته وصورته، ومن يصله صوتي (الغرف وتوفير البيانات)
  const bump = useCallback(() => { syncRooms(roomRef.current, stateRef.current, dataSaverRef.current); setTick((x) => x + 1); }, []);

  const refresh = useCallback(async () => {
    try {
      const s = await getLiveState(meetingId);
      if (s.version < versionRef.current) return s; // رد أقدم وصل متأخرًا
      versionRef.current = s.version;
      const prev = stateRef.current;
      const me = roomRef.current?.localParticipant.identity;
      const [was, now] = me ? [roomIdOf(prev, me), roomIdOf(s, me)] : [null, null];
      stateRef.current = s;
      bump();
      if (prev && was !== now) cbs.current.onNotice?.(now ? `أنت الآن في ${roomsOf(s).find((r) => r.id === now).name}` : 'رجعت إلى الغرفة الرئيسية');
      // تنبيه لطيف عند منح إذن التحدث (لا نفتح الميكروفون تلقائيًا)
      else if (prev && !prev.me.sources.includes('microphone') && s.me.sources.includes('microphone')) cbs.current.onNotice?.('يمكنك التحدث الآن — اضغط زر الميكروفون عندما تكون مستعدًا');
      setState(s);
      if (Array.isArray(s.chat)) setChat(s.chat);
      if (s.status === 'ended') cbs.current.onEnded?.();
      return s;
    } catch (e) { if (e.status === 404 || e.status === 403) setPhase('error'); return null; }
  }, [meetingId, bump]);

  const applyDataSaver = useCallback((on) => {
    dataSaverRef.current = on;
    bump();
  }, [bump]);

  const connect = useCallback(async ({ mic, camera, micId, camId, dataSaver }) => {
    setError('');
    setPhase('joining');
    stopWait.current = false;
    stateRef.current = null;
    versionRef.current = -1;
    let res;
    try {
      res = await joinMeeting(meetingId);
      while (res.data?.waiting) {
        setPhase('waiting');
        const a = await admission(meetingId, 25);
        if (stopWait.current) return;
        if (a.status === 'admitted') { res = await joinMeeting(meetingId); break; }
        if (a.status === 'rejected') { setPhase('error'); setError('لم يقبل المعلم دخولك هذه المرة. يمكنك المحاولة لاحقًا.'); return; }
        if (a.status === 'removed') { setPhase('removed'); return; }
        if (a.status === 'closed') { setPhase('ended'); return; }
      }
    } catch (e) { setPhase('error'); setError(e.message); return; }
    const { token, url, sources } = res.data;
    const room = new Room({
      adaptiveStream: true, dynacast: true,
      audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, deviceId: micId || undefined },
      videoCaptureDefaults: { deviceId: camId || undefined, resolution: { width: 640, height: 360, frameRate: 20 } },
      publishDefaults: { simulcast: true, videoCodec: 'vp8', dtx: true, red: true },
    });
    roomRef.current = room;
    dataSaverRef.current = Boolean(dataSaver);
    room
      .on(RoomEvent.ParticipantConnected, bump)
      .on(RoomEvent.ParticipantDisconnected, bump)
      .on(RoomEvent.TrackSubscribed, bump)
      .on(RoomEvent.TrackUnsubscribed, bump)
      .on(RoomEvent.TrackMuted, bump)
      .on(RoomEvent.TrackUnmuted, bump)
      .on(RoomEvent.LocalTrackPublished, bump)
      .on(RoomEvent.LocalTrackUnpublished, bump)
      .on(RoomEvent.TrackPublished, bump)
      .on(RoomEvent.ActiveSpeakersChanged, (list) => setSpeakers(list.map((p) => p.identity)))
      .on(RoomEvent.ParticipantPermissionsChanged, () => { refresh(); bump(); })
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio))
      .on(RoomEvent.ConnectionQualityChanged, (q, p) => {
        if (p?.isLocal) setQuality(q === ConnectionQuality.Poor || q === ConnectionQuality.Lost ? 'poor' : 'good');
      })
      .on(RoomEvent.Reconnecting, () => setPhase('reconnecting'))
      .on(RoomEvent.Reconnected, () => { room.waedAllowed = undefined; setPhase('connected'); refresh(); })
      .on(RoomEvent.Disconnected, (reason) => {
        roomRef.current = null;
        setRoom(null);
        if (reason === DisconnectReason.PARTICIPANT_REMOVED) { setPhase('removed'); cbs.current.onRemoved?.(); return; }
        if (reason === DisconnectReason.ROOM_DELETED) { setPhase('ended'); cbs.current.onEnded?.(); return; }
        setPhase((p) => (p === 'left' || p === 'ended' || p === 'removed' ? p : 'left'));
      })
      .on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
        if (participant) return; // نقبل فقط ما يبثه الخادم
        let msg;
        try { msg = JSON.parse(decoder.decode(payload)); } catch { return; }
        if (topic === 'waed-state') {
          if (msg.t === 'ended') { setPhase('ended'); cbs.current.onEnded?.(); room.disconnect(); return; }
          if (msg.v !== versionRef.current) refresh();
        } else if (topic === 'chat') {
          if (msg.t === 'chat' && msg.msg) setChat((c) => (c.some((x) => x.id === msg.msg.id) ? c : [...c.slice(-99), msg.msg]));
          if (msg.t === 'chat_delete') setChat((c) => c.filter((x) => x.id !== msg.id));
        }
      });
    try {
      await room.connect(url, token, { autoSubscribe: true });
    } catch {
      roomRef.current = null;
      setPhase('error');
      setError('تعذر الاتصال بخادم البث. تحقق من الإنترنت ثم حاول مرة أخرى.');
      return;
    }
    setRoom(room);
    setPhase('connected');
    setAudioBlocked(!room.canPlaybackAudio);
    await refresh();
    // تفعيل الأجهزة بقرار المستخدم في شاشة ما قبل الدخول فقط، وبما يسمح به الخادم
    if (mic && sources.includes('microphone')) await room.localParticipant.setMicrophoneEnabled(true).catch(() => cbs.current.onNotice?.('تعذر تشغيل الميكروفون'));
    if (camera && sources.includes('camera')) await room.localParticipant.setCameraEnabled(true).catch(() => cbs.current.onNotice?.('تعذر تشغيل الكاميرا'));
    bump();
  }, [meetingId, bump, refresh]);

  const leave = useCallback(async () => {
    stopWait.current = true;
    setPhase('left');
    const current = roomRef.current;
    roomRef.current = null;
    setRoom(null);
    if (current) await current.disconnect();
  }, []);

  useEffect(() => () => { stopWait.current = true; roomRef.current?.disconnect(); }, []);

  // قبل إغلاق التبويب: مغادرة نظيفة (تسجيل المغادرة يصل أسرع)
  useEffect(() => {
    const onUnload = () => roomRef.current?.disconnect();
    window.addEventListener('pagehide', onUnload);
    return () => window.removeEventListener('pagehide', onUnload);
  }, []);

  return { room, phase, setPhase, error, state, refresh, chat, tick, bump, audioBlocked, setAudioBlocked, quality, speakers, connect, leave, applyDataSaver };
}

// قائمة المشاركين المعروضة (المحلي أولًا)
export function participantsOf(room) {
  if (!room) return [];
  return [room.localParticipant, ...room.remoteParticipants.values()];
}

export function metaOf(p) {
  try { return JSON.parse(p?.metadata || '{}'); } catch { return {}; }
}
