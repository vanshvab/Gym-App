# Recipe photos — manifest (🍽 Recipes & principles)

**Status, 13 Dec 2026 19:00: all 36 pictures are in main — commit `fc04d78` (ticket #31; `bdfa230` while queued), full suite green (296 of 296), and served by the live overhuman.app as image/webp with their XMP marks (five files checked).** 28 real photos + 8 AI illustrations. Ivan, 13 Dec 16:57, on the contact sheet (`recipe-photos-final-contact-sheet.jpg`): "add the ones there are, I will upload the needed photos myself".

**Ivan's decisions:**
- 11 Dec 22:50–22:53: photos are real and found, not generated.
- **12 Dec 11:48 — mixed (rule 12 in `claude/team/hierarchy.md`):** a real licensed photo only where it truly matches the recipe; otherwise an AI-generated image made from that recipe's exact ingredient list and portion, checked by eye, one consistent style, a small "illustration" label, recorded here as "generated, checked, date". A recipe is no longer changed to fit a photo; where that had made it worse nutritionally, the recipe is restored and its image generated.
- 12 Dec 11:50: no. 27 removed.
- 13 Dec 16:31 (through 🎯): no. 8, 12, 18, 21, 32 become generated; the contact sheet of the final set is shown before anything is copied.

**Applied on 13 Dec.** Generated: no. 8, 12, 18, 21, 27, 32 (decided) and no. 9, 35 (recipe restored, see `claude/tasks/recipes.md` §10: the photo-fit versions had 3.8 g fibre against 10.0 g, and 637 kcal at 21 % protein against 524 kcal at 23 %). The other dishes that had followed their photo keep the real photo: where the change touched the macros (no. 2, 4, 10, 16, 30) both versions were computed and the photo-fit one was not worse; the rest were swaps of one berry or vegetable for another, judged by reading the lists.

## Rules

| Rule | Detail |
|---|---|
| Allowed licences | CC0 / public domain (Wikimedia Commons, USDA and other government sites), Unsplash License, Pexels License, CC BY (with attribution) |
| Not allowed | CC BY-SA, any NC or ND licence, Unsplash+ (paid, different licence), photos from food blogs and recipe sites |
| Generated images | Recipes only. From the recipe's own ingredients and portion; one style; checked by eye; labelled "illustration" in the app; prompt, tool and date recorded here. **Provenance:** the originals carry the generators' C2PA manifests (checked in the files: Canva, and OpenAI for the Figma ones). A cropped, resized copy cannot keep that signature, so every served file carries the AI mark in its own XMP instead (IPTC `DigitalSourceType` = `trainedAlgorithmicMedia`, plus the tool), and the originals are kept untouched (see "Files") |
| Match | The photo shows this dish: same main ingredients, same form on the plate. Checked by eye, not by title |
| Skipped | A photo with a face, a visible brand, or uploaded by a food brand showing its own product |
| Files | `public/img/recipes/<recipe id>.webp` (1200 × 900, recipe page) and `<recipe id>-s.webp` (480 × 360, card), never hot-linked; every id has a row in the `LICENSES.md` table "Recipe pictures", held against the folder by `test/recipe-images.test.js`. A real photo carries "Photo by <author> on Unsplash" and its page in its XMP |

## Real photos (28)

All rows: **Unsplash License**; licence line read on each photo's own page on 2026-12-11; matched again against the final recipes on 2026-12-13. The licence text itself was re-read on 13 Dec at unsplash.com/license: free use including commercial, no attribution required, irrevocable; not allowed: selling the images without significant modification, and compiling them into a similar or competing service. Page URL: `https://unsplash.com/photos/<id>`. Image file: `https://images.unsplash.com/photo-<image id>`. Credit as shown: "Photo by <author> on Unsplash".

| # | Recipe id | Photo id | Author | Published | Image id | What it shows · how it matches |
|---|---|---|---|---|---|---|
| 1 | spinach-omelette | [kxjDIU8ARV0](https://unsplash.com/photos/kxjDIU8ARV0) | Louis Hansel | 5 Mar 2020 | 1583427548995-7210c027bd1f | Open omelette in a pan with tomato and green leaves. Match |
| 2 | protein-oats | [ns-lpIwFUsk](https://unsplash.com/photos/ns-lpIwFUsk) | Susan Wilkinson | 12 Jan 2021 | 1610406765661-57646c40da59 | Oatmeal bowl with banana slices, blueberries and a stripe of chia. Match: the recipe has all three |
| 3 | yogurt-berries | [LymX5D2sSWM](https://unsplash.com/photos/LymX5D2sSWM) | Wesual Click | 29 Jun 2018 | 1530259152377-3a014e1092e0 | Yogurt bowl with strawberries and blueberries. Exact |
| 4 | cottage-toast | [IQfKlQIbcxw](https://unsplash.com/photos/IQfKlQIbcxw) | Rafael Maggion | 14 Oct 2021 | 1634234498278-b01fbf12bf4c | Toast with cottage cheese and tomato. Match; the green leaves are a garnish, not in the recipe |
| 5 | chicken-rice-broccoli | [DsfxM781CMk](https://unsplash.com/photos/DsfxM781CMk) | Sonny Mauricio | 16 Jun 2021 | 1623800850352-270214d332e8 | Plate with brown rice, broccoli, sliced chicken, red pepper, lemon. Match |
| 6 | shrimp-stirfry | [NWBJibp32tc](https://unsplash.com/photos/NWBJibp32tc) | Hanxiao Xu | 19 Oct 2020 | 1603092872173-a162b667afc6 | Shrimp with broccoli and pepper on a white plate. Match |
| 7 | banana-shake | [JfWhrxbmF-U](https://unsplash.com/photos/JfWhrxbmF-U) | Elena Leya | 5 Jun 2023 | 1685967836529-b0e8d6938227 | Banana shake in a glass. Match; the banana and oats beside the glass are props, the recipe has no oats |
| 10 | tuna-salad | [LJ49dflDcH8](https://unsplash.com/photos/LJ49dflDcH8) | Farhad Ibrahimzade | 9 Nov 2020 | 1604909052743-94e838986d24 | Tuna salad with rocket, cherry tomatoes and egg. Match |
| 11 | eggwhite-pancakes | [Aa4p91tib58](https://unsplash.com/photos/Aa4p91tib58) | Yulia Khlebnikova | 16 May 2020 | 1589627461407-6257b1acf0fd | Stack of thin pancakes with a white topping and strawberry. Match |
| 13 | eggs-on-toast | [4gmBIFraSuE](https://unsplash.com/photos/4gmBIFraSuE) | amirali mirhashemian | 21 Jul 2019 | 1563690449029-d6e1b8d6003d | Scrambled eggs on toast with cherry tomatoes and roasted mushrooms. Match |
| 14 | overnight-oats | [LzrMzmVWhJw](https://unsplash.com/photos/LzrMzmVWhJw) | Alisha Hieb | 24 Mar 2017 | 1490371475955-4cb3bfc72f71 | Jar with layers of yogurt and oats, blueberries, raspberries on top. Match |
| 15 | tuna-sandwich | [sBKLiRiunK0](https://unsplash.com/photos/sBKLiRiunK0) | Youjeen Cho | 27 May 2019 | 1558985250-27a406d64cb3 | Closed wholegrain sandwich with tuna, tomato, rocket. Match |
| 16 | cottage-berries | [EtR0Pj0txhs](https://unsplash.com/photos/EtR0Pj0txhs) | Lala Azizli | 7 Jul 2024 | 1720356778303-6cdc6d2e95ce | Bowl of cottage cheese with blackberries. Match; the oats are not visible |
| 17 | burrito-bowl | [iku1zhSNRU8](https://unsplash.com/photos/iku1zhSNRU8) | Andrew Relf | 17 Nov 2022 | 1668665771757-4d42737d295a | Bowl with chicken, rice, black beans, corn, peppers, lime, a sauce cup. Match; the jalapeño slices are not in the recipe |
| 19 | yogurt-bowl | [fMc7IIC70ig](https://unsplash.com/photos/fMc7IIC70ig) | Esra Afşar | 11 Sep 2025 | 1757592797141-d41e1bfe6b0e | Bowl with banana, strawberries, granola, peanut butter, chia. Match; the recipe uses plain oats where the photo has granola |
| 20 | berry-smoothie | [hsTwPUzFegQ](https://unsplash.com/photos/hsTwPUzFegQ) | Denis | 10 Oct 2019 | 1570696516188-ade861b84a49 | Pink smoothie in a glass, raspberries, blueberries and a banana beside it. Match |
| 22 | chicken-curry | [7ZGOtqVZtAk](https://unsplash.com/photos/7ZGOtqVZtAk) | gabbiistudios | 3 Sep 2026 | 1788462613018-40916ff6415c | Chicken curry with white rice on a black plate. Match |
| 23 | chia-pudding | [5fj-ShvSEnc](https://unsplash.com/photos/5fj-ShvSEnc) | Milada Vigerova | 28 Mar 2016 | 1459162141474-3bd9d0fb079d | Jar of chia pudding with raspberries. Match |
| 24 | syrnyky | [WXNfNUFSeSU](https://unsplash.com/photos/WXNfNUFSeSU) | Masha Koko | 23 Apr 2023 | 1682219179121-36821753748d | Two syrnyky with a white dollop, strawberries and blueberries; a coffee cup behind. Match |
| 25 | avocado-egg-toast | [FFqNATH27EM](https://unsplash.com/photos/FFqNATH27EM) | Ben Kolde | 3 May 2018 | 1525351484163-7529414344d8 | Wholegrain toast with avocado and a fried egg. Match in kind; **the photo shows one toast, the portion is two** |
| 26 | shakshuka | [gWkvURhoMlA](https://unsplash.com/photos/gWkvURhoMlA) | Toa Heftiba | 28 Jun 2017 | 1498602753442-dfa7a49fc9c4 | Shakshuka in a small pan with toasted bread. Match in kind; **the photo shows two eggs, the portion has three** |
| 28 | quesadilla | [FRObR62TyKk](https://unsplash.com/photos/FRObR62TyKk) | Lottie Griffiths | 9 Apr 2021 | 1617990590988-895fe6cbabda | Quesadilla wedges on a board. Match; the half avocado beside them is a prop (avocado is a variation, not in the recipe) |
| 29 | caesar | [x-YS_Z_YPns](https://unsplash.com/photos/x-YS_Z_YPns) | Orkun Orcan | 13 Feb 2023 | 1676300186659-030de568e39a | Bowl of romaine with sliced grilled chicken and dressing, grated cheese beside it. Match |
| 30 | salmon-mash | [pVQI6tVoRRs](https://unsplash.com/photos/pVQI6tVoRRs) | jeff ahmadi | 28 Sep 2020 | 1601316632290-bac930b9b48b | Salmon fillet on mashed potatoes with wilted greens and carrot. Match |
| 31 | caprese | [dJGeISqeEiw](https://unsplash.com/photos/dJGeISqeEiw) | Bryony Elena | 24 Jul 2020 | 1595587870672-c79b47875c6a | Tomato, mozzarella and basil on a plate. Exact |
| 33 | bolognese | [sA3wymYqyaI](https://unsplash.com/photos/sA3wymYqyaI) | Homescreenify | 6 Jun 2021 | 1622973536968-3ead9e780960 | Spaghetti with meat sauce, grated cheese, basil. Exact. The uploader is an app's account, not a person; no product in the photo |
| 34 | burger | [uhgJYtrO3fY](https://unsplash.com/photos/uhgJYtrO3fY) | amirali mirhashemian | 20 Dec 2019 | 1576843776838-032ac46fbb93 | Burger with patty, cheese, lettuce, tomato, red onion, pickles, a pink sauce. Match |
| 36 | choc-yogurt-mousse | [UonbgaDj5h8](https://unsplash.com/photos/UonbgaDj5h8) | Adam Bartoszewicz | 23 May 2021 | 1621792907526-e69888069079 | Chocolate mousse in a glass with strawberries. Match; a hand is in frame, no face |

## AI illustrations (8) — generated, checked 2026-12-13

One prompt frame for all eight, so they share a style: *"Realistic food photograph of one home-cooked serving, shot from a 45-degree angle in soft natural daylight, on a matte light grey stone table. One plain white ceramic plate (or bowl), the food fills most of the frame, shallow depth of field. … Nothing else: no cutlery, no hands, no text, no other food or props in the frame."* The middle part is the recipe's own ingredients with their grams, below. Aspect 4:3.

| # | Recipe id | Tool · where it is | Dish part of the prompt | Checked by eye: what is in the image |
|---|---|---|---|---|
| 8 | veg-yogurt-dip | Canva (Ivan's account), media `MAHdnw6bMV4` | In the middle of the plate a small white bowl with about 200 g of thick plain white Greek yogurt dip, with a little finely chopped garlic and black pepper on top. Around the bowl, neatly arranged raw vegetable sticks: cucumber sticks (about 120 g), carrot sticks (about 80 g) and red bell pepper strips (about 80 g). No crackers, bread or herbs. | Yogurt dip with garlic and pepper; cucumber, carrot and red pepper sticks. Nothing else on the plate. No artefacts seen |
| 9 | cod-greens | Canva (Ivan's account), media `MAHdnzDLrr8` | One pan-seared white cod fillet, about 200 g, golden on top, flaking slightly; beside it a pile of bright green boiled broccoli florets, about 200 g; and a small fresh salad of baby spinach leaves, tomato wedges and cucumber slices with a light sheen of olive oil. One small lemon wedge on the fish. No sauce, rice or potatoes. | One fish fillet, broccoli, salad of spinach, tomato and cucumber, a lemon wedge. The fillet has light sear lines and a strip of skin at one edge. No artefacts seen |
| 12 | baked-apple | Canva (Ivan's account), media `MAHdn09KgKo` | One whole baked apple, medium size, skin slightly wrinkled and golden-brown, core removed, dusted with ground cinnamon, sitting on a generous layer of thick plain white Greek yogurt (about 200 g) that also has a light dusting of cinnamon. No nuts, raisins, caramel, syrup or pastry. | One cored baked apple on yogurt, cinnamon on both. Nothing else. No artefacts seen |
| 18 | pork-potatoes | Canva (Ivan's account), media `MAHdn5e0bBE` | Six slices of roasted pork tenderloin, about 150 g, cut 1.5 cm thick, lightly browned outside and pale beige-pink inside; beside them roasted potato wedges with the skin on, about 250 g, golden at the edges; and a small pile of roasted carrot pieces, about 100 g. A light sheen of olive oil, a pinch of black pepper. No sauce, no herbs. | Seven slices of pork (asked for six), potato wedges, carrot pieces. Portion looks right. No artefacts seen |
| 21 | chili | Canva (Ivan's account), media `MAHdn1fBeOI` | Thick beef and black bean chili, about 450 g — browned ground beef, whole black beans, a chunky red tomato sauce with visible pieces of red bell pepper and onion. No corn, cheese, sour cream, herbs, tortilla chips or rice. | Ground beef, black beans, red pepper and onion pieces in tomato sauce; no corn. The sauce is a little thinner than the recipe will give. No artefacts seen |
| 27 | yogurt-honey-walnut | Figma AI, model gpt-image-2.5-flare, file `AxHoSe19PIw5NZtKpek1Ss` node 1:2, 1280×960 | About 200 g of thick plain white whole-milk Greek yogurt, one teaspoon of golden honey drizzled in a thin line over it, and six walnut halves on top. No berries, chocolate, granola, seeds, mint or spoon. | Yogurt, a line of honey, six walnut halves. The honey looks like a generous teaspoon. No artefacts seen |
| 32 | turkey-cheese-sandwich | Figma AI, model gpt-image-2.5-flare, file `AxHoSe19PIw5NZtKpek1Ss` node 1:3, 1280×960 | One sandwich made with two slices of whole-wheat bread, cut in half diagonally with the cut side facing the camera, showing its layers: three thin slices of roasted turkey breast (pale, about 60 g), one slice of yellow cheddar cheese, two tomato slices and one green romaine lettuce leaf. No sauce, bacon, ham, onion, toothpicks or crisps. | Two halves of a whole-wheat sandwich: pale turkey slices, yellow cheese, tomato, lettuce. No artefacts seen |
| 35 | banana-pancakes | Figma AI, model gpt-image-2.5-flare, file `AxHoSe19PIw5NZtKpek1Ss` node 1:4, 1280×960 | A stack of six small golden-brown banana-oat pancakes, each about 8 cm wide and slightly rustic with visible oat flecks, with a small amount (about 10 g) of chopped dark chocolate melting on the top pancake, and three banana slices beside the stack. No syrup, peanut butter, nuts, cream, berries or powdered sugar. | Six oat pancakes, chopped dark chocolate on top, three banana slices. Nothing else. No artefacts seen |

**How they were checked.** Each was opened at about 780 px wide (Canva) or 480 px (Figma) and compared with the recipe's item list: every listed ingredient present, nothing unlisted, the amount plausible for one portion, no fused or waxy food, no cutlery or text. Then looked at once more on the contact sheet next to the real photos.

**Rights, as read on 13 Dec.** Canva AI Product Terms (last updated 30 Nov 2026, read through a page-reading tool): you own your Output and may use it for any lawful purpose; misleading anyone that it is human-made, or removing AI provenance metadata or labels, is prohibited. Figma (AI terms and "our approach" page, read as search extracts only): Output is Customer Content and you keep your rights to it; the acceptable-use policy forbids removing metadata or watermarks that mark AI output. Our "illustration" label covers the transparency duty of rule 12 (EU AI Act Art. 50).

## Limits — what this does not prove

- **Two generators, not one.** Recraft (Ivan's plan) had 0 credits, Canva's allowance ran out after five images, so the last three were made with Figma AI (its credits were used; Starter plan). Same prompt frame; they look alike on the sheet, but they are not from one model.
- **The C2PA signature does not reach the phone.** Both tools' terms forbid removing provenance marks. We keep the mark (XMP in every served file, the visible label) and the signed originals, but the served copies are not C2PA-signed. Re-signing resized copies would need a signing tool and certificate; raise it with the legal question if it matters.
- **Originals.** All 36 full-size files are in `~/Downloads/overhuman-recipe-photos` on Ivan's Mac (Unsplash at 1600 px, Canva 2336 × 1760 JPEG, Figma 1280 × 960 PNG). The Canva ones also stay in his Canva uploads and the Figma ones in the file "OVERHUMAN recipe illustrations". They are not in the repository (about 40 MB).
- **Real photos by eye, at preview size.** A photo cannot prove the kind of meat or dairy. Two real photos show a different portion from the recipe: no. 25 (one toast of two) and no. 26 (two eggs of three).
- **Unsplash does not guarantee the uploader's rights.** No photo has a face, a logo or a branded pack; no. 36 has a hand, no. 26 a decorative pan handle, no. 33 comes from an app's account.
- **One photo source.** All real photos come from Unsplash; Wikimedia, Pexels and government sites were not searched.
- **A generated image shows the dish as described, not as cooked by us.** Colour and texture of the real dish will differ a little; that is what the label says.

## How the files were made (13 Dec)

1. Unsplash photos fetched from `images.unsplash.com` at 1600 px wide, the three Figma illustrations from their asset links, the five Canva illustrations with Canva's own Download — all onto Ivan's Mac, then into the workspace.
2. Each cropped to 4:3 (centre, or moved up or down where the dish sits off-centre: banana-shake, chia-pudding, choc-yogurt-mousse, cottage-berries, eggwhite-pancakes, shakshuka, shrimp-stirfry, syrnyky), colour converted to sRGB, resized to 1200 × 900 and 480 × 360, saved as WebP (quality 80 and 78) with the XMP described above. 72 files, 4.3 MB.
3. The crops were looked at again as one sheet; two were re-cut (the shake's rim, the mousse's glass). The mousse crop no longer shows the hand.
4. Mutation check of the test, each red: a row removed, an author changed, a photo called AI, a size missing, a wrong size, an illustration replaced by a photo, a stray file.

## Next

1. Ivan adds or replaces photos himself: both sizes under the recipe id and its row in the `LICENSES.md` table (kind "Own photo" for his own), or hands the photo to the recipes chat to cut.
2. Card and recipe page: credit line for real photos, "Illustration" label on generated ones (`claude/tasks/recipes.md` §11).
3. Test 8 once `data/recipes.js` exists: its `img` fields agree with the `LICENSES.md` table.
4. No. 25 and no. 26 still show a different portion from the recipe (one toast of two, two eggs of three).
