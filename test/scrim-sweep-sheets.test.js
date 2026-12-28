/* Every sheet of test/sweep.js, left four ways - part of the one rule in test/scrim-guard.test.js: no blurred, see-through layer is ever left
   without a sheet, and a sheet always has exactly one scrim, in both designs.
   Part 1 of 3 (15 Dec, for CI speed: one file took ~532 s, the slowest CI shard); the cases are dealt
   round-robin in test/scrim-cases.js, parts 2 and 3 in scrim-sweep-sheets-2 and -3. */
const C=require('./scrim-cases.js');
C.runPart(C.sweepCases(),1,{hurry:10});
