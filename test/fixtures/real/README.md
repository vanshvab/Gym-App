# Recorded public data

Published tables and recorded replies, copied as they are. Nothing here is about a person: histories of training,
food, sleep and the body are made by scripts and live in `test/fixtures/made/`.

`usda-sr-legacy.txt` — the USDA FoodData Central SR Legacy rows (April 2018, public domain)
for every food of the app's base list (`data/foods.js`), recorded on 11 Dec 2026 from the
official download, whose file name, size and SHA-256 are in the file's header. Per 100 g: energy, protein, carbohydrate, fat, sugars, added
sugars, fibre, saturated fat, sodium; USDA's Atwater factors for the row; its first household
portions. `test/food-base.test.js` holds every base row to it, and `test/food-add.test.js`
reads the factors from it.

`food-tables.txt` — the published rows behind `data/foods-more.js`, one per food, copied on 23 Dec 2026
from the publishers' own files: Matvaretabellen 2026, USDA FNDDS 2021-2023, BLS 4.0, Ciqual 2025 and the
Swiss Food Composition Database 7.1. Each table's file name and SHA-256, its own column headings and its own
way of writing figures are in the file; licences in `LICENSES.md`. No person in it. `test/foods-more.test.js`
compares every figure of the list with it. `test/fixtures/food-queries.txt` — 221 food searches in three
languages, written before the list was looked at.
