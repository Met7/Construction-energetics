// Versions of saved projects.
// A project records the format of its file and the version of the data it was saved with:
//   project.data.format       how the file is laid out (projectFormat)
//   project.data.dataVersion  the last version in data/migrations.json when it was saved
// A project from before versions existed counts as format 1, data version 0.
// Opening, importing or restoring a project brings it to the current version: studies that were renumbered get
// their new id, and approach and tool take the labels the study has now. Nothing else changes; corrected rates
// are reported by the page (the project keeps the rate it was saved with).
import { resolveSavedStudy } from "./stage-generator.js";

const projectFormat = 1;

const migrations = await fetch(new URL("data/migrations.json", import.meta.url))
  .then((response) => response.ok ? response.json() : { versions: [] })
  .catch(() => ({ versions: [] }));
const versions = [...(migrations.versions || [])].sort((a, b) => a.version - b.version);
const dataVersion = versions.length ? versions[versions.length - 1].version : 0;

function savedDataVersion(projectData) {
  const v = Number(projectData && projectData.dataVersion);
  return Number.isFinite(v) && v >= 0 ? v : 0;
}

// The project data brought to the current version, as a copy. changed: whether anything in it differs.
function migrateProjectData(projectData) {
  if (!projectData || !Array.isArray(projectData.jobs))
    return { data: projectData, changed: false, newer: false };
  const from = savedDataVersion(projectData);
  const data = JSON.parse(JSON.stringify(projectData));
  const stages = data.jobs.flatMap((job) => (job && Array.isArray(job.stages)) ? job.stages : []);
  for (const version of versions) {
    if (version.version <= from)
      continue;
    for (const change of version.studies || [])
      for (const stage of stages)
        if (stage && stage.stage == change.stage && stage.study == change.id && change.to)
          stage.study = change.to;
  }
  // the labels the studies have now (a corrected approach or tool must not leave the stage empty)
  for (const stage of stages) {
    if (!stage || !stage.study || stage.study == -1)
      continue;
    const now = resolveSavedStudy(stage);
    stage.approach = now.approach;
    stage.tool = now.tool;
  }
  const newer = from > dataVersion;
  if (!newer) {
    data.format = projectFormat;
    data.dataVersion = dataVersion;
  }
  return { data, changed: JSON.stringify(data) !== JSON.stringify(projectData), newer };
}

// A project object ({ name, data }) brought to the current version in place. Returns whether it changed.
function migrateProject(project) {
  if (!project || !project.data)
    return false;
  const { data, changed } = migrateProjectData(project.data);
  project.data = data;
  return changed;
}

// Why a study a saved stage names may no longer apply (the latest note in data/migrations.json), or "".
function studyChangeNote(stage, id) {
  let note = "";
  for (const version of versions)
    for (const change of version.studies || [])
      if (change.stage == stage && (change.id == id || change.to == id) && change.note)
        note = change.note;
  return note;
}

export { projectFormat, dataVersion, versions as dataVersions, savedDataVersion, migrateProjectData, migrateProject, studyChangeNote };
