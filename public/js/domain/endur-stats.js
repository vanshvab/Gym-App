/* OVERHUMAN — the five sports of the new design and sums over a span (redesign T10).

   Which sport a kind of activity belongs to, and what a sport's workouts add up
   to between two dates. Pure: the list comes in as an argument, nothing is
   written, and dates are 'YYYY-MM-DD' strings compared as strings.

   Layer rule: files under domain/ and core/ never touch the DOM. */

/* A kind of activity (ACT, domain/activities.js) → the sport it is shown under.
   Anything not named here — hiking, walking, skiing, snowboarding, "other", or a
   kind a newer import brings — is 'other', so nothing a person logged is lost. */
const SPORT_OF={strength:'gym',run:'run',treadmill:'run',swim:'swim',bike:'bike',spin:'bike'};
const ENDUR_SPORTS=['bike','run','swim','other'];
function actSport(type){return Object.prototype.hasOwnProperty.call(SPORT_OF,type)?SPORT_OF[type]:'other'}
/* «Інша активність» is the last of any list of sports, however much of it there is (Ivan, 25 Dec: «воно завжди нижнє,
   завжди останнє»): the order the list has otherwise, over sport keys. */
const otherLast=cmp=>(a,b)=>(a==='other')-(b==='other')||cmp(a,b);

/* Newest first, whatever order the list arrived in: "Recent" took the first
   five of the stored list, which after a merge is not the newest five. */
function sportActs(list,sc){return (list||[]).filter(function(a){return a&&actSport(a.type)===sc}).sort(function(x,y){return x.date<y.date?1:x.date>y.date?-1:0})}

/* What the sport's workouts in [from, to) add up to: how many, minutes,
   kilometres and metres climbed. A missing figure counts as nothing. */
function endurSum(list,sc,from,to){
  const out={n:0,dur:0,dist:0,elev:0};
  sportActs(list,sc).forEach(function(a){
    if(!(a.date>=from&&a.date<to))return;
    out.n++;out.dur+=+a.dur||0;out.dist+=+a.dist||0;out.elev+=+a.elev||0;
  });
  return out;
}

/* The last `n` weeks, Monday to Sunday, oldest first, the week of `day` last. */
function endurWeeks(list,sc,n,day){
  const w0=weekStart(day), out=[];
  for(let i=n-1;i>=0;i--){const a=addDays(w0,-7*i);out.push(Object.assign({from:a},endurSum(list,sc,a,addDays(a,7))))}
  return out;
}

/* Whether anything outside the gym has been logged — the Analytics switch
   opens on Overall when it has, on Gym when it has not. */
function endurAny(list){return (list||[]).some(function(a){return a&&actSport(a.type)!=='gym'})}
