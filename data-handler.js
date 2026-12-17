import { decodeText } from "./helpers/csv.js";

let defaultFolder = "data/";
let root = "./";

// TODO add browser caching

// Loads a file from givern folder.
// filename - without .json.
// first key in the json file should be the filename. Can be overriden by key.
async function loadFile(filename, folder = defaultFolder, key = '') {
  const filePath = root + folder + filename + '.json';
  console.log("Loading JSON data from: " + filePath);

  try {
    //console.log(location.hostname);
    const response = await fetch(filePath);
    if (!response.ok)
      throw new Error('Error loading JSON: ' + response.status);

    const data = await response.json();

    if (!key)
      key = filename;
    // Process the data and store it in an array
    const dataArray = data[key];
    //console.log(data);
    return dataArray;

    // Continue working with the array as needed
  } catch (error) {
    console.error(error);
  }
}

// --------------------------------------
// ---------------------------- CSV DATA
// The editable data tables (technologies, studies, materials) are CSV files in data/.
// A user can test their own version of a file in their browser only: it is stored in localStorage
// as an "override" and used instead of the published file until removed (see data.html).

const overridePrefix = "data-override:";
const csvDataNames = ["technologies", "studies", "materials"];

function getDataOverride(name) {
  const stored = localStorage.getItem(overridePrefix + name);
  if (!stored)
    return null;
  try {
    return JSON.parse(stored);
  } catch (e) {
    console.error("Broken data override for " + name + ", ignoring it.");
    return null;
  }
}

function setDataOverride(name, fileName, text) {
  localStorage.setItem(overridePrefix + name, JSON.stringify({ fileName, text, date: new Date().toISOString() }));
}

function clearDataOverride(name) {
  localStorage.removeItem(overridePrefix + name);
}

// names of tables that are currently overridden
function getActiveOverrides() {
  return csvDataNames.filter((name) => getDataOverride(name));
}

function getCsvDataPath(name) {
  return root + defaultFolder + name + ".csv";
}

// Returns { text, source, isOverride }. Throws if the published file can't be loaded.
async function loadCsvText(name) {
  const override = getDataOverride(name);
  if (override)
    return { text: override.text, source: override.fileName + " (your test file)", isOverride: true };

  const filePath = getCsvDataPath(name);
  console.log("Loading CSV data from: " + filePath);
  const response = await fetch(filePath);
  if (!response.ok)
    throw new Error("Could not load " + filePath + " (HTTP " + response.status + ")");
  return { text: decodeText(await response.arrayBuffer()), source: filePath, isOverride: false };
}

export {
  loadFile,
  csvDataNames,
  getCsvDataPath,
  loadCsvText,
  getDataOverride,
  setDataOverride,
  clearDataOverride,
  getActiveOverrides
};
