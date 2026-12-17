# Legacy data format

Before the switch to CSV, the work rates were stored as one JSON file per author in `technologies-json/`
(listed in `file-list.json`), generated from the "SW data" sheet by `BC.ipynb`.
`materials.json` and `studies.json` were the material and citation data.

The calculator no longer reads these files; the data now lives in `data/*.csv`, which were generated from
these files (same content, same order). They are kept for reference only.
`helpers/technologies-helpers.js` still contains the old loader (`loadTechnologies`), unused.
