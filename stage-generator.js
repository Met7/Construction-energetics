import * as helpers from "./helpers/helpers.js"; 
import * as htmlHelpers from "./helpers/html-helpers.js"; 
import * as materialsHelpers from "./helpers/materials-helpers.js"; 
import * as studiesHelpers from "./helpers/studies-helpers.js";
import * as technologiesHelpers from "./helpers/technologies-helpers.js"; 
import { moveItem } from "./helpers/reorder.js";
import { spreadSourceText, interval, coverage } from "./uncertainty.js";
                   
const defaultTechTooltip = "No study selected";                   
const worksForAllText = "Any";
const usesNothingText = "None";
const manualTechText = "Set Manually";
const unspecifiedText = "Unspecified";

// event for manual triggering
const event = new CustomEvent("change", { "detail": "Material manual trigger" });

let jobMaterials; // keep info about selected material per job

// --------------------------------------
// ------------------------- HTML HELPERS

// stageElement is expected to be the main stage parent that contains the data-stage attribute
function getStageName(stageElement) {
  return stageElement.getAttribute("data-stage");
}

function getJobElement(element) {
  return htmlHelpers.getAncestorElement(element, "job");
}

function getStageElement(element) {
  return htmlHelpers.getAncestorElement(element, "stage");
}

function createExtraParameterInput(stageElement, name) {
  //console.log("Creating custom input, name: " + name);
  let inputElement;
  inputElement = htmlHelpers.createElement("input", 'custom-input');
  inputElement.type = 'number';
  inputElement.min = 0;
  inputElement.value = 0;
  inputElement.setAttribute("data-name", name);
  
  inputElement.addEventListener("change", () => {
    //console.log("Custom input changed");
    updateMh(stageElement);
  });
  
  const columnCount = stageElement.getAttribute("data-column-count");
  let row = htmlHelpers.createTableRow(name + ":", [inputElement], columnCount, [1, 4]);
  row.classList.add("custom-input-row");
  stageElement.insertBefore(row, stageElement.getElementsByClassName("work-rate-row")[0]);
}

// collect custom stage parameters
function getExtraParameters(stageElement, valuesOnly = false) {
  let params = [];
  const inputElements = stageElement.getElementsByClassName("custom-input");
  for (let inputElement of inputElements) {
    let value;
    if (inputElement.nodeName == "INPUT")
      value = inputElement.value;
    else if (inputElement.nodeName == "SELECT") // not used atm
      value = htmlHelpers.getSelectValue(inputElement);
    if (value) {
      if (valuesOnly)
        params.push(value)
      else
        params.push({"name": inputElement.getAttribute("data-name"), "value": value});
    }
  }
  return params;
}

// set custom stage parameter input values
function setExtraParameters(stageElement, values) {
  const inputElements = stageElement.getElementsByClassName("custom-input");
  if (inputElements.length != values.length)
    console.log("setExtraParameters: number of values " + values.length + " != number of inputs " + inputElements.length);
  let i = 0;
  for (const inputElement of inputElements) {
    if (i == values.length)
      break;
    if (inputElement.nodeName  == "INPUT")
      inputElement.value = values[i];
    else if (inputElement.nodeName  == "SELECT")
      htmlHelpers.setSelectedByText(inputElement, values[i]);
    i++;
  }
}

function getAdditionalFormulaParameters(studySelect) {
  let data = [];
  const param1 = htmlHelpers.getSelectData(studySelect, "param1");
  if (param1)
    data[0] = param1;
  return data;
}

// button with a tooltip
function createTooltip(cssClass, defaultText) {
  const button = htmlHelpers.createElement("div", "tooltip", "i");
  //const button = htmlHelpers.createElement("button", ["icon-button", "icon-button-info"], "");
  button.classList.add(cssClass);
  const text = htmlHelpers.createElement("span", "tooltip-text");
  text.classList.add("tooltip-left");
  text.innerHTML = defaultText;
  button.appendChild(text);
  return button;
}

function createTechTooltip() {
  const tooltip = createTooltip("study-info-button", defaultTechTooltip);
  tooltip.addEventListener("click", () => {
    const citationElement = tooltip.querySelector(".citation");
    if (citationElement) {
      // some hack to support html in the clipboard
      // const clipboardItem = new ClipboardItem({
        // "text/plain": new Blob([richTextDiv.innerText], { type: "text/plain" }),
        // "text/html": new Blob([richTextDiv.outerHTML], { type: "text/html" }),
      // });
      // navigator.clipboard.write([clipboardItem]);
      navigator.clipboard.writeText(citationElement.innerHTML);
    }
  });
  return tooltip;
}

function updateTechTooltip(tooltip, author, year, pages, note, day = "") {
  //console.log("Updating tooltip for " + author + ", " + year + ", " + pages + ", " + note + ".");
  let text;
  if (!author)
    text = defaultTechTooltip;
  else {
    let citation = studiesHelpers.getStudyCitation(author, year);
    if (!citation)
      citation = author + " " + year + ": no citation";
    text = "<span class=\"citation\">" + citation + "</span>";
    text += "<br />Pages: " + pages;
    if (note && note != "undefined")
      text += "<br />" + "Note: " + note;
    if (day && day != "undefined")
      text += "<br />Working day: " + day + " h (the study gives days)";
    else if (author !== "-")
      text += "<br />Working day: the study gives hours";
    text += "<br />(Click to copy citation)";
  }
  const textElement = tooltip.childNodes[1];
  textElement.innerHTML = text;
}

// --------------------------------------
// ---------------------- TECHNOLOGY DATA

const technologyData = await technologiesHelpers.loadTechnologiesFromCsv();
//console.log(technologyData);

function getApplicableTechnologies(stageName, materialCategory, material, approach = "", tool = "") {
  //console.log("Get applicable tech for: " + stageName + ", " + materialCategory + ", " + material + ", " + approach + ", " + tool);
  //console.log(" ------- TODO find out why the manual value is there 3x");
  
  if (material == "")
    return [];

  if (!(stageName in technologyData) && stageName != worksForAllText) {
    console.log("getApplicableTechnologies: Stage not found - quitting");
    return [];
  }

  let technologiesForStage = [...technologyData[stageName]];
  if (worksForAllText in technologyData && stageName != worksForAllText) // techs that work for all stages
    technologiesForStage.push(...technologyData[worksForAllText]);
  
  //console.log("Tech for stage: ");
  //console.log(technologiesForStage);
  // Filter by material category and material
  let technologies = technologiesForStage.filter(
    (tech) => (materialCategory == worksForAllText || (tech.material_category == worksForAllText || helpers.strEq(tech.material_category, materialCategory)))
              && 
              (material == worksForAllText || (tech.material == worksForAllText || helpers.strEq(tech.material, material)))
  ) // TODO support lists
  
  //console.log("Tech before approach: ");
  //console.log(technologies);
  
  // TODO support lists
  if (approach)
    technologies = technologies.filter((tech) => 
      helpers.strEq(tech.approach, approach) || tech.approach == worksForAllText || approach == worksForAllText || tech.approach == unspecifiedText 
    );
  if (tool)
    technologies = technologies.filter((tech) => 
      helpers.strEq(tech.tool, tool) || tech.tool == worksForAllText  || tool == worksForAllText || tech.tool == unspecifiedText
    );
  
  //console.log(technologies);
  return technologies;
}

// --------------------------------------
// ------------------------------- ENERGY

// called by job to pass callback function
let onEnergyChange; // takes 1 param - any descendant element of the parent job works.
function setEnergyChangeFunction(energyChangeFunction) {
  onEnergyChange = energyChangeFunction;
}

function getStageMhElement(element) {
  return getStageElement(element).querySelector(".stage-mh-label");
}

// Stage MH total - value in the header.
// The unrounded number is kept in data-mh, totals are summed from it (not from the label text).
function setStageMh(stageElement, mhAmount) {
  mhAmount = Number(mhAmount);
  if (!Number.isFinite(mhAmount))
    mhAmount = 0;
  getStageElement(stageElement).setAttribute("data-mh", mhAmount);
  getStageMhElement(stageElement).innerHTML = helpers.formatEnergy(mhAmount);
  onEnergyChange(stageElement); // in job-generator
}

// Find a technology (study row) by its id, in any stage. Used to check imported projects.
function findTechnologyById(id) {
  for (const stageTechnologies of Object.values(technologyData))
    for (const tech of stageTechnologies)
      if (tech.id == id)
        return tech;
  return null;
}

// Studies whose id changed, by stage: "stage|old id" -> new id. Saved projects still name the old id.
const renamedStudies = {
  "Transportation|Lancaster 2017 1700": "Lancaster 2017 2400" // two rows shared the id; the carrying one was renumbered (Dec 2026)
};

// The study a saved stage means, with the approach and tool it has now: follows a renamed id, and a study
// whose approach or tool label was corrected since the project was saved (e.g. Erasmus 1965 1000-1400).
function resolveSavedStudy(saveData) {
  const stage = saveData["stage"], saved = saveData["study"];
  const result = { "approach": saveData["approach"], "tool": saveData["tool"], "study": saved };
  if (!saved || saved == -1 || !technologyData || !technologyData[stage])
    return result;
  const id = renamedStudies[stage + "|" + saved] || saved;
  const tech = [...technologyData[stage], ...(technologyData[worksForAllText] || [])].find((t) => t.id == id);
  if (!tech)
    return result;
  return { "approach": tech.approach, "tool": tech.tool, "study": id };
}

// --------------------------------------
// ------------------------- CREATE STAGE

function createStage(stageData) {
  //console.log("Creating a stage - " + stageData.stageName);
  //console.log(stageData);
  
  let stageDiv = htmlHelpers.createElement('div', 'stage');
  stageDiv.setAttribute("data-stage", stageData.stageName);
  
  // Stage header
  const stageHeader = htmlHelpers.createElement("div", ["stage-header", "collapsible"]);
  const stageNameLabel = htmlHelpers.createElement("label", "stage-name", "STAGE: " + stageData.stageName);
  let delButton = htmlHelpers.createElement("button", ["icon-button", "icon-button-delete"], "");
  delButton.title = "Remove";
  delButton.addEventListener("click", (e) => {
    e.stopPropagation();
    removeStage(stageDiv);
  });
  const mhLabel = htmlHelpers.createElement("p", "stage-mh-label", helpers.formatEnergy(0));
  // chosen approach and tool, filled in by updateStageChoice
  stageNameLabel.appendChild(htmlHelpers.createElement("span", "stage-choice", ""));
  
  // move among the stages of the same kind (the order of the kinds stays fixed)
  const moveStage = (direction) => moveItem(stageDiv.closest("tr"), direction, sameStageKind);
  let buttonUp = htmlHelpers.createElement("button", ["icon-button", "icon-button-small-arrow-up", "stage-up"], "");
  buttonUp.title = "Move up";
  buttonUp.addEventListener("click", (e) => {
    e.stopPropagation();
    moveStage(-1);
  });
  let buttonDown = htmlHelpers.createElement("button", ["icon-button", "icon-button-small-arrow-down", "stage-down"], "");
  buttonDown.title = "Move down";
  buttonDown.addEventListener("click", (e) => {
    e.stopPropagation();
    moveStage(1);
  });
  
  stageHeader.appendChild(stageNameLabel);
  const headerRightSide = htmlHelpers.createElement("div", "stage-header-right-side");
  headerRightSide.appendChild(mhLabel);
  // the interval when the project shows one (showStageInterval)
  headerRightSide.appendChild(htmlHelpers.createElement("p", "mh-interval", ""));
  headerRightSide.appendChild(buttonUp);
  headerRightSide.appendChild(buttonDown);
  headerRightSide.appendChild(delButton);
  stageHeader.appendChild(headerRightSide);
  stageDiv.appendChild(stageHeader);
  
  // Stage body
  const stageBody = htmlHelpers.createElement("div", ["stage-list", "collapsible-content", "short"]);  
  
  const columnCount = 5;
  // create the table
  let stageTable = htmlHelpers.createElement('table', 'stage-table');
  stageTable.classList.add(`stage-${stageData.stageName}`);
  stageTable.setAttribute("data-column-count", columnCount);
	
  // creating this early to pass to the custom imput event
  const conversionFactorInput = htmlHelpers.createElement("input", "unit-conversion");
  
  // Approach select
  let approachSelect = htmlHelpers.createSelect('approach-select');
  let row = htmlHelpers.createTableRow("Approach: ", [approachSelect], columnCount, [1, 4]);
  stageTable.appendChild(row);
  
  // Tool select
  let toolSelect = htmlHelpers.createSelect('tool-select');
  row = htmlHelpers.createTableRow("Tool: ", [toolSelect], columnCount, [1, 4]);
  stageTable.appendChild(row);
  
  // Study select
  let infoButton = createTechTooltip();
  let studySelect = htmlHelpers.createSelect('study-select');
  
  studySelect.addEventListener("change", () => { // TODO optimize - get data from the selected option
    let extraInputNames = [];
    const extraName = htmlHelpers.getSelectData(studySelect, "input1_name");
    if (extraName)
      extraInputNames[0] = extraName;
    
    chooseStageStudy(
      stageTable,
      htmlHelpers.getSelectText(studySelect),
      htmlHelpers.getSelectData(studySelect, "unit"),
      htmlHelpers.getSelectValue(studySelect),
      extraInputNames,
      extractConversions(studySelect)
    );
    updateTechTooltip(
      infoButton,
      htmlHelpers.getSelectData(studySelect, "author"),
      htmlHelpers.getSelectData(studySelect, "year"),
      htmlHelpers.getSelectData(studySelect, "pages"),
      htmlHelpers.getSelectData(studySelect, "note"),
      htmlHelpers.getSelectData(studySelect, "day")
    );
  });
  
  row = htmlHelpers.createTableRow("Study: ", [studySelect, infoButton], columnCount, [1, 3]);
  row.classList.add("stage-study-row");
  stageTable.appendChild(row);
  
  // Approach and tool select events
  approachSelect.addEventListener("change", () => {
    //clearStage(stageTable, approachSelect);
    chooseStageApproach(stageData.stageName, toolSelect, htmlHelpers.getSelectText(approachSelect));
    updateStageChoice(stageDiv);
  });
  toolSelect.addEventListener("change", () => {
    chooseStageTool(stageData.stageName, studySelect, htmlHelpers.getSelectText(approachSelect), htmlHelpers.getSelectText(toolSelect));
    updateStageChoice(stageDiv);
  });
  
  // output fields
  row = htmlHelpers.createTableRow("Study work rate: ", [htmlHelpers.createElement("p", "study-speed", htmlHelpers.emptySelectText)], columnCount, [1, 4]);
  row.classList.add("work-rate-row");
  stageTable.appendChild(row);
  conversionFactorInput.addEventListener("change", () => {
    //console.log("Conversion input changed");
    delete conversionFactorInput.dataset.exact; // typed in (or loaded): the field's value is the factor
    updateMh(stageTable, conversionFactorInput.value);
  });
  const holder = htmlHelpers.createElement("div");
  holder.appendChild(conversionFactorInput);
  holder.appendChild(htmlHelpers.createElement("label", "conversion-unit-label", ""));
  stageTable.appendChild(htmlHelpers.createTableRow("Unit conversion factor:", [
    holder,
    htmlHelpers.createElement("label", "", "Converted rate:"), 
    htmlHelpers.createElement("p", "total-speed", htmlHelpers.emptySelectText)
  ], columnCount));
  // the whole calculation written out, so it can be checked by hand
  row = htmlHelpers.createTableRow("Calculation:", [htmlHelpers.createElement("p", "calc-explanation", htmlHelpers.emptySelectText)], columnCount, [1, 4]);
  row.classList.add("calc-row");
  stageTable.appendChild(row);
  // how much the study's own rate varies (filled in by showStageInterval)
  const spreadHolder = htmlHelpers.createElement("div", "stage-spread", htmlHelpers.emptySelectText);
  row = htmlHelpers.createTableRow("Spread:", [spreadHolder], columnCount, [1, 4]);
  row.classList.add("spread-row");
  stageTable.appendChild(row);
    
  stageBody.appendChild(stageTable);
  stageDiv.appendChild(stageBody);
  
  htmlHelpers.makeCollapsible(stageHeader); // must be done after the content (stageBody) exists
 
  return stageDiv;
}

// Shows the chosen approach and tool next to the stage name.
function updateStageChoice(stageDiv) {
  const choices = [".approach-select", ".tool-select"]
    .map((selector) => htmlHelpers.getSelectText(stageDiv.querySelector(selector)))
    .filter((text) => !htmlHelpers.isEmptyOption(text));
  stageDiv.querySelector(".stage-choice").textContent = choices.length ? "(" + choices.join(", ") + ")" : "";
}

// Two rows of the job table hold stages of the same kind (e.g. two Extractions).
function sameStageKind(rowA, rowB) {
  const a = rowA.querySelector(":scope > td > .stage"), b = rowB.querySelector(":scope > td > .stage");
  return !!a && !!b && a.getAttribute("data-stage") === b.getAttribute("data-stage");
}

// Hides the arrows of stages that have no stage of the same kind to swap with on that side.
function updateStageArrows(jobTable) {
  for (const row of jobTable.children) {
    const stage = row.querySelector(":scope > td > .stage");
    if (!stage)
      continue;
    const up = stage.querySelector(".stage-up"), down = stage.querySelector(".stage-down");
    up.classList.toggle("no-swap", !(row.previousElementSibling && sameStageKind(row, row.previousElementSibling)));
    down.classList.toggle("no-swap", !(row.nextElementSibling && sameStageKind(row, row.nextElementSibling)));
  }
}

// --------------------------------------
// ------------------------------- EVENTS

// specific inputs for some formulas (default has none)
function createFormulaInputs(stageTable, inputs) {
  for (const input of inputs) {
    let inputElement;
    if (input.type == 'select') {
      const inputElement = htmlHelpers.createSelect('custom-input');
      htmlHelpers.createOptions(inputElement, input.options); 
      inputElement.selectedIndex = stageData.selectedIndex;
    }
    else if (input.type == 'number') {
      inputElement = htmlHelpers.createElement("input", 'custom-input');
      inputElement.type = 'number';
      inputElement.min = 0;
      inputElement.value = input.defaultValue;
      inputElement.setAttribute("data-formula", input.formula);
    } else
      throw('stage-generator::createStage: Unknown input type - ' + input.type);
    
    inputElement.setAttribute("data-name", input.name);
    
    inputElement.addEventListener("change", () => {
      //console.log("Custom input changed");
      updateMh(stageTable, conversionFactorInput.value);
    });
    
    let row = htmlHelpers.createTableRow(input.label + ":", [inputElement], columnCount, [1, 4]);
    row.classList.add("custom-input-row");
    stageTable.insertBefore(row, stageTable.getElementsByClassName(insertBefore)[0]);
  }
}

function setStageMaterial(stageElement, materialCategory, material) {
  const stageName = getStageName(stageElement);
  //console.log("Set material for: " + stageName);
  const technologies = getApplicableTechnologies(stageName, materialCategory, material);
  
  const approachSelect = stageElement.querySelector(".approach-select");
  //let options = [{ label: "Choose", data: "0" }];
  let options = [];
  for (const tech of technologies) {
    options.push(tech.approach);
  }
  options = [...new Set(options)];
  htmlHelpers.createOptions(approachSelect, options);
  approachSelect.dispatchEvent(new Event('change'));
}


function chooseStageApproach(stageName, toolSelect, approach) {
  //console.log("ChooseStageApproach for : " + stageName + ", approach: " + approach);
  
  if (htmlHelpers.isEmptyOption(approach)) {  
    htmlHelpers.emptyInput(toolSelect);
    toolSelect.dispatchEvent(new Event('change'));
    return;
  }
  
  const [materialCategory, material, unit] = getJobProperties(toolSelect);
  const technologies = getApplicableTechnologies(stageName, materialCategory, material, approach);
  let options = [];
  for (const tech of technologies)
    options.push(tech.tool);
  options = [...new Set(options)];
  
  htmlHelpers.createOptions(toolSelect, options);
}


function chooseStageTool(stageName, studySelect, approach, tool) {
  //console.log("ChooseStageTool for : " + stageName + ", approach: " + approach + ", tool: " + tool);
  
  if (htmlHelpers.isEmptyOption(tool)) {  
    htmlHelpers.emptyInput(studySelect);
    studySelect.dispatchEvent(new Event('change'));
    return;
  }
  
  const [materialCategory, material, unit] = getJobProperties(studySelect);
  const technologies = getApplicableTechnologies(stageName, materialCategory, material, approach, tool);

  //console.log(technologies);
  
  let options = [];
  for (const tech of technologies) {
    let optionText = tech.author + " " + tech.year;
    if (tech.description)
      optionText += ": " + tech.description;
    if (tech.tech_note)
      optionText += " (note: " + tech.tech_note + ")";
    optionText += "  [" + tech.approach + " - " + tech.tool + "]";
    let optionsData = {
      "text": optionText,
      "value": tech.rate,
      "id": tech.id,
      "author": tech.author,
      "year": tech.year,
      "pages": tech.pages,
      "note": tech.tech_note,
      "day": tech.day_hours || "",
      "sigma": tech.sigma || 0,
      "factor": tech.spread_factor || 1,
      "spread": spreadSourceText(tech.spread_source, tech),
      "unit": tech.unit
    };
    if (tech.formula) {
      //console.log(tech);
      optionsData["formula"] = tech.formula;
      if (tech.input1_name)
        optionsData["input1_name"] = tech.input1_name;
      if (tech.param1)
        optionsData["param1"] = tech.param1;
      //console.log(optionsData);
    }
    
    //console.log("Checking conversions for select entry. Job unit> " + unit + ", tech unit:" + tech.unit);
    //if (tech.unit != unit && ("conversions" in tech)) {
    if ("conversions" in tech) {
      for (const conversionUnit of Object.keys(tech["conversions"]))
        optionsData["conversion-" + conversionUnit] = tech["conversions"][conversionUnit];
    }
    options.push(optionsData);
  }
  htmlHelpers.createOptions(studySelect, options);
}


// stageElement is some ancestor of the affected elements in the stage.
function chooseStageStudy(stageElement, techName, techUnit, speed, extraInputNames, conversions) {
  //console.log("chooseStageStudy for " + techName + ", " + techUnit + ", " + speed + ", " + formula + ".");

  clearStage(stageElement, stageElement.querySelector(".study-select"));
  
  if (speed == -1) { // unsetting the study
    setStageMh(stageElement, 0);
    return; 
  }

  let [materialCategory, material, jobUnit, jobAmount] = getJobProperties(stageElement);
  
  const studySpeedP = stageElement.querySelector(".study-speed");
  
  studySpeedP.innerHTML = helpers.formatNumber(speed) + " h/" + helpers.formatUnit(techUnit); // TODO update unit by stage (extra input)
  
  // special formulas. They are hardcoded here.
  for(const extraInputName of extraInputNames)
    createExtraParameterInput(stageElement, extraInputName);
  
  //console.log("Setting stage unit. material: " + material + ", jobUnit: " + jobUnit + ", jobAmount: " + jobAmount + ", techUnit: " + techUnit + ", speed: " + speed + ", conversion: ");
  //console.log(conversions);
  setStageUnit(stageElement, materialCategory, material, jobUnit, jobAmount, techUnit, conversions, speed);
}

function removeStage(stageElement) {
  const parentElement = stageElement.parentElement.parentElement.parentElement;
  // the page offers Undo (main.js)
  stageElement.parentElement.parentElement.dispatchEvent(new CustomEvent("panel-remove", { bubbles: true, detail: { label: "the stage " + getStageName(stageElement) } }));
  stageElement.parentElement.parentElement.remove();
  onEnergyChange(parentElement);
}

// --------------------------------------
// ------------------------------ OUTPUTS

function extractConversions(selectElement) {
  const allUnits = materialsHelpers.getSupportedUnits();
  let conversions = {};
  for (const unit of allUnits) {
    const conversionFactor = htmlHelpers.getSelectData(selectElement, "conversion-" + unit);
    if (conversionFactor)
      conversions[unit] = Number(conversionFactor);
  }
  return conversions;
}

// stageElement is a parent
// This may be called from the chooseStageStudy event, or from the outside when job unit changes.
// The first case already has all the params. In the other the local values need to be fetched.
function setStageUnit(stageElement, materialCategory, material, jobUnit, jobAmount, techUnit = '', techConversions = null, speed = -1) {
  const unitConversionInput = stageElement.querySelector(".unit-conversion");
  const conversionUnitLabel = stageElement.querySelector(".conversion-unit-label");
  let studySelect;
  if (!techUnit || !techConversions)
    studySelect = stageElement.querySelector(".study-select");
  if (!techUnit)
    techUnit = htmlHelpers.getSelectData(studySelect, "unit");
  if (!techUnit) // no tech selected, so nothing else to do
    return;
  techUnit = techUnit.split("*")[0]; // in case of units such as t*m - we only care about the first.
  if (!techConversions)
    techConversions = extractConversions(studySelect);
  
  let conversionFactor = materialsHelpers.getConversionFactor(materialCategory, material, techUnit, jobUnit, techUnit, techConversions);
  if (conversionFactor == -1) {
    conversionFactor = 0;
    unitConversionInput.value = '';
    delete unitConversionInput.dataset.exact;
  }
  else {
    unitConversionInput.value = Number(conversionFactor.toFixed(4)); // 4 decimals to read
    unitConversionInput.dataset.exact = String(conversionFactor); // what the calculation uses, saved with the project
  }
  
  conversionUnitLabel.innerHTML = helpers.formatUnit(techUnit) + "/" + helpers.formatUnit(jobUnit);
  
  updateMh(stageElement, conversionFactor, jobUnit, jobAmount);
}

// only used externally by job. No need to recalculate conversion.
function setStageAmount(stageElement, materialCategory, material, jobUnit, jobAmount) {
  const conversionFactor = getConversionFactorText(stageElement);
  if (conversionFactor)
    updateMh(stageElement, conversionFactor, jobUnit, jobAmount);
}

// Does the MH calculation and prints it.
// Expects that conversion factor is already correct. Receives or fetches job params, reads any extra stage params.
// stageElement is a parent
function updateMh(stageElement, conversionFactor = -1, jobUnit = '', jobAmount = -1, speed = -1) {
  const studySelect = stageElement.querySelector(".study-select");
  
  const convertedSpeedP = stageElement.querySelector(".total-speed");
  if (conversionFactor == -1)
    conversionFactor = getConversionFactorText(stageElement);
  if (!jobUnit)
    jobUnit = getJobUnit(stageElement);
  if (jobAmount == -1)
    jobAmount = getJobAmount(stageElement);
  if (speed == -1)
    speed = htmlHelpers.getSelectValue(studySelect);
  if (speed == -1 || speed === "") { // no study selected (e.g. a saved study no longer exists) - nothing to count
    convertedSpeedP.innerHTML = htmlHelpers.emptySelectText;
    writeCalculation(stageElement, studySelect, jobAmount, jobUnit, -1, conversionFactor, "", 0);
    setStageMh(stageElement, 0);
    return;
  }

  const convertedSpeed = speed * conversionFactor;
  convertedSpeedP.innerHTML = helpers.formatNumber(convertedSpeed, false) + " h/" + helpers.formatUnit(jobUnit);
  
  let extraModifier = 1; // modifier of the base value, such as distance
  let extraValue = 0; // additional value independent of the base
  let formulaText = ""; // the formula part of the written-out calculation
  
  // Special formulas, i.e. for speed in some studies
  let formula = htmlHelpers.getSelectData(studySelect, "formula");
  if (formula) {
    const params = getExtraParameters(stageElement);
    if (formula == "Multiply") {
      //console.log("Evaluating Multiply");
      if (params.length != 1) throw new Error("Wrong number of parameters for Multiply. Expected 1, got " + params.length);
      //console.log("Modifier params");
      //console.log("params[name]: " + params[0].name + ", params[value]: " + params[0].value );
      extraModifier = params[0].value;
      formulaText = " × " + helpers.formatPrecise(extraModifier) + " (" + params[0].name + ")";
    }
    else if (formula == "H-1") {
      console.log("Evaluating H-1");
      if (params.length != 1) throw new Error("Wrong number of parameters for H-1");
      if (params[0].name != "Height") throw new Error("Wrong parameter for H-1");
      
      extraModifier = params[0].value > 1 ? params[0].value - 1 : 0; // the formula uses height-1
      formulaText = " × (" + helpers.formatPrecise(params[0].value) + " − 1) (" + params[0].name + " − 1)";
    }
    else if (formula == "Trips and weight") {
      console.log("Evaluating Trips and weight");
	  //console.log(params);
      if (params.length != 1) throw new Error("Wrong number of parameters for Trips and weight");
      if (params[0].name != "# of trips") throw new Error("Wrong parameter for Trips and weight");
	  const extraParams = getAdditionalFormulaParameters(studySelect);
      console.log("extraParam: "+ extraParams[0]);
      extraValue = params[0].value * extraParams[0];
      formulaText = " + " + helpers.formatPrecise(params[0].value) + " (" + params[0].name + ") × " + helpers.formatPrecise(extraParams[0]) + " h";
    }
    else
      throw new Error("Unknown formula: " + formula);
    // for (const extraParam of getExtraParameters(stageElement)) {
      // if (!extraParam) {
        // //console.log("updateMh: empty extra param");
        // continue;
      // }
    // }
  }
  
  const totalMh = jobAmount * convertedSpeed * extraModifier + extraValue;
  console.log("Amount: "+ jobAmount + ", convertedSpeed: " + convertedSpeed + ", extraModifier: " + extraModifier + ", extraValue: " + extraValue + ", Mh: " + totalMh);
  writeCalculation(stageElement, studySelect, jobAmount, jobUnit, speed, conversionFactor, formulaText, totalMh);
  setStageMh(stageElement, totalMh);
}

// e.g. "120 m³ × 2.5 h/m³ × 1 m³/m³ × 300 (Distance) = 750 MH"
function writeCalculation(stageElement, studySelect, jobAmount, jobUnit, speed, conversionFactor, formulaText, totalMh) {
  const explanationP = stageElement.querySelector(".calc-explanation");
  if (!explanationP)
    return;
  const techUnit = htmlHelpers.getSelectData(studySelect, "unit");
  if (!techUnit || speed == -1 || speed === "") {
    explanationP.innerHTML = htmlHelpers.emptySelectText;
    return;
  }
  const n = (value) => helpers.formatPrecise(value === "" ? 0 : value);
  let text = n(jobAmount) + " " + helpers.formatUnit(jobUnit) +
    " × " + n(speed) + " h/" + helpers.formatUnit(techUnit) +
    " × " + n(conversionFactor) + " " + helpers.formatUnit(techUnit.split("*")[0]) + "/" + helpers.formatUnit(jobUnit) +
    formulaText + " = <b>" + helpers.formatEnergy(totalMh) + "</b>";
  if (conversionFactor === "" || conversionFactor === null)
    text += "<br /><i>The unit conversion factor is missing. Fill it in above.</i>";
  else if (!jobAmount || jobAmount == 0)
    text += "<br /><i>Enter the target number of units for the task.</i>";
  explanationP.innerHTML = text;
}

// All values of one stage, for the table export.
function describeStage(stageElement) {
  const studySelect = stageElement.querySelector(".study-select");
  const author = htmlHelpers.getSelectData(studySelect, "author") || "";
  const year = htmlHelpers.getSelectData(studySelect, "year") || "";
  const citationHtml = author ? studiesHelpers.getStudyCitation(author, year) : "";
  const citationElement = document.createElement("span");
  citationElement.innerHTML = citationHtml;
  const extraInputs = getExtraParameters(stageElement).map((p) => p.name + " = " + p.value).join("; ");
  return {
    "stage": getStageName(getStageElement(stageElement)),
    "approach": htmlHelpers.getSelectText(stageElement.querySelector(".approach-select")),
    "tool": htmlHelpers.getSelectText(stageElement.querySelector(".tool-select")),
    "studyId": htmlHelpers.getSelectData(studySelect, "id") || "",
    "study": htmlHelpers.getSelectData(studySelect, "id") ? htmlHelpers.getSelectText(studySelect) : "",
    "author": author,
    "year": year,
    "pages": htmlHelpers.getSelectData(studySelect, "pages") || "",
    "dayHours": htmlHelpers.getSelectData(studySelect, "id") ? htmlHelpers.getSelectData(studySelect, "day") || "" : "",
    "citation": citationElement.textContent,
    "rate": htmlHelpers.getSelectData(studySelect, "id") ? htmlHelpers.getSelectValue(studySelect) : "",
    "rateUnit": htmlHelpers.getSelectData(studySelect, "unit") || "",
    "conversionFactor": getConversionFactorText(stageElement),
    "formula": htmlHelpers.getSelectData(studySelect, "formula") || "",
    "extraInputs": extraInputs,
    "extraInputList": getExtraParameters(stageElement),
    "mh": Number(getStageElement(stageElement).getAttribute("data-mh") || 0),
    // spread of the study's rate (uncertainty.js): sigma of its logarithm, and where it comes from
    "sigma": htmlHelpers.getSelectData(studySelect, "id") ? Number(htmlHelpers.getSelectData(studySelect, "sigma")) || 0 : 0,
    // median of the study's rate / the stated rate (a study may state the fastest of its sources)
    "spreadFactor": htmlHelpers.getSelectData(studySelect, "id") ? Number(htmlHelpers.getSelectData(studySelect, "factor")) || 1 : 1,
    "spreadSource": htmlHelpers.getSelectData(studySelect, "id") ? htmlHelpers.getSelectData(studySelect, "spread") || "" : ""
  };
}

// Shows the spread of the chosen study's rate, and the stage's interval when the project shows one.
// k: how many sigma the project shows (0 = the single value); range: from projectIntervals, null = no study.
function showStageInterval(stageElement, k, range) {
  const element = getStageElement(stageElement);
  const holder = element.querySelector(".stage-spread");
  const headerLabel = element.querySelector(".mh-interval");
  if (!holder)
    return;
  const f = helpers.formatEnergy;
  if (headerLabel)
    headerLabel.textContent = !k ? "" : range && range.sigma ? f(range.low) + " – " + f(range.high) : "no spread";
  if (!range) {
    holder.textContent = htmlHelpers.emptySelectText;
    return;
  }
  const studySelect = element.querySelector(".study-select");
  const source = htmlHelpers.getSelectData(studySelect, "spread") || "";
  if (!range.sigma) {
    holder.textContent = source || "no spread";
    return;
  }
  const one = interval(1, range.sigma, 1);
  const percent = (x) => Math.round(Math.abs(x - 1) * 100) + " %";
  let html = "1σ: −" + percent(one.low) + " / +" + percent(one.high) + " (rate ÷ or × " + helpers.formatPrecise(one.high) + "); " + source + ".";
  if (k)
    html += "<br /><b>±" + k + "σ (" + formatCoverage(k) + "): " + f(range.low) + " – " + f(range.high) + "</b>";
  holder.innerHTML = html;
}

// e.g. 2 -> "95 %"
function formatCoverage(k) {
  const p = coverage(k) * 100;
  return (p > 99 ? p.toFixed(1) : Math.round(p)) + " %";
}

// --------------------------------------
// -------------------------- CLEAR STATE

// after - only clear inputs after that one
function clearStage(stageElement, after = null) {
  //console.log("clearing stage, in " + stageElement.classList[0] + " after " + (after ? after.classList[0] : "start"));
  //remove custom elements from formulas
  // copy, the live collection would skip rows while removing
  const rows = Array.from(stageElement.getElementsByClassName("custom-input-row"));
  for (const row of rows)
    row.remove();
  
  // reset inputs to default state
  const inputs = stageElement.querySelectorAll("input, select");
  for (const input of inputs) {
    if (after != null) {
      if (input == after)
        after = null;
      continue;
    }
    htmlHelpers.emptyInput(input);
    //console.log("Clearing, skipping " + input.classList[0]);
  }
  
  const outputs = stageElement.querySelectorAll("p");
  for (const output of outputs)
    htmlHelpers.resetLabel(output);
}

// --------------------------------------
// ---------------------------- SAVE/LOAD

// The conversion factor as the calculation uses it: the exact value when it was worked out
// (the field shows it rounded), otherwise what is in the field.
function getConversionFactorText(stageElement) {
  const input = stageElement.querySelector(".unit-conversion");
  return input.dataset.exact !== undefined ? input.dataset.exact : input.value;
}

// TODO save by value, not text
function saveStage(stageElement) {
  const extra = getExtraParameters(stageElement, true);
  let saveData = {
    "stage": htmlHelpers.getAncestorElement(stageElement, "stage").getAttribute("data-stage"), // ancestor should not be needed, but it will work if code changes.
    "custom-inputs": getExtraParameters(stageElement, true),
    "approach": htmlHelpers.getSelectText(stageElement.querySelector(".approach-select")),
    "tool": htmlHelpers.getSelectText(stageElement.querySelector(".tool-select")),
    "study": htmlHelpers.getSelectData(stageElement.querySelector(".study-select"), "id"),
    // the rate used when saved, so a later correction of the data can be pointed out when the project is opened
    "rate": htmlHelpers.getSelectData(stageElement.querySelector(".study-select"), "id") ? htmlHelpers.getSelectValue(stageElement.querySelector(".study-select")) : "",
    "conversion factor": getConversionFactorText(stageElement),
    "collapsed": stageElement.querySelector(".collapsible-content").classList.contains('open') ? 0 : 1
  };
  //console.log(saveData);
  return saveData;
}


function loadStage(stageElement, saveData/*, stageData*/) {
  //console.log("Fetching stage " + ".stage-" + saveData["stage"]);
  //console.log(saveData);
  // stageElement is the stage table
  //const stageElement = ancestorElement.querySelector(".stage-" + saveData["stage"]);
  //clearStage(stageElement);
  
  // Only do the next if the previous is not empty
  const resolved = resolveSavedStudy(saveData);
  if (!htmlHelpers.isEmptyOption(resolved["approach"])) {
    let select = stageElement.querySelector(".approach-select");
    htmlHelpers.setSelectedByText(select, resolved["approach"]);
    select.dispatchEvent(new Event('change'));
    
    if (!htmlHelpers.isEmptyOption(resolved["tool"])) {
      select = stageElement.querySelector(".tool-select");
      htmlHelpers.setSelectedByText(select, resolved["tool"]);
      select.dispatchEvent(new Event('change'));
      
      if (!htmlHelpers.isEmptyOption(resolved["study"])) {
        select = stageElement.querySelector(".study-select");
        htmlHelpers.setSelectedByData(select, "id", resolved["study"]);
        select.dispatchEvent(new Event('change'));
        
        setExtraParameters(stageElement, saveData["custom-inputs"]);
        // recalculate with them, as typing them in does (otherwise they only count once the factor below is set)
        for (const input of stageElement.getElementsByClassName("custom-input"))
          input.dispatchEvent(new Event('change'));
        
        if (!htmlHelpers.isEmptyOption(saveData["conversion factor"])) {
          let input = stageElement.querySelector(".unit-conversion");
          input.value = saveData["conversion factor"];
          input.dispatchEvent(new Event('change'));
        }
      }
    }
  }
  
  const content = stageElement.querySelector(".collapsible-content");
  if (saveData["collapsed"])
    content.classList.remove("open");
  else
    content.classList.add("open");
}

// --------------------------------------
// ---------------------------------- JOB

function getJobProperties(element) {
  //console.log(element);
  element = getJobElement(element);
  const materialCategorySelect = element.querySelector(".material-category-select");
  if (!materialCategorySelect)
      throw("stage-generator::getJobProperties: Material category select not found.");
  const materialSelect = element.querySelector(".material-select");
  if (!materialSelect)
      throw("stage-generator::getJobProperties: Material select not found.");
  const unitSelect = element.querySelector(".unit-select");
    if (!unitSelect)
        throw("stage-generator::getJobProperties: Unit select not found.");
  const amountInput = element.querySelector(".amount-input");
    if (!amountInput)
        throw("stage-generator::getJobProperties: Amount input not found.");
  return [htmlHelpers.getSelectText(materialCategorySelect), htmlHelpers.getSelectText(materialSelect), htmlHelpers.getSelectText(unitSelect), amountInput.value];
}

// element param is from stage
function getJobUnit(element) {
  //console.log(element);
  element = getJobElement(element);
  const unitSelect = element.querySelector(".unit-select");
    if (!unitSelect)
        throw("stage-generator::getJobProperties: Unit select not found.");
  return htmlHelpers.getSelectText(unitSelect);
}

// element param is from stage
function getJobAmount(element) {
  //console.log(element);
  element = getJobElement(element);
  const amountInput = element.querySelector(".amount-input");
  if (!amountInput)
      throw("stage-generator::getJobAmount: Amount input not found.");
  return amountInput.value;
}

export {
  resolveSavedStudy,
  showStageInterval,
  formatCoverage,
  getApplicableTechnologies,
  sameStageKind,
  updateStageArrows,
  setEnergyChangeFunction,
  findTechnologyById,
  describeStage,
  createStage,
  setStageMaterial,
  setStageUnit,
  setStageAmount,
  saveStage,
  loadStage
};