/* OVERHUMAN — Form and Fitness: the days behind and, where a plan is, the days ahead; and what a sport's page says of today
   Mockups Ivan said yes to on 23 Dec. Every figure is domain/train-load.js and domain/calendar.js; this file only draws.
   Spec: docs/team/specs/bike.md 2.2, docs/redesign/endurance.md 2.4. */

const FORM_BACK=84, FORM_AHEAD=365;   // days drawn behind and, at most, ahead (to the race or the plan's last day)
const formDay=d=>calDate(d), formN=v=>fmtNum(Math.round(v)), FORM_WORD={fresh:'form.fresh',steady:'form.steady',building:'form.building',tired:'form.tired'}, formWord=w=>w?t(FORM_WORD[w]):'';
/* The drawing is as wide as its card, so its 11 px text is 11 px on every phone. */
const formW=()=>Math.max(220,Math.min(430,document.documentElement.clientWidth||390)-76);
/* Workouts of the last six weeks whose load nobody can tell: said, not drawn as rest. */
const formUnread=sc=>calFacts(addDays(today(),1-LOAD.NEED_FIT),today()).filter(f=>(sc==='all'||f.sport===sc)&&calFactSize(f).load==null).length;
const formNote=sc=>{const n=formUnread(sc);return n?'<p class="tiny muted">'+esc(t('cal.unread',{n:n}))+'</p>':''};
/* Six weeks without a load: old figures run down to nothing would read as a state. */
const formIdle=sc=>!loadSeries(addDays(today(),1-LOAD.NEED_FIT),today(),sc).some(r=>r.load>0);
/* The next race of the sport in the calendar, else the last planned day; null with nothing ahead. */
function formGoal(sc){
  const x=calList().filter(e=>e.kind==='race'&&!e.skip&&e.date>today()&&(sc==='all'||e.sport===sc)).map(e=>e.date).sort()[0];
  if(x&&x<=addDays(today(),FORM_AHEAD))return{date:x,race:true};
  const until=loadForecast(addDays(today(),FORM_AHEAD),sc).until;
  return until&&until>today()?{date:until,race:false}:null;
}
function formRows(sc){
  const T=today(), g=formGoal(sc), back=loadSeries(addDays(T,-FORM_BACK),addDays(T,-1),sc), at=back.findIndex(r=>r.fit0!=null||r.fat0!=null);
  return{goal:g,rows:(at<0?[]:back.slice(at)).concat(loadForecast(g?g.date:T,sc).rows)};
}
/* The top of an axis: a round number no lower than the largest value, and three equal steps to it. */
function formTop(v){const s=[5,10,20,25,30,40,50,60,80,100,150,200].find(x=>x*3>=v)||Math.ceil(v/300)*100;return s}
let FORMROWS=[];
const formV=x=>x==null?'—':formN(x), formSg=x=>x==null?'—':uiSigned(x,0)||'0';
function formCharts(R,sc){
  const s=R.rows, N=s.length, T=today(), W=formW(), st=formTop(Math.max.apply(null,s.map(r=>Math.max(r.fit0||0,r.fat0||0)))), L=st*3>=1000?42:32, ti=s.findIndex(r=>r.date===T), X=k=>L+k/Math.max(1,N-1)*(W-L-6);
  FORMROWS=s;
  const H=170, Y=v=>H-20-v/(st*3)*(H-32);
  const grid=(y,l,hi)=>'<line x1="'+L+'" x2="'+(W-6)+'" y1="'+y+'" y2="'+y+'" stroke="var(--fg)" stroke-opacity="'+(hi?.35:.12)+'"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end">'+l+'</text>';
  const line=(k,a,b,at)=>{const p=[];for(let i=a;i<=b;i++)if(s[i][k]!=null)p.push(X(i).toFixed(1)+','+Y(s[i][k]).toFixed(1));if(p.length===1&&a===0&&b===ti){const q=p[0].split(',');return'<rect x="'+(q[0]-3)+'" y="'+(q[1]-3)+'" width="6" height="6" rx="1.5" fill="'+(k==='fit0'?'var(--sport,var(--acc))':'var(--fg-3)')+'"/>'}return p.length>1?'<polyline points="'+p.join(' ')+'" fill="none" stroke-linejoin="round" '+at+'/>':''};
  const now=h=>'<line x1="'+X(ti)+'" x2="'+X(ti)+'" y1="4" y2="'+h+'" stroke="var(--fg)" stroke-opacity=".5"/><line class="fm-cur" x1="0" x2="0" y1="4" y2="'+h+'" stroke="var(--fg)" visibility="hidden"/>';
  const fat='stroke="var(--fg-3)" stroke-width="1.5"', fit='stroke="var(--sport,var(--acc))" stroke-width="2.6"', far=X(ti)-L>70, far2=W-6-X(ti)>70;
  const a=[0,1,2,3].map(k=>grid(Y(st*k),formN(st*k))).join('')+now(H-20)+line('fat0',0,ti,fat)+line('fat0',ti,N-1,fat+' stroke-dasharray="3 3"')+line('fit0',0,ti,fit)+line('fit0',ti,N-1,fit+' stroke-dasharray="4 4"')+
    (far?'<text x="'+L+'" y="'+(H-3)+'">'+esc(formDay(s[0].date))+'</text>':'')+'<text class="hi" x="'+X(ti)+'" y="'+(H-3)+'" text-anchor="'+(!far2&&!R.goal?'end':!far?'start':'middle')+'">'+esc(t('form.today'))+'</text>'+
    (far2?'<text x="'+(W-6)+'" y="'+(H-3)+'" text-anchor="end">'+esc(formDay(s[N-1].date))+'</text>':'');
  const fm=Math.max.apply(null,s.map(r=>Math.abs(r.form||0))), mf=[10,20,30,40,50,75,100,150,200].find(v=>v>=fm)||Math.ceil(fm/100)*100, H2=104, Y2=v=>H2/2-v/mf*(H2/2-8), bw=(W-L-6)/N*.8;
  const b=[mf,0,-mf].map(v=>grid(Y2(v),uiSigned(v,0)||'0',v===0)).join('')+s.map((r,k)=>r.form==null?'':'<rect x="'+(X(k)-bw/2).toFixed(1)+'" y="'+Y2(Math.max(0,r.form)).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(.5,Math.abs(Y2(r.form)-H2/2)).toFixed(1)+'" fill="var(--sport,var(--acc))" opacity="'+(k>ti?.4:.85)+'"/>').join('')+now(H2);
  const svg=(h,g,l)=>'<svg class="fm-ch" data-l="'+L+'" viewBox="0 0 '+W+' '+h+'" role="img" aria-label="'+esc(l)+'">'+g+'</svg>', S=loadState(T,sc), say=d=>t('form.day',{date:calDate(d.date,1),a:formV(d.fit0),b:formV(d.fat0),c:formSg(d.form)}), told=[s[0],s[ti],s[N-1]].filter((d,k,l)=>l.indexOf(d)===k).map(say).join('. ');
  if(N<2)return'<div class="card fm-card"><div class="fm-head"><b>'+esc(t('form.fatigue')+' '+formN(S.fatigue))+'</b>'+uiInfo({label:t('form.infoT'),onclick:"formInfo('"+sc+"')"})+'</div>'+formNote(sc)+'</div>';
  return'<div class="card fm-card" onpointerdown="formRead(event)" onpointermove="formRead(event)"><div class="fm-head"><b>'+esc(S.fitness==null?t('form.fatigue')+' '+formN(S.fatigue):t('form.morning',{a:formN(S.fitness),b:formN(S.fatigue)}))+'</b>'+uiInfo({label:t('form.infoT'),onclick:"formInfo('"+sc+"')"})+'</div>'+
    '<p class="tiny muted fm-read" role="status" aria-live="polite">'+esc(t('form.pick'))+'</p>'+svg(H,a,t('form.chart')+'. '+told)+'<div class="fm-lg">'+(S.fitness==null?'':'<span><i class="fit"></i>'+esc(t('form.fitness'))+'</span>')+'<span><i class="fat"></i>'+esc(t('form.fatigue'))+'</span>'+(N-1>ti?'<span><i class="pl"></i>'+esc(t('form.ifPlan'))+'</span>':'')+'</div>'+
    (S.form==null?'':'<div class="fm-head"><b>'+esc(t('form.formNow',{v:uiSigned(S.form,0)||'0',w:formWord(S.word)}))+'</b></div>'+svg(H2,b,t('form.chartF')))+formNote(sc)+'</div>';
}
/* A finger over either chart reads the day under it; the page still scrolls up and down (touch-action: pan-y). */
function formRead(e){
  const svg=e.target.closest&&e.target.closest('.fm-ch'); if(!svg||(e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons))return;
  const r=svg.getBoundingClientRect(), W=svg.viewBox.baseVal.width, L=+svg.dataset.l, x=(e.clientX-r.left)/r.width*W, n=FORMROWS.length, k=clamp(Math.round((x-L)/(W-L-6)*(n-1)),0,n-1), d=FORMROWS[k], card=svg.closest('.fm-card'), at=L+k/Math.max(1,n-1)*(W-L-6);
  card.querySelectorAll('.fm-cur').forEach(l=>{l.setAttribute('x1',at);l.setAttribute('x2',at);l.setAttribute('visibility','visible')});
  card.querySelector('.fm-read').textContent=t('form.day',{date:calDate(d.date,1),a:formV(d.fit0),b:formV(d.fat0),c:formSg(d.form)});
}
function formInfo(sc){
  sheet('<h3>'+esc(t('form.infoT'))+'</h3>'+['form.info1','form.info2','form.info3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join('')+(sc==='all'?'':'<p class="anp">'+esc(t('form.info4',{sport:SCOPE_LABEL[sc]().toLowerCase()}))+'</p>'));
}
/* Twelve weeks: four behind and this one to come, more behind when nothing is planned. Done is full, what is still planned is outlined. */
function formWeeks(sc){
  const ws=weekStart(today()), g=formGoal(sc), ahead=g?Math.min(7,Math.round(loadDiff(ws,weekStart(g.date))/7)):0, from=addDays(ws,-7*(11-ahead)), end=addDays(ws,7*ahead+6);
  const done=loadDays(from,today()), plan=calPlannedLoad(today(),end), part=o=>!o?0:sc==='all'?o.total:o.bySport[sc]||0, out=[];
  for(let k=0;k<12;k++){const m=addDays(from,7*k);let a=0,b=0;for(let d=0;d<7;d++){a+=part(done[addDays(m,d)]);b+=part(plan[addDays(m,d)])}out.push({from:m,a:a,b:b})}
  const max=Math.max.apply(null,out.map(o=>o.a+o.b)); if(!max)return'';
  const W=formW(),H=100,b=(W-8)/12,Y=v=>v/max*(H-36), now=out.findIndex(o=>o.from===ws);
  const read=o=>t(o.b?'form.weekReadP':'form.weekRead',{date:formDay(o.from),a:formN(o.a),b:formN(o.b)});
  const g2=out.map((o,k)=>{const x=4+k*b+3,ha=Y(o.a),hb=Y(o.b),c=(4+k*b+b/2).toFixed(1);return(o.a?'<rect x="'+x.toFixed(1)+'" y="'+(H-18-ha).toFixed(1)+'" width="'+(b-6).toFixed(1)+'" height="'+ha.toFixed(1)+'" rx="2.5" fill="var(--sport,var(--acc))"/>':'')+
    (o.b?'<rect x="'+(x+.7).toFixed(1)+'" y="'+(H-18-ha-hb+.7).toFixed(1)+'" width="'+(b-7.4).toFixed(1)+'" height="'+Math.max(1,hb-1.4).toFixed(1)+'" rx="2.5" fill="none" stroke="var(--fg-3)" stroke-width="1.4" stroke-dasharray="3 2"/>':'')+
    (o.a+o.b&&(max<1000||k===now||o.a+o.b===max&&Math.abs(k-now)>1)?'<text x="'+c+'" y="'+(H-22-ha-hb).toFixed(1)+'" text-anchor="middle">'+formN(o.a+o.b)+'</text>':'')+(k===now||k%3===0&&Math.abs(k-now)>1?'<text'+(k===now?' class="hi"':'')+' x="'+(k===11?W-6:k?c:4)+'" y="'+(H-3)+'" text-anchor="'+(!k?'start':k===11?'end':'middle')+'">'+esc(formDay(o.from))+'</text>':'')}).join('');
  return'<div class="k-group"><div class="sectitle">'+esc(t('form.weeks'))+'</div><div class="card fm-card"><svg class="fm-ch" style="touch-action:auto" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(out.filter(o=>o.a+o.b).map(read).join('. '))+'">'+g2+'</svg>'+
    '<div class="fm-lg"><span><i class="dn"></i>'+esc(t('form.done'))+'</span>'+(out.some(o=>o.b)?'<span><i class="ou"></i>'+esc(t('form.planned'))+'</span>':'')+'</div></div></div>';
}
function formEnd(R,sc){
  if(!R.goal)return''; const r=R.rows[R.rows.length-1], bad=calItems(today(),R.goal.date,sc).filter(i=>i.plan&&!i.fact&&['planned','today','forecast'].indexOf(i.st)>=0&&calPlan(i.plan).load==null).length;
  if(!r||r.fit0==null)return'';
  const c=(v,l)=>'<div><b>'+esc(v)+'</b><small>'+esc(l)+'</small></div>';
  return'<div class="card fm-card"><b class="sm">'+esc(t(R.goal.race?'form.race':'form.end',{date:formDay(R.goal.date)}))+'</b><div class="fm-three">'+c(formN(r.fit0),t('cal.fitness'))+c(uiSigned(r.form,0)||'0',t('cal.form'))+c(formWord(r.word),t('form.state'))+'</div>'+
    '<p class="sm muted">'+esc(t('form.ifAll')+(bad?' '+t('form.unknown',{n:bad}):''))+'</p></div>';
}
/* What a short history will show, and when: three lines with the days each needs. */
function formSoon(S,sc){
  const n=S.ready.days, row=(l,w,ok)=>'<div class="fm-soon'+(ok?' ok':'')+'"><i aria-hidden="true">'+(ok?icon('check',14):'')+'</i><span>'+esc(l)+'</span><small>'+esc(ok?t('form.haveIt'):w)+'</small></div>';
  return'<div class="card fm-card"><b class="sm">'+esc(t('form.soonT'))+'</b>'+row(t('form.sLoad'),t('form.sLoadW'),n>0)+row(t('form.sWeek'),t('form.sWeekW'),n>7)+row(t('form.sFat'),t('form.sDays',{n:LOAD.NEED_FAT}),n>=LOAD.NEED_FAT)+row(t('form.sFit'),t('form.sDays',{n:LOAD.NEED_FIT}),n>=LOAD.NEED_FIT)+formNote(sc)+
    '<p class="sm muted">'+esc(t('form.older'))+'</p>'+uiBtn(t('form.olderBtn'),'importFilesSheet()','')+'</div>';
}
function viewForm(p){
  const sc=p&&(p.sc==='all'||SPORT_FIRST[p.sc])?p.sc:'all', S=loadState(today(),sc), out=[];
  const idle=S.ready.days>=LOAD.NEED_FAT&&formIdle(sc);
  if(idle)out.push('<div class="card fm-card"><p class="sm muted">'+esc(t('form.idle'))+'</p>'+formNote(sc)+'</div>');
  else if(S.ready.days>=LOAD.NEED_FAT){const R=formRows(sc);out.push(formCharts(R,sc),formEnd(R,sc))}
  if(S.ready.days<LOAD.NEED_FIT)out.push(formSoon(S,sc));
  out.push(formWeeks(sc));
  const body=uiBlocks(out.filter(Boolean));
  return uiScreen({title:t('form.title'),body:sc==='all'?body:sportIn(sc,body)});
}
/* ---------- on a sport's page ---------- */
/* Two tiles, the way into the screen: Form and Fitness, or with a short history the week's load and the day Fitness comes. */
function formTiles(sc,soon){
  const S=loadState(today(),sc), go="go('form',{sc:'"+sc+"'})", T=today(); if(!S.ready.days||formIdle(sc))return'';
  if(S.ready.days<LOAD.NEED_FIT)return uiTileGrid([{id:'form-week',title:t('form.tileWeek'),value:Math.round(S.load7),sub:t('form.tileWeekSub'),go:go},
    {id:'form-fit',title:t('form.fitness'),value:null,why:t('form.whyFit',{n:S.ready.days,need:LOAD.NEED_FIT,date:formDay(addDays(T,LOAD.NEED_FIT-S.ready.days))}),go:go}])+(soon?'<div class="fm-after">'+formSoon(S,sc)+'</div>':'');
  const s=loadSeries(addDays(T,-83),T,sc);
  return uiTileGrid([{id:'form',title:t('form.form'),value:formWord(S.word),sub:t('form.tileForm',{v:uiSigned(S.form,0)||'0'}),viz:{spark:s.slice(-42).map(r=>r.form)},go:go},
    {id:'form-fit',title:t('form.fitness'),value:Math.round(S.fitness),sub:t('form.tileFat',{v:formN(S.fatigue)}),viz:{spark:s.map(r=>r.fitness)},go:go}]);
}
/* Done against planned, as two figures. */
function formTwo(x,f){
  const p=calPlan(x), d=calFactSize(f), m=(l,a,b,q)=>a>0?'<div class="cal-m"><span>'+esc(l)+'</span><b>'+esc(q(a))+(b>0?'<i>'+esc(t('cal.of',{v:q(b)}))+'</i>':'')+'</b></div>':'';
  return'<div class="cal-two">'+m(t('cal.time'),d.min,p.min,calHM)+m(t('cal.loadT'),d.load,p.load,formN)+'</div>';
}
/* Today's planned workouts of the sport and the next one after today. A plan nobody made is silence. */
function formToday(sc){
  const T=today(), items=calItems(T,addDays(T,13),sc).filter(i=>i.plan&&i.st!=='skipped'), out=[];
  items.filter(i=>i.date===T).forEach(i=>{
    const x=i.plan, go="go('calItem',{id:"+calArg(x.id)+"})";
    out.push('<div class="card cal-head"><div class="cal-t"><span class="fm-day">'+esc(t('cal.today'))+'</span>'+(i.st==='today'?'':calChip(i.st))+'</div><h3 class="endname">'+esc(calName(x))+'</h3>'+(x.src==='stw'?calGraph(x,44):'')+
      (i.fact?formTwo(x,i.fact):calLine(x)?'<p class="sm muted">'+esc(calLine(x))+'</p>':'')+(i.fact?uiBtn(t('form.open'),calFactOpen(i.fact),''):uiBtn(t('form.openPlan'),go,''))+'</div>');
  });
  const n=items.find(i=>i.date>T);
  if(n)out.push(uiList([uiRow({pic:uiPic('calendar'),raw:true,label:esc(t('form.nextUp',{day:calWd(n.date),name:calName(n.plan)})),sub:esc(calLine(n.plan)),chev:true,onclick:"go('calItem',{id:"+calArg(n.plan.id)+"})"})]));
  return{html:out.length?'<div class="fm-stack">'+out.join('')+'</div>':'',facts:items.filter(i=>i.date===T&&i.fact).map(i=>i.fact.id)};
}
/* The week in seven columns: load done, and what the plan asked for behind it as a dashed outline. */
function formWeekStrip(sc){
  const ws=weekStart(today()), items=calItems(ws,addDays(ws,6),sc), days=[0,1,2,3,4,5,6].map(k=>{
    const d=addDays(ws,k), l=items.filter(i=>i.date===d&&i.st!=='skipped'), sum=(f)=>l.reduce((s,i)=>s+(f(i)||0),0);
    const seen={}, F=l.reduce((o,i)=>o.concat(i.fact?[i.fact]:i.ask||[]),[]).filter(f=>{const k=f.k+f.id;return seen[k]?false:seen[k]=true}).map(f=>calFactSize(f).load);
    return{d:d,a:F.reduce((s,v)=>s+(v||0),0),q:F.some(v=>v==null),p:sum(i=>i.plan&&calPlan(i.plan).load)};
  }), max=Math.max.apply(null,days.map(x=>Math.max(x.a,x.p)));
  if(!max)return'';
  const n=calWeekSummary(ws,sc).unread, h=v=>Math.max(3,v/max*78).toFixed(0), read=x=>calWd(x.d)+' '+(x.q&&!x.a?t('form.unk'):x.a||!x.p?formN(x.a):t('form.planned')+' '+formN(x.p));
  return'<div class="card fm-card fm-strip"><div class="fm-week" role="img" aria-label="'+esc(t('form.strip',{list:days.map(read).join(', ')}))+'">'+days.map(x=>'<div class="'+(x.d===today()?'now':'')+'"><span class="fm-bar">'+(x.p?'<i class="ou" style="height:'+h(x.p)+'px"></i>':'')+(x.a?'<i class="dn" style="height:'+h(x.a)+'px"></i>':'')+(!x.a&&!x.p?'<i class="no"></i>':'')+'</span>'+
    '<b>'+(x.q&&!x.a?'?':x.a||x.p?formN(x.a||x.p):'–')+'</b><small>'+esc(calWd(x.d))+'</small></div>').join('')+'</div>'+
    '<div class="fm-lg"><span><i class="dn"></i>'+esc(t('form.done'))+'</span>'+(days.some(x=>x.p)?'<span><i class="ou"></i>'+esc(t('form.planned'))+'</span>':'')+'<span>'+esc(t('cal.loadT').toLowerCase())+'</span></div>'+(n?'<p class="tiny muted">'+esc(t('cal.unread',{n:n}))+'</p>':'')+'</div>';
}
