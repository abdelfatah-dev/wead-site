import test from 'node:test'; import assert from 'node:assert/strict';
import { qiblaBearing,khatmaPlan,hijriText } from '../src/pages/public/services/serviceData.js';
test('qibla great-circle bearings match known locations',()=>{assert.ok(Math.abs(qiblaBearing(30.0444,31.2357)-136.1)<1);assert.ok(Math.abs(qiblaBearing(38.9,-77.0167)-56.6)<1)});
test('khatma distributes all remaining pages without marking them complete',()=>{const p=khatmaPlan(30,1,5);assert.equal(p.daily,Math.ceil(604/30));assert.equal(p.sessions.reduce((a,b)=>a+b,0),p.daily);assert.equal(p.end,604)});
test('Hijri conversion uses browser Umm al-Qura calendar',()=>{assert.match(hijriText(new Date('2026-01-01T12:00:00Z')),/هـ|ه/)});
