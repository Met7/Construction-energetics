// The sample projects, opened in the real calculator (index.html in a hidden frame).
// Every stage's man-hours are recalculated here from the data and compared with what the calculator shows,
// and every project total is compared with the stored total in tests/sample-totals.json.
import { group, test, assert } from "./framework.js";
import { getData } from "../helpers/data-loader.js";
import { getConversionFactor } from "../helpers/materials-helpers.js";
import { strEq } from "../helpers/helpers.js";

const data = await getData();
const samples = (await (await fetch("Sample projects/samples.json")).json()).samples;
const storedTotals = await (await fetch("tests/sample-totals.json")).json().catch(() => ({}));

// totals measured in this run, so tests/run.py --update-totals can store them
const measuredTotals = {};
window.measuredSampleTotals = measuredTotals;

async function loadSample(file) {
  const response = await fetch("Sample projects/" + encodeURIComponent(file));
  if (!response.ok)
    throw new Error(file + ": HTTP " + response.status);
  return response.json();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(condition, what, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = condition();
    if (value)
      return value;
    await sleep(50);
  }
  throw new Error("timed out waiting for " + what);
}

const isAny = (value) => value === "Any";
const fits = (techValue, chosen) => strEq(techValue, chosen) || isAny(techValue) || isAny(chosen) || techValue === "Unspecified";

// the study the calculator offers for this stage of this task
function findStudy(job, stage) {
  return data.technologyList.find((t) => t.id === stage.study && (t._stage === stage.stage || t._stage === "Any")
    && (isAny(t.material_category) || strEq(t.material_category, job["material-category"]))
    && (isAny(t.material) || strEq(t.material, job.material)));
}

// Man-hours of one stage, worked out independently of the calculator's code.
function expectedStageMh(job, stage) {
  if (!stage.study)
    return 0;
  const tech = findStudy(job, stage);
  if (!tech)
    return NaN;
  const techUnit = tech.unit.split("*")[0];
  let factor;
  if (stage["conversion factor"] !== undefined && stage["conversion factor"] !== "")
    factor = Number(stage["conversion factor"]);
  else {
    factor = getConversionFactor(job["material-category"], job.material, techUnit, job.unit, techUnit, tech.conversions || {});
    if (factor === -1)
      factor = 0;
  }
  const base = Number(job.amount) * Number(tech.rate) * factor;
  const inputs = (stage["custom-inputs"] || []).filter((v) => v !== "" && v !== null && v !== undefined).map(Number);
  switch (tech.formula) {
    case undefined: return base;
    case "Multiply": return base * inputs[0];
    case "H-1": return base * (inputs[0] > 1 ? inputs[0] - 1 : 0);
    case "Trips and weight": return base + inputs[0] * Number(tech.param1);
    default: return NaN;
  }
}

// --------------------------------------
// Checks of the sample files themselves (no calculator needed)

group("Sample projects: files", () => {
  test("every sample in samples.json can be loaded", async () => {
    for (const sample of samples)
      await loadSample(sample.file);
  });

  test("every sample file in the folder is in samples.json", async () => {
    const response = await fetch("Sample projects/");
    const listing = response.ok ? await response.text() : "";
    if (!/<a href=/i.test(listing))
      return; // the server does not list folders (e.g. GitHub Pages): nothing to check
    const files = [...listing.matchAll(/<a href="([^"]+\.json)"/gi)].map((m) => decodeURIComponent(m[1]))
      .filter((f) => f !== "samples.json");
    const listed = samples.map((s) => s.file);
    assert.deepEqual(files.filter((f) => !listed.includes(f)), [], "files not offered in the calculator");
  });

  for (const sample of samples)
    test("studies used by " + sample.file + " exist and fit their tasks", async () => {
      const project = await loadSample(sample.file);
      const problems = [];
      for (const job of project.data.jobs)
        for (const stage of job.stages) {
          if (!stage.study)
            continue;
          const where = `"${job.name}" / ${stage.stage}: ${stage.study}`;
          const tech = findStudy(job, stage);
          if (!tech) {
            problems.push(where + " not found for " + job["material-category"] + " / " + job.material);
            continue;
          }
          if (!fits(tech.approach, stage.approach) || !fits(tech.tool, stage.tool))
            problems.push(where + ` is ${tech.approach} / ${tech.tool}, the task chose ${stage.approach} / ${stage.tool}`);
          if (tech.formula && !(stage["custom-inputs"] || []).some((v) => v !== ""))
            problems.push(where + ` needs a value for "${tech.input1_name}"`);
        }
      assert.deepEqual(problems, []);
    });
});

// --------------------------------------
// The calculator itself

group("Sample projects: calculated in the calculator", () => {
  let frame;
  let savedStorage;

  test("the calculator opens", async () => {
    // the calculator saves drafts in localStorage; keep the user's own and put them back at the end
    savedStorage = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
    frame = document.createElement("iframe");
    frame.src = "index.html";
    frame.style.cssText = "width: 1200px; height: 800px; position: absolute; left: -10000px;";
    document.body.appendChild(frame);
    await waitFor(() => frame.contentDocument && frame.contentDocument.querySelector("#sample-holder select"), "the sample list");
  });

  for (const sample of samples)
    test(sample.file, async () => {
      assert.ok(frame && frame.contentDocument, "the calculator did not open");
      const doc = frame.contentDocument;
      const project = await loadSample(sample.file);

      const notices = doc.getElementById("notice-area");
      notices.innerHTML = "";
      const select = doc.querySelector("#sample-holder select");
      select.value = sample.file;
      assert.equal(select.value, sample.file, "the sample is in the list");
      select.dispatchEvent(new Event("change"));
      await waitFor(() => /Opened the sample|could not be loaded/.test(notices.textContent), "the sample to open");
      assert.ok(!/could not be loaded/.test(notices.textContent), notices.textContent);

      const jobs = [...project.data.jobs].sort((a, b) => a.sortIndex - b.sortIndex);
      const jobElements = [...doc.querySelectorAll("#jobs-container .job")];
      assert.equal(jobElements.length, jobs.length, "number of tasks");

      const problems = [];
      let total = 0;
      jobs.forEach((job, j) => {
        const stageElements = [...jobElements[j].getElementsByClassName("stage")];
        if (stageElements.length !== job.stages.length) {
          problems.push(`"${job.name}": ${stageElements.length} stages shown, ${job.stages.length} saved`);
          return;
        }
        let jobTotal = 0;
        job.stages.forEach((stage, s) => {
          const expected = expectedStageMh(job, stage);
          const shown = Number(stageElements[s].getAttribute("data-mh") || 0);
          if (!(Math.abs(shown - expected) <= 1e-6 * Math.max(1, Math.abs(expected))))
            problems.push(`"${job.name}" / ${stage.stage} (${stage.study || "no study"}): calculator ${shown}, expected ${expected}`);
          jobTotal += shown;
        });
        const shownJob = Number(jobElements[j].getAttribute("data-mh"));
        if (Math.abs(shownJob - jobTotal) > 1e-6 * Math.max(1, jobTotal))
          problems.push(`"${job.name}": task total ${shownJob}, stages add up to ${jobTotal}`);
        total += shownJob;
      });
      assert.deepEqual(problems, []);

      measuredTotals[sample.file] = total;
      const label = doc.getElementById("total-mh-label").innerText;
      assert.equal(Number(label.replace(/[^0-9.]/g, "")), total > 1000 ? Math.round(total) : Number(total.toFixed(2)), "total shown on the page");

      assert.ok(sample.file in storedTotals, `no stored total; this run gives ${total} (run tests/run.py --update-totals)`);
      assert.close(total, storedTotals[sample.file],
        "project total changed from the stored one. If the change is intended (data was corrected), run tests/run.py --update-totals", 1e-9);
    });

  test("the calculator is closed and the drafts put back", () => {
    if (frame)
      frame.remove();
    if (savedStorage) {
      localStorage.clear();
      for (const [key, value] of Object.entries(savedStorage))
        localStorage.setItem(key, value);
    }
  });
});
