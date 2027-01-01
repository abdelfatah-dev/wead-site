import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BookOpen, Camera, CameraOff, ChevronDown, ClipboardCheck, DoorOpen, Hand, ListOrdered, LogOut, Maximize2,
  MessageSquare, Minimize2, MoreHorizontal, Mic, MicOff, MonitorUp, PhoneOff, PictureInPicture2, Radio, SwitchCamera, Users, Volume2, WifiOff, X,
} from 'lucide-react';
import { useLoader } from '../../../hooks/useLoader.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { Btn, IconButton, Segmented, Sheet, Switch } from '../../../components/ui/Controls.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { endMeeting, getMeeting, raiseHand, startMeeting } from '../../../services/liveApi.js';
import { getStoredUser } from '../../../services/api.js';
import PreJoin from './PreJoin.jsx';
import { Track } from 'livekit-client';
import { reportLive, setLiveCommand, useLiveDock } from '../../../services/liveDock.js';
import MiniRoom from './MiniRoom.jsx';
import RoomStage, { RemoteAudio } from './RoomStage.jsx';
import { focusOf } from './stage.js';
import { useAwake, useFloatWindow } from './useFloatWindow.js';
import { ChatPanel, ParticipantsPanel, QuranPanel, QueuePanel } from './RoomPanels.jsx';
import BreakoutPanel from './BreakoutPanel.jsx';
import { reaches, roomIdOf, roomsOf } from './rooms.js';
import { useModerate } from './useModerate.js';
import { useRoomScreen } from './useRoomScreen.js';
import { loadPage } from '../../../components/quran/mushafStore.js';
import { surahName } from '../../../utils/quran.js';
import { AttendanceSheet, RecordSheet } from './LiveAttendance.jsx';
import { participantsOf, useLiveRoom } from './useLiveRoom.js';
import { END_REASON, STATUS, TYPE, ar, when } from './liveUtils.js';
import l from './live.module.css';
import Loader, { LoaderMark } from '../../../components/ui/Loader.jsx';

function CtrlBtn({ icon: Icon, label, on, danger, disabled, onClick, badge, hint }) {
  return (
    <button type="button" className={l.ctrl} data-on={on || undefined} data-danger={danger || undefined} disabled={disabled} onClick={onClick} aria-pressed={on === undefined ? undefined : Boolean(on)} title={hint || label}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      {badge ? <i className={l.ctrlBadge}>{ar(badge)}</i> : null}
    </button>
  );
}

// مدة البث منذ البدء
function Elapsed({ since }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const sec = Math.max(0, Math.floor((now - new Date(since)) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return <span className={l.elapsed} dir="ltr">{ar(`${sec >= 3600 ? `${Math.floor(sec / 3600)}:` : ''}${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`)}</span>;
}

function Centered({ icon: Icon, title, children, tone }) {
  return (
    <div className={l.centered} data-tone={tone}>
      <Icon size={34} aria-hidden="true" />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

// mini: المستخدم في صفحة أخرى والغرفة نافذة عائمة. pip: التطبيق كله مصغّر في نافذة النظام
export default function LiveRoomPage({ meetingId, mini, pip }) {
  const navigate = useNavigate();
  const { toast, confirm } = useDialogs();
  const me = getStoredUser()?._id || getStoredUser()?.id || '';
  const { data: meeting, loading, error: loadError, reload } = useLoader(() => getMeeting(meetingId), [meetingId]);
  const live = useLiveRoom(meetingId, { onNotice: (t) => toast(t, 'info') });
  const { phase, state, tick, room } = live;
  const refreshState = live.refresh;
  const mod = useModerate(meetingId, refreshState);
  const [panelPick, setPanel] = useState(null);
  const [layoutPick, setLayout] = useState(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [starting, setStarting] = useState(false);

  const [more, setMore] = useState(false);
  const [followKey, setFollowKey] = useState(0);
  const [pin, setPin] = useState('');
  const [talked, setTalked] = useState('');
  const [back, setBack] = useState(false); // الكاميرا الخلفية
  const connected = ['connected', 'reconnecting'].includes(phase);
  const screen = useRoomScreen(connected && !mini && !pip);
  const { native } = useLiveDock();
  // صفحة موضع المعلم تُجهز في الخلفية، فتفتح لوحة المصحف فورًا
  const refPage = state?.reference?.page;
  useEffect(() => { if (refPage) loadPage(refPage).catch(() => {}); }, [refPage]);

  // تحذير قبل إغلاق الصفحة أثناء الاجتماع
  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);
  // وضع التسميع افتراضيًا عند وجود قارئ (ما لم يختر المستخدم عرضًا آخر)
  const layout = layoutPick || (state?.currentReciter && meeting?.type !== 'staff' ? 'recitation' : 'grid');

  const everyone = participantsOf(room);
  void tick;
  const local = room?.localParticipant;
  const rooms = roomsOf(state);
  const panel = panelPick === 'rooms' && !state?.me?.moderator && !rooms.length ? null : panelPick; // أُغلقت الغرف ولوحتها مفتوحة عند الطالب
  // المسرح والعدد: من معي في نفس الغرفة، ومن يكلم كل الغرف
  const participants = rooms.length ? everyone.filter((p) => p.isLocal || reaches(state, p.identity, local.identity)) : everyone;
  const myRoom = rooms.find((r) => r.id === roomIdOf(state, local?.identity));
  const sources = state?.me?.sources || [];
  const moderator = Boolean(state?.me?.moderator);
  const micOn = local?.isMicrophoneEnabled;
  const camOn = local?.isCameraEnabled;
  const screenOn = local?.isScreenShareEnabled;
  const talking1 = live.speakers.find((x) => x !== local?.identity);
  if (talking1 && talking1 !== talked) setTalked(talking1); // آخر من تكلم يبقى في النافذة العائمة
  const focus = connected ? focusOf(participants, state, talked) : null;

  const toggle = useCallback(async (kind) => {
    if (!local) return;
    try {
      if (kind === 'mic') await local.setMicrophoneEnabled(!local.isMicrophoneEnabled);
      if (kind === 'cam') await local.setCameraEnabled(!local.isCameraEnabled);
      if (kind === 'screen') await local.setScreenShareEnabled(!local.isScreenShareEnabled, { audio: false });
    } catch (e) {
      toast(e?.name === 'NotAllowedError' ? 'رفض المتصفح الوصول للجهاز. اسمح به من إعدادات الموقع.' : 'تعذر تشغيل الجهاز', 'error');
    }
    live.bump();
  }, [local, toast, live]);

  const onHand = async () => {
    try { await raiseHand(meetingId, !state?.me?.handRaised); refreshState(); } catch (e) { toast(e.message, 'error'); }
  };
  const flip = async () => {
    try { await local.getTrackPublication(Track.Source.Camera).track.restartTrack({ facingMode: back ? 'user' : 'environment' }); setBack(!back); } catch { toast('تعذر تبديل الكاميرا', 'error'); }
  };
  const onLeave = async () => { await live.leave(); };
  const title = meeting?.title || '';
  const float = useFloatWindow({ active: connected && !native, focus, title, micOn, onMic: () => toggle('mic'), onLeave });
  useAwake(connected);
  const canMic = sources.includes('microphone');
  useEffect(() => { reportLive({ on: connected, mic: Boolean(micOn), canMic, title }); }, [connected, micOn, canMic, title]);
  useEffect(() => setLiveCommand((x) => (x === 'leave' ? live.leave() : toggle('mic'))));
  useEffect(() => () => { reportLive({ on: false, mic: false }); setLiveCommand(null); }, []);
  useEffect(() => { if (mini && ['ended', 'removed'].includes(phase)) toast(phase === 'ended' ? 'انتهى الاجتماع' : 'تمت إزالتك من الاجتماع', 'info'); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const openRoom = () => navigate(`/dashboard/live/${meetingId}`);
  const minimize = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/dashboard/live'));
  const onEnd = async () => {
    if (!(await confirm({ title: 'إنهاء الاجتماع للجميع؟', description: 'سيخرج كل المشاركين وتُغلق الغرفة. يمكنك بعدها مراجعة الحضور.', confirmLabel: 'إنهاء للجميع', danger: true }))) return;
    try { await endMeeting(meetingId); live.setPhase('ended'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const onStart = async () => {
    setStarting(true);
    try { await startMeeting(meetingId); await reload(); } catch (e) { toast(e.message, 'error'); }
    setStarting(false);
  };

  if (loading && !meeting) return <Loader page text="جاري فتح الغرفة" />;
  if (loadError || !meeting) {
    return (
      <Centered icon={AlertTriangle} title="الاجتماع غير متاح" tone="bad">
        <p>{loadError || 'تحقق من الرابط أو من دعوتك.'}</p>
        <Btn as={Link} to="/dashboard/live" variant="outline">العودة إلى WAED Live</Btn>
      </Centered>
    );
  }

  const backLink = <Link className={l.back} to="/dashboard/live"><ArrowRight size={17} aria-hidden="true" />WAED Live</Link>;
  const [statusLabel, statusTone] = STATUS[meeting.status] || STATUS.scheduled;
  const videoAllowed = meeting.me?.moderator || !['student', 'parent'].includes(getStoredUser()?.role) || meeting.settings?.studentVideo;

  // ===== خارج الغرفة =====
  if (!connected) {
    if (mini) return null;
    const header = (
      <header className={l.roomHead}>
        {backLink}
        <div className={l.titleLine}><h1>{meeting.title}</h1><Badge tone={statusTone}>{statusLabel}</Badge><Badge tone="neutral">{TYPE[meeting.type]}</Badge></div>
        <p className={l.muted}>{when(meeting.scheduledStart)} · {ar(meeting.durationMin)} دقيقة{meeting.halaqa?.name ? ` · ${meeting.halaqa.name}` : ''}{meeting.host?.name ? ` · المضيف: ${meeting.host.name}` : ''}</p>
      </header>
    );
    let body;
    if (phase === 'removed') body = <Centered icon={LogOut} title="تمت إزالتك من الاجتماع" tone="bad"><p>لا يمكنك الدخول مرة أخرى إلى هذا الاجتماع.</p></Centered>;
    else if (phase === 'ended' || meeting.status === 'ended') {
      body = (
        <Centered icon={PhoneOff} title="انتهى الاجتماع">
          {meeting.endReason && <p>{END_REASON[meeting.endReason]}</p>}
          {meeting.me?.moderator && <Btn icon={ClipboardCheck} onClick={() => setSheet('attendance')}>مراجعة الحضور</Btn>}
          {meeting.attendanceReviewedAt && <p className={l.muted}>رُوجع الحضور.</p>}
        </Centered>
      );
    } else if (meeting.status === 'cancelled') body = <Centered icon={AlertTriangle} title="أُلغي هذا الاجتماع" />;
    else if (phase === 'waiting') {
      body = (
        <Centered icon={LoaderMark} title="في غرفة الانتظار">
          <p>أبلغنا المعلم بوصولك. ستدخل تلقائيًا عند قبولك.</p>
          <Btn variant="outline" onClick={onLeave}>خروج</Btn>
        </Centered>
      );
    } else if (meeting.status === 'scheduled') {
      body = meeting.me?.moderator ? (
        <Centered icon={Radio} title="الاجتماع لم يبدأ بعد">
          <p>عند البدء يصل المدعوين إشعار ويمكنهم الدخول.</p>
          <Btn large icon={Radio} onClick={onStart} disabled={starting}>{starting ? 'جاري البدء…' : 'ابدأ الاجتماع الآن'}</Btn>
        </Centered>
      ) : (
        <Centered icon={Radio} title="لم يبدأ الاجتماع بعد">
          <p>موعده {when(meeting.scheduledStart)}. ستصلك رسالة عند بدئه.</p>
          <Btn variant="outline" onClick={reload}>تحديث</Btn>
        </Centered>
      );
    } else if (!meeting.me?.canJoin) body = <Centered icon={AlertTriangle} title="لا يمكنك دخول هذا الاجتماع" tone="bad" />;
    else {
      body = (
        <>
          {phase === 'error' && <p className={l.warn} role="alert"><AlertTriangle size={16} aria-hidden="true" />{live.error || 'تعذر الدخول'}</p>}
          {phase === 'left' && <p className={l.muted}>غادرت الاجتماع. يمكنك العودة في أي وقت ما دام جاريًا.</p>}
          <PreJoin meeting={meeting} videoAllowed={videoAllowed} busy={phase === 'joining'} onJoin={(opts) => { setDataSaver(Boolean(opts.dataSaver)); live.connect(opts); }} />
        </>
      );
    }
    return (
      <div className={l.page}>
        {header}
        {body}
        {sheet === 'attendance' && <AttendanceSheet meetingId={meetingId} onClose={() => setSheet(null)} />}
      </div>
    );
  }

  // ===== داخل الغرفة =====
  const audio = createPortal(<RemoteAudio room={room} tick={tick} />, document.body); // خارج الصندوق المتنقل: الصوت لا ينقطع
  if (mini || pip) return <>{audio}<MiniRoom participants={participants} focus={focus} speakers={live.speakers} title={meeting.title} micOn={micOn} canMic={canMic} onMic={() => toggle('mic')} onLeave={onLeave} onOpen={openRoom} fill={pip} /></>;
  const hands = state?.hands?.length || 0;
  const waiting = state?.waiting?.length || 0;
  const recitation = meeting.type !== 'staff';
  const canRecord = moderator && Boolean(meeting.session);
  const panels = [
    ['people', Users, 'المشاركون', moderator ? hands + waiting : 0],
    ['chat', MessageSquare, 'الدردشة', 0],
    ...(moderator || rooms.length ? [['rooms', DoorOpen, 'الغرف', 0]] : []),
    ...(recitation ? [['quran', BookOpen, 'المصحف', 0], ['queue', ListOrdered, 'دور التسميع', state?.queue?.length || 0]] : []),
  ];
  const ref = state?.reference;
  const panelInfo = panels.find((x) => x[0] === panel);
  const talking = participants.filter((p) => live.speakers.includes(p.identity) && !p.isLocal).map((p) => p.name).slice(0, 2).join('، ');
  const toggleLabel = screen.full ? 'تصغير الشاشة' : 'ملء الشاشة';
  const open = (key) => { setMore(false); setPanel(panel === key ? null : key); };
  const act = (fn) => () => { setMore(false); fn(); };
  // كل الأزرار بترتيبها على الكمبيوتر؛ على الموبايل أهم أربعة والباقي في «المزيد»
  const actions = [
    { key: 'mic', icon: micOn ? Mic : MicOff, label: micOn ? 'كتم' : 'تحدث', on: micOn, disabled: !sources.includes('microphone'), hint: sources.includes('microphone') ? undefined : 'التحدث بإذن المعلم — ارفع يدك', onClick: () => toggle('mic') },
    sources.includes('camera') && { key: 'cam', icon: camOn ? Camera : CameraOff, label: 'الكاميرا', on: camOn, onClick: () => toggle('cam') },
    camOn && screen.mobile && { key: 'flip', icon: SwitchCamera, label: 'تبديل الكاميرا', onClick: act(flip) },
    sources.includes('screen_share') && typeof navigator.mediaDevices?.getDisplayMedia === 'function' && { key: 'screen', icon: MonitorUp, label: 'مشاركة الشاشة', on: screenOn, onClick: act(() => toggle('screen')) },
    !moderator && { key: 'hand', icon: Hand, label: state?.me?.handRaised ? 'إنزال اليد' : 'رفع اليد', on: state?.me?.handRaised, onClick: onHand },
    ...panels.map(([key, icon, label, badge]) => ({ key, icon, label, badge, on: panel === key, onClick: () => open(key) })),
    { key: 'saver', icon: WifiOff, label: 'توفير البيانات', on: dataSaver, onClick: act(() => { live.applyDataSaver(!dataSaver); setDataSaver(!dataSaver); }) },
    (native || float.supported) && { key: 'float', icon: PictureInPicture2, label: 'نافذة عائمة', on: native ? undefined : float.open, onClick: act(() => (native ? native() : float.toggle()?.catch(() => toast('تعذر فتح النافذة العائمة', 'error')))) },
    screen.canToggle && { key: 'full', icon: screen.full ? Minimize2 : Maximize2, label: toggleLabel, on: screen.full, onClick: act(screen.toggle) },
  ].filter(Boolean);
  const primary = ['mic', 'hand', 'quran', 'people', 'cam', 'chat'].filter((k) => actions.some((x) => x.key === k)).slice(0, 4);
  const shown = screen.mobile ? primary.map((k) => actions.find((x) => x.key === k)) : actions;
  const hidden = screen.mobile ? actions.filter((x) => !primary.includes(x.key)) : [];
  const button = ({ key, ...props }) => <CtrlBtn key={key} {...props} />;
  const layouts = (
    <Segmented full={screen.mobile} label="طريقة العرض" value={layout} onChange={(v) => { setLayout(v); setMore(false); }} options={[
      { value: 'grid', label: 'شبكة' }, { value: 'speaker', label: 'المتحدث' },
      ...(recitation ? [{ value: 'recitation', label: 'التسميع' }] : []),
    ]} />
  );
  return (
    <div className={l.room} data-panel={panel || undefined} data-cover={screen.cover || undefined}>
      <header className={l.roomBar}>
        <button type="button" className={l.minimize} onClick={minimize} aria-label="تصغير الاجتماع"><ChevronDown size={22} aria-hidden="true" /></button>
        <span className={l.liveDot} aria-hidden="true" />
        <strong className={l.roomTitle}>{meeting.title}</strong>
        {meeting.startedAt && <Elapsed since={meeting.startedAt} />}
        <span className={l.count}><Users size={14} aria-hidden="true" />{ar(participants.length)}<span className={l.srOnly}> مشارك</span></span>
        {rooms.length > 0 && <span className={l.roomPill}><DoorOpen size={14} aria-hidden="true" />{myRoom?.name || 'الرئيسية'}</span>}
        {state?.locked && <Badge tone="warning">مقفل</Badge>}
        {phase === 'reconnecting' && <Badge tone="warning"><WifiOff size={13} aria-hidden="true" /> إعادة الاتصال…</Badge>}
        {live.quality === 'poor' && phase === 'connected' && <Badge tone="warning">{screen.mobile ? 'اتصال ضعيف' : 'اتصالك ضعيف — جرّب توفير البيانات'}</Badge>}
        <span className={l.grow} />
        {screen.mobile ? panel && talking && <span className={l.talking}><Volume2 size={14} aria-hidden="true" />{talking}</span> : layouts}
      </header>
      {live.audioBlocked && (
        <button type="button" className={l.audioUnlock} onClick={() => room?.startAudio().then(() => live.setAudioBlocked(false))}><Volume2 size={18} aria-hidden="true" />اضغط لتشغيل صوت الاجتماع</button>
      )}
      <main className={l.stage}>
        <RoomStage participants={participants} layout={layout} speakers={live.speakers} state={state} quality={live.quality} mobile={screen.mobile} compact={screen.mobile && Boolean(panel)} pin={pin} onPin={setPin} />
      </main>
      {panel && state && (
        <aside className={l.panel} aria-label={panelInfo?.[2]}>
          <header>
            <span className={l.panelTitle}>
              <strong>{panelInfo?.[2]}</strong>
              {panel === 'quran' && <small>{ref?.surah ? `المعلم عند: ${surahName(ref.surah)} — آية ${ar(ref.ayah || 1)}` : moderator ? 'اضغط على آية لتظهر للجميع' : 'سيظهر موضع المعلم هنا'}</small>}
            </span>
            {panel === 'quran' && ref?.surah && !moderator && <button type="button" className={l.follow} onClick={() => setFollowKey((n) => n + 1)}>موضع المعلم</button>}
            <IconButton icon={X} label="إغلاق اللوحة" onClick={() => setPanel(null)} />
          </header>
          {panel === 'people' && <ParticipantsPanel participants={everyone} state={state} moderator={moderator} isHost={state.me.host} mod={mod} />}
          {panel === 'rooms' && <BreakoutPanel participants={everyone} state={state} moderator={moderator} mod={mod} me={local?.identity || me} />}
          {panel === 'chat' && <ChatPanel meetingId={meetingId} chat={live.chat} state={state} moderator={moderator} mod={mod} me={local?.identity || me} />}
          {panel === 'quran' && <QuranPanel key={followKey} state={state} moderator={moderator} mod={mod} />}
          {panel === 'queue' && <QueuePanel state={state} moderator={moderator} mod={mod} canRecord={canRecord} onRecord={() => setSheet('record')} />}
          {moderator && panel === 'people' && (
            <div className={l.panelFoot}>
              <Switch checked={Boolean(state.settings?.studentVideo)} onChange={(v) => mod({ action: 'student_video', enabled: v })}>السماح بكاميرا الطلاب</Switch>
              <Btn variant="outline" icon={ClipboardCheck} onClick={() => setSheet('attendance')}>الحضور</Btn>
            </div>
          )}
        </aside>
      )}
      <footer className={l.controls}>
        <div className={l.dock}>
          {shown.map(button)}
          {hidden.length > 0 && <CtrlBtn icon={MoreHorizontal} label="المزيد" badge={hidden.reduce((n, x) => n + (x.badge || 0), 0)} onClick={() => setMore(true)} />}
          <CtrlBtn icon={moderator && !screen.mobile ? LogOut : PhoneOff} label="مغادرة" danger={!moderator || screen.mobile} onClick={onLeave} />
          {moderator && !screen.mobile && <CtrlBtn icon={PhoneOff} label="إنهاء للجميع" danger onClick={onEnd} />}
        </div>
      </footer>
      {more && (
        <Sheet title="المزيد" onClose={() => setMore(false)}>
          <div className={l.moreGrid}>{hidden.map(button)}</div>
          <div className={l.moreLayout}><strong>طريقة العرض</strong>{layouts}</div>
          {moderator && <Btn block variant="danger" icon={PhoneOff} onClick={act(onEnd)}>إنهاء البث للجميع</Btn>}
        </Sheet>
      )}
      {audio}
      {sheet === 'attendance' && <AttendanceSheet meetingId={meetingId} onClose={() => setSheet(null)} />}
      {sheet === 'record' && meeting.session && <RecordSheet sessionId={meeting.session} studentIds={state?.currentReciter?.students} onClose={() => setSheet(null)} />}
    </div>
  );
}
