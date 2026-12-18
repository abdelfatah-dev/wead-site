import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { SURAHS, surahName } from '../utils/quran.js';
import s from './AudioPlayer.module.css';

const AudioContext = createContext(null);
const globalAyah = (surah, ayah) => SURAHS.slice(0, surah - 1).reduce((n, x) => n + x[1], 0) + ayah;
const urlFor = (edition, surah, ayah) => `https://cdn.islamic.network/quran/audio/128/${edition}/${globalAyah(surah, ayah)}.mp3`;

export function AudioPlayerProvider({ children }) {
  const audio = useRef(new Audio()); const repeatState = useRef({ done: 0, total: 1 });
  const [track, setTrack] = useState(null); const [playing, setPlaying] = useState(false); const [progress, setProgress] = useState(0); const [speed, setSpeed] = useState(1);
  const stop = useCallback(() => { audio.current.pause(); audio.current.removeAttribute('src'); setTrack(null); setPlaying(false); }, []);
  useEffect(() => { const a = audio.current; const time = () => setProgress(a.duration ? a.currentTime / a.duration : 0); const ended = () => { repeatState.current.done += 1; if (repeatState.current.done < repeatState.current.total) { a.currentTime = 0; a.play().catch(() => setPlaying(false)); } else setPlaying(false); }; a.addEventListener('timeupdate', time); a.addEventListener('ended', ended); const clear = () => stop(); window.addEventListener('waed:session-cleared', clear); return () => { a.removeEventListener('timeupdate', time); a.removeEventListener('ended', ended); window.removeEventListener('waed:session-cleared', clear); a.pause(); }; }, [stop]);
  const play = useCallback(async (next) => { const a = audio.current; const same = track && next.edition === track.edition && next.surah === track.surah && next.ayah === track.ayah; repeatState.current = { done: 0, total: Math.min(100, Math.max(1, Number(next.repeats) || 1)) }; if (!same) { a.src = urlFor(next.edition, next.surah, next.ayah); a.load(); setTrack(next); } a.playbackRate = speed; try { await a.play(); setPlaying(true); localStorage.setItem('waed:quran:audio', JSON.stringify(next)); } catch { setPlaying(false); } }, [speed, track]);
  const toggle = () => { if (!track) return; if (audio.current.paused) audio.current.play().then(() => setPlaying(true)).catch(() => {}); else { audio.current.pause(); setPlaying(false); } };
  const move = (delta) => { if (!track) return; let ayah = track.ayah + delta; let surah = track.surah; if (ayah > SURAHS[surah - 1][1] && surah < 114) { surah += 1; ayah = 1; } if (ayah < 1 && surah > 1) { surah -= 1; ayah = SURAHS[surah - 1][1]; } play({ ...track, surah, ayah }); };
  const value = useMemo(() => ({ track, playing, play, stop }), [track, playing, play, stop]);
  return <AudioContext.Provider value={value}>{children}{track && <aside className={s.player} aria-label="مشغل القرآن"><button onClick={stop} aria-label="إغلاق"><X /></button><div><strong>{track.reciterName}</strong><small>{surahName(track.surah)} · الآية {track.ayah}</small></div><button onClick={() => move(-1)} aria-label="السابق"><SkipBack /></button><button className={s.main} onClick={toggle} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}>{playing ? <Pause /> : <Play />}</button><button onClick={() => move(1)} aria-label="التالي"><SkipForward /></button><input aria-label="موضع التشغيل" type="range" min="0" max="1" step="0.01" value={progress} onChange={(e) => { if (audio.current.duration) audio.current.currentTime = Number(e.target.value) * audio.current.duration; }} /><select aria-label="سرعة التشغيل" value={speed} onChange={(e) => { const v = Number(e.target.value); setSpeed(v); audio.current.playbackRate = v; }}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select><Volume2 /><input aria-label="مستوى الصوت" type="range" min="0" max="1" step="0.05" defaultValue="1" onChange={(e) => { audio.current.volume = Number(e.target.value); }} /></aside>}</AudioContext.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export const useAudioPlayer = () => useContext(AudioContext);
