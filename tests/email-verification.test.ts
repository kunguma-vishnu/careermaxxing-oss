import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '../lib/emailVerification';

test('confirmed email/password user passes', () => {
  assert.equal(
    isEmailVerified({
      email_confirmed_at: '2026-07-22T10:00:00Z',
      app_metadata: { provider: 'email', providers: ['email'] },
    }),
    true
  );
});

test('unconfirmed email/password user is blocked', () => {
  assert.equal(
    isEmailVerified({
      email_confirmed_at: null,
      app_metadata: { provider: 'email', providers: ['email'] },
    }),
    false
  );
});

test('unconfirmed with email_confirmed_at absent entirely is blocked', () => {
  assert.equal(isEmailVerified({ app_metadata: { provider: 'email' } }), false);
});

test('OAuth user passes even without email_confirmed_at', () => {
  assert.equal(
    isEmailVerified({
      email_confirmed_at: null,
      app_metadata: { provider: 'google', providers: ['google'] },
    }),
    true
  );
  assert.equal(
    isEmailVerified({
      email_confirmed_at: null,
      app_metadata: { provider: 'github', providers: ['github'] },
    }),
    true
  );
});

test('user with linked email + OAuth identities passes via the OAuth identity', () => {
  assert.equal(
    isEmailVerified({
      email_confirmed_at: null,
      app_metadata: { provider: 'email', providers: ['email', 'google'] },
    }),
    true
  );
});

test('falls back to singular provider when providers[] is missing', () => {
  assert.equal(isEmailVerified({ app_metadata: { provider: 'google' } }), true);
});

test('no metadata at all is blocked (fail closed)', () => {
  assert.equal(isEmailVerified({}), false);
});

test('403 body carries human text in error and a stable code', () => {
  assert.equal(EMAIL_UNCONFIRMED_BODY.code, 'email_unconfirmed');
  assert.ok(EMAIL_UNCONFIRMED_BODY.error.length > 20);
});
