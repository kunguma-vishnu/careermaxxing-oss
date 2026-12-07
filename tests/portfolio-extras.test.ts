import test from 'node:test';
import assert from 'node:assert/strict';

import {
  sanitizePortfolioExtras,
  readPortfolioExtras,
  hasAnyExtras,
  clampRating,
  EXTRAS_LIMITS,
  EMPTY_EXTRAS,
} from '../lib/portfolio/extras';

test('an untouched form sanitizes to {} so no extra sections render', () => {
  assert.deepEqual(sanitizePortfolioExtras({}), {});
  assert.deepEqual(sanitizePortfolioExtras(undefined), {});
  assert.deepEqual(sanitizePortfolioExtras(null), {});
  assert.deepEqual(sanitizePortfolioExtras('nonsense'), {});
  assert.deepEqual(sanitizePortfolioExtras({ hobbies: [], languages: [] }), {});
});

test('blank and whitespace-only rows are dropped, not stored as empty bullets', () => {
  const out = sanitizePortfolioExtras({
    hobbies: ['Chess', '   ', ''],
    languages: [
      { name: 'Tamil', proficiency: 'Native' },
      { name: '  ', proficiency: 'Fluent' },
    ],
    references: [{ name: '', title: 'Manager', contact: 'x@y.com' }],
    skill_ratings: [{ name: '', rating: 5 }],
  });
  assert.deepEqual(out.hobbies, ['Chess']);
  assert.deepEqual(out.languages, [{ name: 'Tamil', proficiency: 'Native' }]);
  assert.equal(out.references, undefined);
  assert.equal(out.skill_ratings, undefined);
});

test('a reference keeps blank title/contact as long as it has a name', () => {
  const out = sanitizePortfolioExtras({ references: [{ name: 'A. Rao' }] });
  assert.deepEqual(out.references, [{ name: 'A. Rao', title: '', contact: '' }]);
});

test('ratings clamp to 1-5 integers', () => {
  assert.equal(clampRating(0), 1);
  assert.equal(clampRating(-4), 1);
  assert.equal(clampRating(9), 5);
  assert.equal(clampRating(3.6), 4);
  assert.equal(clampRating('4'), 4);
  assert.equal(clampRating('abc'), 1);
  assert.equal(clampRating(undefined), 1);
  assert.equal(clampRating(NaN), 1);
});

test('list lengths and field lengths are capped', () => {
  const many = Array.from({ length: 40 }, (_, i) => `Hobby ${i}`);
  const out = sanitizePortfolioExtras({
    hobbies: many,
    skill_ratings: many.map((n) => ({ name: n, rating: 3 })),
  });
  assert.equal(out.hobbies!.length, EXTRAS_LIMITS.hobbies.max);
  assert.equal(out.skill_ratings!.length, EXTRAS_LIMITS.skill_ratings.max);

  const long = 'x'.repeat(500);
  const capped = sanitizePortfolioExtras({ hobbies: [long] });
  assert.equal(capped.hobbies![0].length, EXTRAS_LIMITS.hobbies.nameLength);
});

test('sanitize is idempotent', () => {
  const input = {
    hobbies: ['Cycling'],
    references: [{ name: 'R', title: 'T', contact: 'C' }],
    languages: [{ name: 'English', proficiency: 'Fluent' }],
    skill_ratings: [{ name: 'Leadership', rating: 4 }],
    tool_ratings: [{ name: 'Figma', rating: 5 }],
  };
  const once = sanitizePortfolioExtras(input);
  assert.deepEqual(sanitizePortfolioExtras(once), once);
});

test('unknown keys are dropped rather than persisted', () => {
  const out = sanitizePortfolioExtras({ hobbies: ['Chess'], evil: 'payload', about: 'override' });
  assert.deepEqual(Object.keys(out), ['hobbies']);
});

test('readPortfolioExtras tolerates legacy null rows', () => {
  assert.deepEqual(readPortfolioExtras(null), EMPTY_EXTRAS);
  assert.deepEqual(readPortfolioExtras(undefined), EMPTY_EXTRAS);
  assert.deepEqual(readPortfolioExtras({ hobbies: ['Chess'] }), { hobbies: ['Chess'] });
});

test('hasAnyExtras gates whole layout regions', () => {
  assert.equal(hasAnyExtras(null), false);
  assert.equal(hasAnyExtras({}), false);
  assert.equal(hasAnyExtras({ hobbies: [] }), false);
  assert.equal(hasAnyExtras({ hobbies: ['Chess'] }), true);
  assert.equal(hasAnyExtras({ tool_ratings: [{ name: 'Figma', rating: 5 }] }), true);
});
