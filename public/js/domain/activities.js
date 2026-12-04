/* OVERHUMAN — activities
   Every non-strength session: run, swim, bike, hike, snow.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Activities — a strength session is one kind of training, not the only one.
   Everything logged here sits beside mesocycle sessions in history,
   weekly load and the feed.
   ============================================================ */
const ACT={
  strength :{n:'Зал',        f:['dur'],                  u:'🏋'},
  run      :{n:'Біг',        f:['dist','dur','elev','hr'],u:'🏃'},
  treadmill:{n:'Доріжка',    f:['dist','dur','hr'],      u:'🏃'},
  swim     :{n:'Плавання',   f:['dist','dur','hr'],      u:'🏊'},
  bike     :{n:'Велосипед',  f:['dist','dur','elev','hr'],u:'🚴'},
  spin     :{n:'Велотренажер',f:['dist','dur','hr'],     u:'🚴'},
  hike     :{n:'Хайк',       f:['dist','dur','elev'],    u:'🥾'},
  walk     :{n:'Ходьба',     f:['dist','dur','hr'],      u:'🚶'},
  snowboard:{n:'Сноуборд',   f:['dur','elev'],           u:'🏂'},
  ski      :{n:'Лижі',       f:['dist','dur','elev'],    u:'⛷'},
  other    :{n:'Інше',       f:['dur'],                  u:'•'}
};
const FIELD={dist:['Дистанція','км'],dur:['Тривалість','хв'],elev:['Набір висоти','м'],hr:['Середній пульс','уд/хв']};
const TRI=['swim','bike','run'];

function acts(){ if(!ST.activities)ST.activities=[]; return ST.activities }
function addAct(a){
  acts().push(Object.assign({id:uid(),date:today(),source:'manual'},a));
  acts().sort((x,y)=>x.date<y.date?1:-1); save();
}
/* An activity that came from a watch export is remembered as deleted, so the
   next, newer archive does not bring it back. */
function rmAct(id){
  const a=acts().find(x=>x.id===id);
  if(a&&a.ext){ST.extGone=ST.extGone||[];if(ST.extGone.indexOf(a.ext)<0)ST.extGone.push(a.ext)}
  ST.activities=acts().filter(x=>x.id!==id); return save();
}

/* Pace reads differently per sport; show the one that sport is judged by. */
function paceOf(a){
  if(!a.dur)return '';
  if(a.type==='swim'&&a.dist){
    const sPer100=(a.dur*60)/(a.dist*10);
    return fmtDur(Math.round(sPer100))+' /100 м';
  }
  if(a.dist&&(a.type==='run'||a.type==='treadmill')){
    return fmtDur(Math.round(a.dur*60/a.dist))+' /км';
  }
  if(a.dist)return (a.dist/(a.dur/60)).toFixed(1)+' км/год';
  return '';
}
/* A strength session from a watch is the same session the logger holds, when
   the logger has one that day: counted once, by the logger. */
const actsIn=(from,to)=>acts().filter(a=>a.date>=from&&a.date<to&&
  !(a.type==='strength'&&ST.sessions.some(s=>s.date===a.date)));

function actWeek(n){
  const st=weekStart(today()), out=[];
  for(let i=n-1;i>=0;i--){const ws=addDays(st,-7*i);
    const list=actsIn(ws,addDays(ws,7));
    out.push({ws,n:list.length,dur:sum(list.map(a=>a.dur||0)),dist:sum(list.map(a=>a.dist||0))});}
  return out;
}

/* ============================================================
   Recovery — what a watch measured overnight and through the day
   ST.daily holds one object per date (domain/garmin.js lists the fields).
   ============================================================ */
const dailyDates=()=>Object.keys(ST.daily||{}).sort();
/* The newest day that has the field, with its date, or null. */
function dailyLast(k){
  const D=ST.daily||{}, ds=dailyDates();
  for(let i=ds.length-1;i>=0;i--){const v=D[ds[i]][k];if(v!=null)return{date:ds[i],v:v}}
  return null;
}
/* Mean of a numeric field over the n days up to and including `to`. Days
   without it are left out, not counted as zero; fewer than three: null. */
function dailyAvg(k,n,to,pick){
  const D=ST.daily||{}, vals=[];
  pick=pick||(x=>x);
  for(let i=0;i<n;i++){const d=D[addDays(to,-i)];if(!d||d[k]==null)continue;const v=pick(d[k]);if(v!=null&&isFinite(v))vals.push(+v)}
  return vals.length>=3?Math.round(avg(vals)*10)/10:null;
}
