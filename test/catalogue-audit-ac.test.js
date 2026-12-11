/* The catalogue audit of 11 Dec, movements whose English name starts with a digit, A, B or C.

   What Ivan saw: Dead Hang showed a pull-up, a card's technique was a family template that fitted another lift,
   and the coordinator asked for every movement to be checked by eye, row by row. This test holds what that check
   found, so a later edit cannot quietly put it back:

   - the photo of each movement is the one written in catalogue-audit-ac.photos.json, which records what was seen
     and when. A photo that shows another lift is marked "wrong" with what it showed; it comes out together with
     the shared per-range photo check (coordinator, 12 Dec), so until then it is pinned and nobody can call it checked;
   - every movement names the muscles it trains, or is a block of cardio or warm-up that does not count as volume;
   - the rows found wrong stay right (expected values worked out from the joint actions, written beside each);
   - a card marked as rewritten has its own technique: no family steps, no step or description that any other card
     also shows, no template wording, the same number of lines in English and Ukrainian;
   - the Garmin codes and gym stations that were wrong stay right.

     node test/catalogue-audit-ac.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Map,Set};
vm.createContext(ctx);
vm.runInContext('var ST={};',ctx);
['domain/muscles.js','domain/catalog.js','domain/exercise-detail.js','domain/exercise-names.js','domain/exercise-search.js',
 'domain/stations.js','domain/garmin-ex.js','data/ex-images.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f}));
vm.runInContext('globalThis.__o={CAT,EXD,EXF,EXN,MUS,EXIMG,GX_MAP,GX_CAT,GX_NAME,exTrack,trackVolume,stationNeed,exDetail};',ctx);
const {CAT,EXD,EXF,EXN,MUS,EXIMG,GX_MAP,GX_CAT,GX_NAME,exTrack,trackVolume,stationNeed,exDetail}=ctx.__o;
const MAN=JSON.parse(fs.readFileSync(path.join(__dirname,'catalogue-audit-ac.photos.json'),'utf8'));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const RANGE=CAT.filter(e=>/^[0-9A-Ca-c]/.test(e.name));
const byName=n=>{const e=CAT.find(x=>x.name===n);if(!e)throw new Error('no movement '+n);return e};

t('the manifest covers exactly the movements of the range, with the date they were looked at',()=>{
  ok(/^\d{4}-\d\d-\d\d$/.test(MAN.seen)&&MAN.how.length>40,'the manifest says when and how');
  is(Object.keys(MAN.rows).sort(),RANGE.map(e=>e.id).sort(),'manifest vs catalogue range');
});

t('each photo is the one that was looked at, and a removed photo stays removed',()=>{
  const bad=[];
  RANGE.forEach(e=>{const m=MAN.rows[e.id],have=EXIMG[e.id]||null;
    if(have!==m.photo)bad.push(e.name+': '+have+' vs '+m.photo);
    if((m.verdict==='removed'||m.verdict==='wrong')&&!/^photo showed: .{4,}/.test(m.note))bad.push(e.name+': a wrong photo says what it showed');
    if((m.verdict==='removed'||m.verdict==='none')!==!m.photo)bad.push(e.name+': verdict '+m.verdict+' with photo '+m.photo);});
  is(bad,[]);
});

t('every movement names real muscles, or is cardio or a warm-up that is not volume',()=>{
  const bad=[];
  RANGE.forEach(e=>{
    if(!e.pri.length&&trackVolume(exTrack(e)))bad.push(e.name+': no muscle and counted as volume');
    e.pri.concat(e.sec).forEach(k=>{if(!MUS[k])bad.push(e.name+': unknown muscle '+k)});
    if(e.pri.some(k=>e.sec.indexOf(k)>=0))bad.push(e.name+': a muscle both primary and secondary');});
  is(bad,[]);
});

t('the rows found wrong stay right',()=>{
  /* [name, primary, secondary or null to skip, why] */
  const W=[
    ['Cable Y Raise',['sdelt'],['traps','rdelt'],'raising the arm overhead in a Y is shoulder abduction-flexion: the deltoid moves the arm, the traps rotate the shoulder blade'],
    ['Cossack Squat',['quads'],['glutes','adduct'],'the bent leg stands the body up from a full knee bend; the straight leg is stretched'],
    ['Clean and Press',['fdelt'],['triceps','traps','quads','glutes'],'a strict press caps the load at what the shoulders press'],
    ['Board Press',['triceps'],['chest','fdelt'],'two or three boards leave the top of the press, which is elbow extension'],
    ['Bicycle Crunch',['abs'],['obliques'],'spinal flexion with a twist; its raised-legs twin already said so'],
    ['Battle Ropes',['fdelt'],['abs','forearm'],'the waves are made by flexing the shoulders up and down'],
    ['Cable Pull Through',['glutes'],['hams','erectors'],'"back" in this catalogue is the lats, which do not move a hinge'],
    ['Adductor Slide',['adduct'],['quads','glutes'],'the standing leg squats while the sliding leg is pulled in'],
  ];
  const bad=[];
  W.forEach(([n,p,s])=>{const e=byName(n);
    if(JSON.stringify(e.pri)!==JSON.stringify(p))bad.push(n+' primary '+e.pri);
    if(s&&JSON.stringify(e.sec)!==JSON.stringify(s))bad.push(n+' secondary '+e.sec);});
  is(exTrack(byName('Battle Ropes')),'time','battle ropes are worked in timed rounds');
  is(exTrack(byName('Bear Crawl')),'time','a bear crawl is a distance or a time, not reps');
  is(bad,[]);
});

t('the gym stations of the rows found wrong',()=>{
  /* a bench press onto boards needs the bench press station; a lying pullover-fly a bench; a rear-foot-elevated
     split squat a bench for the back foot */
  is(stationNeed(byName('Board Press')),['barbell','benchpress']);
  is(stationNeed(byName('Around The World')),['dumbbell','bench']);
  ok(stationNeed(byName('Barbell Bulgarian Split Squat')).indexOf('bench')>=0,'Barbell Bulgarian Split Squat needs a bench');
});

t('the Garmin codes of the rows found wrong',()=>{
  const code=(c,n)=>n?[GX_CAT[c],GX_NAME[c][n]]:[GX_CAT[c]];
  /* by hand from the FIT profile: a sandbag "around the world" is not a dumbbell fly; a banded back extension is
     not the bench one; a burpee over a bar is total body, not a squat; battle ropes are their own category */
  is(GX_MAP.s_around_the_world,code('flye'));
  is(GX_MAP.s_back_extension,code('hyperextension'));
  is(GX_MAP.s_burpee_over_the_bar,code('totalBody','totalBodyBurpeeOverBar'));
  is(GX_MAP.s_battle_ropes,code('battleRope'));
  is(GX_MAP.s_bear_crawl,code('plank','bearCrawl'));
  is(GX_MAP.s_cable_rear_delt_row,code('row'));
  is(GX_MAP.s_bayesian_curl,code('curl','behindTheBackOneArmCableCurl'));
});

/* Wording that only a shared family text needs: it speaks of other movements or of a setup line elsewhere. */
const TEMPLATE=/as described in the setup|as the setup says|from the setup|as the movement requires|\(or [a-z ]+for [a-z]+ variants?\)|for jump variants|for the reverse variant|(^|\. )For [a-z -]+: /i;
const REWRITTEN=RANGE.filter(e=>MAN.rows[e.id].tech);

t('a rewritten card has technique of its own, in both languages',()=>{
  const bad=[];
  REWRITTEN.forEach(e=>{const d=EXD[e.id],en=exDetail(e.id,'en'),uk=exDetail(e.id,'uk');
    if(d[0]!=='none')bad.push(e.name+': still reads the family "'+d[0]+'"');
    if(en.steps.length<3)bad.push(e.name+': fewer than three steps');
    if(en.steps.length!==uk.steps.length||en.mistakes.length!==uk.mistakes.length)bad.push(e.name+': en and uk differ in length');
    if(en.mistakes.length<2||en.mistakes.length>3)bad.push(e.name+': mistakes '+en.mistakes.length);
    if(!!en.safety!==!!uk.safety)bad.push(e.name+': safety in one language');
    en.steps.concat(en.mistakes,[en.desc]).forEach(s=>{if(TEMPLATE.test(s))bad.push(e.name+': template wording "'+s.slice(0,50)+'"')});});
  is(bad,[]);
});

t('no step, mistake or description of a rewritten card is shown on any other card',()=>{
  const seen=new Map();
  const note=(s,who)=>{const k=s.toLowerCase().replace(/\s+/g,' ').trim();if(!seen.has(k))seen.set(k,new Set());seen.get(k).add(who)};
  Object.keys(EXD).forEach(id=>['en','uk'].forEach(l=>{const d=exDetail(id,l);
    d.steps.concat(d.setup,d.mistakes,[d.desc]).forEach(s=>note(s,id))}));
  const bad=[];
  REWRITTEN.forEach(e=>['en','uk'].forEach(l=>{const d=exDetail(e.id,l);
    d.steps.concat(d.mistakes,[d.desc]).forEach(s=>{const w=seen.get(s.toLowerCase().replace(/\s+/g,' ').trim());
      if(w.size>1)bad.push(e.name+' ('+l+') shares "'+s.slice(0,50)+'" with '+[...w].filter(x=>x!==e.id).join(','))})}));
  is(bad,[]);
});


console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
