/* The voice coach on runs and rides (domain/voice-cues.js, ui/voice-say.js; docs/team/specs/voice-coach.md).
   Ivan, 29 Dec 2026: «Ой, давай зробимо. Постав його як план, і щоб не забулося і не загубилося.»

   The split is checked against a real run (test/fixtures/rides/run.tcx.gz, a Garmin watch, auto-lap every mile): replayed
   point by point, the voice must call each mile when the watch itself closed its lap, and say the pace worked out by hand
   from the watch's own lap time (608.47 s over 1 609.344 m = 378.1 s/km → "6 18"; 714.80 s → 444.2 s/km → "7 24").
   The one voice is checked with a speechSynthesis that behaves like the browser's: one sentence at a time, cancel() ends the
   one being said with an error, and the next starts only on its end.

     node test/voice-cues.test.js                                                                                  */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
const T=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};

/* the browser's speech, as it behaves: a queue of one being spoken, cancel() errors the current one */
function mockSpeech(){
  const S={said:[],now:null,clock:0,timers:[]};
  S.tick=ms=>{S.clock+=ms;const due=S.timers.filter(x=>x.at<=S.clock);S.timers=S.timers.filter(x=>x.at>S.clock);due.forEach(x=>x.f())};
  S.speechSynthesis={
    speak(u){if(S.now)throw new Error('the page spoke over a sentence still being said');S.now=u;S.said.push(u.text)},
    cancel(){const u=S.now;S.now=null;if(u&&u.onerror)u.onerror({error:'interrupted'})}
  };
  S.finish=()=>{const u=S.now;S.now=null;if(u&&u.onend)u.onend({})};
  return S;
}
function boot(lang){
  const S=mockSpeech();
  const ctx={console,Math,JSON,Object,Array,String,Number,RegExp,Intl,Promise,isNaN,isFinite,
    ST:{settings:{lang:lang}},navigator:{languages:[lang]},speechSynthesis:S.speechSynthesis,
    SpeechSynthesisUtterance:function(x){this.text=x},Date:{now:()=>S.clock},
    setTimeout:(f,ms)=>{const id=S.timers.length+1;S.timers.push({id:id,f:f,at:S.clock+ms});return id},clearTimeout:id=>{S.timers=S.timers.filter(x=>x.id!==id)}};
  ctx.globalThis=ctx; vm.createContext(ctx);
  ['core/lang.js','data/strings/voice.js','domain/voice-cues.js','ui/voice-say.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f}));
  vm.runInContext('globalThis.__v={voiceStep,voiceSplitOf,voicePaceParts,voiceText,voiceSay,voiceHush,VSAYQ,t};',ctx);
  return{v:ctx.__v,S:S};
}

/* ---------- the real run ---------- */
const tcx=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','rides','run.tcx.gz'))).toString();
const pts=[...tcx.matchAll(/<Trackpoint>[\s\S]*?<Time>([^<]+)<\/Time>[\s\S]*?<DistanceMeters>([^<]+)<\/DistanceMeters>[\s\S]*?(?:<Value>(\d+)<\/Value>)?[\s\S]*?<\/Trackpoint>/g)];
const t0=Date.parse(pts[0][1]);
const snaps=pts.map(p=>({t:(Date.parse(p[1])-t0)/1000,m:+p[2],hr:p[3]?+p[3]:0,state:'go'}));
const laps=[...tcx.matchAll(/<Lap StartTime="[^"]+">\s*<TotalTimeSeconds>([^<]+)<\/TotalTimeSeconds>\s*<DistanceMeters>([^<]+)</g)].map(x=>({s:+x[1],m:+x[2]}));
const MILE=1609.344;

function replay(v,o){
  let mem=null; const out=[];
  snaps.forEach(s=>{const r=v.voiceStep(mem,s,o);mem=r.mem;r.cues.forEach(c=>out.push({at:s.t,c:c}))});
  return out;
}

T('the fixture is what the README says: a Garmin run with mile laps',()=>{
  ok(snaps.length>300,'points '+snaps.length); is(laps.length,3); ok(Math.abs(laps[0].m-MILE)<0.01&&Math.abs(laps[1].m-MILE)<0.01,'mile laps');
});

T('a mile is said when the watch closed its own lap, within 3 s',()=>{
  const {v}=boot('en'); const said=replay(v,{mode:'run',every:{m:MILE},say:{},events:false}).filter(x=>x.c.k==='split');
  is(said.length,2,'two whole miles in 4.69 km');
  const want=[laps[0].s,laps[0].s+laps[1].s];
  said.forEach((x,i)=>{const at=x.c.p.h*3600+x.c.p.min*60+x.c.p.sec;ok(Math.abs(at-want[i])<=3,'mile '+(i+1)+' at '+at+' s, watch '+want[i])});
});

T('the mile pace is the watch lap time over the distance, said as minutes and seconds',()=>{
  const {v}=boot('en'); const said=replay(v,{mode:'run',every:{m:MILE},say:{},events:false}).filter(x=>x.c.k==='split');
  const want=[378,444];   // by hand: 608.47/1.609344, 714.80/1.609344
  said.forEach((x,i)=>{const s=x.c.p.pm*60+x.c.p.ps;ok(Math.abs(s-want[i])<=2,'pace '+s+' want '+want[i])});
});

T('every kilometre of the run is called once, in order, never twice',()=>{
  const {v}=boot('en'); const n=replay(v,{mode:'run',every:{m:1000},say:{},events:false}).filter(x=>x.c.k==='split').map(x=>x.c.p.n);
  is(n,[1,2,3,4],'4.686 km');
});

T('a split in English, as it is said',()=>{
  const {v}=boot('en');
  is(v.voiceText({k:'split',parts:['split','time','hr'],p:{n:3,pm:5,ps:42,h:0,min:17,sec:6,hr:152}}),
    'Kilometre 3. 5 42 per kilometre. Time: 17 minutes 6 seconds. Heart rate 152.');
  is(v.voiceText({k:'split',parts:['split'],p:{n:1,pm:6,ps:5}}),'Kilometre 1. 6 05 per kilometre.','seconds under 10 keep their nought');
});

T('a split in Ukrainian takes the right plural forms',()=>{
  const {v}=boot('uk');
  is(v.voiceText({k:'split',parts:['split','time'],p:{n:2,pm:5,ps:42,h:0,min:21,sec:1}}),'Кілометр 2. 5 42 на кілометр. Час: 21 хвилина 1 секунда.');
  is(v.voiceText({k:'split',parts:['split','time'],p:{n:2,pm:5,ps:42,h:0,min:23,sec:44}}),'Кілометр 2. 5 42 на кілометр. Час: 23 хвилини 44 секунди.');
  is(v.voiceText({k:'split',parts:['splitRide','time'],p:{n:4,km:20,kmh:25,h:1,min:5,sec:0}}),'20 кілометрів. 25 кілометрів на годину. Час: 1 година 5 хвилин.');
});

T('a ride says its speed over the split, not a pace',()=>{
  const {v}=boot('en'); let mem=null, c=[];
  /* 5 km in 10 min 42 s, as a steady ride would: 5000 m / 642 s × 3.6 = 28.04 km/h */
  const beats=[]; for(let t=0;t<=650;t+=5)beats.push([t,t*5000/642]);
  beats.forEach(([t,m])=>{const r=v.voiceStep(mem,{t:t,m:m,state:'go'},{mode:'ride',every:{m:5000},say:{}});mem=r.mem;c=c.concat(r.cues)});
  is(c.length,1); is(c[0].p.kmh,28); is(v.voiceText(c[0]),'5 kilometres. 28 kilometres an hour. Time: 10 minutes 42 seconds.');
});

T('a jump of the GPS signal is not a kilometre',()=>{
  const {v}=boot('en'); let mem=null, c=[];
  [[0,0],[5,10],[10,1200],[15,1215]].forEach(([t,m])=>{const r=v.voiceStep(mem,{t:t,m:m,state:'go'},{mode:'run',every:{m:1000},say:{}});mem=r.mem;c=c.concat(r.cues)});
  is(c.filter(x=>x.k==='split').length,0);
});

T('nothing is said while paused; resume is',()=>{
  const {v}=boot('en'); let mem=null, c=[];
  [[0,0,'go'],[100,400,'go'],[100,400,'auto'],[100,1100,'auto'],[105,1120,'go']].forEach(([t,m,st])=>{const r=v.voiceStep(mem,{t:t,m:m,state:st},{mode:'run',every:{m:1000},say:{},events:true});mem=r.mem;c=c.concat(r.cues)});
  is(c.map(x=>x.key),['voice.start','voice.autoPause','voice.resume']);
});

/* ---------- a planned workout ---------- */
function workout(v,o){
  /* 2 × (400 m at 4:20–4:30 /km, 90 s easy); the snapshot as the recording screen hands it in each second */
  const steps=[{id:'a1',i:1,n:2,work:true,len:{m:400},lo:260,hi:270,unit:'pace',dur:104},{id:'r1',work:false,len:{s:90},dur:90},
               {id:'a2',i:2,n:2,work:true,len:{m:400},lo:260,hi:270,unit:'pace',dur:104,last:true}];
  let mem=null, t=0, out=[];
  steps.forEach((st,k)=>{for(let x=0;x<st.dur;x++,t++){
    const pace=o.pace?o.pace(st,x):265, next=steps[k+1];
    const r=v.voiceStep(mem,{t:t,m:t*3.8,state:'go',step:Object.assign({},st,{left:st.dur-x}),next:next?{work:next.work,len:next.len,lo:next.lo,hi:next.hi,unit:next.unit}:null,now:{pace:pace}},
      {mode:'run',every:{m:1e9},steps:true,alerts:true,say:{}});
    mem=r.mem; r.cues.forEach(c=>out.push({t:t,c:c}));
  }});
  return out;
}
T('each step is said at its start, and the next one 10 s before the end',()=>{
  const {v}=boot('en'); const s=workout(v,{}).map(x=>[x.t,v.voiceText(x.c)]);
  is(s,[[0,'Interval 1 of 2. 400 metres. Target 4 20 to 4 30 per kilometre.'],
        [94,'10 seconds. Next: 1 minute 30 seconds easy.'],
        [104,'Recovery. 1 minute 30 seconds easy.'],
        [184,'10 seconds. Next: interval, 400 metres. Target 4 20 to 4 30 per kilometre.'],
        [194,'Last interval. 400 metres. Target 4 20 to 4 30 per kilometre.']]);
});
T('too fast is said after 15 s out of range, not in the first 30 s of the step, and not again within 60 s',()=>{
  const {v}=boot('en'); const a=workout(v,{pace:(st,x)=>st.work?240:400}).filter(x=>x.c.k==='alert');
  /* out of range from the first second; quiet until 30 s; then 15 s in a row → 45 s. The rest step is never judged.
     The second interval starts at 194 s: 194+30+15 = 239 s. */
  is(a.map(x=>[x.t,x.c.key]),[[45,'voice.fast'],[239,'voice.fast']]);
  is(v.voiceText(a[0].c),'A bit fast. Target 4 20 to 4 30 per kilometre.');
});
T('back in range resets the count of seconds out of it',()=>{
  const {v}=boot('en'); const a=workout(v,{pace:(st,x)=>st.work&&(x<40||x>=50&&x<60)?240:265}).filter(x=>x.c.k==='alert');
  is(a.length,0,'10 s out, 10 s in, 10 s out: never 15 in a row');
});

/* ---------- the one voice ---------- */
T('a turn cuts off a split being said; the split is not said again',()=>{
  const {v,S}=boot('en');
  v.voiceSay('Kilometre 3.',{prio:4,kind:'split'}); is(S.said,['Kilometre 3.']);
  v.voiceSay('Turn left onto Storgata.',{prio:1,kind:'turn'});
  is(S.said,['Kilometre 3.','Turn left onto Storgata.']); S.finish(); is(S.now,null);
});
T('two cues due together: the higher first, the other after it ends',()=>{
  const {v,S}=boot('en');
  v.voiceSay('Ten seconds. Next: 2 minutes easy.',{prio:2,kind:'step'});
  v.voiceSay('Kilometre 4.',{prio:4,kind:'split'});
  v.voiceSay('A bit fast.',{prio:3,kind:'alert'});
  is(S.said,['Ten seconds. Next: 2 minutes easy.']); S.finish(); is(S.said[1],'A bit fast.'); S.finish(); is(S.said[2],'Kilometre 4.');
});
T('a newer sentence of the same kind replaces the one still waiting (the turn at 30 m over the one at 200 m)',()=>{
  const {v,S}=boot('en');
  v.voiceSay('Kilometre 5.',{prio:1,kind:'x'});
  v.voiceSay('In 200 metres, turn right.',{prio:2,kind:'turn'}); v.voiceSay('Turn right.',{prio:2,kind:'turn'});
  S.finish(); is(S.said,['Kilometre 5.','Turn right.']);
});
T('a sentence that waited longer than 5 s is dropped, not said late',()=>{
  const {v,S}=boot('en');
  v.voiceSay('Turn left.',{prio:1,kind:'turn'}); v.voiceSay('Kilometre 6.',{prio:4,kind:'split'});
  S.clock=6000; S.finish(); is(S.said,['Turn left.']); is(S.now,null);
});
T('hush empties the queue and stops the voice',()=>{
  const {v,S}=boot('en');
  v.voiceSay('One.',{prio:3}); v.voiceSay('Two.',{prio:4}); v.voiceHush(); is(S.now,null); S.finish(); is(S.said,['One.']);
});

T('a sentence whose end never comes (iOS after an interruption) does not stop the voice for good',()=>{
  const {v,S}=boot('en');
  v.voiceSay('In 200 metres, turn left onto Storgata.',{prio:1,kind:'turn'}); v.voiceSay('Kilometre 7.',{prio:4,kind:'split'});
  /* no onend: 2 s + 39 characters × 120 ms = 6.68 s later the next one goes, the split now stale is dropped */
  S.now=null; S.tick(6000); is(S.said.length,1); v.voiceSay('Turn left.',{prio:1,kind:'turn'}); S.tick(700); is(S.said,['In 200 metres, turn left onto Storgata.','Turn left.']);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
