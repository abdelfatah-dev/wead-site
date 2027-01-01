// التفسير: كل آية في كل كتاب لها مصدر أو معلَّمة غير متاحة، والآيات المجمعة، وفصل الحواشي
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { SURAHS } from '../src/utils/quran.js';

registerHooks({ load: (url, context, next) => (url.endsWith('tafsirIndex.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, context)) });
const { BOOKS, parseTafsir, rangeOf, sourceOf } = await import('../src/components/tafsir/tafsir.js');

test('every ayah of every book has one source; ranges are consistent and never include a defective spot', () => {
  for (const { id } of BOOKS) {
    let missing = 0;
    SURAHS.forEach(([, count], i) => {
      for (let a = 1; a <= count; a += 1) {
        const source = sourceOf(id, i + 1, a);
        if (!source) { missing += 1; continue; }
        assert.match(source.url, /^https:\/\/(cdn\.jsdelivr\.net|api\.alquran\.cloud|api\.quran\.com)\//);
        const [from, to] = rangeOf(id, i + 1, a);
        assert.ok(from <= a && a <= to && to <= count, `${id} ${i + 1}:${a}`);
        assert.deepEqual(rangeOf(id, i + 1, from), [from, to]);
      }
    });
    assert.ok(missing <= 61, `${id}: ${missing}`);
  }
  assert.equal(sourceOf('saadi', 6, 105), null);
  assert.match(sourceOf('ibn-kathir', 1, 7).url, /quran\.com/);
});

test('editor notes are separated, printed line breaks are joined, bullets stay apart', () => {
  const { paragraphs, notes } = parseTafsir('أول [[في م: "كذا"\nوغيره]] السطر\nوتكملته\n\n• بند\n• آخر');
  assert.deepEqual(paragraphs, ['أول [[1]] السطر وتكملته', '• بند', '• آخر']);
  assert.deepEqual(notes, ['في م: "كذا" وغيره']);
});

test('تقسيم التفسير للعرض لا يحذف من كلام الكتاب شيئًا', async () => {
  const { sections, termOf } = await import('../src/components/tafsir/format.js');
  const text = 'بداية الكلام. وقوله تعالى: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾ أي هو الله الواحد. وفي قوله: ﴿الصمد﴾ معنى الغنى. '.repeat(20).trim();
  const parts = sections(text);
  assert.ok(parts.filter((x) => x.quote).length >= 20);
  assert.equal(parts.map((x) => (x.lead || '') + (x.quote || '') + x.text.join('')).join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
  assert.deepEqual(termOf('﴿خُبۡرࣰا﴾: عِلْمًا.'), { term: 'خُبۡرࣰا', text: 'عِلْمًا.' });
});
