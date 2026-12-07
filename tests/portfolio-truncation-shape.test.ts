import test from 'node:test';
import assert from 'node:assert/strict';

import { computePortfolioResumeShape } from '../lib/ai';

const CALL_CENTER_RESUME = `MOHAMMED FAIZAL
Customer Support Executive
Hyderabad, Telangana | faizal.support@example.com | +91 90000 00101

SUMMARY
Customer support executive with 4 years experience in voice and chat process.

WORK HISTORY

Senior Customer Support Executive — Teleperformance, Hyderabad
Nov 2022 – Present
- Handle inbound calls for a UK telecom client, 70-80 calls per day
- CSAT score 92% average, above team target of 85%
- Selected as SME backup, take escalation calls when team lead is busy

Customer Support Executive — Concentrix, Hyderabad
Aug 2020 – Oct 2022
- Voice process for US e-commerce client, handled orders, refunds and returns
- Maintained AHT of 5.5 minutes against target of 6 minutes

Customer Care Associate — Tech Mahindra BPS, Hyderabad
June 2019 – July 2020
- Domestic telecom process (Hindi and Telugu customers)
- Handled billing complaints, plan changes and network issue tickets

EDUCATION
B.Com, Osmania University, Hyderabad — 2019

SKILLS
Inbound calls, outbound calls, chat support, email support, CRM (Salesforce, Zendesk), MS Office

LANGUAGES
English (fluent), Hindi (fluent), Telugu (native), Urdu`;

const DENSE_FIXTURE = `Arjun Malhotra
Staff Software Engineer

EXPERIENCE

Staff Software Engineer, Northbridge Payments — Bangalore (2022-Present)
- Designed and led the migration of the core ledger service
- Built a real-time fraud-detection pipeline
- Led a team of 6 engineers across 2 squads

Senior Software Engineer, Kartify — Bangalore (2019-2022)
- Built the checkout and payments service
- Designed a multi-region active-active database architecture

PROJECTS

1. Distributed rate limiter (open source) — a Go library.
2. Event-sourcing framework (open source) — a TypeScript library.
3. Real-time collaborative editor — a CRDT-based editor.

EDUCATION
B.Tech Computer Science

SKILLS
Go, TypeScript, Python, Rust, Java, Node.js, React, Next.js, PostgreSQL, MySQL, Redis, Kafka`;

test('computes non-zero word/char counts for any non-empty resume', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  assert.ok(shape.word_count > 0);
  assert.ok(shape.char_count > 0);
});

test('counts roles from date ranges within the experience/work-history section', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  assert.equal(shape.role_count, 3);
});

test('counts bullet lines across the whole document', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  // 3 + 2 + 2 = 7 bullet lines across the three roles.
  assert.equal(shape.bullet_count, 7);
});

test('project_count is 0 when there is no projects section', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  assert.equal(shape.project_count, 0);
});

test('counts numbered project entries within a projects section', () => {
  const shape = computePortfolioResumeShape(DENSE_FIXTURE);
  assert.equal(shape.project_count, 3);
});

test('counts comma-separated skills within a skills section', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  // "Inbound calls, outbound calls, chat support, email support, CRM (Salesforce, Zendesk), MS Office"
  // — 7 comma-separated tokens (the parenthetical "(Salesforce, Zendesk)" splits into 2 on its internal comma;
  // approximate is fine for this purpose, see computePortfolioResumeShape's doc comment).
  assert.equal(shape.skills_count, 7);
});

test('skills section stops at the next known heading, never bleeds into languages', () => {
  const shape = computePortfolioResumeShape(CALL_CENTER_RESUME);
  assert.ok(shape.skills_count < 10, 'skills_count should not have absorbed the LANGUAGES section');
});

test('dense fixture (fewer, denser roles) reports more skills than the sparse call-center resume', () => {
  const dense = computePortfolioResumeShape(DENSE_FIXTURE);
  const sparse = computePortfolioResumeShape(CALL_CENTER_RESUME);
  assert.equal(dense.role_count, 2);
  assert.ok(dense.skills_count > sparse.skills_count);
});

test('never throws and returns all-zero shape for empty input', () => {
  const shape = computePortfolioResumeShape('');
  assert.deepEqual(shape, {
    word_count: 0,
    char_count: 0,
    role_count: 0,
    bullet_count: 0,
    project_count: 0,
    skills_count: 0,
  });
});

test('handles null/undefined input without throwing', () => {
  const shape = computePortfolioResumeShape(undefined as unknown as string);
  assert.equal(shape.word_count, 0);
  assert.equal(shape.char_count, 0);
});
