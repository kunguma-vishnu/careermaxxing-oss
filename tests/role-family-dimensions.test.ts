import test from 'node:test';
import assert from 'node:assert/strict';

import { classifyRoleFamily, getStandLabels, STAND_LABELS } from '../lib/roleFamilyDimensions';

test('classifies a video editor into creative_media, not engineering', () => {
  assert.equal(classifyRoleFamily('Video Editing', ['Senior Video Editor', 'Motion Graphics Artist']), 'creative_media');
});

test('classifies a backend engineer into engineering', () => {
  assert.equal(classifyRoleFamily('Software Engineering', ['Backend Engineer', 'Software Developer']), 'engineering');
});

test('classifies a data analyst into data', () => {
  assert.equal(classifyRoleFamily('Data Analytics', ['Data Analyst']), 'data');
});

test('classifies a product manager into product_business', () => {
  assert.equal(classifyRoleFamily('Product Management', ['Product Manager', 'Product Owner']), 'product_business');
});

test('classifies a UI/UX designer into design', () => {
  assert.equal(classifyRoleFamily('Design', ['UI/UX Designer']), 'design');
});

test('classifies a digital marketer into marketing', () => {
  assert.equal(classifyRoleFamily('Marketing', ['Digital Marketer', 'SEO Specialist']), 'marketing');
});

test('classifies B2B sales into sales', () => {
  assert.equal(classifyRoleFamily('Sales', ['B2B Sales', 'Account Executive']), 'sales');
});

test('classifies a financial analyst into finance', () => {
  assert.equal(classifyRoleFamily('Finance', ['Financial Analyst']), 'finance');
});

test('falls back to general for unrecognized/empty domain', () => {
  assert.equal(classifyRoleFamily('', []), 'general');
  assert.equal(classifyRoleFamily(undefined, undefined), 'general');
  assert.equal(classifyRoleFamily('Warehouse Operations', ['Logistics Coordinator']), 'general');
});

test('the video-editor "Where You Stand" labels never contain "System Design"', () => {
  const labels = getStandLabels('Video Editing', ['Senior Video Editor']);
  const allLabels = Object.values(labels);
  assert.ok(!allLabels.some((l) => l.toLowerCase().includes('system design')));
  assert.deepEqual(labels, STAND_LABELS.creative_media);
});

test('every family provides exactly 3 non-empty, role-specific labels — no universal 4th dimension', () => {
  for (const family of Object.keys(STAND_LABELS) as (keyof typeof STAND_LABELS)[]) {
    const set = STAND_LABELS[family];
    assert.equal(Object.keys(set).length, 3);
    assert.deepEqual(Object.keys(set).sort(), ['achievement', 'expertise', 'impact']);
    for (const v of Object.values(set)) {
      assert.ok(typeof v === 'string' && v.trim().length > 0);
    }
  }
});

test('"Shortlist Readiness" and "Resume Presentation" no longer appear anywhere in the label set', () => {
  for (const family of Object.keys(STAND_LABELS) as (keyof typeof STAND_LABELS)[]) {
    const values = Object.values(STAND_LABELS[family]);
    assert.ok(!values.some((v) => v.toLowerCase().includes('presentation')));
    assert.ok(!values.some((v) => v.toLowerCase().includes('shortlist')));
  }
});

test('no two families share every label verbatim (labels are actually role-specific, not disguised universals)', () => {
  const families = Object.keys(STAND_LABELS) as (keyof typeof STAND_LABELS)[];
  const serialized = families.map((f) => JSON.stringify(STAND_LABELS[f]));
  assert.equal(new Set(serialized).size, families.length, 'expected every family to have a unique label set');
});
