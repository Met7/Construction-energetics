// Checks of the CSV -> calculator conversion with small made-up tables, so each rule is tested on its own.
import { group, test, assert } from "./framework.js";
import { parseCsvRecords } from "../helpers/csv.js";
import { buildMaterials, buildStudies, buildTechnologies, units, formulas } from "../helpers/data-loader.js";

const materialsCsv = `Material category,Material,Density (t/m3),Base energy
Stone,,2.3,
Stone,Limestone,2.3,150000
Stone,Tuff,1.4,
Earth,,1.2,
Earth,Silt loam,,
Any,Any,,0`;

const studiesCsv = `Author,Year,Citation
DeLaine,1997,DeLaine J. 1997: The baths of Caracalla.
Pakkanen,2013,Pakkanen J. 2013.
Lancaster,2017,Lancaster 2017.`;

const header = "id,Stage,Author,Year,Pages,Material cat,Material,Approach,Tool,Description,Unit,mh/unit,Conversions,Formula,Input1 name,Param1,Locality,Tech note";

function context() {
  return {
    materials: buildMaterials(parseCsvRecords(materialsCsv).records).materials,
    studies: buildStudies(parseCsvRecords(studiesCsv).records).studies,
    stageNames: ["Extraction", "Processing", "Transportation", "Refinement", "Placement"]
  };
}

// rows: CSV lines without the header
function build(rows, csvHeader = header) {
  const { header: h, records } = parseCsvRecords(csvHeader + "\n" + rows.join("\n"));
  return buildTechnologies(h, records, context());
}

const messages = (issues, level) => issues.filter((i) => i.level === level).map((i) => i.message);
const studyIds = (result) => result.list.filter((t) => t.id !== "manual").map((t) => t.id);

const goodRow = "T 1,Extraction,DeLaine,1997,111,Stone,Limestone,Quarrying,Iron tools,Note,m3,0.9,,,,,Italy,Table 6";

group("Loader: materials", () => {
  test("densities become t conversions; a row without a material sets the category default", () => {
    const { materials, issues } = buildMaterials(parseCsvRecords(materialsCsv).records);
    assert.deepEqual(materials.Stone.conversions, { t: 2.3 });
    assert.deepEqual(materials.Stone.data.Tuff, { conversions: { t: 1.4 } });
    assert.deepEqual(materials.Earth.data["Silt loam"], { conversions: {} }, "no density = use the category default");
    assert.equal(materials.Stone.data.Limestone.base_energy, 150000);
    assert.equal(issues.length, 0);
  });
  test("an invalid density or a missing category is an error and the row is left out", () => {
    const { materials, issues } = buildMaterials(parseCsvRecords("Material category,Material,Density (t/m3)\nStone,Bad,-1\nStone,Text,heavy\n,Orphan,1\nStone,Good,2").records);
    assert.equal(messages(issues, "error").length, 3);
    assert.deepEqual(Object.keys(materials.Stone.data), ["Good"]);
  });
  test("a material listed twice and a category without materials give warnings", () => {
    const { issues } = buildMaterials(parseCsvRecords("Material category,Material,Density (t/m3)\nStone,Tuff,1.4\nStone,Tuff,1.5\nMetal,,8").records);
    const warnings = messages(issues, "warning");
    assert.equal(warnings.length, 2);
    assert.match(warnings.join(" "), /listed twice/);
    assert.match(warnings.join(" "), /Metal.*no materials/);
  });
});

group("Loader: studies", () => {
  test("citations by author and year", () => {
    const { studies, issues } = buildStudies(parseCsvRecords(studiesCsv).records);
    assert.equal(studies.DeLaine["1997"], "DeLaine J. 1997: The baths of Caracalla.");
    assert.equal(issues.length, 0);
  });
  test("missing author or year is an error; empty citation and duplicates are warnings", () => {
    const { issues } = buildStudies(parseCsvRecords("Author,Year,Citation\n,1997,x\nA,,x\nB,2000,\nC,2001,one\nC,2001,two").records);
    assert.equal(messages(issues, "error").length, 2);
    assert.equal(messages(issues, "warning").length, 2);
  });
});

group("Loader: technologies, valid rows", () => {
  test("a valid row becomes a technology with all its fields", () => {
    const result = build([goodRow]);
    assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
    const tech = result.technologies.Extraction[0];
    assert.deepEqual(
      { id: tech.id, author: tech.author, year: tech.year, pages: tech.pages, unit: tech.unit, rate: tech.rate, category: tech.material_category,
        material: tech.material, approach: tech.approach, tool: tech.tool, description: tech.description, locality: tech.locality, note: tech.tech_note },
      { id: "T 1", author: "DeLaine", year: "1997", pages: "111", unit: "m3", rate: "0.9", category: "Stone",
        material: "Limestone", approach: "Quarrying", tool: "Iron tools", description: "Note", locality: "Italy", note: "Table 6" });
    assert.ok(!("formula" in tech) && !("conversions" in tech), "no formula or conversions when the columns are empty");
  });
  test("the rate keeps its written form; a decimal comma becomes a point", () => {
    const result = build([goodRow.replace(",0.9,", ',"0,9",')]);
    assert.equal(result.technologies.Extraction[0].rate, "0.9");
  });
  test("units with *m (e.g. t*m) are accepted", () => {
    const result = build([goodRow.replace(",m3,", ",t*m,")]);
    assert.equal(messages(result.issues, "error").length, 0);
    assert.equal(result.technologies.Extraction[0].unit, "t*m");
  });
  test("stage Any is accepted", () => {
    const result = build([goodRow.replace(",Extraction,", ",Any,")]);
    assert.equal(result.technologies.Any.filter((t) => t.id === "T 1").length, 1);
  });
  test("several authors: one technology per author, each needs a citation", () => {
    const result = build([goodRow.replace(",DeLaine,", ',"DeLaine, Pakkanen",').replace(",1997,", ",2013,")]);
    assert.deepEqual(result.technologies.Extraction.map((t) => t.author), ["DeLaine", "Pakkanen"]);
    const warnings = messages(result.issues, "warning");
    assert.equal(warnings.length, 1, "DeLaine 2013 has no citation");
    assert.match(warnings[0], /DeLaine 2013/);
  });
  test("conversions: 'value toUnit/fromUnit', several separated by ;", () => {
    const result = build([goodRow.replace(",0.9,,", ",0.9,0.37 t/m3; 1.5 m2/m3,")]);
    assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
    assert.deepEqual(result.technologies.Extraction[0].conversions, { t: 0.37, m2: 1.5 });
  });
  test("formulas: H-1, Trips and weight (with Param1), Multiply", () => {
    const result = build([
      "F 1,Placement,DeLaine,1997,,Any,Any,Raising,Unspecified,,m3,0.12,,H-1,Height,,,",
      "F 2,Transportation,DeLaine,1997,,Any,Any,Carrying,Basket,,m3,0.75,,Trips and weight,# of trips,0.047,,",
      "F 3,Transportation,DeLaine,1997,,Any,Any,Carrying,Basket,,m3,0.5,,Multiply,Distance (m),,,"
    ]);
    assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
    const byId = Object.fromEntries(result.list.map((t) => [t.id, t]));
    assert.deepEqual([byId["F 1"].formula, byId["F 1"].input1_name, byId["F 1"].param1], ["H-1", "Height", undefined]);
    assert.deepEqual([byId["F 2"].formula, byId["F 2"].input1_name, byId["F 2"].param1], ["Trips and weight", "# of trips", "0.047"]);
    assert.deepEqual([byId["F 3"].formula, byId["F 3"].input1_name], ["Multiply", "Distance (m)"]);
  });
  test("the 'Set manually' option is added when the file has no manual row", () => {
    const result = build([goodRow]);
    const manual = result.list.find((t) => t.id === "manual");
    assert.ok(manual, "manual row added");
    assert.equal(manual.formula, "Multiply");
    assert.ok(result.technologies.Any.includes(manual));
  });
  test("an In SW column: only rows marked 1 are used", () => {
    const result = build(["1," + goodRow, "0," + goodRow.replace("T 1", "T 2"), "," + goodRow.replace("T 1", "T 3")], "In SW," + header);
    assert.deepEqual(studyIds(result), ["T 1"]);
    assert.equal(result.skipped, 2);
  });
});

group("Loader: technologies, errors leave the row out", () => {
  const cases = [
    ["empty id", goodRow.replace("T 1,", ","), /id is empty/],
    ["unknown stage", goodRow.replace(",Extraction,", ",Quarry,"), /Stage "Quarry"/],
    ["empty author", goodRow.replace(",DeLaine,", ",,"), /Author is empty/],
    ["empty material", goodRow.replace(",Limestone,", ",,"), /Material is empty/],
    ["empty approach", goodRow.replace(",Quarrying,", ",,"), /Approach is empty/],
    ["empty tool", goodRow.replace(",Iron tools,", ",,"), /Tool is empty/],
    ["unknown unit", goodRow.replace(",m3,", ",kg,"), /Unit "kg"/],
    ["unit ?", goodRow.replace(",m3,", ",?,"), /Unit "\?"/],
    ["rate missing", goodRow.replace(",0.9,", ",,"), /mh\/unit "" is not a number/],
    ["rate is text", goodRow.replace(",0.9,", ",fast,"), /mh\/unit "fast"/],
    ["negative rate", goodRow.replace(",0.9,", ",-1,"), /mh\/unit "-1"/],
    ["malformed conversion", goodRow.replace(",0.9,,", ",0.9,0.37 t per m3,"), /should look like/],
    ["conversion not positive", goodRow.replace(",0.9,,", ",0.9,0 t/m3,"), /not a positive number/],
    ["conversion with unknown unit", goodRow.replace(",0.9,,", ",0.9,2 kg/m3,"), /units must be one of/],
    ["unknown formula", goodRow.replace(",0.9,,,,,", ",0.9,,Square,Size,,"), /Formula "Square" is unknown/],
    ["formula without input name", goodRow.replace(",0.9,,,,,", ",0.9,,Multiply,,,"), /needs "Input1 name"/],
    ["H-1 with a wrong input name", goodRow.replace(",0.9,,,,,", ",0.9,,H-1,Width,,"), /needs Input1 name "Height"/],
    ["Trips and weight without Param1", goodRow.replace(",0.9,,,,,", ",0.9,,Trips and weight,# of trips,,"), /needs a number in Param1/]
  ];
  for (const [name, row, expected] of cases)
    test(name, () => {
      const result = build([row, goodRow.replace("T 1", "OK 1")]);
      const errors = messages(result.issues, "error");
      assert.equal(errors.length, 1, "errors: " + JSON.stringify(errors));
      assert.match(errors[0], expected);
      assert.deepEqual(studyIds(result), ["OK 1"], "only the good row is used");
    });

  test("a missing required column is reported for the file", () => {
    const result = build(["T 1,Extraction,DeLaine,1997"], "id,Stage,Author,Year");
    const errors = result.issues.filter((i) => i.level === "error" && i.id === "(file)");
    assert.equal(errors.length, 6, "Material cat, Material, Approach, Tool, Unit, mh/unit: " + JSON.stringify(errors));
  });
});

group("Loader: technologies, warnings keep the row", () => {
  test("conversion from a unit other than the study's unit", () => {
    const result = build([goodRow.replace(",0.9,,", ",0.9,0.37 t/m2,")]);
    assert.match(messages(result.issues, "warning")[0], /is from m2, but the study's unit is m3/);
    assert.deepEqual(studyIds(result), ["T 1"]);
  });
  test("an id used twice by the same author", () => {
    const result = build([goodRow, goodRow]);
    assert.match(messages(result.issues, "warning")[0], /id "T 1" is also used on line 2/);
  });
  test("the same id under two authors is allowed", () => {
    const result = build([goodRow, goodRow.replace(",DeLaine,1997,", ",Pakkanen,2013,")]);
    assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
  });
  test("missing citation: one warning per study, listing every line", () => {
    const result = build([goodRow.replace(",1997,", ",1999,"), goodRow.replace("T 1", "T 2").replace(",1997,", ",1999,")]);
    const warnings = messages(result.issues, "warning");
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /DeLaine 1999.*2 rows \(lines 2, 3\)/);
  });
  test("unknown material: one warning per material", () => {
    const result = build([goodRow.replace(",Limestone,", ",Marble,"), goodRow.replace("T 1", "T 2").replace(",Limestone,", ",Marble,")]);
    const warnings = messages(result.issues, "warning");
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Stone \/ Marble.*never offered/);
  });
  test("materials: Any matches everything, a known category with Any is fine", () => {
    const result = build([
      goodRow.replace(",Stone,Limestone,", ",Any,Any,"),
      goodRow.replace("T 1", "T 2").replace(",Limestone,", ",Any,"),
      goodRow.replace("T 1", "T 3").replace(",Stone,Limestone,", ",Any,Tuff,")
    ]);
    assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
  });
});

group("Loader: definitions", () => {
  test("units and formulas the calculator knows", () => {
    assert.deepEqual(units, ["t", "m3", "m2", "unit"]);
    assert.deepEqual(Object.keys(formulas), ["Multiply", "H-1", "Trips and weight"]);
  });
});
