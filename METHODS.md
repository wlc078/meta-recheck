# Meta Recheck 0.1.0 — inverse-variance audit

Use this calculation when the manuscript describes **independent** study estimates and the same statistical method. Check outcome coding, analysis population, time point, group order, unit, correction rule and eligible studies against the source first. Shared controls, multiple outcomes from the same participants and overlapping cohorts violate independence. A unique study label alone cannot establish independence.

## Input and effect scale

At least two informative studies are required. Each row has a unique nonempty string label in `study`. In the binary format, enter event counts and corresponding denominators as nonnegative integers, with nonzero totals. The numerator group is group 1.

| Cell | Meaning | Input |
|---|---|---|
| a | Group 1 events | events1 |
| b | Group 1 without event | total1 − events1 |
| c | Group 0 events | events0 |
| d | Group 0 without event | total0 − events0 |

The study estimate on the analysis scale is y. Its sampling variance is v.

| Measure | y | v |
|---|---|---|
| RR, risk ratio | ln[(a/(a+b))/(c/(c+d))] | b/[a(a+b)] + d/[c(c+d)] |
| OR, odds ratio | ln[ad/(bc)] | 1/a + 1/b + 1/c + 1/d |
| MD, mean difference | supplied signed difference in `estimate` | square of its positive standard error `se` |

For MD, use a common measurement unit and direction. The SE belongs to the **difference**. An arm-level SD, pooled SD or confidence limit would produce incorrect weights.

For this implementation, studies with zero events in both arms or all participants experiencing the event in both arms are excluded with warnings before any correction. With `none`, the program stops if either event count is zero or an OR has a zero cell. An uncorrected RR can be computed when one arm has all events and the other has some events. A warning identifies this case. With `half`, 0.5 is added to each of the four cells in each remaining study with at least one zero cell. This increases both totals by 1. The choice can materially affect sparse data. Match the study protocol and examine sensitivity separately.

## Pooling and uncertainty

Let k be the number of included studies. Begin with w = 1/v and W = Σw.

- Common-effect mean m = Σ(wy)/W.
- Cochran Q = Σ[w(y − m)²], with k − 1 degrees of freedom.
- I² = 100 × max(0, 1 − (k − 1)/Q), defined as 0 at Q = 0.
- In `common` mode, the between-study variance used for weighting is fixed at 0. This does not establish homogeneity.
- In `dl` mode the DerSimonian–Laird estimate is τ² = max(0, [Q − (k − 1)]/C), with C = W − Σ(w²)/W. The engine computes the algebraically equivalent sum of twice each distinct pairwise weight product divided by W to reduce cancellation.

Final weights u = 1/(v + τ²) are displayed as percentages 100u/Σu. The pooled estimate on the analysis scale is M = Σ(uy)/Σu with SE = 1/√Σu. The interval is M ± 1.959963984540054 × SE. Study intervals use y ± 1.959963984540054 × √v. Ratio estimates and limits are exponentiated. The two-sided pooled-effect P value is 2Φ(−|M/SE|), calculated using the regularized upper incomplete gamma function. This P value refers to the pooled effect. Heterogeneity is summarized by Q and I².

All intervals use a normal approximation. Sparse events, marked heterogeneity and small k warrant special care. Mantel–Haenszel weighting, REML, Paule–Mandel, Hartung–Knapp intervals, adjusted effects, correlated designs and network models require separate calculations. A discrepancy under another method can reflect model choice. Neither interval exclusion of the null nor a change in that exclusion establishes clinical importance.

## Checking reported results

Use `MetaPool.analyze(rows, {measure: "RR", model: "common", correction: "none"})` in a browser or import the module with `require("./pool.js")` in Node.js. Supply all three printed fields as strings to `MetaPool.compare(result, {estimate: "2.12", lower: "1.44", upper: "3.11"}, "RR")`. Strings preserve trailing zeros. A numeric input such as 1.00 loses decimal precision when converted to a JavaScript number.

Comparison allows half a unit in the last printed place of each statistic, including scientific notation, plus a small floating-point tolerance. Intervals are classified as below, including or above the null (1 for RR and OR, 0 for MD). A displayed endpoint of 1.00 may be consistent with an unrounded endpoint of 0.997. This prompts a boundary check even when the rounding comparison passes. Compare like-for-like estimates using unrounded study inputs whenever possible. Review flags against the original analysis before proposing a revision.

## Verification and limitations

Run `node --test pool.test.js`. Ten numerical fixtures cover the three measures and both models, plus binary analyses with a corrected zero cell. Reference calculations used a separate Python implementation with the expanded Q identity, direct C formula, standard-library normal quantiles and `math.erfc`. Each fixture checks the estimate, both limits, P, Q, I², τ² used and the first study's weight. The test tolerance is 10⁻¹² × max(|reference|, 10⁻¹²). Other tests exercise group reversal, null effects, normal tails, input validation, sparse data and rounding. All examples are synthetic. These software checks cannot estimate diagnostic accuracy in published research.

For a wider numerical check, run `python verify_pool.py` with Node.js available on PATH. Python generates 200 synthetic sets of 2 to 40 studies per measure and model combination, using seed 191. These 1,200 sets exclude zero cells. The check compares seven statistics per set, omitting study weights. It scales the absolute discrepancy by max(1, |Python reference|) and fails if any discrepancy reaches 10⁻⁹ on this scale. The scale limits sensitivity to relative errors near zero. A separate implementation can share the same assumptions and does not establish external validity.

For a reproducible sensitivity example, use 10/100 versus 15/95, 35/120 versus 13/130 and 28/55 versus 8/60. Common-effect RR = 2.1178 (95% CI 1.4416–3.1112). DerSimonian–Laird RR = 1.9470 (95% CI 0.6980–5.4308). The same inputs and different models produce different interval classifications. Record the prespecified method before comparing results.
