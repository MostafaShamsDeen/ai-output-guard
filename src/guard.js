'use strict';

const { extractFacts, multisetMinus } = require('./facts');

/**
 * Compare an AI rewrite with its source. The rewrite passes only if it keeps every
 * protected fact and adds none: a model that "tidies" 1,250 into 1,200, drops a link
 * or invents a date fails.
 *
 * @returns {{ ok: boolean, missing: object, added: object }}
 *   missing / added list only the kinds that differ.
 */
function checkRewrite(source, rewrite, options = {}) {
  const before = extractFacts(source, options);
  const after = extractFacts(rewrite, options);
  const missing = {};
  const added = {};
  for (const kind of Object.keys(before)) {
    const lost = multisetMinus(before[kind], after[kind]);
    const extra = multisetMinus(after[kind], before[kind]);
    if (lost.length) missing[kind] = lost;
    if (extra.length) added[kind] = extra;
  }
  const ok = Object.keys(missing).length === 0 && Object.keys(added).length === 0;
  return { ok, missing, added };
}

/**
 * Use the rewrite when it is faithful, otherwise fall back to the original text.
 * Returns the chosen text and why, so the caller can log or show the reason.
 */
function acceptRewrite(source, rewrite, options = {}) {
  if (typeof rewrite !== 'string' || rewrite.trim() === '') {
    return { text: source, accepted: false, reason: 'empty rewrite' };
  }
  const result = checkRewrite(source, rewrite, options);
  if (result.ok) return { text: rewrite, accepted: true, reason: 'all facts kept' };
  return { text: source, accepted: false, reason: describe(result), ...result };
}

function describe({ missing, added }) {
  const parts = [];
  for (const [kind, list] of Object.entries(missing)) parts.push(`dropped ${kind}: ${list.join(', ')}`);
  for (const [kind, list] of Object.entries(added)) parts.push(`added ${kind}: ${list.join(', ')}`);
  return parts.join('; ');
}

module.exports = { checkRewrite, acceptRewrite };
