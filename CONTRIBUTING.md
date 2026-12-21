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

- `id` must be unique; saved projects refer to it by id and stage.
- Saved projects record the data version they were saved with. If you renumber a study, move it to another
  `Stage`, `Material cat` or `Material`, or remove it, add a version to `data/migrations.json` saying what became
  of it (`to`: the new id; the same id if only the material changed; `null` if there is no replacement; `note`:
  why, shown to the user when such a stage comes up empty). Projects opened later are brought to the new version.
  `python tests/run.py` fails until this is done: `tests/published-studies.json` remembers every published study.
  After adding rows, or writing the migration, run `python tests/run.py --update-studies` to record them, and
  put the new `dataVersion` into the sample projects if their studies changed.
- Changing `Approach` or `Tool` needs no migration (saved projects follow the study's id), and neither does a
  corrected rate: a saved project remembers the rate it was saved with and tells the user it changed.
- `Material cat` + `Material` must exist in `materials.csv` (or be `Any`), otherwise the row is never offered.
- `Unit` is `t`, `m3`, `m2` or `unit`, optionally followed by `*m` for rates per meter (e.g. `t*m`).
- Conversions: `0.37 t/m3` means "when the task is in t, multiply the rate (per m3) by 0.37".
- Day (h): the working day you converted man-days with, a number (e.g. `8`). Leave it empty if the study gives
  hours, so nothing was converted.
- Min, Max, N: the lowest and highest rate the study reports, in the same unit as mh/unit (convert a range of
  m3 per day like the rate itself), and N = how many measurements (the sample size) they come from, if known.
- Mean, SD, Spread note: the mean and standard deviation of the rate, in the same unit as mh/unit, and how they
  were found. The SD is the spread of individual measurements, workers, crews or conditions (not the standard
  error of the mean). Take them from the study's data if it lists its measurements; otherwise estimate them from
  how the study got its rate: one timed trial (CV = SD / mean about 0.3, as between workers in the studies that
  repeat trials), a handbook constant (about 0.25), informants or an assumption (0.4-0.5), the study's own low and
  high value. The mean need not equal the stated rate: a study that takes the fastest of its sources states a
  rate below its mean. Mean and SD decide the calculator's intervals; Min/Max/N are used only without them.
