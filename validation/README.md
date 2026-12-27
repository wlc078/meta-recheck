# Independent numerical reference

Run `Rscript --vanilla reference.R` in this directory to regenerate
`expected.json`. The fixture uses base R only. No application code or
network access is required. The checked-in values were computed with R 4.6.2.

| Synthetic study | Events / total, group 1 | Events / total, group 0 | Raw mean difference | Standard error |
|---|---:|---:|---:|---:|
| A | 12 / 120 | 19 / 118 | -0.4 | 0.15 |
| B | 27 / 160 | 18 / 164 | 0.2 | 0.20 |
| C | 8 / 90 | 21 / 91 | -0.6 | 0.32 |

Binary outcomes compare group 1 with group 0. Mean differences use
separate inputs. All three scenarios use independent studies, large-sample
variances and inverse-variance weights. Ratios are pooled on the log scale
and back-transformed. Both models use two-sided normal 95% confidence
intervals and tests against zero on the analysis scale.

The common-effect model sets the variance component used in the weights
to zero. The random-effects model uses the nonnegative DerSimonian–Laird
moment estimate. Both report Cochran's Q and I² (%) based on common-effect
weights. Tau² is in squared analysis-scale units. Numbers are written with
17 significant digits. For automated comparisons, an absolute tolerance
of 1e-6 allows for approximations to normal tail probabilities.

These six calculations test numerical agreement for these inputs alone.
They do not establish performance on published results, assess manuscript
parsing or validate methods for sparse, paired or dependent observations.
