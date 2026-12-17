// "Data & sources" page: shows the data the calculator uses, its problems, and lets a contributor
// test an edited CSV file in their own browser (see data-handler.js, data overrides).

import * as htmlHelpers from "./helpers/html-helpers.js";
import { getData, formulas, units } from "./helpers/data-loader.js";
import { decodeText } from "./helpers/csv.js";
import { csvDataNames, getCsvDataPath, getDataOverride, setDataOverride, clearDataOverride } from "./data-handler.js";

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
    ["Tech note", "", "Note shown in the study list and tooltip.", "Complete process; low est."]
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
renderTechnologies();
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
