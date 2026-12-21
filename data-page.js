// "Data & sources" page: shows the data the calculator uses, its problems, and lets a contributor
// test an edited CSV file in their own browser (see data-handler.js, data overrides).

import * as htmlHelpers from "./helpers/html-helpers.js";
import { getData, formulas, units } from "./helpers/data-loader.js";
import { decodeText } from "./helpers/csv.js";
import { csvDataNames, getCsvDataPath, getDataOverride, setDataOverride, clearDataOverride } from "./data-handler.js";
import { getApplicableTechnologies } from "./stage-generator.js";
import { getConversionFactor, getSupportedUnits } from "./helpers/materials-helpers.js";
import { formatPrecise, formatUnit } from "./helpers/helpers.js";
import { spreadSourceText } from "./uncertainty.js";

const data = await getData();

// --------------------------------------
// ------------------------------ HELPERS

function el(tag, cssClass = "", text = "") {
  return htmlHelpers.createElement(tag, cssClass, text);
}

// columns: [{ title, value: (row) => text | Node }]
function buildTable(columns, rows, rowClass = null) {
  const table = el("table", "data-table");
  const headRow = el("tr");
  for (const column of columns)
    headRow.appendChild(el("th", "", column.title));
  const thead = el("thead");
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = el("tbody");
  for (const row of rows) {
    const tr = el("tr", rowClass ? rowClass(row) : "");
    for (const column of columns) {
      const td = el("td");
      const value = column.value(row);
      if (value instanceof Node)
        td.appendChild(value);
      else
        td.textContent = value ?? "";
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return table;
}

function htmlSpan(html) {
  const span = el("span");
  span.innerHTML = html;
  return span;
}

// --------------------------------------
// ------------------------------ SUMMARY

function renderSummary() {
  const errors = data.issues.filter((i) => i.level == "error").length;
  const warnings = data.issues.filter((i) => i.level == "warning").length;
  const studyCount = Object.values(data.studies).reduce((n, years) => n + Object.keys(years).length, 0);
  const materialCount = Object.values(data.materials).reduce((n, c) => n + Object.keys(c.data).length, 0);

  const boxes = [
    [data.technologyList.length, "work rates in use"],
    [studyCount, "studies with citations"],
    [materialCount, "materials"],
    [errors, "errors (rows left out)"],
    [warnings, "warnings"]
  ];
  const summary = document.getElementById("data-summary");
  summary.innerHTML = "";
  for (const [number, label] of boxes) {
    const box = el("div", "panel");
    box.appendChild(el("div", "big", String(number)));
    box.appendChild(el("div", "", label));
    summary.appendChild(box);
  }

  const sources = el("div", "panel");
  sources.appendChild(el("b", "", "Files in use"));
  for (const name of csvDataNames) {
    const info = data.sources[name] || { source: "?" };
    sources.appendChild(el("div", info.isOverride ? "unsaved" : "", name + ": " + info.source));
  }
  if (data.skippedRows)
    sources.appendChild(el("div", "", data.skippedRows + " row(s) skipped (In SW ≠ 1)"));
  summary.appendChild(sources);
  // the data version saved projects record (data/migrations.json, see CONTRIBUTING.md)
  fetch("data/migrations.json").then((r) => r.json()).then((m) => {
    const last = (m.versions || []).reduce((a, v) => (!a || v.version > a.version ? v : a), null);
    if (last) {
      const line = el("div", "", "Data version " + last.version + " (" + last.date + ")");
      line.title = last.note || "";
      sources.appendChild(line);
    }
  }).catch(() => {});
}

// --------------------------------------
// ------------------------------- ISSUES

function renderIssues() {
  const container = document.getElementById("issues-table");
  const showWarnings = document.getElementById("show-warnings").checked;
  const issues = data.issues.filter((i) => showWarnings || i.level == "error");
  container.innerHTML = "";
  if (issues.length == 0) {
    container.appendChild(el("p", "", data.issues.length ? "No errors." : "No problems found."));
    return;
  }
  container.appendChild(buildTable([
    { title: "", value: (i) => i.level == "error" ? "Error" : "Warning" },
    { title: "File", value: (i) => i.table + ".csv" },
    { title: "Line", value: (i) => i.line },
    { title: "Row", value: (i) => i.id },
    { title: "Problem", value: (i) => i.message }
  ], issues, (i) => "issue-" + i.level));
}

// --------------------------------------
// ------------------------- TECHNOLOGIES

// how the spread of the studies that give none is estimated
function renderSpreadSummary() {
  const { defaultSigma, statedCount } = data.spread;
  document.getElementById("spread-summary").innerHTML = "<b>Spread:</b> " + statedCount + " rows give the spread of their rate (Mean and SD, or Min/Max). "
    + "The others get the median of those, σ = " + formatPrecise(defaultSigma) + " (rate ÷ or × " + formatPrecise(Math.exp(defaultSigma))
    + " for 1σ). The calculator's ranges come only from the chosen study's spread; see <a href=\"help.html#uncertainty\">Help</a>.";
}

function renderTechnologies() {
  const query = document.getElementById("technology-search").value.trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  const rows = data.technologyList.filter((t) => {
    const text = Object.values(t).join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  document.getElementById("technology-count").textContent = rows.length + " of " + data.technologyList.length;
  const container = document.getElementById("technologies-table");
  container.innerHTML = "";
  container.appendChild(buildTable([
    { title: "Line", value: (t) => t._line },
    { title: "Stage", value: (t) => t._stage },
    { title: "Study", value: (t) => (t.author + " " + t.year).trim() },
    { title: "Pages", value: (t) => t.pages },
    { title: "Material", value: (t) => t.material_category + " / " + t.material },
    { title: "Approach", value: (t) => t.approach },
    { title: "Tool", value: (t) => t.tool },
    { title: "MH per unit", value: (t) => t.rate },
    { title: "Unit", value: (t) => t.unit },
    { title: "Description", value: (t) => t.description },
    { title: "Note", value: (t) => t.tech_note },
    { title: "Locality", value: (t) => t.locality },
    { title: "Day (h)", value: (t) => t.day_hours },
    { title: "Min", value: (t) => t.min },
    { title: "Max", value: (t) => t.max },
    { title: "N", value: (t) => t.n },
    { title: "Mean", value: (t) => t.mean },
    { title: "SD", value: (t) => t.sd },
    { title: "Spread note", value: (t) => t.spread_note },
    { title: "Spread (1σ)", value: (t) => t.sigma ? "×/÷ " + formatPrecise(Math.exp(t.sigma)) + ": " + spreadSourceText(t.spread_source, { ...t, spread_note: "" }) : spreadSourceText(t.spread_source, t) },
    { title: "Formula", value: (t) => t.formula ? t.formula + " (" + t.input1_name + ")" : "" },
    { title: "id", value: (t) => t.id }
  ], rows));
}

// --------------------------------------
// --------------------- STUDIES/MATERIALS

function renderStudies() {
  const rows = [];
  for (const [author, years] of Object.entries(data.studies))
    for (const [year, citation] of Object.entries(years))
      rows.push({ author, year, citation, count: data.technologyList.filter((t) => t.author == author && t.year == year).length });
  rows.sort((a, b) => a.author.localeCompare(b.author) || a.year.localeCompare(b.year));
  document.getElementById("studies-table").appendChild(buildTable([
    { title: "Author", value: (r) => r.author },
    { title: "Year", value: (r) => r.year },
    { title: "Citation", value: (r) => htmlSpan(r.citation) },
    { title: "Work rates", value: (r) => r.count }
  ], rows));
}

function renderMaterials() {
  const rows = [];
  for (const [category, value] of Object.entries(data.materials)) {
    rows.push({ category, material: "(category default)", density: value.conversions.t });
    for (const [material, entry] of Object.entries(value.data))
      rows.push({ category, material, density: entry.conversions.t });
  }
  document.getElementById("materials-table").appendChild(buildTable([
    { title: "Category", value: (r) => r.category },
    { title: "Material", value: (r) => r.material },
    { title: "Density (t per m³)", value: (r) => r.density ?? "" }
  ], rows));
}

// --------------------------------------
// ------------------------------ COMPARE
// All rates for one stage and material in the same unit, with a dot per rate on a log scale.

const farFactor = 3; // marked when more than 3× (or less than a third of) the median: for attention only
// the working day a rate was converted with, in words
const dayText = (day) => day ? day + " h" : "given in hours";
const isManual = (tech) => tech.id === "manual" || tech._line === "built-in"; // "Set manually" is not a study
// extra inputs are matched by name, ignoring case ("Distance" = "distance")
const inputKey = (name) => String(name || "").trim().toLowerCase();

function compareSelect(id, label, options, value) {
  const wrapper = el("label", "compare-field", label + " ");
  const select = el("select");
  select.id = id;
  for (const option of options) {
    const o = el("option", "", option);
    o.value = option;
    select.appendChild(o);
  }
  if (options.includes(value))
    select.value = value;
  wrapper.appendChild(select);
  return wrapper;
}

function renderCompareControls() {
  const container = document.getElementById("compare-controls");
  const old = (id, fallback) => document.getElementById(id)?.value || fallback;
  const stage = old("compare-stage", "Extraction");
  const categories = Object.keys(data.materials).filter((c) => c !== "Any" && c !== "None");
  const category = categories.includes(old("compare-category", "Stone")) ? old("compare-category", "Stone") : categories[0];
  const materials = Object.keys(data.materials[category].data);
  const material = materials.includes(old("compare-material", "")) ? old("compare-material", "") : (materials.includes("Limestone") ? "Limestone" : materials[0]);
  const approaches = ["All", ...new Set(getApplicableTechnologies(stage, category, material).filter((t) => !isManual(t)).map((t) => t.approach))];
  const approach = old("compare-approach", "All"), unit = old("compare-unit", "m3"); // read before the selects are replaced
  container.innerHTML = "";
  container.appendChild(compareSelect("compare-stage", "Stage", data.stageNames, stage));
  container.appendChild(compareSelect("compare-category", "Material category", categories, category));
  container.appendChild(compareSelect("compare-material", "Material", materials, material));
  container.appendChild(compareSelect("compare-approach", "Approach", approaches, approach));
  container.appendChild(compareSelect("compare-unit", "Per", getSupportedUnits(), unit));
  for (const select of container.querySelectorAll("select"))
    select.addEventListener("change", () => {
      renderCompareControls(); // the material and approach lists depend on the others
      renderComparison();
    });
}

// e.g. "10 h ×4, 5 h ×2, given in hours ×1"
function daySummary(rows) {
  const counts = new Map();
  for (const r of rows)
    counts.set(dayText(r.tech.day_hours), (counts.get(dayText(r.tech.day_hours)) || 0) + 1);
  return [...counts].map(([text, n]) => text + " ×" + n).join(", ");
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

// a strip with a dot at the rate's place on a log scale shared by the group, and the median line
function rateStrip(value, scale) {
  const strip = el("div", "rate-strip");
  const position = (v) => (Math.log10(v) - scale.from) / (scale.to - scale.from) * 100;
  for (let decade = Math.ceil(scale.from); decade <= Math.floor(scale.to); decade++) {
    const tick = el("span", "rate-strip-tick");
    tick.style.left = position(Math.pow(10, decade)) + "%";
    strip.appendChild(tick);
  }
  const medianLine = el("span", "rate-strip-median");
  medianLine.style.left = position(scale.median) + "%";
  strip.appendChild(medianLine);
  if (value > 0) {
    const dot = el("span", "rate-strip-dot");
    dot.style.left = position(value) + "%";
    strip.appendChild(dot);
  }
  return strip;
}

function renderComparison() {
  const get = (id) => document.getElementById(id).value;
  const stage = get("compare-stage"), category = get("compare-category"), material = get("compare-material");
  const approach = get("compare-approach"), unit = get("compare-unit");
  const container = document.getElementById("compare-result");
  container.innerHTML = "";

  const groups = new Map(); // extra input -> rows
  const notConverted = [];
  const seen = new Set();
  for (const tech of getApplicableTechnologies(stage, category, material, approach === "All" ? "" : approach)) {
    if (seen.has(tech.id) || isManual(tech))
      continue;
    seen.add(tech.id);
    const techUnit = String(tech.unit).split("*")[0];
    const factor = getConversionFactor(category, material, techUnit, unit, techUnit, tech.conversions || {});
    if (factor === -1) {
      notConverted.push(tech);
      continue;
    }
    const key = tech.formula ? tech.formula + "|" + inputKey(tech.input1_name) : "";
    if (!groups.has(key))
      groups.set(key, []);
    groups.get(key).push({ tech, value: Number(tech.rate) * Number(factor), factor: Number(factor), techUnit });
  }

  if (!groups.size && !notConverted.length) {
    container.appendChild(el("p", "", "The calculator offers no rates for this stage and material."));
    return;
  }

  const keys = [...groups.keys()].sort(); // plain rates first
  for (const key of keys) {
    const rows = groups.get(key).sort((a, b) => a.value - b.value);
    const [formula, inputName] = key.split("|");
    const perText = "h per " + unit + (formula ? (formula === "Trips and weight" ? " (+ time per trip)" : formula === "H-1" ? " per (height − 1)" : " per " + inputName) : "");
    const positive = rows.map((r) => r.value).filter((v) => v > 0);
    const med = median(rows.map((r) => r.value));
    const lo = Math.min(...positive), hi = Math.max(...positive);
    // the scale: whole decades around the values, at least one decade wide
    const scale = { from: Math.floor(Math.log10(lo)), to: Math.max(Math.ceil(Math.log10(hi)), Math.floor(Math.log10(lo)) + 1), median: med };

    const heading = el("h3", "", formula ? "Rates with an extra input: " + inputName + " (" + formula + ")" : "Rates");
    container.appendChild(heading);
    const spread = lo > 0 ? hi / lo : NaN;
    container.appendChild(htmlSpan("<p>" + rows.length + " rate(s), " + perText.replace(unit, formatUnit(unit)) + ": lowest " + formatPrecise(rows[0].value)
      + ", median " + formatPrecise(med) + ", highest " + formatPrecise(rows[rows.length - 1].value)
      + (rows.length > 1 && Number.isFinite(spread) ? " (the highest is " + formatPrecise(spread) + "× the lowest)" : "") + "."
      + " Working day: " + daySummary(rows) + ".</p>"));

    const decades = [];
    for (let d = scale.from; d <= scale.to; d++)
      decades.push(formatPrecise(Math.pow(10, d)));
    container.appendChild(buildTable([
      { title: perText, value: (r) => formatPrecise(r.value) },
      { title: "Log scale: " + decades.join(" · ") + " (grey line = median)", value: (r) => rateStrip(r.value, scale) },
      { title: "Hint", value: (r) => med > 0 && (r.value > med * farFactor || r.value < med / farFactor) ? "far from median" : "" },
      { title: "Study", value: (r) => (r.tech.author + " " + r.tech.year).trim() + (r.tech.pages ? ", p. " + r.tech.pages : "") },
      { title: "Day (h)", value: (r) => dayText(r.tech.day_hours) },
      { title: "As in the study", value: (r) => htmlSpan(formatPrecise(Number(r.tech.rate)) + " h/" + formatUnit(r.tech.unit) + (r.factor !== 1 ? " × " + formatPrecise(r.factor) + " " + formatUnit(r.techUnit) + "/" + formatUnit(unit) : "")) },
      { title: "Material", value: (r) => r.tech.material_category + " / " + r.tech.material },
      { title: "Approach / tool", value: (r) => r.tech.approach + " / " + r.tech.tool },
      { title: "Description", value: (r) => r.tech.description },
      { title: "Note", value: (r) => r.tech.tech_note },
      { title: "id", value: (r) => r.tech.id }
    ], rows, (r) => "compare-row"));
  }
  if (notConverted.length)
    container.appendChild(el("p", "compare-note", "Not shown, no conversion to " + unit + " for this material: "
      + notConverted.map((t) => t.id + " (per " + t.unit + ")").join(", ") + "."));
  container.appendChild(el("p", "compare-note", "\"Far from median\" means more than " + farFactor + "× or less than 1/" + farFactor
    + " of the median. It is only a hint where to look: such a rate can be correct."));
}

// --------------------------------------
// ------------------------------ COLUMNS

function renderColumns() {
  const stageList = [...data.stageNames, "Any"].join(", ");
  const formulaList = Object.entries(formulas)
    .map(([name, f]) => `<i>${name}</i>: ${f.help}` + (f.input ? ` (Input1 name must be "${f.input}")` : ""))
    .join("<br />");
  const columns = [
    ["id", "yes", "A unique name for the row, usually <i>Author Year number</i>. Saved projects refer to it, so don't change it once it is used.", "Lancaster 2017 1000"],
    ["Stage", "yes", "One of: " + stageList + ". <i>Any</i> = offered in every stage.", "Extraction"],
    ["Author", "yes", "Surname(s) as in studies.csv. Several authors: separate them with a comma; the row is then listed under each.", "Lancaster"],
    ["Year", "", "Year of the study, as in studies.csv.", "2017"],
    ["Pages", "", "Pages where the rate is given.", "70"],
    ["Material cat", "yes", "Material category from materials.csv, or <i>Any</i>.", "Stone"],
    ["Material", "yes", "Material from materials.csv, or <i>Any</i>.", "Limestone"],
    ["Approach", "yes", "How the work is done. The user picks it first. Use <i>Unspecified</i> if unknown.", "Quarrying"],
    ["Tool", "yes", "Tool used. Use <i>Unspecified</i> if unknown.", "Pick"],
    ["Description", "", "Short description shown in the study list.", "Masonry blocks"],
    ["Unit", "yes", "Unit the rate is given in: " + units.join(", ") + ". Add <i>*m</i> for rates per meter of distance or height (e.g. <i>t*m</i>).", "m3"],
    ["mh/unit", "yes", "The rate: man-hours per one unit. Decimal point or comma both work.", "0.61"],
    ["Conversions", "", "Optional unit conversions specific to this study, separated by <i>;</i>. <i>0.37 t/m3</i> means: when the task is measured in t, the rate (per m3) is multiplied by 0.37 (1 t of this stone is 0.37 m<sup>3</sup>). If empty, the material density is used.", "0.37 t/m3"],
    ["Formula", "", "Only for rates that need an extra input, such as distance:<br />" + formulaList, "Multiply"],
    ["Input1 name", "with formula", "Label of the extra input field the user fills in.", "Distance (m)"],
    ["Param1", "some formulas", "Extra number used by the formula.", "0.5"],
    ["Locality", "", "Where the study's data comes from.", "Greece"],
    ["Tech note", "", "Note shown in the study list and tooltip.", "Complete process; low est."],
    ["Day (h)", "", "Length of the working day the rate was converted with, when the study gives man-days (e.g. 0.1 md/m3 with a 10-h day = 1 mh/m3). A number only. Empty = the study gives hours, nothing converted. Rates converted with different day lengths are not directly comparable.", "10"],
    ["Min", "", "The lowest rate the study gives (h per unit, like mh/unit), if it gives a range: measurements, or a low and a high estimate. mh/unit may then be empty; the middle of the range (geometric mean) is used.", "0.18"],
    ["Max", "", "The highest rate the study gives, with Min.", "0.99"],
    ["N", "", "Sample size: how many measurements (or studies, for a review) Min and Max come from, if known. Without it, Min and Max are taken as ±2σ (95 %); with it, the expected range of N measurements is used. Only used when Mean and SD are empty.", "16"],
    ["Mean", "", "Mean of the rate (h per unit, like mh/unit): from the study's measurements where it lists them, otherwise estimated from how the study got its rate (see <i>Spread note</i>). Can differ from mh/unit: a study that takes the fastest of its sources states a rate below its mean.", "0.441"],
    ["SD", "", "Standard deviation of the rate (h per unit), between individual measurements, workers, crews or conditions, not the error of the mean. SD / Mean is the coefficient of variation (CV). With Mean it gives the lognormal behind the calculator's ranges. A study with no spread gets the median spread of those with one (see the <i>Spread (1σ)</i> column).", "0.226"],
    ["Spread note", "", "How Mean and SD were found: the study's own data, its low and high estimates, or an estimate from its method (e.g. one timed trial: CV about 0.3).", "mean and SD of the 16 trials"]
  ];
  document.getElementById("columns-table").appendChild(buildTable([
    { title: "Column", value: (c) => c[0] },
    { title: "Required", value: (c) => c[1] },
    { title: "Meaning", value: (c) => htmlSpan(c[2]) },
    { title: "Example", value: (c) => c[3] }
  ], columns));
}

// --------------------------------------
// ---------------------------- TEST FILE

function renderTestFilePanel() {
  const panel = document.getElementById("test-file-panel");
  panel.innerHTML = "";
  for (const name of csvDataNames) {
    const row = el("div", "file-test-row");
    row.appendChild(el("label", "", name + ".csv:"));
    const holder = el("div");
    const override = getDataOverride(name);
    if (override) {
      holder.appendChild(el("span", "", "Testing your file \"" + override.fileName + "\" "));
      const button = el("button", "", "Remove");
      button.addEventListener("click", () => {
        clearDataOverride(name);
        location.reload();
      });
      holder.appendChild(button);
    } else {
      const input = el("input");
      input.type = "file";
      input.accept = ".csv,.txt,text/csv";
      input.addEventListener("change", () => useTestFile(name, input));
      holder.appendChild(input);
      const link = htmlHelpers.createElement("a", "", " download the published file");
      link.href = getCsvDataPath(name);
      link.download = name + ".csv";
      holder.appendChild(link);
    }
    row.appendChild(holder);
    panel.appendChild(row);
  }
  panel.appendChild(el("p", "storage-hint",
    "After choosing a file the page reloads and shows its problems above. The calculator in this browser uses it too, until you remove it."));
}

async function useTestFile(name, input) {
  const file = input.files.item(0);
  if (!file)
    return;
  if (file.size > 2 * 1024 * 1024) {
    showDataNotice("The file is too large (over 2 MB). Is it the right file?", "error");
    return;
  }
  const text = decodeText(await file.arrayBuffer());
  try {
    setDataOverride(name, file.name, text);
  } catch (e) {
    showDataNotice("The browser could not store the file: " + e.message, "error");
    return;
  }
  location.href = "data.html#issues";
  location.reload();
}

function showDataNotice(text, level) {
  const notice = el("div", ["notice", "notice-" + level], text);
  document.getElementById("data-notice-area").appendChild(notice);
}

// --------------------------------------
// --------------------------------- MAIN

renderSummary();
renderIssues();
renderSpreadSummary();
renderTechnologies();
renderCompareControls();
renderComparison();
renderStudies();
renderMaterials();
renderColumns();
renderTestFilePanel();
document.getElementById("show-warnings").addEventListener("change", renderIssues);
document.getElementById("technology-search").addEventListener("input", renderTechnologies);
if (data.sources && csvDataNames.some((n) => data.sources[n] && data.sources[n].isOverride))
  showDataNotice("This page shows your test file(s), not the published data. See \"Test your own file\" at the bottom to remove them.", "warning");
if (location.hash) // re-scroll after the content was rendered
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
