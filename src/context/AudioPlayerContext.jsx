import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, BookOpen, ChevronDown, ChevronUp, ListMusic, Loader2, Pause, Play, Repeat, RotateCcw, SkipBack, SkipForward, X,
} from 'lucide-react';
import { SURAHS, surahName } from '../utils/quran.js';
import { ayahCountIn, fitRange, riwayahOf } from '../utils/riwayat.js';
import { saveListeningProgress } from '../services/educationV2Api.js';
import { ayahEnded, jumpedTo, seekedWithin, startRound } from './listeningTracker.js';
import { endOf, endedAyahs, startOf } from './timedAyahs.js';
import { cachedTimings, isTimed, loadTimings, reciterLabel, useReciters } from '../components/quran/reciters.js';
import ReciterSelect from '../components/quran/ReciterSelect.jsx';
import Select from '../components/ui/Select.jsx';
import { Field, IconButton, Segmented, Slider, Stepper } from '../components/ui/Controls.jsx';
import { locate, sessionOf } from './playerSession.js';
import s from './AudioPlayer.module.css';

/*
 * مشغل القرآن المستمر في واعد:
 *   const player = useAudioPlayer(); player.play({ edition, reciterName, surah, ayah, toAyah, repeats })
 * - يبقى أثناء التنقل داخل نفس الـProvider (لوحة التحكم أو الخدمات العامة).
 * - Mini Player ثابت أسفل الشاشة + واجهة موسعة (السرعة، التكرار، المقطع، القارئ، قائمة التشغيل).
 * - التكرار: تشغيل المقطع من الآية إلى الآية بعدد المرات المحدد (حتى 100).
 */
const AudioContext = createContext(null);
const SPEEDS = [0.75, 1, 1.25, 1.5];
const SPEED_KEY = 'waed:quran:speed';
const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const clock = (sec) => {
  if (!Number.isFinite(sec) || sec < 0) return '٠:٠٠';
  const m = Math.floor(sec / 60), x = Math.floor(sec % 60);
  return ar(`${m}:${String(x).padStart(2, '0')}`);
};
const globalAyah = (surah, ayah) => SURAHS.slice(0, surah - 1).reduce((n, x) => n + x[1], 0) + ayah;
// قراء بملف لكل آية (واجبات قديمة): الجودة المتاحة تختلف حسب القارئ — نفس قائمة الخادم (utils/reciters.js)
const BITRATES = { 'ar.abdullahbasfar': 192, 'ar.abdurrahmaansudais': 192, 'ar.hanirifai': 192, 'ar.abdulsamad': 64, 'ar.saoodshuraym': 64, 'ar.aymanswoaid': 64 };
const urlFor = (edition, surah, ayah) => `https://cdn.islamic.network/quran/audio/${BITRATES[edition] || 128}/${edition}/${globalAyah(surah, ayah)}.mp3`;
// 0.05 ثانية صمت: تشغيلها داخل ضغطة المستخدم يسمح لآيفون ببدء التلاوة بعد وصول التوقيت من الشبكة
const SILENCE = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${'gICA'.repeat(133)}`;
const ayahsOf = (surah, edition) => ayahCountIn(riwayahOf(edition), surah) || 1;
// مدد الآيات من بيانات الملف (metadata فقط عبر preload=metadata) — لا يُنزَّل الصوت كاملًا.
// المدة تُحفظ في الذاكرة لكل رابط؛ الفشل يُسجَّل null فلا نعرض مدة مخترعة.
const durations = new Map();
const PROBE_TIMEOUT = 15000;
function probeDuration(url) {
  if (durations.has(url)) return Promise.resolve(durations.get(url));
  return new Promise((resolve) => {
    const a = new Audio();
    let timer = null;
    const done = (v) => {
      clearTimeout(timer);
      a.onloadedmetadata = null; a.onerror = null;
      a.removeAttribute('src'); a.load();
      durations.set(url, v);
      resolve(v);
    };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : null);
    a.onerror = () => done(null);
    timer = setTimeout(() => done(null), PROBE_TIMEOUT);
    a.src = url;
  });
}
const rangeOf = (t) => Array.from({ length: t.toAyah - t.fromAyah + 1 }, (_, i) => t.fromAyah + i);

const durationsOf = (track) => {
  if (!isTimed(track.edition)) return rangeOf(track).map((n) => durations.get(urlFor(track.edition, track.surah, n)));
  const ayahs = cachedTimings(track.edition, track.surah)?.ayahs;
  return rangeOf(track).map((n) => (ayahs ? endOf(ayahs, n, track.toAyah) - startOf(ayahs, n) : undefined));
};
const sessionFor = (track, time, round) => (track ? sessionOf(track, time, round, durationsOf(track)) : null);

const readSpeed = () => { const v = Number(localStorage.getItem(SPEED_KEY)); return SPEEDS.includes(v) ? v : 1; };
const normalize = (next) => {
  const count = ayahsOf(next.surah, next.edition);
  const ayah = Math.min(count, Math.max(1, Number(next.ayah) || 1));
  const fromAyah = Math.min(ayah, Math.max(1, Number(next.fromAyah) || ayah));
  const toAyah = Math.min(count, Math.max(ayah, Number(next.toAyah) || ayah));
  return { ...next, ayah, fromAyah, toAyah, repeats: Math.min(100, Math.max(1, Number(next.repeats) || 1)) };
};

export function AudioPlayerProvider({ children }) {
  const [element] = useState(() => new Audio());
  const audio = useRef(element);
  const trackRef = useRef(null);
  const roundRef = useRef(1);
  const timedRef = useRef(null); // توقيت السورة المشغلة (قارئ موقوت)، وإلا null
  const waitingRef = useRef(false); // في انتظار التوقيت: أحداث مقطع الصمت لا تخص التلاوة
  const loadSeq = useRef(0);
  const playSeq = useRef(0);
  const finishedRef = useRef(false);
  const [errorText, setErrorText] = useState('');
  const [track, setTrack] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | playing | paused | error
  const [time, setTime] = useState({ now: 0, total: 0 });
  const [speed, setSpeedState] = useState(readSpeed);
  const [round, setRound] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const speedRef = useRef(speed);
  const [durTick, setDurTick] = useState(0);
  // تتبع واجب الاستماع (إن وُجد): حالة الدورة، آخر إرسال، وحالة العرض
  const assignRef = useRef(null);
  const [assignView, setAssignView] = useState(null);
  const PROGRESS_EVERY = 20000;
  const sendProgress = useCallback((body, force = false) => {
    const a = assignRef.current;
    if (!a) return;
    const now = Date.now();
    if (!force && now - a.lastSentAt < PROGRESS_EVERY) return;
    a.lastSentAt = now;
    saveListeningProgress(a.id, { round: a.tracker.round, ...body })
      .then((res) => {
        const data = res?.data;
        if (data && assignRef.current?.id === a.id) {
          a.serverRound = (data.completedRepeats || 0) + 1;
          if (res.counted) setAssignView((v) => ({ ...v, counted: (v?.counted || 0) + 1, completed: data.state === 'completed' }));
        }
        window.dispatchEvent(new CustomEvent('waed:listening-progress', { detail: { data, counted: Boolean(res?.counted) } }));
      })
      .catch(() => { a.lastSentAt = 0; });
  }, []);
  const taint = useCallback((next) => {
    const a = assignRef.current;
    if (!a || !next || next === a.tracker) return;
    a.tracker = next;
    if (next.tainted) setAssignView((v) => (v ? { ...v, tainted: true } : v));
  }, []);

  // الموضع داخل الآية الحالية بالثواني (مهما كان شكل ملف الصوت)
  const localTime = useCallback(() => {
    const t = trackRef.current; const timed = timedRef.current;
    if (waitingRef.current) return 0;
    return timed && t ? Math.max(0, audio.current.currentTime - startOf(timed.ayahs, t.ayah)) : audio.current.currentTime;
  }, []);

  const announce = useCallback((next) => {
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({ title: `${surahName(next.surah)} — الآية ${next.ayah}`, artist: next.reciterName || '', album: 'واعد' });
    }
  }, []);

  const load = useCallback((next, autoplay = true, startAt = 0) => {
    const a = audio.current;
    loadSeq.current += 1;
    const seq = loadSeq.current;
    const sameFile = timedRef.current && trackRef.current?.edition === next.edition && trackRef.current?.surah === next.surah;
    trackRef.current = next;
    finishedRef.current = false;
    setTrack(next);
    setErrorText('');
    setTime({ now: startAt, total: 0 });

    // تشغيل ملف من موضع محدد؛ نفس الملف ← انتقال فقط بدون إعادة تحميل
    const begin = (url, position, keep) => {
      waitingRef.current = false;
      const ready = keep && !a.error && a.readyState > 0;
      if (ready) a.currentTime = position;
      else {
        a.src = url;
        if (position > 0) a.addEventListener('loadedmetadata', () => { if (seq === loadSeq.current) a.currentTime = position; }, { once: true });
      }
      a.playbackRate = speedRef.current;
      a.defaultPlaybackRate = speedRef.current;
      if (!autoplay) { setStatus('paused'); return Promise.resolve(); }
      if (!ready || a.paused) setStatus('loading');
      return a.play().then(() => {
        if (seq !== loadSeq.current) return;
        a.playbackRate = speedRef.current;
        if (!a.paused) setStatus('playing');
        announce(next);
      }).catch((error) => { if (error?.name !== 'AbortError' && seq === loadSeq.current) setStatus('error'); });
    };

    if (!isTimed(next.edition)) {
      timedRef.current = null;
      return begin(urlFor(next.edition, next.surah, next.ayah), startAt, false);
    }
    const cached = cachedTimings(next.edition, next.surah);
    if (cached) {
      timedRef.current = cached;
      return begin(cached.url, startOf(cached.ayahs, next.ayah) + startAt, sameFile);
    }
    timedRef.current = null;
    waitingRef.current = true;
    setStatus(autoplay ? 'loading' : 'paused');
    a.src = SILENCE;
    if (autoplay) a.play().catch(() => {});
    return loadTimings(next.edition, next.surah).then((timed) => {
      if (seq !== loadSeq.current) return undefined;
      timedRef.current = timed;
      setDurTick((n) => n + 1);
      return begin(timed.url, startOf(timed.ayahs, next.ayah) + startAt, false);
    }, (error) => {
      if (seq !== loadSeq.current) return;
      a.pause();
      setErrorText(error?.message || '');
      setStatus('error');
    });
  }, [announce]);

  const stop = useCallback(() => {
    const a = audio.current;
    loadSeq.current += 1;
    timedRef.current = null;
    waitingRef.current = false;
    a.pause();
    a.removeAttribute('src');
    a.load();
    trackRef.current = null;
    assignRef.current = null;
    setAssignView(null);
    setTrack(null);
    setStatus('idle');
    setExpanded(false);
  }, []);

  useEffect(() => {
    const a = audio.current;
    let edge = null;
    // انتهت الآية t.ayah: احتساب الواجب، ثم الآية التالية أو الدورة التالية أو التوقف
    const finishAyah = () => {
        const t = trackRef.current;
        const asg = assignRef.current;
        if (asg) {
          const before = asg.tracker.expected;
          const res = ayahEnded(asg.tracker, t.ayah);
          asg.tracker = res.state;
          // نقطة تأكيد لكل آية انتهت بالترتيب — الخادم يبني الاكتمال منها (لا يوجد إرسال «اكتمل» مباشر)
          if (!res.state.tainted && t.ayah === before) sendProgress({ ayahEnded: t.ayah, currentTime: 0 }, true);
          if (t.ayah === t.toAyah) {
            // دورة جديدة: رقمها حسب آخر ما احتسبه الخادم (الدورة المبطلة تُعاد بنفس الرقم)
            const nextRound = res.roundDone ? asg.tracker.round + 1 : (asg.serverRound || asg.tracker.round);
            asg.tracker = startRound(asg.info, nextRound);
            setAssignView((v) => (v ? { ...v, tainted: false } : v));
          }
        }
        if (t.ayah < t.toAyah) {
          const following = { ...t, ayah: t.ayah + 1 };
          if (!timedRef.current) { load(following); return; }
          // نفس الملف مستمر: ننقل المؤشر فقط
          trackRef.current = following;
          setTrack(following);
          announce(following);
          return;
        }
        if (roundRef.current < t.repeats) {
          roundRef.current += 1;
          setRound(roundRef.current);
          load({ ...t, ayah: t.fromAyah });
          return;
        }
        finishedRef.current = true;
        a.pause();
        setStatus('paused');
    };
    // ملف السورة الواحد: تحديد الآيات المنتهية عند الموضع الحالي، ومؤقت دقيق لحد الآية القادم
    const follow = (atEnd = false) => {
      clearTimeout(edge);
      const t = trackRef.current; const timed = timedRef.current;
      if (!t || !timed || waitingRef.current || finishedRef.current || a.seeking) return;
      if (!atEnd && a.paused) return;
      const seq = loadSeq.current;
      const done = endedAyahs(timed.ayahs, t.ayah, t.toAyah, atEnd ? Infinity : a.currentTime);
      for (let i = 0; i < done.length && seq === loadSeq.current; i += 1) finishAyah();
      if (finishedRef.current || seq !== loadSeq.current) return;
      const left = (endOf(timed.ayahs, trackRef.current.ayah, t.toAyah) - a.currentTime) / (a.playbackRate || 1);
      if (left < 0.6) edge = setTimeout(() => follow(), Math.max(10, left * 1000));
    };
    const on = {
      timeupdate: () => {
        if (waitingRef.current) return;
        const timed = timedRef.current;
        if (!timed) { setTime({ now: a.currentTime, total: Number.isFinite(a.duration) ? a.duration : 0 }); return; }
        follow();
        const t = trackRef.current;
        if (t) setTime({ now: localTime(), total: endOf(timed.ayahs, t.ayah, t.toAyah) - startOf(timed.ayahs, t.ayah) });
      },
      durationchange: () => {
        if (waitingRef.current || timedRef.current) return;
        const d = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
        if (d && a.currentSrc && !Number.isFinite(durations.get(a.currentSrc))) { durations.set(a.currentSrc, d); setDurTick((n) => n + 1); }
        setTime((x) => ({ ...x, total: d }));
      },
      waiting: () => setStatus('loading'),
      playing: () => {
        if (waitingRef.current) return;
        setStatus('playing');
        const asg = assignRef.current; const t = trackRef.current;
        if (asg && t && !asg.tracker.started && t.ayah === asg.tracker.expected) {
          asg.tracker = { ...asg.tracker, started: true };
          sendProgress({ currentAyah: t.ayah, currentTime: Math.floor(localTime()) }, true);
        }
      },
      play: () => !waitingRef.current && setStatus((x) => (x === 'loading' ? x : 'playing')),
      pause: () => {
        if (waitingRef.current) return;
        if (!a.ended) setStatus((x) => (x === 'error' ? x : 'paused'));
        const t = trackRef.current;
        if (assignRef.current && t && !a.ended) sendProgress({ currentAyah: t.ayah, currentTime: Math.floor(localTime()) });
      },
      error: () => { if (!waitingRef.current && a.getAttribute('src')) setStatus('error'); },
      ended: () => {
        if (waitingRef.current || !trackRef.current) return;
        if (timedRef.current) follow(true); else finishAyah();
      },
    };
    Object.entries(on).forEach(([k, f]) => a.addEventListener(k, f));
    window.addEventListener('waed:session-cleared', stop);
    return () => {
      clearTimeout(edge);
      Object.entries(on).forEach(([k, f]) => a.removeEventListener(k, f));
      window.removeEventListener('waed:session-cleared', stop);
      a.pause();
    };
  }, [load, stop, sendProgress, announce, localTime]);

  const play = useCallback((next) => {
    playSeq.current += 1;
    // session: رقم كل تشغيل جديد — المصحف يعود لمتابعة التلاوة معه
    const t = { ...normalize({ ...next, fromAyah: next.fromAyah || next.ayah }), session: playSeq.current };
    // واجب استماع: assignment = { id, fromAyah, toAyah, round, title } — يبدأ التتبع من الآية المستأنفة
    if (next.assignment) {
      const info = { ...next.assignment, fromAyah: t.fromAyah, toAyah: t.toAyah };
      assignRef.current = { id: info.id, info, tracker: startRound(info, info.round, t.ayah), lastSentAt: 0, serverRound: info.round };
      setAssignView({ id: info.id, title: info.title, tainted: false, counted: 0, completed: false });
    } else { assignRef.current = null; setAssignView(null); }
    roundRef.current = 1;
    setRound(1);
    try { localStorage.setItem('waed:quran:audio', JSON.stringify(t)); } catch { /* غير متاح */ }
    return load(t);
  }, [load]);

  const toggle = useCallback(() => {
    const a = audio.current;
    if (!trackRef.current) return;
    if (status === 'error') { load(trackRef.current); return; }
    if (a.paused) {
      if (finishedRef.current || a.ended || (!timedRef.current && a.duration && a.currentTime >= a.duration - 0.05)) { roundRef.current = 1; setRound(1); load({ ...trackRef.current, ayah: trackRef.current.fromAyah }); return; }
      setStatus('loading');
      a.play().catch(() => setStatus('error'));
    } else a.pause();
  }, [load, status]);

  // المستخدم حرّك المشغل: موضع الواجب يُقاس داخل الآية
  const jump = useCallback((ayah) => {
    const t = trackRef.current;
    if (!t) return;
    if (assignRef.current) taint(jumpedTo(assignRef.current.tracker, ayah));
    if (ayah >= t.fromAyah && ayah <= t.toAyah) { load({ ...t, ayah }); return; }
    let surah = t.surah, n = ayah;
    if (n > ayahsOf(surah, t.edition) && surah < 114) { surah += 1; n = 1; }
    if (n < 1 && surah > 1) { surah -= 1; n = ayahsOf(surah, t.edition); }
    if (n < 1 || n > ayahsOf(surah, t.edition)) return;
    play({ ...t, surah, ayah: n, fromAyah: n, toAyah: n });
  }, [load, play, taint]);

  const setSpeed = useCallback((v) => {
    speedRef.current = v;
    setSpeedState(v);
    audio.current.playbackRate = v;
    audio.current.defaultPlaybackRate = v;
    try { localStorage.setItem(SPEED_KEY, String(v)); } catch { /* غير متاح */ }
  }, []);

  // جمع مدد آيات الجلسة الحالية تدريجيًا (٣ طلبات metadata متزامنة كحد أقصى)
  const rangeKey = track ? `${track.edition}|${track.surah}|${track.fromAyah}|${track.toAyah}` : '';
  useEffect(() => {
    if (!rangeKey) return undefined;
    const [edition, surah, from, to] = rangeKey.split('|');
    if (isTimed(edition)) return undefined; // المدد من التوقيت نفسه
    const urls = rangeOf({ fromAyah: Number(from), toAyah: Number(to) }).map((n) => urlFor(edition, Number(surah), n)).filter((u) => !durations.has(u));
    let alive = true;
    let i = 0;
    const worker = async () => {
      while (alive && i < urls.length) {
        const url = urls[i++];
        await probeDuration(url);
        if (alive) setDurTick((n) => n + 1);
      }
    };
    Promise.all([worker(), worker(), worker()]);
    return () => { alive = false; };
  }, [rangeKey]);

  const session = useMemo(() => sessionFor(track, time, round), [track, time, round, durTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // التنقل في الجلسة كاملة: يحدد الدورة والآية والموضع داخلها
  const seek = useCallback((pos) => {
    const t = trackRef.current;
    const target = locate(t, sessionFor(t, { now: localTime(), total: 0 }, roundRef.current), pos);
    if (!target) return;
    const asg = assignRef.current;
    if (asg) {
      // واجب: القفز للأمام أو لدورة أخرى يبطل احتساب الدورة الحالية
      if (target.round !== roundRef.current) taint({ ...asg.tracker, tainted: true });
      else if (target.ayah !== t.ayah) taint(jumpedTo(asg.tracker, target.ayah));
      else taint(seekedWithin(asg.tracker, t.ayah, localTime(), target.offset));
    }
    if (target.round !== roundRef.current) { roundRef.current = target.round; setRound(target.round); }
    if (!timedRef.current && target.ayah === t.ayah && audio.current.getAttribute('src')) { audio.current.currentTime = target.offset; return; }
    load({ ...t, ayah: target.ayah }, !audio.current.paused, target.offset);
  }, [load, taint, localTime]);

  // أزرار وسائط النظام (شاشة القفل وسماعات البلوتوث)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !track) return undefined;
    const ms = navigator.mediaSession;
    const handlers = { play: toggle, pause: toggle, nexttrack: () => jump(track.ayah + 1), previoustrack: () => jump(track.ayah - 1) };
    Object.entries(handlers).forEach(([k, f]) => { try { ms.setActionHandler(k, f); } catch { /* غير مدعوم */ } });
    return () => Object.keys(handlers).forEach((k) => { try { ms.setActionHandler(k, null); } catch { /* غير مدعوم */ } });
  }, [track, toggle, jump]);

  // حجز مساحة أسفل الصفحة حتى لا يغطي المشغل المحتوى
  useEffect(() => {
    document.body.classList.toggle('has-player', Boolean(track));
    return () => document.body.classList.remove('has-player');
  }, [track]);

  const value = useMemo(() => ({ track, playing: status === 'playing' || status === 'loading', status, errorText, play, stop, toggle, assignment: assignView, open: () => setExpanded(true) }), [track, status, errorText, play, stop, toggle, assignView]);

  return (
    <AudioContext.Provider value={value}>
      {children}
      {track && (
        <>
          <MiniPlayer
            track={track} status={status} session={session} speed={speed} round={round} assignment={assignView} errorText={errorText}
            onToggle={toggle} onPrev={() => jump(track.ayah - 1)} onNext={() => jump(track.ayah + 1)}
            onSeek={seek} onExpand={() => setExpanded(true)} onClose={stop} onSpeed={setSpeed}
          />
          {expanded && (
            <ExpandedPlayer
              track={track} status={status} session={session} speed={speed} round={round} errorText={errorText}
              onToggle={toggle} onJump={jump} onSeek={seek} onSpeed={setSpeed} onPlay={play}
              onClose={() => setExpanded(false)}
            />
          )}
        </>
      )}
    </AudioContext.Provider>
  );
}

function PlayButton({ status, onToggle, big }) {
  const Icon = status === 'loading' ? Loader2 : status === 'error' ? RotateCcw : status === 'playing' ? Pause : Play;
  const label = status === 'error' ? 'إعادة المحاولة' : status === 'playing' || status === 'loading' ? 'إيقاف مؤقت' : 'تشغيل';
  return (
    <button type="button" className={`${s.playBtn} ${big ? s.playBig : ''}`} onClick={onToggle} aria-label={label} title={label}>
      <Icon size={big ? 30 : 22} className={status === 'loading' ? s.spin : ''} aria-hidden="true" fill={Icon === Play || Icon === Pause ? 'currentColor' : 'none'} />
    </button>
  );
}

// شريط الجلسة: الوقت المنقضي والمتبقي والمدة الكلية بالزمن الفعلي حسب السرعة
function Timeline({ session, speed, onSeek, onDark, full }) {
  if (!session) return null;
  if (!session.complete) {
    const note = session.failed ? 'المدة الكلية غير متاحة' : `جاري حساب المدة ${ar(session.known)}/${ar(session.total)}`;
    return (
      <div className={full ? s.seek : s.miniSeek}>
        <div className={`${s.track} ${onDark ? s.trackDark : ''}`} role="progressbar" aria-label="تقدم الجلسة" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(session.ratio * 100)}><i style={{ width: `${session.ratio * 100}%` }} /></div>
        <div className={s.times}><span className={s.pending}>{note}</span></div>
      </div>
    );
  }
  const real = (sec) => sec / speed;
  const elapsed = clock(real(session.elapsed));
  const remaining = clock(real(session.duration - session.elapsed));
  return (
    <div className={full ? s.seek : s.miniSeek}>
      <Slider onDark={onDark} label="موضع التلاوة في الجلسة" min={0} max={session.duration} step={0.1} value={session.elapsed} valueText={`${elapsed} من ${clock(real(session.duration))}`} onChange={onSeek} />
      <div className={s.times}>
        <span dir="ltr">{elapsed}</span>
        {full && <span className={s.totalTime}>المدة {clock(real(session.duration))}{speed !== 1 ? ` · ${ar(speed)}×` : ''}</span>}
        <span dir="ltr" aria-label={`المتبقي ${remaining}`}>-{remaining}</span>
      </div>
    </div>
  );
}

function MiniPlayer({ track, status, session, speed, round, assignment, errorText, onToggle, onPrev, onNext, onSeek, onExpand, onClose, onSpeed }) {
  const pct = (session?.ratio || 0) * 100;
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  return (
    <aside className={s.mini} aria-label="مشغل القرآن" data-print="hide">
      <div className={s.miniProgress} aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
      <button type="button" className={s.miniInfo} onClick={onExpand} aria-label="فتح المشغل الكامل">
        <span className={s.badge} aria-hidden="true">{ar(track.ayah)}</span>
        <span className={s.miniText}>
          <strong>سورة {surahName(track.surah)} · الآية {ar(track.ayah)}</strong>
          <small>
            {status === 'error' ? <span className={s.errText}>{errorText || 'تعذر تحميل التلاوة'}</span> : status === 'loading' ? 'جاري التحميل…' : track.reciterName || track.edition}
            {assignment && <span className={`${s.assignTag} ${assignment.tainted ? s.assignWarn : ''}`} title={assignment.tainted ? 'تخطيت جزءًا من المقطع — هذه الدورة لن تُحتسب، أكمل الاستماع المتصل في الدورة التالية' : 'يُحتسب الاستماع المتصل للمقطع'}>{assignment.completed ? 'اكتمل الواجب' : assignment.tainted ? 'دورة لن تُحتسب' : 'واجب'}</span>}
            {track.repeats > 1 && <span className={s.repeatTag}><Repeat size={12} aria-hidden="true" />{ar(round)}/{ar(track.repeats)}</span>}
            {session?.complete && <span className={s.miniClock}>{clock(session.elapsed / speed)} / {clock(session.duration / speed)}</span>}
          </small>
        </span>
      </button>
      <Timeline session={session} speed={speed} onSeek={onSeek} onDark />
      <div className={s.miniControls}>
        <IconButton icon={SkipForward} label="الآية السابقة" variant="onDark" className={s.hideXs} onClick={onPrev} />
        <PlayButton status={status} onToggle={onToggle} />
        <IconButton icon={SkipBack} label="الآية التالية" variant="onDark" className={s.hideXs} onClick={onNext} />
        <button type="button" className={`${s.speedChip} ${s.hideSm}`} onClick={() => onSpeed(nextSpeed)} aria-label={`سرعة التشغيل ${speed}×، اضغط للتغيير`}>{ar(speed)}×</button>
        <IconButton icon={ChevronUp} label="المشغل الكامل" variant="onDark" onClick={onExpand} />
        <IconButton icon={X} label="إغلاق المشغل" variant="onDark" small className={s.closeBtn} onClick={onClose} />
      </div>
    </aside>
  );
}

function ExpandedPlayer({ track, status, session, speed, round, errorText, onToggle, onJump, onSeek, onSpeed, onPlay, onClose }) {
  const reciters = useReciters();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [draft, setDraft] = useState({ edition: track.edition, surah: track.surah, fromAyah: track.fromAyah, toAyah: track.toAyah, repeats: track.repeats });
  const [tab, setTab] = useState('now');
  const ref = useRef(null);
  const listRef = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, [onClose]);
  useEffect(() => { listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }); }, [track.ayah, tab]);

  const count = ayahsOf(draft.surah, draft.edition);
  const changed = draft.edition !== track.edition || draft.surah !== track.surah || draft.fromAyah !== track.fromAyah || draft.toAyah !== track.toAyah || draft.repeats !== track.repeats;
  const apply = () => {
    onPlay({ ...draft, ayah: draft.fromAyah, reciterName: draft.reciterName || track.reciterName });
    setTab('now');
  };
  const list = Array.from({ length: track.toAyah - track.fromAyah + 1 }, (_, i) => track.fromAyah + i);

  return (
    <div className={s.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={ref} className={s.panel} data-print="hide" role="dialog" aria-modal="true" aria-label="المشغل الكامل" tabIndex={-1}>
        <span className={s.grabber} aria-hidden="true" />
        <header className={s.panelHead}>
          <IconButton icon={ChevronDown} label="تصغير المشغل" variant="ghost" onClick={onClose} />
          <Segmented full role="tablist" label="أقسام المشغل" value={tab} onChange={setTab} options={[
            { value: 'now', label: 'الآن' },
            { value: 'list', label: 'القائمة', icon: ListMusic, count: ar(list.length) },
            { value: 'setup', label: 'الإعدادات' },
          ]} />
        </header>

        {tab === 'now' && (
          <div className={s.now}>
            <div className={s.cover} aria-hidden="true"><span>{ar(track.ayah)}</span></div>
            <div className={s.nowText}>
              <h2>سورة {surahName(track.surah)}</h2>
              <p>الآية {ar(track.ayah)} من {ar(track.fromAyah)}–{ar(track.toAyah)} · {track.reciterName || track.edition}</p>
              {track.repeats > 1 && <p className={s.roundLine}><Repeat size={14} aria-hidden="true" /> التكرار {ar(round)} من {ar(track.repeats)}</p>}
            </div>
            {status === 'error' && (
              <div className={s.errorBox} role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorText || 'تعذر تحميل التلاوة. تأكد من الاتصال ثم أعد المحاولة.'}</span>
                <button type="button" onClick={onToggle}>إعادة المحاولة</button>
              </div>
            )}
            <Timeline full session={session} speed={speed} onSeek={onSeek} />
            <div className={s.controls}>
              <IconButton icon={SkipForward} label="الآية السابقة" size={22} onClick={() => onJump(track.ayah - 1)} />
              <PlayButton big status={status} onToggle={onToggle} />
              <IconButton icon={SkipBack} label="الآية التالية" size={22} onClick={() => onJump(track.ayah + 1)} />
            </div>
            <div className={s.settingsRow}>
              <Field label="السرعة">
                <Segmented full label="سرعة التشغيل" value={speed} onChange={onSpeed} options={SPEEDS.map((v) => ({ value: v, label: `${ar(v)}×` }))} />
              </Field>
              <Field label="عدد مرات التكرار">
                <Stepper label="عدد مرات التكرار" min={1} max={100} value={draft.repeats} onChange={(v) => setDraft((d) => ({ ...d, repeats: v }))} />
              </Field>
            </div>
            <button type="button" className={s.mushafBtn} onClick={() => { onClose(); navigate(pathname.startsWith('/dashboard') ? '/dashboard/quran' : '/services/quran'); }}>
              <BookOpen size={18} aria-hidden="true" /> متابعة التلاوة في المصحف
            </button>
            {draft.repeats !== track.repeats && <button type="button" className={s.applyBtn} onClick={apply}>تطبيق التكرار وإعادة التشغيل</button>}
          </div>
        )}

        {tab === 'list' && (
          <ol ref={listRef} className={s.playlist}>
            {list.map((n) => (
              <li key={n}>
                <button type="button" aria-current={n === track.ayah} onClick={() => onJump(n)}>
                  <span className={s.listNum}>{ar(n)}</span>
                  <span>سورة {surahName(track.surah)} · الآية {ar(n)}</span>
                  {n === track.ayah && <span className={s.eq} aria-label={status === 'playing' ? 'قيد التشغيل' : 'الحالية'}><i /><i /><i /></span>}
                </button>
              </li>
            ))}
          </ol>
        )}

        {tab === 'setup' && (
          <div className={s.setup}>
            <Field label="القارئ">
              <ReciterSelect reciters={reciters} value={draft.edition} name={track.reciterName} surah={draft.surah} onChange={(edition, r) => setDraft((d) => ({ ...d, ...fitRange(d, d.edition, edition), edition, reciterName: r && reciterLabel(r) }))} />
            </Field>
            <Field label="السورة">
              <Select aria-label="السورة" searchable value={draft.surah} onChange={(e) => { const n = Number(e.target.value); setDraft((d) => ({ ...d, surah: n, fromAyah: 1, toAyah: ayahsOf(n, d.edition) })); }} searchPlaceholder="ابحث باسم السورة…">
                {SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{ar(i + 1)}. {x[0]}</option>)}
              </Select>
            </Field>
            <div className={s.pair}>
              <Field label="من الآية"><Stepper label="من الآية" min={1} max={count} value={draft.fromAyah} onChange={(v) => setDraft((d) => ({ ...d, fromAyah: v, toAyah: Math.max(Number(v) || 1, d.toAyah) }))} /></Field>
              <Field label="إلى الآية"><Stepper label="إلى الآية" min={Number(draft.fromAyah) || 1} max={count} value={draft.toAyah} onChange={(v) => setDraft((d) => ({ ...d, toAyah: v }))} /></Field>
            </div>
            <Field label="عدد مرات التكرار"><Stepper label="عدد مرات تكرار المقطع" min={1} max={100} value={draft.repeats} onChange={(v) => setDraft((d) => ({ ...d, repeats: v }))} /></Field>
            <button type="button" className={s.applyBtn} onClick={apply}><Play size={18} aria-hidden="true" /> {changed ? 'تشغيل المقطع' : 'إعادة تشغيل المقطع'}</button>
          </div>
        )}
      </section>
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAudioPlayer = () => useContext(AudioContext);
