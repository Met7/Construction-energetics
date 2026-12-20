// How much the result depends on the choice of study.
// For each stage, the other studies the calculator offers for it are calculated with the same amount,
// unit and extra inputs; the stage then has a lowest, median and highest result. The project range
// adds up the stages' lowest (and highest) results: what you would get if every stage used its
// lowest (highest) study.

import { getApplicableTechnologies } from "./stage-generator.js";
import { getConversionFactor } from "./helpers/materials-helpers.js";
import { isEmptyOption } from "./helpers/html-helpers.js";

// which studies count as alternatives to the chosen one
const bases = {
  "approach": "studies with the same approach",
  "tool": "studies with the same approach and tool",
  "all": "studies for this stage and material"
};
const defaultBasis = "approach";

// extra inputs are matched by name, ignoring case ("Distance" = "distance")
const inputKey = (name) => String(name || "").trim().toLowerCase();

// Man-hours of a stage with this study, or null if it cannot be worked out
// (no unit conversion, or the study needs an extra input the stage does not have).
// job: { materialCategory, material, unit, amount }; extraInputs: [{ name, value }] of the stage.
function stageMhWith(tech, job, extraInputs) {
  if (tech._line === "built-in" || tech.id === "manual") // "Set manually": not a study
    return null;
  const techUnit = String(tech.unit || "").split("*")[0];
  const factor = getConversionFactor(job.materialCategory, job.material, techUnit, job.unit, techUnit, tech.conversions || {});
  if (factor === -1 || !Number.isFinite(Number(factor)))
    return null;
  const base = Number(job.amount) * Number(tech.rate) * Number(factor);
  if (!tech.formula)
    return base;
  // the extra input with the name this study asks for
  const input = extraInputs.find((p) => inputKey(p.name) === inputKey(tech.input1_name));
  if (!input)
    return null;
  const value = Number(input.value);
  switch (tech.formula) {
    case "Multiply": return base * value;
    case "H-1": return base * (value > 1 ? value - 1 : 0);
    case "Trips and weight": return base + value * Number(tech.param1);
    default: return null;
  }
}

function median(sorted) {
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

// Range of one stage. stage: { stage, approach, tool, studyId, mh, extraInputList }.
// Returns null when the stage has no study (it counts 0 and has no range),
// otherwise { min, median, max, count, alternatives: [{ id, label, rate, rateUnit, mh, chosen }] }.
function stageRange(job, stage, basis = defaultBasis) {
  if (!stage.studyId)
    return null;
  const approach = basis !== "all" && !isEmptyOption(stage.approach) ? stage.approach : "";
  const tool = basis === "tool" && !isEmptyOption(stage.tool) ? stage.tool : "";
  // only studies that take the same extra input (e.g. a distance) are comparable: a rate per trip
  // that ignores the distance cannot be compared with one per metre
  const inputName = (stage.extraInputList || []).map((p) => inputKey(p.name)).join("|");
  const seen = new Set();
  const alternatives = [];
  for (const tech of getApplicableTechnologies(stage.stage, job.materialCategory, job.material, approach, tool)) {
    if (seen.has(tech.id))
      continue;
    seen.add(tech.id);
    const chosen = tech.id === stage.studyId;
    if (!chosen && (tech.formula ? inputKey(tech.input1_name) : "") !== inputName)
      continue;
    const mh = chosen ? stage.mh : stageMhWith(tech, job, stage.extraInputList || []);
    if (mh === null || !Number.isFinite(mh))
      continue;
    alternatives.push({
      id: tech.id,
      label: tech.author + " " + tech.year + (tech.description ? ": " + tech.description : "") + " [" + tech.approach + " – " + tech.tool + "]",
      rate: Number(tech.rate),
      rateUnit: tech.unit,
      mh,
      chosen
    });
  }
  if (!alternatives.some((a) => a.chosen)) // e.g. "Set manually": the chosen value still counts
    alternatives.push({ id: stage.studyId, label: stage.study || stage.studyId, rate: Number(stage.rate), rateUnit: stage.rateUnit, mh: stage.mh, chosen: true });
  alternatives.sort((a, b) => a.mh - b.mh);
  const values = alternatives.map((a) => a.mh);
  return { min: values[0], median: median(values), max: values[values.length - 1], count: values.length, alternatives };
}

// Ranges of all tasks and stages. tasks: as describeJob gives them.
// Returns { min, median, max, tasks: [{ min, median, max, stages: [range or null] }] }.
// A stage without a range adds its own value (0) to all three.
function projectRange(tasks, basis = defaultBasis) {
  const result = { min: 0, median: 0, max: 0, tasks: [] };
  for (const task of tasks) {
    const job = { materialCategory: task.materialCategory, material: task.material, unit: task.unit, amount: task.amount };
    const taskRange = { min: 0, median: 0, max: 0, stages: [] };
    for (const stage of task.stages) {
      const range = stageRange(job, stage, basis);
      taskRange.stages.push(range);
      taskRange.min += range ? range.min : stage.mh;
      taskRange.median += range ? range.median : stage.mh;
      taskRange.max += range ? range.max : stage.mh;
    }
    result.tasks.push(taskRange);
    result.min += taskRange.min;
    result.median += taskRange.median;
    result.max += taskRange.max;
  }
  return result;
}

export { bases, defaultBasis, stageMhWith, stageRange, projectRange };
