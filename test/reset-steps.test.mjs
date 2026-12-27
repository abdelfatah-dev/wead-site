import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('استعادة كلمة المرور: الرقم ثم الكود ثم الكلمة، بلا أي كود داخل الواجهة', () => {
  const sheet = read('components/auth/ResetPasswordSheet.jsx');
  assert.ok(sheet.indexOf("phone: [") < sheet.indexOf("code: [") && sheet.indexOf("code: [") < sheet.indexOf("password: ["));
  assert.match(sheet, /await checkResetCode\(phone\.trim\(\), value\)/);
  assert.match(read('services/api.js'), /\/auth\/reset-password\/check/);
  assert.match(read('components/auth/CodeInput.jsx'), /autoComplete="one-time-code"/);
  assert.doesNotMatch(sheet + read('components/auth/CodeInput.jsx'), /\b\d{4,}\b/);
});
