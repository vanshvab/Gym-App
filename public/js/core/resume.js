/* OVERHUMAN — where the app opens (redesign T05; docs/redesign/flows.md § 4,
   architecture.md § 5). Pure: no DOM, no storage. ui/workout-bar.js reads and
   writes the record (saveUI / restoreUI) and asks here where to go.

   The rules, in the order they are checked:
     1  the first run is not finished        -> the first run (nothing here)
     2  the address carries a link           -> the link (nothing here)
     3  a place recorded at most 30 min ago  -> that tab, that stack of screens,
                                                that scroll (forms refill from
                                                their drafts by themselves)
     4  a workout is open                    -> the logger (or "Finish", if that
                                                is where the person was)
     5  otherwise                            -> the cold tab, at the top

   Rule 3 stands above rule 4 (Ivan, Q5): someone who left the workout for
   Food and comes back five minutes later is in Food, with the workout bar.
   A "warm" return — the page was never killed — moves nothing; this runs only
   when the page starts.

   The record lives in localStorage['overhuman.ui'], outside ST: it is the
   position of a finger, not the person's data, and never syncs or exports.
     v:2  {v:2, tab, nav:[{screen,params}], ys:[scroll per level], logY, at:ms}
     v:1  {tab, at:'log'|'finish'|null, y}   — the logger's place, with no time
*/
const RESUME_MS=30*60*1000;
/* The gym tab: a workout left open opens the logger on it. A cold start opens
   the first tab, Health (Ivan, 11 Dec) — the caller passes it as has.cold; this
   is only the fallback when it does not. */
const RESUME_COLD_TAB='train';
/* Screens that cannot be drawn from saved state alone: the camera, the chat,
   the check of an import, deleting the account, Claude's request for access,
   following a route (GPS starts from "Start" only, Ivan, 24 Dec).
   The stack is cut at the first of them — the person lands on its parent. */
const NOT_RESUMABLE=['bpCam','chat','progImport','progReview','erase','eraseStart','eraseStay','claude','trailGo'];

/* The stored text -> a record, or null when there is none or it cannot be
   read. A v:1 record is the logger's place with no time: it can never be
   "fresh", only tell rule 4 where in the logger the person was. */
function resumeRead(raw){
  let u=null;
  try{u=typeof raw==='string'?JSON.parse(raw):raw}catch(e){return null}
  if(!u||typeof u!=='object'||Array.isArray(u))return null;
  if(u.v===2){
    if(typeof u.tab!=='string'||!Array.isArray(u.nav))return null;
    const nav=[];
    for(const x of u.nav){
      if(!x||typeof x.screen!=='string')return null;
      nav.push({screen:x.screen,params:x.params&&typeof x.params==='object'?x.params:{}});
    }
    const ys=Array.isArray(u.ys)?u.ys.map(function(y){return Math.max(0,+y||0)}):[];
    return {v:2,tab:u.tab,nav:nav,ys:ys,logY:Math.max(0,+u.logY||0),at:+u.at||0};
  }
  if(u.v==null&&typeof u.tab==='string'){
    const nav=u.at==='log'?[{screen:'log',params:{}}]:u.at==='finish'?[{screen:'log',params:{}},{screen:'finish',params:{}}]:[];
    return {v:1,tab:u.tab,nav:nav,ys:[],logY:Math.max(0,+u.y||0),at:0};
  }
  return null;
}

/* rec  a record from resumeRead (or null)
   now  the time, in ms
   has  {onboarding, link, draft, cold (the tab a cold start opens, default RESUME_COLD_TAB), tab(id) -> {tab, nav} a saved name restores to
        (nav: screens an alias opens over it) or null, screen(name) -> whether
        the app can draw that screen}
   -> {tab, nav, y, logY, fresh} — where to open; or null when rule 1 or 2
      decides and the place is left as it is. */
function resumeTarget(rec, now, has){
  has=has||{};
  if(has.onboarding||has.link)return null;
  const cold={tab:has.cold||RESUME_COLD_TAB,nav:[],y:0,logY:0,fresh:false};
  if(!rec)return has.draft?{tab:RESUME_COLD_TAB,nav:[{screen:'log',params:{}}],y:0,logY:0,fresh:false}:cold;
  /* A record naming a screen the app does not have is not a place: it is
     dropped whole rather than half-drawn. */
  const known=typeof has.screen==='function'?has.screen:function(){return true};
  if(rec.nav.some(function(x){return !known(x.screen)}))return has.draft?{tab:RESUME_COLD_TAB,nav:[{screen:'log',params:{}}],y:0,logY:rec.logY,fresh:false}:cold;
  const rt=typeof has.tab==='function'?has.tab(rec.tab):{tab:rec.tab,nav:[]};
  const tab=rt&&rt.tab;
  if(rt&&rt.nav&&rt.nav.length&&!rec.nav.length)rec={v:rec.v,tab:rec.tab,nav:rt.nav,ys:rec.ys,logY:rec.logY,at:rec.at};
  const inLog=rec.nav.length&&(rec.nav[rec.nav.length-1].screen==='log'||rec.nav[rec.nav.length-1].screen==='finish');
  const fresh=rec.v===2&&rec.at>0&&now-rec.at>=0&&now-rec.at<=RESUME_MS;
  if(fresh&&tab){
    let cut=rec.nav.findIndex(function(x){return NOT_RESUMABLE.indexOf(x.screen)>=0});
    if(cut<0)cut=rec.nav.length;
    const nav=rec.nav.slice(0,cut);
    /* the logger without a workout is nothing to come back to */
    const live=has.draft?nav:nav.filter(function(x){return x.screen!=='log'&&x.screen!=='finish'});
    return {tab:tab,nav:live,y:live.length===rec.nav.length?(rec.ys[live.length]||0):0,logY:rec.logY,fresh:true,
      ys:rec.ys.slice(0,live.length+1)};
  }
  if(has.draft){
    /* the logger: the same tab and step if that is where the person was */
    if(inLog&&tab)return {tab:tab,nav:rec.nav.filter(function(x){return x.screen==='log'||x.screen==='finish'}),y:0,logY:rec.logY,fresh:false};
    return {tab:RESUME_COLD_TAB,nav:[{screen:'log',params:{}}],y:0,logY:rec.logY,fresh:false};
  }
  return cold;
}
