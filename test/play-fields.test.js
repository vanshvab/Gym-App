/* The figures of a running workout: what each is worth, whether it is in the target, and the person's own choice of them (Ivan,
   28 Dec: «не видно ні пульсу, нічого. Тобто немає кастомізації, як можна налаштувати цей екран»).
   The readings are written here second by second and every expected value is worked out by hand from them.

     node test/play-fields.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/view.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/sport-modes.js','domain/cardio.js','domain/step-play.js','domain/ble-session.js','domain/snow-runs.js','domain/import-tracks.js','domain/gps-live.js','domain/play-fields.js','data/api.js','data/sync.js'];
let NOW=new Date(2026,11,28,10,22,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,encodeURIComponent,decodeURIComponent,navigator:{languages:['en-US']},RegExp,Promise,isNaN,parseFloat,parseInt,setTimeout:()=>0,clearTimeout(){},fetch:()=>Promise.reject(),
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},
  render(){},toast(){},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};

/* 200 W threshold, a maximum of 200 beats, 80 kg. Ten seconds easy, then a step of a minute at 90–100 %: 180–200 W. */
const S=(k,sec,tgt,x)=>Object.assign({k,dur:{t:'time',v:sec},tgt:tgt||null},x), W=(lo,hi,x)=>Object.assign({m:'power',lo,hi},x);
function start(steps,k,sport){
  A.ST=A.blank();A.ST.activities=[];A.ST.sessions=[];A.ST.profile.bw=[{date:A.today(),kg:80}];
  A.thrSet('power','bike',200);A.thrSet('max','all',200);A.thrSet('pace','run',4);
  const e=steps&&A.calPut({date:A.today()},{id:'w1',name:'',sport:sport||'bike',steps:A.stwIds(steps)}); A.cardioStart(k||'bike',e?{plan:e.id}:{});
}
/* rows from [w, rpm, hr, kmh] a second, null for a second in which every sensor was lost */
const rows=l=>l.map((x,i)=>x&&[i,...x.map(v=>v==null?-1:v),0]).filter(Boolean);
const at_=(l,sec,live)=>{NOW=A.smoRun().t0+sec*1000;const last=l[l.length-1]||[];return A.plfSrc(A.smoRun(),A.plrNow(),live===undefined?{w:last[0],rpm:last[1],hr:last[2],kmh:last[3]}:live,rows(l))};
const v=(id,s)=>{const r=A.plfVal(id,s);return typeof r.v==='number'?Math.round(r.v*100)/100:r.v};
const EASY=Array(10).fill([100,80,120,30]), HARD=[[160,90,140,36],[0,0,144,36],[230,96,150,36],[210,96,160,36]];
const TWO=[S('warm',10),S('work',60,W(90,100),{cad:{lo:85,hi:100}}),S('cool',30)];

t('now, over 3 and 10 seconds, over this step, over all, the highest',()=>{
  start(TWO); const s=at_(EASY.concat(HARD),13.5);
  is(v('w',s),210); is(v('w3',s),146.67,'(0 + 230 + 210) / 3'); is(v('w10',s),120,'(6 × 100 + 600) / 10'); is(v('wStep',s),150,'600 / 4, standing legs are 0 W');
  is(v('wAvg',s),114.29,'1600 / 14'); is(v('wMax',s),230); is(v('wThr',s),73.33); is(v('wKg',s),1.83);
  is(v('rpmStep',s),94,'(90 + 96 + 96) / 3: standing legs have no cadence'); is(v('hrStep',s),148.5,'594 / 4'); is(v('hrAvg',s),128.14,'1794 / 14'); is(v('hrMax',s),160); is(v('hrPct',s),80);
});
t('time, what is left and what comes next',()=>{
  start(TWO); const s=at_(EASY.concat(HARD),13.5); is([v('tAll',s),v('tStep',s),v('tLeft',s),A.plfVal('next',s).v.k],[13.5,3.5,86.5,'cool']);
});
t('distance and pace out of the speed: 10 s at 30 and 4 s at 36 km/h are 123 m; 36 km/h is 1:40 a kilometre, in the water 10 s per 100 m',()=>{
  start(TWO); let s=at_(EASY.concat(HARD),13.5); is(Math.round(A.plfVal('dist',s).v*1000),123); is(Math.round(A.plfVal('distStep',s).v*1000),40); is(v('pace',s),100);
  start(null,'pool'); s=at_(HARD,3.5); is(v('pace',s),10); start(null,'treadmill'); is(A.plfVal('pace',at_([[null,null,130,0]],0.5)).v,null,'standing still has no pace');
});
t('a sensor lost: its seconds are left out of the average and its figure is empty, not the last one and not 0',()=>{
  start(TWO); const s=at_(EASY.concat([[200,90,150,36],null,null,[100,90,null,36]]),13.5,{w:null,rpm:null,hr:null,kmh:null});
  is([v('w',s),v('w3',s),v('hr',s),v('pace',s)],[null,null,null,null]); is(v('wStep',s),150); is(v('hrStep',s),150);
  is(A.plfTiles('bike','main',s,true).map(x=>x.st),['lost','lost','lost','lost']);
});
t('gone back to, the step is averaged afresh; past the plan there is no step',()=>{
  start(TWO); at_(EASY.concat(HARD),13.5); A.plrHop(-1); let s=at_(EASY.concat(HARD,[[190,90,150,36],[194,90,150,36]]),15.5); is(v('wStep',s),192);
  for(let i=0;i<2;i++)A.plrHop(1,NOW); s=at_(EASY.concat(HARD),20); is([v('wStep',s),A.plfVal('next',s).v,A.plfVal('w',s).at],[null,null,'']);
});
t('against the target: 180–200 W, the load moves it, a range of one number is 5 % wide, an open end has no limit, a ramp moves',()=>{
  start(TWO); const at=(id,x,sec)=>A.plfVal(id,at_(EASY.concat([x]),sec||12,{w:x[0],rpm:x[1],hr:x[2],kmh:x[3]})).at;
  is([179,180,200,201].map(w=>at('w',[w,90,150,30])),['below','in','in','above']); is([84,85,100,101].map(r=>at('rpm',[190,r,150,30])),['below','in','in','above']); is(at('hr',[190,90,150,30]),'','the step asks for no pulse');
  A.plrLoad(-1); A.plrLoad(-1); is(at('w',[179,90,150,30]),'in','162–180 W at 90 %'); is(at('wAvg',[179,90,150,30]),'','the whole ride is not this step');
  start([S('work',60,W(100,100))]); is([189,190,210,211].map(w=>at('w',[w,90,150,30])),['below','in','in','above']);
  start([S('work',60,{m:'power',lo:106,hi:150})]); is([210,212,900].map(w=>at('w',[w,90,150,30])),['below','in','in']);
  start([S('work',100,W(50,100,{ramp:'up'}))]); is(at('w',[120,90,150,30],10),'above','10 % of the way it is 110 W, 104.5–115.5'); is(at('w',[120,90,150,30],20),'in','120 W');
  start([S('work',60,{m:'pace',lo:95,hi:105})],'treadmill','run'); is([13.6,14.4,15.2].map(k=>at('pace',[null,null,150,k])),['below','in','above'],'4 m/s is 14.4 km/h: 13.68–15.12');
});
t('the pulse has its zone, and the seconds in each are the ones the ride is saved with',()=>{
  start(TWO); const s=at_([[null,null,119,null],[null,null,120,null],[null,null,139,null],[null,null,140,null],[null,null,160,null],[null,null,180,null],[null,null,null,null]],6.5,{hr:160}); is(A.plfVal('hr',s).z,4); is(A.plfZones(s),[1,2,1,1,1]);
  is(A.plfZones(at_([[110,1,1,1],[111,1,1,1],[150,1,1,1],[180,1,1,1],[210,1,1,1],[211,1,1,1],[0,1,1,1]],6.5),'w'),[2,2,1,1,1],'of 200 W: 0 and 110 | 111 (56 %) and 150 | 180 | 210 | 211 (106 %)');
});
t('ready for every kind without any setting, and with no sensor no tile is empty and nothing is made up',()=>{
  A.CARDIO.forEach(c=>{start(null,c.k); const s=at_([],60,{}), l=A.plfTiles(c.k,'main',s,false); if(!l.length||l.some(x=>x.st!=='on'||A.plfVal(x.id,s).v==null))throw new Error(c.k+' '+JSON.stringify(l))});
  start(TWO); const s=at_([],12,{}); is(A.plfTiles('bike','main',s,true),[{id:'clock',st:'on'},{id:'hr',st:'ask'}],'the steps say the rest themselves'); is(A.plfTiles('bike','main',s,false).map(x=>x.id),['clock']);
  start(null,'ride'); const T=l=>A.plfTiles('ride','main',at_([],60,{}),false).map(x=>x.id); is(T(),['tAll','clock'],'the first lap is the whole ride: said once');
  is(A.plfTiles('bike','main',at_(EASY,9.5),true).map(x=>x.id),['w3','hr','rpm','wStep']);
});
t('one’s own choice: put, swapped, dragged, 1 to 10 of them and back; each sport its own, and the clock does not stop',()=>{
  start(TWO); const run=A.ST.settings.sportRun, five=(k,p)=>A.plfLayout(k||'bike',p).ids.slice(0,5).join(), n=()=>A.plfLayout('bike').n;
  is([five(),n()],['w3,hr,rpm,wStep,spd',4]); A.plfPut('bike','main',0,'clock'); is(five(),'clock,hr,rpm,wStep,spd'); is(A.plfLayout('bike').ids.length,10);
  A.plfPut('bike','main',0,'rpm'); is(five(),'rpm,hr,clock,wStep,spd','the two changed places'); A.plfMove('bike','main',0,3); is(five(),'hr,clock,wStep,rpm,spd');
  A.plfSize('bike','main',10); is([n(),A.plfSize('bike','main',11),A.plfSize('bike','main',0),n()],[10,false,false,10]); is(five('airbike'),five(),'one sport'); is(five('run'),'pace,hr,dist,rpm,paceStep'); is(five('ride'),'spd,dist,hr,w3,tAll','the road has its own');
  A.plfUse('bike','own','hills'); is([A.plfLayout('bike','own').n,five('bike','own')],[6,'grade,up,alt,hr,w3']); is(five(),'hr,clock,wStep,rpm,spd'); is(A.plfLayout('bike','big').n,2);
  is(A.ST.settings.sportRun,run); A.plfReset('bike','main'); is([five(),n(),A.plfLayout('bike').own],['w3,hr,rpm,wStep,spd',4,false]); is(A.ST.settings.tiles.bike,'');
  A.ST.settings.tiles.bike='4:hr,hr,warp'; is(five(),'hr,w3,rpm,wStep,spd'); A.ST.settings.tiles='x'; is(n(),4);
  A.plfFav('hr'); A.plfFav('up'); A.plfFav('hr'); is(A.plfFavs(),['up']);
});
t('another device: the later choice wins, the reset included, and one sport does not carry off another',()=>{
  const device=st=>{A.ST=JSON.parse(JSON.stringify(st));A.syncBaseReset()}, keep=()=>JSON.parse(JSON.stringify(A.ST)), one=(m,k)=>String(m.settings.tiles[k]).split(',')[0];
  start(null,'bike'); A.ST.settings.tiles={}; const base=keep(); device(base); NOW+=1000; A.plfPut('bike','main',0,'clock'); const phone=keep(); device(base); NOW+=5000; A.plfPut('run','main',0,'hr'); const pad=keep();
  const m=A.syncJoin(phone,pad); is([one(m,'bike'),one(m,'run')],['4:clock','4:hr']);
  device(m); NOW+=5000; A.plfReset('bike','main'); is([A.syncJoin(keep(),phone),A.syncJoin(phone,keep())].map(x=>x.settings.tiles.bike),['','']);
});
t('every figure of the list, ready pages included, has a value or is empty for one minute and for none, whatever is connected',()=>{
  is(new Set(A.PLF_LIST.map(f=>f.id)).size,A.PLF_LIST.length); Object.keys(A.PLF_DEF).forEach(k=>is([A.PLF_DEF[k].length,A.PLF_DEF[k].every(A.plfDef)],[10,true],k)); Object.keys(A.PLF_SETS).forEach(k=>is(A.PLF_SETS[k].every(A.plfDef),true,k));
  start(TWO); const full=[]; for(let i=0;i<90;i++)full.push([i,190,90,150,30,0,i*8,100+i/10,0]);
  NOW=A.smoRun().t0+45e3; A.lapAdd(NOW,360); A.lapAdd(NOW+20e3,520); NOW+=30e3;
  const s=A.plfSrc(A.smoRun(),A.plrNow(),{w:190,rpm:90,hr:150,kmh:30,m:600,alt:107.5,up:0,down:0,grade:1,acc:5,set:NOW+36e5,gap:0,batt:80},full.slice(0,76)), t0=A.plfSrc(A.smoRun(),null,{},[]);
  const empty=A.PLF_LIST.filter(f=>A.plfVal(f.id,s).v==null).map(f=>f.id); is(empty,['distLeft','next','runN','runDown','runT'],'the last step has no next and no distance; runs belong to snow (test/snow-runs.test.js)');
  A.PLF_LIST.forEach(f=>{const v=A.plfVal(f.id,t0).v;if(f.from&&f.from!=='lap'&&v!=null)throw new Error(f.id+' is '+v+' out of nothing')});
  is(v('tSun',s),3600); is(v('kj',s),14.44,'76 × 190 J'); is(v('upRate',s),360,'0.1 m a second'); is(v('distPrev',s),.16); is(v('lapN',s),3); is([v('lapPrevT',s),v('lapAvgT',s),v('lapBest',s),v('lapT',s)],[20,32.5,20,10]); is(v('distLap',s),.08);
});
t('the page reloaded in the middle of a ride: the distance goes on from what was recorded, not from 0',()=>{
  start(null,'ride'); NOW=A.smoRun().t0+60e3; A.lapAdd(NOW,400); NOW+=20e3; const rows=[[59,-1,-1,-1,24,-1,395,100,12],[79,-1,-1,-1,24,-1,540,110,21]];
  const s=A.plfSrc(A.smoRun(),null,{kmh:24,m:3,up:0},rows,NOW); is([v('dist',s),v('distLap',s),v('up',s)],[.54,.14,21]);
});
t('the screen: always on unless chosen otherwise for that sport; it dims 15 seconds after the last touch',()=>{
  start(null,'bike'); is(A.plfScreenNow('bike',0,1e6),{wake:true,dim:false}); A.plfScreenSet('bike','dim'); is([14999,15000].map(ms=>A.plfScreenNow('airbike',1e6,1e6+ms).dim),[false,true]); is(A.plfScreen('run'),'on');
  A.plfScreenSet('bike','off'); is(A.plfScreenNow('bike',0,1e6),{wake:false,dim:false}); is(A.plfScreenSet('bike','never'),false);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
