# Meta Recheck 0.1.0

A local pre-submission check for numerical results in meta-analyses. Open **index.html** after extracting the entire source ZIP. No server, installation, network request or AI service is required. The interface supports English and Traditional Chinese. All examples are synthetic.

[繁體中文使用說明](README.zh-TW.md) · [Text rules](TEXT.md) · [Statistical methods](METHODS.md) · [Reference calculations](validation/README.md)

## Try it in 2 minutes

1. Choose **Load synthetic text** and **Check text**. Three intervals are recognized. One has a possible P-value mismatch and one has reversed limits. Look at the model and original software output before revising a manuscript.
2. Under **Recalculate one outcome** keep RR, common effect and no correction. Choose **Load synthetic data**. For the demonstration only, replace 18 with 38 in the fourth field of row B. Choose **Calculate & plot** and then **Keep as baseline**.
3. Assume the source record actually shows 18 events. Restore 18, run the calculation again and note the reason for the change. The RR changes from 0.620 (95% CI 0.444–0.865) to 0.834 (0.574–1.213). The null now falls inside the interval. A real data correction needs evidence from the source. Never edit counts to achieve a desired result.
4. Save the local JSON to retain both versions and share securely with a second reviewer. Check the new output against the original analysis code. An alert warrants a question. It cannot decide whether treatment should change.

## Input

Paste a results paragraph in English or load UTF-8 plain text. Keep the estimate and both limits on the same line. A missed pattern is unassessed. The checker supports selected 95% confidence interval formats. Check every endpoint independently. It does not read PDF or Word files or extract numbers from forest plot images.

Use a header and unquoted comma or tab separated columns. Enter at most 1000 rows. Do not include delimiters inside a study label. Use period decimals. For RR or OR, group 1 is the numerator group.

```csv
study,events1,total1,events0,total0
A,12,120,19,118
B,27,160,18,164
C,8,90,21,91
```

For raw MD, enter study-level mean differences and their standard errors in a common unit.

```csv
study,estimate,se
A,-0.4,0.15
B,0.2,0.2
C,-0.6,0.32
```

Common-effect and DerSimonian–Laird inverse-variance models use two-sided normal intervals. The displayed table is authoritative for the plot. For large sets (>80 studies) the tool supplies a table only. Dependent effects, shared controls, cluster adjustments, transformed units, rare events, prediction intervals, REML and Hartung–Knapp methods require separate analysis. Changing the analysis protocol is a sensitivity analysis. Do not present a model change as a correction without justification.

## Privacy and reproducibility

Use a trusted local copy and de-identified data. No telemetry, remote fonts or external libraries are used. Browser extensions and the operating system are outside the scope of this tool. JSON exports contain matched text, input rows, results and notes. The page does not reload JSON. Re-enter the saved rows and settings to reproduce a comparison. Keep confidential material out of public issues, repositories and pull requests. Document the source locator, endpoint, population, time point, changes and independent review. When citing a run include the version, commit identifier if available and analysis settings.

## Offline tests

From the source directory use Node.js 20 or newer. R and Python are optional for reference checks. No package installation is needed.

```sh
node check.test.js
node regression.test.js
node --test pool.test.js
node validation/compare.js
python verify_pool.py
Rscript --vanilla validation/reference.R
node validation/compare.js
```

Base R regenerates the six expected scenarios. The Python script independently computes seven quantities for each of 1200 simulated data sets. See [validation](validation/README.md) for tolerances. These code checks cannot estimate accuracy in real papers. The parser was tuned using published results. External evaluation on unseen manuscripts remains necessary.

## Contribute

Supply a minimal invented example, expected behavior, method reference and regression test for each proposed rule. Keep original fixtures intact. Record any change in behavior in [CHANGELOG](CHANGELOG.md). An independent review of the statistical logic and interval assumptions is welcome. Do not post source manuscripts or patient data. GitHub changes cannot alter an article of record.

Designed with AI-assisted programming. Research use only. [MIT license](LICENSE).
