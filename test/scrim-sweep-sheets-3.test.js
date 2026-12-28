/* Part 3 of test/scrim-sweep-sheets.test.js (every sheet of test/sweep.js, left four ways; split
   15 Dec for CI speed). Cases: test/scrim-cases.js. */
const C=require('./scrim-cases.js');
C.runPart(C.sweepCases(),3,{hurry:10});
