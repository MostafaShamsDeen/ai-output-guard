# ai-output-guard

Two small checks for putting AI into real operations work, so people review only what the system can't confirm.

![A rewrite that changed 1,250 to 1,200 and dropped @dana is rejected; review threshold chart](docs/hero.png)

1. **Accept an AI rewrite only if it keeps every fact.** A model asked to polish a client update will sometimes round 1,250 to 1,200, drop a link, or invent a date. `acceptRewrite` compares the facts in the original and the rewrite (numbers, links, emails, @mentions, ISO dates, and any names you list) and falls back to the original, with the reason, if anything was lost or added.
2. **Measure automation against people, then decide what still needs review.** `compare` scores automated results against the human answers for the same records, field by field. `reviewThreshold` finds the lowest confidence at which the automation meets your accuracy target, so records above it can skip review and the rest go to a person.

Zero dependencies. Node 18+.

## Why

I build internal tools that move manual work to automation. The pattern that works is the same every time: let the model do the work, check its output against something it cannot argue with, and measure it against what a careful person would have done before anyone relies on it. This repo is that pattern on its own, written from scratch so it can be public.

## Use

```js
const { acceptRewrite } = require('ai-output-guard');

const source = 'Hi @dana, 1,250 guests confirmed for 2026-03-14. Deposit 30%: https://example.com/plan';
const draft = await model.polish(source); // any model

const { text, accepted, reason } = acceptRewrite(source, draft, { keep: ['Northline Studios'] });
// accepted === false, reason === 'dropped numbers: 1250; added numbers: 1200'  -> text is the original
```

```js
const { compare, reviewThreshold } = require('ai-output-guard');

// The same records, answered by the automation and by a person.
const report = compare(pairs, ['phone', 'status']);
// e.g. report.perField.phone.rate -> 0.9667, report.disagreements -> what to look at

// Each automated answer with its confidence and whether the person agreed.
const policy = reviewThreshold(results, { target: 0.98, minSample: 20 });
// e.g. { threshold: 0.6, accuracy: 1, autoShare: 0.4, sample: 40 }
// -> answers at 0.6 confidence or more skip review (40% of the volume); the rest go to a person.
```

## Notes

- Facts are compared as multisets: losing one of two identical numbers fails.
- `1,250` and `1250` count as the same number; `30%` and `30` do not.
- Ties in confidence are never split, and `minSample` stops a threshold being chosen on a few lucky records.
- Text around the facts can be in any language.

## Test

```bash
node --test
```

## License

MIT
