/* No blurred, see-through screen is ever left behind (Ivan, 11 Dec, twice: 16:42 after closing a profile
   menu, 23:45 after choosing the theme or the language - "this must not happen anywhere").

   ONE RULE, checked as what a person sees (look()):
     no sheet  => no #scrim, nothing on the page carries sheet-open, main and the bar are not blurred,
                  and no full-screen fixed layer holds a blur or a dim;
     a sheet   => exactly one #scrim holding one sheet that is on the screen, its backdrop not overridden.

   1. SOURCE   renderSheet() is the one place a scrim is made.
   2. GUARD    each defect put into the page by hand - an orphan scrim, a second one, a sheet with no
               scrim, sheet-open with no sheet, a parked sheet, an overridden backdrop, a page left
               blurred - is repaired by the app on its own. Red when scrimGuard() is switched off.
   3. SETTINGS the theme (all three) and the language, chosen with real taps on the pills of the open
               sheet, and set while a sheet is being pulled away, in both designs and both languages.
   4. SWEEP    every screen and every sheet of test/sweep.js in both designs: opened, then left by being
               pulled down, by Escape, by a tab switch, by a theme and by a language change, and (for
               the settings sheets) by a real reload.

   PARTS (15 Dec, for CI speed: this file alone took ~513 s, the slowest CI shard). The cases live in
   test/scrim-cases.js, unchanged, and run in parts: this file 1 (source, guard, the settings sheets,
   reloads), scrim-guard-2 (the pills in English), scrim-guard-3 (the pills in Ukrainian); the sheet
   sweep in scrim-sweep-sheets, -2 and -3; the screens in scrim-sweep-screens. test/scrim-split.test.js
   holds every case to exactly one part. */
const C=require('./scrim-cases.js');
C.runPart(C.guardCases(),1);
