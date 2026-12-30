/* A runner and a rider for the plan to a start, for the sweeps (layout-lint, a11y-lint, the inventory), its own test and
   the pictures. Not a test. The pictures and its own test live on 7 December 2026, a Monday, the lints on Saturday the 5th: fourteen weeks of runs and rides before
   it are filled in memory in round figures anyone can add up by hand — a week is 5 + 6 + 9 km run and 25 + 45 km ridden,
   this week's up to yesterday on any other day —
   and SPS_UNDO takes them back, so no other screen sees them. */
const FILL="if(!window.__sps)window.__sps=JSON.stringify({a:ST.activities,t:ST.thr,c:ST.cal,p:ST.prep,f:ST.forms,i:ST.profile.inj,l:ST.profile.limb,e:ST.profile.event,y:ST.profile.events,b:[ST.profile.born,ST.profile.bday],m:ST.mesos,s:ST.sessions});"+
  /* the ultra runner's extra weeks (ULTRAF) never stay under another screen */
  "ST.activities=(ST.activities||[]).filter(a=>!/^sp[uv]/.test(a.id));"+
  /* the weeks run for Sport > Run (WEEK6) go first, or the next plan would start from them */
  "if((ST.activities||[]).some(a=>/^spr[dn]/.test(a.id)))ST.activities=ST.activities.filter(a=>!/^spr/.test(a.id));"+
  /* asked of the weeks themselves: another place of a sweep may have put its own activities back over them */
  "if(!(ST.activities||[]).some(a=>/^spr/.test(a.id))){ST.activities=(ST.activities||[]).filter(a=>a.type!=='run'&&a.type!=='bike'&&a.type!=='treadmill'&&a.type!=='spin');ST.profile.inj=[];ST.profile.limb=[];ST.profile.event=null;ST.profile.events=[];ST.profile.born=1990;ST.profile.bday='1990-05-01';"+
  "for(let w=-1;w<14;w++){const add=n=>addDays(weekStart(today()),n-7*(w+1));[[1,5],[3,6],[6,9]].forEach(([d,km],i)=>ST.activities.push({id:'spr'+w+i,type:'run',date:add(d),t:'07:30',dist:km,dur:km*6.4,hr:140,source:'manual'}));"+
  "[[2,25],[5,45]].forEach(([d,km],i)=>ST.activities.push({id:'spb'+w+i,type:'bike',date:add(d),t:'17:30',dist:km,dur:km*2.4,hr:135,source:'manual'}))}"+
  /* one flat ten in 55:00, three weeks back, in place of that week's nine */
  "const r=ST.activities.find(a=>a.id==='spr22');r.dist=10;r.dur=55;ST.activities=ST.activities.filter(a=>a.date<today()||!/^sp[rb]/.test(a.id));ST.activities.sort((a,b)=>a.date<b.date?1:-1);"+
  "ST.thr={x1:{id:'x1',kind:'pace',sport:'run',v:3.2,from:addDays(today(),-60),at:1,src:'typed',off:false},x2:{id:'x2',kind:'power',sport:'bike',v:220,from:addDays(today(),-60),at:1,src:'typed',off:false}};ST.cal={};ST.prep={};ST.forms={};save()}";
const SPS_UNDO="if(window.__sps){const o=JSON.parse(window.__sps);delete window.__sps;ST.activities=o.a;ST.thr=o.t;ST.cal=o.c;ST.prep=o.p;ST.forms=o.f;const P=ST.profile;P.inj=o.i;P.limb=o.l;P.event=o.e;P.events=o.y;P.born=o.b[0];P.bday=o.b[1];if(o.m)ST.mesos=o.m;if(o.s)ST.sessions=o.s;save();"+
  /* gone the way the app takes things out, with a mark: the sweeps are signed in, and the account would bring every one back */
  "const d=CL().dec||{};Object.keys(d).forEach(k=>{const m=/^(prep|cal)\\.(.+)$/.exec(k);if(!m||(ST[m[1]]||{})[m[2]])return;if(m[1]==='prep'||d[k].prep)(ST[m[1]]=ST[m[1]]||{})[m[2]]=Object.assign({},d[k],{off:true,at:stampAt()})});save()}";
const ZERO="ST.cal={};ST.prep={};ST.forms={};ST.profile.events=[];";
const RUN="stpMake({sport:'run',km:21.1,date:addDays(weekStart(today()),111),days:[1,3,6],size:'mid',sec:6900,name:'Oslo'});";
/* on a day when this week's long ride is still ahead (the lints' Saturday) sixteen weeks are too few: four more */
const BIKE="[111,139].some(n=>stpMake({sport:'bike',km:100,date:addDays(weekStart(today()),n),days:[2,5,6],size:'easy',name:''}));";
/* the Sunday of the sixteenth week, 28 March 2027 from the fixture's day */
/* the plan's first ride put on today */
/* Twelve weeks of swims, 1.2, 1.5 and 2 km, and a critical swim speed of 1.0 m/s (1:40 per 100 m): for the swim's programs and
   its day (Ivan, 28 Dec, of the picture swim-2026-12-28). Taken back with the rest by SPS_UNDO. */
const SWIMF="if(!ST.activities.some(a=>/^sps/.test(a.id))){for(let w=0;w<12;w++)[[1,1.2],[3,1.5],[6,2]].forEach(([d,km],i)=>ST.activities.push({id:'sps'+w+i,type:'swim',date:addDays(weekStart(today()),d-7*(w+1)),t:'07:00',dist:km,dur:km*22,source:'manual'}));"+
  "ST.activities.sort((a,b)=>a.date<b.date?1:-1)}ST.thr=Object.assign({},ST.thr,{x3:{id:'x3',kind:'css',sport:'swim',v:1,from:addDays(today(),-60),at:1,src:'typed',off:false}});save();";
const SWIM=SWIMF+"stpMake({sport:'swim',km:1.5,date:addDays(weekStart(today()),76),days:[1,3,6],size:'easy',name:''});";
const SWIMDAY="{const p=stpOn('swim'),x=p&&calList().filter(x=>x.prep&&x.prep.id===p.id&&x.date>=today()&&x.kind==='tempo').sort((a,b)=>a.date<b.date?-1:1)[0];if(x)calSet(x.id,{date:today()})};";
const BIKEDAY="{const p=stpOn('bike'),x=calList().find(x=>x.prep&&x.prep.id===p.id&&x.date>=today());if(x)calSet(x.id,{date:today()})};";
/* the form kept on two days; a trail of 15 km with 600 m up, trails near by */
const KEEP="stmMake({sport:'run',mode:'keep',days:[1,6],pain:false});";
const CLIMB="stpMake({sport:'run',km:15,up:600,ground:'hills',date:addDays(weekStart(today()),7*16+6),days:[1,3,6],size:'mid',name:''});";
/* the plan moved so that its first workout like this one is today */
const DAYOF=f=>"{const p=prepList()[0],w=p.weeks.find(w=>w.slots.some("+f+")),s=w.slots.find("+f+"),n=dayGap(addDays(w.from,s.d),today());p.v-=60*864e5;p.weeks.forEach(w=>{w.from=addDays(w.from,n)});p.from=p.weeks[0].from;const r=ST.cal[p.race.slice(2)];ST.cal={r1:Object.assign({},r,{id:'r1',date:addDays(p.to,n)})};p.to=addDays(p.to,n);p.race='c:r1';normalizePrep()};";
const C25K="stfC25kMake([1,3,5]);", TRAIL="stpMake({sport:'run',km:21,up:800,date:addDays(weekStart(today()),111),days:[1,3,6],size:'easy',name:''});",
  BASE="stfBaseMake({sport:'run',days:[1,3,6],size:'mid',pain:false});";
/* an Olympic triathlon 17 weeks ahead on five days, the swims of SWIMF beside the runs and rides of FILL */
const TRI_Q="formDraftPut('msp:new',{mp_kind:'tri',mp_dist:'oly',mp_date:addDays(weekStart(today()),118),mp_days:'1,2,3,5,6',mp_pain:'no'});";
const TRI="mspMake({kind:'tri',dist:'oly',date:addDays(weekStart(today()),118),days:[1,2,3,5,6],size:'mid',pain:false,name:''});";
const at=(s,p)=>"NAV=[{screen:'"+s+"',params:"+JSON.stringify(p)+'}]';
const set=(step,f,sc)=>FILL+';'+ZERO+"formDraftPut('splan:"+(sc||'run')+"',"+JSON.stringify(f||{}).replace(/"2027-03-28"/g,'addDays(weekStart(today()),111)')+');'+at('splanSet',{sc:sc||'run',step});
const HALF={sp_km:'21.1',sp_date:'2027-03-28',sp_days:'1,3,6',sp_pain:'no'};
/* Sport > Run in the sixth week of the plan, every run of the first five done to the letter (Ivan, 27 Dec, ui/sport-day-card.js) */
const WEEK6="{const p=prepList()[0],r=ST.cal[p.race.slice(2)];p.v-=35*864e5;p.made-=1;p.weeks.forEach(w=>{w.from=addDays(w.from,-35)});p.from=p.weeks[0].from;r.date=p.to=addDays(p.to,-35);ST.cal={[r.id]:r};"+
  "p.weeks.forEach(w=>w.slots.forEach(s=>{const d=addDays(w.from,s.d);if(d<weekStart(today())){ST.activities=ST.activities.filter(a=>!(a.date===d&&a.type==='run'));ST.activities.push({id:'sprd'+d,type:'run',date:d,t:'07:30',dist:s.km,dur:s.min,hr:140,source:'manual'})}}));normalizePrep()};";
/* the week's workout of this kind on today; what stood there goes to its day */
const TODAY=k=>"{const l=calList().filter(x=>x.prep&&x.prep.w===6),x=l.find(x=>x.kind==='"+k+"'),o=l.find(y=>y.date===today()&&y!==x);if(o)calSet(o.id,{date:x.date});calSet(x.id,{date:today()})};";
const HOME="NAV=[];TAB='train';viewSet('sport.scope','run');";
const NONE="calList().filter(x=>x.prep&&x.date===today()).forEach(x=>calSet(x.id,{date:addDays(today(),1)}));";
const WAS="ST.activities.push({id:'sprnow',type:'treadmill',date:today(),t:'07:30',dist:7.5,dur:47,hr:150,source:'manual'});";
/* the start has no name here: the page prints it inside a sentence, and a typed name is in no language */
const day=x=>FILL+';'+ZERO+RUN.replace("'Oslo'","''")+WEEK6+x+HOME;
const OWN=FILL+';'+ZERO+RUN.replace("'Oslo'","''")+WEEK6;
const SEASON="{const p=stpOn('run');calPut({date:addDays(p.to,-62),sport:'run',kind:'race',dist:5,name:'',prio:'train'});calPut({date:addDays(p.to,-41),sport:'run',kind:'race',dist:10,name:''});calPut({date:addDays(p.to,-10),sport:'run',kind:'race',dist:10,name:''});calPut({date:addDays(p.to,70),sport:'run',kind:'race',dist:42.2,name:'',prio:'main'})};";
const FELT="{const p=stpOn('run');p.weeks.forEach(w=>w.slots.forEach(s=>{const e=prepEntry(p,w,s);if(e.date<today())ST.cal[e.id]=e}));const l=calList().filter(x=>x.prep&&x.date<today()).slice(-2);l.forEach(x=>calSet(x.id,{feel:'hard'}));TAB='train';NAV=[{screen:'splanFeel',params:{id:l[1].id}}]};";
/* the week the plan is in on the calendar from its Monday, as it is after a week of using the app; done up to today; the fast one put on today
   after two that felt hard; far more run than the week had (domain/start-adapt.js) */
const LAID="{const p=stpOn('run');p.weeks.forEach(w=>w.slots.forEach(s=>{const e=prepEntry(p,w,s);if(e.date<today()&&!ST.cal[e.id])ST.cal[e.id]=e}));save()};";
const KEPT=LAID+"{const p=stpOn('run'),w=p.weeks[stpWeekOf(p,today())];stpWeek(p,w).forEach(r=>{if(r.date<today()&&r.x)ST.activities.push({id:'sprk'+r.date,type:'run',date:r.date,t:'07:30',dist:r.x.dist,dur:r.slot.min,hr:140,source:'manual'})});save()};";
const TIRED="{const p=stpOn('run'),w=p.weeks[stpWeekOf(p,today())],x=calList().find(x=>x.prep&&x.prep.w===w.w&&(x.kind==='tempo'||x.kind==='int'))||calList().find(x=>x.prep&&(x.kind==='tempo'||x.kind==='int'));calSet(x.id,{date:today()})};"+KEPT+
  "calList().filter(x=>x.prep&&x.date<today()).slice(-2).forEach(x=>calSet(x.id,{feel:'hard'}));";
const MORE=KEPT+"ST.activities.push({id:'sprmore',type:'run',date:weekStart(today()),t:'18:00',dist:40,dur:240,hr:140,source:'manual'});save();";
/* An ultra runner and rider (domain/ultra.js, ui/screen-ultra.js): on top of FILL's weeks, four more runs a week (10, 12, 10,
   22 km), one of 26 km nine days ago and one of 52 km two months ago; three rides a week (40, 60, 90 km) and one of 300 km
   in the autumn. A 100 km run 22 weeks out from 08:00, and a ride of three days of 160 km from 07:00. */
const ULTRAF="if(!ST.activities.some(a=>/^spu/.test(a.id))){for(let w=0;w<14;w++){const add=n=>addDays(weekStart(today()),n-7*(w+1));[[0,10],[2,12],[4,10],[6,22]].forEach(([d,km],i)=>ST.activities.push({id:'spu'+w+i,type:'run',date:add(d),t:'18:00',dist:km,dur:km*6,hr:140,source:'manual'}));"+
  "[[1,40],[3,60],[5,90]].forEach(([d,km],i)=>ST.activities.push({id:'spv'+w+i,type:'bike',date:add(d),t:'06:30',dist:km,dur:km*2.4,hr:130,source:'manual'}))}"+
  "ST.activities.push({id:'spu-a',type:'run',date:addDays(today(),-9),t:'07:00',dist:26,dur:160,hr:140,source:'manual'},{id:'spu-b',type:'run',date:addDays(today(),-60),t:'07:00',dist:52,dur:360,hr:140,source:'manual'},{id:'spv-a',type:'bike',date:addDays(today(),-90),t:'06:00',dist:300,dur:720,hr:125,source:'manual'});ST.activities.sort((a,b)=>a.date<b.date?1:-1);save()}";
const ULTRA_RUN="stpMake({sport:'run',km:100,date:addDays(weekStart(today()),7*22+5),days:[0,1,3,5,6],size:'mid',name:''});";
const ULTRA_BIKE="stpMake({sport:'bike',km:480,n:3,date:addDays(weekStart(today()),7*20+4),days:[1,3,5,6],size:'easy',name:''});"+
  "{const p=stpOn('bike'),x=p&&stpRace(p);if(x)calSet(x.id,{stages:x.stages.map(s=>Object.assign({},s,{t:420,dur:540}))})};";
/* The pace of the race over its climbs (ui/screen-race-pace.js): the plan's start with a course of rolling hills, heights
   every 100 m from two waves anyone can draw; up and down added up from them. */
const COURSE=km=>"{const a=Array.from({length:Math.round("+km+"*10)+1},(_,i)=>Math.round((120+45*Math.sin(i/22)+18*Math.sin(i/7))*10)/10);let u=0,d=0;for(let i=1;i<a.length;i++){const z=a[i]-a[i-1];if(z>0)u+=z;else d-=z}"+
  "window.__rpc={name:'',km:"+km+",step:.1,alt:a,up:Math.round(u),down:Math.round(d)}};";
const RACE=(sp,k)=>"{const p=stpOn('"+sp+"'),id=p.race.slice(2);"+(k?"calSet(id,{course:window.__rpc});":"")+"NAV=[{screen:'"+(k==='km'?'racePaceKm':'racePace')+"',params:{id}}]};";
/* four rides a week in the hills of autumn: 40, 40, 40 and 61 km, 1:36 and 2:26; the program to raise the threshold; the first ride
   like this one on today; its test done two days ago at 243 W for 20 minutes */
const BIKES=FILL+';'+ZERO+"ST.activities=ST.activities.filter(a=>!/^spb/.test(a.id));for(let w=0;w<14;w++)[[1,40],[3,40],[5,40],[6,61]].forEach(([d,km],i)=>ST.activities.push({id:'spb'+w+i,type:'bike',date:addDays(weekStart(today()),d-7*(w+1)),t:'17:30',dist:km,dur:km*2.4,hr:135,source:'manual'}));ST.activities.sort((a,b)=>a.date<b.date?1:-1);save();";
const LIFT="stmMake({sport:'bike',mode:'lift',days:[1,3,5,6],pain:false,where:'out'});";
const MOUNT="stpMake({sport:'bike',km:100,up:1500,ground:'hills',date:addDays(weekStart(today()),139),days:[1,3,5,6],size:'easy',name:''});";
const BIKEOF=f=>"{const l=calList().filter(x=>x.prep&&x.sport==='bike'&&x.date>=today()),x=l.find(x=>"+f+"),o=l.find(y=>y.date===today()&&y!==x);if(o)calSet(o.id,{date:x.date});calSet(x.id,{date:today()})};";
const TESTED="{const p=stpOn('bike'),w=p.weeks[7],s=w.slots.find(s=>s.f==='test'),n=dayGap(addDays(w.from,s.d),today())-2;p.v-=n*864e5;p.weeks.forEach(w=>{w.from=addDays(w.from,n)});p.from=p.weeks[0].from;p.to=addDays(p.to,n);ST.cal={};const x=prepEntry(p,w,s);ST.cal[x.id]=x;normalizePrep();ST.activities.unshift({id:'spbtest',type:'bike',date:x.date,t:'17:30',dist:s.km,dur:s.min,hr:160,pw:200,best:{1200:243},source:'fit'});save()};";
const bset=(f,step)=>"formDraftPut('splan:bike',"+JSON.stringify(f).replace('"2027-04-04"','addDays(weekStart(today()),139)')+');'+at('splanSet',{sc:'bike',step});
/* three swims a week of autumn: 1.8, 1.6 and 2.2 km at 22 minutes a kilometre, a threshold of 1:45 for 100 m; a program of `mode`
   with its first swim like that on today; the test two days ago, 400 m in 6:32 and 200 m in 3:08, which is 1:42 for 100 m */
const SWIMS=FILL+';'+ZERO+"ST.activities=ST.activities.filter(a=>!/^sps/.test(a.id));for(let w=0;w<14;w++)[[1,1.8],[3,1.6],[5,2.2]].forEach(([d,km],i)=>ST.activities.push({id:'sps'+w+i,type:'swim',date:addDays(weekStart(today()),d-7*(w+1)),t:'07:30',dist:km,dur:km*22,hr:135,source:'manual'}));ST.activities.sort((a,b)=>a.date<b.date?1:-1);ST.thr=Object.assign({},ST.thr,{spscss:{id:'spscss',kind:'css',sport:'swim',v:100/105,from:addDays(today(),-60),at:1,src:'typed',off:false}});save();";
const SWOF=(m,o)=>"stmMake(Object.assign({sport:'swim',mode:'"+m+"',days:[1,3,5],pain:false},"+JSON.stringify(o||{})+"));";
const SWIMAT=f=>"{const p=stpOn('swim'),l=calList().filter(x=>x.prep&&x.sport==='swim'&&x.date>=today()),x=l.find(x=>{const s=p.weeks.find(w=>w.w===x.prep.w).slots.find(s=>s.s===x.prep.s);return "+f+"}),o=l.find(y=>y.date===today()&&y!==x);if(o)calSet(o.id,{date:x.date});calSet(x.id,{date:today()})};";
const SWTEST="{const p=stpOn('swim'),w=p.weeks[7],s=w.slots.find(s=>s.f==='test'),n=dayGap(addDays(w.from,s.d),today())-2;p.v-=n*864e5;p.weeks.forEach(w=>{w.from=addDays(w.from,n)});p.from=p.weeks[0].from;p.to=addDays(p.to,n);ST.cal={};const x=prepEntry(p,w,s);ST.cal[x.id]=x;normalizePrep();ST.activities.unshift({id:'spstest',type:'swim',date:x.date,t:'07:30',dist:s.km,dur:s.min,hr:150,laps:[{s:480,km:.4},{s:60,km:.05},{s:392,km:.4},{s:188,km:.2},{s:130,km:.1}],source:'manual',plan:x.id});save()};";
/* strokes said after the swims of the weeks behind: 22, 21, 20; the plan stands in its fourth week */
const STROKES="{const p=stpOn('swim');p.v-=21*864e5;p.weeks.forEach(w=>{w.from=addDays(w.from,-21)});p.from=p.weeks[0].from;p.to=addDays(p.to,-21);ST.cal={};p.weeks.slice(0,3).forEach((w,i)=>{const s=w.slots.find(swfCounts),x=prepEntry(p,w,s);x.strokes=22-i;ST.cal[x.id]=x});normalizePrep();save()};";
const swset=(f,step)=>"formDraftPut('splan:swim',"+JSON.stringify(f)+');'+at('splanSet',{sc:'swim',step});
const SWDAY="NAV=[];TAB='train';viewSet('sport.scope','swim');";
const SCREENS=[
  {id:'nd-sport-run-day',go:day(TODAY('int'))},{id:'nd-sport-run-off',go:day(NONE)},{id:'nd-sport-run-done',go:day(TODAY('int')+WAS)},
  {id:'splan',go:FILL+';'+ZERO+RUN+at('splan',{sc:'run'})},
  /* the plan begun two weeks ago and done in part: the state asks */
  {id:'splan asks',go:FILL+';'+ZERO+RUN+"{const p=prepList()[0];p.v-=20*864e5;p.weeks.forEach(w=>{w.from=addDays(w.from,-14)});p.from=p.weeks[0].from;ST.cal={['r1']:ST.cal[p.race.slice(2)]};ST.cal.r1.id='r1';p.race='c:r1';normalizePrep()};"+at('splan',{sc:'run'})},
  {id:'splan bike',go:FILL+';'+ZERO+BIKE+at('splan',{sc:'bike'})},
  {id:'splan none',go:FILL+';'+ZERO+at('splan',{sc:'run'})},
  {id:'splanWeeks',go:FILL+';'+ZERO+RUN+at('splanWeeks',{sc:'run'})},
  {id:'splanDays',go:FILL+';'+ZERO+RUN+at('splanDays',{sc:'run'})},
  /* set up in its sixth week, one choice changed: Save is there */
  {id:'splanTune',go:FILL+';'+ZERO+RUN.replace("'Oslo'","''")+WEEK6+at('splanTune',{sc:'run'})+";splTunePut('run',{st_fast:'0'});"},
  /* its parts, each with a choice of its own in the draft */
  {id:'splanWeek',go:OWN+at('splanWeek',{sc:'run'})+";splOwnPut('run',{tWk:60});"},
  {id:'splanPro len',go:OWN+"viewSet('splan.pro','len');"+at('splanPro',{sc:'run'})+";splOwnPut('run',{longMax:17});"},
  {id:'splanPro fast',go:OWN+"viewSet('splan.pro','fast');"+at('splanPro',{sc:'run'})+";splOwnPut('run',{kinds:['tempo','hill'],longKind:'finish'});"},
  {id:'splanPro events',go:OWN+"viewSet('splan.pro','ev');"+at('splanPro',{sc:'run'})+";splOwnPut('run',{add:[{date:'2027-01-17',km:10}],away:[{from:'2027-01-25',to:'2027-01-31',run:1}]});"},
  {id:'splanEvent race',go:OWN+at('splanEvent',{sc:'run',k:'race'})},
  {id:'splanEvent away',go:OWN+at('splanEvent',{sc:'run',k:'away'})},
  /* the season (ui/screen-season.js): before the plan's own half a 5 km as a workout, a 10 km for a result and another 10 km
     ten days before, too close, so run as a workout; a marathon ten weeks after it */
  {id:'splanSeason',go:OWN+SEASON+at('splanSeason',{sc:'run'})},
  {id:'splan season ask',go:OWN+SEASON+at('splan',{sc:'run'})},
  {id:'seaAdd',go:OWN+at('seaAdd',{sc:'run'})},
  /* two runs done and both felt hard: the next fast one is offered softer */
  {id:'splanFeel',go:OWN+FELT},
  /* one day of the plan (domain/start-adapt.js): the week's first runs missed; a hard run on the day after two that felt hard; far more than planned */
  {id:'splan missed',go:OWN+LAID+at('splan',{sc:'run'})},
  {id:'splan tired',go:OWN+TIRED+at('splan',{sc:'run'})},
  {id:'splan more',go:OWN+MORE+at('splan',{sc:'run'})},
  {id:'splanTune bike',go:FILL+';'+ZERO+BIKE+at('splanTune',{sc:'bike'})},
  {id:'splanSet dist',go:set('dist')+";viewSet('splan.prog','race')"},
  {id:'splanSet mine',go:set('dist')+";viewSet('splan.prog','mine')"},
  {id:'splanSet date',go:set('date',{sp_km:'21.1'})},
  {id:'splanSet days',go:set('days',{sp_km:'21.1',sp_date:'2027-03-28'})},
  {id:'splanSet pain',go:set('pain',{sp_km:'21.1',sp_date:'2027-03-28',sp_days:'1,3,6',sp_pain:'now'})},
  {id:'splanSet size',go:set('size',HALF)},
  {id:'splanSet closed',go:set('size',Object.assign({},HALF,{sp_km:'42.2'}))},
  /* with no start (ui/screen-free.js): the programs, a trail, from nothing, a run of one's own, running regularly */
  {id:'ultraDay',go:FILL+';'+ZERO+ULTRAF+';'+ULTRA_RUN+at('ultraDay',{sc:'run'})},
  {id:'ultraDay bike',go:FILL+';'+ZERO+ULTRAF+';'+ULTRA_BIKE+at('ultraDay',{sc:'bike'})},
  {id:'splan ultra',go:FILL+';'+ZERO+ULTRAF+';'+ULTRA_RUN+at('splan',{sc:'run'})},
  {id:'splanSet ultra date',go:set('date',{sp_km:'480'},'bike')},
  {id:'splanSet ultra closed',go:set('size',Object.assign({},HALF,{sp_km:'100'}))},
  {id:'splanSet free',go:set('dist')+";viewSet('splan.prog','free')"},
  {id:'splanSet trail',go:set('trail',{sp_km:'21',sp_up:'800'})},
  {id:'splanSet c25k',go:set('days',{sp_free:'c25k',sp_km:'5'})},
  {id:'splanSet solo',go:set('date',{sp_free:'solo',sp_km:'10'})},
  {id:'splanSet base',go:set('size',{sp_free:'base',sp_days:'1,3,6',sp_pain:'no'})},
  {id:'splan c25k',go:FILL+';'+ZERO+C25K+at('splan',{sc:'run'})},
  {id:'splan trail',go:FILL+';'+ZERO+TRAIL+at('splan',{sc:'run'})},
  {id:'splan base',go:FILL+';'+ZERO+BASE+at('splan',{sc:'run'})},
  /* the usual week held, and a trail climbed step by step (ui/screen-more.js) */
  {id:'splanSet keep',go:set('size',{sp_free:'base',sp_mode:'keep',sp_days:'1,6',sp_pain:'no'})},
  {id:'splanSet faster',go:set('size',{sp_free:'base',sp_mode:'fast',sp_days:'1,2,4,6',sp_pain:'no'})},
  {id:'splanSet hills',go:set('size',{sp_free:'base',sp_mode:'hills',sp_days:'1,3,6',sp_pain:'no'})},
  {id:'splan keep',go:FILL+';'+ZERO+KEEP+at('splan',{sc:'run'})},
  {id:'splanTune keep',go:FILL+';'+ZERO+KEEP+at('splanTune',{sc:'run'})},
  {id:'splan climb',go:FILL+';'+ZERO+CLIMB+at('splan',{sc:'run'})},
  {id:'splanWeeks climb',go:FILL+';'+ZERO+CLIMB+at('splanWeeks',{sc:'run'})},
  {id:'splanTune climb',go:FILL+';'+ZERO+CLIMB+at('splanTune',{sc:'run'})},
  {id:'nd-sport-run-climb',go:FILL+';'+ZERO+CLIMB+DAYOF("s=>s.k==='long'&&s.up>0")+HOME},
  {id:'nd-sport-run-down',go:FILL+';'+ZERO+CLIMB+DAYOF("s=>s.f==='down'")+HOME},
  {id:'nd-sport-run-c25k',go:FILL+';'+ZERO+C25K+HOME},
  /* the ride's programs and its day on Sport > Bike (Ivan, 28 Dec, of the picture bike-2026-12-28) */
  {id:'splanSet bike',go:set('dist',{},'bike')+";viewSet('splan.prog','race')"},
  {id:'splanSet bike free',go:set('dist',{},'bike')+";viewSet('splan.prog','free')"},
  {id:'nd-sport-bike-day',go:FILL+';'+ZERO+BIKE+BIKEDAY+"NAV=[];TAB='train';viewSet('sport.scope','bike');"},
  /* last: it gives back what the others filled in, so no screen after the plans sees their runs */
  /* the swim's programs, its day on Sport > Swim, its plan and the swim from nothing */
  {id:'splanSet swim',go:set('dist',{},'swim')+';'+SWIMF+"viewSet('splan.prog','race')"},
  {id:'splanSet swim free',go:set('dist',{},'swim')+';'+SWIMF+"viewSet('splan.prog','free')"},
  {id:'nd-sport-swim-day',go:FILL+';'+ZERO+SWIM+SWIMDAY+"NAV=[];TAB='train';viewSet('sport.scope','swim');"},
  {id:'splan swim',go:FILL+';'+ZERO+SWIM+at('splan',{sc:'swim'})},
  {id:'splan swim0',go:FILL+';'+ZERO+SWIMF+"stfC25kMake([1,3,5],'swim');"+at('splan',{sc:'swim'})},
  {id:'racePace',go:FILL+';'+ZERO+RUN+COURSE(21.1)+RACE('run',1)},
  {id:'racePace none',go:FILL+';'+ZERO+RUN+RACE('run',0)},
  {id:'racePaceKm',go:FILL+';'+ZERO+RUN+COURSE(21.1)+RACE('run','km')},
  {id:'racePace bike',go:FILL+';'+ZERO+BIKE+COURSE(100)+RACE('bike',1)+"if(!(ST.profile.bw||[]).length){ST.profile.bw=[{date:addDays(today(),-3),kg:75}];save()}"},
  /* strength for running (ui/run-strength.js): a runner with no leg work in the gym is offered it; added, the week carries it.
     The lifter's programme and sessions are set aside for these two and SPS_UNDO puts them back. */
  {id:'splan strength offer',go:FILL+';'+ZERO+"ST.mesos=[];ST.sessions=[];"+RUN+at('splan',{sc:'run'})},
  {id:'splan strength',go:FILL+';'+ZERO+"ST.mesos=[];ST.sessions=[];"+RUN+"rsSet(prepList()[0].id,true);"+at('splan',{sc:'run'})},
  {id:'rsDay',go:FILL+';'+ZERO+"ST.mesos=[];ST.sessions=[];"+RUN+"{const p=prepList()[0];rsSet(p.id,true);const q=prepGet(p.id),i=q.weeks.findIndex((w,i)=>rsPlan(q,i).length);NAV=[{screen:'rsDay',params:{p:p.id,w:i,d:rsPlan(q,i)[0].d}}]}"},
  {id:'splan strength bike offer',go:FILL+';'+ZERO+"ST.mesos=[];ST.sessions=[];"+BIKE+at('splan',{sc:'bike'})},
  {id:'rsDay bike',go:FILL+';'+ZERO+"ST.mesos=[];ST.sessions=[];"+BIKE+"{const p=stpOn('bike');rsSet(p.id,true);const q=prepGet(p.id),i=q.weeks.findIndex((w,i)=>rsPlan(q,i).length);NAV=[{screen:'rsDay',params:{p:p.id,w:i,d:rsPlan(q,i)[0].d}}]}"},
  /* one preparation for a triathlon (ui/screen-multi.js): the races, its questions, the sizes and the preparation made */
  {id:'multi races',go:FILL+';'+ZERO+SWIMF+at('multi',{})},
  {id:'multiSet date',go:FILL+';'+ZERO+SWIMF+"formDraftPut('msp:new',{mp_kind:'tri',mp_dist:'oly'});"+at('multiSet',{step:'date'})},
  {id:'multiSet days',go:FILL+';'+ZERO+SWIMF+"formDraftPut('msp:new',{mp_kind:'tri',mp_dist:'oly',mp_date:addDays(weekStart(today()),118)});"+at('multiSet',{step:'days'})},
  {id:'multiSet size',go:FILL+';'+ZERO+SWIMF+TRI_Q+at('multiSet',{step:'size'})},
  {id:'multiSet closed',go:FILL+';'+ZERO+SWIMF+TRI_Q.replace("'oly'","'full'")+at('multiSet',{step:'size'})},
  {id:'multi plan',go:FILL+';'+ZERO+SWIMF+TRI+at('multi',{})},
  {id:'raceTime',go:FILL+';'+ZERO+RUN+"{const p=stpOn('run');NAV=[{screen:'raceTime',params:{id:p.race.slice(2)}}]};"},
  {id:'raceTime bike',go:FILL+';'+ZERO+"if(!(ST.profile.bw||[]).length){ST.profile.bw=[{date:addDays(today(),-3),kg:75}];save()}viewSet('rtime.sport','bike');viewSet('rtime.km.bike','90');NAV=[{screen:'raceTime',params:{}}];"},
  {id:'raceTime swim',go:FILL+';'+ZERO+"viewSet('rtime.open','open');NAV=[{screen:'raceTime',params:{sport:'swim'}}];"},
  /* cycling programs with no start, a start in the mountains, a ride explained, the advice after a test (Ivan, 30 Dec) */
  {id:'splanSet bike lift',go:BIKES+bset({sp_free:'base',sp_mode:'lift',sp_days:'1,3,5,6'},'size')},
  {id:'splanSet bike time',go:BIKES+bset({sp_free:'base',sp_mode:'time',sp_days:'1,3,5',sp_amt:'3',sp_pain:'yes'},'size')},
  {id:'splanSet bike mount',go:BIKES+bset({sp_km:'100',sp_up:'1500',sp_date:'2027-04-04',sp_days:'1,3,5,6',sp_pain:'no'},'trail')},
  {id:'splanSet bike zero',go:BIKES+bset({sp_free:'c25k',sp_km:'15',sp_days:'1,3,5'},'days')},
  {id:'splan bike zero',go:BIKES+"stfC25kMake([1,3,5],'bike');"+at('splan',{sc:'bike'})},
  {id:'splan bike lift',go:BIKES+LIFT+at('splan',{sc:'bike'})},
  {id:'splan bike mount',go:BIKES+MOUNT+at('splan',{sc:'bike'})},
  {id:'splanTune bike mount',go:BIKES+MOUNT+at('splanTune',{sc:'bike'})},
  {id:'splanTune bike time',go:BIKES+"stmMake({sport:'bike',mode:'time',amt:5,days:[1,3,5],pain:false,where:'mix'});"+at('splanTune',{sc:'bike'})},
  {id:'splanWeeks bike',go:BIKES+LIFT+at('splanWeeks',{sc:'bike'})},
  {id:'nd-sport-bike-why',go:BIKES+LIFT+BIKEOF("x.kind==='tempo'")+"NAV=[];TAB='train';viewSet('sport.scope','bike');"},
  {id:'bikeThr',go:BIKES+LIFT+TESTED+at('bikeThr',{})},
  /* swimming programs with no start, a swim step by step, the advice after the test (Ivan, 30 Dec) */
  {id:'splanSet swim list',go:SWIMS+swset({},'dist')+";viewSet('splan.prog','free')"},
  {id:'splanSet swim fast',go:SWIMS+swset({sp_free:'base',sp_mode:'sfast',sp_days:'1,3,5'},'size')},
  {id:'splanSet swim tech',go:SWIMS+swset({sp_free:'base',sp_mode:'stech',sp_days:'1,3,5'},'size')},
  {id:'splanSet swim open',go:SWIMS+swset({sp_free:'base',sp_mode:'sopen',sp_days:'1,3,5',sp_amt:'2'},'size')},
  {id:'splanSet swim time',go:SWIMS+swset({sp_free:'base',sp_mode:'stime',sp_days:'1,3,5',sp_amt:'40',sp_pain:'yes'},'size')},
  {id:'splan swim fast',go:SWIMS+SWOF('sfast')+at('splan',{sc:'swim'})},
  {id:'splan swim tech',go:SWIMS+SWOF('stech')+STROKES+at('splan',{sc:'swim'})},
  {id:'splanTune swim time',go:SWIMS+SWOF('stime',{amt:40,tech:20,sty:'back',where:'pool'})+at('splanTune',{sc:'swim'})},
  {id:'splanTune swim open',go:SWIMS+SWOF('sopen',{amt:2,where:'summer'})+at('splanTune',{sc:'swim'})},
  {id:'splanWeeks swim',go:SWIMS+"stpMake({sport:'swim',km:1.9,date:addDays(weekStart(today()),83),days:[1,3,5],size:'easy',name:''});"+at('splanWeeks',{sc:'swim'})},
  {id:'nd-sport-swim-why',go:SWIMS+SWOF('sfast')+SWIMAT("x.prep.w===2&&s.f==='key'")+SWDAY},
  {id:'nd-sport-swim-count',go:SWIMS+SWOF('stech')+SWIMAT('swfCounts(s)')+SWDAY},
  {id:'swimThr',go:SWIMS+SWOF('sfast')+SWTEST+at('swimThr',{})},
  {id:'splan few',go:FILL+';'+ZERO+SPS_UNDO+';'+at('splan',{sc:'run'})}];
module.exports={SWIMS,SWOF,SWIMAT,SWTEST,STROKES,swset,SWDAY,BIKES,LIFT,MOUNT,BIKEOF,TESTED,bset,KEEP,CLIMB,DAYOF,ULTRAF,ULTRA_RUN,ULTRA_BIKE,SEASON,TRI,TRI_Q,SWIM,SWIMF,SWIMDAY,BIKEDAY,C25K,TRAIL,BASE,WEEK6,TODAY,NONE,HOME,LAID,KEPT,TIRED,MORE,day,SCREENS,OWN,FELT,FILL,SPS_UNDO,ZERO,RUN,BIKE,HALF,at,set};
