# Sampling plan calculator

[![ci](https://github.com/andrew-myers-collab/sampling-plan-calculator/actions/workflows/ci.yml/badge.svg)](https://github.com/andrew-myers-collab/sampling-plan-calculator/actions/workflows/ci.yml)

Quality engineers often pick an attribute sampling plan from a printed table without seeing what protection the plan gives at the quality levels that matter. This tool calculates single sampling plans from binomial, Poisson, and hypergeometric math. It gives the sample size for an accept-on-zero (c=0) plan, a two-point plan design, the operating characteristic (OC) curve, and the AQL, indifference, and LTPD points of any plan. It runs as one offline web page and as a tested Node module. It has no dependencies.

## Quick start

- Open `index.html` in a browser. It works from disk. No server and no network are needed.
- Run `node demo.js` to print example tables and write `out/oc.svg`.
- Run `node --test` to run the tests (Node 20 or later).
- Command line: `node cli.js design --p1 0.01 --p2 0.05` (also `c0`, `oc`, `points`; add `--json` for JSON).

```
node cli.js c0 --p 0.05 --confidence 0.95 [--model binomial|hypergeometric] [--lot N]
node cli.js design --p1 0.01 --p2 0.05 [--alpha 0.05] [--beta 0.10] [--model ...] [--lot N]
node cli.js oc --n 50 --c 1 [--model ...] [--lot N] [--steps 50] [--csv]
node cli.js points --n 50 --c 1 [--alpha 0.05] [--beta 0.10] [--model ...] [--lot N]
```

Exit codes: 0 success, 1 `design` found no plan within `nMax` (10000) and `cMax` (50), 2 bad or missing argument.

## Formulas

1. `logChoose(n, k) = sum_{i=1..k} ln((n - k + i) / i)` with `k = min(k, n - k)`; 0 when k is 0.
2. Binomial: `Pa = sum_{i=0..c} exp(logChoose(n,i) + i ln p + (n-i) ln(1-p))`; p = 0 gives 1; p = 1 gives 0 (c < n).
3. Poisson: `m = n p`, `Pa = sum_{i=0..c} e^-m m^i / i!`, with terms built by `t_i = t_{i-1} m / i`.
4. Hypergeometric: `Pa = sum_{i=max(0, n-(N-D))..min(c, D)} exp(logChoose(D,i) + logChoose(N-D, n-i) - logChoose(N, n))`. For a fraction p, `D = round(p N)` in `pa()` and the curve. In design, `D2 = max(1, floor(p2 N))` and `D1 = ceil(p1 N)`, the choice that is less favorable to each side.
5. c=0 size, binomial: `n = ceil(ln(1 - confidence) / ln(1 - p))`, then check that `Pa(n-1) > 1 - confidence` and `Pa(n) <= 1 - confidence`, and step by one if float error breaks this. Hypergeometric: smallest n with `prod_{i=0..n-1} (N - D - i)/(N - i) <= 1 - confidence`, `D = max(1, floor(p N))`.
6. Two-point design: for c = 0, 1, ..., cMax, find the smallest n in (c, nMax] with `Pa(p2) <= beta`. If `Pa(p1) >= 1 - alpha`, return that plan. Otherwise go to the next c. Return `null` when no c works.
7. `qualityAtPa`: bisection on p in [0, 1], 100 steps, because Pa falls as p rises. For the hypergeometric model it returns `D/N` for the smallest integer D with `Pa <= target`. AQL point = target `1 - alpha`; indifference = 0.50; LTPD point = `beta`.
8. OC curve: `pMax` defaults to 2 x the LTPD point, rounded up to 0.01, at most 1. p runs from 0 to pMax in `steps` equal steps. The hypergeometric model uses integer D values.
9. AOQ for rectifying inspection: `AOQ(p) = Pa(p) p (N - n) / N`. AOQL is the maximum over a grid of 1000 steps on (0, pMax'], where `pMax'` is the LTPD point x 3, at most 1.
10. Output values round to 6 decimals only at print time. Calculations do not round.

## Which model to use

- Binomial: a continuing process, or a lot large compared with the sample.
- Hypergeometric: a small, finite lot. It needs the lot size.
- Poisson: an approximation of the binomial for small p and large n.

## Terms

- Pa: probability of acceptance, the chance that a lot with defect rate p is accepted.
- AQL point: the defect rate at which Pa = 1 - alpha (default 95 %).
- Indifference point: the defect rate at which Pa = 50 %.
- LTPD point: the defect rate at which Pa = beta (default 10 %).
- Producer's risk (alpha): the chance a good lot is rejected. Consumer's risk (beta): the chance a bad lot is accepted.
- AOQ: average outgoing quality, with rejected lots 100 % inspected and defects replaced. AOQL is its maximum.

## Sample output

`node demo.js` (first lines and the plan points):

```
c=0 sample size n (binomial)
   p \ C     0.9    0.95    0.99
    0.01     230     299     459
   0.025      91     119     182
    0.05      45      59      90
     0.1      22      29      44

Designed plan for p1 0.01, p2 0.05, alpha 0.05, beta 0.10
n = 132, c = 3
Pa at p1 = 0.955747
Pa at p2 = 0.099228
...
AQL point (Pa 0.95)    0.010416
Indifference (Pa 0.50) 0.027748
LTPD point (Pa 0.10)   0.049910
```

`node cli.js points --n 50 --c 1 --json`:

```
{"plan":{"n":50,"c":1,"model":"binomial","lotSize":null},"alpha":0.05,"beta":0.1,"aql":0.007154,"indifference":0.03334,"ltpd":0.075581}
```

## Why there are no standard tables

This tool does not contain tables, code letters, AQL-indexed plans, or switching rules from ISO 2859-1, ANSI/ASQ Z1.4, or any other standard. It calculates each number from the formulas above, so you can see the protection a plan gives. Standard tables are the work of their publishers. The page does not say a plan is compliant or approved. It shows risk numbers only.

## Design notes

- `src/sampling.js` and `src/svg.js` have no DOM code and use one wrapper. Node loads them with `require`. The page loads them as classic `<script src>` tags, so `index.html` works from `file://`.
- `src/page.js` holds all DOM wiring. There is no module `import`, no bundler, and no chart or UI library.
- `src/svg.js` omits the SVG namespace attribute so the chart works inline in HTML. `demo.js` adds it when it saves `out/oc.svg`.
- Reference values for the tests are in `test/fixtures.json`.

## Limits

- Out of scope: any standard table, double, multiple, and sequential plans, variables plans, average total inspection (ATI), skip-lot, Bayesian methods, saving files on a server, and any network call.
- The hypergeometric curve uses whole defective counts, so the curve is a step function of p.
- The Poisson model is an approximation.
- The page was written for current desktop browsers. Test results cover the Node module and the CLI.

## References

- ISO 2859-1:2026, Sampling procedures for inspection by attributes, Part 1. Terms only. No tables used.
- ANSI/ASQ Z1.4-2003 (R2018). Named only to say this tool does not reproduce it.
- ISO 3534-2:2006, Statistics, Vocabulary and symbols, Part 2: Applied statistics.
- NIST/SEMATECH e-Handbook of Statistical Methods, section 6.2 (lot acceptance sampling).

All examples are synthetic. This tool calculates numbers; a qualified person selects and justifies a sampling plan.
