// Checks of the published data files in data/.
import { group, test, assert } from "./framework.js";
import { getData } from "../helpers/data-loader.js";
import { parseCsvRecords, decodeText } from "../helpers/csv.js";

const data = await getData();

async function loadRecords(name) {
  const response = await fetch("data/" + name + ".csv");
  return parseCsvRecords(decodeText(await response.arrayBuffer())).records;
}

const byId = (id) => data.technologyList.find((t) => t.id === id);

// Values checked against the sources in the December 2026 data review (data/REVIEW.md).
// If one of these fails, the value was changed: check it against the source before updating the test.
const checkedValues = [
  { id: "DeLaine 1997 800", rate: 0.9, unit: "m3", source: "DeLaine 1997, Table 6, p. 111: pozzolana quarry 0.090 md/m3" },
  { id: "DeLaine 1997 3100", rate: 0.3, unit: "m3", source: "DeLaine 1997, App. 5, p. 268: shoring 0.015 d skilled + as much unskilled" },
  { id: "DeLaine 1997 1300", rate: 40.7, unit: "m3", source: "DeLaine 1997, Table 7, p. 113: 2.25 + 1.82 md per m3 of quicklime" },
  { id: "DeLaine 1997 1400", rate: 22.5, unit: "m3", source: "DeLaine 1997, Table 7, p. 113: unskilled share 2.25 md/m3" },
  { id: "DeLaine 1997 4300", rate: 0.75, unit: "m3", param1: 0.047, formula: "Trips and weight", source: "DeLaine 1997, App. 5, p. 268: 0.0047 d per trip + 0.075 d per m3" },
  { id: "DeLaine 1997 4200", rate: 0.7, unit: "m2", author: "Pakkanen", source: "Lancaster 2017, p. 70: Pakkanen 0.07 md/m2 for tiling" },
  { id: "Xie 2015 100", rate: 0.34, unit: "m3", source: "Xie et al. 2015, Tables 2-3, pp. 73-75: median of 16 stone-shovel trials in silt loam, h/m3" },
  { id: "Xie 2015 200", rate: 0.3, unit: "m3", source: "Xie et al. 2015, Tables 2-3, pp. 73-75: median of 16 bone-shovel trials in silt loam, h/m3" },
  { id: "Smailes 2011 400", rate: 29.8, unit: "unit", author: "Smailes", source: "Smailes 2019, pp. 249, 254: fabricate roof panels 29.8 p-h each" },
  { id: "Smailes 2011 900", rate: 7, unit: "m3", source: "Smailes 2019, p. 244: manufacture adobes, most likely 7.0 p-h/m3" },
  { id: "Smailes 2011 1000", rate: 0.83, unit: "m2", source: "Smailes 2019, pp. 241, 251: plaster walls and floor 68.70 m2 at 0.83 p-h/m2" },
  { id: "Abrams 1989 100", rate: 5 / 0.75, unit: "t", source: "Abrams 1989, Table 2.1, p. 70: tuff 750 kg/p-d, 5-h day" },
  { id: "Abrams 1989 400", rate: 8 / 7.2, unit: "t", source: "Abrams 1989, Table 2.1, p. 70: cobbles 7200 kg/p-d, 8-h day" },
  { id: "Abrams 1989 900", rate: 0.8, unit: "m2", source: "Abrams 1989, Table 2.1, p. 70: plastering 10 m2/p-d, 8-h day" },
  { id: "Abrams 1989 1000", rate: (70 / 60) / 0.0375, unit: "m2", source: "Abrams 1989, Table 2.1, p. 70: simple sculpture 70 min per 375 cm2" },
  { id: "Abrams 1989 1100", rate: (370 / 60) / 0.055, unit: "m2", source: "Abrams 1989, Table 2.1, p. 70: complex sculpture 370 min per 550 cm2" },
  { id: "Murakami 2015 2000", rate: 8 / 1.33, unit: "m3", source: "Murakami 2015, p. 271: construction-cell walls 1.33 cu m/p-d, 8-h day" },
  { id: "Erasmus 1965 1800", rate: 5 / 0.875, unit: "t", source: "Erasmus 1965, p. 290: 750-1000 kg of sascab per man-day, middle, 5-h day" },
  { id: "DeLaine 1997 100", rate: 0.3, unit: "m2", source: "DeLaine 1997, App. 5, p. 268: unskilled sawing = 0.25 x skilled (row 300, 1.2)" },
  { id: "Skafida 1994 100", rate: 15, unit: "m3", source: "Lancaster 2017, p. 66: 0.9-1.5 md/m3 (high end, 10-h day)" },
  { id: "McCurdy 2016 100", rate: 3.76 * 8 / 7, unit: "unit", source: "Abrams & McCurdy 2019, Table 1.1, p. 7: 7 lengths/3.76 p-d, 8-h day" },
  { id: "Murakami 2015 2700", rate: 8 / 6.37, unit: "m2", source: "Murakami 2015, p. 273: 6.37 m2/p-d, 8-h day" },
  { id: "Fitzjohn 2013 100", rate: 5.2, unit: "m3", source: "Lancaster 2017, p. 64 n. 48: quarrying 0.52 md/m3" },
  { id: "Fitzjohn 2013 200", rate: 12.5, unit: "m3", source: "Lancaster 2017, p. 64 n. 52: wall construction 1.25 md/m3" },
  // Added from online sources, December 2026.
  { id: "Woods 1994 100", rate: 1704 / 9.4, unit: "m3", source: "Woods & Titmus 1994, pp. 304-305: 1704 h for 50 blocks = 9.4 m3" },
  { id: "Titmus 2002 100", rate: 16 / (0.90 * 0.48 * 0.39), unit: "m3", source: "Titmus & Woods 2002, p. 198 and Table 2: 16 mh for a 90 x 48 x 39 cm block" },
  { id: "Titmus 2002 200", rate: 12 * 41 / 60 / (0.246 * 600), unit: "t*m", formula: "Multiply", source: "Titmus & Woods 2002, p. 199: 12 workers, 41 min, 246 kg, 600 m" },
  { id: "Sauvage 1998 100", rate: 10 / 1.5, unit: "m3", source: "Sievertsen 2014, p. 243: 1.5 m3 per day, 10-h day assumed" },
  { id: "Sauvage 1998 200", rate: 10 / (540 * 0.25 * 0.1666 * 0.0833 * 540), unit: "m3*m", formula: "Multiply", source: "Sievertsen 2014, p. 243: 540 bricks of 25 x 16.66 x 8.33 cm over 540 m per day" }
];

group("Data files", () => {
  test("no errors", () => {
    const errors = data.issues.filter((i) => i.level === "error");
    assert.equal(errors.length, 0, errors.map((i) => `${i.table} line ${i.line}: ${i.message}`).join(" | "));
  });
  test("no warnings", () => {
    const warnings = data.issues.filter((i) => i.level === "warning");
    assert.equal(warnings.length, 0, warnings.map((i) => `${i.table} line ${i.line}: ${i.message}`).join(" | "));
  });
  test("every row of technologies.csv is used", async () => {
    const records = await loadRecords("technologies");
    const used = new Set(data.technologyList.map((t) => t._line));
    const unused = records.filter((r) => !used.has(r._line)).map((r) => r._line);
    assert.deepEqual(unused, [], "lines left out");
  });
  test("ids are unique (saved projects refer to them)", async () => {
    const records = await loadRecords("technologies");
    const seen = {};
    const duplicates = [];
    for (const r of records) {
      if (r.id in seen)
        duplicates.push(`${r.id} (lines ${seen[r.id]} and ${r._line})`);
      seen[r.id] = r._line;
    }
    assert.deepEqual(duplicates, []);
  });
  test("every stage has studies", () => {
    for (const stage of data.stageNames)
      assert.ok((data.technologies[stage] || []).length > 0, stage + " has no studies");
  });
  test("every rate is a positive number", () => {
    const bad = data.technologyList.filter((t) => !(Number(t.rate) > 0)).map((t) => t.id + ": " + t.rate);
    assert.deepEqual(bad, []);
  });
  // Without a density, a task in t can't use a study in m3 (and back). These are known and accepted.
  const withoutDensity = ["Intermediary / Unspecified", "Intermediary / Lime plaster", "Intermediary / Roof panel", "Any / Any", "None / None"];
  test("every material has a density, its own or its category's (except the known ones)", () => {
    const missing = [];
    for (const [category, value] of Object.entries(data.materials))
      for (const [material, entry] of Object.entries(value.data))
        if (!("t" in entry.conversions) && !("t" in value.conversions) && !withoutDensity.includes(category + " / " + material))
          missing.push(category + " / " + material);
    assert.deepEqual(missing, [], "add a density in materials.csv, or add the material to the list in this test");
  });
});

group("Data: values checked against the sources", () => {
  for (const c of checkedValues)
    test(c.id, () => {
      const tech = byId(c.id);
      assert.ok(tech, c.id + " is missing");
      assert.close(Number(tech.rate), c.rate, "mh/unit (" + c.source + ")", 1e-6);
      assert.equal(tech.unit, c.unit, "unit");
      if (c.param1 !== undefined)
        assert.close(Number(tech.param1), c.param1, "Param1 (" + c.source + ")");
      if (c.formula)
        assert.equal(tech.formula, c.formula, "formula");
      if (c.author)
        assert.equal(tech.author, c.author, "author");
    });
});
