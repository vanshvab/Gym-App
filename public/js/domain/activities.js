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
function rmAct(id){ ST.activities=acts().filter(a=>a.id!==id); return save() }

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
const actsIn=(from,to)=>acts().filter(a=>a.date>=from&&a.date<to);

function actWeek(n){
  const st=weekStart(today()), out=[];
  for(let i=n-1;i>=0;i--){const ws=addDays(st,-7*i);
    const list=actsIn(ws,addDays(ws,7));
    out.push({ws,n:list.length,dur:sum(list.map(a=>a.dur||0)),dist:sum(list.map(a=>a.dist||0))});}
  return out;
}
