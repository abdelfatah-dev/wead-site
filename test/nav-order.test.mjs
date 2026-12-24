import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// الدالة وحدها بدون أيقونات الواجهة
const source = await readFile(new URL('../src/config/navigation.js', import.meta.url), 'utf8');
const code = source.match(/export const orderNavItems = [\s\S]*?\n};/)[0];
const { orderNavItems } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
const items = ['home', 'live', 'messages', 'quran', 'account'].map((key) => ({ key }));
const keys = (order) => orderNavItems(items, order).map((x) => x.key).join();

test('saved sidebar order is applied and never hides or duplicates an item', () => {
  assert.equal(keys(undefined), 'home,live,messages,quran,account');
  assert.equal(keys([]), 'home,live,messages,quran,account');
  assert.equal(keys(['quran', 'home', 'account', 'live', 'messages']), 'quran,home,account,live,messages');
  assert.equal(keys(['quran', 'messages', 'home', 'account']), 'quran,messages,home,live,account', 'a new item follows its default neighbour');
  assert.equal(keys(['account', 'live']), 'home,account,live,messages,quran');
  assert.equal(keys(['removed-page', 'live', 'live']), 'home,live,messages,quran,account');
});
