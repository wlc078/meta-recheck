'use strict';
const assert = require('node:assert/strict');
const { scan } = require('./check.js');

// Synthetic inputs. Each test has a specified outcome, including abstentions.
const cases = [
  ['RR 0.82 (95% CI 0.70 to 0.96; P = .03)', 'RR', ''],
  ['MD = −0.3, 95% CI −0.8 to 0.2, P < .001', 'MD', 'mismatch'],
  ['OR 1.5 (95% CI, 1.2–2.1), p = .765.', 'OR', 'mismatch'],
  ['HR 0.9 [95% CI 0.70,1.05], P = .02', 'HR', 'mismatch'],
  ['RR 1.37; 95% CI: 1.10–1.45; p > 0.05', 'RR', 'mismatch'],
  ['RD −0.02, 95% CI (−0.05, −0.01), P ≥ .07', 'RD', 'mismatch'],
  ['SMD = -.2 [95% CI -.5–-.1]; p = .4', 'SMD', 'mismatch'],
  ['Hazard ratio 0.67 (95% CI 0.81–0.90)', 'HR', 'outside'],
  ['odds ratio 0.70 (95% CI 0.50–0.60)', 'OR', 'outside'],
  ['MD: 1.2, 95% CI 1.22–2.10', 'MD', 'rounding could'],
  ['mean difference -0.20, 95% CI −0.10–−0.30', 'MD', 'Reversed'],
  ['risk ratio 1.25, 95% confidence interval: 1.33—1.11', 'RR', 'Reversed'],
  ['Relative risk: .12, 95% CI 0.00 to 0.47', 'RR', 'Nonpositive'],
  ['OR -0.30, 95% CI -0.50 to -0.10', 'OR', 'Nonpositive'],
  ['RR 1.2, 95% CI 1.00–1.30, P = .010', 'RR', ''],
  ['MD 0.08, 95% CI −0.00–0.16, P > .05', 'MD', ''],
  ['RD -.1 (95% CI −0.2 to 0.01), P = 0.05', 'RD', ''],
  ['RR .85 (95% CI .6–.92), P ≥ .05', 'RR', ''],
  ['RR .85 (95% CI .6–1.2), P ≤ .05', 'RR', ''],
  ['RR .85 (95% CI .6–1.2), P ≤ .049', 'RR', 'mismatch'],
  ['RR .85 (95% CI .6–1.2), P < .05', 'RR', 'mismatch'],
  ['RR .85 (95% CI .6–1.2), P < .1', 'RR', ''],
  ['OR 1.1 (95% CI 1.01 to 1.20), P = .051', 'OR', 'mismatch'],
  ['Standardised mean difference: .3 [95% CI, .1-.5], P=.010', 'SMD', ''],
  ['Standardized mean difference 0.30, 95% CI [0.05, 0.55]', 'SMD', ''],
  ['Risk difference -.20 (95%CI -.46,+.06); P < 0', 'RD', 'Impossible'],
  ['RR 0.80, 95% CI 0.70–0.99; P=1.5', 'RR', 'Impossible'],
  ['OR 0.8 (95% CI 0.4–0.9), P for heterogeneity = .4', 'OR', ''],
  ['OR 0.8 (95% CI 0.4–0.9), P = .4 for interaction', 'OR', ''],
  ['MD 1.2 (95% CI 1.1–1.3). P = .3', 'MD', ''],
  ['OR 0.8 (95% CI 0.4–0.9), P = 4e-4', 'OR', ''],
  ['RR 0.82 (90% CI 0.70 to 0.96)', null],
  ['HR 0.22 (95% CrI 0.2 to 0.3)', null],
  ['RR 0.82 (95% CI 0.7 to 9.6E-1)', null],
  ['RR 0.82 (95% CI 0.70 to\n0.96)', null],
  ['ARR 0.82 (95% CI 0.70 to 0.96)', null],
  ['95% CI 0.7 to 1.2', null],
  ['MD 0.82 (95% CI 0.70 to 0.96%)', null],
  ['', null]
];
let flagged = 0, recognized = 0;
for (const [text, measure, issue] of cases) {
  const hits = scan(text);
  assert.equal(hits.length, measure ? 1 : 0, text);
  if (!measure) continue;
  recognized++;
  assert.equal(hits[0].measure, measure, text);
  assert.equal(hits[0].issues.length, issue ? 1 : 0, text);
  if (issue) {
    flagged++;
    assert.ok(hits[0].issues[0].includes(issue), text + ': ' + hits[0].issues[0]);
  }
}
const a = cases[0][0], b = cases[1][0];
const hits = scan('\r\nFirst: ' + a + '. Then: ' + b + '.\r\r' + a + '\n' + b);
assert.deepEqual(hits.map(x => x.line), [2, 2, 4, 5]);
assert.deepEqual(hits.map(x => x.excerpt), [a, b, a, b]);
assert.deepEqual([hits[1].estimate, hits[1].lower, hits[1].upper], [-0.3, -0.8, 0.2]);
assert.throws(() => scan(null), TypeError);
assert.deepEqual(scan('RR   0.8, 95% CI ' + '9'.repeat(200000)), []);
console.log('Text checks passed:', cases.length, 'synthetic cases,', recognized, 'recognized,',
  flagged, 'flagged, plus source-line, excerpt, value, input and long-line checks.');
