/* OVERHUMAN — running with no start, and a start on a trail (Ivan, 28 Dec, of the picture nostart-trail-2026-12-28:
   «Так, напевно, роби професійно»)

   A plan of domain/start-plan.js that has no start of its own, or a start that climbs. The plan is kept, laid on the calendar
   and synced as any other (domain/prep.js); p.free says which kind it is:
     'c25k'   from nothing to 30 minutes of running: nine weeks of runs and walks, three days a week, NHS Couch to 5K
     'solo'   a start the person runs alone on a day of their choosing: an ordinary plan, the start a calendar entry
     'base'   running regularly: the week held and grown, no start; eight weeks at a time, then eight more
   A trail start is an ordinary plan whose goal has `up`, the metres climbed: it is counted as the flat distance of the same
   effort, and the long runs then climb as the start does.

     stfEff(km, up)          the flat kilometres of the same effort
     stfTrail(weeks, km, up) the weeks of a trail plan as they are run: the long ones shorter and climbing
     stfC25k(from, days)     the nine weeks of runs and walks; for a swim the ten weeks of STF_SWIM0 ('c25k' is "from nothing")
     stfC25kMake(days)       the plan made, its runs on the calendar
     stfC25kDays(p, days)    the weeks ahead on other days
     stfC25kAgain(p)         this week once more, the weeks after it one later
     stfBaseQ(q)             what a plan to run regularly is counted from: a goal it grows towards and a far date
     stfBaseSizes(q)         the three sizes of it, eight weeks each
     stfBaseMake(q)          the plan made
     stfBaseMore(p)          eight weeks more, counted from what was done

   Layer rule: domain/ never touches the DOM. */

/* The runs of Couch to 5K, week by week: each a list of minutes, running and walking by turns, starting with running; a
   week whose three runs differ has three lists. A brisk walk of five minutes comes before and after each one.
   @source S470 */
const STF_C25K={WARM:5,COOL:5,DAYS:3,WEEKS:[
  [[1,1.5,1,1.5,1,1.5,1,1.5,1,1.5,1,1.5,1,1.5,1]],
  [[1.5,2,1.5,2,1.5,2,1.5,2,1.5,2,1.5]],
  [[1.5,1.5,3,3,1.5,1.5,3]],
  [[3,1.5,5,2.5,3,1.5,5]],
  [[5,3,5,3,5],[8,5,8],[20]],
  [[5,3,8,3,5],[10,3,10],[25]],
  [[25]],
  [[28]],
  [[30]]]};
/* Swimming from nothing to a kilometre without stopping: ten weeks of three pool sessions, each the week's pieces
   [how many, metres, seconds of rest at the wall], growing about 100 m a week, the last week one kilometre straight.
   @source S475 */
const STF_SWIM0={DAYS:3,KM:1,WEEKS:[[8,25,40],[10,25,30],[6,50,40],[8,50,30],[5,100,40],[6,100,30],[4,200,40],[3,300,45],[2,500,60],[1,1000,0]]};
/* A trail start: 100 metres climbed weigh as one flat kilometre. @source S471 */
const STF_TRAIL={PER:100};
/* Running regularly: eight weeks at a time, counted towards a start this many weeks away that never comes, so the weeks
   only grow and are never tapered. @source S472 */
const STF_BASE={WEEKS:8,FAR:16};

const STF_FREE=['c25k','solo','base'];
const stfIs=(p,k)=>!!(p&&p.free===k);
/* A plan with a start of its own on the calendar. */
const stfRaced=p=>!!(p&&p.race);

/* ---------- a trail ---------- */
const stfEff=(km,up,sp)=>stpR(km+(up>0?up/stfPer(sp):0));
/* Metres climbed in a real kilometre of the start. */
const stfPerKm=(km,up)=>km>0&&up>0?up/km:0;
/* A long run of so many flat kilometres becomes a shorter one that climbs as the start does; its time stays, since the
   effort is the same. The other runs stay flat, and fast work is on hills (stfTrailOwn). */
function stfTrail(weeks,km,up){
  const r=stfPerKm(km,up); if(!r)return weeks;
  const f=1+r/STF_TRAIL.PER;
  return weeks.map(w=>Object.assign({},w,{slots:(w.slots||[]).map(function(s){
    if(s.k!=='long')return s;
    const real=stpDn(s.km/f,STP_DAY.STEP[s.sp]||.5)||stpR(s.km/f), k=real/s.km;
    const st=s.st?s.st.map(x=>Array.isArray(x[1])?[x[0],x[1].map(y=>y[4]==='m'?[y[0],Math.round(y[1]*k/10)*10].concat(y.slice(2)):y)]:x[4]==='m'?[x[0],Math.round(x[1]*k/10)*10].concat(x.slice(2)):x):null;
    return Object.assign({},s,{km:real,up:Math.round(real*r/10)*10,eff:s.km,st:st});
  })}));
}
/* A trail plan's fast work is on hills unless the person chose otherwise. */
const stfTrailOwn=own=>own&&own.kinds&&own.kinds.length?own:Object.assign({},own,{kinds:['hill']});
/* The top of a build as it is run. */
function stfTrailTop(b,q){
  const l=stmTrailOf(b.weeks,q);
  return{week:stpR(Math.max(0,...l.map(stpKm))),long:Math.max(0,...[].concat(...l.map(w=>(w.slots||[]).filter(s=>s.k==='long').map(s=>s.km)))),up:Math.max(0,...[].concat(...l.map(w=>(w.slots||[]).map(s=>s.up||0))))};
}

/* ---------- from nothing ---------- */
/* Three days of the chosen, as far apart as they can be: a day off between runs. */
function stfThree(days){
  const l=days.slice().sort((a,b)=>a-b); if(l.length<=STF_C25K.DAYS)return l;
  let best=null, gap=-1;
  for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)for(let k=j+1;k<l.length;k++){
    const x=[l[i],l[j],l[k]], g=Math.min(x[1]-x[0],x[2]-x[1],7-x[2]+x[0]);
    if(g>gap){gap=g;best=x}
  }
  return best;
}
/* One run as steps of the calendar ([k, seconds]) and its minutes: of running, and in all. */
function stfRun(l){
  const sec=m=>Math.round(m*60), st=[['warm',sec(STF_C25K.WARM)]];
  /* the same run and walk over and over is one repeat */
  const pairs=[];for(let i=0;i+1<l.length;i+=2)pairs.push([l[i],l[i+1]]);
  const same=pairs.length>1&&pairs.every(p=>p[0]===pairs[0][0]&&p[1]===pairs[0][1]);
  if(same){st.push([pairs.length,[['work',sec(pairs[0][0])],['rest',sec(pairs[0][1])]]]);if(l.length%2)st.push(['work',sec(l[l.length-1])])}
  else l.forEach((m,i)=>st.push([i%2?'rest':'work',sec(m)]));
  st.push(['cool',sec(STF_C25K.COOL)]);
  const run=l.filter((_,i)=>i%2===0).reduce((a,m)=>a+m,0), all=l.reduce((a,m)=>a+m,0)+STF_C25K.WARM+STF_C25K.COOL;
  return{st:st,run:run,min:Math.round(all*10)/10,top:Math.max(...l.filter((_,i)=>i%2===0))};
}
/* A pool session of the swim from nothing: its pieces as steps, its metres and its longest piece. */
function stfSwim(r){
  const [n,m,rest]=r, work=['work',m,null,null,'m'];
  return{st:n>1?[[n,[work,['rest',rest]]]]:[work],km:stpR(n*m/1000),top:m};
}
const stfWeeksOf=sp=>sp==='bike'?BKF_ZERO.WEEKS:sp==='swim'?STF_SWIM0.WEEKS:STF_C25K.WEEKS;
/* The nine weeks from a Monday, on three days. The slot's distance is 0: the plan asks for minutes. A swim's ten weeks ask for
   metres: each session its pieces and their rest. */
function stfC25k(from,days,first,sp){
  const d=stfThree(days), w0=first||1;
  if(sp==='bike')return bkf0(from,d,w0);
  if(sp==='swim')return STF_SWIM0.WEEKS.slice(w0-1).map(function(r,k){
    const w=w0+k, x=stfSwim(r);
    return{w:w,from:addDays(from,7*k),phase:w<=4?'base':w<=7?'build':'peak',light:false,slots:d.map((day,i)=>{const y=swdFirst(x,w,i);return{s:day,d:day,sp:'swim',k:'easy',f:'learn',min:0,km:y.km,zone:null,st:y.st,hard:0,top:y.top}})};
  });
  return STF_C25K.WEEKS.slice(w0-1).map(function(runs,k){
    const w=w0+k;
    return{w:w,from:addDays(from,7*k),phase:w<=4?'base':w<=6?'build':'peak',light:false,slots:d.map(function(day,i){
      const r=stfRun(runs[Math.min(i,runs.length-1)]);
      return{s:day,d:day,sp:'run',k:'easy',f:'walk',min:Math.round(r.min),km:0,zone:null,st:r.st,hard:0,run:r.run,top:r.top};
    })};
  });
}
/* The longest stretch of running a week asks for, in minutes. */
const stfTop=w=>Math.max(0,...(w.slots||[]).map(s=>s.top||0));
function stfC25kMake(days,sp){
  sp=sp==='swim'||sp==='bike'?sp:'run';
  const d=stfThree(days); if(d.length<STF_C25K.DAYS)return null;
  const from=stpFrom(), weeks=stfC25k(from,d,1,sp), B=stpBase(sp), old=stpOn(sp);
  if(old)prepStop(old.id);
  return prepMake({free:'c25k',goal:{km:sp==='swim'?STF_SWIM0.KM:sp==='bike'?BKF_ZERO.KM:5,sec:null,name:''},race:'',sports:[sp],level:'new',from:from,to:addDays(weeks[weeks.length-1].from,6),by:{[sp]:'min'},
    base:stpKeep(B),gym:stpGym(),size:'easy',days:d,pain:false,rules:1,weeks:weeks});
}
/* The weeks still ahead on other days; this week keeps what is behind it. */
function stfC25kDays(p,days){
  const d=stfThree(days); if(d.length<STF_C25K.DAYS||!stfIs(p,'c25k'))return null;
  const T=today(), i=stpWeekOf(p,T), begun=T>=p.from, keep=begun?p.weeks.slice(0,i+1):[], next=begun?addDays(weekStart(T),7):p.from;
  const sp=p.sports[0], weeks=keep.concat(stfC25k(next,d,begun?p.weeks[i].w+1:1,sp)).filter(w=>w.w<=stfWeeksOf(sp).length);
  return{days:d,to:addDays(weeks[weeks.length-1].from,6),weeks:weeks};
}
/* This week again next week: what NHS says to do when a week was too much. */
function stfC25kAgain(p){
  if(!stfIs(p,'c25k'))return null;
  const T=today(), i=stpWeekOf(p,T), cur=p.weeks[i]; if(!cur||T<p.from)return null;
  const d=p.days, again=stfC25k(addDays(cur.from,7),d,cur.w,p.sports[0]).slice(0,1).map(w=>Object.assign({},w,{again:true}));
  const later=p.weeks.slice(i+1).map(w=>Object.assign({},w,{from:addDays(w.from,7)}));
  const weeks=p.weeks.slice(0,i+1).concat(again,later).map((w,k)=>Object.assign({},w,{w:k+1}));
  return{weeks:weeks,to:addDays(weeks[weeks.length-1].from,6)};
}

/* ---------- running regularly ---------- */
/* The goal a plan to run regularly grows towards: the longest start whose least week the person already runs, and a date
   far enough that the eight weeks never reach its last ones. */
function stfBaseQ(q){
  const B=stpBase(q.sport), l=stpGoals(q.sport).filter(r=>B.week>=r[2]&&B.long>=r[3]), g=(l.length?l[l.length-1]:stpGoals(q.sport)[0])[0];
  return Object.assign({},q,{km:g,date:addDays(stpFrom(),7*STF_BASE.FAR-1),race:''});
}
const stfCut=b=>b&&Object.assign({},b,{weeks:b.weeks.slice(0,STF_BASE.WEEKS),top:{week:stpR(Math.max(0,...b.weeks.slice(0,STF_BASE.WEEKS).map(stpKm))),
  long:Math.max(0,...[].concat(...b.weeks.slice(0,STF_BASE.WEEKS).map(w=>(w.slots||[]).filter(s=>s.k==='long').map(s=>s.km))))},ok:true});
/* As stpSizes, with eight weeks in each size. A size is never closed for want of time: there is no start to be ready for. */
function stfBaseSizes(q){
  const S=stpSizes(stfBaseQ(q));
  S.list.forEach(function(r){if(r.b){r.b=stfCut(r.b);if(r.shut&&r.shut.code==='time')delete r.shut}});
  if(!S.pick){const r=S.list.find(x=>!x.shut);S.pick=r?r.size:null}
  return S;
}
function stfBaseMake(q){
  const Q=stfBaseQ(q), S=stfBaseSizes(q), r=S.list.find(x=>x.size===q.size); if(S.stop||!r||r.shut)return null;
  const o=S.o, old=stpOn(q.sport), weeks=r.b.weeks; if(old)prepStop(old.id);
  return prepMake({free:'base',goal:{km:Q.km,sec:null,name:''},race:'',far:Q.date,sports:[q.sport],level:o.base.level,from:o.from,to:addDays(weeks[weeks.length-1].from,6),
    by:{[q.sport]:o.by},base:stpKeep(o.base),gym:o.gym,size:q.size,days:q.days.slice().sort((a,b)=>a-b),pain:!!q.pain,rules:1,weeks:weeks});
}
/* Eight weeks more, on the same days and size, from what was really done. */
function stfBaseMore(p){
  if(!stfIs(p,'base'))return null;
  if(stmMode(p))return stmMore(p);
  return stfBaseMake({sport:p.sports[0],days:p.days,size:p.size,pain:p.pain});
}
