import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BookOpen, Camera, CameraOff, ClipboardCheck, Hand, ListOrdered, Loader2, LogOut,
  MessageSquare, Mic, MicOff, MonitorUp, PhoneOff, Radio, Users, Volume2, WifiOff, X,
} from 'lucide-react';
import { useLoader } from '../../../hooks/useLoader.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { Btn, IconButton, Segmented, Switch } from '../../../components/ui/Controls.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { endMeeting, getMeeting, raiseHand, startMeeting } from '../../../services/liveApi.js';
import { getStoredUser } from '../../../services/api.js';
import PreJoin from './PreJoin.jsx';
import RoomStage, { RemoteAudio } from './RoomStage.jsx';
import { ChatPanel, ParticipantsPanel, QuranPanel, QueuePanel } from './RoomPanels.jsx';
import { useModerate } from './useModerate.js';
import { AttendanceSheet, RecordSheet } from './LiveAttendance.jsx';
import { participantsOf, useLiveRoom } from './useLiveRoom.js';
import { END_REASON, STATUS, TYPE, ar, when } from './liveUtils.js';
import l from './live.module.css';

function CtrlBtn({ icon: Icon, label, on, danger, disabled, onClick, badge, hint }) {
  return (
    <button type="button" className={l.ctrl} data-on={on || undefined} data-danger={danger || undefined} disabled={disabled} onClick={onClick} aria-pressed={on === undefined ? undefined : Boolean(on)} title={hint || label}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      {badge ? <i className={l.ctrlBadge}>{ar(badge)}</i> : null}
    </button>
  );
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

export default function LiveRoomPage() {
  const { meetingId } = useParams();
  const { toast, confirm } = useDialogs();
  const player = useAudioPlayer();
  const me = getStoredUser()?._id || getStoredUser()?.id || '';
  const { data: meeting, loading, error: loadError, reload } = useLoader(() => getMeeting(meetingId), [meetingId]);
  const live = useLiveRoom(meetingId, { onNotice: (t) => toast(t, 'info') });
  const { phase, state, tick, room } = live;
  const refreshState = live.refresh;
  const mod = useModerate(meetingId, refreshState);
  const [panel, setPanel] = useState(null);
  const [layoutPick, setLayout] = useState(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [starting, setStarting] = useState(false);

  // مشغل القرآن العام يتوقف عند دخول الغرفة (لا يختلط بصوت الاجتماع)
  useEffect(() => { if (['joining', 'connected'].includes(phase)) player?.stop?.(); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // تحذير قبل إغلاق الصفحة أثناء الاجتماع
  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);
  // وضع التسميع افتراضيًا عند وجود قارئ (ما لم يختر المستخدم عرضًا آخر)
  const layout = layoutPick || (state?.currentReciter && meeting?.type !== 'staff' ? 'recitation' : 'grid');

  const participants = participantsOf(room);
  void tick;
  const local = room?.localParticipant;
  const sources = state?.me?.sources || [];
  const moderator = Boolean(state?.me?.moderator);
  const micOn = local?.isMicrophoneEnabled;
  const camOn = local?.isCameraEnabled;
  const screenOn = local?.isScreenShareEnabled;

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
  const onLeave = async () => { await live.leave(); };
  const onEnd = async () => {
    if (!(await confirm({ title: 'إنهاء الاجتماع للجميع؟', description: 'سيخرج كل المشاركين وتُغلق الغرفة. يمكنك بعدها مراجعة الحضور.', confirmLabel: 'إنهاء للجميع', danger: true }))) return;
    try { await endMeeting(meetingId); live.setPhase('ended'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const onStart = async () => {
    setStarting(true);
    try { await startMeeting(meetingId); await reload(); } catch (e) { toast(e.message, 'error'); }
    setStarting(false);
  };

  if (loading && !meeting) return <Centered icon={Loader2} title="جاري التحميل…" />;
  if (loadError || !meeting) {
    return (
      <Centered icon={AlertTriangle} title="الاجتماع غير متاح" tone="bad">
        <p>{loadError || 'تحقق من الرابط أو من دعوتك.'}</p>
        <Btn as={Link} to="/dashboard/live" variant="outline">العودة إلى WAED Live</Btn>
      </Centered>
    );
  }

  const back = <Link className={l.back} to="/dashboard/live"><ArrowRight size={17} aria-hidden="true" />WAED Live</Link>;
  const [statusLabel, statusTone] = STATUS[meeting.status] || STATUS.scheduled;
  const videoAllowed = meeting.me?.moderator || !['student', 'parent'].includes(getStoredUser()?.role) || meeting.settings?.studentVideo;

  // ===== خارج الغرفة =====
  if (!['connected', 'reconnecting'].includes(phase)) {
    const header = (
      <header className={l.roomHead}>
        {back}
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
        <Centered icon={Loader2} title="في غرفة الانتظار">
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
  const hands = state?.hands?.length || 0;
  const waiting = state?.waiting?.length || 0;
  const recitation = meeting.type !== 'staff';
  const canRecord = moderator && Boolean(meeting.session);
  const panels = [
    ['people', Users, 'المشاركون', moderator ? hands + waiting : 0],
    ['chat', MessageSquare, 'الدردشة', 0],
    ...(recitation ? [['quran', BookOpen, 'المصحف', 0], ['queue', ListOrdered, 'دور التسميع', state?.queue?.length || 0]] : []),
  ];
  return (
    <div className={l.room} data-panel={panel || undefined}>
      <header className={l.roomBar}>
        <span className={l.liveDot} aria-hidden="true" />
        <strong className={l.roomTitle}>{meeting.title}</strong>
        <small className={l.muted}>{ar(participants.length)} مشارك</small>
        {state?.locked && <Badge tone="warning">مقفل</Badge>}
        {phase === 'reconnecting' && <Badge tone="warning"><WifiOff size={13} aria-hidden="true" /> إعادة الاتصال…</Badge>}
        {live.quality === 'poor' && phase === 'connected' && <Badge tone="warning">اتصالك ضعيف — جرّب توفير البيانات</Badge>}
        <span className={l.grow} />
        <Segmented label="طريقة العرض" value={layout} onChange={setLayout} options={[
          { value: 'grid', label: 'شبكة' }, { value: 'speaker', label: 'المتحدث' },
          ...(recitation ? [{ value: 'recitation', label: 'التسميع' }] : []),
        ]} />
      </header>
      {live.audioBlocked && (
        <button type="button" className={l.audioUnlock} onClick={() => room?.startAudio().then(() => live.setAudioBlocked(false))}><Volume2 size={18} aria-hidden="true" />اضغط لتشغيل صوت الاجتماع</button>
      )}
      <main className={l.stage}>
        <RoomStage participants={participants} layout={layout} speakers={live.speakers} state={state} quality={live.quality} />
      </main>
      {panel && state && (
        <aside className={l.panel} aria-label={panels.find((x) => x[0] === panel)?.[2]}>
          <header><strong>{panels.find((x) => x[0] === panel)?.[2]}</strong><IconButton icon={X} small label="إغلاق اللوحة" onClick={() => setPanel(null)} /></header>
          {panel === 'people' && <ParticipantsPanel participants={participants} state={state} moderator={moderator} isHost={state.me.host} mod={mod} />}
          {panel === 'chat' && <ChatPanel meetingId={meetingId} chat={live.chat} state={state} moderator={moderator} mod={mod} me={local?.identity || me} />}
          {panel === 'quran' && <QuranPanel state={state} moderator={moderator} mod={mod} />}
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
        <CtrlBtn icon={micOn ? Mic : MicOff} label={micOn ? 'كتم' : 'تحدث'} on={micOn} disabled={!sources.includes('microphone')} hint={sources.includes('microphone') ? undefined : 'التحدث بإذن المعلم — ارفع يدك'} onClick={() => toggle('mic')} />
        {sources.includes('camera') && <CtrlBtn icon={camOn ? Camera : CameraOff} label="الكاميرا" on={camOn} onClick={() => toggle('cam')} />}
        {sources.includes('screen_share') && typeof navigator.mediaDevices?.getDisplayMedia === 'function' && <CtrlBtn icon={MonitorUp} label="مشاركة الشاشة" on={screenOn} onClick={() => toggle('screen')} />}
        {!moderator && <CtrlBtn icon={Hand} label={state?.me?.handRaised ? 'إنزال اليد' : 'رفع اليد'} on={state?.me?.handRaised} onClick={onHand} />}
        {panels.map(([key, Icon, label, badge]) => <CtrlBtn key={key} icon={Icon} label={label} on={panel === key} badge={badge} onClick={() => setPanel(panel === key ? null : key)} />)}
        <CtrlBtn icon={WifiOff} label="توفير البيانات" on={dataSaver} onClick={() => { live.applyDataSaver(!dataSaver); setDataSaver(!dataSaver); }} />
        <span className={l.grow} />
        <CtrlBtn icon={LogOut} label="مغادرة" onClick={onLeave} />
        {moderator && <CtrlBtn icon={PhoneOff} label="إنهاء للجميع" danger onClick={onEnd} />}
      </footer>
      <RemoteAudio room={room} tick={tick} />
      {sheet === 'attendance' && <AttendanceSheet meetingId={meetingId} onClose={() => setSheet(null)} />}
      {sheet === 'record' && meeting.session && <RecordSheet sessionId={meeting.session} studentIds={state?.currentReciter?.students} onClose={() => setSheet(null)} />}
    </div>
  );
}

