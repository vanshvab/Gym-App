/* Two autumns for the comparison screen, for the sweeps (layout-lint, a11y-lint, the inventory), its own test and the
   pictures. Not a test. The lints' fixture lives in December 2026: the days of both autumns are filled in memory from
   it — its own sessions at other weights, and round figures anyone can count by hand — and PDS_UNDO takes them back,
   so no other screen sees them. */
const FILL="if(!ST.sessions.some(s=>s.id==='pd2026-0-0')){window.__pds=JSON.stringify({s:ST.sessions,d:ST.daily,b:ST.profile.bw,f:ST.food.log,a:ST.activities});"+
  "const base=JSON.parse(JSON.stringify(ST.sessions.slice(0,4))),out=d=>!(d>='2026-09-01'&&d<='2026-11-30');ST.sessions=ST.sessions.filter(s=>out(s.date));ST.activities=(ST.activities||[]).filter(a=>out(a.date));ST.profile.bw=ST.profile.bw.filter(b=>out(b.date));ST.food.log=ST.food.log.filter(f=>out(f.date));"+
  "[2025,2026].forEach(y=>{const now=y===2026,add=n=>addDays(y+'-09-01',n);"+
  /* thirteen weeks: three or four gym days, the working weights climbing by the week */
  "for(let w=0;w<13;w++){(now?[0,2,4,6]:[0,2,4]).forEach((k,i)=>{if((w*3+i)%7===5)return;const s=Object.assign(JSON.parse(JSON.stringify(base[i])),{id:'pd'+y+'-'+w+'-'+i,date:add(w*7+k)});s.started=new Date(s.date+'T18:00:00').getTime();s.finished=s.started+(now?62:55)*60000;s.dur=(now?62:55)*60;"+
    "s.entries.forEach(e=>e.sets.forEach(x=>{x.done=true;if(x.w>0)x.w=Math.round(x.w*(now?.95:.82)*(1+w*.008)*2)/2}));ST.sessions.push(s)});"+
  /* two or three runs a week and one ride */
  "(now?[1,3,5]:[1,5]).forEach((k,i)=>{const km=Math.round((now?[4.2,4.8,8.5]:[4,6.4])[i]*(1+w*.03)*(w===5?.7:1)*10)/10;ST.activities.push({id:'pdr'+y+w+i,type:'run',date:add(w*7+k),t:'07:30',dist:km,dur:Math.round(km*(now?6.35:6.87)*10)/10,hr:128,source:'manual'})});"+
  "if(w%2||now)ST.activities.push({id:'pdb'+y+w,type:'bike',date:add(w*7+6),t:'11:00',dist:(now?34:27)+w%4*5,dur:(now?80:70)+w%4*10,hr:131,source:'manual',best:{1200:(now?214:196)+w}});"+
  "if(w%3===0)ST.activities.push({id:'pds'+y+w,type:'swim',date:add(w*7+2),t:'08:00',dist:1.2,dur:now?48:36,source:'manual'})}"+
  "for(let i=0;i<91;i++){const d=add(i);ST.daily[d]=Object.assign({},ST.daily[d],{rhr:(now?54:59)+i%3-1,sleep:{total:(now?440:410)+(i%5-2)*12+Math.round(Math.sin(i/9)*14)}});if(i%2===0)ST.profile.bw.push({date:d,kg:Math.round(((now?83:85)-i*.02+(i%4-1)*.2)*10)/10});"+
    "if(i%3)ST.food.log.push({id:'pdf'+y+i,date:d,t:720,name:'x',g:100,per:{kcal:(now?2480:2610)+(i%5-2)*40,p:(now?148:112)+(i%5-2)*4,c:250,f:70},nut:{},meal:'x'})}"+
  "});const up=(a,b)=>a.date<b.date?1:-1;ST.sessions.sort(up);ST.profile.bw.sort(up);ST.activities.sort(up);save()}";
const PDS_UNDO="if(window.__pds){const o=JSON.parse(window.__pds);ST.sessions=o.s;ST.daily=o.d;ST.profile.bw=o.b;ST.food.log=o.f;ST.activities=o.a;delete window.__pds;save()}";
/* The settings of the comparison as they come. */
const CLEAR="['look','mode','diff','vol','fold','set'].forEach(k=>viewSet('periods.'+k,''));viewSet('periods.top',1);delete ST.settings.duo;viewSet('periods.a','');viewSet('periods.b','');viewSet('periods.chart','');";
const at=(a,b,chart)=>FILL+";"+CLEAR+"viewSet('periods.a','"+a+"');viewSet('periods.b','"+b+"');viewSet('periods.chart','"+(chart||'')+"');NAV=[{screen:'periods',params:{}}]";
const pick=(w,k,a)=>FILL+";"+CLEAR+(a?"viewSet('periods.a','"+a+"');":'')+"viewSet('periods.kind','"+k+"');NAV=[{screen:'periods',params:{}},{screen:'periodPick',params:{w:'"+w+"'}}]";
const SCREENS=[
  {id:'periods',go:at('','')},
  {id:'periods run',go:at('s:2026-09','s:2025-09','run')},
  {id:'periods weight',go:at('s:2026-09','s:2025-09','weight')},
  {id:'periods own',go:at('d:2026-10-05:2026-11-15','','sleep')},
  {id:'periods table',go:at('s:2026-09','s:2025-09','bike')+";viewSet('periods.look','table');viewSet('periods.mode','d');viewSet('periods.diff','b')"},
  {id:'periods lines',go:at('h:2026-07','year','sleep')+";viewSet('periods.look','lines');viewSet('periods.vol','a');viewSet('periods.diff','n');viewSet('periods.set',duoSetAdd(LANGUAGE()==='en'?'My own long set name 24':'Мій довгий набір цифр 24',Object.assign(duoSet('all'),{on:['ltop','lvol','mus','grec']})))"},
  {id:'periods week',go:at('w:2026-11-02','before','')},
  {id:'periodChart',go:at('s:2026-09','s:2025-09','run.far')+";NAV.push({screen:'periodChart',params:{}})"},
  {id:'periodTune',go:at('','')+";NAV.push({screen:'periodTune',params:{}})"},
  {id:'periodTune own',go:at('','')+";viewSet('periods.set',duoSetAdd(LANGUAGE()==='en'?'Mine':'Мій',duoSet('gym')));NAV.push({screen:'periodTune',params:{}})"},
  {id:'periodArea',go:at('','')+";NAV.push({screen:'periodTune',params:{}},{screen:'periodArea',params:{k:'gym'}})"},
  {id:'periodArea own',go:at('','')+";duoSetPut('all',Object.assign(duoSet('all'),{l:['s_bench_press','s_deadlift']}));NAV.push({screen:'periodTune',params:{}},{screen:'periodArea',params:{k:'gym'}})"},
  {id:'periodArea body',go:at('','')+";NAV.push({screen:'periodTune',params:{}},{screen:'periodArea',params:{k:'body'}})"},
  {id:'periodSet',go:at('','')+";NAV.push({screen:'periodSet',params:{}})",input:'#ps_name'},
  {id:'periodPick',go:pick('a','s')},
  {id:'periodPick month',go:pick('a','m')},
  {id:'periodPick half',go:pick('a','h')},
  {id:'periodPick week',go:pick('a','w')},
  {id:'periodPick year',go:pick('a','y')},
  {id:'periodPick own',go:pick('a','d')},
  {id:'periodPick second',go:pick('b','s')},
  {id:'periodPick second own',go:pick('b','d','d:2026-10-05:2026-11-15')},
  {id:'periods few',go:at('m:2026-12','auto')},
  {id:'periods short',go:PDS_UNDO+";"+CLEAR+"NAV=[{screen:'periods',params:{}}]"}];
/* The list of what the chart can show, as the sweeps open a sheet: `WHAT()`. It is of these two autumns, and they are taken
   back once it stands, so the sheets after it see the state they had. */
const WHAT="(()=>{"+at('','')+";render();periodsWhat();"+PDS_UNDO+"})";
module.exports={SCREENS,WHAT,FILL,PDS_UNDO,CLEAR,at};
