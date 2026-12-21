// --------------------------------------
// Loads the editable CSV tables, turns them into the structures the calculator uses
// and checks them. Every problem becomes an "issue" that the Data page lists with its line number.
//
// issue = { level: "error" | "warning", table, line, id, message }
//   error   - the row is left out of the calculator (it could not work)
//   warning - the row is used, but something is probably not as intended
//
// Column names follow the "SW data" sheet, so an export of that sheet can be used directly.

import { loadFile, loadCsvText } from "../data-handler.js";
import { parseCsvRecords, getField, hasColumn, parseNumber } from "./csv.js";
import { statedSpread, defaultSigma } from "../uncertainty.js";

const units = ["t", "m3", "m2", "unit"];
const anyText = "Any";

// Formulas the calculator understands (see updateMh in stage-generator.js).
// input - required name of the extra input (null = any name); param - Param1 must be a number.
const formulas = {
  "Multiply": { input: null, param: false, help: "rate × amount × input" },
  "H-1": { input: "Height", param: false, help: "rate × amount × (input − 1)" },
  "Trips and weight": { input: "# of trips", param: true, help: "rate × amount + input × Param1" }
};

// The user types their own rate (MH per m3) into the extra input. Added when the data has no "manual" row.
const manualTechnology = {
  "id": "manual", "material_category": anyText, "material": anyText, "approach": anyText, "tool": anyText,
  "description": "Set manually", "unit": "m3", "rate": "1", "locality": "", "tech_note": "",
  "author": "-", "year": "", "pages": "", "sigma": 0, "spread_factor": 1, "spread_source": "manual",
  "formula": "Multiply", "input1_name": "Performance (mh/m3)",
  "conversions": { "unit": 1, "t": 1, "m2": 1 }
};

// --------------------------------------
// -------------------------------- UTILS

function makeIssueCollector(table) {
  const issues = [];
  const add = (level, record, message, id = "") => issues.push({
    level,
    table,
    line: record ? record._line : "",
    id: id || (record ? getField(record, "id") : ""),
    message
  });
  return { issues, error: (r, m, id) => add("error", r, m, id), warning: (r, m, id) => add("warning", r, m, id) };
}

// number written as the calculator expects it ("0.61"), keeping the original text where possible
function numberText(original, number) {
  return /^-?\d*\.?\d+(e-?\d+)?$/i.test(original.trim()) ? original.trim() : String(number);
}

// --------------------------------------
// ---------------------------- MATERIALS

// Columns: Material category, Material, Density (t/m3), Base energy
// A row without a material sets the default density for the whole category.
function buildMaterials(records) {
  const { issues, error, warning } = makeIssueCollector("materials");
  const materials = {};

  for (const record of records) {
    const category = getField(record, "Material category", "Material cat", "Category");
    const material = getField(record, "Material");
    const densityText = getField(record, "Density (t/m3)", "Density", "t/m3");
    const id = category + (material ? " / " + material : "");
    if (!category) {
      error(record, "Material category is empty.", id);
      continue;
    }

    const density = parseNumber(densityText);
    if (Number.isNaN(density) || (density !== null && density <= 0)) {
      error(record, `Density "${densityText}" is not a positive number.`, id);
      continue;
    }
    const conversions = density === null ? {} : { t: density };

    if (!(category in materials))
      materials[category] = { conversions: {}, data: {} };

    if (!material) {
      materials[category].conversions = conversions;
      continue;
    }
    if (material in materials[category].data)
      warning(record, `"${material}" is listed twice in ${category}; the later row is used.`, id);
    const entry = { conversions };
    const baseEnergy = parseNumber(getField(record, "Base energy"));
    if (baseEnergy !== null && !Number.isNaN(baseEnergy))
      entry.base_energy = baseEnergy;
    materials[category].data[material] = entry;
  }

  for (const [category, value] of Object.entries(materials))
    if (Object.keys(value.data).length === 0)
      warning(null, `Category "${category}" has no materials, so it can't be chosen.`, category);

  return { materials, issues };
}

// --------------------------------------
// ------------------------------ STUDIES

// Columns: Author, Year, Citation. The citation may contain <i>...</i> for italics.
function buildStudies(records) {
  const { issues, error, warning } = makeIssueCollector("studies");
  const studies = {};
  for (const record of records) {
    const author = getField(record, "Author");
    const year = getField(record, "Year");
    const citation = getField(record, "Citation");
    const id = author + " " + year;
    if (!author || !year) {
      error(record, "Author and Year are both required.", id);
      continue;
    }
    if (!citation)
      warning(record, "Citation is empty.", id);
    if (!(author in studies))
      studies[author] = {};
    if (year in studies[author])
      warning(record, `${author} ${year} is listed twice; the later row is used.`, id);
    studies[author][year] = citation;
  }
  return { studies, issues };
}

// --------------------------------------
// ------------------------- TECHNOLOGIES

// Conversions are written like the sheet: "0.37 t/m3; 1.5 m3/t".
// "X a/b" = when the task is measured in a, the study rate (per b) is multiplied by X.
function parseConversions(text, techUnit, record, error, warning) {
  const conversions = {};
  if (!text)
    return conversions;
  for (const part of text.split(";").map((p) => p.trim()).filter(Boolean)) {
    const match = part.match(/^(\S+)\s+([^\s/]+)\/(\S+)$/);
    if (!match) {
      error(record, `Conversion "${part}" should look like "0.37 t/m3".`);
      return null;
    }
    const [, valueText, toUnit, fromUnit] = match;
    const value = parseNumber(valueText);
    if (value === null || Number.isNaN(value) || value <= 0) {
      error(record, `Conversion "${part}": "${valueText}" is not a positive number.`);
      return null;
    }
    if (!units.includes(toUnit) || !units.includes(fromUnit)) {
      error(record, `Conversion "${part}": units must be one of ${units.join(", ")}.`);
      return null;
    }
    if (fromUnit !== techUnit)
      warning(record, `Conversion "${part}" is from ${fromUnit}, but the study's unit is ${techUnit}.`);
    conversions[toUnit] = value;
  }
  return conversions;
}

function isKnownMaterial(materials, category, material) {
  if (category === anyText)
    return material === anyText || Object.values(materials).some((c) => material in c.data);
  return category in materials && (material === anyText || material in materials[category].data);
}

// context: { materials, studies, stageNames }
// Returns { technologies: { stage: [tech, ...] }, list: [tech, ...], issues, skipped }
function buildTechnologies(header, records, context) {
  const { issues, error, warning } = makeIssueCollector("technologies");
  const technologies = {};
  const list = [];
  const seenIds = {};
  const missingCitations = {}; // "Author Year" -> { record, lines }, reported once per study
  const unknownMaterials = {}; // "Category / Material" -> { record, lines }
  const remember = (map, key, record) => {
    if (!(key in map))
      map[key] = { record, lines: [] };
    map[key].lines.push(record._line);
  };
  let skipped = 0;
  const hasInSwColumn = hasColumn(header, "In SW");
  const validStages = [...context.stageNames, anyText];

  const requiredColumns = ["id", "Stage", "Author", "Material cat", "Material", "Approach", "Tool", "Unit", "mh/unit"];
  for (const column of requiredColumns)
    if (!hasColumn(header, column))
      error(null, `Column "${column}" is missing from the file.`, "(file)");

  for (const record of records) {
    if (hasInSwColumn && getField(record, "In SW") !== "1") { // the sheet marks rows meant for the SW
      skipped++;
      continue;
    }
    const errorCount = issues.filter((i) => i.level === "error").length;
    const field = (...names) => getField(record, ...names);

    const id = field("id");
    const stage = field("Stage");
    const authors = field("Author").split(",").map((a) => a.trim()).filter(Boolean);
    const year = field("Year");
    const category = field("Material cat", "Material category");
    const material = field("Material");
    const approach = field("Approach");
    const tool = field("Tool");
    const unit = field("Unit");
    const rateText = field("mh/unit", "Rate", "MH per unit");
    const formula = field("Formula");
    const inputName = field("Input1 name", "Input name");
    const paramText = field("Param1", "Param");
    // working-day length the rate was converted with, in hours; empty = the study gives hours (nothing converted)
    const dayText = field("Day (h)", "Day");
    if (dayText) {
      const day = parseNumber(dayText);
      if (day === null || Number.isNaN(day) || day <= 0 || day > 24)
        warning(record, `Day (h) "${dayText}" should be the hours of the working day (e.g. 8), or empty if the study gives hours.`);
    }

    if (!id) error(record, "id is empty. Every row needs a unique id (saved projects refer to it).", "(no id)");
    if (!validStages.includes(stage))
      error(record, `Stage "${stage}" is not one of: ${validStages.join(", ")}.`);
    if (authors.length === 0) error(record, "Author is empty.");
    for (const [name, value] of [["Material cat", category], ["Material", material], ["Approach", approach], ["Tool", tool]])
      if (!value) error(record, `${name} is empty (use "Any" or "Unspecified" instead).`);

    const baseUnit = unit.split("*")[0];
    if (!units.includes(baseUnit))
      error(record, `Unit "${unit}" is not one of: ${units.join(", ")} (optionally followed by *m, e.g. t*m).`);

    // spread of the rate within the study (see uncertainty.js): Min/Max, Mean and SD in h per unit, N measurements
    const spreadNumber = (name, test, hint) => {
      const text = field(name);
      if (!text)
        return null;
      const value = parseNumber(text);
      if (value === null || Number.isNaN(value) || !test(value)) {
        warning(record, `${name} "${text}" ${hint}; the spread is not used.`);
        return NaN;
      }
      return value;
    };
    let min = spreadNumber("Min", (x) => x > 0, "should be the lowest rate in h per unit");
    let max = spreadNumber("Max", (x) => x > 0, "should be the highest rate in h per unit");
    const n = spreadNumber("N", (x) => Number.isInteger(x) && x >= 2, "should be the number of measurements (2 or more)");
    const mean = spreadNumber("Mean", (x) => x > 0, "should be the mean rate in h per unit");
    const sd = spreadNumber("SD", (x) => x > 0, "should be the standard deviation of the rate in h per unit");
    if ((mean === null) !== (sd === null))
      warning(record, "Give both Mean and SD (or neither); they are not used.");
    if ((min === null) !== (max === null))
      warning(record, "Give both Min and Max (or neither); the spread is not used.");
    else if (min !== null && max !== null && min > max)
      warning(record, `Min ${min} is above Max ${max}; the spread is not used.`);

    // a study that gives only a range: its middle (geometric mean, see uncertainty.js) is the rate
    const rangeOnly = !rateText && min > 0 && max >= min;
    const rate = rangeOnly ? Math.sqrt(min * max) : parseNumber(rateText);
    if (rate === null || Number.isNaN(rate) || rate < 0)
      error(record, `mh/unit "${rateText}" is not a number (man-hours per unit, e.g. 0.61). It may be empty if Min and Max are given.`);
    else if (min > 0 && max >= min && (rate < min * 0.999 || rate > max * 1.001))
      warning(record, `mh/unit ${rate} is outside Min–Max (${min}–${max}).`);
    const valid = (x) => Number.isFinite(x) && x > 0 ? x : null;
    const meanSd = valid(mean) !== null && valid(sd) !== null;
    const stated = statedSpread({ rate: valid(rate), mean: meanSd ? mean : null, sd: meanSd ? sd : null,
      min: min > max ? null : valid(min), max: min > max ? null : valid(max), n: valid(n) });

    const conversions = parseConversions(field("Conversions"), baseUnit, record, error, warning);

    let param = null;
    if (formula) {
      const definition = formulas[formula];
      if (!definition)
        error(record, `Formula "${formula}" is unknown. Known formulas: ${Object.keys(formulas).join(", ")}.`);
      else {
        if (!inputName)
          error(record, `Formula "${formula}" needs "Input1 name" (the label of the extra input).`);
        else if (definition.input && inputName !== definition.input)
          error(record, `Formula "${formula}" needs Input1 name "${definition.input}", not "${inputName}".`);
        if (definition.param) {
          param = parseNumber(paramText);
          if (param === null || Number.isNaN(param))
            error(record, `Formula "${formula}" needs a number in Param1.`);
        }
      }
    }

    if (category && material && !isKnownMaterial(context.materials, category, material))
      remember(unknownMaterials, category + " / " + material, record);

    for (const author of authors) {
      if (author !== "-" && !(context.studies[author] && year in context.studies[author]))
        remember(missingCitations, (author + " " + year).trim(), record);
      const key = author + "\u0000" + id;
      if (id && key in seenIds)
        warning(record, `id "${id}" is also used on line ${seenIds[key]}. A saved project may reopen with the wrong study.`);
      seenIds[key] = record._line;
    }

    if (issues.filter((i) => i.level === "error").length > errorCount)
      continue; // row has errors, leave it out

    for (const author of authors) {
      const tech = {
        "id": id,
        "material_category": category,
        "material": material,
        "approach": approach,
        "tool": tool,
        "description": field("Description"),
        "unit": unit,
        "rate": rangeOnly ? String(rate) : numberText(rateText, rate),
        "locality": field("Locality"),
        "tech_note": field("Tech note"),
        "author": author,
        "year": year,
        "pages": field("Pages"),
        "day_hours": dayText,
        // spread as the study gives it (texts as in the file), filled in with sigma below
        "min": valid(min) !== null ? field("Min") : "",
        "max": valid(max) !== null ? field("Max") : "",
        "n": valid(n) !== null ? field("N") : "",
        "mean": meanSd ? field("Mean") : "",
        "sd": meanSd ? field("SD") : "",
        "spread_note": field("Spread note"),
        "_stated": stated
      };
      if (formula) {
        tech["formula"] = formula;
        tech["input1_name"] = inputName;
        if (param !== null)
          tech["param1"] = numberText(paramText, param);
      }
      if (Object.keys(conversions).length)
        tech["conversions"] = conversions;
      tech._line = record._line;
      tech._stage = stage;

      if (!(stage in technologies))
        technologies[stage] = [];
      technologies[stage].push(tech);
      list.push(tech);
    }
  }
  // "Set manually" is a feature of the calculator, not a study: keep it even if the file lacks the row
  // (e.g. a fresh export of the sheet).
  if (!list.some((tech) => tech.id == manualTechnology.id)) {
    const tech = { ...manualTechnology, conversions: { ...manualTechnology.conversions }, _line: "built-in", _stage: anyText };
    if (!(anyText in technologies))
      technologies[anyText] = [];
    technologies[anyText].push(tech);
    list.push(tech);
  }

  // studies without their own spread get the median of those with one (each row counted once, not per author)
  const statedByRow = new Map();
  for (const tech of list)
    if (tech._stated)
      statedByRow.set(tech._line, tech._stated);
  const assumedSigma = defaultSigma([...statedByRow.values()]);
  for (const tech of list) {
    if (tech.id == manualTechnology.id) {
      tech.sigma = 0;
      tech.spread_factor = 1;
      tech.spread_source = "manual";
    } else if (tech._stated) {
      tech.sigma = tech._stated.sigma;
      tech.spread_factor = tech._stated.factor;
      tech.spread_source = tech._stated.source;
    } else {
      tech.sigma = assumedSigma;
      tech.spread_factor = 1;
      tech.spread_source = "default";
    }
    delete tech._stated;
  }

  const lineList = (lines) => lines.length == 1 ? "line " + lines[0] : lines.length + " rows (lines " + lines.join(", ") + ")";
  for (const [study, { record, lines }] of Object.entries(missingCitations))
    warning(record, `No citation for "${study}" in studies.csv. Used on ${lineList(lines)}.`, study);
  for (const [name, { record, lines }] of Object.entries(unknownMaterials))
    warning(record, `Material "${name}" is not in materials.csv, so the rows using it are never offered: ${lineList(lines)}.`, name);

  return { technologies, list, issues, skipped, defaultSigma: assumedSigma, statedCount: statedByRow.size };
}

// --------------------------------------
// --------------------------------- LOAD

async function loadTable(name, issues, sources) {
  try {
    const { text, source, isOverride } = await loadCsvText(name);
    sources[name] = { source, isOverride };
    return parseCsvRecords(text);
  } catch (e) {
    console.error(e);
    issues.push({ level: "error", table: name, line: "", id: "(file)", message: e.message });
    sources[name] = { source: "not loaded", isOverride: false };
    return { header: [], records: [] };
  }
}

async function loadAllData() {
  const issues = [];
  const sources = {};
  const stageTemplates = await loadFile("stages");
  const stageNames = Object.keys(stageTemplates || {});

  const materialsTable = await loadTable("materials", issues, sources);
  const studiesTable = await loadTable("studies", issues, sources);
  const technologiesTable = await loadTable("technologies", issues, sources);

  const { materials, issues: materialIssues } = buildMaterials(materialsTable.records);
  const { studies, issues: studyIssues } = buildStudies(studiesTable.records);
  const tech = buildTechnologies(technologiesTable.header, technologiesTable.records, { materials, studies, stageNames });

  issues.push(...materialIssues, ...studyIssues, ...tech.issues);
  const tableOrder = ["technologies", "studies", "materials"];
  issues.sort((a, b) => (a.level == b.level ? 0 : a.level == "error" ? -1 : 1)
    || tableOrder.indexOf(a.table) - tableOrder.indexOf(b.table)
    || (Number(a.line) || 0) - (Number(b.line) || 0));
  return {
    materials,
    studies,
    technologies: tech.technologies,
    technologyList: tech.list,
    skippedRows: tech.skipped,
    // sigma assumed for studies that give no spread, and how many rows give one (uncertainty.js)
    spread: { defaultSigma: tech.defaultSigma, statedCount: tech.statedCount },
    stageNames,
    issues,
    sources
  };
}

let dataPromise = null;
// Loaded once per page; all modules share the result.
function getData() {
  if (!dataPromise)
    dataPromise = loadAllData();
  return dataPromise;
}

export {
  units,
  formulas,
  buildMaterials,
  buildStudies,
  buildTechnologies,
  getData
};
