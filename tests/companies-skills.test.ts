import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { extractTitleSkills, normalizeSkill, normalizeSkills, skillLabel } from '../lib/companies/skills';

/**
 * Covers the deterministic skill alias table for /companies:
 *  - candidate skill strings normalize onto canonical ids (Spring Boot /
 *    spring, Postgres / PostgreSQL, JS / JavaScript, K8s / Kubernetes)
 *  - job-title extraction respects word boundaries (no "go" inside
 *    "Go-To-Market", no "excel" inside "Excellence")
 * NOT covered: scoring math (companies-score.test.ts) and grouping
 * (companies-aggregate.test.ts).
 */

describe('normalizeSkill aliases', () => {
  test('maps common aliases onto one canonical id', () => {
    assert.equal(normalizeSkill('Spring Boot'), 'spring-boot');
    assert.equal(normalizeSkill('spring'), 'spring-boot');
    assert.equal(normalizeSkill('PostgreSQL'), 'postgresql');
    assert.equal(normalizeSkill('Postgres'), 'postgresql');
    assert.equal(normalizeSkill('JS'), 'javascript');
    assert.equal(normalizeSkill('JavaScript'), 'javascript');
    assert.equal(normalizeSkill('K8s'), 'kubernetes');
    assert.equal(normalizeSkill('Node'), 'nodejs');
    assert.equal(normalizeSkill('C#'), 'dotnet');
  });

  test('finds a known alias inside a longer skill string', () => {
    assert.equal(normalizeSkill('REST APIs with Spring Boot'), 'spring-boot');
    assert.equal(normalizeSkill('Microsoft Power BI dashboards'), 'power-bi');
  });

  test('unknown skills return null and are dropped from the set', () => {
    assert.equal(normalizeSkill('Underwater Basket Weaving'), null);
    const set = normalizeSkills(['Java', 'java', 'Nonsense', '  ']);
    assert.deepEqual(Array.from(set), ['java']);
  });
});

describe('extractTitleSkills', () => {
  test('extracts canonical skills from job titles', () => {
    assert.deepEqual(extractTitleSkills('Senior Java Developer'), ['java']);
    assert.ok(extractTitleSkills('React / Node.js Engineer').includes('react'));
    assert.ok(extractTitleSkills('React / Node.js Engineer').includes('nodejs'));
    assert.deepEqual(extractTitleSkills('Data Engineer (Spark, Snowflake)'), ['spark', 'snowflake']);
  });

  test('single-token aliases respect word boundaries', () => {
    assert.deepEqual(extractTitleSkills('Go-To-Market Manager'), []);
    assert.deepEqual(extractTitleSkills('Excellence Program Manager'), []);
    assert.deepEqual(extractTitleSkills('Golang Backend Engineer'), ['golang']);
  });

  test('titles with no recognizable skill token yield an empty list', () => {
    assert.deepEqual(extractTitleSkills('Software Engineer II'), []);
    assert.deepEqual(extractTitleSkills('Product Manager'), []);
  });
});

describe('skillLabel', () => {
  test('returns the display label, falling back to the id', () => {
    assert.equal(skillLabel('spring-boot'), 'Spring Boot');
    assert.equal(skillLabel('not-a-skill'), 'not-a-skill');
  });
});
