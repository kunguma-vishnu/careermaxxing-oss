import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyTitle } from '../lib/hiring/taxonomy';
import { normalizeLocation } from '../lib/hiring/locations';

// ---------------------------------------------------------------------------
// Title → role family (deterministic, first-match-wins, never forced)
// ---------------------------------------------------------------------------

test('classifyTitle maps common engineering titles', () => {
  assert.equal(classifyTitle('Senior Backend Engineer'), 'backend-engineer');
  assert.equal(classifyTitle('Backend Developer - Payments'), 'backend-engineer');
  assert.equal(classifyTitle('Java Developer'), 'backend-engineer');
  assert.equal(classifyTitle('Frontend Engineer (React)'), 'frontend-engineer');
  assert.equal(classifyTitle('Full Stack Developer'), 'fullstack-engineer');
  assert.equal(classifyTitle('SDET II'), 'sdet-qa');
  assert.equal(classifyTitle('QA Engineer - Automation'), 'sdet-qa');
  assert.equal(classifyTitle('Site Reliability Engineer'), 'devops-sre');
  assert.equal(classifyTitle('DevOps Engineer'), 'devops-sre');
  assert.equal(classifyTitle('Cloud Infrastructure Architect'), 'cloud-engineer');
  assert.equal(classifyTitle('Security Engineer, AppSec'), 'cybersecurity-analyst');
});

test('classifyTitle maps data and AI titles', () => {
  assert.equal(classifyTitle('Data Analyst - Growth'), 'data-analyst');
  assert.equal(classifyTitle('Senior Data Engineer'), 'data-engineer');
  assert.equal(classifyTitle('Data Scientist II'), 'data-scientist');
  assert.equal(classifyTitle('Machine Learning Engineer'), 'ml-engineer');
  assert.equal(classifyTitle('AI Engineer - LLM Applications'), 'ai-engineer');
});

test('classifyTitle maps non-engineering families', () => {
  assert.equal(classifyTitle('Senior Product Manager'), 'product-manager');
  assert.equal(classifyTitle('AI Product Manager'), 'ai-product-manager');
  assert.equal(classifyTitle('Business Analyst'), 'business-analyst');
  assert.equal(classifyTitle('Product Designer'), 'ui-ux-designer');
  assert.equal(classifyTitle('UX Researcher'), 'ux-researcher');
  assert.equal(classifyTitle('Digital Marketing Manager'), 'digital-marketer');
  assert.equal(classifyTitle('Performance Marketing Lead'), 'growth-marketer');
  assert.equal(classifyTitle('Enterprise Account Executive'), 'b2b-sales');
  assert.equal(classifyTitle('Financial Analyst - FP&A'), 'financial-analyst');
  assert.equal(classifyTitle('Customer Success Manager'), 'customer-success-manager');
  assert.equal(classifyTitle('Technical Writer'), 'technical-writer-devrel');
});

test('classifyTitle ordering: specific families win over generic ones', () => {
  // "ux researcher" contains no designer keyword but must not fall into
  // ui-ux-designer via 'ux/ui'-style substrings.
  assert.equal(classifyTitle('Senior UX Researcher, Design Systems'), 'ux-researcher');
  // Product Designer must NOT be product-manager despite the 'product' word.
  assert.equal(classifyTitle('Staff Product Designer'), 'ui-ux-designer');
  // Data platform engineer is data-engineer, not devops (platform engineer).
  assert.equal(classifyTitle('Data Platform Engineer'), 'data-engineer');
});

test('classifyTitle leaves unknown/generic titles uncategorized', () => {
  assert.equal(classifyTitle('Software Engineer II'), null);
  assert.equal(classifyTitle('Chief of Staff'), null);
  assert.equal(classifyTitle('Warehouse Operations Associate'), null);
  assert.equal(classifyTitle('Android Engineer'), null);
});

test('classifyTitle word-boundary acronyms do not match inside words', () => {
  // "sre" must not match inside e.g. a word containing the letters.
  assert.equal(classifyTitle('Treasurer'), null);
  assert.equal(classifyTitle('SRE - Observability'), 'devops-sre');
  // "seo" boundary
  assert.equal(classifyTitle('SEO Specialist'), 'digital-marketer');
});

// ---------------------------------------------------------------------------
// Location → bucket + remote type
// ---------------------------------------------------------------------------

test('normalizeLocation maps metro cities', () => {
  assert.deepEqual(normalizeLocation('Bengaluru, Karnataka, India', null), {
    bucket: 'bangalore',
    remoteType: 'onsite',
  });
  assert.equal(normalizeLocation('Bangalore', null).bucket, 'bangalore');
  assert.equal(normalizeLocation('Hyderabad, India', null).bucket, 'hyderabad');
  assert.equal(normalizeLocation('Chennai', null).bucket, 'chennai');
  assert.equal(normalizeLocation('Pune, Maharashtra', null).bucket, 'pune');
  assert.equal(normalizeLocation('Gurugram, Haryana', null).bucket, 'gurgaon_noida');
  assert.equal(normalizeLocation('Noida', null).bucket, 'gurgaon_noida');
  assert.equal(normalizeLocation('New Delhi', null).bucket, 'gurgaon_noida');
  assert.equal(normalizeLocation('Mumbai, India', null).bucket, 'mumbai');
});

test('normalizeLocation: earliest city mention wins for multi-city strings', () => {
  assert.equal(normalizeLocation('Pune or Bangalore', null).bucket, 'pune');
  assert.equal(normalizeLocation('Bengaluru / Mumbai', null).bucket, 'bangalore');
});

test('normalizeLocation buckets non-metro India as other_india', () => {
  assert.equal(normalizeLocation('Ahmedabad, Gujarat', null).bucket, 'other_india');
  assert.equal(normalizeLocation('India', null).bucket, 'other_india');
  assert.equal(normalizeLocation('Kochi, Kerala, India', null).bucket, 'other_india');
});

test('normalizeLocation remote handling', () => {
  assert.deepEqual(normalizeLocation('Remote - India', null), { bucket: 'remote_india', remoteType: 'remote' });
  assert.equal(normalizeLocation('Remote, Bengaluru', null).bucket, 'remote_india');
  assert.deepEqual(normalizeLocation('Remote', null), { bucket: 'global_remote', remoteType: 'remote' });
  assert.equal(normalizeLocation('Remote - Anywhere', null).bucket, 'global_remote');
  // Geo-restricted remote elsewhere is NOT shown as global remote.
  assert.equal(normalizeLocation('Remote - US', null).bucket, 'non_india');
  assert.equal(normalizeLocation('Remote, Poland', null).bucket, 'non_india');
  // Provider remote hint without the word "remote" in the location.
  assert.equal(normalizeLocation('Bengaluru', 'remote').bucket, 'remote_india');
  assert.equal(normalizeLocation('', 'remote').bucket, 'global_remote');
});

test('normalizeLocation hybrid stays a city bucket with hybrid remote_type', () => {
  assert.deepEqual(normalizeLocation('Bengaluru (Hybrid)', null), { bucket: 'bangalore', remoteType: 'hybrid' });
  assert.equal(normalizeLocation('Mumbai', 'hybrid').remoteType, 'hybrid');
});

test('normalizeLocation buckets non-India locations as non_india', () => {
  assert.equal(normalizeLocation('San Francisco, CA', null).bucket, 'non_india');
  assert.equal(normalizeLocation('Singapore', null).bucket, 'non_india');
  assert.equal(normalizeLocation('London, UK', null).bucket, 'non_india');
  assert.equal(normalizeLocation('', null).bucket, 'non_india');
});
