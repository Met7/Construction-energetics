# Adding a study or correcting data

No programming is needed – only a spreadsheet program (Excel, LibreOffice, Google Sheets).
The full guide, with an explanation of every column, is on the **Data & sources** page of the calculator.

1. Download `data/technologies.csv` (and `data/studies.csv` for a new study).
2. Add one row per work rate – copying a similar existing row is easiest. Add the citation to `studies.csv`.
3. Save as CSV (in Excel preferably *CSV UTF-8*; other CSV variants work too).
4. On the *Data & sources* page, use **Test your own file**. Problems are listed with line numbers and
   you can try the new rates in the calculator – only in your browser.
5. Send the file to the maintainer, or upload it to the `data/` folder on GitHub
   (*Add file → Upload files*). The website updates within a few minutes.

## From the "SW data" Google Sheet

`technologies.csv` uses the sheet's column names, so the sheet can be exported directly:
*File → Download → Comma-separated values*, rename to `technologies.csv` and replace the file.
If the sheet has an `In SW` column, only rows with `1` are used.

## Rules worth knowing

- `id` must be unique; saved projects refer to it, so don't change the id of a row that is in use.
- Saved projects also find a study by its `Stage`, `Material cat`, `Material`, `Approach` and `Tool`, so changing these on a row that is in use makes it disappear from those projects. `python tests/run.py` checks this for the sample projects.
- `Material cat` + `Material` must exist in `materials.csv` (or be `Any`), otherwise the row is never offered.
- `Unit` is `t`, `m3`, `m2` or `unit`, optionally followed by `*m` for rates per meter (e.g. `t*m`).
- Conversions: `0.37 t/m3` means "when the task is in t, multiply the rate (per m3) by 0.37".
- Day (h): the working day you converted man-days with (e.g. `8`), `h` if the study gives hours, or empty if unknown.
- Min, Max, N, CV (%): the spread of the rate, if the study gives it. Min and Max in the same unit as mh/unit
  (convert a range of m3 per day like the rate itself); N = how many measurements they come from, if known;
  CV (%) = standard deviation / mean, if the study states it. Leave them empty otherwise.
