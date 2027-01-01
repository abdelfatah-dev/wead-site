import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Minus, Plus, RefreshCw } from 'lucide-react';
import { Btn, IconButton } from '../ui/Controls.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { PAGE_COUNT, ayahCount, pageOf, pageUrl, surahName } from '../quran/quranIndex.js';
import { sections, termOf } from './format.js';
import { BOOKS, bookOf, loadTafsir, rangeOf } from './tafsir.js';
import s from './TafsirReader.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const BOOK_KEY = 'waed:tafsir:book';
const SIZE_KEY = 'waed:tafsir:size';
const SIZES = [15, 17, 19, 22, 25];
const FIRST_PART = 5000; // حروف تظهر أولًا من التفاسير الطويلة
const readStore = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, value); } catch { /* غير متاح */ } };

// نص الآية من فهرس المصحف (حدود الصفحات المطبوعة تختلف أحيانًا بصفحة عن الفهرس)
async function ayahText(surah, ayah) {
  const page = pageOf(surah, ayah);
  for (const p of [page, page - 1, page + 1]) {
    if (p < 1 || p > PAGE_COUNT) continue;
    const response = await fetch(pageUrl(p));
    if (!response.ok) throw new Error('page');
    const found = (await response.json()).ayahs.find((x) => x.s === surah && x.a === ayah);
    if (found) return found.t;
  }
  return '';
}

// عدد الفقرات التي تظهر أولًا
function firstPart(paragraphs) {
  let total = 0;
  for (let i = 0; i < paragraphs.length - 1; i += 1) {
    total += paragraphs[i].length;
    if (total > FIRST_PART) return i + 1;
  }
  return paragraphs.length;
}

// الكلام المقتبس من القرآن مميز، وأرقام الحواشي مرفوعة
const TOKENS = /(﴿[^﴾]*﴾|\{[^}]*\}|«[^»]*»|\[\[\d+\]\])/;
const isQuote = (part, bookId) => part.startsWith('﴿') || (part.startsWith('{') && bookId === 'saadi') || (part.startsWith('«') && bookId === 'jalalayn');
function Rich({ text, bookId }) {
  return text.split(TOKENS).map((part, i) => {
    const note = /^\[\[(\d+)\]\]$/.exec(part);
    if (note) return <sup key={i}>{ar(note[1])}</sup>;
    const verse = /^\{(\d+)\}$/.exec(part); // رقم الآية داخل تفسير مجموعة آيات
    if (verse) return <b key={i} className={s.number}>{ar(verse[1])}</b>;
    return isQuote(part, bookId) ? <span key={i} className={s.quote}>{part}</span> : part;
  });
}
// كل «قوله تعالى ﴿…﴾» عنوان وتحته شرحه
function Prose({ paragraphs, bookId }) {
  return paragraphs.flatMap((p, i) => sections(p).map((part, k) => (
    <section key={`${i}:${k}`}>
      {part.quote && <h3 className={s.saying}><small>{part.lead}</small><b>{part.quote}</b></h3>}
      {part.text.map((t, n) => <p key={n}><Rich text={t} bookId={bookId} /></p>)}
    </section>
  )));
}
// «معاني الكلمات»: الكلمة وتحتها معناها
function Terms({ paragraphs, bookId }) {
  return (
    <dl className={s.terms}>
      {paragraphs.map((p, i) => { const item = termOf(p) || { text: p }; return <div key={i}>{item.term && <dt lang="ar">{item.term}</dt>}<dd><Rich text={item.text} bookId={bookId} /></dd></div>; })}
    </dl>
  );
}

/*
 * قارئ التفسير لآية واحدة: <TafsirReader surah ayah onChange={({ surah, ayah }) => …} />
 * الترقيم بعدّ حفص. الكتاب وحجم الخط محفوظان على الجهاز.
 */
export default function TafsirReader({ surah, ayah, onChange, initialBook, onBookChange }) {
  const { toast } = useDialogs();
  const [bookId, setBookId] = useState(() => bookOf(initialBook || readStore(BOOK_KEY)).id);
  const [size, setSize] = useState(() => (SIZES.includes(Number(readStore(SIZE_KEY))) ? Number(readStore(SIZE_KEY)) : 17));
  const [state, setState] = useState({ key: '' });
  const [text, setText] = useState({ key: '', value: '' });
  const [retry, setRetry] = useState(0);
  const [openKey, setOpenKey] = useState('');
  const books = useRef(null);
  const book = bookOf(bookId);
  const [from, to] = rangeOf(bookId, surah, ayah);
  const key = `${bookId}:${surah}:${from}`;
  const ayahKey = `${surah}:${ayah}`;

  useEffect(() => {
    let alive = true;
    loadTafsir(bookId, surah, from).then((data) => alive && setState({ key, data }), () => alive && setState({ key, error: true }));
    return () => { alive = false; };
  }, [bookId, surah, from, key, retry]);
  useEffect(() => {
    let alive = true;
    ayahText(surah, ayah).then((value) => alive && setText({ key: `${surah}:${ayah}`, value }), () => {});
    return () => { alive = false; };
  }, [surah, ayah]);
  useEffect(() => {
    const box = books.current; const el = box?.querySelector('[aria-checked="true"]');
    if (el && box.scrollWidth > box.clientWidth) box.scrollLeft += el.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - el.offsetWidth) / 2;
  }, [bookId]);

  const pickBook = (id) => { setBookId(id); writeStore(BOOK_KEY, id); onBookChange?.(id); };
  const resize = (step) => { const next = SIZES[SIZES.indexOf(size) + step]; if (next) { setSize(next); writeStore(SIZE_KEY, next); } };
  const previous = from > 1 ? { surah, ayah: from - 1 } : surah > 1 ? { surah: surah - 1, ayah: ayahCount(surah - 1) } : null;
  const next = to < ayahCount(surah) ? { surah, ayah: to + 1 } : surah < 114 ? { surah: surah + 1, ayah: 1 } : null;

  const ready = state.key === key;
  const data = ready ? state.data : null;
  const all = data?.paragraphs || [];
  const shown = openKey === key ? all.length : firstPart(all);
  const verse = text.key === ayahKey ? text.value : '';
  const copy = async () => {
    const body = all.join('\n\n').replace(/\[\[\d+\]\]/g, '');
    try {
      await navigator.clipboard.writeText(`﴿${verse}﴾ [${surahName(surah)}: ${ar(ayah)}]\n\n${body}\n\n${book.title} — ${book.author}`);
      toast('تم نسخ الآية وتفسيرها');
    } catch { toast('المتصفح منع النسخ', 'error'); }
  };

  return (
    <div className={s.reader} style={{ '--tafsir-size': `${size}px` }}>
      <div ref={books} className={s.books} role="radiogroup" aria-label="كتاب التفسير">
        {BOOKS.map((b) => <button key={b.id} type="button" role="radio" aria-checked={b.id === bookId} onClick={() => pickBook(b.id)}>{b.name}</button>)}
      </div>

      <figure className={s.verse}>
        <blockquote lang="ar">{verse || <span className={s.verseLoading} aria-hidden="true" />}</blockquote>
        <figcaption>سورة {surahName(surah)} · الآية {ar(ayah)}</figcaption>
      </figure>

      <div className={s.bookHead}>
        <div>
          <strong>{book.title}</strong>
          <small>{book.author} · {book.level}</small>
        </div>
        <div className={s.tools}>
          <IconButton icon={Minus} label="تصغير الخط" small disabled={size === SIZES[0]} onClick={() => resize(-1)} />
          <IconButton icon={Plus} label="تكبير الخط" small disabled={size === SIZES.at(-1)} onClick={() => resize(1)} />
          <IconButton icon={Copy} label="نسخ الآية وتفسيرها" small disabled={!all.length} onClick={copy} />
        </div>
      </div>

      <article className={s.body} aria-busy={!ready} aria-live="polite">
        {to > from && all.length > 0 && <p className={s.group}>يفسر الكتاب الآيات من {ar(from)} إلى {ar(to)} معًا.</p>}
        {!ready && <div className={s.skeleton} role="status" aria-label="جاري تحميل التفسير"><i /><i /><i /><i /></div>}
        {ready && state.error && (
          <div className={s.message} role="alert">
            <p>تعذر تحميل التفسير. تأكد من اتصالك بالإنترنت.</p>
            <Btn variant="soft" icon={RefreshCw} onClick={() => { setState({ key: '' }); setRetry((n) => n + 1); }}>إعادة المحاولة</Btn>
          </div>
        )}
        {data && !all.length && <p className={s.message}>{(!data.missing && book.empty) || 'تفسير هذه الآية غير متاح في هذا الكتاب. اختر كتابًا آخر.'}</p>}
        {all.length > 0 && (bookId === 'gharib' ? <Terms paragraphs={all} bookId={bookId} /> : <Prose paragraphs={all.slice(0, shown)} bookId={bookId} />)}
        {shown < all.length && <Btn variant="soft" block onClick={() => setOpenKey(key)}>اقرأ باقي التفسير</Btn>}
        {shown === all.length && data?.notes.length > 0 && (
          <details className={s.notes}>
            <summary>حواشي التحقيق ({ar(data.notes.length)})</summary>
            <ol>{data.notes.map((n, i) => <li key={i}>{n}</li>)}</ol>
          </details>
        )}
      </article>

      <nav className={s.steps} aria-label="التنقل بين الآيات">
        <Btn variant="outline" icon={ChevronRight} disabled={!previous} onClick={() => onChange(previous)}>السابقة</Btn>
        <Btn variant="outline" disabled={!next} onClick={() => onChange(next)}>التالية<ChevronLeft size={18} aria-hidden="true" /></Btn>
      </nav>
    </div>
  );
}
