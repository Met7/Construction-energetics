import * as htmlHelpers from "./helpers/html-helpers.js";
import * as helpers from "./helpers/helpers.js";
import { createJob, describeJob, saveJob, loadJob, setJobEnergyChangeFunction, setSortFunctions } from "./job-generator.js";
import { findTechnologyById } from "./stage-generator.js";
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

function saveToStorage() {
  localStorage.setItem("projects", JSON.stringify(projects));
  console.log("Saved projects to local storage.");
}

// Current content of the page as project data ({ jobs: [...] }).
function collectProjectData() {
  let projectSave = {};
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

// Puts project data on the page (replacing what is there).
function loadProjectData(projectData) {
  const jobsContainer = document.querySelector("#jobs-container");
  // panels appear in their saved state at once, without the open/close animation
  jobsContainer.classList.add("loading");
  setTimeout(() => jobsContainer.classList.remove("loading"), 50);
  clearAllJobs(jobsContainer);
  jobId = 1;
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
  saveToStorage();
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
    unsaved = JSON.stringify(collectProjectData().jobs.map(withoutCollapsed)) != JSON.stringify(sortedJobs(projects[currentProjectIndex].data.jobs).map(withoutCollapsed));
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
    "Unit conversion factor", "Formula", "Extra inputs", "Man-hours", "Author", "Year", "Pages", "Citation"
  ]];
  let total = 0;
  for (const jobElement of getJobElements(document.querySelector("#jobs-container"))) {
    const job = describeJob(jobElement);
    for (const stage of job.stages)
      rows.push([
        job.name, job.materialCategory, job.material, number(job.amount), job.unit,
        stage.stage, stage.approach, stage.tool, stage.studyId, stage.study, number(stage.rate), stage.rateUnit,
        number(stage.conversionFactor), stage.formula, stage.extraInputs, number(stage.mh, 2),
        stage.author, stage.year, stage.pages, stage.citation
      ]);
    rows.push([(job.name || "Task") + " total", "", "", "", "", "", "", "", "", "", "", "", "", "", "", number(job.mh, 2)]);
    total += job.mh;
  }
  rows.push(["PROJECT TOTAL", "", "", "", "", "", "", "", "", "", "", "", "", "", "", number(total, 2)]);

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
      else if (stage.study && stage.study != -1 && !findTechnologyById(stage.study))
        missingStudies.push(stage.study);
    }
  });
  return { errors, missingStudies: [...new Set(missingStudies)] };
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
    const { errors, missingStudies } = checkProjectFile(uploadedProject);
    if (errors.length) {
      showNotice("<b>" + escapeHtml(file.name) + "</b> was not imported:<br />" + errors.map(escapeHtml).join("<br />"), "error");
      return;
    }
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
  uploadProjectInput.title = "A project file exported from this calculator";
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

const reorderDuration = 250; // ms

// Runs change() (which moves children of the container around) and slides the children
// from where they were shown to their new place. skip: a child to leave alone (the dragged one).
function animateReorder(container, change, skip = null) {
  const items = [...container.children].filter(el => el !== skip);
  const before = new Map(items.map(el => [el, el.getBoundingClientRect().top])); // as shown, mid-animation included
  change();
  const moved = [];
  for (const el of items) {
    el.style.transition = "none";
    el.style.transform = "";
    const delta = before.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(delta) < 0.5)
      continue;
    el.style.transform = `translateY(${delta}px)`;
    moved.push(el);
  }
  if (!moved.length)
    return;
  container.offsetHeight; // apply the start positions before turning the transition on
  for (const el of moved) {
    el.style.transition = `transform ${reorderDuration}ms ease`;
    el.style.transform = "";
    el.addEventListener("transitionend", () => { el.style.transition = ""; }, { once: true });
  }
}

// Drag a task by its header to a new place. Starts after the pointer moves a few pixels,
// so a plain click still opens/closes the task; inputs and buttons in the header work as before.
function enableJobDragging(jobsContainer) {
  const threshold = 5; // px
  const edge = 50; // px from the window edge where the page scrolls by itself
  let drag = null;

  jobsContainer.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") // touch keeps scrolling the page; the arrows still work
      return;
    const header = e.target.closest(".job-header");
    if (!header || e.target.closest("input, button, select, textarea"))
      return;
    const job = header.closest(".job");
    if (!job || job.parentNode !== jobsContainer)
      return;
    drag = { job, header, pointerId: e.pointerId, startY: e.pageY, lastClientY: e.clientY, started: false, startOrder: [...jobsContainer.children] };
  });

  jobsContainer.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId)
      return;
    drag.lastClientY = e.clientY;
    if (!drag.started) {
      if (Math.abs(e.pageY - drag.startY) < threshold || jobsContainer.children.length < 2)
        return;
      startDrag();
    }
    e.preventDefault();
    follow();
  });

  jobsContainer.addEventListener("pointerup", (e) => { if (drag && e.pointerId === drag.pointerId) endDrag(); });
  jobsContainer.addEventListener("pointercancel", (e) => { if (drag && e.pointerId === drag.pointerId) endDrag(); });

  function startDrag() {
    drag.started = true;
    try { drag.header.setPointerCapture(drag.pointerId); } catch (err) { } // keeps the moves coming when the pointer leaves the header
    drag.startTop = drag.job.offsetTop;
    drag.job.style.transition = "none";
    drag.job.classList.add("dragging");
    document.body.classList.add("dragging-job");
    window.getSelection().removeAllRanges(); // text selected by the press before the drag began
    drag.frame = requestAnimationFrame(step);
  }

  // every frame while dragging: scroll when the pointer is near the window's top or bottom edge
  function step() {
    if (!drag)
      return;
    const y = drag.lastClientY;
    let by = 0;
    if (y < edge)
      by = -Math.ceil((edge - y) / 4);
    else if (y > window.innerHeight - edge)
      by = Math.ceil((y - window.innerHeight + edge) / 4);
    if (by) {
      window.scrollBy(0, by);
      follow();
    }
    drag.frame = requestAnimationFrame(step);
  }

  // draw the task under the pointer and move it past the neighbours whose middle it crossed
  function follow() {
    const y = drag.lastClientY;
    const job = drag.job;
    const top = drag.startTop + (y + window.scrollY - drag.startY); // where the task should be drawn
    const middle = top + job.offsetHeight / 2;
    let target = null; // element to insert before; undefined = no move
    let prev = job.previousElementSibling, next = job.nextElementSibling;
    while (prev && middle < prev.offsetTop + prev.offsetHeight / 2) {
      target = prev;
      prev = prev.previousElementSibling;
    }
    if (target === null) {
      let after = null;
      while (next && middle > next.offsetTop + next.offsetHeight / 2) {
        after = next;
        next = next.nextElementSibling;
      }
      if (after)
        target = after.nextElementSibling || "end";
    }
    if (target)
      animateReorder(jobsContainer, () => {
        if (target === "end")
          jobsContainer.appendChild(job);
        else
          jobsContainer.insertBefore(job, target);
      }, job);

    job.style.transform = `translateY(${top - job.offsetTop}px)`;
  }

  function endDrag() {
    const d = drag;
    drag = null;
    if (!d.started)
      return;
    cancelAnimationFrame(d.frame);
    try { d.header.releasePointerCapture(d.pointerId); } catch (err) { }
    document.body.classList.remove("dragging-job");
    // the click that ends a drag must not open/close the task
    const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
    // settle into the new place
    const job = d.job;
    job.offsetHeight;
    job.style.transition = `transform ${reorderDuration}ms ease`;
    job.style.transform = "";
    setTimeout(() => {
      job.classList.remove("dragging");
      job.style.transition = "";
    }, reorderDuration);
    const order = [...jobsContainer.children];
    if (order.some((el, i) => el !== d.startOrder[i]))
      scheduleDraftSave();
  }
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
  printProjects();
  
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
  enableJobDragging(jobsContainer);
  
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