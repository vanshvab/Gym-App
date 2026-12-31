/* A smart trainer follows the workout (Ivan, 28 Dec: «коли вийдемо на застосунок, щоб все було вже готово»): what is asked
   of it, how fast, what frees the pedals, what happens when it refuses, and what the seconds become in the record.

   The expected bytes and figures are worked out by hand from the Fitness Machine Service: control 00, power 05 + sint16,
   resistance 04, simulation 11 + wind, grade, rolling, drag, reset 01; answers 80 op result (1 done, 2 not supported,
   4 failed, 5 not permitted).

     node test/trainer.test.js                                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'domain/activities.js','domain/snow-runs.js','domain/act-merge.js','domain/sport-map.js','domain/endur-stats.js','domain/sport-modes.js','domain/cardio.js','domain/step-play.js','domain/thresholds.js','domain/train-load.js',
  'domain/workout-build.js','domain/ble.js','domain/ble-session.js','domain/ride-trace.js','domain/import-rides.js','domain/import-tracks.js','domain/gps-live.js','domain/trainer.js'];
function boot(){
  const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,DataView,ArrayBuffer,encodeURIComponent,decodeURIComponent,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n'), names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v},get REC(){return TRNREC},set REC(v){TRNREC=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', want '+y)}
const A=boot(), hex=b=>b?Buffer.from(b).toString('hex'):null, u8=h=>new Uint8Array(Buffer.from(h.replace(/ /g,''),'hex'));
const p=w=>{const b=Buffer.alloc(3);b[0]=5;b.writeInt16LE(w,1);return b.toString('hex')};
const RIDE={w:150,rpm:90}, STOP={w:0,rpm:0}, FREE='1100000000'+'2833';
const T0=Date.UTC(2026,11,28,9,0,0);
/* a trainer that is controlled already, and answers everything it is told */
function ready(can,range){const T=A.trnNew(can,range);is(hex(A.trnTick(T,{run:true,w:100},RIDE,T0)),'00');A.trnGot(T,{op:'control',ok:true,code:'ok'},T0);return T}
const ok=T=>{A.trnGot(T,{op:T.wait.op,ok:true,code:'ok'},0)};

t('what it can do and its range are read off its own bytes',()=>{
  /* features 0x00005083, settings 0x0000200C: resistance (bit 2), power (bit 3), simulation (bit 13) */
  is(A.bleFeat(u8('83 50 00 00 0c 20 00 00')),{res:true,power:true,sim:true});
  is(A.bleFeat(u8('83 50 00 00 04 00 00 00')),{res:true,power:false,sim:false});
  is(A.bleFeat(u8('83 50')),null);
  is(A.blePowerRange(u8('19 00 20 03 01 00')),{lo:25,hi:800});
  is([A.bleStatus(u8('ff')),A.bleStatus(u8('01')),A.bleStatus(u8('03 01')),A.bleStatus(u8('08 c8 00')),A.bleStatus(null)],['lost','reset','key','','']);
});
t('control is asked for first, and nothing else is sent until it answers',()=>{
  const T=A.trnNew({},{lo:0,hi:800});
  is(hex(A.trnTick(T,{run:true,w:200},RIDE,T0)),'00'); is(A.trnTick(T,{run:true,w:200},RIDE,T0+1000),null);
  A.trnGot(T,{op:'control',ok:true},T0+1100); is(hex(A.trnTick(T,{run:true,w:200},RIDE,T0+1100)),p(200));
});
t('from 100 to 260 W: 50 W a second at most; down to 100 at once',()=>{
  const T=ready(), at=[]; let n=T0+5000;
  const go=(w,s)=>{for(let i=0;i<s*4;i++,n+=250){const b=A.trnTick(T,{run:true,w:w},{w:100,rpm:90},n);if(b){at.push([n-T0-5000,hex(b)]);ok(T)}}};
  go(100,1); go(260,5); is(at,[[0,p(100)],[1000,p(150)],[2000,p(200)],[3000,p(250)],[4000,p(260)]]);
  at.length=0; go(100,1); is(at,[[6000,p(100)]]);
});
t('its own limits hold: 25 to 300 W',()=>{
  const T=ready({},{lo:25,hi:300}); is(hex(A.trnTick(T,{run:true,w:900},{w:280,rpm:90},T0+5000)),p(300)); ok(T);
  is(hex(A.trnTick(T,{run:true,w:10},{w:280,rpm:90},T0+7000)),p(25));
});
t('nobody pedalling: nothing is held to begin with, and after 3 seconds a held trainer lets go; it climbs again from what is ridden',()=>{
  const T=ready(); is(A.trnTick(T,{run:true,w:200},STOP,T0+1000),null,'at rest');
  is(hex(A.trnTick(T,{run:true,w:200},RIDE,T0+2000)),p(200)); ok(T);
  is(A.trnTick(T,{run:true,w:200},STOP,T0+3000),null); is(A.trnTick(T,{run:true,w:200},STOP,T0+5900),null,'2.9 s');
  is(hex(A.trnTick(T,{run:true,w:200},STOP,T0+6000)),FREE,'3 s'); ok(T);
  is(hex(A.trnTick(T,{run:true,w:200},{w:60,rpm:50},T0+8000)),p(110),'60 W ridden + 50');
});
t('a sensor that says nothing is not a person who stopped',()=>{
  const T=ready(); is(hex(A.trnTick(T,{run:true,w:100},{},T0+2000)),p(50)); ok(T);
  is(hex(A.trnTick(T,{run:true,w:100},{},T0+9000)),p(100)); ok(T); is(A.trnTick(T,{run:true,w:100},{},T0+20000),null);
});
t('a pause, a step without watts and the switch off free the pedals, once',()=>{
  for(const [D,erg] of [[{run:false,w:200},true],[{run:true,w:null},true],[{run:true,w:200},false]]){
    const T=ready(); is(hex(A.trnTick(T,{run:true,w:150},RIDE,T0+1000)),p(150)); ok(T); T.erg=erg;
    is(hex(A.trnTick(T,D,RIDE,T0+2000)),FREE); ok(T); is(A.trnTick(T,D,RIDE,T0+3000),null);
  }
});
t('the lightest it can be: a flat road, else the lowest resistance, else its lowest watts; one that does not work is followed by the next',()=>{
  const free=can=>{const T=ready(can,{lo:25,hi:800});A.trnTick(T,{run:true,w:150},RIDE,T0+1000);ok(T);return[T,hex(A.trnTick(T,{run:false,w:150},RIDE,T0+2000))]};
  is(free({sim:true,res:true})[1],FREE); is(free({sim:false,res:true})[1],'0400'); is(free({sim:false,res:false})[1],p(25));
  const [T]=free({sim:true,res:true}); A.trnGot(T,{op:'sim',ok:false,code:'unsupported'},T0); is(hex(A.trnTick(T,{run:false,w:150},RIDE,T0+2100)),'0400');
});
t('refused, silent, or unable to hold watts: it says which, and is left alone',()=>{
  let T=A.trnNew(); A.trnTick(T,{run:true,w:200},RIDE,T0); A.trnGot(T,A.bleReply(u8('80 00 05')),T0); is([T.ctl,T.why,A.trnTick(T,{run:true,w:200},RIDE,T0+9000)],['no','refused',null]);
  T=A.trnNew(); A.trnTick(T,{run:true,w:200},RIDE,T0); is(A.trnTick(T,{run:true,w:200},RIDE,T0+4900),null); A.trnTick(T,{run:true,w:200},RIDE,T0+5000); is([T.ctl,T.why],['no','silent']);
  T=ready(); A.trnTick(T,{run:true,w:200},RIDE,T0+1000); A.trnGot(T,A.bleReply(u8('80 05 02')),T0); is([T.ctl,T.why],['no','watts']);
});
t('it grants control and then never permits the watts: three times, not for ever',()=>{
  const T=A.trnNew(); let n=T0, sent=0;
  for(;n<T0+60000&&T.ctl!=='no';n+=500){const b=A.trnTick(T,{run:true,w:200},RIDE,n);if(!b)continue;if(T.wait.op==='control')A.trnGot(T,{op:'control',ok:true},n);else{sent++;A.trnGot(T,{op:'power',ok:false,code:'not-permitted'},n)}}
  is([sent,T.ctl,T.why],[3,'no','refused']);
});
t('control lost to another app: asked for again, and given up after the third time',()=>{
  const T=ready(); A.trnTick(T,{run:true,w:150},RIDE,T0+1000); ok(T);
  A.trnTold(T,'lost'); is(hex(A.trnTick(T,{run:true,w:150},RIDE,T0+2000)),'00'); ok(T); is(hex(A.trnTick(T,{run:true,w:150},RIDE,T0+3000)),p(150));
  A.trnTold(T,'lost'); A.trnTold(T,'lost'); is([T.ctl,T.why],['no','taken']);
});
t('gone in the middle and found again: control, then the same watts',()=>{
  const T=ready(); A.trnTick(T,{run:true,w:150},RIDE,T0+1000); ok(T); A.trnAgain(T);
  is(hex(A.trnTick(T,{run:true,w:150},RIDE,T0+9000)),'00'); ok(T); is(hex(A.trnTick(T,{run:true,w:150},RIDE,T0+9100)),p(150));
});
t('the end frees it and gives the control back, also when it had stopped answering',()=>{
  let T=ready(); A.trnTick(T,{run:true,w:150},RIDE,T0+1000); ok(T); T.end=1;
  is(hex(A.trnTick(T,{run:false},RIDE,T0+2000)),FREE); ok(T); is(hex(A.trnTick(T,{run:false},RIDE,T0+2100)),'01'); is(A.trnTick(T,{run:false},RIDE,T0+2200),null);
  T=ready(); A.trnTick(T,{run:true,w:150},RIDE,T0+1000); ok(T); A.trnNo(T,'silent'); T.end=1; is(hex(A.trnTick(T,{run:false},RIDE,T0+2000)),FREE);
});
t('the watts of the step: a range by its middle, a climb by the second, the load moves it, a pulse has none',()=>{
  A.ST=A.blank(); A.thrSet('power','bike',250,'2026-01-01');
  const S=tgt=>({s:{k:'work',dur:{t:'time',v:600},tgt:tgt}}), W=(tgt,sec,load,sport)=>A.trnWatts({x:{sport:sport||'bike',date:'2026-12-28'},flat:[S(tgt)],pos:{i:0,sec:sec},load:load||100});
  is(W({m:'power',lo:95,hi:105},0),250); is(W({m:'power',lo:95,hi:105},0,110),275); is(W({m:'hr',lo:80,hi:90},0),null); is(W(null,0),null);
  is(W({m:'power',lo:107,hi:150},0),268,'zone 5 has no top: its lower edge, 107 % of 250');
  is(W({m:'power',lo:95,hi:105},0,100,'run'),null); is(A.trnWatts({x:{sport:'bike',date:'2026-12-28'},flat:[],pos:{i:0,sec:0,end:true},load:100}),null);
  is([0,300,600].map(s=>W({m:'power',lo:50,hi:70,ramp:'up'},s)),[0,300,600].map(s=>Math.round(125+50*s/600)),'50 to 70 % of 250 W');
});
t('one figure out of several devices: watts from the power meter, cadence from its own sensor; 3 seconds later they are none',()=>{
  const L=A.trnLiveNew();
  /* Indoor Bike Data, flags 0x0044: speed 30.00, cadence 90 (½ units), power 200 */
  A.trnRead(L,'t','ftms',u8('44 00 b8 0b b4 00 c8 00'),T0); A.trnRead(L,'p','power',u8('00 00 d2 00'),T0);
  A.trnRead(L,'c','csc',u8('02 0a 00 00 04'),T0-1000); A.trnRead(L,'c','csc',u8('02 0c 00 00 08'),T0);      // 2 turns in 1 s → 120
  A.trnRead(L,'h','hr',u8('00 8c'),T0);
  is(A.trnNow(L,T0+3000),{dev:'p',by:{w:'p',rpm:'c',hr:'h',kmh:'t'},w:210,rpm:120,hr:140,kmh:30}); is(A.trnNow(L,T0+3001),{dev:'',by:{},w:null,rpm:null,hr:null,kmh:null});
  is([A.trnNow(L,T0,{w:'ftms'}).w,A.trnNow(L,T0,{w:'hr'}).w,A.trnNow(L,T0,{rpm:'ftms'}).rpm],[200,210,90],'chosen by the person; a kind that has no watts is no choice');
  is([A.trnOf(L,'t',T0),A.trnOf(L,'h',T0),A.trnOf(L,'h',T0+4000)],[{w:200,rpm:90,kmh:30},{hr:140},{}],'what each one says');
  /* the same turn told again and again: the legs have stopped */
  A.trnRead(L,'c','csc',u8('02 0c 00 00 08'),T0+3000); is(A.trnNow(L,T0+3000).rpm,0);
});
t('a treadmill and a rower are read, never driven: speed, incline, the way, strokes, watts, pulse',()=>{
  const L=A.trnLiveNew();
  /* Treadmill Data (flags 0x059C): 10.5 km/h, 2345 m, 4.5 %, 12.3 m up, 150 kcal, 152 bpm, 805 s (worked out in test/ble.test.js) */
  is(A.trnRead(L,'tm','ftms',u8('9c 05 1a 04 29 09 00 2d 00 1a 00 7b 00 00 00 96 00 58 02 0a 98 25 03'),T0,null,'tread'),true);
  is(A.trnNow(L,T0+1000),{dev:'tm',by:{hr:'tm',kmh:'tm',dist:'tm',incl:'tm',up:'tm',kcal:'tm',sec:'tm'},w:null,rpm:null,hr:152,kmh:10.5,dist:2345,incl:4.5,up:12.3,kcal:150,sec:805});
  is(A.trnNow(L,T0+3001),{dev:'',by:{},w:null,rpm:null,hr:null,kmh:null},'3 s later: nothing, and no empty gym figures');
  /* a trainer beside it stays the trainer: the treadmill's figures never take the place of the bike's */
  A.trnRead(L,'t','ftms',u8('44 00 b8 0b b4 00 c8 00'),T0+1000,null,'bike'); is([A.trnNow(L,T0+1000).kmh,A.trnNow(L,T0+1000).by.kmh,A.trnNow(L,T0+1000).incl],[30,'t',4.5]);
  /* the same bytes read as a bike's would be another machine: a bike is read as it always was */
  const K=A.trnLiveNew(); A.trnRead(K,'t','ftms',u8('44 00 b8 0b b4 00 c8 00'),T0,null,'bike'); is(A.trnNow(K,T0).w,200);
  /* Rower Data (flags 0x0B2C): 28 a minute, 312 strokes, 1500 m, 1:55 a 500 m, 230 W, 98 kcal, 161 bpm, 360 s; the pedals' own power meter would still go first */
  const R=A.trnLiveNew(); A.trnRead(R,'r','ftms',u8('2c 0b 38 38 01 dc 05 00 73 00 e6 00 62 00 00 00 00 a1 68 01'),T0,null,'row');
  const o=A.trnNow(R,T0); is([o.w,o.spm,o.n,o.dist,o.pace,o.hr,o.sec,o.by.w],[230,28,312,1500,115,161,360,'r']);
  is(A.trnRead(R,'r','ftms',u8('2c 0b 38'),T0,null,'row'),false,'a short packet is no reading');
});
t('a Concept2 PM5 is told apart by its own UUIDs, read by its four notifications, and says which machine it sits on',()=>{
  const C=n=>'ce06'+n+'-43e5-11e4-916c-0800200c9a66';
  is(A.trnKinds([C('0010'),C('0020'),C('0030'),'00001826-0000-1000-8000-00805f9b34fb','00001800-0000-1000-8000-00805f9b34fb']),['c2','ftms']);
  is(A.trnKinds([C('0000')]),['c2'],'as it is found'); is(A.trnKinds(['ce060030-0000-1000-8000-00805f9b34fb']),[],'only in Concept2\'s base');
  const L=A.trnLiveNew(), el='06 31 00';
  /* 0x0031: 512.3 m · 0x0032: 14.4 km/h, 26 a minute, a strap at 155, 2:05 a 500 m, a ski machine (128) · 0x0033: 37 kcal · 0x0036: 212 W, 54 strokes
     (the same vectors as test/ble.test.js) */
  is(A.trnRead(L,'pm','c2.0031',u8(el+' 03 14 00 01 ff 01 01 02 00 00 00 00 00 00 00 78'),T0),true);
  A.trnRead(L,'pm','c2.0032',u8(el+' a0 0f 1a 9b d4 30 d4 30 00 00 00 00 00 80'),T0);
  A.trnRead(L,'pm','c2.0033',u8(el+' 00 b4 00 25 00 00 00 00 00 00 00 00 00 00 00 00 00'),T0);
  A.trnRead(L,'pm','c2.0036',u8(el+' d4 00 84 03 36 00 00 00 00 00 00 00 00 00 00'),T0);
  const o=A.trnNow(L,T0); is([o.w,o.hr,o.kmh,o.dist,o.spm,o.pace,o.kcal,o.n,o.sec,o.by.w,L.fm.pm],[212,155,14.4,512.3,26,125,37,54,125.5,'pm','ski']);
  is(A.trnRead(L,'pm','c2.0036',u8(el+' d4'),T0),false,'a short one is no reading');
});
t('a speed sensor: 700 × 28, 5 turns in a second',()=>{
  const L=A.trnLiveNew(); A.trnRead(L,'c','csc',u8('01 00 00 00 00 00 00'),T0,2.136); A.trnRead(L,'c','csc',u8('01 05 00 00 00 00 04'),T0+1000,2.136);
  is(Math.round(A.trnNow(L,T0+1000).kmh*100)/100,38.45,'5 × 2.136 × 3.6');
});
/* ---------- the record ---------- */
const run=(sec,k)=>({k:'bike',t0:T0,t1:T0+sec*1000,tp:0,c:{k:k||'bike',s0:T0}});
function ride(sec,f){A.ST=A.blank();A.REC=null;const r=run(sec);for(let i=0;i<sec;i++)A.trnRecAdd(r,i*1000,Object.assign({dev:'Trainer',w:null,rpm:null,hr:null,kmh:null},f(i)),i<sec/2?0:1);return r}
t('20 minutes at 150 W and 20 at 250: the average, the best 20 minutes, a lap a step, and the load of a file',()=>{
  const r=ride(2400,i=>({w:i<1200?150:250,rpm:90,hr:i<1200?130:150,kmh:36})), a=A.cardioRecord(r,{},'');
  is([a.type,a.source,a.dev,a.pw,a.cad,a.hr,a.hrMax,a.dur],['spin','file','Trainer',200,90,140,150,40]);
  is(a.best['1200'],250); is(a.laps.map(l=>[l.s,l.pw,l.hr,l.cad]),[[1200,150,130,90],[1200,250,150,90]]);
  is([a.ext,a.mach],['file:'+T0/1000,'bike']); is(A.trnMeans(r).km,24,'36 km/h for 40 min');
  const np=Math.pow((Math.pow(150,4)+Math.pow(250,4))/2,.25); if(Math.abs(a.np-np)>1)throw new Error('np '+a.np+' of '+np);
  A.thrSet('power','bike',250,'2026-01-01'); const want=40/60*Math.pow(np/250,2)*100; if(Math.abs(A.loadOfAct(a).load-want)>1)throw new Error('load '+A.loadOfAct(a).load+' of '+want);
});
t('a pulse typed by the person stays, and zones that were not of it do not',()=>{
  const r=ride(1200,()=>({w:150,hr:130})), a=A.cardioRecord(r,{hr:155},''); is([a.hr,a.zones,a.pw],[155,undefined,150]);
});
t('the trainer was away for 5 minutes: a hole, not zeros; a strap there half the time is no average for the field',()=>{
  const r=ride(1200,i=>i<300||i>=600?{w:200,hr:i<500?140:null}:{}), a=A.cardioRecord(r,{},''); is(a.pw,200); is(A.trnMeans(r).hr,0);
});
t('a ride of 24 seconds was kept, and its energy counted, as a whole minute',()=>{
  is(A.cardioRecord(ride(24,()=>({w:150})),{},'').dur,.4); is(A.cardioRecord(ride(90,()=>({w:150})),{},'').dur,1.5)});
t('coasting is a zero, not a hole',()=>{is(A.cardioRecord(ride(1200,i=>({w:i%2?200:0,rpm:i%2?90:0})),{},'').pw,100)});
t('nothing connected: the record is the one it always was',()=>{A.REC=null;A.ST=A.blank();const a=A.cardioRecord(run(1200),{hr:140},'');is([a.source,a.ext,a.pw,a.hr],['manual',undefined,undefined,140])});
t('the page was thrown away in the middle: what was kept and what came after are one ride',()=>{
  const r=ride(100,()=>({w:100})), old=JSON.parse(JSON.stringify(A.REC)); A.REC=null;
  for(let i=95;i<200;i++)A.trnRecAdd(r,i*1000,{w:200},0); A.trnRecJoin(old);
  is([A.REC.s.length,A.REC.s[99][1],A.REC.s[100],A.REC.s[199][0]],[200,100,[100,200,-1,-1,-1,0,null,null,null],199]);
});
t('the watch has the ride already: it keeps its own and gets the watts',()=>{
  const r=ride(1200,()=>({w:180,rpm:85,hr:141})), w={id:'g',type:'spin',date:'2026-12-28',t:'10:00',dur:20,hr:139,kcal:210,source:'garmin',ext:'garmin:1',zones:[0,0,1200,0,0]};
  is(A.trnFillWatch(w,r),true); is([w.hr,w.kcal,w.pw,w.cad,w.zones,w.srcs],[139,210,180,85,[0,0,1200,0,0],[{ext:'file:'+T0/1000,app:'Trainer'}]]); is(A.trnFillWatch(w,r),false,'twice');
});
t('the same ride comes from the watch an hour later: it is one workout, not two',()=>{
  const a=A.cardioRecord(ride(2400,()=>({w:180,hr:141})),{},''), d=new Date(T0+60000), hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  is(A.actSame(a,{type:'spin',date:a.date,t:hm,dur:41,source:'garmin',ext:'garmin:9'}),'same');
});
t('a ride on the phone\'s GPS alone is recorded, its way and its climb go into the record, and a page opened again in the middle takes nothing off them',()=>{
  const r={k:'cardio',t0:T0,c:{k:'ride',at:'out'}}, on=(i,m,alt,up)=>A.trnRecAdd(r,i*1000,{w:null,rpm:null,hr:null,kmh:36,m:m,alt:alt,up:up},null);
  A.REC=null; for(let i=1;i<=300;i++)on(i,i*10,-2,0);                                      // 3 km at 36 km/h, under the sea
  is(A.REC.s[0],[1,-1,-1,-1,36,-1,10,-2,0]);
  const kept=JSON.parse(JSON.stringify({v:1,id:A.REC.id,dev:'',s:A.REC.s})); A.REC=null;
  for(let i=311;i<=320;i++)on(i,(i-310)*10,8,0); A.trnRecJoin(kept); for(let i=321;i<=610;i++)on(i,(i-310)*10,20,12);
  const l=A.REC.s; is([l[l.length-1][6],l[l.length-1][8],l.every((x,i)=>!i||x[6]>=l[i-1][6])],[6000,12,true],'3000 m before, 3000 m after');
  const x=A.trnSum(Object.assign({},r,{t1:T0+610000}),'bike','cycling'); is([x.dist,x.elev],[6,12]);
  on(611,4,20,0); is([l[l.length-1][6],l[l.length-1][8]],[6004,12],'the phone counts from nothing again on the same page');
  A.REC=null;
});
t('the word for a device: linked is not enough, only readings are',()=>{
  is([['on',true,true,true],['on',false,true,true],['away',false,false,true],['busy',false,false,true],['away',false,true,true],['away',false,true,false],['odd',false,false,true]].map(x=>A.trnStOf(...x)),
    ['on','mute','seek','seek','lost','away','odd']);
});
/* Power match. The ratio learnt is the trainer's watts over the pedals', averaged with weight 1/n up to n = 30, then 1/30. */
t('power match: 30 seconds of trainer 220 W on pedals 200 W teach 1.1; 250 W on the pedals is 275 asked of the trainer',()=>{
  const M=A.trnMatchNew('K|P'); for(let s=0;s<30;s++)A.trnMatchAdd(M,220,200,s);
  is([Math.round(M.k*1e6)/1e6,M.n,A.trnMatched(M,250)],[1.1,30,275]);
});
t('power match: under 10 seconds learnt the target goes as it is; no target stays none',()=>{
  const M=A.trnMatchNew('K|P'); for(let s=0;s<9;s++)A.trnMatchAdd(M,220,200,s);
  is([A.trnMatched(M,250),A.trnMatched(M,null),A.trnMatched(null,250)],[250,null,250]);
  A.trnMatchAdd(M,220,200,9); is(A.trnMatched(M,250),275);
});
t('power match: a second counts once; coasting under 50 W and a ratio past 0.8–1.25 (a meter gone wrong) teach nothing',()=>{
  const M=A.trnMatchNew('K|P');
  A.trnMatchAdd(M,220,200,1); A.trnMatchAdd(M,220,200,1); is(M.n,1,'the same second');
  A.trnMatchAdd(M,40,30,2); A.trnMatchAdd(M,300,200,3); A.trnMatchAdd(M,150,200,4); is([M.n,Math.round(M.k*1e6)/1e6],[1,1.1]);
});
t('power match: when the meters come to agree, the old ratio is forgotten at 1/30 a second',()=>{
  /* 30 s at 1.1, then 30 s at 1.0: k = 1 + 0.1 × (29/30)^30 = 1 + 0.1 × 0.36166 = 1.036166 */
  const M=A.trnMatchNew('K|P'); for(let s=0;s<30;s++)A.trnMatchAdd(M,220,200,s); for(let s=30;s<60;s++)A.trnMatchAdd(M,200,200,s);
  if(Math.abs(M.k-(1+0.1*Math.pow(29/30,30)))>1e-9)throw new Error('k '+M.k);
  if(Math.abs(M.k-1.036166)>1e-5)throw new Error('k by hand '+M.k);
});
t('power match: only when the watts shown are a power meter\'s and the trainer speaks for itself now',()=>{
  const now=T0, L={w:{power:{v:200,at:now,dev:'P'},ftms:{v:220,at:now,dev:'K'}}};
  is(A.trnMatchOf(L,'K',now,{}),{tw:220,pw:200,pair:'K|P'});
  is(A.trnMatchOf(L,'K',now,{w:'ftms'}),null,'the trainer chosen for the watts');
  is(A.trnMatchOf(L,'',now,{}),null,'no trainer');
  is(A.trnMatchOf({w:{ftms:L.w.ftms}},'K',now,{}),null,'no pedals');
  is(A.trnMatchOf({w:{power:L.w.power,ftms:{v:220,at:now-4000,dev:'K'}}},'K',now,{}),null,'the trainer silent for 4 s');
});
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
