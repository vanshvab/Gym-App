/* The weather screens for the sweeps (layout-lint, a11y-lint, the languages, the inventory) and their own test. Not a test.
   The forecast is Oslo as recorded on 28 Dec 2026 (test/fixtures/metno/, CC BY 4.0), already cut the way the Worker cuts it
   (test/worker-weather.test.js holds the two together) and moved by whole days, so that its Tuesday is today: today is dry
   frost and sun, tomorrow has snow on frozen ground from ten. The place has no name: it reads "My location". */
const S=require('./start-plan-seed.js'), ROWS=require('./fixtures/metno/oslo-cut.json').rows;
const KEEP="{const by=dayGap('2026-12-29',today())*864e5,n=Date.now();wxSetPlace(59.9,10.8,'Oslo');wxKeep(59.9,10.8,{rows:"+JSON.stringify(ROWS)+".map(r=>Object.assign({},r,{t:r.t+by})),upd:n-36e5,exp:n+9e5,at:n})};";
const NONE="wxWipe();", END="setTimeout(wxWipe,0);", PLAN=S.FILL+';'+S.ZERO+S.BIKE+S.BIKEDAY, FREE=S.ZERO+"calPut({date:addDays(today(),1),sport:'bike',kind:'long',dur:180});";
const at=(sport,n,own)=>"NAV=[{screen:'weather',params:{sport:'"+sport+"',date:addDays(today(),"+n+")"+(own?",id:(calList().find(x=>x.sport==='"+sport+"'&&x.date===addDays(today(),"+n+"))||{}).id":'')+"}}];";
const SCREENS=[
  {id:'weather',go:KEEP+PLAN+at('bike',0,1)},
  {id:'weather ice',go:KEEP+FREE+at('bike',1,1)},
  {id:'weather day',go:KEEP+at('run',3)},
  {id:'weather swim',go:KEEP+at('swim',0)},
  {id:'nd-sport-bike-weather',go:KEEP+PLAN+"viewSet('bike.place','out');NAV=[];TAB='train';viewSet('sport.scope','bike');"},
  {id:'weather first',go:NONE+at('run',0)},
  /* last: the plan's own weeks and the place are given back */
  {id:'weather off',go:S.FILL+';'+S.ZERO+S.SPS_UNDO+";wxSwitchOff();"+at('run',0)},
];
module.exports={KEEP,FREE,PLAN,SCREENS,at};
