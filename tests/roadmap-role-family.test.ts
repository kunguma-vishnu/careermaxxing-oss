import test from 'node:test';
import assert from 'node:assert/strict';

import { ROADMAP_ROLE_FAMILY, roadmapRoleFamily, _ALL_ROADMAP_ROLE_IDS_FOR_TEST } from '../lib/roadmap/roleFamily';
import { STAND_LABELS } from '../lib/roleFamilyDimensions';

test('every SUPPORTED_ROLES id has a RoleFamily mapping', () => {
  for (const id of _ALL_ROADMAP_ROLE_IDS_FOR_TEST) {
    assert.ok(ROADMAP_ROLE_FAMILY[id], `SUPPORTED_ROLES id "${id}" is missing from ROADMAP_ROLE_FAMILY`);
  }
});

test('every mapped RoleFamily value is a real bucket in STAND_LABELS', () => {
  for (const family of Object.values(ROADMAP_ROLE_FAMILY)) {
    assert.ok(STAND_LABELS[family], `"${family}" is not a valid RoleFamily bucket`);
  }
});

test('roadmapRoleFamily resolves known ids', () => {
  assert.equal(roadmapRoleFamily('backend_engineer'), 'engineering');
  assert.equal(roadmapRoleFamily('ui_ux_designer'), 'design');
  assert.equal(roadmapRoleFamily('b2b_sales'), 'sales');
});

test('roadmapRoleFamily returns null for unknown/absent ids, never throws', () => {
  assert.equal(roadmapRoleFamily('not_a_real_role'), null);
  assert.equal(roadmapRoleFamily(null), null);
  assert.equal(roadmapRoleFamily(undefined), null);
});
