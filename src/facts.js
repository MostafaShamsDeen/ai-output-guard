'use strict';

// The facts a rewrite must not change: numbers, links, emails, @mentions, ISO dates,
// plus any names the caller says must survive word for word.

const PATTERNS = {
  urls: /\bhttps?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/gi,
  emails: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi,
  mentions: /(?<![\w.])@[a-z0-9_][a-z0-9_.-]*[a-z0-9_]/gi,
  dates: /\b\d{4}-\d{2}-\d{2}\b/g,
  numbers: /(?<![\w.])-?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|(?<![\w.])-?\d+(?:\.\d+)?%?/g,
};

function normalizeNumber(n) {
  return n.replace(/,/g, '');
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Pull the protected facts out of a text. Each kind is returned as a sorted list
 * (duplicates kept), so "3 items at 3 each" has two 3s.
 * URLs, emails and dates are removed before numbers are read, so their digits
 * are not counted twice.
 */
function extractFacts(text, { keep = [] } = {}) {
  let rest = String(text ?? '');
  const facts = {};
  for (const kind of ['urls', 'emails', 'mentions', 'dates']) {
    facts[kind] = (rest.match(PATTERNS[kind]) || []).map((s) => (kind === 'urls' ? s : s.toLowerCase()));
    rest = rest.replace(PATTERNS[kind], ' ');
  }
  facts.numbers = (rest.match(PATTERNS.numbers) || []).map(normalizeNumber);
  facts.names = [];
  for (const name of keep) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, 'giu');
    const found = String(text ?? '').match(re) || [];
    for (let i = 0; i < found.length; i++) facts.names.push(name);
  }
  for (const kind of Object.keys(facts)) facts[kind].sort();
  return facts;
}

// Items in a that b does not have, counting duplicates.
function multisetMinus(a, b) {
  const left = new Map();
  for (const x of b) left.set(x, (left.get(x) || 0) + 1);
  const out = [];
  for (const x of a) {
    const n = left.get(x) || 0;
    if (n > 0) left.set(x, n - 1);
    else out.push(x);
  }
  return out;
}

module.exports = { extractFacts, multisetMinus };
