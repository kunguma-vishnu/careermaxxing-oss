/**
 * Pure, dependency-free tests for lib/content/publish.ts — the validation
 * and leaf-application logic behind PATCH /api/admin/content. No GitHub/
 * network calls; that side is exercised only by the real route.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateChanges, applyChangesToFiles, touchedFilePaths } from '../lib/content/publish.ts';

describe('validateChanges', () => {
  test('accepts a valid change against a real manifest key', () => {
    const errors = validateChanges([{ key: 'shared.footer.tagline', value: 'A new tagline' }]);
    assert.deepEqual(errors, []);
  });

  test('rejects an unknown key', () => {
    const errors = validateChanges([{ key: 'shared.footer.doesNotExist', value: 'x' }]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /unknown content key/);
  });

  test('rejects an empty value', () => {
    const errors = validateChanges([{ key: 'shared.footer.tagline', value: '' }]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /must not be empty/);
  });

  test('rejects a value exceeding maxLength', () => {
    const errors = validateChanges([{ key: 'shared.footer.links.help', value: 'x'.repeat(1000) }]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /exceeds max length/);
  });

  test('rejects an unknown {{token}}', () => {
    const errors = validateChanges([{ key: 'shared.footer.tagline', value: 'Hi {{not.a.real.token}}' }]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /unknown token/);
  });

  test('rejects a known token the key does not allowlist', () => {
    // shared.footer.tagline has no `tokens` allowlist, but {{credits.match}} is a real token.
    const errors = validateChanges([{ key: 'shared.footer.tagline', value: 'Costs {{credits.match}} credit' }]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /not allowed for this key/);
  });

  test('accepts a token the key explicitly allowlists', () => {
    const errors = validateChanges([
      { key: 'shared.nav.credits.tip', value: 'Uses {{credits.match}} and {{credits.teach}} credits.' },
    ]);
    assert.deepEqual(errors, []);
  });

  test('rejects a duplicate key within one batch', () => {
    const errors = validateChanges([
      { key: 'shared.footer.tagline', value: 'a' },
      { key: 'shared.footer.tagline', value: 'b' },
    ]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /duplicate key/);
  });

  test('rejects an empty batch', () => {
    const errors = validateChanges([]);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /no changes submitted/);
  });

  test('collects every violation, not just the first', () => {
    const errors = validateChanges([
      { key: 'shared.footer.tagline', value: '' },
      { key: 'shared.footer.links.help', value: '' },
    ]);
    assert.equal(errors.length, 2);
  });
});

describe('touchedFilePaths', () => {
  test('deduplicates when multiple changes hit the same file', () => {
    const paths = touchedFilePaths([
      { key: 'shared.footer.tagline', value: 'a' },
      { key: 'shared.footer.links.help', value: 'b' },
    ]);
    assert.deepEqual(paths, ['content/shared/footer.json']);
  });

  test('returns one path per distinct file', () => {
    const paths = touchedFilePaths([
      { key: 'shared.footer.tagline', value: 'a' },
      { key: 'shared.nav.brand', value: 'b' },
    ]);
    assert.deepEqual(paths.sort(), ['content/shared/footer.json', 'content/shared/nav.json']);
  });
});

describe('applyChangesToFiles', () => {
  test('updates the targeted leaf and leaves everything else untouched', () => {
    const before = { 'content/shared/footer.json': JSON.stringify({ links: { help: 'Help', privacy: 'Privacy' }, tagline: 'Old tagline' }) };
    const after = applyChangesToFiles(before, [{ key: 'shared.footer.tagline', value: 'New tagline' }]);
    const parsed = JSON.parse(after['content/shared/footer.json']);
    assert.equal(parsed.tagline, 'New tagline');
    assert.equal(parsed.links.help, 'Help');
    assert.equal(parsed.links.privacy, 'Privacy');
  });

  test('applies multiple changes across multiple files in one call', () => {
    const before = {
      'content/shared/footer.json': JSON.stringify({ links: { help: 'Help', privacy: 'Privacy', terms: 'Terms', refundPolicy: 'Refund' }, tagline: 'Old' }),
      'content/shared/nav.json': JSON.stringify({ brand: 'Old Brand', login: 'Login' }),
    };
    const after = applyChangesToFiles(before, [
      { key: 'shared.footer.tagline', value: 'New' },
      { key: 'shared.nav.brand', value: 'New Brand' },
    ]);
    assert.equal(JSON.parse(after['content/shared/footer.json']).tagline, 'New');
    assert.equal(JSON.parse(after['content/shared/nav.json']).brand, 'New Brand');
  });

  test('serializes with a stable, fixed format (2-space indent, trailing newline)', () => {
    const before = { 'content/shared/footer.json': JSON.stringify({ links: { help: 'Help' }, tagline: 'Old' }) };
    const after = applyChangesToFiles(before, [{ key: 'shared.footer.tagline', value: 'New' }]);
    assert.ok(after['content/shared/footer.json'].endsWith('\n'));
    assert.match(after['content/shared/footer.json'], /^\{\n {2}"links"/);
  });

  test('throws if a key resolves to a path that is not an existing string leaf', () => {
    const before = { 'content/shared/footer.json': JSON.stringify({ links: { help: 'Help' }, tagline: 'Old' }) };
    assert.throws(() => applyChangesToFiles(before, [{ key: 'shared.footer.links', value: 'not a leaf' }]));
  });

  test('throws if the required file was not provided', () => {
    assert.throws(() => applyChangesToFiles({}, [{ key: 'shared.footer.tagline', value: 'New' }]));
  });
});
