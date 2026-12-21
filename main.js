import * as htmlHelpers from "./helpers/html-helpers.js";
import * as helpers from "./helpers/helpers.js";
import { animateReorder, enableDragReorder } from "./helpers/reorder.js";
import { installAgentApi } from "./agent-api.js";
import { projectIntervals, intervalChoices } from "./uncertainty.js";
import { recalculateJob, createJob, describeJob, saveJob, loadJob, setJobEnergyChangeFunction, setSortFunctions } from "./job-generator.js";
import { findTechnologyById, showStageInterval, formatCoverage } from "./stage-generator.js";
import { projectFormat, dataVersion, migrateProjectData, migrateProject, studyChangeNote } from "./project-versions.js";
import { getData } from "./helpers/data-loader.js";
import { getDataOverride, clearDataOverride, getActiveOverrides } from "./data-handler.js";
import { toCsv, downloadText } from "./helpers/csv.js";

var jobId = 1;

// --------------------------------------
// ------------------------------ NOTICES

// Message shown on the page (instead of alert()). level: "info" | "warning" | "error"
function showNotice(html, level = "info", containerId = "notice-area") {
  const container = document.getElementById(containerId);
  const notice = htmlHelpers.createElement("div", ["notice", "notice-" + level]);
  const text = htmlHelpers.createElement("div", "notice-text");
  text.innerHTML = html;
  const close = htmlHelpers.createElement("button", "notice-close", "×");
  close.title = "Dismiss";
  close.addEventListener("click", () => notice.remove());
  notice.appendChild(text);
  notice.appendChild(close);
  container.appendChild(notice);
  return notice;
}

function escapeHtml(text) {
  const span = document.createElement("span");
  span.textContent = text;
  return span.innerHTML;
}

// --------------------------------------
// ------------------------------- ENERGY

function recalculateTotalEnergy() {
  let totalEnergy = 0;
  const jobList = document.getElementById("jobs-container");
  const jobElements = jobList.getElementsByClassName("job");
  for (let jobElement of jobElements) {
    const storedMh = jobElement.getAttribute("data-mh");
    const energy = storedMh !== null ? Number(storedMh) : helpers.unformatEnergy(jobElement.querySelector(".job-mh-label").innerText);
    totalEnergy += energy;
  }
  
  document.getElementById("total-mh-label").innerText = helpers.formatEnergy(totalEnergy);
  scheduleDraftSave();
  scheduleIntervalUpdate();
}

// --------------------------------------
// ---------------------------- INTERVALS
// How uncertain the result is, from the spread of each chosen study's own rate (uncertainty.js).
// The project chooses what to show: the single value (0) or ±k sigma. Saved with the project.

let intervalTimer = null;

function getIntervalSetting() {
  const k = Number(document.getElementById("interval-select").value);
  return intervalChoices.includes(k) ? k : 0;
}

function setIntervalSetting(k) {
  document.getElementById("interval-select").value = String(intervalChoices.includes(Number(k)) ? Number(k) : 0);
}

// many changes come at once (e.g. while a project opens): calculate once they stop
function scheduleIntervalUpdate() {
  clearTimeout(intervalTimer);
  intervalTimer = setTimeout(updateIntervals, 100);
}

function currentIntervals(k = getIntervalSetting()) {
  const jobElements = Array.from(getJobElements(document.querySelector("#jobs-container")));
  const tasks = jobElements.map(describeJob);
  return { jobElements, tasks, intervals: projectIntervals(tasks, k) };
}

function updateIntervals() {
  clearTimeout(intervalTimer);
  const k = getIntervalSetting();
  const { jobElements, intervals } = currentIntervals(k);
  jobElements.forEach((jobElement, j) => {
    const stageElements = jobElement.getElementsByClassName("stage");
    intervals.tasks[j].stages.forEach((stageInterval, s) => showStageInterval(stageElements[s], k, stageInterval));
    const taskInterval = intervals.tasks[j];
    const label = jobElement.querySelector(".job-header .mh-interval");
    if (label)
      label.textContent = !k ? "" : taskInterval.sigma ? "(" + helpers.formatEnergyRange(taskInterval.low, taskInterval.high, false) + ")" : "(no spread)";
  });
  const label = document.getElementById("total-interval-label");
  if (!k)
    label.textContent = "";
  else if (!intervals.sigma)
    label.textContent = "No spread: no stage has a study yet.";
  else
    label.innerHTML = "±" + k + "σ (" + formatCoverage(k) + "): <b>" + helpers.formatEnergyRange(intervals.low, intervals.high) + "</b>";
}

// --------------------------------------
// ---------------------------- SAVE/LOAD

let projects;
let currentProjectIndex = -1; // project in the list that is open, -1 = not saved yet
let currentProjectName = "";

function checkProjectIndex(index, caller) {
  if (index < 0 || index >= projects.length)
    throw("main::" + caller + ": bad index " + index);
}

// changed = false: only the open/closed state of panels changed (not worth a backup reminder)
function saveToStorage(changed = true) {
  localStorage.setItem("projects", JSON.stringify(projects));
  if (changed && !localStorage.getItem(changedSinceBackupKey))
    localStorage.setItem(changedSinceBackupKey, new Date().toISOString());
  console.log("Saved projects to local storage.");
}

// Current content of the page as project data ({ jobs: [...] }).
function collectProjectData() {
  let projectSave = {};
  // which file layout and data version it was saved with (project-versions.js)
  projectSave["format"] = projectFormat;
  projectSave["dataVersion"] = dataVersion;
  projectSave["interval"] = getIntervalSetting(); // what the totals show: 0 = single value, k = ±k sigma
  projectSave["jobs"] = [];
  const jobElements = getJobElements(document.querySelector("#jobs-container"));
  let sortIndex = 0;
  for (let jobElement of jobElements) {
    let jobData = saveJob(jobElement);
    jobData["sortIndex"] = sortIndex++;
    projectSave["jobs"].push(jobData);
    //console.log(jobData);
  }
  return projectSave;
}

function saveProject(index = -1, name = "") {
  const projectSave = collectProjectData();
  
  if (index == -1) { // new save
    name = name.trim() || "Unnamed project";
    index = projects.length;
    projects.push({ "name" : name, "data" : "" });
  } else {
    name = projects[index].name;
  }
  
  projects[index].data = projectSave;
  
  saveToStorage();
  printProjects();
  
  currentProjectIndex = index;
  displayProjectName(name);
  saveDraft();
}

// After a project was put on the page: stages whose study is no longer in the data (or no longer fits
// the material), and studies whose rate was corrected since the project was saved. Shown as a notice.
function reportDataChanges(savedData, projectName) {
  // compared with the project brought to the current data version (renumbered ids followed)
  const { data: projectData, newer } = migrateProjectData(savedData);
  const savedJobs = sortedJobs(projectData.jobs);
  const pageJobs = Array.from(getJobElements(document.querySelector("#jobs-container"))).map(describeJob);
  const missing = [], changed = [];
  savedJobs.forEach((savedJob, j) => {
    const pageJob = pageJobs[j];
    if (!pageJob)
      return;
    (savedJob.stages || []).forEach((saved, s) => {
      const shown = pageJob.stages[s];
      if (!shown || !saved.study || saved.study == -1)
        return;
      const where = "<b>" + escapeHtml(savedJob.name || "Task " + (j + 1)) + "</b> / " + escapeHtml(saved.stage);
      if (shown.studyId !== saved.study)
        missing.push(where + ": " + escapeHtml(saved.study) + (studyChangeNote(saved.stage, saved.study) ? " (" + escapeHtml(studyChangeNote(saved.stage, saved.study)) + ")" : ""));
      else if (saved.rate !== undefined && saved.rate !== "" && shown.rate !== ""
               && Math.abs(Number(saved.rate) - Number(shown.rate)) > 1e-12 * Math.max(1, Math.abs(Number(shown.rate))))
        changed.push(where + ": " + escapeHtml(saved.study) + ", " + escapeHtml(String(Number(saved.rate))) + " → " + escapeHtml(String(Number(shown.rate))) + " h/" + escapeHtml(shown.rateUnit));
    });
  });
  if (!missing.length && !changed.length && !newer)
    return;
  let html = "<b>" + escapeHtml(projectName || "The project") + "</b>: "
    + (newer ? "it was saved with a newer version of the data than this page has (reload the page to get the latest)." : "the data has changed since it was saved.");
  if (missing.length)
    html += "<br />These studies are no longer in the data or no longer fit the material, so the stages are empty (choose another study):<br />" + missing.join("<br />");
  if (changed.length)
    html += "<br />These rates were corrected, so the result differs from when it was saved (see <a href=\"data.html\">Data &amp; sources</a>):<br />" + changed.join("<br />");
  showNotice(html, "warning");
}

// Puts project data on the page (replacing what is there).
function loadProjectData(projectData) {
  const jobsContainer = document.querySelector("#jobs-container");
  // panels appear in their saved state at once, without the open/close animation
  jobsContainer.classList.add("loading");
  setTimeout(() => jobsContainer.classList.remove("loading"), 50);
  clearAllJobs(jobsContainer);
  // notices about the project shown before (data changes, imports) no longer apply
  document.querySelectorAll("#notice-area .notice:not(.backup-reminder)").forEach((notice) => notice.remove());
  jobId = 1;
  projectData = migrateProjectData(projectData).data; // renumbered studies, corrected labels
  setIntervalSetting(projectData.interval || 0);
  // reverse sort, prepending will put it back in order (on a copy, the stored data stays as it is)
  const jobs = [...projectData.jobs];
  jobs.sort((job1, job2) => job1.sortIndex < job2.sortIndex ? 1 : -1);
  for (const jobData of jobs) {
    const jobElement = createJob(jobId++, true);
    jobsContainer.prepend(jobElement);
    loadJob(jobElement, jobData);
  }
  recalculateTotalEnergy();
}

function openProject(index) {
  checkProjectIndex(index, "openProject");
  loadProjectData(projects[index].data);
  reportDataChanges(projects[index].data, projects[index].name);
  currentProjectIndex = index;
  displayProjectName(projects[index].name);
  saveDraft();

  console.log("Loaded project from local storage.");
}

function displayProjectName(name) {
  currentProjectName = name;
  const label = document.querySelector("#project-name-label");
  label.innerText = name || "New project";
  updateUnsavedLabel();
}

// --------------------------------------
// -------------------------------- DRAFT
// The page content is autosaved, so a refresh or closed tab doesn't lose work.

const draftKey = "draft";
let draftTimer = null;
let draftRestoring = false;

function scheduleDraftSave() {
  if (draftRestoring)
    return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 700);
}

function saveDraft() {
  if (draftRestoring)
    return;
  clearTimeout(draftTimer);
  try {
    localStorage.setItem(draftKey, JSON.stringify({
      "name": currentProjectName,
      "index": currentProjectIndex,
      "data": collectProjectData()
    }));
  } catch (e) {
    console.error("Could not autosave: " + e);
  }
  updateUnsavedLabel();
}

// Returns true if a draft was restored.
function restoreDraft() {
  const stored = localStorage.getItem(draftKey);
  if (!stored)
    return false;
  try {
    const draft = JSON.parse(stored);
    if (!draft.data || !Array.isArray(draft.data.jobs) || draft.data.jobs.length == 0)
      return false;
    draftRestoring = true;
    loadProjectData(draft.data);
    draftRestoring = false;
    reportDataChanges(draft.data, draft.name || "Your unsaved work");
    // the index may be stale if the list changed in another tab
    const index = draft.index;
    currentProjectIndex = (index >= 0 && index < projects.length && projects[index].name == draft.name) ? index : -1;
    displayProjectName(draft.name);
    return true;
  } catch (e) {
    draftRestoring = false;
    console.error("Could not restore the autosaved work: " + e);
    return false;
  }
}

// Opening or closing a panel is remembered at once in the saved project (it is not a change
// that needs "Save"), so the project opens the next time the way it was left.
function rememberCollapsed() {
  saveDraft();
  if (currentProjectIndex == -1)
    return;
  const storedJobs = sortedJobs(projects[currentProjectIndex].data.jobs);
  const pageJobs = collectProjectData().jobs;
  if (storedJobs.length != pageJobs.length)
    return; // tasks were added or removed: the state is saved with the next "Save"
  storedJobs.forEach((storedJob, i) => {
    storedJob.collapsed = pageJobs[i].collapsed;
    const storedStages = storedJob.stages || [];
    if (storedStages.length == pageJobs[i].stages.length)
      storedStages.forEach((stage, j) => stage.collapsed = pageJobs[i].stages[j].collapsed);
  });
  saveToStorage(false);
}

// "unsaved changes" next to the project name
function updateUnsavedLabel() {
  const label = document.getElementById("unsaved-label");
  if (!label)
    return;
  let unsaved;
  if (currentProjectIndex == -1)
    unsaved = getJobElements(document.querySelector("#jobs-container")).length > 0;
  else
    unsaved = JSON.stringify(collectProjectData().jobs.map(withoutCollapsed)) != JSON.stringify(sortedJobs(projects[currentProjectIndex].data.jobs).map(withoutCollapsed))
      || getIntervalSetting() != (Number(projects[currentProjectIndex].data.interval) || 0);
  label.innerText = unsaved ? (currentProjectIndex == -1 ? "not saved yet" : "unsaved changes") : "saved";
  label.classList.toggle("unsaved", unsaved);
}

// stored jobs in the order they are shown (files may list them in any order)
function sortedJobs(jobs) {
  return [...jobs].sort((job1, job2) => job1.sortIndex - job2.sortIndex);
}

// collapsing a panel is not a change worth saving; the order is compared by position.
// An empty select reads "Choose..." or "N/A" depending on what was filled before it: both mean nothing chosen.
function withoutCollapsed(job) {
  const copy = JSON.parse(JSON.stringify(job));
  delete copy.collapsed;
  delete copy.sortIndex;
  for (const key of ["material-category", "material", "unit"])
    if (htmlHelpers.isEmptyOption(copy[key]))
      copy[key] = "";
  for (const stage of copy.stages || []) {
    delete stage.collapsed;
    delete stage.rate; // comes from the data, not a change by the user (and older saves do not have it)
    for (const key of ["approach", "tool"])
      if (htmlHelpers.isEmptyOption(stage[key]))
        stage[key] = "";
  }
  return copy;
}

// --------------------------------------
// ------------------------- TABLE EXPORT
// The calculation as a table that opens in Excel / Google Sheets, with sources, to check and publish.

function exportTable() {
  // Excel uses the system's list separator; with a decimal comma (e.g. Czech) that is ";".
  const decimalComma = (1.5).toLocaleString().includes(",");
  const number = (value, decimals = 6) => {
    if (value === "" || value === null || value === undefined)
      return "";
    const text = String(Number(Number(value).toFixed(decimals)));
    return decimalComma ? text.replace(".", ",") : text;
  };

  const rows = [[
    "Task", "Material category", "Material", "Amount", "Unit",
    "Stage", "Approach", "Tool", "Study id", "Study", "Rate (MH per study unit)", "Study unit",
    "Unit conversion factor", "Formula", "Extra inputs", "Man-hours", "Author", "Year", "Pages", "Citation", "Working day (h)",
    // spread of the study's own rate (see uncertainty.js) and, if the project shows one, the interval
    "Spread (sigma of ln rate)", "Spread from"
  ]];
  const k = getIntervalSetting();
  if (k)
    rows[0].push("Low MH (−" + k + "σ)", "High MH (+" + k + "σ)");
  const { tasks, intervals } = currentIntervals(k);
  const rangeColumns = (r) => !k ? [] : r ? [number(r.low, 2), number(r.high, 2)] : ["", ""];
  const empty = (n) => new Array(n).fill("");
  let total = 0;
  tasks.forEach((job, j) => {
    job.stages.forEach((stage, s) => {
      const r = intervals.tasks[j].stages[s];
      rows.push([
        job.name, job.materialCategory, job.material, number(job.amount), job.unit,
        stage.stage, stage.approach, stage.tool, stage.studyId, stage.study, number(stage.rate), stage.rateUnit,
        number(stage.conversionFactor), stage.formula, stage.extraInputs, number(stage.mh, 2),
        stage.author, stage.year, stage.pages, stage.citation, stage.dayHours || (stage.studyId ? "hours given" : ""),
        stage.studyId ? number(stage.sigma, 4) : "", stage.spreadSource,
        ...rangeColumns(r)
      ]);
    });
    rows.push([(job.name || "Task") + " total", ...empty(14), number(job.mh, 2), ...empty(5), number(intervals.tasks[j].sigma, 4), "combined", ...rangeColumns(intervals.tasks[j])]);
    total += job.mh;
  });
  rows.push(["PROJECT TOTAL", ...empty(14), number(total, 2), ...empty(5), number(intervals.sigma, 4), "combined", ...rangeColumns(intervals)]);

  const fileName = (currentProjectName || "Project") + " - calculation.csv";
  downloadText(fileName, toCsv(rows, decimalComma ? ";" : ","));
}

// --------------------------------------
// ------------------------- PROJECT LIST

function deleteProject(index) {
  checkProjectIndex(index, "deleteProject");
  if (!confirm("Delete the project \"" + projects[index].name + "\" from this browser?\nExport it first if you want to keep a copy."))
    return;
  projects.splice(index, 1);
  if (currentProjectIndex == index)
    currentProjectIndex = -1;
  else if (currentProjectIndex > index)
    currentProjectIndex--;
  updateUnsavedLabel();
  console.log("Deleted project from local storage.");
  saveToStorage();
  printProjects();
}

function deleteAllProjects() {
  if (!confirm("Delete all " + projects.length + " projects from this browser?\nBack them up first (the download icon on the All projects row) if you want to keep a copy."))
    return;
  projects.length = 0;
  currentProjectIndex = -1;
  updateUnsavedLabel();
  console.log("Deleted all projects from local storage.");
  saveToStorage();
  printProjects();
}

function downloadProject(index) {
  console.log("attempting download id " + index);
  checkProjectIndex(index, "downloadProject");
  const dataContent = encodeURIComponent(JSON.stringify(projects[index], null, 2))
  var dataHeader = "data:text/json;charset=utf-8,";
  var dlAnchorElement = document.getElementById('downloadAnchorElem');
  dlAnchorElement.setAttribute("href", dataHeader + dataContent);
  dlAnchorElement.setAttribute("download", projects[index].name + ".json");
  dlAnchorElement.click();
}

// --------------------------------------
// ------------------------------- BACKUP
// Projects live only in this browser; a backup file keeps all of them and Import restores it.

const lastBackupKey = "lastBackup"; // when the last backup was downloaded (ISO time)
const changedSinceBackupKey = "changedSinceBackup"; // first change of the project list after it
const backupReminderDays = 7;

function backupAllProjects() {
  const date = new Date();
  const backup = { "backup": "Construction Energetics Calculator projects", "date": date.toISOString(), "projects": projects };
  downloadText("Construction energetics projects " + date.toISOString().slice(0, 10) + ".json", JSON.stringify(backup, null, 2), "application/json");
  localStorage.setItem(lastBackupKey, date.toISOString());
  localStorage.removeItem(changedSinceBackupKey);
  document.querySelectorAll(".backup-reminder").forEach((notice) => notice.remove());
  printProjects();
}

function lastBackupText() {
  const last = localStorage.getItem(lastBackupKey);
  return last ? "Last backup: " + new Date(last).toLocaleDateString() : "No backup made yet";
}

// a reminder when projects changed more than a week ago and were not backed up since
function remindBackup() {
  const changed = localStorage.getItem(changedSinceBackupKey);
  if (!projects.length || !changed)
    return;
  const days = (Date.now() - new Date(changed).getTime()) / 86400000;
  if (!(days >= backupReminderDays))
    return;
  const last = localStorage.getItem(lastBackupKey);
  const notice = showNotice("Your projects are stored only in this browser"
    + (last ? " and have changed since the last backup (" + escapeHtml(new Date(last).toLocaleDateString()) + ")" : " and have not been backed up yet")
    + ". Clearing the browser data would delete them. ", "info");
  notice.classList.add("backup-reminder");
  const button = htmlHelpers.createElement("button", "", "Back up all projects");
  button.addEventListener("click", backupAllProjects);
  notice.querySelector(".notice-text").appendChild(button);
}

// --------------------------------------
// --------------------------------- UNDO

// A task or stage is about to be removed (element: the task, or the table row of the stage).
// Offers to put it back where it was.
function offerUndo(element, label) {
  const parent = element.parentNode, next = element.nextElementSibling, prev = element.previousElementSibling;
  const notice = showNotice("Deleted " + escapeHtml(label) + ". ", "info");
  notice.classList.add("undo-notice");
  const button = htmlHelpers.createElement("button", "", "Undo");
  button.addEventListener("click", () => {
    if (next && next.parentNode === parent)
      parent.insertBefore(element, next);
    else if (prev && prev.parentNode === parent)
      prev.after(element);
    else
      parent.appendChild(element);
    if (element.classList.contains("job"))
      recalculateTotalEnergy();
    else {
      const job = element.closest(".job");
      if (job)
        recalculateJob(job);
    }
    notice.remove();
  });
  notice.querySelector(".notice-text").appendChild(button);
  setTimeout(() => notice.remove(), 30000); // Undo is offered for 30 s
}

// Checks an imported project file. Returns { errors: [...], missingStudies: [...] }.
function checkProjectFile(project) {
  const errors = [];
  const missingStudies = [];
  if (typeof project !== "object" || project === null || Array.isArray(project))
    return { errors: ["The file is not a project exported from this calculator."], missingStudies };
  if (!project.data || !Array.isArray(project.data.jobs))
    return { errors: ["The file has no list of tasks (\"data\" → \"jobs\")."], missingStudies };
  project.data.jobs.forEach((job, i) => {
    if (typeof job !== "object" || job === null || !Array.isArray(job.stages)) {
      errors.push("Task " + (i + 1) + " is damaged (no list of stages).");
      return;
    }
    for (const stage of job.stages) {
      if (typeof stage !== "object" || stage === null || !stage.stage)
        errors.push("Task " + (i + 1) + " has a damaged stage.");
    }
  });
  if (!errors.length) // studies by the ids they have now (renumbered ones followed)
    for (const job of migrateProjectData(project.data).data.jobs)
      for (const stage of job.stages)
        if (stage.study && stage.study != -1 && !findTechnologyById(stage.study))
          missingStudies.push(stage.study);
  return { errors, missingStudies: [...new Set(missingStudies)] };
}

// Adds the projects of a backup file. Projects that are already in the list unchanged are skipped,
// so restoring a backup into the same browser does not duplicate them.
function importBackup(backup, fileName) {
  let added = 0, same = 0;
  const damaged = [], missingStudies = new Set();
  for (const project of backup.projects) {
    const { errors, missingStudies: missing } = checkProjectFile(project);
    if (errors.length) {
      damaged.push((project && project.name) || "(no name)");
      continue;
    }
    migrateProject(project); // to the current data version, as the projects in the list are
    // same content (whether panels are open does not count)
    const content = (p) => JSON.stringify(sortedJobs(p.data.jobs).map(withoutCollapsed));
    if (projects.some((p) => p.name == project.name && content(p) == content(project))) {
      same++;
      continue;
    }
    const baseName = project.name || "Unnamed project";
    project.name = baseName;
    for (let n = 2; projects.some((p) => p.name == project.name); n++)
      project.name = baseName + " (" + n + ")";
    projects.push(project);
    missing.forEach((id) => missingStudies.add(id));
    added++;
  }
  if (added) {
    saveToStorage();
    printProjects();
  }
  let message = "<b>" + escapeHtml(fileName) + "</b>: added " + added + " project(s)";
  if (same)
    message += ", " + same + " already in the list unchanged";
  message += ".";
  if (damaged.length)
    message += "<br />Damaged, not imported: " + damaged.map(escapeHtml).join(", ");
  if (missingStudies.size)
    message += "<br />Some studies they use are not in the current data, so those stages will be empty: " + [...missingStudies].map(escapeHtml).join(", ");
  showNotice(message, damaged.length || missingStudies.size ? "warning" : "info");
}

function uploadProject(uploadProjectInput) {
  const files = uploadProjectInput.files;
  if (files.length == 0) {
    showNotice("Choose a project file (.json) first.", "warning");
    return;
  }
  const file = files.item(0);
  
  const fileReader = new FileReader();
  fileReader.onload = function(loadEvent) { 
    let uploadedProject;
    try {
      uploadedProject = JSON.parse(loadEvent.target.result);
    } catch (e) {
      showNotice("<b>" + escapeHtml(file.name) + "</b> could not be read: it is not a valid project file.", "error");
      return;
    }
    if (uploadedProject && Array.isArray(uploadedProject.projects)) { // a backup of all projects
      importBackup(uploadedProject, file.name);
      uploadProjectInput.value = "";
      return;
    }
    const { errors, missingStudies } = checkProjectFile(uploadedProject);
    if (errors.length) {
      showNotice("<b>" + escapeHtml(file.name) + "</b> was not imported:<br />" + errors.map(escapeHtml).join("<br />"), "error");
      return;
    }
    migrateProject(uploadedProject); // to the current data version
    if (!uploadedProject.name)
      uploadedProject.name = file.name.replace(/\.json$/i, "");
    // keep names unique, so it is clear which one is which
    const baseName = uploadedProject.name;
    for (let n = 2; projects.some((p) => p.name == uploadedProject.name); n++)
      uploadedProject.name = baseName + " (" + n + ")";

    console.log("uploaded file - " + uploadedProject.name);
    projects.push(uploadedProject);  
    saveToStorage();
    printProjects();
    uploadProjectInput.value = "";

    let message = "Imported <b>" + escapeHtml(uploadedProject.name) + "</b>. Click its name to open it.";
    if (missingStudies.length)
      message += "<br />Some studies it uses are not in the current data, so those stages will be empty: " + missingStudies.map(escapeHtml).join(", ");
    showNotice(message, missingStudies.length ? "warning" : "info");
  }

  fileReader.readAsText(file);
}

// --------------------------------------
// ------------------------------ SAMPLES

async function loadSampleList() {
  try {
    const response = await fetch("Sample projects/samples.json");
    if (!response.ok)
      return [];
    return (await response.json())["samples"] || [];
  } catch (e) {
    console.error(e);
    return [];
  }
}

async function openSample(fileName) {
  try {
    const response = await fetch("Sample projects/" + encodeURIComponent(fileName));
    if (!response.ok)
      throw new Error("HTTP " + response.status);
    const sample = await response.json();
    loadProjectData(sample.data);
    reportDataChanges(sample.data, sample.name);
    currentProjectIndex = -1;
    displayProjectName(sample.name);
    saveDraft();
    const nameInput = document.querySelector(".new-project-input");
    if (nameInput)
      nameInput.value = sample.name;
    showNotice("Opened the sample <b>" + escapeHtml(sample.name) + "</b>. It is not saved in your list. Use <i>Save new</i> to keep a copy.");
  } catch (e) {
    showNotice("The sample could not be loaded (" + escapeHtml(e.message) + ").", "error");
  }
}

async function createSampleSelect() {
  const samples = await loadSampleList();
  const holder = document.getElementById("sample-holder");
  if (!holder || samples.length == 0)
    return;
  const select = htmlHelpers.createSelect("sample-select", false);
  htmlHelpers.createOptions(select, samples.map((s) => ({ "text": s.title || s.file, "value": s.file })), true, ["Open a sample project…", "No samples"]);
  select.addEventListener("change", () => {
    if (select.value != -1)
      openSample(select.value);
    select.selectedIndex = 0;
  });
  holder.appendChild(select);
}

// --------------------------------------
// ---------------------------- DATA INFO

// Tells the user when the data has problems or their own test file is in use.
async function showDataStatus() {
  const data = await getData();
  const overrides = getActiveOverrides();
  if (overrides.length) {
    const files = overrides.map((name) => escapeHtml(name + ".csv ← " + getDataOverride(name).fileName)).join(", ");
    const notice = showNotice("You are testing your own data in this browser: " + files + ". ", "warning", "data-notice-area");
    const button = htmlHelpers.createElement("button", "", "Go back to the published data");
    button.addEventListener("click", () => {
      overrides.forEach(clearDataOverride);
      location.reload();
    });
    notice.querySelector(".notice-text").appendChild(button);
  }
  const errorCount = data.issues.filter((i) => i.level == "error").length;
  if (errorCount)
    showNotice(errorCount + " row(s) of the data have errors and are not used. See <a href=\"data.html\">Data &amp; sources</a>.", "warning", "data-notice-area");
}

function printProjects() {
  const projectTable = document.querySelector("#project-table");
  projectTable.innerHTML = "";
  
  const columnCount = 2;
  let projectIndex = 0;
  for (const project of projects) {
    // Hack because for unknown reason the index inside events increases at the ++ after it was assigned.
    const indexForIteration = projectIndex;
    
    let columns = [];

    let label = htmlHelpers.createElement("label", "project-name", project.name);
    label.addEventListener("click", () => {
      openProject(indexForIteration);
    });
    columns.push(label);
    
    let buttonHolder = htmlHelpers.createElement("div", "project-list-row-buton-holder", "");
    let button = htmlHelpers.createElement("button", ["icon-button", "icon-button-save"], "");
    button.title = "Save";
    button.addEventListener("click", () => {
      saveProject(indexForIteration);
    });
    buttonHolder.appendChild(button);
    
    button = htmlHelpers.createElement("button", ["icon-button", "icon-button-download"], "");
    button.title = "Export";
    button.id = "dl-project-" + indexForIteration;
    button.addEventListener("click", () => {
      downloadProject(indexForIteration);
    });
    buttonHolder.appendChild(button);
    
    button = htmlHelpers.createElement("button", ["icon-button", "icon-button-delete"], "");
    button.title = "Delete";
    button.addEventListener("click", () => {
      deleteProject(indexForIteration);
    });
    buttonHolder.appendChild(button);
    
    columns.push(buttonHolder);
    let row = htmlHelpers.createTableRow("", columns, columnCount);
    row.classList.add("project-list-row");
    projectTable.appendChild(row);
    projectIndex++;
  }

  // a row for the whole list: export = backup of all projects, delete = delete all
  if (projects.length) {
    const label = htmlHelpers.createElement("label", "project-name", "All projects");
    label.title = lastBackupText();
    const lastBackup = htmlHelpers.createElement("span", "all-projects-backup", lastBackupText());
    const nameHolder = htmlHelpers.createElement("div", "", "");
    nameHolder.append(label, lastBackup);
    const buttonHolder = htmlHelpers.createElement("div", "project-list-row-buton-holder", "");
    let button = htmlHelpers.createElement("button", ["icon-button", "icon-button-save"], "");
    button.title = "Each project is saved on its own row";
    button.disabled = true;
    button.style.visibility = "hidden"; // keeps the icons in line with the rows above
    buttonHolder.appendChild(button);
    button = htmlHelpers.createElement("button", ["icon-button", "icon-button-download"], "");
    button.title = "Back up: download all projects as one file; Import restores it. " + lastBackupText();
    button.addEventListener("click", backupAllProjects);
    buttonHolder.appendChild(button);
    button = htmlHelpers.createElement("button", ["icon-button", "icon-button-delete"], "");
    button.title = "Delete all projects";
    button.addEventListener("click", deleteAllProjects);
    buttonHolder.appendChild(button);
    const row = htmlHelpers.createTableRow("", [nameHolder, buttonHolder], columnCount);
    row.classList.add("project-list-row", "all-projects-row");
    projectTable.appendChild(row);
  }
  
  let columns = [];
  const newProjectInput = htmlHelpers.createElement("input", "new-project-input");
  newProjectInput.placeholder = "New project name";
  columns.push(newProjectInput);
  let button = htmlHelpers.createElement("button", "", "Save new");
  button.addEventListener("click", () => {
    saveProject(-1, newProjectInput.value);
  });
  columns.push(button);
  let row = htmlHelpers.createTableRow("", columns, columnCount);
  projectTable.appendChild(row);
  
  columns = [];
  const uploadProjectInput = htmlHelpers.createElement("input", "upload-project-input");
  uploadProjectInput.type = "file";
  columns.push(uploadProjectInput);
  uploadProjectInput.accept = ".json,application/json";
  uploadProjectInput.title = "A project file exported from this calculator, or a backup of all projects";
  button = htmlHelpers.createElement("button", "", "Import");
  button.addEventListener("click", () => {
    uploadProject(uploadProjectInput);
  });
  columns.push(button);
  row = htmlHelpers.createTableRow("", columns, columnCount);
  projectTable.appendChild(row);

}

// --------------------------------------
// --------------------------------- JOBS

function getJobElements(ancestorElement) {
  return ancestorElement.getElementsByClassName("job");
}

function addJob(jobContainer) {
  jobContainer.prepend(createJob(jobId++));

  // perform some actions to not do them manually on every refresh
  if (0) {
    // select limestone in the one job
    let select = document.querySelector(".material-category-select");
    select.value = "Stone";
    select.dispatchEvent(new Event('change'));
    select = document.querySelector(".material-select");
    select.value = "Limestone";
    select.dispatchEvent(new Event('change'));
    
    // amount
    let input = document.querySelector(".amount-input");
    input.value = 12;

    // select approach and tool
    select = document.querySelector(".approach-select");
    select.value = "Collecting";
    select.dispatchEvent(new Event('change'));

    select = document.querySelector(".tool-select");
    select.value = "1";
    select.dispatchEvent(new Event('change'));
  }
}

function clearAllJobs(jobsContainer) {
  jobsContainer.innerHTML = "";
  document.querySelectorAll(".undo-notice").forEach((notice) => notice.remove()); // they belong to what was on the page
}

// --------------------------------------
// -------------------------- JOB SORTING

function getJobId(jobDiv) {
  return jobDiv.id.split("-")[1];
}

function swapElements(elem1, elem2) {
  const afterElem2 = elem2.nextElementSibling;
  //console.log(elem2);
  const parent = elem2.parentNode;
  //console.log(parent);
  if (elem1 === afterElem2)
  	parent.insertBefore(elem1, elem2);
  else {
  	elem1.replaceWith(elem2);
  	parent.insertBefore(elem1, afterElem2);
  }
}

function swapJobs(oldJobDiv, otherJobDiv) {
  if (!otherJobDiv) {
    console.log("No sibling to swap with");
    return;
  }
  let oldId = getJobId(oldJobDiv);
  let otherId = getJobId(otherJobDiv);
  console.log("swapping #" + oldId + " with #" + otherId);
  animateReorder(oldJobDiv.parentNode, () => swapElements(oldJobDiv, otherJobDiv));
  scheduleDraftSave();
  // TODO swap the data structure ids
}

function sortJobUp(oldJobDiv) {
  let otherJobDiv = oldJobDiv.previousElementSibling;
  swapJobs(oldJobDiv, otherJobDiv);
}

function sortJobDown(oldJobDiv) {
  let otherJobDiv = oldJobDiv.nextElementSibling;
  swapJobs(oldJobDiv, otherJobDiv);
}

// --------------------------------------
// --------------------------------- MAIN

function main() {
  // init project list data structure
  if (localStorage.projects)
    projects = JSON.parse(localStorage.getItem("projects"));
  else {
    projects = [];
  }
  // projects saved with an older version of the data: follow renumbered studies (project-versions.js)
  if (projects.map(migrateProject).some(Boolean))
    saveToStorage(false);
  // projects saved before backups existed: start counting the week from now
  if (projects.length && !localStorage.getItem(lastBackupKey) && !localStorage.getItem(changedSinceBackupKey))
    localStorage.setItem(changedSinceBackupKey, new Date().toISOString());
  printProjects();
  remindBackup();
  
  setJobEnergyChangeFunction(recalculateTotalEnergy);
  setSortFunctions(sortJobUp, sortJobDown);

  const jobsContainer = document.querySelector("#jobs-container");
  if (!restoreDraft()) { // continue where the user left off
    addJob(jobsContainer);
    displayProjectName("");
  }
  // typing a name or changing a select also counts as a change
  jobsContainer.addEventListener("input", scheduleDraftSave);
  jobsContainer.addEventListener("change", scheduleDraftSave);
  jobsContainer.addEventListener("collapsible-toggle", rememberCollapsed);
  enableDragReorder(jobsContainer, { handle: ".job-header" }); // drag a task by its header
  // window.calculator for scripts and AI agents (see llms.txt)
  installAgentApi({
    loadProject: (data, name) => {
      loadProjectData(data);
      currentProjectIndex = -1; // a new, unsaved project
      displayProjectName(name);
      saveDraft();
    },
    describeTasks: () => Array.from(getJobElements(jobsContainer)).map(describeJob),
    intervalSetting: () => getIntervalSetting()
  });
  jobsContainer.addEventListener("reorder", scheduleDraftSave); // tasks or stages moved
  jobsContainer.addEventListener("panel-remove", (e) => offerUndo(e.target, e.detail.label));
  document.getElementById("interval-select").addEventListener("change", () => {
    updateIntervals();
    scheduleDraftSave();
  });
  
  document.getElementById('export-table-button').addEventListener('click', exportTable);
  createSampleSelect();
  showDataStatus();
  
  document.getElementById('add-job-button').addEventListener('click', () => {
    addJob(document.querySelector("#jobs-container"));
  });
  document.getElementById('clear-all-button').addEventListener('click', () => {
    if (!confirm("Remove all tasks from the page and start a new project?\nSaved projects in the list are not affected."))
      return;
    clearAllJobs(jobsContainer);
    addJob(jobsContainer);
    currentProjectIndex = -1;
    displayProjectName("");
    recalculateTotalEnergy();
  });
}

main();