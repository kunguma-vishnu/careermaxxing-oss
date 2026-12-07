import test from 'node:test';
import assert from 'node:assert/strict';

import { computeDigitalPresence, ROLE_DIGITAL_PRESENCE } from '../lib/roleDigitalPresence';

test('engineering gets GitHub + Portfolio/Website (2 checks)', () => {
  const checks = computeDigitalPresence(
    'github.com/janedoe',
    'Software Engineering',
    ['Backend Engineer']
  );
  assert.deepEqual(checks.map((c) => c.linkType).sort(), ['github', 'portfolio']);
  assert.equal(checks.find((c) => c.linkType === 'github')?.present, true);
  assert.equal(checks.find((c) => c.linkType === 'portfolio')?.present, false);
});

test('design gets Dribbble + Behance + Portfolio/Website (3 checks) and detects all 3 at once', () => {
  const checks = computeDigitalPresence(
    'dribbble.com/janedoe behance.net/janedoe janedoe.design/portfolio',
    'Design',
    ['UI/UX Designer']
  );
  assert.deepEqual(checks.map((c) => c.linkType).sort(), ['behance', 'dribbble', 'portfolio']);
  assert.ok(checks.every((c) => c.present), `expected all 3 present, got ${JSON.stringify(checks)}`);
});

test('sales gets only Portfolio/Website (1 check) — not GitHub', () => {
  const checks = computeDigitalPresence('janesmith.com/portfolio', 'Sales', ['B2B Sales']);
  assert.deepEqual(checks.map((c) => c.linkType), ['portfolio']);
  assert.equal(checks[0].present, true);
});

test('a portfolio link does not double-count as present when it is actually LinkedIn/GitHub/Dribbble/Behance', () => {
  const checks = computeDigitalPresence('linkedin.com/in/janedoe github.com/janedoe', 'Marketing', ['Digital Marketer']);
  assert.equal(checks[0].linkType, 'portfolio');
  assert.equal(checks[0].present, false);
});

test('every AtsRoleFamily in ROLE_DIGITAL_PRESENCE has at least "portfolio" in its check list', () => {
  for (const types of Object.values(ROLE_DIGITAL_PRESENCE)) {
    assert.ok(types.includes('portfolio'), `expected portfolio in ${JSON.stringify(types)}`);
  }
});

test('handles missing/empty rawText and domain/topRoles without throwing', () => {
  assert.doesNotThrow(() => computeDigitalPresence(undefined, undefined, undefined));
  const checks = computeDigitalPresence(undefined, undefined, undefined);
  assert.ok(checks.every((c) => c.present === false));
});
