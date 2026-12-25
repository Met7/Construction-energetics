// window.calculator: a way for scripts and AI agents (that can run JavaScript in the page)
// to run a calculation with the calculator's own code, instead of clicking through the selects.
// Documented in llms.txt. The project format is the same as an exported project file.

import { loadFile } from "./data-handler.js";
import { isEmptyOption } from "./helpers/html-helpers.js";
import { getMaterialsData, getSupportedUnits } from "./helpers/materials-helpers.js";
import { getApplicableTechnologies, findTechnologyById } from "./stage-generator.js";
import { projectFormat, dataVersion, migrateProjectData } from "./project-versions.js";
import { projectIntervals, intervalChoices, coverage, spreadSourceText } from "./uncertainty.js";

const stageTemplates = await loadFile("stages");

function stageNames() {
  return Object.values(stageTemplates).sort((a, b) => a.order - b.order).map((s) => s.stageName);
}

// a study row as plain values
function describeTechnology(tech) {
  const result = {
    id: tech.id,
    approach: tech.approach,
    tool: tech.tool,
    rate: Number(tech.rate),
    unit: tech.unit,
    description: tech.description || "",
    author: tech.author,
    year: tech.year,
    pages: tech.pages || "",
    note: tech.tech_note || "",
    // spread of the rate within the study (uncertainty.js): mean and SD in man-hours per unit (if the study's
    // row gives them), sigma of ln(rate), median / rate, and where it comes from
    mean: tech.mean ? Number(tech.mean) : null,
    sd: tech.sd ? Number(tech.sd) : null,
    sigma: tech.sigma || 0,
    medianFactor: tech.spread_factor || 1,
    spreadSource: spreadSourceText(tech.spread_source, tech)
  };
  if (tech.formula) {
    result.formula = tech.formula;
    if (tech.input1_name)
      result.extraInput = tech.input1_name;
  }
  return result;
}

// Accepts an exported project ({ name, data: { jobs } }), project data ({ jobs }) or a list of tasks,
// fills in what can be derived and checks the rest. Returns { name, data, problems }.
function normalizeProject(project) {
  const problems = [];
  let name = "", jobs;
  if (Array.isArray(project))
    jobs = project;
  else if (project && project.data && Array.isArray(project.data.jobs)) {
    name = project.name || "";
    jobs = project.data.jobs;
  } else if (project && Array.isArray(project.jobs)) {
    name = project.name || "";
    jobs = project.jobs;
  } else
    throw new Error("calculator.calculate: expected { name, data: { jobs: [...] } }, { jobs: [...] } or a list of tasks");
  // a project saved with an older version of the data: follow renumbered studies (without one: current ids)
  const savedVersion = (project && project.data && project.data.dataVersion) ?? (project && project.dataVersion);
  if (savedVersion !== undefined && jobs.every((job) => job && Array.isArray(job.stages)))
    jobs = migrateProjectData({ jobs, dataVersion: savedVersion }).data.jobs;

  const order = stageNames();
  const materials = getMaterialsData();
  const outJobs = jobs.map((job, jobIndex) => {
    const where = "task " + (jobIndex + 1) + (job.name ? " (" + job.name + ")" : "");
    const category = job["material-category"] ?? job.materialCategory ?? "";
    if (isEmptyOption(category))
      problems.push(where + ": no material category, the task counts 0 MH");
    else if (!(category in materials))
      problems.push(where + ": unknown material category \"" + category + "\"; see calculator.materials()");
    else if (!(job.material in materials[category].data))
      problems.push(where + ": unknown material \"" + job.material + "\" in " + category + "; see calculator.materials()");
    if (!isEmptyOption(job.unit ?? "") && !getSupportedUnits().includes(job.unit))
      problems.push(where + ": unknown unit \"" + job.unit + "\"; see calculator.units()");
    const stages = (job.stages || []).filter((stage) => {
      if (order.includes(stage.stage))
        return true;
      problems.push(where + ": unknown stage \"" + stage.stage + "\" left out; stages are " + order.join(", "));
      return false;
    }).map((stage) => {
      const study = stage.study ?? stage.studyId ?? "";
      const tech = study ? findTechnologyById(study) : null;
      if (study && !tech)
        problems.push(where + ", " + stage.stage + ": no study with id \"" + study + "\"");
      const factor = stage["conversion factor"] ?? stage.conversionFactor ?? "";
      return {
        "stage": stage.stage,
        "custom-inputs": stage["custom-inputs"] ?? stage.extraInputs ?? [],
        "approach": stage.approach ?? (tech ? tech.approach : ""),
        "tool": stage.tool ?? (tech ? tech.tool : ""),
        "study": study,
        "conversion factor": factor === "" ? "" : String(factor),
        "collapsed": stage.collapsed ?? 1
      };
    });
    // the calculator keeps the stage kinds in a fixed order; the order within a kind is kept
    stages.sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
    return {
      "name": job.name || "",
      "material-category": category,
      "material": job.material,
      "unit": job.unit,
      "amount": String(job.amount ?? ""),
      "stages": stages,
      "collapsed": job.collapsed ?? 1,
      "sortIndex": jobIndex
    };
  });
  // what the project shows: ±k sigma, 0 = the single value
  const interval = Number((project && project.data && project.data.interval) ?? (project && project.interval) ?? 0) || 0;
  return { name, data: { format: projectFormat, dataVersion, interval, jobs: outJobs }, problems };
}

// page: { loadProject(data, name), describeTasks() } from main.js
function installAgentApi(page) {
  // results of what is on the page now; requested = the normalized project, to report studies that did not apply
  // k: the interval to report, ±k sigma (0 = none; default: what the project shows)
  function results(requested = null, k = null) {
    if (k === null)
      k = page.intervalSetting();
    if (!intervalChoices.includes(Number(k)))
      throw new Error("calculator: interval must be one of " + intervalChoices.join(", ") + " (sigma; 0 = the single value)");
    k = Number(k);
    const problems = requested ? [...requested.problems] : [];
    const tasks = page.describeTasks();
    tasks.forEach((task, i) => {
      const where = "task " + (i + 1) + (task.name ? " (" + task.name + ")" : "");
      const wanted = requested ? requested.data.jobs[i].stages : null;
      task.stages.forEach((stage, j) => {
        if (wanted && wanted[j] && wanted[j].study && !findTechnologyById(wanted[j].study))
          return; // already reported as an unknown id
        if (wanted && wanted[j] && wanted[j].study && wanted[j].study !== stage.studyId)
          problems.push(where + ", " + stage.stage + ": study \"" + wanted[j].study + "\" is not offered for this material, approach and tool, so the stage counts 0 MH; see calculator.studies()");
        else if (!stage.studyId)
          problems.push(where + ", " + stage.stage + ": no study chosen, counts 0 MH");
        else if (!Number.isFinite(stage.mh))
          problems.push(where + ", " + stage.stage + ": the result is not a number");
        else if (stage.mh === 0)
          problems.push(where + ", " + stage.stage + ": counts 0 MH; check the amount" + (stage.formula ? " and the extra input (" + stage.extraInputs + ")" : "") + " and the conversion factor");
      });
    });
    const total = tasks.reduce((sum, t) => sum + t.mh, 0);
    // spread of each chosen study's own rate (studies are never mixed) and, for k > 0, the interval
    const intervals = projectIntervals(tasks, k);
    const brief = (r) => !r ? null : k ? { sigma: r.sigma, median: r.median, low: r.low, high: r.high } : { sigma: r.sigma, median: r.median };
    tasks.forEach((task, i) => {
      delete task.extraInputList; // internal
      task.interval = brief(intervals.tasks[i]);
      task.stages.forEach((stage, j) => {
        delete stage.extraInputList;
        stage.interval = brief(intervals.tasks[i].stages[j]);
      });
    });
    return {
      total, unit: "man-hours",
      interval: { ...brief(intervals), k, coverage: k ? coverage(k) : null },
      tasks, problems
    };
  }

  window.calculator = {
    version: 1,
    help: "See llms.txt next to this page for how to use window.calculator.",
    // version of the work-rate data (data/migrations.json); give it when citing the calculator
    dataVersion,
    // stage kinds, in the fixed order they are calculated and shown
    stages: () => stageNames(),
    // { category: [material, ...] }
    materials: () => Object.fromEntries(Object.entries(getMaterialsData()).map(([category, value]) => [category, Object.keys(value.data)])),
    // units a task amount can be given in
    units: () => [...getSupportedUnits()],
    // studies (work rates) the calculator offers for a stage of a task with this material
    studies: (stage, materialCategory, material) => getApplicableTechnologies(stage, materialCategory, material).map(describeTechnology),
    // puts the project on the page (replacing what is shown; saved projects are not touched) and returns the results
    // options.interval: report ±k sigma (0, 1, 2 or 3); default: project.interval, else 0
    calculate: async (project, options = {}) => {
      const requested = normalizeProject(project);
      page.loadProject(requested.data, requested.name);
      await new Promise((resolve) => setTimeout(resolve, 0));
      return results(requested, options.interval ?? null);
    },
    // results of what is on the page now
    results: (options = {}) => results(null, options.interval ?? null)
  };
}

export { installAgentApi };
