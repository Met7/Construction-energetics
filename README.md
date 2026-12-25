# Construction Energetics Calculator

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25629757.svg)](https://doi.org/10.5281/zenodo.25629757)

A calculator for construction energetics in archaeology: it estimates the man-hours (MH) needed to build
a structure from work rates published in experimental, historical and ethnographic studies.
Every rate keeps its source, so every result can be traced back and cited.

**Use it online:** https://met7.github.io/Construction-energetics/ (no installation)

- **Calculator** – build a project from tasks (material, amount) and stages (extraction, transport, …),
  pick a study for each stage and see the calculation written out. Open a sample project to see how it works.
- **Data & sources** (`data.html`) – all work rates, studies and materials, problems found in the data,
  and how to add a new study.
- **Help** (`help.html`) – how to use the calculator and how the numbers are calculated.

The calculator was created in 2023 as part of a bachelor's thesis at the Institute of Classical Archaeology,
Faculty of Arts, Charles University, Prague (https://ukar.ff.cuni.cz/).
All related materials (literature list, extracted data, worksheets) are on this drive:
https://drive.google.com/drive/folders/1T1QjySXgdcdoUQXGvEwr1nKbOQFhX-7Q

**AI agents and scripts:** see [llms.txt](llms.txt) – the page offers `window.calculator` to run a calculation
with the calculator's own code.

## Adding or correcting data

The data is three CSV tables in `data/`, editable in Excel, LibreOffice or Google Sheets:

| File | Contents |
|---|---|
| `data/technologies.csv` | work rates, one row per rate (same columns as the "SW data" sheet) |
| `data/studies.csv` | full citation for each Author + Year |
| `data/materials.csv` | materials and their density (t per m³) |
| `data/migrations.json` | data versions: what became of renumbered or removed studies, for older saved projects |

See [CONTRIBUTING.md](CONTRIBUTING.md), or the *Data & sources* page, which explains every column,
lists problems with line numbers, and lets you test an edited file in your browser before publishing it.

## Running it locally

The calculator is plain HTML and JavaScript – no build step and no dependencies.
Because it loads its data files, it has to be served over HTTP rather than opened as a file:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Tests

```
python tests/run.py
```

runs `tests.html` in headless Chrome or Edge and prints the results (exit code 0 = all passed).
The same page can be opened in a browser at http://localhost:8000/tests.html while the server above runs.

The tests check:
- the CSV reader, number parsing and formatting;
- the data checks with small made-up tables, one rule at a time;
- unit conversions with the real densities;
- the published data: no errors or warnings, unique ids, and the values checked against the sources in the data review;
- every sample project, opened in the real calculator: each stage's man-hours are recalculated independently
  and must match, and each project total must match `tests/sample-totals.json`;
- `window.calculator` (see `llms.txt`): the example from `llms.txt`, error reporting, and every sample project
  giving the same total through it;
- the intervals (`uncertainty.js`): the spread from a mean and SD, a range of N measurements or low/high
  estimates, combining stages, and that every study in the data has a valid spread.

When a data correction is meant to change the sample totals, check the new totals, then store them with
`python tests/run.py --update-totals`.

## Code overview

| File | Role |
|---|---|
| `index.html`, `main.js` | page, project list, saving/loading, autosave, table export |
| `agent-api.js`, `llms.txt` | `window.calculator` for scripts and AI agents, and its instructions |
| `helpers/reorder.js` | moving tasks and stages (arrows, drag and drop, animation) |
| `project-versions.js` | brings projects saved with older data to the current version (`data/migrations.json`) |
| `uncertainty.js` | the spread of each chosen study's rate and the ±kσ intervals of stages, tasks and the total |
| `job-generator.js` | a task: material, unit, amount, its stages |
| `stage-generator.js` | a stage: approach → tool → study, unit conversion, the MH calculation |
| `helpers/data-loader.js` | reads and checks the CSV data |
| `helpers/csv.js` | CSV reading/writing (Excel variants, encodings) |
| `helpers/materials-helpers.js` | unit conversions |
| `data.html`, `data-page.js` | the Data & sources page |
| `data/stages.json` | the stage types and their order |
| `tests.html`, `tests/` | the tests (see above) |
| `other/legacy/` | the previous JSON data format and the script that generated it |

## How to cite

If you use the calculator or its data, please cite it (GitHub's *Cite this repository* button gives the same, from
[CITATION.cff](CITATION.cff)):

> Franěk D. 2026: *Construction Energetics Calculator.* Version 1.0, data version N. DOI: 10.5281/zenodo.25629757.
> Available online: <https://met7.github.io/Construction-energetics/> (visited DD/MM/YYYY).

The data version is shown on the *Data & sources* page. When you use a work rate, cite the original study as well.
The Help page has the citation with today's date and a copy button.

## Licence

Free to use, change and publish, also commercially, as long as you cite the source.
The code is under the [MIT licence](LICENSE); the data (`data/`, `Sample projects/`) under
[CC BY 4.0](data/LICENSE.md).
