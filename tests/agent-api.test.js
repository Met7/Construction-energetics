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
    assert.close(first.total, 1234.5 / 2.3 * 10, "1234.5 t / 2.3 t/m3 × 10 h/m3", 1e-12);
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
