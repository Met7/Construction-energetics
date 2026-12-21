// How uncertain a result is, from the spread of the work rate within each chosen study.
//
// Studies are never mixed: the user chose a study for a reason (e.g. the same kind of rock), and the
// interval only says how much that study's own rate may vary.
//
// A work rate is positive and varies by factors (twice as slow is as likely as twice as fast), so it is
// treated as lognormal with a median and sigma, the standard deviation of its natural logarithm. "±k sigma"
// then means median ÷ e^(k·sigma) to median × e^(k·sigma), which holds k = 1, 2, 3 at 68 %, 95 % and 99.7 % as
// for the normal distribution. The same sigma holds for the rate and its inverse (m3 per day vs. hours per m3).
//
// Spread of a study (data columns Mean, SD, Min, Max, N; Mean, SD, Min and Max in man-hours per unit):
//   Mean and SD       - the lognormal with that mean and standard deviation: CV = SD / Mean,
//                       sigma = sqrt(ln(1 + CV²)), median = Mean / sqrt(1 + CV²). The median need not be the
//                       stated rate: a study that takes the fastest of its sources states a low rate.
//   Min, Max and N    - range of N measurements: sigma = ln(Max/Min) / d2(N), d2 = expected range of N
//                       normal values in standard deviations (2 → 1.13, 5 → 2.33, 16 → 3.53); median = rate
//   Min and Max only  - a low and a high estimate, taken as ±2 sigma; median = rate
//   nothing           - the median sigma of the studies that give one (defaultSigma); median = rate
// "Set manually" has no spread (the user's own number).
// "factor" is median / stated rate, so a stage's median is its man-hours × factor.
//
// Adding stages up: stages that use the same study (author and year) move together (if its rates are too low,
// they are too low everywhere), so their means and standard deviations add. Different studies vary
// independently, so their variances add. The sum is approximated by a lognormal with that mean and variance
// (Fenton–Wilkinson).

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

// The study's own spread from its data fields (numbers or null; rate = the stated rate):
// { sigma, factor, source } or null if it gives none. source: "mean-sd" | "measurements" | "estimates"
function statedSpread({ rate = null, mean = null, sd = null, min = null, max = null, n = null }) {
  if (positive(mean) && positive(sd)) {
    const cv = sd / mean;
    const median = mean / Math.sqrt(1 + cv * cv);
    return { sigma: Math.sqrt(Math.log(1 + cv * cv)), factor: positive(rate) ? median / rate : 1, source: "mean-sd" };
  }
  if (positive(min) && positive(max) && max > min) {
    if (Number.isFinite(n) && n >= 2)
      return { sigma: Math.log(max / min) / d2(n), factor: 1, source: "measurements" };
    return { sigma: Math.log(max / min) / 4, factor: 1, source: "estimates" };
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
    case "mean-sd": return "mean " + tech.mean + ", SD " + tech.sd + " h/" + tech.unit + (tech.spread_note ? " (" + tech.spread_note + ")" : "");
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

// Interval of a sum of parts [{ mh, median, sigma, key }] (median: of the part's man-hours, default mh; key:
// parts with the same key move together, e.g. the study). Returns { mh (sum of the parts), median, sigma, low,
// high } for ±k sigma.
function combine(parts, k) {
  const groups = new Map();
  let mh = 0;
  for (const part of parts) {
    const value = Number(part.mh);
    if (!positive(value))
      continue;
    mh += value;
    const sigma = positive(part.sigma) ? part.sigma : 0;
    const median = positive(part.median) ? part.median : value;
    const key = part.key ? "s:" + part.key : "u:" + groups.size; // no key: on its own
    const group = groups.get(key) || { mean: 0, sd: 0 };
    const mean = median * Math.exp(sigma * sigma / 2);
    group.mean += mean;
    group.sd += mean * Math.sqrt(Math.exp(sigma * sigma) - 1); // moving together: standard deviations add
    groups.set(key, group);
  }
  let mean = 0, variance = 0;
  for (const group of groups.values()) {
    mean += group.mean;
    variance += group.sd * group.sd; // independent: variances add
  }
  if (!(mean > 0) || variance === 0)
    return { mh, median: mh, sigma: 0, low: mh, high: mh };
  const sigma = Math.sqrt(Math.log(1 + variance / (mean * mean)));
  const median = mean / Math.exp(sigma * sigma / 2);
  return { mh, median, sigma, ...interval(median, sigma, k) };
}

// the study a stage uses, for moving together: author and year (one study can have many rows)
const studyKey = (stage) => !stage.studyId ? "" : (stage.author || stage.year) ? (stage.author || "") + " " + (stage.year || "") : stage.studyId;

// Intervals of all stages, tasks and the project. tasks: as describeJob gives them (stages with mh, sigma,
// spreadFactor, studyId, author, year). Returns { ...combine, tasks: [{ ...combine, stages: [{ ...interval or null }] }] }.
function projectIntervals(tasks, k) {
  const all = [];
  const result = { tasks: [] };
  for (const task of tasks) {
    const parts = task.stages.map((stage) => {
      const factor = positive(Number(stage.spreadFactor)) ? Number(stage.spreadFactor) : 1;
      return { mh: stage.mh, median: Number(stage.mh) * factor, sigma: Number(stage.sigma) || 0, key: studyKey(stage) };
    });
    all.push(...parts);
    result.tasks.push({
      ...combine(parts, k),
      stages: task.stages.map((stage, i) => stage.studyId
        ? { mh: stage.mh, median: parts[i].median, sigma: parts[i].sigma, ...interval(parts[i].median, parts[i].sigma, k) }
        : null)
    });
  }
  return { ...combine(all, k), ...result };
}

// what a project can show: 0 = the single value
const intervalChoices = [0, 1, 2, 3];

export { d2, coverage, statedSpread, defaultSigma, spreadSourceText, interval, combine, projectIntervals, intervalChoices };
