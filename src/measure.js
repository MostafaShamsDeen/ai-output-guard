'use strict';

// Measure automated results against what a person decided for the same records,
// and find how confident the automation must be before its answer can skip review.

const same = (a, b) => normalize(a) === normalize(b);
function normalize(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * @param {Array<{ id?: string, auto: object, human: object }>} pairs
 * @param {string[]} fields the fields to compare
 * @returns per-field agreement, whole-record agreement and every disagreement
 */
function compare(pairs, fields) {
  const perField = Object.fromEntries(fields.map((f) => [f, { agree: 0, total: 0, rate: 0 }]));
  const disagreements = [];
  let exact = 0;
  for (const [i, { id, auto, human }] of pairs.entries()) {
    let all = true;
    for (const f of fields) {
      const ok = same(auto?.[f], human?.[f]);
      perField[f].total++;
      if (ok) perField[f].agree++;
      else {
        all = false;
        disagreements.push({ id: id ?? i, field: f, auto: auto?.[f] ?? null, human: human?.[f] ?? null });
      }
    }
    if (all) exact++;
  }
  for (const f of fields) perField[f].rate = ratio(perField[f].agree, perField[f].total);
  return { total: pairs.length, exact, exactRate: ratio(exact, pairs.length), perField, disagreements };
}

/**
 * Pick the lowest confidence threshold at which automated answers are at least
 * `target` accurate (checked against the human answers). Records at or above it can
 * skip review; everything below goes to a person.
 *
 * @param {Array<{ confidence: number, correct: boolean }>} results
 * @param {{ target?: number, minSample?: number }} options
 *   minSample stops a threshold being chosen on a handful of lucky records.
 * @returns {{ threshold: number|null, accuracy: number, autoShare: number, sample: number }}
 *   threshold null = no level reaches the target; everything stays with people.
 */
function reviewThreshold(results, { target = 0.98, minSample = 20 } = {}) {
  const sorted = [...results].sort((a, b) => b.confidence - a.confidence);
  let best = { threshold: null, accuracy: 0, autoShare: 0, sample: 0 };
  let correct = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].correct) correct++;
    const n = i + 1;
    const next = sorted[i + 1];
    if (next && next.confidence === sorted[i].confidence) continue; // keep ties together
    const accuracy = correct / n;
    if (n >= minSample && accuracy >= target) {
      best = { threshold: sorted[i].confidence, accuracy: round(accuracy), autoShare: ratio(n, sorted.length), sample: n };
    }
  }
  return best;
}

const round = (x) => Math.round(x * 10000) / 10000;
const ratio = (a, b) => (b === 0 ? 0 : round(a / b));

module.exports = { compare, reviewThreshold };
