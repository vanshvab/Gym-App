# MacroFactor data export (.xlsx), shaped like the real one

`export.xlsx` is built by `make.js` (`node test/fixtures/macrofactor/make.js`). It was derived from the
STRUCTURE of a real MacroFactor export (the owner's, 21 Dec 2026), which is not in the repo: the seven
sheet names in order (Calories & Macros, Micronutrients, Scale Weight, Body Metrics, Weight Trend,
Expenditure, Steps), every header exactly as MacroFactor writes it, dates as Excel day numbers under the
built-in date format (numFmt 14), numbers as number cells, an empty value as a missing cell, headers as
shared strings.

No value and no date of the real export is in it. Every number was written by hand in `make.js`, so the
tests work their expected values out from that file alone.

What the real export is evidence of: MacroFactor's own export is a workbook, not the per-food CSV the
`macrofactor-food` adapter reads. Food comes as day totals with no food names; fibre and alcohol sit on
the Micronutrients sheet; Scale Weight's Fat Percent can be empty on every row; Body Metrics carries a
Visual Body Fat Assessment as a percentage. `test/import-macrofactor-xlsx.test.js` and
`test/import-macrofactor-coverage.test.js` read it.
