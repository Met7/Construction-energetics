// uncertainty.js: the spread of each study's own rate and the intervals it gives.
import { group, test, assert } from "./framework.js";
import { d2, coverage, statedSpread, defaultSigma, interval, combine, projectIntervals } from "../uncertainty.js";
import { getData } from "../helpers/data-loader.js";

const data = await getData();

group("Spread of a study's rate", () => {
  test("d2: expected range of n normal values (quality-control tables)", () => {
    assert.close(d2(2), 1.128, "", 0.002);
    assert.close(d2(5), 2.326, "", 0.002);
    assert.close(d2(16), 3.532, "", 0.003);
  });

  test("coverage of ±1, 2, 3 sigma", () => {
    assert.close(coverage(1), 0.6827, "", 0.001);
    assert.close(coverage(2), 0.9545, "", 0.001);
    assert.close(coverage(3), 0.9973, "", 0.001);
  });

  test("a mean and SD: the lognormal with that mean and SD", () => {
    const s = statedSpread({ rate: 10, mean: 13, sd: 3.9 });
    assert.close(s.sigma, Math.sqrt(Math.log(1.09)), "CV 0.3");
    assert.close(s.factor, 13 / Math.sqrt(1.09) / 10, "median / rate");
    assert.equal(s.source, "mean-sd");
    // back: mean and SD of the lognormal are the given ones
    const median = 10 * s.factor;
    assert.close(median * Math.exp(s.sigma ** 2 / 2), 13);
    assert.close(median * Math.exp(s.sigma ** 2 / 2) * Math.sqrt(Math.exp(s.sigma ** 2) - 1), 3.9);
    assert.equal(statedSpread({ rate: 10, mean: 13, sd: 3.9, min: 1, max: 100 }).source, "mean-sd", "used before Min and Max");
  });

  test("a range of N measurements", () => {
    const s = statedSpread({ min: 0.18, max: 0.99, n: 16 });
    assert.close(s.sigma, Math.log(0.99 / 0.18) / d2(16));
    assert.equal(s.source, "measurements");
  });

  test("a low and a high estimate are taken as ±2 sigma", () => {
    const s = statedSpread({ min: 1, max: 4 });
    assert.close(s.sigma, Math.log(4) / 4);
    assert.equal(s.source, "estimates");
    assert.close(interval(2, s.sigma, 2).low, 1, "the 2-sigma interval is the range again");
    assert.close(interval(2, s.sigma, 2).high, 4);
  });

  test("nothing usable gives no spread", () => {
    assert.equal(statedSpread({}), null);
    assert.equal(statedSpread({ min: 2, max: 2 }), null);
    assert.equal(statedSpread({ min: 3, max: 2 }), null);
  });

  test("the default is the median of the stated spreads", () => {
    assert.close(defaultSigma([{ sigma: 0.1 }, { sigma: 0.5 }, { sigma: 0.2 }]), 0.2);
    assert.close(defaultSigma([{ sigma: 0.1 }, { sigma: 0.3 }]), 0.2);
    assert.equal(defaultSigma([]), 0);
  });
});

group("Intervals", () => {
  test("±k sigma is multiplicative around the value", () => {
    const r = interval(10, Math.log(2), 1);
    assert.close(r.low, 5);
    assert.close(r.high, 20);
    assert.close(interval(10, Math.log(2), 0).low, 10, "k = 0: the value itself");
  });

  test("one stage: the total interval is the stage's", () => {
    const r = combine([{ mh: 10, sigma: 0.4, key: "a" }], 2);
    assert.close(r.mh, 10);
    assert.close(r.sigma, 0.4);
    assert.close(r.low, 10 * Math.exp(-0.8));
    assert.close(r.high, 10 * Math.exp(0.8));
  });

  test("stages with the same study move together", () => {
    const r = combine([{ mh: 10, sigma: 0.4, key: "a" }, { mh: 30, sigma: 0.4, key: "a" }], 2);
    assert.close(r.mh, 40);
    assert.close(r.sigma, 0.4);
    assert.close(r.high, 40 * Math.exp(0.8));
  });

  test("different studies partly cancel out: the sum varies less than its parts", () => {
    const together = combine([{ mh: 20, sigma: 0.4, key: "a" }, { mh: 20, sigma: 0.4, key: "a" }], 2);
    const apart = combine([{ mh: 20, sigma: 0.4, key: "a" }, { mh: 20, sigma: 0.4, key: "b" }], 2);
    assert.ok(apart.sigma < together.sigma, "independent studies give a narrower interval");
    assert.ok(apart.low < 40 && apart.high > 40, "the sum lies inside");
    // mean and variance are kept (Fenton–Wilkinson)
    const mean = (m, s) => m * Math.exp(s * s / 2);
    assert.close(mean(apart.median, apart.sigma), 2 * mean(20, 0.4), "", 1e-9);
  });

  test("stages without spread or without man-hours", () => {
    const r = combine([{ mh: 10, sigma: 0, key: "manual" }, { mh: 0, sigma: 0.5, key: "a" }], 2);
    assert.close(r.low, 10);
    assert.close(r.high, 10);
  });

  test("stages of one study move together, also on different rows", () => {
    const tasks = [{ stages: [
      { studyId: "X 1", author: "X", year: "2000", mh: 10, sigma: 0.3 },
      { studyId: "X 2", author: "X", year: "2000", mh: 10, sigma: 0.3 }] }];
    assert.close(projectIntervals(tasks, 1).sigma, 0.3, "same author and year");
    tasks[0].stages[1].year = "2001";
    assert.ok(projectIntervals(tasks, 1).sigma < 0.3, "another study: independent");
  });

  test("the interval is centred on the study's median, not always its stated rate", () => {
    const tasks = [{ stages: [{ studyId: "a", mh: 10, sigma: 0.25, spreadFactor: 1.2 }] }];
    const r = projectIntervals(tasks, 2);
    assert.close(r.tasks[0].stages[0].median, 12);
    assert.close(r.tasks[0].stages[0].low, 12 / Math.exp(0.5));
    assert.close(r.median, 12, "the total too");
    assert.close(r.mh, 10, "the single value stays the stated one");
  });

  test("project: tasks, stages and the total", () => {
    const tasks = [
      { stages: [{ studyId: "a", mh: 10, sigma: 0.3 }, { studyId: "", mh: 0, sigma: 0 }] },
      { stages: [{ studyId: "a", mh: 5, sigma: 0.3 }] }
    ];
    const r = projectIntervals(tasks, 1);
    assert.equal(r.tasks[0].stages[1], null, "no study: no interval");
    assert.close(r.tasks[0].stages[0].high, 10 * Math.exp(0.3));
    assert.close(r.tasks[1].high, 5 * Math.exp(0.3));
    assert.close(r.mh, 15);
    assert.close(r.high, 15 * Math.exp(0.3), "the same study in two tasks moves together");
  });
});

group("Spread in the data", () => {
  test("every study has a spread; Set manually has none", () => {
    for (const tech of data.technologyList) {
      assert.ok(Number.isFinite(tech.sigma) && tech.sigma >= 0, tech.id + ": sigma " + tech.sigma);
      if (tech.id === "manual")
        assert.equal(tech.sigma, 0);
    }
  });

  test("the studies without one get the median of those with one", () => {
    assert.ok(data.spread.statedCount > 0, "some studies give a spread");
    assert.ok(data.spread.defaultSigma > 0, "default " + data.spread.defaultSigma);
    for (const tech of data.technologyList.filter((t) => t.spread_source === "default"))
      assert.close(tech.sigma, data.spread.defaultSigma);
  });

  test("Mean and SD: both or neither, and plausible", () => {
    for (const tech of data.technologyList.filter((t) => t.id !== "manual")) {
      assert.ok(tech.mean && tech.sd, tech.id + ": every study row has Mean and SD");
      assert.ok(tech.spread_note, tech.id + ": and a note on how they were found");
      const cv = Number(tech.sd) / Number(tech.mean);
      assert.ok(cv > 0.04 && cv < 1.2, tech.id + ": CV " + cv);
      // the stated rate lies within ±3σ of the study's median
      const z = Math.abs(Math.log(1 / tech.spread_factor)) / tech.sigma;
      assert.ok(z < 3, tech.id + ": the rate is " + z.toFixed(1) + "σ from the median");
    }
  });

  test("Day (h) is a number of hours or empty", () => {
    for (const tech of data.technologyList.filter((t) => t.day_hours))
      assert.ok(Number(tech.day_hours) > 0 && Number(tech.day_hours) <= 24, tech.id + ": " + tech.day_hours);
  });

  test("a stated range contains the rate", () => {
    for (const tech of data.technologyList.filter((t) => t.min && t.max)) {
      assert.ok(Number(tech.min) <= Number(tech.rate) * 1.001 && Number(tech.rate) <= Number(tech.max) * 1.001,
        tech.id + ": " + tech.min + " ≤ " + tech.rate + " ≤ " + tech.max);
    }
  });
});
