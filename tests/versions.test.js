// Versions of saved projects (project-versions.js, data/migrations.json).
// tests/published-studies.json lists every study id with its stage, material category and material as they were
// published. A study that is renumbered, moved or removed breaks the projects that use it, so it needs an entry in
// data/migrations.json; this test finds the ones that have none.
import { group, test, assert } from "./framework.js";
import { getData } from "../helpers/data-loader.js";
import { projectFormat, dataVersion, dataVersions, migrateProjectData, studyChangeNote } from "../project-versions.js";

const data = await getData();
const published = await (await fetch("tests/published-studies.json")).json().catch(() => ({}));

const signature = (tech) => tech._stage + "|" + tech.material_category + "|" + tech.material;
const current = {};
for (const tech of data.technologyList)
  if (tech.id !== "manual")
    current[tech.id] = signature(tech);
const covered = (stage, id) => dataVersions.some((v) => (v.studies || []).some((c) => c.stage == stage && c.id == id));

// the list as tests/run.py --update-studies stores it: new studies added, changes with a migration taken over,
// changes without one left as they were (so the test keeps failing until the migration is written)
const updated = { ...published };
window.publishedStudies = updated;

group("Project versions", () => {
  test("data/migrations.json: versions in order, each with a date and its studies", () => {
    assert.ok(dataVersions.length > 0, "no versions");
    dataVersions.forEach((v, i) => {
      assert.equal(v.version, i + 1, "versions are numbered 1, 2, 3, ...");
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(v.date || ""), "version " + v.version + ": date YYYY-MM-DD");
      for (const c of v.studies || []) {
        assert.ok(c.stage && c.id, "version " + v.version + ": each study needs stage and id");
        if (c.to)
          assert.ok(c.to in current, "version " + v.version + ": " + c.id + " → " + c.to + ", which is not in the data");
      }
    });
    assert.equal(dataVersion, dataVersions.length);
  });

  test("every published study still exists as it was, or data/migrations.json says what became of it", () => {
    const problems = [];
    for (const [id, was] of Object.entries(published)) {
      const now = current[id];
      if (now === was)
        continue;
      if (covered(was.split("|")[0], id)) {
        if (now) updated[id] = now; else delete updated[id];
        continue;
      }
      problems.push(id + ": was " + was + ", now " + (now || "removed"));
    }
    assert.deepEqual(problems, [], "Saved projects name these studies by id and stage. Add a version to data/migrations.json "
      + "with where each went ('to': the new id, the same id if only the material changed, null if none), see CONTRIBUTING.md");
  });

  test("new studies are recorded in tests/published-studies.json", () => {
    const added = Object.keys(current).filter((id) => !(id in published));
    for (const id of added)
      updated[id] = current[id];
    assert.deepEqual(added, [], "run tests/run.py --update-studies to record them");
  });

  const oldSave = () => ({ interval: 0, jobs: [{ name: "Dirt", "material-category": "Earth", material: "Dirt", unit: "m3", amount: "10", sortIndex: 0,
    stages: [{ stage: "Transportation", approach: "Carrying", tool: "Basket", study: "Lancaster 2017 1700" },
             { stage: "Transportation", approach: "Carrying", tool: "Tumpline", study: "Erasmus 1965 1400" }] }] });

  test("a project without a version is brought to the current one", () => {
    const { data: migrated, changed, newer } = migrateProjectData(oldSave());
    assert.ok(changed && !newer);
    assert.equal(migrated.format, projectFormat);
    assert.equal(migrated.dataVersion, dataVersion);
    assert.equal(migrated.jobs[0].stages[0].study, "Lancaster 2017 2400", "renumbered study followed");
    assert.equal(migrated.jobs[0].stages[1].tool, "Head or tumpline", "the label the study has now");
    assert.equal(migrateProjectData(migrated).changed, false, "a second pass changes nothing");
  });

  test("a project of the current version keeps its ids", () => {
    const save = oldSave();
    save.dataVersion = dataVersion;
    const { data: migrated } = migrateProjectData(save);
    assert.equal(migrated.jobs[0].stages[0].study, "Lancaster 2017 1700", "today 1700 is the quarrying row, not renamed");
  });

  test("a project from a newer version is reported, not changed", () => {
    const save = oldSave();
    save.dataVersion = dataVersion + 1;
    const { data: migrated, newer } = migrateProjectData(save);
    assert.ok(newer);
    assert.equal(migrated.dataVersion, dataVersion + 1);
  });

  test("the reason a study changed is available for the warning", () => {
    assert.ok(studyChangeNote("Refinement", "Murakami 2015 600").includes("Cobble"));
    assert.equal(studyChangeNote("Refinement", "Xie 2015 100"), "");
  });
});
