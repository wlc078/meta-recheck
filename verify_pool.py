"""Optional offline cross-check. Requires Python 3.9+ and Node.js on PATH.

Generate 1,200 fictitious study sets and compare seven statistics in each to
a separate inverse-variance implementation. No external data or packages.
"""
import json
import math
from pathlib import Path
import random
import statistics
import subprocess


def reference(measure, random_effects, rows):
    effects, variances = [], []
    for row in rows:
        if measure == "MD":
            effects.append(row["estimate"])
            variances.append(row["se"] ** 2)
            continue
        e, n, f, m = [row[key] for key in ("events1", "total1", "events0", "total0")]
        if measure == "RR":
            effects.append(math.log(e) - math.log(n) - math.log(f) + math.log(m))
            variances.append(1 / e - 1 / n + 1 / f - 1 / m)
        else:
            effects.append(math.log(e) - math.log(n - e) - math.log(f) + math.log(m - f))
            variances.append(1 / e + 1 / (n - e) + 1 / f + 1 / (m - f))
    weights = [1 / z for z in variances]
    total = math.fsum(weights)
    weighted = math.fsum(a * b for a, b in zip(weights, effects))
    q = math.fsum(a * b * b for a, b in zip(weights, effects)) - weighted ** 2 / total
    tau2 = 0
    if random_effects:
        denom = total - math.fsum(a * a for a in weights) / total
        tau2 = max(0, (q - len(effects) + 1) / denom)
    weights = [1 / (z + tau2) for z in variances]
    mu = math.fsum(a * b for a, b in zip(weights, effects)) / math.fsum(weights)
    se = math.sqrt(1 / math.fsum(weights))
    dist = statistics.NormalDist(mu, se)
    summary = [mu, dist.inv_cdf(0.025), dist.inv_cdf(0.975)]
    if measure != "MD":
        summary = [math.exp(z) for z in summary]
    p = math.erfc(abs(mu / se) / math.sqrt(2))
    i2 = max(0, 100 * (1 - (len(effects) - 1) / q)) if q > 0 else 0
    return summary + [p, q, i2, tau2]


def make_cases():
    generator = random.Random(191)
    for measure in ("MD", "OR", "RR"):
        for model in ("common", "dl"):
            for _ in range(200):
                rows = []
                for index in range(generator.randint(2, 40)):
                    if measure == "MD":
                        rows.append(dict(study=str(index), estimate=generator.uniform(-3, 3),
                                         se=generator.uniform(0.05, 1.9)))
                    else:
                        n = generator.randint(12, 3000)
                        m = generator.randint(12, 3000)
                        rows.append(dict(study=str(index), events1=generator.randint(1, n - 1),
                                         total1=n, events0=generator.randint(1, m - 1), total0=m))
                yield [rows, dict(measure=measure, model=model)]


if __name__ == "__main__":
    cases = list(make_cases())
    expected = [reference(o["measure"], o["model"] == "dl", r) for r, o in cases]
    js = """
    const pool = require('./pool.js');
    const cases = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
    console.log(JSON.stringify(cases.map(([rows, options]) => {
      const {estimate, lower, upper, p, q, i2, tau2} = pool.analyze(rows, options);
      return [estimate, lower, upper, p, q, i2, tau2];
    })));
    """
    observed = json.loads(subprocess.check_output(
        ["node", "-e", js], input=json.dumps(cases).encode(), cwd=Path(__file__).resolve().parent))
    fields = ("estimate", "lower", "upper", "p", "q", "i2", "tau2")
    if len(observed) != len(expected) or any(len(row) != len(fields) for row in observed):
        raise SystemExit("Missing comparison results.")
    errors = [[abs(a - b) / max(1, abs(a)) for a, b in zip(r, s)]
              for r, s in zip(expected, observed)]
    maxima = dict(zip(fields, map(max, zip(*errors))))
    print(len(cases), "synthetic data sets. Maximum scaled absolute error per statistic")
    print(json.dumps(maxima, indent=2))
    if any(not math.isfinite(err) or err >= 1e-9 for row in errors for err in row):
        raise SystemExit("Numerical discrepancy. Review calculations.")
