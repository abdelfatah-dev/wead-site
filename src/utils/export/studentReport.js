// تقرير الطالب: نفس البيانات (الآمنة لولي الأمر من الخادم) تُصدَّر PDF وExcel ونص مشاركة وطباعة.
// PDF: رسم على canvas بخطوط المتصفح (تشكيل عربي سليم وRTL) ثم صفحات A4 داخل ملف PDF بلا مكتبات خارجية.
import { buildPdf } from './pdfWriter.js';
import { buildXlsx } from './xlsxWriter.js';

const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';
const TEAL = '#0c4d61';
const INK = '#17323a';
const MUTED = '#6b8187';
const BORDER = '#dce6e8';
const STRIPE = '#f5f9f9';
const PAGE = { w: 1240, h: 1754, margin: 72 };
const PERIOD_LABELS = { day: 'تقرير الجلسة اليومي', month: 'الشهر الحالي', week: 'آخر 7 أيام', '3months': 'آخر 3 أشهر', custom: 'فترة مخصصة' };

const dateText = (day) => (day ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`)) : '—');
const portionText = (p) => (p ? [p.text, p.pages, p.grade, p.mistakes !== null && p.mistakes !== undefined ? `أخطاء ${p.mistakes}` : null].filter(Boolean).join(' · ') : '—');
const withPages = (count) => (count ? ` (${count} صفحة تقريبًا)` : '');

export function reportModel(data) {
  const s = data.summary;
  const att = s.attendance;
  const attended = (att.present || 0) + (att.late || 0);
  return {
    title: `تقرير الطالب: ${data.student.fullName}`,
    fileName: `تقرير-${data.student.fullName.replace(/\s+/g, '-')}-${data.period.from}-${data.period.to}`,
    subtitle: `${PERIOD_LABELS[data.period.kind] || 'الفترة'}: من ${dateText(data.period.from)} إلى ${dateText(data.period.to)}`,
    info: [
      ['الطالب', data.student.fullName],
      ['العمر', data.student.age ? `${data.student.age} سنة` : '—'],
      ['الحلقة', data.student.halaqa || '—'],
      ['المعلم', data.student.teacher || '—'],
      ['المشرف', data.student.supervisor || '—'],
      ['المحفوظ', data.student.memorizedJuz !== null && data.student.memorizedJuz !== undefined ? `${data.student.memorizedJuz} جزء` : '—'],
    ],
    stats: [
      ['الجلسات', String(s.sessions)],
      ['الحضور', att.recorded ? `${attended} من ${att.recorded} (${att.percent ?? 0}%)` : '—'],
      ['الغياب', att.recorded ? `${att.absent || 0} (بعذر ${att.excused || 0})` : '—'],
      ['الحفظ الجديد', `${s.memorization.ayahs} آية${withPages(s.memorization.pages)}`],
      ['المراجعة القريبة', `${s.review.ayahs} آية`],
      ['المراجعة البعيدة', s.farReview ? `${s.farReview.ayahs} آية` : '—'],
      ['متوسط التقييم', s.averageGradeLabel || '—'],
      ['أخطاء مسجلة', s.loggedMistakes && (s.loggedMistakes.hifz || s.loggedMistakes.tajweed) ? `حفظ ${s.loggedMistakes.hifz} · تجويد ${s.loggedMistakes.tajweed}` : '—'],
      ['الواجبات المنجزة', s.homework.total ? `${s.homework.done} من ${s.homework.total}` : '—'],
    ],
    tables: [
      {
        title: 'سجل الجلسات (الحضور والحفظ والمراجعة والتقييم)',
        columns: [['التاريخ', 0.12], ['الحضور', 0.09], ['الحفظ', 0.23], ['المراجعة القريبة', 0.21], ['المراجعة البعيدة', 0.21], ['التقييم', 0.14]],
        rows: data.sessions.map((r) => [dateText(r.day), r.attendance || '—', portionText(r.memorization), portionText(r.review), portionText(r.farReview), r.overallGrade || '—']),
        empty: 'لا توجد جلسات مسجلة في هذه الفترة.',
      },
      {
        title: 'الواجبات',
        columns: [['موعد التسليم', 0.16], ['النوع', 0.12], ['الواجب', 0.44], ['الحالة', 0.28]],
        rows: data.homework.map((h) => [dateText(h.dueDay), h.type, h.task, `${h.status}${h.reportedDone ? ' (أُبلغ بالإنجاز)' : ''}`]),
        empty: 'لا توجد واجبات في هذه الفترة.',
      },
      ...(data.sessions.some((r) => r.mistakes?.length) ? [{
        title: 'أخطاء الحفظ والتجويد',
        columns: [['التاريخ', 0.16], ['النوع', 0.14], ['الآية', 0.3], ['ملاحظة', 0.4]],
        rows: data.sessions.flatMap((r) => (r.mistakes || []).map((m) => [dateText(r.day), m.kind, m.ayah, m.note || '—'])),
        empty: '',
      }] : []),
      ...(data.sessions.some((r) => r.note) ? [{
        title: 'ملاحظات المعلم لولي الأمر',
        columns: [['التاريخ', 0.16], ['الملاحظة', 0.84]],
        rows: data.sessions.filter((r) => r.note).map((r) => [dateText(r.day), r.note]),
        empty: '',
      }] : []),
    ],
    footer: `${data.center} — صدر في ${new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long' }).format(new Date(data.generatedAt))}`,
  };
}

// ===== PDF =====
function wrap(ctx, text, width) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= width || !line) line = test;
    else { lines.push(line); line = word; }
  });
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function newPage() {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.w;
  canvas.height = PAGE.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, PAGE.w, PAGE.h);
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

export async function renderPages(model) {
  if (document.fonts?.load) {
    await Promise.all(['400 24px', '600 24px', '700 40px'].map((spec) => document.fonts.load(`${spec} ${FONT}`).catch(() => {})));
  }
  const pages = [];
  const right = PAGE.w - PAGE.margin;
  const contentW = PAGE.w - PAGE.margin * 2;
  const bottom = PAGE.h - PAGE.margin - 40;
  let page = newPage();
  pages.push(page);
  let y = PAGE.margin;
  const font = (size, weight = 400) => { page.ctx.font = `${weight} ${size}px ${FONT}`; };
  const fresh = () => { page = newPage(); pages.push(page); y = PAGE.margin; };

  // الترويسة
  page.ctx.fillStyle = TEAL;
  page.ctx.fillRect(PAGE.margin, y, contentW, 130);
  page.ctx.fillStyle = '#fff';
  font(40, 700);
  page.ctx.fillText(model.title, right - 28, y + 24);
  font(22, 400);
  page.ctx.fillText(model.subtitle, right - 28, y + 82);
  y += 160;

  // بيانات الطالب (عمودان)
  const colW = contentW / 2;
  model.info.forEach(([label, value], i) => {
    const x = right - (i % 2) * colW;
    const rowY = y + Math.floor(i / 2) * 44;
    font(20, 600); page.ctx.fillStyle = MUTED; page.ctx.fillText(`${label}:`, x, rowY);
    const labelW = page.ctx.measureText(`${label}: `).width;
    font(22, 600); page.ctx.fillStyle = INK; page.ctx.fillText(value, x - labelW - 6, rowY);
  });
  y += Math.ceil(model.info.length / 2) * 44 + 20;

  // الملخص في بطاقات
  const per = 3;
  const gap = 16;
  const boxW = (contentW - gap * (per - 1)) / per;
  model.stats.forEach(([label, value], i) => {
    const x = right - (i % per) * (boxW + gap);
    const boxY = y + Math.floor(i / per) * 108;
    page.ctx.fillStyle = STRIPE; page.ctx.strokeStyle = BORDER; page.ctx.lineWidth = 2;
    page.ctx.fillRect(x - boxW, boxY, boxW, 92); page.ctx.strokeRect(x - boxW, boxY, boxW, 92);
    font(19, 500); page.ctx.fillStyle = MUTED; page.ctx.fillText(label, x - 18, boxY + 14);
    font(26, 700); page.ctx.fillStyle = TEAL; page.ctx.fillText(value, x - 18, boxY + 46);
  });
  y += Math.ceil(model.stats.length / per) * 108 + 24;

  // الجداول: الصف لا ينقسم، والعنوان والرأس يتكرران في كل صفحة
  const cellPad = 12;
  const lineH = 30;
  model.tables.forEach((table) => {
    const widths = table.columns.map(([, w]) => w * contentW);
    const drawTitle = (cont) => {
      font(26, 700); page.ctx.fillStyle = TEAL;
      page.ctx.fillText(cont ? `${table.title} (تابع)` : table.title, right, y);
      y += 46;
    };
    const drawHeader = () => {
      page.ctx.fillStyle = TEAL; page.ctx.fillRect(PAGE.margin, y, contentW, 46);
      font(20, 600); page.ctx.fillStyle = '#fff';
      let x = right;
      table.columns.forEach(([h], i) => { page.ctx.fillText(h, x - cellPad, y + 10); x -= widths[i]; });
      y += 46;
    };
    if (y + 46 + 46 + 60 > bottom) fresh();
    drawTitle(false);
    if (!table.rows.length) {
      font(20, 400); page.ctx.fillStyle = MUTED; page.ctx.fillText(table.empty, right, y); y += 50;
      return;
    }
    drawHeader();
    table.rows.forEach((row, r) => {
      font(20, 400);
      const wrapped = row.map((cell, i) => wrap(page.ctx, cell, widths[i] - cellPad * 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH + cellPad * 2 - 6;
      if (y + h > bottom) { fresh(); drawTitle(true); drawHeader(); font(20, 400); }
      if (r % 2) { page.ctx.fillStyle = STRIPE; page.ctx.fillRect(PAGE.margin, y, contentW, h); }
      page.ctx.strokeStyle = BORDER; page.ctx.lineWidth = 1;
      page.ctx.beginPath(); page.ctx.moveTo(PAGE.margin, y + h); page.ctx.lineTo(right, y + h); page.ctx.stroke();
      page.ctx.fillStyle = INK;
      let x = right;
      wrapped.forEach((lines, i) => {
        lines.forEach((line, li) => page.ctx.fillText(line, x - cellPad, y + cellPad + li * lineH));
        x -= widths[i];
      });
      y += h;
    });
    y += 34;
  });

  // التذييل وأرقام الصفحات
  pages.forEach((p, i) => {
    p.ctx.font = `400 18px ${FONT}`;
    p.ctx.fillStyle = MUTED;
    p.ctx.textAlign = 'right';
    p.ctx.fillText(model.footer, right, PAGE.h - PAGE.margin);
    p.ctx.textAlign = 'left';
    p.ctx.fillText(`صفحة ${i + 1} من ${pages.length}`, PAGE.margin, PAGE.h - PAGE.margin);
  });
  return pages.map((p) => p.canvas);
}

// صورة قابلة للمشاركة (PNG) من الصفحة الأولى للتقرير — نفس التصميم والبيانات
export async function toPng(model) {
  const [first] = await renderPages(model);
  return new Promise((resolve, reject) => first.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('تعذر تجهيز الصورة'))), 'image/png'));
}

export async function toPdf(model) {
  const canvases = await renderPages(model);
  const pages = await Promise.all(canvases.map((canvas) => new Promise((resolve) => canvas.toBlob(async (blob) => {
    resolve({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
  }, 'image/jpeg', 0.9))));
  return buildPdf(pages, { title: model.title });
}

export function toXlsx(model, data) {
  return buildXlsx([
    { name: 'الملخص', columns: [{ header: 'البند', width: 24 }, { header: 'القيمة', width: 44 }], rows: [...model.info, ['الفترة', model.subtitle], ...model.stats] },
    { name: 'الجلسات', columns: [{ header: 'التاريخ', width: 14 }, { header: 'الحضور', width: 12 }, { header: 'الحفظ', width: 26 }, { header: 'تقييم الحفظ', width: 14 }, { header: 'أخطاء الحفظ', width: 12 }, { header: 'المراجعة', width: 26 }, { header: 'تقييم المراجعة', width: 14 }, { header: 'أخطاء المراجعة', width: 12 }, { header: 'التقييم العام', width: 14 }, { header: 'ملاحظة لولي الأمر', width: 40 }],
      rows: data.sessions.map((r) => [r.day, r.attendance || '', r.memorization?.text || '', r.memorization?.grade || '', r.memorization?.mistakes ?? '', r.review?.text || '', r.review?.grade || '', r.review?.mistakes ?? '', r.overallGrade || '', r.note || '']) },
    { name: 'المراجعة البعيدة', columns: [{ header: 'التاريخ', width: 14 }, { header: 'المقطع', width: 30 }, { header: 'الصفحات', width: 12 }, { header: 'التقييم', width: 14 }],
      rows: data.sessions.filter((r) => r.farReview).map((r) => [r.day, r.farReview.text, r.farReview.pages || '', r.farReview.grade || '']) },
    { name: 'الأخطاء', columns: [{ header: 'التاريخ', width: 14 }, { header: 'النوع', width: 10 }, { header: 'الآية', width: 24 }, { header: 'ملاحظة', width: 40 }],
      rows: data.sessions.flatMap((r) => (r.mistakes || []).map((m) => [r.day, m.kind, m.ayah, m.note || ''])) },
    { name: 'الواجبات', columns: [{ header: 'موعد التسليم', width: 14 }, { header: 'النوع', width: 12 }, { header: 'الواجب', width: 40 }, { header: 'الحالة', width: 18 }, { header: 'أُبلغ بالإنجاز', width: 14 }],
      rows: data.homework.map((h) => [h.dueDay, h.type, h.task, h.status, h.reportedDone ? 'نعم' : 'لا']) },
  ]);
}

// نص مختصر للمشاركة اليدوية (واتساب/تيليجرام) — بدون ملاحظات أو بيانات حساسة
export function shareText(data) {
  const s = data.summary;
  const att = s.attendance;
  const attended = (att.present || 0) + (att.late || 0);
  return [
    `تقرير ${data.student.fullName} — ${PERIOD_LABELS[data.period.kind] || ''} (${data.period.from} إلى ${data.period.to})`,
    data.student.halaqa ? `الحلقة: ${data.student.halaqa}` : null,
    att.recorded ? `الحضور: ${attended} من ${att.recorded} جلسة (${att.percent ?? 0}%)` : 'لا توجد جلسات مسجلة في هذه الفترة',
    `الحفظ: ${s.memorization.ayahs} آية · المراجعة: ${s.review.ayahs} آية${s.farReview?.ayahs ? ` · المراجعة البعيدة: ${s.farReview.ayahs} آية` : ''}`,
    s.homework.total ? `الواجبات: أنجز ${s.homework.done} من ${s.homework.total}` : null,
    '— مركز واعد',
  ].filter(Boolean).join('\n');
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// رقم مصري (01xxxxxxxxx) → صيغة wa.me الدولية (201xxxxxxxxx)
export function whatsappNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (/^01\d{9}$/.test(digits)) return `2${digits}`;
  if (/^201\d{9}$/.test(digits)) return digits;
  if (/^00201\d{9}$/.test(digits)) return digits.slice(2);
  return '';
}
