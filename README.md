# Construction Energetics Calculator

A calculator for construction energetics in archaeology: it estimates the man-hours (MH) needed to build
a structure from work rates published in experimental, historical and ethnographic studies.
Every rate keeps its source, so every result can be traced back and cited.

**Use it online:** https://met7.github.io/Construction-energetics/ (no installation)

- **Calculator** – build a project from tasks (material, amount) and stages (extraction, transport, …),
  pick a study for each stage and see the calculation written out. Open a sample project to see how it works.
- **Data & sources** (`data.html`) – all work rates, studies and materials, problems found in the data,
  and how to add a new study.
- **Help** (`help.html`) – how to use the calculator and how the numbers are calculated.

The method and a detailed manual are in the original bachelor's thesis.
All related materials (literature list, extracted data, worksheets) are on this drive:
https://drive.google.com/drive/folders/1T1QjySXgdcdoUQXGvEwr1nKbOQFhX-7Q

## Adding or correcting data

The data is three CSV tables in `data/`, editable in Excel, LibreOffice or Google Sheets:

| File | Contents |
|---|---|
| `data/technologies.csv` | work rates, one row per rate (same columns as the "SW data" sheet) |
| `data/studies.csv` | full citation for each Author + Year |
| `data/materials.csv` | materials and their density (t per m³) |

See [CONTRIBUTING.md](CONTRIBUTING.md), or the *Data & sources* page, which explains every column,
lists problems with line numbers, and lets you test an edited file in your browser before publishing it.

## Running it locally

The calculator is plain HTML and JavaScript – no build step and no dependencies.
Because it loads its data files, it has to be served over HTTP rather than opened as a file:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Code overview

| File | Role |
|---|---|
| `index.html`, `main.js` | page, project list, saving/loading, autosave, table export |
| `job-generator.js` | a task: material, unit, amount, its stages |
| `stage-generator.js` | a stage: approach → tool → study, unit conversion, the MH calculation |
| `helpers/data-loader.js` | reads and checks the CSV data |
| `helpers/csv.js` | CSV reading/writing (Excel variants, encodings) |
| `helpers/materials-helpers.js` | unit conversions |
| `data.html`, `data-page.js` | the Data & sources page |
| `data/stages.json` | the stage types and their order |
| `other/legacy/` | the previous JSON data format and the script that generated it |
