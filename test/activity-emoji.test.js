/* OVERHUMAN — surfing shows its emoji, not a dot (domain/activities.js actEmoji)

   Ivan, 15 Dec, with a screenshot of Sport › Other › Recent workouts: «Arona
   Surfing», 25 Sep, 45:00, 1.2 km, drawn with a bare «•» — «Досі немає емоджі з
   серфінгом». Garmin Connect calls it `surfing_v2`; GARMIN_TYPE has no row for
   it, so it is stored as type "other" with its word in `gtype`, and the row drew
   ACT.other's dot.

   Real data: that very activity is in the owner's de-identified Garmin history
   (test/fixtures/real/garmin-ivan-anon.json, acts[757]: other, surfing_v2,
   45 min, 1.21 km, 27 Feb 2026 = 25 Sep 2026 − 210 days). Its name was removed
   by the anonymiser; the test puts back the one in Ivan's screenshot.
   Expected by hand: the row and its sheet carry 🏄 (U+1F3C4) and no «•»; the
   stored state is not touched by drawing it; every other activity of the
   history draws exactly what it drew before (its kind's emoji, or the dot for
   indoor_cardio and fitness_equipment, which this change does not name).
   The FIT side: sport 38 is `surfing` in the FIT SDK profile 21.223
   (types.sport), so a FIT file's surf session carries the same word.

     node test/activity-emoji.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the screen that draws the rows */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/sport-hue.js','ui/screen-activities.js','ui/ride-chart.js','ui/screen-gear.js','ui/cardio.js','ui/snow.js','ui/screen-act.js','ui/screen-garmin.js']);
/* and the (i) of the kit that the Load cell uses (ui/kit.js uiInfoGlyph, uiInfo), cut out of the kit as written
   there: the kit itself needs a page */
const KIT=fs.readFileSync(path.join(JS,'ui','kit.js'),'utf8');
function kitFn(n){
  const a=KIT.indexOf('\nfunction '+n+'(');if(a<0)throw new Error('ASSUMPTION BROKEN: ui/kit.js has no function '+n);
  const eol=KIT.indexOf('\n',a+1), line=KIT.slice(a+1,eol);
  return /}\s*$/.test(line)?line:KIT.slice(a+1,KIT.indexOf('\n}\n',a)+2);
}
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).concat([kitFn('uiInfoGlyph'),kitFn('uiInfo')]).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

let sheetHtml='';
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,Error,
    Blob,Response,Uint8Array,TextEncoder,TextDecoder,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    SHEET:null,go(s,p){sheetHtml=ctx.__x.viewAct(p)},calDate:d=>d,uiScreen:o=>'<h1>'+o.title+'</h1>'+o.body,uiBlocks:l=>l.join(''),uiList:l=>l.join(''),uiRow:o=>o.label,uiPic:()=>'',THR_MAIN:{},CAL_ZOP:[1,1,1,1,1],uiInfo:()=>'',
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(h){sheetHtml=h},closeSheet(){},
    /* two helpers of ui/screen-food.js the rows use, as written there; that screen itself needs a page */
    fnum:(n,d)=>{n=+n;if(!isFinite(n))n=0;const k=Math.pow(10,d||0);return Math.round(n*k)/k},
    safeId:s=>String(s==null?'':s).replace(/[^A-Za-z0-9_-]/g,''),icon:()=>'<svg></svg>'};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  const X=ctx.__x; X.load(); return X;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m)}

const SURF='\u{1F3C4}', DOT='•';
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({},a,{id:'g'+i,date:addD(a.date,210)}));
const surfIdx=ACTS.findIndex(a=>a.gtype==='surfing_v2');
ACTS[surfIdx].name='Arona Surfing';
/* the emoji in the row's own icon cell, read off the drawn HTML */
const cell=h=>{const m=/<span class="actic[^>]*>([^<]*)</.exec(h);return m?m[1]:null};

const X=boot();
X.ST.activities=JSON.parse(JSON.stringify(ACTS));

t('the fixture holds Ivan\'s surf session as he saw it: other, surfing_v2, 25 Sep, 45 min, 1.21 km',()=>{
  const a=X.ST.activities[surfIdx];
  is([a.type,a.gtype,a.date,a.dur,a.dist],['other','surfing_v2','2026-09-25',45,1.21]);
});
t('surfing shows its emoji, not a dot: Sport › Other › Recent workouts, the stored «Arona Surfing» row',()=>{
  const a=X.ST.activities[surfIdx], h=X.actRowHtml(a);
  is(cell(h),SURF,'icon cell');
  ok(h.indexOf('Arona Surfing')>=0,'the row still carries its own name');
});
t('surfing shows its emoji, not a dot: the screen the row opens',()=>{
  sheetHtml=''; X.actDetail(X.ST.activities[surfIdx].id);
  is(cell(sheetHtml),SURF,'screen icon');
});
t('drawing the stored surf session writes nothing: it stays other with its word, the state unchanged',()=>{
  const before=JSON.stringify(X.ST);
  X.actRowHtml(X.ST.activities[surfIdx]); X.actDetail(X.ST.activities[surfIdx].id);
  is(JSON.stringify(X.ST)===before,true,'state moved');
  is(X.ST.activities[surfIdx].type,'other');
});
t('every other activity of the history draws what it drew before',()=>{
  const off=X.ST.activities.filter((a,i)=>i!==surfIdx&&cell(X.actRowHtml(a))!==(X.ACT[a.type]||X.ACT.other).u)
    .map(a=>a.type+'/'+a.gtype);
  is(off,[]);
  is(X.actEmoji({type:'other',gtype:'indoor_cardio'}),DOT,'indoor_cardio');
  is(X.actEmoji({type:'other',gtype:'fitness_equipment'}),DOT,'fitness_equipment');
});
t('a new Garmin Connect import of the same surf session comes in as other and draws a surfer',()=>{
  /* the archive's summarizedActivities shape (test/garmin.test.js), numbers from acts[757] */
  const r=X.garminActivity({activityId:758,activityType:'surfing_v2',name:'Arona Surfing',startTimeLocal:Date.UTC(2026,8,25,9,59),
    duration:2700000,distance:121000,avgHr:125,maxHr:159});
  is([r.type,r.gtype,r.dur,r.dist],['other','surfing_v2',45,1.21]);
  is(X.actEmoji(r),SURF);
});
t('a FIT file\'s surf session (sport 38) is surfing, other, and draws a surfer',()=>{
  is(X.sportOfFit(38),{sport:'other',sub:'surfing'});
  is(X.actEmoji({type:'other',gtype:'surfing'}),SURF);
});
t('the common water, climbing, mat and racket sports each get theirs; stairs are not climbing',()=>{
  const want=[['stand_up_paddleboarding_v2','\u{1F6F6}'],['kayaking_v2','\u{1F6F6}'],['whitewater_rafting_kayaking','\u{1F6F6}'],
    ['rowing_v2','\u{1F6A3}'],['indoor_rowing','\u{1F6A3}'],['fitness_equipment/indoor_rowing','\u{1F6A3}'],
    ['windsurfing_v2',SURF],['kiteboarding_v2',SURF],['wakesurfing',SURF],
    ['rock_climbing','\u{1F9D7}'],['bouldering','\u{1F9D7}'],['indoor_climbing','\u{1F9D7}'],['training/bouldering','\u{1F9D7}'],
    ['yoga','\u{1F9D8}'],['pilates','\u{1F9D8}'],['training/yoga','\u{1F9D8}'],
    ['tennis_v2','\u{1F3BE}'],['padel','\u{1F3BE}'],['pickleball','\u{1F3BE}'],['table_tennis_v2','\u{1F3D3}'],['badminton','\u{1F3F8}'],
    ['golf','⛳'],
    ['stair_climbing',DOT],['floor_climbing',DOT],['some_new_sport',DOT],['',DOT]];
  is(want.map(([g])=>[g,X.actEmoji({type:'other',gtype:g})]),want);
});
t('a kind of its own keeps its own emoji whatever its word: a mixed-surface ride is a bike, not a surfer',()=>{
  is(X.actEmoji({type:'bike',gtype:'mixed_surface'}),X.ACT.bike.u);
  is(X.actEmoji({type:'run',gtype:'running'}),X.ACT.run.u);
  is(X.actEmoji({type:'nosuchtype',gtype:'surfing'}),SURF,'an unknown type is other');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
