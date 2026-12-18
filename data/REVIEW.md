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
- **Smailes 2011:** adobe brick making, plastering adobe walls.
- **Abrams 1984 and 1994** (Copan):
  - tuff quarrying, dressing and masonry;
  - tree felling, lime/plaster production;
  - rough cobbles, fill, cobble subflooring, plastering.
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

## Not verified / open questions

- **DeLaine 1997 100** (sawing, 5 mh/m2): not in DeLaine, whose rate is 0.06 d/m2 per pair of sawyers (= row 300). It may be meant as her "up to four times higher" upper bound. Left unchanged because sample projects use it.
- **DeLaine 1997 4100** (tufa placement, 10 mh/m3): p. 111 has no placement rate.
- **Fitzjohn 2013:** both rows are cited after Lancaster 2017, p. 64. Fitzjohn 2013 (*World Archaeology* 45, 624–641) itself is not in the reference folder.
- **DeLaine's "lay brick and core for walls":** App. 5 gives 4.18 + 0.13(h−1) d per m3, but the footnote (c. 1250 bricks a day) reads like m3 per day. Not added until this is clear.
- **Lime density 3.34 t/m3:** this is solid quicklime, not loose lime.
- **Remaining sources with usable figures:**
  - Ormeling 2011 and Burke 2008: mudbrick making and laying in Egypt and the Levant.
  - Homsher 2015, Boswinkel 2021 (quarrying table).
  - Barker 2023: Snyder et al. on earth and turf; Toma on carving; Bologna on wall painting.
  - Murakami 2010: roofs.
  - Fontana 2023: polygonal masonry.
