/* OVERHUMAN — the muscle volume of any stretch of time: a week, a month, three months, a year, all of it, the block or
   the person's own dates (Ivan, 28 Dec: «по виборці за тиждень, місяць, рік там і так далі»).

   Every landmark is a number for a WEEK, so a longer period is told as its average week. What the average is over:
     start  the period's first day, or the first workout ever when that is later: nobody could have trained before it;
     end    the period's last day, or today: days still to come are nobody's rest;
     weeks  the days between the two over seven, never under one: three days of a month are said as they are, not
            multiplied up to a week nobody has trained yet.
   A week without a workout inside it is part of the average, at zero (`idle` says how many, and the screen says it).
   A calendar week is never averaged: it is the plain count of the week, as it always was.

     volPeriod(per, off, own)  the period `off` steps back: {per, off, from, to, start, end, days, weeks, now}
     volAgainst(P, kind)       the period to compare with, or null: 'prev' | 'year' | 'usual'
     volRead(P, o)             its numbers a week, {dir, ind, all, hip, n, idle, weeks, at(mus)}
     volHeld(P, what)          the gyms or the programmes that have workouts in it

   Layer rule: files under domain/ never touch the DOM. */

const VOL_PER=['w','m','q','y','a','d','b'];
const VOL_MET=['sets','kg','n'];

/* The day of the first workout, or null. */
const volFirst=()=>stMemo('volFirst',[],()=>(ST.sessions||[]).reduce((m,s)=>s&&s.date&&(!m||s.date<m)?s.date:m,null));
const volMonth=(d,n)=>{const x=new Date(d+'T00:00:00');return iso(new Date(x.getFullYear(),x.getMonth()+n,1))};   // the first day of the month n months on
const volDays=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
/* The same date another year; 29 February becomes 28. */
function volYearOn(d,n){
  const y=+d.slice(0,4)+n, r=y+d.slice(4), x=new Date(r+'T00:00:00');
  return iso(x)===r?r:y+'-02-28';
}
/* The first day of the block that `to` ends: the active mesocycle's start, or the last 28 days when there is none, or it
   started after `to` or more than a year before (ui/charts.js dzWindow reads the same). */
function volBlockFrom(to){
  const m=(ST.mesos||[]).find(x=>x&&x.active), s=m&&m.start;
  return s&&s<=to&&s>addDays(to,-365)?s:addDays(to,-27);
}
/* own: 'YYYY-MM-DD:YYYY-MM-DD'. null when it is not two dates in order. */
function volOwn(own){
  const p=String(own||'').split(':');
  return p.length===2&&p.every(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&iso(new Date(d+'T00:00:00'))===d)&&p[0]<=p[1]?p:null;
}
function volSpanOf(per,from,to,off){
  const T=today(), F=volFirst(), start=F&&F>from?F:from, end=to>T?T:to, days=start<=end?volDays(start,end):0;
  return{per:per,off:off||0,from:from,to:to,start:start,end:end,days:days,weeks:per==='w'?1:Math.max(1,days/7),now:from<=T&&T<=to};
}
function volPeriod(per,off,own){
  off=Math.max(0,+off||0); const T=today(), W=volOwn(own);
  if(per==='d'&&!W)per='w';
  if(per==='m')return volSpanOf(per,volMonth(T,-off),addDays(volMonth(T,1-off),-1),off);
  if(per==='q')return volSpanOf(per,volMonth(T,-2-3*off),addDays(volMonth(T,1-3*off),-1),off);
  if(per==='y'){const y=+T.slice(0,4)-off;return volSpanOf(per,y+'-01-01',y+'-12-31',off)}
  if(per==='a')return volSpanOf(per,volFirst()||T,T,0);
  if(per==='b'||per==='d'){
    const a=per==='b'?volBlockFrom(T):W[0], b=per==='b'?T:W[1], n=volDays(a,b);
    return volSpanOf(per,addDays(a,-n*off),addDays(b,-n*off),off);
  }
  const a=addDays(weekStart(T),-7*off);
  return volSpanOf('w',a,addDays(a,6),off);
}
/* What a period may be held against. The year before IS the same period a year ago, so a year is not offered it twice;
   all of the record has nothing before it. */
const volKinds=per=>per==='a'?[]:per==='y'?['prev']:['prev','year','usual'];
function volAgainst(P,kind,own){
  if(volKinds(P.per).indexOf(kind)<0)return null;
  if(kind==='prev')return volPeriod(P.per,P.off+1,own);
  if(kind==='year'){
    /* a week against the week of the same weekdays, 52 weeks before; a month against the same month, to its last day */
    if(P.per==='w')return volSpanOf('w',addDays(P.from,-364),addDays(P.to,-364),0);
    if(P.per==='m'||P.per==='q')return volSpanOf(P.per,volMonth(P.from,-12),addDays(volMonth(P.to,-11),-1),0);
    return volSpanOf(P.per,volYearOn(P.from,-1),volYearOn(P.to,-1),0);
  }
  /* The usual week: the average week of the year before the period. Under four weeks of record nothing is usual yet
     (RCV_USUAL_DAYS, domain/recovery.js, S161). */
  const U=volSpanOf('u',volYearOn(P.from,-1),addDays(P.from,-1),0);
  return U.days>=RCV_USUAL_DAYS?U:null;
}

/* One workout's work per muscle, kept until something is saved: ten years of them are read on every tap.
   A set's kilograms go whole to each muscle the movement is for and half to each that assists, as the sets do. */
function volOne(s){
  return stMemoOf('volOne',s,()=>{
    const v=volumeOf([s]), kd={}, ki={};
    (s.entries||[]).forEach(en=>{
      const ex=exById(en.exId); if(!ex||!exCountsVolume(ex))return;
      const k=volOf(en); if(!k)return;
      ex.pri.forEach(m=>kd[m]=(kd[m]||0)+k);
      (ex.sec||[]).forEach(m=>ki[m]=(ki[m]||0)+k*IND_SET);
    });
    return{dir:v.dir,ind:v.ind,raw:volumeOf([s],true).dir,kd:kd,ki:ki};
  });
}
const volGymOf=s=>s.gym||'main';
/* The sessions of a period that count, in the gym and the programme asked for ('' = every one). */
function volSessions(P,o){
  o=o||{};
  return(ST.sessions||[]).filter(s=>s.date>=P.from&&s.date<=P.to&&(!o.gym||volGymOf(s)===o.gym)&&(!o.prog||s.mesoId===o.prog));
}
const volAdd=(to,x)=>{for(const k in x)to[k]=volR((to[k]||0)+x[k])};

/* o: {met, assist, gym, prog}.
   dir, ind, all  the sets a week, direct / assisting (halved) / each done set as 1 — as volumeOf and distSets give them;
   at(muscles)    the number asked for (met, with the assisting work or without) for a muscle or a group, a week;
   val            the same per muscle: what the radar is drawn from. */
function volRead(P,o){
  o=o||{};
  return stMemo('volRead',[P.per,P.from,P.to,o.met||'sets',!!o.assist,o.gym||'',o.prog||''],()=>{
    const ss=volSessions(P,o), met=VOL_MET.indexOf(o.met)>=0?o.met:'sets';
    let weeks=P.weeks;
    /* A programme is averaged over its own days in the period: the months it was not on are not its rest. */
    if(o.prog&&weeks>1&&ss.length){
      const m=ST.mesos.find(x=>x.id===o.prog), d=ss.map(s=>s.date).sort();
      weeks=Math.max(1,volDays(d[0],m&&m.active&&P.now?P.end:d[d.length-1])/7);
    }
    const sum={dir:{},ind:{},raw:{},kd:{},ki:{}};
    ss.forEach(s=>{const v=volOne(s);for(const k in sum)volAdd(sum[k],v[k])});
    const r=x=>weeks===1?x:Math.round(x/weeks*10)/10, per=m=>{const out={};for(const k in m)if(m[k]>0)out[k]=r(m[k]);return out};
    const dir=per(sum.dir), ind=per(sum.ind), all={};
    for(const k in dir)if(sum.raw[k]>sum.dir[k])all[k]=r(sum.raw[k]);
    const days=ss.filter(sessionCounted);
    const at=mus=>{
      if(met==='n')return r(days.filter(s=>{const v=volOne(s);return mus.some(k=>v.dir[k]>0||o.assist&&v.ind[k]>0)}).length);
      const a=met==='kg'?sum.kd:sum.dir, b=met==='kg'?sum.ki:sum.ind;
      const n=mus.reduce((x,k)=>x+(a[k]||0)+(o.assist?b[k]||0:0),0)/weeks;
      return met==='kg'?Math.round(n):Math.round(n*10)/10;
    };
    const val={};
    Object.keys(MUS).forEach(k=>{const v=met==='sets'&&!o.assist?dir[k]||0:at([k]);if(v>0)val[k]=v});
    return{dir:dir,ind:ind,all:all,hip:hipDriveIn(ss),n:days.length,any:ss.length,idle:volIdle(P,ss),weeks:weeks,val:val,at:at};
  });
}
/* Whole weeks, Monday to Sunday, of the period that are over and hold no workout. A calendar week has none to tell of. */
function volIdle(P,ss){
  if(P.per==='w'||!P.days)return 0;
  const had={}; ss.forEach(s=>{had[weekStart(s.date)]=1});
  let n=0, w=weekStart(P.start); if(w<P.start)w=addDays(w,7);
  for(;addDays(w,6)<=P.end;w=addDays(w,7))if(!had[w])n++;
  return n;
}
/* The gyms ('gym') or programmes ('prog') to choose from: those with a workout in the period, and only when there is
   something to tell apart. */
function volHeld(P,what){
  const f=what==='gym'?volGymOf:s=>s.mesoId&&ST.mesos.some(m=>m.id===s.mesoId)?s.mesoId:'', n={};
  volSessions(P).forEach(s=>{const k=f(s);n[k]=(n[k]||0)+1});
  return Object.keys(n).length>1?Object.keys(n).filter(Boolean).sort((a,b)=>n[b]-n[a]):[];
}
