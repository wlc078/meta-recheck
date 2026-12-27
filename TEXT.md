# Checking a manuscript excerpt

Copy the results paragraph from your draft into the text checker. Keep each result on one line and preserve the decimal places. Compare every excerpt with the original, including those with no alerts. Also account for results the checker did not recognize.

For example, these two synthetic sentences illustrate the input format.

```text
RR 0.82 (95% CI 0.70 to 0.96; P = .03)
MD = −0.3, 95% CI −0.8 to 0.2, P < .001
```

The first line produces no alert. On the second line the interval contains zero and the adjacent P value is less than .001. Check whether the same two-sided procedure produced both quantities. Verify the model, outcome, comparison direction and follow-up time against the analysis output before changing any text. A mismatch alone cannot establish which number needs correction or whether care should change.

## What the parser recognizes

Use `MetaCheck.scan(text)` in the browser or `require('./check.js').scan(text)` in Node. Processing uses deterministic rules in memory with no network access. The function returns an array of matches in document order. Each entry contains a 1-based `line`, the original `excerpt`, a normalized `measure`, numeric `estimate`, `lower` and `upper`, and an `issues` array of review prompts. An empty result array means that no supported pattern was found.

| Measure | English labels | Null |
| --- | --- | --- |
| RR | risk ratio, relative risk | 1 |
| OR | odds ratio | 1 |
| HR | hazard ratio | 1 |
| MD | mean difference | 0 |
| SMD | standardized mean difference, standardised mean difference | 0 |
| RD | risk difference | 0 |

- Put the measure before the estimate, followed by an explicit `95% CI` or `95% confidence interval` and both limits. Labels are case insensitive. Common punctuation, brackets, Unicode minus signs and dashes are supported. The limits may be separated by `to`, a dash or a comma.
- Use plain decimal numbers with a decimal point, up to 12 digits per part. Avoid thousands separators. Use a proportion for RD. The parser bounds spaces between tokens and checks each line independently.
- Only a plain `P` immediately after the interval, separated by a comma or semicolon and optionally preceded by closing brackets, can trigger a comparison. It accepts `=`, `<`, `>`, `≤`, `≥`, `<=` and `>=` followed by a decimal value. Write `P for heterogeneity` or `P for interaction` explicitly when relevant.

## How to interpret alerts

1. Reversed endpoints, a point outside the printed interval and a nonpositive ratio or ratio limit prompt a check. A printed zero may indicate rounding. Some interval procedures can yield a point outside the interval. A separate message indicates when the rounding ranges overlap.
2. The checker allows half a unit in the last displayed decimal place for each endpoint and an equality-reported P value, plus a numerical tolerance. It assumes ordinary rounding to the nearest displayed unit. Inequalities are treated as written bounds. An impossible P value or bound prompts review for ordered intervals with a valid scale.
3. The checker compares the 95% CI with a two-sided threshold of .05 only when rounding leaves the null strictly inside or strictly outside and the P statement lies clearly on one side of .05. A printed endpoint equal to the null or `P = .05` prevents this comparison. `P < .05` is a strict bound. `P ≤ .05` is ambiguous at the boundary.
4. Check the original source before making revisions. Different inferential methods, adjustment for multiple testing, a prediction interval or a P value for a different hypothesis can explain apparent contradictions. The checker cannot establish which test a P value belongs to.

## Limits and tests

The parser may skip or misread tables, OCR output, other languages, ambiguous abbreviations such as the word “or”, decimal commas, scientific notation, percentages, different confidence levels, Bayesian intervals and entries split across lines. It does not read PDFs or figures, reconstruct standard errors from prose, assess study eligibility or provide clinical advice.

Run `node check.test.js` to exercise the synthetic examples and boundary checks. These tests specify software behavior. They do not estimate sensitivity, specificity or the prevalence of reporting errors in published papers.
