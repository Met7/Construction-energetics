// Unit conversions, using the real data/materials.csv (densities in t/m3).
// A conversion factor = study units per task unit, so: task amount × factor × study rate = man-hours.
import { group, test, assert } from "./framework.js";
import { getConversionFactor, convertQuantity } from "../helpers/materials-helpers.js";

group("Conversions", () => {
  test("same unit: factor 1", () => {
    assert.equal(getConversionFactor("Stone", "Limestone", "m3", "m3", "m3", {}), 1);
  });
  test("a study's own conversion, in its direction", () => {
    // "0.37 t/m3" on a study measured in m3, task in t
    assert.equal(getConversionFactor("Stone", "Limestone", "m3", "t", "m3", { t: 0.37 }), 0.37);
  });
  test("a study's own conversion, the other way round", () => {
    assert.close(getConversionFactor("Stone", "Limestone", "t", "m3", "m3", { t: 0.37 }), 1 / 0.37);
  });
  test("a study's own conversion wins over the material density", () => {
    assert.equal(getConversionFactor("Stone", "Limestone", "m3", "t", "m3", { t: 0.5 }), 0.5);
  });
  test("material density: study in t, task in m3 (limestone 2.3 t/m3)", () => {
    assert.equal(getConversionFactor("Stone", "Limestone", "t", "m3", "t", {}), 2.3);
  });
  test("material density: study in m3, task in t", () => {
    assert.close(getConversionFactor("Stone", "Tuff", "m3", "t", "m3", {}), 1 / 1.4);
  });
  test("a material without a density uses its category's (Earth 1.2 t/m3)", () => {
    assert.equal(getConversionFactor("Earth", "Silt loam", "t", "m3", "t", {}), 1.2);
  });
  test("no conversion known (m2 to m3): -1", () => {
    assert.equal(getConversionFactor("Stone", "Limestone", "m2", "m3", "m2", {}), -1);
  });
  test("an unknown material is an error", () => {
    assert.throws(() => getConversionFactor("Stone", "Marble", "t", "m3", "t", {}));
  });
  test("convertQuantity: 10 m3 of limestone = 23 t", () => {
    assert.close(convertQuantity("Stone", "Limestone", "t", "m3", 10, "t", {}), 23);
  });
  test("convertQuantity: -1 when no conversion is known", () => {
    assert.equal(convertQuantity("Stone", "Limestone", "m2", "m3", 10, "m2", {}), -1);
  });
});
