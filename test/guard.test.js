'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractFacts, checkRewrite, acceptRewrite } = require('..');

const SOURCE = 'Hi @dana, the venue confirmed 1,250 guests for 2026-03-14. Deposit is 30% (AED 4,500.50). Plan: https://example.com/plan?id=7 or mail ops@example.com.';

test('reads numbers, links, emails, mentions and dates without double counting', () => {
  const f = extractFacts(SOURCE);
  assert.deepEqual(f.urls, ['https://example.com/plan?id=7']);
  assert.deepEqual(f.emails, ['ops@example.com']);
  assert.deepEqual(f.mentions, ['@dana']);
  assert.deepEqual(f.dates, ['2026-03-14']);
  assert.deepEqual(f.numbers, ['1250', '30%', '4500.50']);
});

test('a reworded text that keeps every fact passes', () => {
  const rewrite = 'Hello @dana: 1250 guests are confirmed for 2026-03-14. The deposit is 30%, AED 4,500.50. See https://example.com/plan?id=7 or write to ops@example.com.';
  assert.equal(checkRewrite(SOURCE, rewrite).ok, true);
});

test('a changed number fails and says which', () => {
  const rewrite = SOURCE.replace('1,250', '1,200');
  const r = checkRewrite(SOURCE, rewrite);
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing.numbers, ['1250']);
  assert.deepEqual(r.added.numbers, ['1200']);
});

test('a dropped link or mention fails', () => {
  assert.deepEqual(checkRewrite(SOURCE, SOURCE.replace(' https://example.com/plan?id=7', '')).missing.urls, ['https://example.com/plan?id=7']);
  assert.deepEqual(checkRewrite(SOURCE, SOURCE.replace('@dana', 'Dana')).missing.mentions, ['@dana']);
});

test('an invented fact fails', () => {
  const r = checkRewrite(SOURCE, SOURCE + ' Doors open 2026-03-13.');
  assert.deepEqual(r.added.dates, ['2026-03-13']);
});

test('duplicates count: losing one of two identical numbers fails', () => {
  assert.equal(checkRewrite('3 boxes of 3', '3 boxes').ok, false);
});

test('protected names must survive word for word', () => {
  const keep = ['Northline Studios'];
  assert.equal(checkRewrite('Shoot for Northline Studios', 'Northline Studios shoot', { keep }).ok, true);
  assert.deepEqual(checkRewrite('Shoot for Northline Studios', 'Shoot for Northline', { keep }).missing.names, ['Northline Studios']);
});

test('acceptRewrite falls back to the source with a reason', () => {
  const bad = acceptRewrite(SOURCE, SOURCE.replace('30%', '35%'));
  assert.equal(bad.accepted, false);
  assert.equal(bad.text, SOURCE);
  assert.match(bad.reason, /dropped numbers: 30%/);
  assert.equal(acceptRewrite(SOURCE, '  ').reason, 'empty rewrite');
  const good = acceptRewrite('Total 12', 'The total is 12.');
  assert.deepEqual([good.accepted, good.text], [true, 'The total is 12.']);
});

test('works for Arabic text around the facts', () => {
  assert.equal(checkRewrite('Budget 4,500 due 2026-03-14', 'الميزانية 4,500 بتاريخ 2026-03-14').ok, true);
});
