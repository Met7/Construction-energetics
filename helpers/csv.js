// --------------------------------------
// CSV reading/writing.
// Tolerant of what spreadsheet programs produce: UTF-8 with/without BOM, Windows-1250 (Czech Excel),
// comma / semicolon / tab separators, quoted fields with line breaks.

// Bytes -> text. Tries UTF-8 first, falls back to Windows-1250 (what Czech Excel saves as "CSV").
function decodeText(arrayBuffer) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(arrayBuffer);
  } catch (e) {
    text = new TextDecoder("windows-1250").decode(arrayBuffer);
  }
  if (text.charCodeAt(0) === 0xFEFF) // BOM
    text = text.slice(1);
  return text;
}

// Guess the separator from the first line (outside of quotes).
function detectDelimiter(text) {
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (const ch of text) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === "\n" || ch === "\r")) break;
    else if (!inQuotes && ch in counts) counts[ch]++;
  }
  return Object.keys(counts).reduce((a, b) => counts[b] > counts[a] ? b : a);
}

// Returns an array of rows, each an array of strings.
function parseCsv(text, delimiter = detectDelimiter(text)) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else
        field += ch;
    } else if (ch === '"')
      inQuotes = true;
    else if (ch === delimiter) {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else
      field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// Returns { header: [...], records: [{ _line: n, <header>: value, ... }] }.
// Header names are kept as written; use getField() for tolerant lookup. Empty lines are skipped.
function parseCsvRecords(text) {
  const rows = parseCsv(text);
  if (rows.length === 0)
    return { header: [], records: [] };
  const header = rows[0].map((h) => h.trim());
  const records = [];
  for (let r = 1; r < rows.length; r++) {
    if (rows[r].every((v) => v.trim() === ""))
      continue;
    const record = { _line: r + 1 }; // line number as seen in a spreadsheet (header = 1)
    header.forEach((h, c) => { record[h] = (rows[r][c] ?? "").trim(); });
    records.push(record);
  }
  return { header, records };
}

function normalizeHeader(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Finds a column in a record by any of the given names (case/space/punctuation-insensitive).
function getField(record, ...names) {
  const wanted = names.map(normalizeHeader);
  for (const key of Object.keys(record))
    if (wanted.includes(normalizeHeader(key)))
      return record[key];
  return "";
}

function hasColumn(header, ...names) {
  const wanted = names.map(normalizeHeader);
  return header.some((h) => wanted.includes(normalizeHeader(h)));
}

// "0.61", "0,61", " 12 " -> number; "" -> null; anything else -> NaN.
// A comma followed by exactly 3 digits is ambiguous (thousands separator?) and is rejected.
function parseNumber(value) {
  value = String(value).trim().replace(/\s/g, "");
  if (value === "")
    return null;
  if (/^-?\d+,\d+$/.test(value) && !/^-?\d+,\d{3}$/.test(value))
    value = value.replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(value))
    return NaN;
  return Number(value);
}

// Rows (arrays) -> CSV text with a BOM, so Excel opens it as UTF-8.
function toCsv(rows, delimiter = ",") {
  const escape = (v) => {
    v = v === null || v === undefined ? "" : String(v);
    return (v.includes(delimiter) || /["\r\n]/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  return "﻿" + rows.map((r) => r.map(escape).join(delimiter)).join("\r\n") + "\r\n";
}

function downloadText(fileName, text, mimeType = "text/csv") {
  const blob = new Blob([text], { type: mimeType + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export {
  decodeText,
  parseCsv,
  parseCsvRecords,
  getField,
  hasColumn,
  parseNumber,
  toCsv,
  downloadText
};
