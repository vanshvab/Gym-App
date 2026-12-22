/* The monthly recap's screens for the sweeps (layout-lint, a11y-lint, the inventory). Not a test.
   The lints' fixture lives in December 2026, so its finished month is November; each entry opens one screen of the
   story over data of its own kind already in the fixture, with nights and weigh-ins for the month added in memory
   and taken back by the last entry (RCP_UNDO), so no other screen sees them. */
const FILL="if(!window.__rcp){window.__rcp=JSON.stringify({s:ST.sessions,d:ST.daily,b:ST.profile.bw,f:ST.food.log,a:ST.activities,r:ST.recap||null});"+
  "const days=['03','05','10','12','17','19','24','26'];ST.sessions=ST.sessions.filter(s=>s.date.slice(0,7)!=='2026-11').concat(days.map((d,i)=>Object.assign(JSON.parse(JSON.stringify(ST.sessions[i%4])),{id:'rcp'+i,date:'2026-11-'+d}))).sort((a,b)=>a.date<b.date?1:-1);"+
  "ST.sessions.forEach(s=>{if(s.id.indexOf('rcp')===0)s.entries.forEach(e=>e.sets.forEach(x=>{x.done=true;x.w=(x.w||20)+(+s.date.slice(8))/2.5}))});"+
  "ST.profile.bw=ST.profile.bw.filter(b=>b.date.slice(0,7)!=='2026-11');for(let i=1;i<=30;i++){const d='2026-11-'+String(i).padStart(2,'0');ST.daily[d]=Object.assign({},ST.daily[d],{sleep:{total:i%9?430:330}});ST.profile.bw.push({date:d,kg:Math.round((84-i*.06)*10)/10})}"+
  "ST.profile.bw.sort((a,b)=>a.date<b.date?1:-1);for(let i=2;i<=12;i++)ST.food.log.push({id:'rcpf'+i,date:'2026-11-'+String(i).padStart(2,'0'),t:720,name:'x',g:100,per:{kcal:2300,p:150,c:250,f:70},nut:{},meal:'x'});"+
  "ST.activities=ST.activities.concat([{id:'rcpa',date:'2026-11-08',type:'run',dist:6,dur:35}]);save()}";
const RCP_UNDO="if(window.__rcp){const o=JSON.parse(window.__rcp);ST.sessions=o.s;ST.daily=o.d;ST.profile.bw=o.b;ST.food.log=o.f;ST.activities=o.a;if(o.r)ST.recap=o.r;else delete ST.recap;delete window.__rcp;save()}";
const at=k=>FILL+";viewSet('recap.look','body');viewSet('recap.at','2026-11:"+k+"');NAV=[{screen:'recapList'},{screen:'recap',params:{ym:'2026-11'}}]";
const LOOK=(k,v)=>at(k)+";viewSet('recap.look','"+v+"')";
const SCREENS=['gym','rec','mus','wt','sleep','end'].map(k=>({id:'recap '+k,root:'.rcs',go:at(k)})).concat([
  {id:'recap radar',root:'.rcs',go:LOOK('mus','group')},{id:'recap radar detail',root:'.rcs',go:LOOK('mus','muscle')},
  {id:'recapNums', go:FILL+";NAV=[{screen:'recap',params:{ym:'2026-11'}},{screen:'recapNums',params:{ym:'2026-11'}}]"},
  {id:'recapShare',go:FILL+";NAV=[{screen:'recap',params:{ym:'2026-11'}},{screen:'recapShare',params:{ym:'2026-11'}}]"},
  {id:'recapList', go:RCP_UNDO+";NAV=[{screen:'recapList'}]"}]);
module.exports={SCREENS,FILL,RCP_UNDO};
