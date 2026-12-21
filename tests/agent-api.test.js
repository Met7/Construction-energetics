// window.calculator (agent-api.js, documented in llms.txt), used in the real calculator in a hidden frame.
import { group, test, assert } from "./framework.js";

const samples = (await (await fetch("Sample projects/samples.json")).json()).samples;
const storedTotals = await (await fetch("tests/sample-totals.json")).json().catch(() => ({}));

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

group("window.calculator (for scripts and AI agents)", () => {
  let frame, calc, savedStorage;

  test("the calculator opens and offers window.calculator", async () => {
    savedStorage = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
    frame = document.createElement("iframe");
    frame.src = "index.html";
    frame.style.cssText = "width: 1200px; height: 800px; position: absolute; left: -10000px;";
    document.body.appendChild(frame);
    calc = await waitFor(() => frame.contentWindow && frame.contentWindow.calculator, "window.calculator");
    assert.deepEqual(calc.stages(), ["Extraction", "Processing", "Transportation", "Refinement", "Placement"]);
    assert.ok(calc.materials().Stone.includes("Limestone"), "Limestone among the stone materials");
    assert.ok(calc.studies("Extraction", "Stone", "Limestone").some((s) => s.id === "Brysbaert 2015 100"), "a known study is offered");
  });

  test("the example in llms.txt", async () => {
    const result = await calc.calculate({
      name: "Limestone wall",
      jobs: [{
        name: "Wall", materialCategory: "Stone", material: "Limestone", unit: "m3", amount: 10,
        stages: [
          { stage: "Extraction", study: "Brysbaert 2015 100" },
          { stage: "Transportation", study: "Brysbaert 2015 200", extraInputs: [500] }
        ]
      }]
    });
    assert.deepEqual(result.problems, []);
    assert.close(result.tasks[0].stages[0].mh, 100, "10 m3 × 10 h/m3");
    assert.close(result.tasks[0].stages[1].mh, 94.5, "10 m3 × 2.7 t/m3 × 500 m × 0.007 h/(t·m)");
    assert.close(result.total, 194.5);
  });

  test("intervals: only the chosen study's spread, saved with the project", async () => {
    const tasks = [{ materialCategory: "Stone", material: "Limestone", unit: "m3", amount: 10,
      stages: [{ stage: "Extraction", study: "Brysbaert 2015 100" }] }];
    const plain = await calc.calculate(tasks);
    assert.equal(plain.interval.k, 0, "the single value by default");
    assert.equal(plain.interval.low, undefined);
    const sigma = plain.tasks[0].stages[0].sigma;
    assert.ok(sigma > 0, "the study has a spread");
    const median = 100 * plain.tasks[0].stages[0].spreadFactor; // the study states its fastest source: median above 100
    assert.ok(median > 100, "median " + median);
    assert.close(plain.tasks[0].stages[0].interval.median, median);
    const result = await calc.calculate({ data: { interval: 2, jobs: tasks } });
    const stage = result.tasks[0].stages[0];
    assert.close(stage.interval.low, median / Math.exp(2 * sigma), "±2σ around the median");
    assert.close(stage.interval.high, median * Math.exp(2 * sigma));
    assert.close(result.interval.high, stage.interval.high, "one stage: the total's interval is the stage's");
    assert.equal(frame.contentDocument.getElementById("interval-select").value, "2", "the project's setting is shown");
    await sleep(250); // the page redraws the ranges once changes stop
    assert.ok(frame.contentDocument.getElementById("total-interval-label").textContent.includes("95"), "and the total's range");
    const one = await calc.calculate(tasks, { interval: 1 });
    assert.close(one.interval.high, median * Math.exp(sigma), "the option overrides the project");
  });

  test("an extra input counts without a conversion factor", async () => {
    const result = await calc.calculate([{ materialCategory: "Stone", material: "Limestone", unit: "t", amount: 10,
      stages: [{ stage: "Transportation", study: "Brysbaert 2015 200", extraInputs: [100] }] }]);
    assert.close(result.total, 7, "10 t × 100 m × 0.007");
  });

  test("a reopened project gives exactly the same total (conversion factor not rounded when saved)", async () => {
    // tonnes of limestone with a study in m3 and no conversion of its own: the factor 1/2.3 (density) has endless decimals
    const first = await calc.calculate([{ name: "T", materialCategory: "Stone", material: "Limestone", unit: "t", amount: 1234.5,
      stages: [{ stage: "Extraction", study: "DeLaine 1997 1200" }] }]);
    assert.deepEqual(first.problems, []);
    assert.close(first.total, 1234.5 / 2.3 * 20, "1234.5 t / 2.3 t/m3 × 20 h/m3", 1e-12);
    const saved = JSON.parse(frame.contentWindow.localStorage.getItem("draft")); // what the page saved
    const again = await calc.calculate(saved.data ? saved : { jobs: saved.jobs });
    assert.equal(again.total, first.total, "total after reopening");
  });

  test("wrong input is reported in problems", async () => {
    const result = await calc.calculate([
      { name: "X", materialCategory: "Stone", material: "Limestone", unit: "m3", amount: 1,
        stages: [{ stage: "Extraction", study: "Nope 1" }, { stage: "Quarry", study: "" }, { stage: "Placement", study: "Lancaster 2017 100" }] },
      { materialCategory: "Rock", material: "?", unit: "kg", amount: 1 }
    ]);
    const text = result.problems.join("\n");
    for (const expected of ["unknown stage \"Quarry\"", "no study with id \"Nope 1\"", "unknown material category \"Rock\"", "unknown unit \"kg\"", "\"Lancaster 2017 100\" is not offered"])
      assert.ok(text.includes(expected), "problems mention " + expected + "; got:\n" + text);
  });

  test("projects saved before a study was renumbered or relabelled still find it", async () => {
    const result = await calc.calculate({ name: "Old save", data: { dataVersion: 0, jobs: [
      { "name": "Dirt", "material-category": "Earth", "material": "Dirt", "unit": "m3", "amount": "10", "sortIndex": 0,
        "stages": [{ "stage": "Transportation", "approach": "Carrying", "tool": "Basket", "study": "Lancaster 2017 1700", "custom-inputs": [], "conversion factor": "1" }] },
      { "name": "Rocks", "material-category": "Stone", "material": "Limestone", "unit": "t", "amount": "10", "sortIndex": 1,
        "stages": [{ "stage": "Transportation", "approach": "Carrying", "tool": "Tumpline", "study": "Erasmus 1965 1400", "custom-inputs": ["100"], "conversion factor": "1" }] }
    ] } });
    assert.deepEqual(result.problems, []);
    assert.equal(result.tasks[0].stages[0].studyId, "Lancaster 2017 2400", "the old carrying id 1700 is now 2400");
    assert.close(result.tasks[0].stages[0].mh, 16.3, "10 m3 × 1.63 h/m3");
    assert.equal(result.tasks[1].stages[0].studyId, "Erasmus 1965 1400", "found although its tool label changed");
    assert.ok(result.tasks[1].stages[0].mh > 0);
  });

  for (const sample of samples)
    test("sample via calculate(): " + sample.file, async () => {
      const project = await (await fetch("Sample projects/" + encodeURIComponent(sample.file))).json();
      const result = await calc.calculate(project);
      assert.ok(sample.file in storedTotals, "no stored total");
      assert.close(result.total, storedTotals[sample.file], "same total as when opened in the page", 1e-9);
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
