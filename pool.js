/* Meta Recheck 0.1.0 | Independent two-arm studies, inverse variance only. */
(function (root, build) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = build();
  else root.MetaPool = build();
})(globalThis, function () {
  "use strict";
  const Z95 = 1.959963984540054;
  const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

  function requireThat(ok, message) {
    if (!ok) throw new Error(message);
  }
  function number(value, label) {
    const text = typeof value === "string" ? value.trim() : String(value);
    requireThat((typeof value === "number" || typeof value === "string") &&
      DECIMAL.test(text) && Number.isFinite(Number(text)) &&
      !(Number(text) === 0 && /[1-9]/.test(text.split(/[eE]/)[0])),
      label + " must be a finite decimal number.");
    return Number(text);
  }
  function count(value, label) {
    const n = number(value, label);
    requireThat(Number.isSafeInteger(n) && n >= 0 &&
      (typeof value === "number" || /^\+?\d+(?:\.0*)?$/.test(value.trim())),
      label + " must be a nonnegative integer.");
    return n;
  }
  function positive(x, label) {
    requireThat(Number.isFinite(x) && x > 0, label + " must be positive and finite.");
    return x;
  }
  function sum(items, term) {
    let s = 0, residual = 0;
    for (const item of items) {
      const y = term(item) - residual;
      const t = s + y;
      residual = (t - s) - y;
      s = t;
    }
    requireThat(Number.isFinite(s), "Numerical overflow. Check units and standard errors.");
    return s;
  }

  // Two-sided normal tail Q(1/2, z^2/2). Lower series near zero,
  // upper continued fraction elsewhere to avoid subtracting a CDF near 1.
  function normalP(z) {
    const x = z * z / 2;
    if (x === 0) return 1;
    if (x > 750) return 0;
    const scale = Math.exp(-x) * Math.sqrt(x / Math.PI);
    if (x < 1.5) {
      let term = 2, series = term;
      for (let n = 1; n <= 100; n++) {
        term *= x / (0.5 + n);
        series += term;
        if (term <= series * Number.EPSILON) return 1 - series * scale;
      }
    } else {
      let b = x + 0.5, c = 1e200, d = 1 / b, h = d;
      for (let n = 1; n <= 300; n++) {
        const a = n * (0.5 - n);
        b += 2;
        d = 1 / (b + a * d);
        c = b + a / c;
        const change = d * c;
        h *= change;
        if (Math.abs(change - 1) <= 4 * Number.EPSILON) return scale * h;
      }
    }
    throw new Error("Normal probability failed to converge.");
  }

  function extract(rows, measure, correction, warnings) {
    const data = [], seen = new Set();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], prefix = "Row " + (i + 1) + ": ";
      requireThat(row && typeof row === "object" && typeof row.study === "string" &&
        row.study.trim(), prefix + "study label required.");
      const study = row.study.trim();
      requireThat(!seen.has(study), prefix + "duplicate study label " + study + ".");
      seen.add(study);
      let y, v;
      if (measure === "MD") {
        y = number(row.estimate, prefix + "estimate");
        v = positive(number(row.se, prefix + "SE"), prefix + "SE") ** 2;
      } else {
        const [e1, n1, e0, n0] = ["events1", "total1", "events0", "total0"]
          .map(key => count(row[key], prefix + key));
        requireThat(n1 && n0 && e1 <= n1 && e0 <= n0,
          prefix + "totals must be positive and events cannot exceed totals.");
        if ((!e1 && !e0) || (e1 === n1 && e0 === n0)) {
          warnings.push(study + ": excluded because both groups have " +
            (e1 ? "all events." : "zero events."));
          continue;
        }
        let a = e1, b = n1 - e1, c = e0, d = n0 - e0;
        if (!a || !b || !c || !d) {
          if (correction === "half") {
            a += 0.5; b += 0.5; c += 0.5; d += 0.5;
            warnings.push(study + ": added 0.5 to all four cells due to a zero cell.");
          } else {
            requireThat(measure === "RR" && a && c,
              prefix + "zero cell prevents estimation. Check the planned correction or method.");
            warnings.push(study + ": one group has all events. Uncorrected RR used.");
          }
        }
        if (measure === "RR") {
          y = Math.log((a / (a + b)) / (c / (c + d)));
          v = b / (a * (a + b)) + d / (c * (c + d));
        } else {
          y = Math.log((a * d) / (b * c));
          v = 1 / a + 1 / b + 1 / c + 1 / d;
        }
      }
      positive(v, prefix + "within-study variance");
      data.push({ study, y, v, w: positive(1 / v, prefix + "weight") });
    }
    requireThat(data.length >= 2, "At least two informative studies are required. " +
      warnings.join(" "));
    return data;
  }

  function analyze(rows, options = {}) {
    requireThat(Array.isArray(rows), "Expected an array of study rows.");
    const { measure = "RR", model = "common", correction = "none" } = options;
    requireThat(["RR", "OR", "MD"].includes(measure), "Choose RR, OR or MD.");
    requireThat(["common", "dl"].includes(model), "Choose common or dl.");
    requireThat(["none", "half"].includes(correction), "Choose none or half.");
    const warnings = [];
    if (measure === "MD" && correction !== "none") {
      warnings.push("Continuity correction is inapplicable to mean differences.");
    }
    const data = extract(rows, measure, correction, warnings), k = data.length;
    const W = sum(data, r => r.w);
    const mean = sum(data, r => (r.w / W) * r.y);
    const q = sum(data, r => r.w * (r.y - mean) ** 2);
    const i2 = q > k - 1 ? 100 * ((q - (k - 1)) / q) : 0;
    let tau2 = 0;
    if (model === "dl") {
      if (k === 2) warnings.push("Only two studies. Heterogeneity and the normal interval may be unreliable.");
      if (q > k - 1) {
        // Pairwise expansion of W - sum(w^2)/W avoids cancellation.
        let previous = 0;
        const C = sum(data, r => {
          const term = (previous / W) * r.w;
          previous += r.w;
          return 2 * term;
        });
        tau2 = positive((q - (k - 1)) / positive(C, "DL denominator"), "DL variance");
        for (const r of data) r.w = positive(1 / (r.v + tau2), "DL weight");
      }
    }
    const total = sum(data, r => r.w);
    const mu = sum(data, r => r.y * (r.w / total));
    const se = positive(1 / Math.sqrt(total), "Pooled SE");
    function interval(y, s) {
      const values = [y, y - Z95 * s, y + Z95 * s];
      const [estimate, lower, upper] = measure === "MD" ? values : values.map(Math.exp);
      requireThat([estimate, lower, upper].every(Number.isFinite) &&
        (measure === "MD" || lower > 0) && lower < estimate && estimate < upper,
        "Interval exceeds numerical precision. Check the scale of the input.");
      return { estimate, lower, upper };
    }
    const studies = data.map(r => ({
      study: r.study, ...interval(r.y, Math.sqrt(r.v)), weight: 100 * (r.w / total)
    }));
    const p = normalP(mu / se);
    if (p === 0) warnings.push("P underflowed to zero. Report a bound, not an exact zero.");
    return { ...interval(mu, se), p, q, i2, tau2, k, studies, warnings };
  }

  // Preserve trailing zeros by passing strings for printed results.
  function compare(result, printed, measure = "RR") {
    requireThat(["RR", "OR", "MD"].includes(measure), "Choose RR, OR or MD.");
    const warnings = [], original = {};
    for (const field of ["estimate", "lower", "upper"]) {
      const text = String(printed[field]).trim();
      const stated = number(printed[field], "Reported " + field);
      const actual = number(result[field], "Recomputed " + field);
      original[field] = stated;
      const [mantissa, exponent = "0"] = text.toLowerCase().split("e");
      const places = (mantissa.split(".")[1] || "").length;
      const halfUnit = positive(0.5 * 10 ** (Number(exponent) - places), "Rounding tolerance");
      const slack = 8 * Number.EPSILON * Math.max(Math.abs(stated), Math.abs(actual));
      if (Math.abs(actual - stated) > halfUnit + slack) {
        warnings.push("Reported " + field + " differs beyond rounding. Check inputs and model.");
      }
    }
    if (measure !== "MD" && Math.min(original.estimate, original.lower, original.upper) <= 0)
      warnings.push("Nonpositive reported ratio or limit. Check scale and rounding.");
    if (original.lower > original.upper) {
      warnings.push("Reported interval limits are reversed.");
      return warnings;
    }
    if (original.estimate < original.lower || original.estimate > original.upper)
      warnings.push("Reported estimate falls outside the interval.");
    const nil = measure === "MD" ? 0 : 1;
    const side = r => r.upper < nil ? -1 : r.lower > nil ? 1 : 0;
    if (side(original) !== side(result))
      warnings.push("Interval position relative to the null differs. Inspect unrounded limits before interpretation.");
    if ((original.estimate - nil) * (result.estimate - nil) < 0)
      warnings.push("Point estimates favor opposite directions. Check group and outcome coding.");
    return warnings;
  }
  return Object.freeze({ analyze, compare });
});
