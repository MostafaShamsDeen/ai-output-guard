'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compare, reviewThreshold } = require('..');

test('compare reports per-field and whole-record agreement', () => {
  const pairs = [
    { id: 'a', auto: { phone: '+1 555 0100', status: 'Valid' }, human: { phone: '+1 555 0100', status: 'valid ' } },
    { id: 'b', auto: { phone: '+1 555 0101', status: 'valid' }, human: { phone: '+1 555 0199', status: 'valid' } },
    { id: 'c', auto: { phone: null, status: 'invalid' }, human: { phone: '', status: 'invalid' } },
  ];
  const r = compare(pairs, ['phone', 'status']);
  assert.equal(r.total, 3);
  assert.equal(r.exact, 2);
  assert.equal(r.perField.phone.rate, 0.6667);
  assert.equal(r.perField.status.rate, 1);
  assert.deepEqual(r.disagreements, [{ id: 'b', field: 'phone', auto: '+1 555 0101', human: '+1 555 0199' }]);
});

test('compare handles an empty set', () => {
  const r = compare([], ['x']);
  assert.deepEqual([r.total, r.exactRate, r.perField.x.rate], [0, 0, 0]);
});

// 100 results: confident answers are right, unsure ones are often wrong.
function sample() {
  const out = [];
  for (let i = 0; i < 100; i++) {
    const confidence = i / 100;
    const correct = confidence >= 0.6 ? true : confidence >= 0.4 ? i % 2 === 0 : i % 4 === 0;
    out.push({ confidence, correct });
  }
  return out;
}

test('reviewThreshold finds the lowest confidence that meets the target', () => {
  const r = reviewThreshold(sample(), { target: 0.98 });
  // 0.60 and up: 40 of 40 right. Adding 0.59 (wrong) and 0.58 (right) gives 41/42 = 97.6%, under target.
  assert.equal(r.threshold, 0.6);
  assert.equal(r.sample, 40);
  assert.equal(r.autoShare, 0.4);
  assert.ok(r.accuracy >= 0.98);
});

test('a lower target lets more records skip review', () => {
  const strict = reviewThreshold(sample(), { target: 0.98 });
  const loose = reviewThreshold(sample(), { target: 0.85 });
  assert.ok(loose.autoShare > strict.autoShare);
});

test('no threshold when nothing reaches the target, or the sample is too small', () => {
  assert.equal(reviewThreshold(sample(), { target: 1.01 }).threshold, null);
  const few = [{ confidence: 0.99, correct: true }, { confidence: 0.98, correct: true }];
  assert.equal(reviewThreshold(few, { target: 0.9, minSample: 20 }).threshold, null);
});

test('records with the same confidence are never split', () => {
  const results = [
    ...Array.from({ length: 20 }, () => ({ confidence: 0.9, correct: true })),
    { confidence: 0.8, correct: true },
    { confidence: 0.8, correct: false },
  ];
  const r = reviewThreshold(results, { target: 0.97 });
  assert.equal(r.threshold, 0.9);
  assert.equal(r.sample, 20);
});
