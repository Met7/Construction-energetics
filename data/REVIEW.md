# Data review, December 2026

The work rates were checked against the books and articles in the thesis reference folder.
Every changed row also says what was changed in its **Tech note** column, so the reason stays visible in the calculator.

Where a study was not available, the rate was checked against a publication that quotes it, usually Abrams – McCurdy 2019, Table 1.1 (pp. 6–13). Its citation then ends with "Cited after …".

Man-hours are man-days × the length of the working day the author uses:
- 10 h: DeLaine, Pakkanen, Lancaster, Brysbaert, Hurst.
- 5 h: Erasmus, and Murakami for procurement and transport.
- 8 h: Murakami for manufacture and assembly, Abrams, Smailes, Remise.

## Result

| | Before | After |
|---|---|---|
| Work rates the calculator can use | 154 | 198 |
| Rows left out because of errors | 3 | 0 |
| Warnings (missing citations, unknown materials, duplicate ids) | 33 | 0 |
| Studies with a citation | 9 | 29 |

## Corrections to existing rows

| id | What was wrong | Source |
|---|---|---|
| DeLaine 1997 800 | Pozzolana quarrying 9 → **0.9** mh/m3 (0.090 md/m3) | DeLaine 1997, Table 6, p. 111 |
| DeLaine 1997 3100 | Shoring foundations 1.5 → **0.3** mh/m3 (0.015 d skilled + the same unskilled); Tool was empty | DeLaine 1997, App. 5, p. 268 |
| DeLaine 1997 1300 | Lime burning 18.2 → **40.7** mh/m3. 18.2 and 22.5 (row 1400) were the skilled and unskilled shares of one job | DeLaine 1997, Table 7, p. 113 |
| DeLaine 1997 4300 | Carry 105 m: 0.045 → **0.047** h per trip. The 0.37 t/m3 conversion (limestone) was removed | DeLaine 1997, App. 5, p. 268 |
| DeLaine 1997 4200 | Tiling 0.7 mh/m2 is not on p. 212. It is Pakkanen's rate from the Erechtheion accounts, so the author is now **Pakkanen 2013** | Lancaster 2017, p. 70 |
| Xie 2015 100 | Stone spade 0.61 → **1.37** mh/m3. The old value was the mean of the range ends, not the median 3.65 m3/p-d used for the bone spade | Abrams – McCurdy 2019, Table 1.1 |
| Fitzjohn 2013 200 | Rubble walls 40 → **12.5** mh/m3 (1.25 md/m3, n. 52). 40 matches Lancaster's own 4.0 md/m3 for setting dressed blocks. The 0.52 md/m3 on the same page (n. 48) is Fitzjohn's quarrying rate (row 100): Lancaster compares it with DeLaine's tufa quarrying, 0.25 md/m3 (DeLaine 1997, Table 6) | Lancaster 2017, p. 64 |
| Smailes 2011 400 | Roof panel 238.4 → **29.8** mh. Person-hours had been read as person-days | Table 1.1 |
| Skafida 1994 100 | Unit "unit" → **m3** (0.9–1.5 md/m3) | Lancaster 2017, p. 66 |
| McCurdy 2016 100 | Had unit "?" and no rate, so it was never offered. Now 4.3 mh per lintel of 3 × 1 × 0.2 m | Table 1.1 |
| Murakami 2015 2700 | Clay amalgam application is per **m2** of wall, not m3. Description said 2 mm thick; the clay amalgam was c. 5 cm (2 mm is the lime plaster) | Murakami 2015, p. 273 |
| Remise 2019 100 (×3) | Three rows shared one id. They are now Remise's small, medium and large project rates (100/200/300) | Remise 2019, p. 82 |
| Smailes 2011 500 (×3) | Three rows shared one id. Now 500 low / 700 high / 800 average | Table 1.1 |
| Lancaster 2017 1700 | The extraction and the transport row shared an id. The transport row is now **Lancaster 2017 2400**, and the sample projects were updated | – |
| Hurst 1902 100 | Locality "Greece" → England (19th-c. manual). The limestone conversion 0.37 t/m3 was removed from an earth row | Brysbaert 2015, p. 98 |

### Other corrections
- **Localities:**
  - Buccellati → Syria (Tell Mozan).
  - De Haan → Egypt.
  - Fitzjohn and Lancaster's tiles → Sicily.
  - Pakkanen → Greece (it was "Italy" or "Sicily").
  - DeLaine 200 and 3600 → Italy.
  - Carrelli → western Honduras (Copan).
- **Author misspelt:** "Devolver" → **Devolder**. The ids keep the old spelling, so saved projects still open.
- **Materials** that were not in the materials list, so 28 rows were never offered:
  - Added: Silt loam, Chalk, Mud, Clay amalgam, Breccia, Cobble, Lime plaster, Roof panel.
  - Mapped: "Squaring" → Wood / Any; Stone / Lime → Intermediary / Lime; None / Fill → Earth / Fill; Render → Lime plaster.
- **Year:** Davis et al. had no year; it is now 2019 (Abrams – McCurdy 2019, chapter 7).

## Checked and correct

- **Brysbaert 2015** (pp. 94–99): quarrying, ox transport, hauling up the ramp and positioning blocks.
- **DeLaine 1997, Table 6 and Appendix 5:**
  - quarrying, processing and cart-loading of pozzolana, tufa, selce and pumice (except 800, see above);
  - digging foundations, slaking lime, mixing mortar, scaffolding, centering, load into baskets.
- **Lancaster 2017, Table 3.2** (p. 81): stone, timber, tiles.
- **Pakkanen 2013:** quarrying, fill, sawing.
- **Murakami 2015, Table 1:** every rate.
- **De Haan 2009** granite, 3846 mh/m3: correct (0.00026 m3 of useful product per man-hour). Boswinkel's 1923 mh/m3 is the one that is wrong.
- **Buccellati – Kansa 2016:** 2.5 mh/m3.
- **Hammerstedt 2005:** digging and tree felling.
- **Via Table 1.1:** ECAFE, Gillette, Startin, Davis.

## New rows (42)

- **Brysbaert 2015:** loading or unloading a large block (2.5 t) or a small block (1 t) with levers, Table 2.
- **DeLaine 1997:**
  - load and carry 25 m for four stone types, Table 6;
  - digging clay and throwing it behind;
  - raising spoil from deep foundations;
  - raising materials with the wall height (formula H-1), App. 5.
- **Murakami 2015:** cut stone blocks, talud-tablero facing stones, simple and complex sculpture, collecting rocks, floors with and without lime plaster.
- **Remise 2019:** the Heuneburg mudbrick rate and earth excavation.
- **Lancaster 2017:** mudbrick manufacture (minimum) and rubble walls of houses.
- **Skafida 1994:** low estimate for mudbrick making.
- **Smailes:** adobe brick making, plastering adobe walls (now from his own chapter, see below).
- **Abrams** (Copan; now Abrams 1989, see below):
  - tuff quarrying, dressing and masonry;
  - cobble collecting, lime/plaster production;
  - rough-cut cobbles, fill, cobble subflooring, plastering.
- **McCurdy 2016:** painting, solid colour and decorative.
- **Turner 2018:**
  - the quick guide for digging soil (non-metal or metal tools, loose or compact soil);
  - antler picks in chalk;
  - chert hoe in silt loam.

## New rows from online sources (5)

Added after the review from open-access publications; each value is also checked in tests/data.test.js.

- **New material: Stone / Soft limestone, 1.46 t/m3** (Titmus & Woods 2002, Table 2, p. 196, printed "1460 Kg/cm3"). The Nakbe limestone is much lighter than the 2.3 t/m3 used for Limestone; Woods & Titmus 1994, p. 299 measured 1.24 t/m3 fresh and 0.90 old.
- **Woods 1994 100** (181.3 mh/m3): channeling with hafted flint bifaces, first trials. Authors' model quarry, pp. 304–305: 50 blocks of 75 x 50 x 50 cm = 9.4 m3, trenches 16 cm wide, 1704 h of cutting. Trench rate c. 3840 cm3/h (p. 298). Cutting only.
- **Titmus 2002 100** (95.0 mh/m3): the same quarrying, experienced. Block 90 x 48 x 39 cm, three new trenches of 122,080 cm3 at 127 cm3 per person-minute = 16 mh (p. 198). Cutting only; with shaping the authors give at least 18 h per block (p. 199) = 106.8 mh/m3.
- **Titmus 2002 200** (0.0556 mh/t·m): a 246 kg block carried 600 m on a litter, 12 workers, 41 min including rests (p. 199). One way.
- **Sauvage 1998 100** (6.67 mh/m3) and **200** (0.00988 mh/m3·m): Ur III and Old Babylonian daily quotas, cited after Sievertsen 2014, p. 243. Making bricks: 1.5 m3 of clay per day for digging, mixing and moulding (6, 3 and 6 m3 for each task alone). Carrying: 540 bricks of 25 x 16.66 x 8.33 cm over 540 m per day. These are quotas, not measurements; the day length is not given (10 h assumed) and it is not clear whether the 540 m is one way.

Found but not added: Elburg et al. 2015 (EXARC Journal, oak felling with stone adzes; no timber volume and unclear crew), and Mesopotamian brick-laying of c. 100 bricks a day (Sievertsen 2014, p. 243) and moulding of 2000 bricks a day (p. 206), which give no brick size. Not accessible: Mathieu & Meyer 1997 (axes), Stocks 2001 (granite working), Russell & Dahlin 2007 (lime burning).

## Second pass: primary sources (19 December 2026)

Rows that had been taken from compilations (mainly Abrams & McCurdy 2019, Table 1.1) were re-taken from the original study wherever it is in the reference folder. Table 1.1 turned out to have several errors.

- **Abrams** (rows renamed Abrams 1989 100–1100; were Abrams 1984/1994, cited after Table 1.1): from Abrams 1989, Table 2.1, p. 70, which gives the rates of his 1984 dissertation.
  - 400 is **cobble collecting** (7200 kg/p-d), not tree felling: Table 1.1 prints it next to the felling line.
  - 900 plastering is **10 m2/p-d** (0.8 mh/m2), not 80.
  - 600 rough-cut cobbles is a shaping task (Dressing), not collecting.
  - 100 tuff is 750 kg/p-d, now per tonne (6.67 mh/t), so no density is assumed.
  - 200 dressed masonry 1 m3 per 11.6 p-d (92.8 mh/m3; Table 1.1's 0.086 m3/p-d rounds this).
  - New 1000/1100: sculpture, simple 70 min per 375 cm2, complex 370 min per 550 cm2. Table 1.1 gives these as 321 and 89 cm2 *per person-day*; they are per hour. Murakami 2015 uses them correctly (x 8 h), so his duplicate rows 2800, 3000 and 3100 were removed in favour of Abrams's.
  - Day length: Abrams counts 5 h for strenuous and 8 h for moderate work (Abrams & Bolland 1999, pp. 264–265) but does not say which applies to each task; the hours follow Table 1.1 (5 h for tuff, 8 h for the rest). This is the one thing still taken from the compilation.
- **Smailes** (Year now 2019): from his own chapter in Abrams & McCurdy 2019, pp. 235–264.
  - 900 adobe making 7.0 p-h/m3 (range 5.2–7.5, p. 244); was 7.27.
  - 600 erecting a roof panel 4.0 p-h (range 3.2–4.8); Table 1.1's "13–19" is not in the chapter.
  - 1000 plastering is per **m2** (68.70 m2 = 64.19 m2 of walls + 4.50 m2 of floor, p. 241). His Table 11.5 prints m3, Table 11.6 m2.
- **Xie 2015 100/200**: from Xie's own Tables 2 and 3 (pp. 73–75), which give hours per m3 directly. Median of the 16 trials per tool in the silt loam fields (I, II, V): stone 0.34, bone 0.30 h/m3 (were 1.37 and 1.70 from Table 1.1). Xie's "digging" is loosening the soil only, in short trials without rests.
- **Murakami 2015 2000** (construction-cell walls): Murakami uses 1.33 m3/p-d (p. 271), i.e. 6.02 mh/m3. Table 1.1's 3.5 m3/p-d is his retaining-wall rate.
- **Brysbaert 2015 200** (oxen transport) is Pakkanen's rate: now Pakkanen 2013, n. 45 (0.70 md/t/km from the Price Edict). Value unchanged.
- **Pakkanen 2013 800**: now cited from Pakkanen himself (n. 50, Columella), not from Lancaster. Value unchanged.
- **Erasmus 1965 1800** (sascab): 5.71 mh/t = 875 kg per 5-h man-day (informants: 750–1000 kg, p. 290). Was 8.33.
- **DeLaine 1997 100** (unskilled sawing): 0.3 mh/m2 = 0.25 x skilled (App. 5, p. 268). Was 5.

**Still from a secondary source** (the primary is not in the reference folder):
- Fitzjohn 2013 100/200, Skafida 1994 100/200, Meiggs 1982 100, Lancaster 2017 2500 (Wulff), Devolver 2005 100, DeLaine 1997 4200 (Erechtheion), all after Lancaster 2017;
- Carrelli 2004 100, ECAFE 1957 100/200, Startin 1982 100, Davis 100 (Milner et al. 2010), McCurdy 2016 100–300, after Abrams & McCurdy 2019, Table 1.1;
- Brysbaert 2015 100 (Bessac 2007); Sauvage 1998 100/200 (Sievertsen 2014); Turner 2018 600–800 (Ashbee & Jewell 1998, Coles 1973, Milner et al. 2010).

**Primary in the folder but not yet checked:** Hurst 1902 100 (the Hurst 1905 PDF is a scan without readable text) and Gillette 1903 100 (a scan of 1368 pages without text). Both would need the page found by eye.
- **Lancaster 2017 2400** (load and carry 25 m, 0.163 md/m3) is DeLaine's tufa rate from Table 6, which Lancaster applies to dirt; it is the same number as DeLaine 1997 4500.

## Working-day length (20 December 2026)

New column **Day (h)** in `technologies.csv`: the working day a rate was converted with when the study gives
man-days; `h` = the study gives hours (nothing converted); empty = not recorded. Rates converted with different
day lengths differ for that reason alone (a 10-h day gives twice the man-hours of a 5-h day for the same output).
Where the value comes from:

- **10 h** – DeLaine 1997, p. 106: a 12-hour day including 2 hours of breaks (as Pegoretti); the same page notes
  that Hurst assumes a 10-hour day. Pakkanen's man-day follows DeLaine (Pakkanen 2013, n. 12). Lancaster 2017
  converts to a ten-hour day (e.g. p. 64, n. 50), so all rows cited after Lancaster (Fitzjohn, Skafida, Meiggs,
  Devolder, the Erechtheion rate) are 10 h. Brysbaert 2015 100 and Sauvage 1998 (assumed) per their notes.
- **Murakami 2015** – 5 h for procurement and transport, 8 h for manufacture and assembly (p. 268); the rows fit
  (e.g. 0.9 m3/p-d -> 5.56 h/m3, 0.19 m3/p-d -> 42.1 h/m3).
- **Erasmus 1965** – 5-h man-days for digging (600/700), sascab (1800), lime and firewood transport (2300/2400)
  and stacking the kiln (2500/2600); **8 h for stone cutting and carving** (1900–2200), which Erasmus calculates
  with an eight-hour day "instead of the five-hour day used in all the other estimates" (p. 293). The experiments
  timed in hours (earth and rock carrying 100–500 and 1000–1400, rock excavation 800/900, the masonry estimate
  in hours 1700, wood cutting 1500/1600) are `h`.
- **8 h** – Remise 2019 (notes), Abrams 1989 moderate tasks, Carrelli 2004 and McCurdy 2016 (the values are
  8 h / the rate given in the note). **5 h** – Abrams 1989 100 (tuff), Davis, ECAFE 1957, Startin 1982 and
  Gillette 1903 (notes; these are still cited after Abrams & McCurdy 2019, Table 1.1).
- **h** – Xie, Smailes, Turner, Woods, Titmus, De Haan, Hammerstedt (2 m3 in 7 hours), Buccellati (12 h),
  Brysbaert's timed tasks (300–900) and Abrams 1989 1000/1100 (minutes).
- **Not recorded: Lehner 1997 100.** 11.236 h/m3 (block 0.37 m3) does not follow from Lehner p. 206 (12 NOVA
  quarrymen, 186 blocks in 22 days, "1 cu. m" average core block): that gives c. 2.9 h a day with 0.37 m3 blocks
  or c. 7.9 h with 1 m3 blocks. How the value was derived needs checking.

## Spread of the rates (21 December 2026)

New columns **Min**, **Max**, **N**, **CV (%)** in `technologies.csv` (see `uncertainty.js` for how they become
a spread). Filled only where the study itself gives a range, from what the notes already record:

- ranges of measurements (N known): Xie 2015 100/200 (16 trials each, Tables 2–3), Turner 2018 200 (14 studies),
  300 (2), 400 (5), 500 (3), 700 (the two experimental values), 800 (8 tests, Milner et al. 2010);
- low and high values (taken as ±2σ): Remise 2019 100–300 (the m3/p-d ranges, 8-h day), Smailes 2011 400, 600,
  800, 900, 1000 (optimistic and pessimistic), Erasmus 1965 1800 (750–1000 kg per man-day), Titmus 2002 100
  (measured cutting rates 85–288 cm3/min, scaled from the 127 used).

Not filled on purpose: Lancaster 2017 2600 (the rate is the stated minimum, not a middle value), Smailes 2011
500 and 700 (they are the optimistic and pessimistic values themselves), and Lancaster/Pakkanen rows where
"4.27–6.71 m" is a size, not a range of rates.

The other rows get the median of these spreads. With these 18 rows that is σ = 0.14 (×/÷ 1.15 for 1σ), which
is pulled down by the narrow low/high estimates of Remise and Smailes; the measured ranges (Xie, Turner, Titmus)
are 0.35–0.5. Every row whose source gives a spread makes the default better founded.

## Hurst and Gillette checked in the books folder (20 December 2026)

- **Hurst 1902 100** (ramming earth, 0.0367 md/m3, from Brysbaert 2015, p. 98). The folder has the **1865 first
  edition**, not the 15th edition Brysbaert cites (no scan of the 15th was found on archive.org). In it,
  "Constants of labour" (p. 212) assumes a 10-hour working day, which confirms the 10-h day. Ramming earth is on
  p. 213: 0.040 days per cubic yard in 6-inch layers and 0.025 in 12-inch layers, i.e. 0.523 or 0.327 h/m3.
  Brysbaert's 0.0367 md/m3 (0.367 h/m3) matches neither. It equals 0.040 × 0.9144 (a linear yard factor used
  in place of the cubic one), but the 15th edition may give a different figure, so the row is kept as cited.
- **Gillette 1903 100** (2.1 m3/p-d, from Abrams & McCurdy 2019, Table 1.1). The folder has the **third
  edition (1920)**. Gillette gives digging and shoveling rates per man-hour (pp. 96–97, e.g. loosening
  "average earth" with a pick 1.00 cu. yd. per hour, shoveling into wagons 1.4–2.5 cu. yd. per hour), so the
  5-hour day and the adjustment for metal shovels are Abrams & McCurdy's. The 2.1 cannot be rebuilt without
  their adjustment; the row is kept as cited.

## Mean, SD and a third pass over the sources (21 December 2026)

The `CV (%)` column is replaced by **Mean**, **SD** and **Spread note**, filled for every row. They are in
man-hours per unit like `mh/unit`. The SD is the spread of individual measurements, workers, crews or
conditions, not the error of the mean. Each study was reread to see how it got its rate. Where the study lists
its measurements, Mean and SD are theirs:

- Xie: 16 trials per tool.
- Turner Table 9.1: 14, 2, 5 and 3 studies.
- Milner: 8 tests.
- Erasmus: walls 10.5–40 h/m3.
- Murakami: repeated operations.
- Titmus: 85–288 cm3 per person-minute.
- Hammerstedt: 184 felled trees, Appendix A.

Smailes' optimistic, most likely and pessimistic rates are used as the triangular distribution of his own PERT
model.

Where the study gives a low and a high estimate (Lancaster, Skafida, Remise, Clark's range in Pakkanen), the
pair is read as ±2σ and widened by CV 0.25, because two estimates by one author do not cover how much workers and
sites vary. Otherwise the CV comes from how the rate was obtained, calibrated on the studies with repeated data:

| How the rate was obtained | CV |
|---|---|
| one timed trial or crew | 0.3 (workers in one soil vary c. 0.25 in Xie, carriers 0.2 in Erasmus, repeated operations 0.11–0.46 in Murakami) |
| handbook constant | 0.25 |
| informants or an interview | 0.4 |
| a derived figure or ad hoc factor | 0.45–0.5 |

The mean is not always the stated rate. Some studies deliberately state the fastest of their sources:

- DeLaine takes the greatest output where handbooks differ and assumes best effort (pp. 105–106), so mean ×1.15.
- Brysbaert's figures are "minimal efforts only"; Bessac's 1.0 md/m3 is the lowest of 1.0–2.2.
- Pakkanen uses Columella's sawing rate (the lowest) and the bottom of Clark's timber range.
- Lancaster's rubble-wall rate of 1.0 md/m3 is her minimum: Erasmus gives 2.0, Fitzjohn 1.25, her Table 3.2 up
  to 4.

The calculator now centres its ranges on the median of the lognormal with that mean and SD, so such a rate can sit
near one end of the range. The single value stays the stated rate. Stages from the same study (author and year)
move together, even on different rows.

**Day (h)** holds only numbers now. Rows that said `h` are empty, and empty means the study gives hours.

Corrections found on the way:

- **DeLaine 1997 1200** (limestone quarrying for lime): 10 → **20** mh/m3. Table 7 (p. 113) has 66 unskilled and
  66 skilled man-days for 66 m3; the row had only one half.
- **DeLaine 1997 3900 / 4000** (centering): 1 / 2 → **2 / 4** mh/m2. App. 5 (p. 268) gives the skilled time and
  "as for skilled" unskilled; the rows had only the skilled half.
- **Turner 2018 800**: 5.236 → **5.069**, the median of Milner's 8 tests (the middle two averaged). All Turner rows:
  pages 198 → 198–199 (Table 9.2 and the quick guide are on p. 199).
- **Hammerstedt 2005 200**: 25 → **22 min** per 20-cm tree (0.367 h). 25 min is the mean over all 184 trees of
  1–73 cm (p. 53). His fit for trees under 30 cm gives 22 min at 20 cm (p. 59). It is felling only, no trimming.
  The Western Uxmal sample goes down by 820 MH.
- **Erasmus 1965 1000–1300**: carrier A (250 m) carried on the head, B–D used a tumpline (p. 287). The tools of
  1000 and 1300 were swapped, and all four notes said "1 km distance". The Erasmus – Uxmal sample now selects
  row 1300 as Tumpline.
- **Erasmus 1965 carrying averages**: the four carriers stay as specific cases (1000–1300), followed by three
  averages: 1400 = A–C as before (0.0171; tool now "Head or tumpline", since A carried on the head), new 2700 =
  tumpline carriers B–D (0.0169), new 2800 = all four carriers (0.0178).
- **Murakami 2015 600 / 700**: material Tuff → **Cobble**. The test cut 25 × 15 × 15 cm rocks.
- **Murakami 2015 descriptions**: rows 1500–2200 repeated "Rocks or bricks or tuff blocks" and "Cut or rough
  stones". They now name the element: retaining walls, room walls, talud, talud-tablero, staircase,
  construction-cell walls, and fill of major pyramids (20 % cells) and other platforms (36 %).
- **Lancaster 2017 1800 / 1900, Pakkanen 2013 900 / 1000**: not a low and a high estimate but two finishes. 4.0 md/m3
  is for top and bottom dressed, 8.0 for all visible sides (Lancaster p. 65, Pakkanen pp. 64–65).
- **Pakkanen 2013 300 / 400**: not low and high but shovelling (1/3 of digging) and shovelling plus ramming.
- **Lancaster 2017 2600 and the Fitzjohn rows**: page 64 → **65** (Fitzjohn's figures are n. 48 and n. 52 there).
- **Lehner 1997 100**: the description "1 block – 0.37 m3" has no source. 12 NOVA quarrymen cut 186 stones in 22
  days, and Lehner counts each as 1 m3 (p. 206). Day (h) is 8, as in De Haan 2009.
- **Murakami 2015 2900** (facing stones for talud-tablero): 72.7 → **24 mh per m3 of wall**. Table 1 prints
  0.11 m3/p-d, which nothing in the text gives. The text (p. 270) derives 3 p-d for the rocks of 1 m3 of wall (80 %
  rock, half finely shaped at 0.13 m3/p-d), i.e. 0.33 m3/p-d, from his own shaping test, so that figure is used.
- **Hammerstedt 2005 100 / 300**: the experiment was a pair, one digging with the hoe and one scraping the earth
  into a bucket (pp. 45–46). It is now two rows with the same hours: 100 the digger (Extraction), new 300 the
  bucket-filler (Transportation, Loading). A project should use both. His remark that one filler could keep up with
  two or three diggers is in the filler's SD.

Noted, not changed:

- Brysbaert 2015 600 is modelled on Hodges' levering, which alone would give 0.070. Brysbaert adds people for
  irregular blocks.
- Titmus 2002 later cut 2–4× faster than Woods 1994's first trials, in the same quarry.

## Not verified / open questions

- **DeLaine 1997 4100** (tufa placement, 10 mh/m3): p. 111 has no placement rate.
- **Fitzjohn 2013:** both rows are cited after Lancaster 2017, p. 65. Fitzjohn 2013 (*World Archaeology* 45, 624–641) itself is not in the reference folder.
- **DeLaine's "lay brick and core for walls":** App. 5 gives 4.18 + 0.13(h−1) d per m3, but the footnote (c. 1250 bricks a day) reads like m3 per day. Not added until this is clear.
- **Lime density 3.34 t/m3:** this is solid quicklime, not loose lime.
- **Remaining sources with usable figures:**
  - Ormeling 2011 and Burke 2008: mudbrick making and laying in Egypt and the Levant.
  - Homsher 2015, Boswinkel 2021 (quarrying table).
  - Barker 2023: Snyder et al. on earth and turf; Toma on carving; Bologna on wall painting.
  - Murakami 2010: roofs.
  - Fontana 2023: polygonal masonry.
