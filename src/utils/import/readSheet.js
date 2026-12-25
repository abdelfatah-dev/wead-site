// قراءة أول شيت في ملف Excel (.xlsx) أو CSV في المتصفح من غير مكتبات:
// الـxlsx ملف zip، بنقرا الفهرس المركزي، ونفك الضغط بـDecompressionStream('deflate-raw')،
// وبعدين sharedStrings.xml وأول شيت. بيرجّع مصفوفة صفوف، كل صف مصفوفة نصوص.

const td = new TextDecoder('utf-8');

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('الملف مش Excel سليم');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const files = {};
  for (let n = 0; n < count; n += 1) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = td.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    const lNameLen = view.getUint16(local + 26, true);
    const lExtraLen = view.getUint16(local + 28, true);
    const start = local + 30 + lNameLen + lExtraLen;
    files[name] = { method, data: bytes.subarray(start, start + size) };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return async (name) => {
    const f = files[name];
    if (!f) return null;
    return td.decode(f.method === 8 ? await inflate(f.data) : f.data);
  };
}

const xml = (text) => new DOMParser().parseFromString(text, 'application/xml');
const colIndex = (ref) => [...ref.replace(/\d+/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

async function readXlsx(buffer) {
  const read = await unzip(buffer);
  const shared = [];
  const sst = await read('xl/sharedStrings.xml');
  if (sst) xml(sst).querySelectorAll('si').forEach((si) => shared.push([...si.querySelectorAll('t')].map((t) => t.textContent).join('')));
  // أول شيت حسب workbook.xml والعلاقات (ولو مش لاقيه: sheet1.xml)
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await read('xl/workbook.xml');
  const rels = await read('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = xml(wb).querySelector('sheet');
    const rid = first?.getAttribute('r:id') || first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const target = [...xml(rels).querySelectorAll('Relationship')].find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = await read(sheetPath);
  if (!sheet) throw new Error('مش لاقي شيت في الملف');
  const rows = [];
  xml(sheet).querySelectorAll('sheetData row').forEach((row) => {
    const out = [];
    row.querySelectorAll('c').forEach((c) => {
      const i = c.getAttribute('r') ? colIndex(c.getAttribute('r')) : out.length;
      const type = c.getAttribute('t');
      const v = c.querySelector('v')?.textContent ?? '';
      out[i] = type === 's' ? (shared[Number(v)] ?? '') : type === 'inlineStr' ? (c.querySelector('is')?.textContent ?? '') : v;
    });
    rows.push(Array.from(out, (x) => (x ?? '').toString().trim()));
  });
  return rows;
}

function readCsv(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i += 1; row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

export async function readSheet(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || file.type === 'text/csv') return readCsv((await file.text()).replace(/^\uFEFF/, ''));
  if (name.endsWith('.xlsx')) return readXlsx(await file.arrayBuffer());
  throw new Error('الملف لازم يكون Excel (.xlsx) أو CSV');
}

// تحويل الصفوف لطلاب حسب عناوين الأعمدة (بالعربي أو الإنجليزي)
const HEADERS = {
  fullName: ['اسم الطالب', 'الاسم', 'اسم الطالب (رباعي)', 'الطالب', 'name', 'fullname'],
  halaqa: ['الحلقة', 'الحلقه', 'halaqa', 'circle'],
  gender: ['النوع', 'الجنس', 'gender'],
  age: ['السن', 'العمر', 'age'],
  parentPhone: ['رقم ولي الأمر', 'تليفون ولي الأمر', 'موبايل ولي الأمر', 'رقم الهاتف', 'الموبايل', 'phone', 'parentphone'],
  parentName: ['اسم ولي الأمر', 'اسم ولي الأمر (لو جديد)', 'ولي الأمر', 'parentname'],
};
const clean = (s) => String(s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();

export function rowsToStudents(rows) {
  const headerAt = rows.findIndex((r) => r.some((c) => HEADERS.fullName.map(clean).includes(clean(c))));
  if (headerAt < 0) throw new Error('مش لاقي عمود «اسم الطالب» في أول الصفوف');
  const head = rows[headerAt].map(clean);
  const col = Object.fromEntries(Object.entries(HEADERS).map(([key, names]) => [key, head.findIndex((h) => names.map(clean).includes(h))]));
  return rows.slice(headerAt + 1)
    .map((r) => Object.fromEntries(Object.entries(col).map(([key, i]) => [key, i >= 0 ? (r[i] ?? '') : ''])))
    .filter((r) => r.fullName);
}
