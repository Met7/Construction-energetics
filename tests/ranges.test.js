// ranges.js: how the result would change with the other studies.
import { group, test, assert } from "./framework.js";
import { stageMhWith } from "../ranges.js";

const samples = (await (await fetch("Sample projects/samples.json")).json()).samples;

group("Ranges: one study, calculated for a stage", () => {
  const job = { materialCategory: "Stone", material: "Limestone", unit: "m3", amount: 10 };
  test("plain rate in the task's unit", () => {
    assert.close(stageMhWith({ id: "x", unit: "m3", rate: "2.5" }, job, []), 25);
  });
  test("study's own conversion", () => {
    // 0.5 t/m3 means: when the task is in t, multiply the rate (per m3) by 0.5
    assert.close(stageMhWith({ id: "x", unit: "m3", rate: "2", conversions: { t: 0.5 } }, { ...job, unit: "t" }, []), 10);
  });
  test("Multiply needs the stage's input of the same name", () => {
    const tech = { id: "x", unit: "m3", rate: "1", formula: "Multiply", input1_name: "distance" };
    assert.close(stageMhWith(tech, job, [{ name: "distance", value: "30" }]), 300);
    assert.equal(stageMhWith(tech, job, []), null, "no input: cannot be compared");
    assert.equal(stageMhWith(tech, job, [{ name: "Height", value: "3" }]), null, "another input");
  });
  test("H-1 and Trips and weight", () => {
    assert.close(stageMhWith({ id: "x", unit: "m3", rate: "1", formula: "H-1", input1_name: "Height" }, job, [{ name: "Height", value: "3" }]), 20);
    assert.close(stageMhWith({ id: "x", unit: "m3", rate: "1", formula: "Trips and weight", input1_name: "# of trips", param1: "0.5" }, job, [{ name: "# of trips", value: "4" }]), 12);
  });
  test("\"Set manually\" is not a study", () => {
    assert.equal(stageMhWith({ id: "manual", unit: "m3", rate: "1", _line: "built-in" }, job, []), null);
  });
});

group("Ranges: sample projects", () => {
  let frame, calc, savedStorage;
  test("the calculator opens", async () => {
    savedStorage = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
    frame = document.createElement("iframe");
    frame.src = "index.html";
    frame.style.cssText = "width: 1200px; height: 800px; position: absolute; left: -10000px;";
    document.body.appendChild(frame);
    const start = Date.now();
    while (!(frame.contentWindow && frame.contentWindow.calculator) && Date.now() - start < 30000)
      await new Promise((r) => setTimeout(r, 50));
    calc = frame.contentWindow.calculator;
    assert.ok(calc, "window.calculator");
  });

  for (const sample of samples)
    test("lowest ≤ chosen ≤ highest, and the parts add up: " + sample.file, async () => {
      const project = await (await fetch("Sample projects/" + encodeURIComponent(sample.file))).json();
      const problems = [];
      for (const basis of ["tool", "approach", "all"]) {
        const result = await calc.calculate(project, { basis });
        const eps = (x) => 1e-9 * Math.max(1, Math.abs(x));
        const inside = (r, value, where) => {
          if (!(r.min <= value + eps(value) && value <= r.max + eps(value) && r.min <= r.median + eps(r.median) && r.median <= r.max + eps(r.max)))
            problems.push(`${basis} / ${where}: ${r.min} ≤ ${r.median} ≤ ${r.max}, chosen ${value}`);
        };
        inside(result.range, result.total, "total");
        let sumMin = 0, sumMax = 0;
        result.tasks.forEach((task) => {
          inside(task.range, task.mh, task.name);
          sumMin += task.range.min;
          sumMax += task.range.max;
          task.stages.forEach((stage) => {
            if (stage.range) {
              inside(stage.range, stage.mh, task.name + " / " + stage.stage);
              if (stage.range.alternatives.filter((a) => a.chosen).length !== 1)
                problems.push(`${basis} / ${task.name} / ${stage.stage}: the chosen study is not listed once`);
            }
          });
        });
        if (Math.abs(sumMin - result.range.min) > eps(sumMin) || Math.abs(sumMax - result.range.max) > eps(sumMax))
          problems.push(`${basis}: tasks add up to ${sumMin}–${sumMax}, total range ${result.range.min}–${result.range.max}`);
      }
      assert.deepEqual(problems, []);
    });

  test("wider comparison never gives a narrower range (example task)", async () => {
    const project = { jobs: [{ name: "Wall", materialCategory: "Stone", material: "Limestone", unit: "m3", amount: 10,
      stages: [{ stage: "Extraction", study: "DeLaine 1997 1200" }] }] };
    const tool = (await calc.calculate(project, { basis: "tool" })).range;
    const approach = (await calc.calculate(project, { basis: "approach" })).range;
    const all = (await calc.calculate(project, { basis: "all" })).range;
    assert.ok(all.min <= approach.min && approach.min <= tool.min && tool.max <= approach.max && approach.max <= all.max,
      JSON.stringify({ tool, approach, all }));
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
