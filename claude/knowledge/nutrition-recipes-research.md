# Nutrition & recipes research (🍽 Recipes & principles, 11 Dec 2026)

Basis for the Food › **Approach** tab (Concept → Approaches → Rules) and the **Recipes** catalogue. Spec: `claude/tasks/recipes.md`.

- Everything is in our own words. Nothing here comes from the bought guide; `claude/knowledge/hypertrophy-nutrition-principles.md` was used only to check that we do not contradict it.
- Numbers already in the app (`NUTRITION.md`, `domain/nutrition.js`) stay the single source. Where research differs, it is listed in §7 as a proposal, not changed.
- Read today: six papers opened on PMC (Helms 2014, Roberts 2020, Iraki 2019, Helms 2019, Chappell 2018, Schoenfeld & Aragon 2018) and the MyPlate page; every other source in §8 as its abstract or the publisher's / regulator's page excerpt. Items marked **(not re-read)** are cited from `NUTRITION.md` or from standing knowledge and must be opened before they carry a rule. See "Limits" at the end.

**Evidence scale**

| Grade | Meaning |
|---|---|
| A | Systematic review / meta-analysis of trials, or a guideline built on one |
| B | Single controlled trials, or a meta-analysis with a small or low-certainty base |
| C | Observational data, narrative reviews, expert position stands |
| D | Our own design choice derived from A–C. Not a research finding; shown as "our rule" |

---

## 1. Concept — how a natural lifter eats for muscle

| # | Statement | Grade | Sources |
|---|---|---|---|
| C1 | Body weight follows energy balance. Fat loss needs a sustained deficit, gain a surplus; the split of carbs and fat matters far less than the total. | A | ISSN diets 2017; Hall & Guo 2017; Johnston 2014 |
| C2 | Protein and training decide what the weight change is made of. More protein adds a small amount of lean mass on top of training; the effect levels off around 1.6 g/kg (interval 1.0–2.2). | A | Morton 2018; Nunes 2022; ISSN protein 2017 |
| C3 | The leaner you are and the harder the deficit, the more protein protects muscle. | B–C | Helms 2014; Roberts 2020 |
| C4 | Timing is a convenience, not a law. 3–6 meals with protein in each works; a large single dose is still used, only more slowly. | A (frequency), B (dose) | Schoenfeld 2015; Schoenfeld & Aragon 2018; Trommelen 2023 |
| C5 | The diet you can keep wins. Named diets differ little; flexible control loses as much fat as rigid control and is linked with less binge eating. | A–B | Johnston 2014; Conlin 2021; Helms 2019 |
| C6 | Food quality is how you stay full and covered on micronutrients at the same calories: mostly minimally processed food, enough fibre, little free sugar. | B–C | Hall 2019; Holt 1995; Reynolds 2019; WHO 2015 |
| C7 | A stricter level is a tool for a phase, not a rank. Contest-level dieting carries real physical and psychological costs and is time-limited. | C | Helms 2014; Helms 2019; Roberts 2020 |

## 2. Approaches — the three levels

The literature does not define "levels". They are our product construct (D): the physiology is the same, what changes is the **phase** (contest-prep deficit vs. normal gain/cut) and how much **precision and restriction** a person accepts.

| | **Pro** (contest prep) | **Amateur** | **Tasty** |
|---|---|---|---|
| For whom | Experienced natural lifter getting stage-lean, for a set number of weeks | Lifter gaining or cutting through the year | Anyone who trains and wants good food with decent macros |
| Evidence base | Natural bodybuilding prep reviews and competitor data (Helms 2014, Roberts 2020, Chappell 2018) | Off-season review (Iraki 2019), ISSN, Morton 2018 | ISSN protein range, WHO / DGA public-health limits |
| Precision | Every ingredient in grams | Grams for energy-dense foods | Household units |
| Food choice | High volume, low energy density, low fat, no free sugars | Mostly whole foods, about 85 % nutrient-dense | Taste first; protein floor and sugar ceiling |
| Cost | Hunger, low variety (10–13 foods a day in competitors), social limits, hormonal and mood effects | Moderate planning | Slower, less predictable change |
| Duration | Time-limited; planned recovery after | Indefinite | Indefinite |

**Naming.** "Mr. Olympia" must not appear in the app: it is a registered trademark (USPTO reg. 4156815 and others, JW Holdings / Mr. Olympia LLC) and an untested professional contest, which is not our evidence base or our user. The level is described as contest prep for a natural athlete.

## 3. Rules — daily targets by level

Numbers the app already uses are marked **app**. All rows are per day unless stated.

| Rule | Pro | Amateur | Tasty | Grade | Source |
|---|---|---|---|---|---|
| Rate of change | Loss 0.5–1 % of body weight a week; ≤ 0.5 % late in prep | Cut 0.5–1 %/week; gain 0.25–0.5 %/week (≈ 0.25 % advanced) | No target | C | Helms 2014; Roberts 2020; Iraki 2019 |
| Protein | 2.3–3.1 g/kg fat-free mass (≈ 1.8–2.7 g/kg body weight) **app** | 1.6–2.2 g/kg; 2.0 default **app** | 1.4–2.0 g/kg | A for 1.6–2.2; B–C for the deficit range | Helms 2014; Roberts 2020; Morton 2018; ISSN protein 2017 |
| Protein per meal | 0.4–0.55 g/kg, 4–5 meals | 0.4–0.55 g/kg, 3–6 meals **app** (day ÷ meals) | 0.25 g/kg or 20–40 g | B | Schoenfeld & Aragon 2018; Iraki 2019; ISSN protein 2017 |
| Fat | 15–30 % of energy in the reviews (Roberts: 10–25 %); app floor 20 % and 0.5 g/kg **app** | 0.5–1.5 g/kg; 25 % default **app** | 20–35 % | C | Helms 2014; Roberts 2020; Iraki 2019; ISSN diets 2017 (the 20–35 % band **not re-read**) |
| Carbohydrate | The rest; as high as the deficit allows (Roberts: 2–5 g/kg) | The rest; ≥ 3–5 g/kg **app** | The rest | C | Roberts 2020; Chappell 2018; Iraki 2019 |
| Fibre | ≥ 25 g; app: 3 g/MJ **app** | same | same | A–C (meta-analysis, mostly cohort data; certainty graded moderate) | Reynolds 2019; NNR 2023 **(not re-read)** |
| Free sugars | < 5 % of energy | < 10 % | < 10 % | A (< 10 %, strong); C (< 5 %, conditional) | WHO 2015 |
| Discretionary food | None planned; no unstructured "cheat meals" | ≈ 15 % of energy | ≈ 15 % | C | Roberts 2020; DGA 2020–2025 |
| Meal pattern | 3–6 meals; protein before and after training; slow protein 1–2 h before sleep | 3–6 meals | Any | A (frequency itself has no robust effect) | Schoenfeld 2015; Helms 2014; Roberts 2020 |
| Peak week | No water or sodium cutting; the app gives no protocol | — | — | C | Helms 2014; Roberts 2020 |

Notes behind the table:

- **Protein total.** Morton 2018 (49 trials, 1863 people): supplementation added about 0.30 kg fat-free mass. Nunes 2022 (74 trials): small lean-mass effect with resistance training (SMD 0.22), slightly more lower-body strength at ≥ 1.6 g/kg. ISSN: 1.4–2.0 g/kg covers most exercising people; higher in a deficit. The gain from protein is real but small next to training and energy.
- **Per-meal dose.** Schoenfeld & Aragon: 0.4 g/kg × 4 meals reaches 1.6 g/kg; 0.55 g/kg × 4 reaches 2.2. The figures come from non-dieting conditions. Trommelen 2023 (36 people, tracer study): 100 g gave a larger and longer (> 12 h) anabolic response than 25 g, so there is no hard per-meal ceiling.
- **Contest prep.** Helms 2014: at least about 20 g protein per meal, 0.4–0.5 g/kg before and after training; raising carbs by 25–50 g once lean enough to protect performance. Roberts 2020: protein across 4–5 meals, a non-whey protein meal before sleep, easily digested carbs within about 2 h before training.
- **Carbs in prep.** Chappell 2018 (51 British natural finalists, one 24-h recall per time point): placed men ate more carbohydrate at the start (5.1 vs 3.7 g/kg, d = 1.02); protein was 2.7–3.3 g/kg and fat 0.6–0.9 g/kg in both groups. Observational and small; a reason not to cut carbs first, not proof.
- **Carbs and lifting.** Henselmans 2022: higher carbs did not improve performance in 13 acute studies and did in 6 (mostly fasted controls or > 10 sets per muscle); 15 longer studies found no effect. King 2022: carbs help volume when a session runs over 45 min after a fast of ≥ 8 h. So low-carb recipes are compatible with lifting if energy and protein are matched.
- **Low fat and hormones.** Whittaker & Wu 2021 (6 small crossover studies, 206 men): about 20 % vs 40 % of energy from fat gave 10–15 % lower testosterone, still in the normal range; authors ask for confirming trials. Grade B, low certainty. Supports keeping the app's fat floor.
- **Risk.** Helms 2014 cites one sample of drug-free male bodybuilders in which 46 % reported binge eating after contests and about 80 % preoccupation with food, and a study where a quarter of female competitors had menstrual disturbance. The samples are small and old (Helms 2019). Recommended practice: slower loss, flexible control, weekly averages instead of daily checks, screening before a prep, a planned return to normal intake, professional help when disordered eating shows.

## 4. Rules for a single recipe (labels and level gates)

Computed by code from ingredient data. Energy shares use 4/4/9 kcal per gram, so they do not depend on water lost in cooking.

**Labels (any level)**

| Label | Rule | Source | Needs |
|---|---|---|---|
| High protein | protein ≥ 20 % of energy | EU Reg. 1924/2006, Annex | macros |
| Low carb | carbohydrate ≤ 26 % of energy | Feinman 2015 definition (< 130 g/day or < 26 %), via StatPearls and a 2020 clinical review | macros |
| Very low carb | carbohydrate < 10 % of energy | same | macros |
| Low fat | fat ≤ 3 g per 100 g of the finished dish | EU Reg. 1924/2006, Annex | finished weight (measured, or no-cook) |
| No added sugar | no ingredient flagged as a free sugar (sugar, honey, syrups, juice, sweetened products, chocolate) | EU Annex "with no added sugars"; WHO 2015 definition of free sugars | ingredient flag |
| High fibre | fibre ≥ 3 g per 100 kcal | EU Reg. 1924/2006, Annex | fibre per ingredient |

- **"Sugar-free" is not used.** The EU threshold is ≤ 0.5 g sugars per 100 g, which no dish with dairy, fruit or vegetables meets. The honest label is "No added sugar".
- **"Low carb" has no legal definition in the EU** and is not in the Annex of permitted claims. We use the research definition and say so in the (i).
- Whether these labels inside an app (not on a food sold) fall under Reg. 1924/2006 is a question for the legal chat (§7).

**Level gates (D — our rules, derived)**

| Gate, per serving | Pro | Amateur | Tasty | Derivation |
|---|---|---|---|---|
| Protein share of energy | ≥ 30 % | ≥ 25 % | ≥ 20 % | Chappell's placed men: 3.0–3.3 g/kg at 36–38 kcal/kg = 31–37 %. App cut: 2.2 g/kg at an assumed 30 kcal/kg = 29 %. Tasty = the EU "high protein" line. |
| Protein amount | meal ≥ 30 g, snack or sweet ≥ 20 g | same | meal ≥ 20 g, snack or sweet ≥ 10 g | 0.4 g/kg × 75 kg; ISSN 20–40 g |
| Fat share of energy | ≤ 25 % | ≤ 35 % | no gate | Roberts 10–25 % in prep; ISSN low-fat band 20–35 % **(not re-read)** |
| Free sugars | none | ≤ 5 % of the recipe's energy | ≤ 10 % | WHO day limits applied to one recipe |
| Energy density | ≤ 100 kcal per 100 g | no gate | no gate | Satiety evidence below; water added in cooking counts as an ingredient |

## 5. Topic notes

- **Satiety.** Holt 1995: equal 240-kcal portions of 38 foods; boiled potatoes scored 323 % of white bread, croissant 47 %. Hall 2019 (20 inpatients, 2 weeks per diet, menus matched for presented calories, sugar, fat, fibre): people ate 508 kcal/day more on the ultra-processed menu and gained 0.9 kg, and lost 0.9 kg on the unprocessed one; protein intake did not differ. Practical reading: weight and water in food, and minimal processing, are what keep a dieter full. Grade B.
- **Sweeteners.** Rogers & Appleton 2021 (trials ≥ 1 week): replacing sugar with low-calorie sweeteners gave about 1.06 kg lower body weight (95 % CI 0.62–1.50); against water there was no difference. WHO 2023 advises against using them as a means of weight control — a conditional recommendation, on evidence rated low-certainty overall, that is not a safety assessment of any single sweetener. For recipes: a sweetener is an optional swap for sugar, never required, and the unsweetened version is always given. Grade B.
- **Adherence.** Johnston 2014 (48 trials, 7286 people): differences between named diets were small; the authors support whichever diet a person keeps to. Conlin 2021 (23 trained people, 10 weeks at about −20 %): flexible and rigid plans lost the same; the post-diet lean-mass difference is not attributed to the diet by the authors. Grade A–B. This is the reason the Tasty level exists.
- **Meal frequency.** Schoenfeld 2015 (15 studies): the apparent benefit of more meals came from one study. The five meal slots are a way to browse, not a rule. Grade A.
- **Plant protein.** Messina 2018: soy matched animal protein for strength and lean mass with training. Lim 2021: no difference in absolute lean mass; a small edge for animal protein in percent lean mass in adults under 50. Total protein matters more than source; plant-based recipes need a larger portion or a mix. Grade A–B.

## 6. Recipe and photo sources — licences

Principles first:

- A list of ingredients and a bare method are facts and are not protected; the wording of the steps, the headnote, a collection as a whole and every photo are (US Copyright Office, Circular 33). In the EU a collection is also covered by the database right (Directive 96/9/EC, **not re-read**). So: **we write every recipe ourselves and copy no site, text, structure or photo.**
- "Free to read" is not a licence. Each source below was checked for its actual terms.

| Source | Text licence | Photo licence | Use? |
|---|---|---|---|
| **Our own recipes** (ingredients as facts, steps written by us) | Ours | — | **Yes — the catalogue** |
| **Our own photos** (dish cooked and shot by us) | — | Ours | **Yes — best** |
| **Generated images, Recraft paid plan** | — | User owns the output with commercial rights; free-plan output belongs to Recraft and is non-commercial | **Yes, paid plan only**, labelled as an illustration |
| USDA FoodData Central (ingredient data) | CC0, public domain; citation requested | — | **Yes** (already our base) |
| USDA MyPlate Kitchen | No licence statement on the site. Direct use requires attribution in a set format. Some recipes come from state agencies and partners, not from USDA | The site says images may not come from the recipe's source and gives no licence | Text: ideas only. Photos: **no** |
| NHS Healthier Families (UK) | All rights reserved; no commercial use without a licence | Same | **No** |
| UK Food Standards Agency | Open Government Licence | Excluded from the licence; stock photos are not Crown copyright | Text: possible with attribution, low relevance. Photos: **no** |
| based.cooking | Repository under the Unlicense; contributor texts of unverified origin | Same, unverified origin | Ideas only. Photos: **no** |
| Unsplash | — | Free commercial use, no attribution; not CC0; may not be compiled into a similar service | Legal, but **not as a recipe photo**: it would show someone else's dish |
| Wikibooks Cookbook **(not re-read)** | CC BY-SA (share-alike) | Per file | **No** (share-alike) |
| Wikimedia Commons **(not re-read)** | — | Per file: only CC0 / public domain / CC BY | Case by case; same mismatch as Unsplash |
| Recipe sites, blogs, video channels, the bought guide | Protected | Protected | **No** |

**Photos — recommendation.** A stock photo of a different dish misleads, whatever its licence. Two honest options: our own photo of the cooked dish, or a generated image made from our own recipe and labelled. For generated images: use a paid plan (ownership and commercial rights), keep the prompt and date per image, mark each image as generated in its attribution, and never prompt with a brand, a person or another author's photo. Article 50 of the EU AI Act (transparency for AI-generated content) has applied since 2 Aug 2026; how it reaches a recipe illustration, and its status in Norway, go to the legal chat.

## 7. Proposals and open questions

**For Ivan (one batch, each with a recommendation) — see `claude/tasks/recipes.md` §8.**

**Differences from the app, not changed here**

1. Fibre: `NUTRITION.md` says 3 g/MJ with a 25 g floor; `domain/nutrients.js` line 130 computes 14 g per 1000 kcal. One of the two should win → 💊.
2. Free sugars: the app lists added sugar as a nutrient; I found no day limit for it in `domain/nutrients.js` (not searched further). Proposal: < 10 % of energy, < 5 % in the Pro level (WHO 2015) → 💊 / 🧠.
3. The base holds only energy, protein, carbs and fat per food. Labels for sugar, fibre and saturated fat need those three numbers for every recipe ingredient (USDA SR Legacy, CC0) → 🍽 Food tracker.

**For the legal chat**

- Do "High protein / Low fat / No added sugar" labels on recipes in an app count as nutrition claims under Reg. 1924/2006 (applied in Norway through the EEA)? Until answered we keep to the Annex thresholds and make no health claims.
- Generated recipe images: labelling duty under the AI Act and under consumer law on misleading presentation.
- The Pro level: wording of the risk note, an 18+ gate, and the link to the existing energy-floor logic.

## 8. Sources

**Position stands and reviews**
- Jäger et al. 2017, ISSN position stand: protein and exercise — https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153
- Aragon et al. 2017, ISSN position stand: diets and body composition — https://pmc.ncbi.nlm.nih.gov/articles/PMC5470183/
- Helms, Aragon, Fitschen 2014, natural bodybuilding contest preparation — https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492
- Roberts, Helms, Trexler, Fitschen 2020, nutritional recommendations for physique athletes — https://pmc.ncbi.nlm.nih.gov/articles/PMC7052702
- Iraki, Fitschen, Espinar, Helms 2019, off-season recommendations — https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710
- Helms, Prnjak, Linardon 2019, sustainable nutrition paradigm in physique sport — https://pmc.ncbi.nlm.nih.gov/articles/PMC6681103
- Schoenfeld & Aragon 2018, protein per meal — https://pmc.ncbi.nlm.nih.gov/articles/PMC5828430/

**Meta-analyses and systematic reviews**
- Morton et al. 2018, protein supplementation and training gains — https://pubmed.ncbi.nlm.nih.gov/28698222/
- Nunes et al. 2022, protein intake and lean mass — https://pmc.ncbi.nlm.nih.gov/articles/PMC8978023
- Schoenfeld, Aragon, Krieger 2015, meal frequency — https://pubmed.ncbi.nlm.nih.gov/26024494/
- Johnston et al. 2014, named diet programmes — https://pubmed.ncbi.nlm.nih.gov/25182101/
- Hall & Guo 2017, obesity energetics — https://pmc.ncbi.nlm.nih.gov/articles/PMC5568065
- Henselmans et al. 2022, carbohydrate and strength training — https://pmc.ncbi.nlm.nih.gov/articles/PMC8878406
- King et al. 2022, acute carbohydrate and resistance exercise — https://link.springer.com/article/10.1007/s40279-022-01716-w
- Whittaker & Wu 2021, low-fat diets and testosterone — https://arxiv.org/pdf/2204.00007
- Rogers & Appleton 2021, low-calorie sweeteners and body weight — https://pubmed.ncbi.nlm.nih.gov/33168917/
- Reynolds et al. 2019, carbohydrate quality and health — https://pubmed.ncbi.nlm.nih.gov/30638909/
- Messina et al. 2018, soy vs animal protein — https://pubmed.ncbi.nlm.nih.gov/29722584/
- Lim et al. 2021, animal vs plant protein — https://pmc.ncbi.nlm.nih.gov/articles/PMC7926405

**Trials and observational studies**
- Trommelen et al. 2023, 100 g vs 25 g protein — https://pmc.ncbi.nlm.nih.gov/articles/PMC10772463/
- Conlin et al. 2021, flexible vs rigid dieting — https://pmc.ncbi.nlm.nih.gov/articles/PMC8243453
- Hall et al. 2019, ultra-processed diets — https://pubmed.ncbi.nlm.nih.gov/31105044/
- Holt et al. 1995, satiety index — https://pubmed.ncbi.nlm.nih.gov/7498104/
- Chappell, Simper, Barker 2018, British natural bodybuilders — https://pmc.ncbi.nlm.nih.gov/articles/PMC5769537/

**Guidelines and law**
- WHO 2015, sugars intake — https://www.ncbi.nlm.nih.gov/books/NBK285538/
- WHO 2023, non-sugar sweeteners — https://www.who.int/publications/i/item/9789240073616
- Dietary Guidelines for Americans 2020–2025 — https://www.dietaryguidelines.gov/sites/default/files/2020-12/Dietary_Guidelines_for_Americans_2020-2025.pdf
- Low-carbohydrate definitions — https://www.ncbi.nlm.nih.gov/books/NBK537084/ and https://pmc.ncbi.nlm.nih.gov/articles/PMC7177487
- Regulation (EC) 1924/2006, Annex — https://eur-lex.europa.eu/eli/reg/2006/1924/2014-12-13 ; summary: https://food.ec.europa.eu/food-safety/labelling-and-nutrition/nutrition-and-health-claims/nutrition-claims_en
- EU AI Act, Article 50 guidelines — https://digital-strategy.ec.europa.eu/policies/guidelines-transparency-ai-generated-content

**Licences**
- US Copyright Office, Circular 33 — https://www.copyright.gov/circs/circ33.pdf
- MyPlate Kitchen, About — https://www.myplate.gov/about-us (read through the mirror myplate-prod.azureedge.us/about-us; the main address did not answer)
- USDA FoodData Central — https://fdc.nal.usda.gov/
- NHS Healthier Families, terms — https://www.nhs.uk/healthier-families/terms-and-conditions/
- based.cooking repository — https://github.com/lukesmithxyz/based.cooking
- Unsplash licence — https://unsplash.com/license
- Recraft, commercial rights and ownership — https://www.recraft.ai/docs/plans-and-billing/commercial-rights-ownership-and-copyright
- "MR. OLYMPIA" trademark record — https://trademarks.justia.com/853/54/mr-85354804.html

**Limits of this review**
- The six PMC papers were read through a page-reading tool that answers questions about the page, not line by line, and only in part: Helms 2014 and Roberts 2020 to about 40 % of the page, Iraki 2019 and Helms 2019 to about 60 %, Chappell 2018 to about 90 %. The numeric recommendations quoted here sit in the part that was read. Before a number becomes a constant in code, its row should be checked against the paper itself.
- Feinman's low-carbohydrate definitions were read in secondary sources, and Hall & Guo 2017 only in its abstract.
- No source gives recipe-level thresholds for the three levels; §4 gates are our derivation and need Ivan's approval before they become code.
