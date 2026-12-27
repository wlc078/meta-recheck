/* Meta Recheck | Offline checks for explicitly reported 95% confidence intervals. */
(function (root) {
  'use strict';

  const labels = {
    'risk ratio': 'RR', 'relative risk': 'RR', 'odds ratio': 'OR', 'hazard ratio': 'HR',
    'mean difference': 'MD', 'standardized mean difference': 'SMD',
    'standardised mean difference': 'SMD', 'risk difference': 'RD'
  };
  const ratios = new Set(['RR', 'OR', 'HR']);
  const number = '[+-]?(?:[0-9]{1,12}(?:\\.[0-9]{1,12})?|\\.[0-9]{1,12})';
  const label = '\\b(RR|OR|HR|SMD|MD|RD|' + Object.keys(labels).join('|') + ')\\b';
  // Bound token lengths. A line may contain several complete results.
  const intervalPattern = label + '\\s{0,12}(?:[=:]\\s{0,12})?(' + number + ')' +
    '\\s{0,12}(?:[,;]\\s{0,12})?(?:[([]\\s{0,12})?95\\s{0,4}%\\s{0,12}' +
    '(?:CI|confidence\\s{1,12}interval)\\b\\s{0,12}(?:[:,=]\\s{0,12})?(?:[([]\\s{0,12})?' +
    '(' + number + ')\\s{0,12}(?:to|-|,)\\s{0,12}(' + number + ')' +
    '(?=$|[\\s)\\];]|,(?![0-9])|\\.(?![0-9]))';
  // Avoid pairing labelled subgroup, interaction or heterogeneity P values.
  const pairedP = new RegExp(
    '^\\s{0,12}[)\\]]{0,2}\\s{0,12}[,;]\\s{0,12}P\\s{0,12}' +
    '(<=|>=|[=<>≤≥])\\s{0,12}(' + number + ')' +
    '(?=\\s{0,12}(?:$|[)\\];]|,(?![0-9])|\\.(?![0-9])))', 'i'
  );

  // A token displayed to d decimal places may differ from its source by
  // half a unit in that place. Include a guard for floating-point arithmetic.
  function rounded(token) {
    const n = Number(token);
    const decimals = (token.split('.')[1] || '').length;
    const pad = 0.5 * Math.pow(10, -decimals) + 4 * Number.EPSILON * Math.max(1, Math.abs(n));
    return { n, min: n - pad, max: n + pad };
  }

  function checkP(op, token, lo, hi, ref, issues) {
    const p = rounded(token);
    if (p.n < 0 || p.n > 1 || (op === '<' && p.n === 0) || (op === '>' && p.n === 1)) {
      issues.push('Impossible reported P value or bound. Check transcription.');
      return;
    }
    const below = (op === '=' && p.max < 0.05) ||
      (op === '<' && p.n <= 0.05) || ((op === '<=' || op === '≤') && p.n < 0.05);
    const above = (op === '=' && p.min > 0.05) ||
      (op === '>' && p.n >= 0.05) || ((op === '>=' || op === '≥') && p.n > 0.05);
    const crosses = lo.max < ref && hi.min > ref;
    const excludes = lo.min > ref || hi.max < ref;
    if ((below && crosses) || (above && excludes)) {
      issues.push('Possible CI/P mismatch. Verify that both use the same two-sided test and model.');
    }
  }

  function scan(text) {
    if (typeof text !== 'string') throw new TypeError('Expected plain text.');
    const out = [];
    const interval = new RegExp(intervalPattern, 'gi');
    text.split(/\r\n|[\n\r\u2028\u2029]/).forEach((raw, index) => {
      // One-for-one substitutions keep indices aligned with the source.
      const line = raw.replace(/[\u2010-\u2014\u2212\uFE63\uFF0D]/g, '-');
      let m;
      while ((m = interval.exec(line))) {
        const measure = labels[m[1].toLowerCase()] || m[1].toUpperCase();
        // A log ratio has null 0. Skip explicit log scales instead of treating them as ratios.
        if (ratios.has(measure) &&
            /\b(?:log(?:arithm(?:ic)?)?|ln)(?:[-\s(]+(?:of\s+(?:the\s+)?)?)?$/i.test(line.slice(Math.max(0,m.index-48),m.index))) continue;
        // A split decimal is ambiguous. Never read the leading digit alone.
        if (/^\.\s+[0-9]/.test(line.slice(interval.lastIndex))) continue;
        const ref = ratios.has(measure) ? 1 : 0;
        const point = rounded(m[2]), lo = rounded(m[3]), hi = rounded(m[4]);
        const issues = [];
        const invalid = ref === 1 && Math.min(point.n, lo.n, hi.n) <= 0;
        if (invalid) issues.push('Nonpositive ratio or limit. Check rounding to zero, scale and transcription.');
        if (lo.n > hi.n) {
          issues.push('Reversed CI limits. Check order and precision.');
        } else if (point.n < lo.n || point.n > hi.n) {
          issues.push(point.max < lo.min || point.min > hi.max
            ? 'Estimate outside the printed CI. Check the source and interval method.'
            : 'Estimate outside the printed CI. Different rounding could explain this.');
        }
        let end = interval.lastIndex;
        const p = pairedP.exec(line.slice(end, end + 160));
        if (p && !/^\.\s+[0-9]/.test(line.slice(end+p[0].length))) {
          if (!invalid && lo.n <= hi.n) checkP(p[1], p[2], lo, hi, ref, issues);
          end += p[0].length;
        }
        // Retain closing brackets when presenting the original excerpt.
        end += /^[)\]]{0,2}/.exec(line.slice(end, end + 2))[0].length;
        out.push({
          line: index + 1, excerpt: raw.slice(m.index, end), measure,
          estimate: point.n, lower: lo.n, upper: hi.n, issues
        });
      }
    });
    return out;
  }

  const api = Object.freeze({ scan });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MetaCheck = api;
})(typeof self === 'undefined' ? this : self);
