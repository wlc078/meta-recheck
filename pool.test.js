"use strict";
// Run with node pool.test.js from a local copy. All inputs are fictitious.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { analyze, compare } = require("./pool.js");
const binary = [
  { study: "A", events1: 10, total1: 100, events0: 15, total0: 95 },
  { study: "B", events1: 35, total1: 120, events0: 13, total0: 130 },
  { study: "C", events1: 28, total1: 55, events0: 8, total0: 60 }
];
const md = [
  { study: "A", estimate: "-0.20", se: "0.10" },
  { study: "B", estimate: "0.15", se: "0.20" },
  { study: "C", estimate: 0, se: 0.33 }
];
const single = { study: "D", events1: 0, total1: 19, events0: 4, total0: 20 };
function near(actual, expected) {
  const tol = 1e-12 * Math.max(Math.abs(expected), 1e-12);
  assert.ok(Math.abs(actual - expected) <= tol, actual + " != " + expected);
}

// Independent synthetic calculations using Python math.erfc, statistics.NormalDist
// and Q = sum(w*y^2) - sum(w*y)^2/sum(w). Columns: summary, limits, P, Q, I2,
// tau2 used in pooling, and first study weight (%).
const examples = [
  ["RR", "common", "none", 2.1177996760665363, 1.441575320574933, 3.1112321388512503, 0.00013151832239865154, 13.876061478029456, 85.58668824603666, 0, 26.353919352901656],
  ["RR", "dl", "none", 1.947015009076227, 0.6980303881708432, 5.430805749735188, 0.20298752945004186, 13.876061478029456, 85.58668824603666, 0.7019377703232333, 32.29869275086464],
  ["OR", "common", "none", 2.518969957542035, 1.5832220896709228, 4.007782413090377, 9.653578398093072e-05, 16.655498578110286, 87.99195358445454, 0, 29.503784749475873],
  ["OR", "dl", "none", 2.4560879081460603, 0.6291756031945619, 9.587733189133022, 0.1959580485498969, 16.655498578110286, 87.99195358445454, 1.271855640010009, 33.02300730899201],
  ["MD", "common", "none", -0.12110350727117197, -0.29030327745174667, 0.04809626290940272, 0.16066754041183415, 2.5945680068434553, 22.91587675771911, 0, 74.52523524379812],
  ["MD", "dl", "none", -0.08724580358180721, -0.3124492223874695, 0.13795761522385513, 0.4476686642101206, 2.5945680068434553, 22.91587675771911, 0.01093533668974197, 63.062883795982685],
  ["RR", "common", "half", 2.011267453602285, 1.3737765036200207, 2.9445814215488295, 0.000327231341342779, 17.760785184201644, 83.10885487952119, 0, 25.884694957290428],
  ["RR", "dl", "half", 1.4768018264472504, 0.5147122051672335, 4.237209867384689, 0.46846398128645206, 17.760785184201644, 83.10885487952119, 0.8414385799106224, 29.284296732854447],
  ["OR", "common", "half", 2.331758436485754, 1.4736179304744266, 3.6896248977996833, 0.00029929138090591687, 21.178788157101522, 85.83488357432736, 0, 28.810837300744282],
  ["OR", "dl", "half", 1.6207702409680576, 0.41170925572396994, 6.380464217129127, 0.4897650346501806, 21.178788157101522, 85.83488357432736, 1.5037433675676057, 28.856340673686905]
];
for (const [measure, model, correction, ...reference] of examples) {
  test([measure, model, correction].join(" "), () => {
    const rows = measure === "MD" ? md : correction === "half" ? [...binary, single] : binary;
    const r = analyze(rows, { measure, model, correction });
    [r.estimate, r.lower, r.upper, r.p, r.q, r.i2, r.tau2, r.studies[0].weight]
      .forEach((x, i) => near(x, reference[i]));
    near(r.studies.reduce((total, row) => total + row.weight, 0), 100);
    assert.equal(r.k, rows.length);
    assert.equal(r.warnings.length, correction === "half" ? 1 : 0);
  });
}
test("swapping both arms inverts pooled ratios and intervals", () => {
  const reversed = binary.map(r => ({ study: r.study,
    events1: r.events0, total1: r.total0, events0: r.events1, total0: r.total1 }));
  for (const measure of ["RR", "OR"]) {
    const opts = { measure, model: "dl" };
    const left = analyze(binary, opts), right = analyze(reversed, opts);
    near(left.estimate * right.estimate, 1);
    near(left.lower * right.upper, 1);
    near(left.upper * right.lower, 1);
    near(left.p, right.p);
  }
});
test("identical null effects and explicit zero truncation", () => {
  const r = analyze(md.map(row => ({...row, estimate: 0})), {measure: "MD", model: "dl"});
  assert.deepEqual([r.estimate, r.p, r.q, r.i2, r.tau2], [0, 1, 0, 0, 0]);
  near(r.upper, -r.lower);
});
test("small and large normal tails", () => {
  function normal(z) {
    return analyze(md.slice(0, 2).map(r => ({...r, estimate: z, se: Math.SQRT2})), {measure: "MD"}).p;
  }
  near(normal(1.959963984540054), 0.05);
  near(normal(8), 1.2441921148543639e-15);
  near(normal(0.1), 0.920344325445942);
});
test("all events in one arm allow RR but block uncorrected OR", () => {
  const rows = [...binary, {...single, events1: single.total1}];
  assert.match(analyze(rows).warnings[0], /all events/);
  assert.throws(() => analyze(rows, {measure: "OR"}), /zero cell/);
});
test("sparse trials must leave a visible trace", () => {
  const zero = {...single, events0: 0};
  const full = {...single, study: "E", events0: single.total0, events1: single.total1};
  for (const measure of ["RR", "OR"]) {
    assert.throws(() => analyze([...binary, single], {measure}), /zero cell/);
    const r = analyze([zero, ...binary, full], {measure, correction: "half"});
    assert.equal(r.k, 3);
    assert.equal(r.warnings.length, 2);
    near(r.estimate, analyze(binary, {measure}).estimate);
    assert.throws(() => analyze([zero, binary[0]], {measure}), /excluded/);
  }
});
test("reject malformed, duplicate, missing and invalid inputs", () => {
  for (const bad of [null, "", " ", 1.2, -1, 101, NaN, Infinity, false, "1e-400", "0x10"]) {
    assert.throws(() => analyze([{...binary[0], events1: bad}, binary[1]]));
  }
  for (const bad of ["", 0, -0.01, "1e-305", null, "1.1%"]) {
    assert.throws(() => analyze([{...md[0], se: bad}, md[1]], {measure: "MD"}));
  }
  assert.throws(() => analyze([binary[0], {...binary[1], study: " A "}]), /duplicate/);
  assert.throws(() => analyze([]), /two informative/);
  assert.throws(() => analyze(binary, {measure: "HR"}), /Choose/);
  assert.throws(() => analyze(binary, {model: "reml"}), /Choose/);
  assert.throws(() => analyze(binary, {correction: "auto"}), /Choose/);
});
test("rounding respects precision, including a printed null boundary", () => {
  const r = {estimate: 0.841, lower: 0.711, upper: 0.997};
  const printed = {estimate: "0.84", lower: "0.71", upper: "1.00"};
  const flags = compare(r, printed, "RR");
  assert.equal(flags.length, 1);
  assert.match(flags[0], /null/);
  assert.deepEqual(compare(r, {...printed, upper: "0.997"}, "RR"), []);
  assert.match(compare(r, {...printed, upper: "1.000"})[0], /rounding/);
  assert.deepEqual(compare(r, {...printed, upper: "9.97e-1"}), []);
});
test("direction, ordering and null checks are distinct", () => {
  const r = {estimate: -0.5, lower: -0.8, upper: -0.2};
  const positive = {estimate: "0.5", lower: "0.2", upper: "0.8"};
  const flags = compare(r, positive, "MD");
  assert.ok(flags.some(msg => msg.includes("null")));
  assert.ok(flags.some(msg => msg.includes("opposite")));
  assert.ok(compare(r, {...positive, lower: "1.0"}, "MD").some(msg => msg.includes("reversed")));
  assert.ok(compare(r, {...positive, estimate: "1.1"}, "MD").some(msg => msg.includes("outside")));
  assert.throws(() => compare(r, {...positive, estimate: ""}, "MD"), /finite/);
});
