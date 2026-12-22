// حسابات جلسة التلاوة (دوال نقية قابلة للاختبار): الموضع الكلي عبر الآيات والدورات، والانتقال لموضع داخل الجلسة.
// durs: مدة كل آية في المقطع بالترتيب (رقم بالثواني، undefined = لم تُعرف بعد، null = تعذر معرفتها).

const sum = (list) => list.reduce((n, x) => n + x, 0);

export function sessionOf(track, time, round, durs) {
  if (!track) return null;
  const length = track.toAyah - track.fromAyah + 1;
  const known = durs.filter((d) => Number.isFinite(d)).length;
  const failed = durs.some((d) => d === null);
  const idx = track.ayah - track.fromAyah;
  const position = (round - 1) * length + idx;
  // نسبة تقريبية حسب عدد الآيات فقط أثناء حساب المدة (بدون أرقام وقت مخترعة)
  const ratio = Math.min(1, (position + (time.total ? time.now / time.total : 0)) / (length * track.repeats));
  if (known !== length) return { complete: false, failed, known, total: length, ratio, durs };
  const roundDur = sum(durs);
  const elapsed = (round - 1) * roundDur + sum(durs.slice(0, idx)) + Math.min(time.now, durs[idx]);
  const duration = roundDur * track.repeats;
  return { complete: true, elapsed, duration, roundDur, ratio: duration ? elapsed / duration : 0, durs };
}

// موضع pos (ثوانٍ من بداية الجلسة) ← { round (يبدأ من ١), ayah, offset داخل ملف الآية }
export function locate(track, info, pos) {
  if (!track || !info?.complete) return null;
  const clamped = Math.max(0, Math.min(info.duration - 0.05, pos));
  const r = Math.min(track.repeats - 1, Math.floor(clamped / info.roundDur));
  let offset = clamped - r * info.roundDur;
  let idx = 0;
  while (idx < info.durs.length - 1 && offset >= info.durs[idx]) { offset -= info.durs[idx]; idx += 1; }
  return { round: r + 1, ayah: track.fromAyah + idx, offset };
}
