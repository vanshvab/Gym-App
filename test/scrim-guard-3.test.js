/* Part 3 of test/scrim-guard.test.js (the one rule about sheet backdrops; split 15 Dec for CI speed):
   the theme and language pills in Ukrainian, both designs, every way of leaving. Cases: test/scrim-cases.js. */
const C=require('./scrim-cases.js');
C.runPart(C.guardCases(),3);
