/* OVERHUMAN — the water suggestion uses the latest weight, not the oldest
   (claude/qa/algo-audit-nutrition.md, N14).

   With no weigh-in in the last seven months the trend is empty and the
   suggestion falls back to the weigh-ins themselves. ST.profile.bw is kept
   newest first, and it took the LAST one: the oldest weight on record.
   Real data: the owner's weigh-ins from the Hevy measurement export
   (test/real-nutrition.js), clock on 20 Nov 2026 (fixture dates), more than
   seven months after the latest of them. By hand: latest 82.6 kg × 35 ml =
   2 891 → 2 900 ml (to 50 ml); the oldest, 88 kg, gave 3 080 → 3 100.

     node test/water-latest-weight.test.js                                    */
const {lifter,weighins}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
t('precondition: the latest and the oldest weigh-in of the export',()=>{
  const w=weighins().sort((a,b)=>a[0]<b[0]?-1:1);
  is([w[w.length-1][1],w[0][1]],[82.6,88]);
});
t('no recent weigh-in: the suggestion is 35 ml × the latest weight, 2 900 ml',()=>{
  const A=lifter('2026-11-20');
  /* Since the per-day trend (0f0bfbf) the last weigh-in is held after it, so
     the trend is never empty while a past weigh-in exists and the fallback
     that held the bug (bw[0] vs the last entry) is no longer reached with real
     data. What stays true, and is checked: the suggestion is the latest weight. */
  is(A.trendAt(A.trendSeries(30),A.today()),82.6,'the trend holds the latest weigh-in');
  is(A.waterSuggest(),2900);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
