import { group, test, assert } from "./framework.js";
import { formatNumber, formatPrecise, formatEnergy, unformatEnergy, formatUnit, strEq } from "../helpers/helpers.js";

group("Formatting", () => {
  test("formatNumber: 2 decimals and thousands separators", () => {
    assert.equal(formatNumber(1234567.891), "1,234,567.89");
    assert.equal(formatNumber(0.5), "0.5");
    assert.equal(formatNumber("12"), "12");
  });
  test("formatPrecise: 4 significant digits below 1000, 2 decimals above", () => {
    assert.equal(formatPrecise(0.0893456), "0.08935");
    assert.equal(formatPrecise(0.612745098), "0.6127");
    assert.equal(formatPrecise(252384.256), "252,384.26");
    assert.equal(formatPrecise(NaN), "?");
    assert.equal(formatPrecise("x"), "?");
  });
  test("formatEnergy rounds large values and adds MH", () => {
    assert.equal(formatEnergy(12.346), "12.35 MH");
    assert.equal(formatEnergy(1234.6), "1,235 MH");
    assert.equal(formatEnergy("text"), "text", "non-numbers are passed through");
  });
  test("unformatEnergy reads back a formatted value", () => {
    assert.equal(unformatEnergy("1,235 MH"), 1235);
    assert.equal(unformatEnergy(formatEnergy(12.5)), 12.5);
  });
  test("formatUnit", () => {
    assert.equal(formatUnit("m2"), "m<sup>2</sup>");
    assert.equal(formatUnit("m3"), "m<sup>3</sup>");
    assert.equal(formatUnit("t"), "t");
  });
  test("strEq ignores case but not accents", () => {
    assert.ok(strEq("Limestone", "limestone"));
    assert.ok(!strEq("Pavuk", "Pavúk"));
  });
});
