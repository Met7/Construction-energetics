// How uncertain a result is, from the spread of the work rate within each chosen study.
//
// Studies are never mixed: the user chose a study for a reason (e.g. the same kind of rock), and the
// interval only says how much that study's own rate may vary.
//
// A work rate is positive and varies by factors (twice as slow is as likely as twice as fast), so it is
// treated as lognormal: the stated rate is the centre (median) and the spread is sigma, the standard
// deviation of its natural logarithm. "±k sigma" then means rate ÷ e^(k·sigma) to rate × e^(k·sigma),
// which holds k = 1, 2, 3 at 68 %, 95 % and 99.7 % as for the normal distribution. The same sigma holds for
// the rate and its inverse (m3 per day vs. hours per m3), so a range can be entered either way round.
//
// Sigma of a study (data columns Min, Max, N, CV (%)):
//   CV (%) given      - the study states the spread: sigma = sqrt(ln(1 + CV²))
//   Min, Max and N    - range of N measurements: sigma = ln(Max/Min) / d2(N), d2 = expected range of N
//                       normal values in standard deviations (2 → 1.13, 5 → 2.33, 16 → 3.53)
//   Min and Max only  - a low and a high estimate, taken as ±2 sigma: sigma = ln(Max/Min) / 4
//   nothing           - the median sigma of the studies that give one (defaultSigma)
// "Set manually" has no spread (the user's own number).
//
// Adding stages up: stages that use the same study move together (if its rate is too low, it is too low
// everywhere), so their medians add and they keep the study's sigma. Different studies vary independently;
// their sum is approximated by a lognormal with the same mean and variance (Fenton–Wilkinson).

// expected range of n independent standard normal values (d2 of quality control tables)
const d2Cache = {};
function d2(n) {
  n = Math.round(n);
  if (n < 2)
    return NaN;
  if (d2Cache[n])
    return d2Cache[n];
  // E[range] = ∫ 1 − Φ(x)^n − (1 − Φ(x))^n dx
  let sum = 0;
  const step = 0.01;
  for (let x = -10; x <= 10; x += step) {
    const p = normalCdf(x);
    sum += (1 - Math.pow(p, n) - Math.pow(1 - p, n)) * step;
  }
  return d2Cache[n] = sum;
}

function normalCdf(x) {
  // Abramowitz & Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
    * Math.exp(-x * x / 2);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

// probability inside ±k sigma, e.g. 2 → 0.954
const coverage = (k) => 2 * normalCdf(k) - 1;

const positive = (x) => Number.isFinite(x) && x > 0;

// The study's own spread from its data fields (numbers or null): { sigma, source } or null if it gives none.
// source: "cv" | "measurements" | "estimates"
function statedSpread({ min = null, max = null, n = null, cv = null }) {
  if (positive(cv))
    return { sigma: Math.sqrt(Math.log(1 + cv * cv)), source: "cv" };
  if (positive(min) && positive(max) && max > min) {
    if (Number.isFinite(n) && n >= 2)
      return { sigma: Math.log(max / min) / d2(n), source: "measurements" };
    return { sigma: Math.log(max / min) / 4, source: "estimates" };
  }
  return null;
}

// median of the sigmas the studies give (one per study row), the spread assumed for the others
function defaultSigma(stated) {
  const values = stated.filter((s) => s && positive(s.sigma)).map((s) => s.sigma).sort((a, b) => a - b);
  if (!values.length)
    return 0;
  const n = values.length;
  return n % 2 ? values[(n - 1) / 2] : (values[n / 2 - 1] + values[n / 2]) / 2;
}

// in words, for tooltips and the export
function spreadSourceText(source, tech = {}) {
  switch (source) {
    case "cv": return "stated by the study (CV " + tech.cv + " %)";
    case "measurements": return "from the range of " + tech.n + " measurements in the study (" + tech.min + "–" + tech.max + " h/" + tech.unit + ")";
    case "estimates": return "from the study's low and high values (" + tech.min + "–" + tech.max + " h/" + tech.unit + "), taken as ±2σ";
    case "default": return "the study gives no spread: median of the studies that do";
    case "manual": return "set manually: no spread";
    default: return "";
  }
}

// lower and upper end of ±k sigma around a median
function interval(median, sigma, k) {
  const f = Math.exp(k * (sigma || 0));
  return { low: median / f, high: median * f };
}

// Interval of a sum of parts [{ mh, sigma, key }] (key: parts with the same key move together, e.g. the
// study id). Returns { mh (sum of the parts), median, sigma, low, high } for ±k sigma.
function combine(parts, k) {
  const groups = new Map();
  let mh = 0;
  for (const part of parts) {
    const value = Number(part.mh);
    if (!positive(value))
      continue;
    mh += value;
    const sigma = positive(part.sigma) ? part.sigma : 0;
    const key = part.key ? "s:" + part.key + ":" + sigma : "u:" + groups.size; // no key: on its own
    const group = groups.get(key) || { median: 0, sigma };
    group.median += value;
    groups.set(key, group);
  }
  let mean = 0, variance = 0;
  for (const { median, sigma } of groups.values()) {
    const m = median * Math.exp(sigma * sigma / 2);
    mean += m;
    variance += m * m * (Math.exp(sigma * sigma) - 1);
  }
  if (!(mean > 0) || variance === 0)
    return { mh, median: mh, sigma: 0, low: mh, high: mh };
  const sigma = Math.sqrt(Math.log(1 + variance / (mean * mean)));
  const median = mean / Math.exp(sigma * sigma / 2);
  return { mh, median, sigma, ...interval(median, sigma, k) };
}

// Intervals of all stages, tasks and the project. tasks: as describeJob gives them (stages with mh, sigma,
// studyId). Returns { ...combine, tasks: [{ ...combine, stages: [{ ...interval or null }] }] }.
function projectIntervals(tasks, k) {
  const all = [];
  const result = { tasks: [] };
  for (const task of tasks) {
    const parts = task.stages.map((stage) => ({ mh: stage.mh, sigma: Number(stage.sigma) || 0, key: stage.studyId }));
    all.push(...parts);
    result.tasks.push({
      ...combine(parts, k),
      stages: task.stages.map((stage) => stage.studyId
        ? { mh: stage.mh, median: stage.mh, sigma: Number(stage.sigma) || 0, ...interval(stage.mh, Number(stage.sigma) || 0, k) }
        : null)
    });
  }
  return { ...combine(all, k), ...result };
}

// what a project can show: 0 = the single value
const intervalChoices = [0, 1, 2, 3];

export { d2, coverage, statedSpread, defaultSigma, spreadSourceText, interval, combine, projectIntervals, intervalChoices };
