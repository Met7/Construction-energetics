import { group, test, assert } from "./framework.js";
import { decodeText, parseCsv, parseCsvRecords, getField, hasColumn, parseNumber, toCsv } from "../helpers/csv.js";

const bytes = (...values) => new Uint8Array(values).buffer;
const utf8 = (text) => new TextEncoder().encode(text).buffer;

group("CSV: decoding", () => {
  test("UTF-8 text is decoded", () => {
    assert.equal(decodeText(utf8("Pavúk,Škola")), "Pavúk,Škola");
  });
  test("a UTF-8 BOM is removed", () => {
    assert.equal(decodeText(utf8("﻿id,Stage")), "id,Stage");
  });
  test("Windows-1250 (Czech Excel) is used when the file is not UTF-8", () => {
    // "Š" = 0x8A, "k" "o" "l" "a" in Windows-1250
    assert.equal(decodeText(bytes(0x8A, 0x6B, 0x6F, 0x6C, 0x61)), "Škola");
  });
});

group("CSV: parsing", () => {
  test("comma separated", () => {
    assert.deepEqual(parseCsv("a,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
  });
  test("semicolon separated (Czech Excel)", () => {
    assert.deepEqual(parseCsv("a;b\n1,5;2\n"), [["a", "b"], ["1,5", "2"]]);
  });
  test("tab separated", () => {
    assert.deepEqual(parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
  });
  test("quoted fields with separators, quotes and line breaks", () => {
    assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi""\nthere"\n'), [["a", "b"], ["x, y", 'say "hi"\nthere']]);
  });
  test("Windows line endings", () => {
    assert.deepEqual(parseCsv("a,b\r\n1,2\r\n"), [["a", "b"], ["1", "2"]]);
  });
  test("last line without a line break is kept", () => {
    assert.deepEqual(parseCsv("a\n1"), [["a"], ["1"]]);
  });
  test("records: header names, trimmed values, line numbers, empty lines skipped", () => {
    const { header, records } = parseCsvRecords("id , Stage\n x1 ,Extraction\n,\n x2,Placement\n");
    assert.deepEqual(header, ["id", "Stage"]);
    assert.equal(records.length, 2);
    assert.deepEqual(records[0], { _line: 2, id: "x1", Stage: "Extraction" });
    assert.equal(records[1]._line, 4, "line number as a spreadsheet shows it");
  });
  test("records: a short row gets empty values", () => {
    const { records } = parseCsvRecords("a,b,c\n1\n");
    assert.deepEqual(records[0], { _line: 2, a: "1", b: "", c: "" });
  });
  test("records: empty file", () => {
    assert.deepEqual(parseCsvRecords(""), { header: [], records: [] });
  });
});

group("CSV: columns", () => {
  test("getField ignores case, spaces and punctuation", () => {
    const record = { "Material cat": "Stone", "mh/unit": "0.9" };
    assert.equal(getField(record, "material CAT"), "Stone");
    assert.equal(getField(record, "MH unit"), "0.9");
  });
  test("getField tries the names in order and returns '' when none exists", () => {
    const record = { "Material category": "Earth" };
    assert.equal(getField(record, "Material cat", "Material category"), "Earth");
    assert.equal(getField(record, "Density"), "");
  });
  test("hasColumn", () => {
    assert.ok(hasColumn(["id", "In SW"], "in sw"));
    assert.ok(!hasColumn(["id"], "In SW"));
  });
});

group("CSV: numbers", () => {
  test("decimal point and decimal comma", () => {
    assert.equal(parseNumber("0.61"), 0.61);
    assert.equal(parseNumber("0,61"), 0.61);
    assert.equal(parseNumber(" 12 "), 12);
    assert.equal(parseNumber(".5"), 0.5);
    assert.equal(parseNumber("1e-3"), 0.001);
    assert.equal(parseNumber("-2"), -2);
  });
  test("spaces inside a number are ignored (1 000)", () => {
    assert.equal(parseNumber("1 000"), 1000);
  });
  test("empty is null", () => {
    assert.equal(parseNumber(""), null);
    assert.equal(parseNumber("   "), null);
  });
  test("a comma with exactly three digits is ambiguous and rejected", () => {
    assert.ok(Number.isNaN(parseNumber("1,500")));
  });
  test("text is not a number", () => {
    assert.ok(Number.isNaN(parseNumber("abc")));
    assert.ok(Number.isNaN(parseNumber("0.5 mh")));
    assert.ok(Number.isNaN(parseNumber("1.2.3")));
  });
});

group("CSV: writing", () => {
  test("BOM, CRLF and quoting", () => {
    const text = toCsv([["a", "b, c"], ['say "hi"', null], ["x\ny", 5]]);
    assert.equal(text, '﻿a,"b, c"\r\n"say ""hi""",\r\n"x\ny",5\r\n');
  });
  test("what is written can be read back", () => {
    const rows = [["id", "Description"], ["X 1", 'Carry 105m; "trips", volume\nsecond line']];
    assert.deepEqual(parseCsv(decodeText(utf8(toCsv(rows)))), rows);
  });
});
