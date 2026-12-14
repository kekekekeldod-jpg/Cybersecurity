import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, normalizeLoginEmail, isNewPassword, isLoginPassword, safeString } from '../src/utils/validation.js';
import { createConcurrencyLimiter } from '../src/services/concurrency.js';
import { normalizeFingerprint } from '../src/services/fingerprint.js';

test('Registrierung: Typen, E-Mail und Grenzen', () => {
  assert.equal(normalizeEmail('  TEST@Example.org  '), 'test@example.org');
  for (const bad of [null, {}, 'x@', 'a@b', 'a@b.c\nx', 'x'.repeat(255)+'@b.de']) assert.equal(normalizeEmail(bad), null);
  assert.equal(normalizeLoginEmail('  x@y  '), 'x@y');
  assert.equal(isNewPassword('x'.repeat(14)), false);
  assert.equal(isNewPassword('x'.repeat(15)), true);
  assert.equal(isNewPassword('😀'.repeat(128)), true);
  assert.equal(isNewPassword('x'.repeat(129)), false);
  assert.equal(isLoginPassword('x'), true);
  assert.equal(isLoginPassword({}), false);
  assert.equal(safeString({ toString: 'kaputt' }), '');
});
test('Concurrency: 2 Slots, Überlastung, Freigabe nach Fehler', async () => {
  const run = createConcurrencyLimiter(2);
  let release;
  const pending = new Promise(r => { release = r; });
  const a = run(() => pending), b = run(() => pending);
  assert.equal(await run(() => true), null);
  release(false);
  assert.deepEqual(await Promise.all([a,b]), [false,false]);
  await assert.rejects(run(() => { throw Error('Test'); }));
  assert.equal(await run(() => true), true);
});
test('Fingerprint: nur definierte, begrenzte Felder', () => {
  assert.equal(normalizeFingerprint([]), null);
  assert.equal(normalizeFingerprint({deviceId: {}}), null);
  assert.deepEqual(normalizeFingerprint({deviceId:'A'.repeat(64), language:'de', platform:{}, canvasFingerprint:'sensitive'}), {deviceId:'a'.repeat(64),language:'de',platform:''});
});
