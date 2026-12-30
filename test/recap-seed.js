/* The monthly recap's screens for the sweeps (layout-lint, a11y-lint, the inventory). Not a test.
   The lints' fixture lives in December 2026, so its finished month is November; each entry opens one screen of the
   story over data of its own kind already in the fixture, with nights and weigh-ins for the month added in memory
   and taken back by the last entry (RCP_UNDO), so no other screen sees them. */
/* Asked of the data, not of a flag on the page: a sweep that puts the state back between places leaves the page. */
const FILL="if(!ST.sessions.some(s=>s.id==='rcp0')){window.__rcp=JSON.stringify({s:ST.sessions,d:ST.daily,b:ST.profile.bw,f:ST.food.log,a:ST.activities,r:ST.recap||null,ph:ST.profile.bp||null,bo:ST.profile.born||0});"+
  "const days=['03','05','10','12','17','19','24','26'];ST.sessions=ST.sessions.filter(s=>s.date.slice(0,7)!=='2026-11').concat(days.map((d,i)=>Object.assign(JSON.parse(JSON.stringify(ST.sessions[i%4])),{id:'rcp'+i,date:'2026-11-'+d}))).sort((a,b)=>a.date<b.date?1:-1);"+
  "ST.sessions.forEach(s=>{if(s.id.indexOf('rcp')===0)s.entries.forEach(e=>e.sets.forEach(x=>{x.done=true;x.w=(x.w||20)+(+s.date.slice(8))/2.5}))});"+
  "ST.profile.bw=ST.profile.bw.filter(b=>b.date.slice(0,7)!=='2026-11');for(let i=1;i<=30;i++){const d='2026-11-'+String(i).padStart(2,'0');ST.daily[d]=Object.assign({},ST.daily[d],{sleep:{total:i%9?430:330}});ST.profile.bw.push({date:d,kg:Math.round((84-i*.06)*10)/10})}"+
  "ST.profile.bw.sort((a,b)=>a.date<b.date?1:-1);for(let i=2;i<=12;i++)ST.food.log.push({id:'rcpf'+i,date:'2026-11-'+String(i).padStart(2,'0'),t:720,name:'x',g:100,per:{kcal:2300,p:150,c:250,f:70},nut:{},meal:'x'});"+
  "ST.activities=(ST.activities||[]).concat([{id:'rcpa',date:'2026-11-08',type:'run',dist:6,dur:35}]);save()}";
const RCP_UNDO="if(window.__rcp){const o=JSON.parse(window.__rcp);ST.sessions=o.s;ST.daily=o.d;ST.profile.bw=o.b;ST.food.log=o.f;ST.activities=o.a;ST.profile.bp=o.ph||[];ST.profile.born=o.bo;if(o.r)ST.recap=o.r;else delete ST.recap;delete window.__rcp;save()}";
const at=k=>FILL+";viewSet('recap.look','body');viewSet('recap.at','2026-11:"+k+"');NAV=[{screen:'recapList'},{screen:'recap',params:{ym:'2026-11'}}]";
const LOOK=(k,v)=>at(k)+";viewSet('recap.look','"+v+"')";
/* the weight beside several things, one of them, and its picture to share */
const TH=(k,id)=>k+";viewSet('recap.thing','"+id+"')";
const SCREENS=['gym','weeks','rec','mus','wt','sleep','end'].map(k=>({id:'recap '+k,root:'.rcs',go:at(k)})).concat([
  {id:'recap radar',root:'.rcs',go:LOOK('mus','group')},{id:'recap radar detail',root:'.rcs',go:LOOK('mus','muscle')},
  {id:'recapNums', go:FILL+";NAV=[{screen:'recap',params:{ym:'2026-11'}},{screen:'recapNums',params:{ym:'2026-11'}}]"},
  {id:'recapShare',go:FILL+";NAV=[{screen:'recap',params:{ym:'2026-11'}},{screen:'recapShare',params:{ym:'2026-11'}}]"},
  {id:'recapList', go:RCP_UNDO+";NAV=[{screen:'recapList'}]"}]);
/* The year's screens over the same data: starts at a real hour and two sports are put in, and the story stands still. */
const YFILL=FILL+";if(!ST.sessions.some(s=>s.id==='rcy0104')){const m=['01','02','03','04','05','06','07','08','09','10'],a=JSON.parse(JSON.stringify(ST.sessions.find(s=>s.id==='rcp0')));"+
  "m.forEach((x,i)=>['04','12','20'].forEach(d=>ST.sessions.push(Object.assign(JSON.parse(JSON.stringify(a)),{id:'rcy'+x+d,date:'2026-'+x+'-'+d}))));"+
  "ST.sessions.forEach(s=>{if(/^rcy/.test(s.id))s.entries.forEach(e=>e.sets.forEach(q=>{q.w=(q.w||20)*(.6+(+s.date.slice(5,7))*.03)}));if(/^rc/.test(s.id))s.started=new Date(s.date+'T18:10:00').getTime()});"+
  "ST.sessions.sort((x,y)=>x.date<y.date?1:-1);ST.activities=(ST.activities||[]).concat([['bike','05-09',42,110],['bike','06-14',61,150],['swim','07-02',1.5,40],['run','07-20',8,48],['yoga','08-08',0,30]].map((x,i)=>({id:'rcya'+i,type:x[0],date:'2026-'+x[1],dist:x[2],dur:x[3]})));save()}";
const yat=k=>YFILL+";viewSet('recap.play','off');viewSet('recap.look','body');viewSet('recap.day','all');viewSet('recap.at','2026:"+k+"');NAV=[{screen:'recapList'},{screen:'recap',params:{ym:'2026'}}]";
/* The photos of the year: days and choices only. The pictures are files of a phone, so here they are missing ones. */
const PH=YFILL+";ST.profile.born=1990;ST.profile.bp=['2026-11-06','2026-08-20','2026-05-09','2026-01-20'].map(d=>({date:d,poses:['front','side','back']}));ST.recap=ST.recap||{};ST.recap['2026']={ph:{'2026-01':'bp-2026-01-20-front','2026-08':'bp-2026-08-20-side','2026-11':'bp-2026-11-06-back'},at:1};save();viewSet('recap.play','off');viewSet('recap.ph','2026-08')";
SCREENS.splice(SCREENS.length-1,0,...['ydays','yvol','ylift','yrec','ymus','yhour','ysport','ynum','yme','yend'].map(k=>({id:'recap '+k,root:'.rcs',go:yat(k)})),
  {id:'recap fact',root:'.rcs',go:TH(at('fact'),'all')},{id:'recap fact one',root:'.rcs',go:TH(yat('fact'),'elephant')},{id:'recap yfact',root:'.rcs',go:TH(yat('fact'),'all')},
  {id:'recapThing',go:TH(YFILL,'elephant')+";NAV=[{screen:'recap',params:{ym:'2026'}},{screen:'recapThing',params:{ym:'2026'}}]"},
  {id:'recap yph',root:'.rcs',go:PH+";viewSet('recap.at','2026:yph');NAV=[{screen:'recapList'},{screen:'recap',params:{ym:'2026'}}]"},
  {id:'recapPhotos',go:PH+";NAV=[{screen:'recap',params:{ym:'2026'}},{screen:'recapPhotos',params:{ym:'2026'}}]"},
  {id:'recapShare year',go:YFILL+";NAV=[{screen:'recap',params:{ym:'2026'}},{screen:'recapShare',params:{ym:'2026'}}]"});
/* The Recaps page with eight years on its switch, one in the middle chosen; the last entry takes them back. */
SCREENS.splice(SCREENS.length-1,0,{id:'recapList years',go:YFILL+";if(!ST.sessions.some(s=>s.id==='rco20190207')){const a=JSON.stringify(ST.sessions.find(s=>s.id==='rcp0'));for(let y=2019;y<=2025;y++)['02-07','02-21','04-09'].forEach(d=>ST.sessions.push(Object.assign(JSON.parse(a),{id:'rco'+y+d.replace('-',''),date:y+'-'+d,started:0})));ST.activities.push({id:'rcor',type:'run',date:'2022-04-10',dist:8,dur:48});save()}viewSet('recap.year','2022');NAV=[{screen:'recapList'}]"});
module.exports={SCREENS,FILL,RCP_UNDO};
