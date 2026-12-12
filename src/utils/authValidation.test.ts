import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './password';
import {
  normalizeAuthIdentifier,
  validateLoginInput,
  validateSignUpInput,
} from './authValidation';

test('hashPassword and verifyPassword verify valid and reject invalid passwords', () => {
  const hash = hashPassword('Admin@2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('Admin@2026', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('Admin@2026', 'invalid-format'), false);
});

test('generateSessionToken and hashSessionToken produce deterministic SHA-256 digests', () => {
  const token = generateSessionToken();
  assert.equal(token.length, 64);
  const digest1 = hashSessionToken(token);
  const digest2 = hashSessionToken(token);
  assert.equal(digest1, digest2);
  assert.notEqual(digest1, token);
});

test('validateSignUpInput enforces username format and 6-char minimum password in Arabic', () => {
  assert.equal(validateSignUpInput('', '123456').valid, false);
  assert.equal(validateSignUpInput('ab', '123456').valid, false);
  assert.equal(validateSignUpInput('ali 99', '123456').valid, false);
  assert.equal(validateSignUpInput('ali@test.com', '123456').valid, false);
  assert.equal(validateSignUpInput('ali_99', '12345').valid, false);

  const okEn = validateSignUpInput('  Ali_99 ', 'secret123');
  assert.equal(okEn.valid, true);
  assert.equal(okEn.normalizedIdentifier, 'ali_99');

  const okAr = validateSignUpInput('علي_بغداد', 'secret123');
  assert.equal(okAr.valid, true);
});

test('validateLoginInput accepts both username and admin email identifier', () => {
  assert.equal(validateLoginInput('', 'Admin@2026').valid, false);
  assert.equal(validateLoginInput('admin', '').valid, false);

  const adminByEmail = validateLoginInput(' Admin@Beirut-Menu.IQ ', 'Admin@2026');
  assert.equal(adminByEmail.valid, true);
  assert.equal(adminByEmail.normalizedIdentifier, 'admin@beirut-menu.iq');

  assert.equal(normalizeAuthIdentifier('  ADMIN '), 'admin');
});
