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
| Fitzjohn 2013 200 | Rubble walls 40 → **12.5** mh/m3 (1.25 md/m3). 40 was Lancaster's rate for fortifications | Lancaster 2017, p. 64 n. 52 |
| Smailes 2011 400 | Roof panel 238.4 → **29.8** mh. Person-hours had been read as person-days | Table 1.1 |
| Skafida 1994 100 | Unit "unit" → **m3** (0.9–1.5 md/m3) | Lancaster 2017, p. 66 |
| McCurdy 2016 100 | Had unit "?" and no rate, so it was never offered. Now 4.3 mh per lintel of 3 × 1 × 0.2 m | Table 1.1 |
| Murakami 2015 2700 | Clay amalgam application is per **m2** of wall, not m3 | Murakami 2015, p. 273 |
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

## Not verified / open questions

- **DeLaine 1997 100** (sawing, 5 mh/m2): not in DeLaine, whose rate is 0.06 d/m2 per pair of sawyers (= row 300). It may be meant as her "up to four times higher" upper bound. Left unchanged because sample projects use it.
- **DeLaine 1997 4100** (tufa placement, 10 mh/m3): p. 111 has no placement rate.
- **DeLaine's "lay brick and core for walls":** App. 5 gives 4.18 + 0.13(h−1) d per m3, but the footnote (c. 1250 bricks a day) reads like m3 per day. Not added until this is clear.
- **Lime density 3.34 t/m3:** this is solid quicklime, not loose lime.
- **Remaining sources with usable figures:**
  - Ormeling 2011 and Burke 2008: mudbrick making and laying in Egypt and the Levant.
  - Homsher 2015, Boswinkel 2021 (quarrying table).
  - Barker 2023: Snyder et al. on earth and turf; Toma on carving; Bologna on wall painting.
  - Murakami 2010: roofs.
  - Fontana 2023: polygonal masonry.
