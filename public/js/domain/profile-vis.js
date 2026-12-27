/* OVERHUMAN — what others see in one's profile: the choice, and the profile itself out of the state.

   Ivan, 27 Dec 2026: «показувати за вибором людини що інші бачать в її профілі. Детальний вибір і одна кнопка зверху
   яка приховує або відкриває все». Strangers: «Бачать. Просто обмежено. Імʼя фото і можливо опис якщо є».
   «Показувати профіль важливо. Щоб його можна було знайти.» The label Pro always shows. Pronouns are optional, chosen
   by the person, and nothing is worked out from them, nor they from anything.

   Three decisions, each stamped with `at` (data/sync.js SYNC_DECISIONS):
     settings.profVis  {on, strangers, hide:'program,sports', mine:'<programme id>,…', at}
     profile.bio       {v, at}
     profile.pron      {v, at}      a key of PV_PRON, or '~' and the person's own words
   `hide` names what is closed, so a block added to the app later is a line in PV_KEYS and, when it shows something
   others never saw, in PV_CLOSED. No record is "not answered": others see what they saw before, and nothing new.
   The city and the weekly plan have a permission of their own (profile.locShare, settings.planShare), read here and
   never copied. The server holds the same line (worker/profile.js): what is hidden is not sent to it.

   Pure: no DOM. pvStats is the Worker's as well. */
const PV_KEYS=['photo','bio','pron','online','fig','stats','program','pdays','pweek','padd','sports','history','wex','wsets','wpr','wtime','wprog','compare'];
const PV_CLOSED=['program','sports'];        // new to others: closed until the person opens them
const PV_FOUND=['photo','bio'];              // what a person is found by: the top switch leaves it
const PV_BIO=160, PV_PRON_MAX=24;             // @source S384 — our own limits
/* The same international forms in every language, so they are values and not texts to translate (Ivan, 27 Dec, of the
   translated ones: «Не правильні займенники», «Укр були проблеми»). */
const PV_PRON_FORMS={she:'she/her',he:'he/him',they:'they/them',shethey:'she/they',hethey:'he/they'};
const PV_PRON=Object.keys(PV_PRON_FORMS);
const PV_DAYS=28;                            // @source S384 — "the last 4 weeks"

function pvRec(st){const r=((st||ST).settings||{}).profVis;return r&&typeof r==='object'&&typeof r.on==='boolean'?r:null}
const pvList=v=>String(v||'').split(',').filter(Boolean);
function pvHide(st){const r=pvRec(st);return r?pvList(r.hide):PV_CLOSED.slice()}
const pvOn=st=>{const r=pvRec(st);return!r||r.on};
/* The eye of a thing, whatever the top switch says … */
const pvEye=(k,st)=>pvHide(st).indexOf(k)<0;
/* … and whether others get it. */
const pvOpen=(k,st)=>(pvOn(st)||PV_FOUND.indexOf(k)>=0)&&pvEye(k,st);
const pvStrangers=st=>{const r=pvRec(st);return!!(r&&r.strangers===true)};
/* The board and Compare show weights: they need the workouts, the exercises and the sets open (worker/profile.js). */
const pvCompareNeeds=st=>['history','wex','wsets'].every(k=>pvEye(k,st));

function pvEdit(ch){
  const r=pvRec()||{};
  ST.settings.profVis=Object.assign({on:pvOn(),strangers:pvStrangers(),hide:pvHide().join(','),mine:r.mine||''},ch,{at:stampAt()});
  save();
}
function pvEyeSet(k,open){
  if(PV_KEYS.indexOf(k)<0)return;
  const h=pvHide().filter(x=>x!==k); if(!open)h.push(k);
  pvEdit({hide:h.join(',')});
}
/* The one button on top: off hides all but what a person is found by; on opens everything on this screen. */
const pvAll=on=>pvEdit(on?{on:true,hide:''}:{on:false});

const pvWords=(k,st)=>{const r=((st||ST).profile||{})[k];return r&&typeof r==='object'&&typeof r.v==='string'?r.v:''};
const pvLine=(v,n)=>String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,n);
/* The description and the pronouns, saved together. The first answer here makes the choice a made one. */
function pvAboutSet(bio,pron){
  const b=pvLine(bio,PV_BIO), p=PV_PRON.indexOf(pron)>=0||!pron?String(pron||''):'~'+pvLine(String(pron).replace(/^~/,''),PV_PRON_MAX), at=stampAt();
  if(b!==pvWords('bio'))ST.profile.bio={v:b,at:at};
  if(p!==pvWords('pron')&&p!=='~')ST.profile.pron={v:p,at:at};
  pvEdit({});
}

/* ---------- the programme ---------- */
const pvPlan=()=>(ST.mesos||[]).find(m=>m.active&&!m.archived)||null;
/* A programme that may be somebody else's: friends get its name until the person says it is theirs. */
function pvAsk(m){
  const p=m&&sharePackOf('program',m.id,false), r=pvRec();
  return!!(p&&shareAsk(p).length&&pvList(r&&r.mine).indexOf(m.id)<0);
}
function pvMine(id){const r=pvRec();pvEdit({mine:pvList(r&&r.mine).filter(x=>x!==id).concat(id).slice(-30).join(',')})}
function pvProgram(){
  const m=pvPlan(), p=m&&sharePackOf('program',m.id,false); if(!p)return null;
  const s=planStatus(m), one=p.programs[0];
  return{name:one.name,color:one.color,icon:one.icon,days:one.days.length,goal:pvLine(planLook(m).goal,80),pack:p,mine:!pvAsk(m),
    week:s.weeks?{w:Math.min(s.week,s.weeks),of:s.weeks,pct:Math.min(100,Math.round(s.day/Math.max(1,s.days)*100))}:null};
}

/* ---------- the last four weeks ----------
   rows: [{date, prs}]. A week starts on Monday; the running one counts once it has a workout and does not break the
   row before that. */
function pvStats(rows,day){
  const D=864e5, ms=d=>Date.parse(d+'T00:00:00Z'), t=ms(day), since=t-(PV_DAYS-1)*D, mon=x=>x-((new Date(x).getUTCDay()+6)%7)*D;
  const weeks={}; let n=0, prs=0;
  rows.forEach(r=>{const d=ms(r.date);if(!(d<=t+D))return;weeks[mon(d)]=1;if(d<since)return;n++;prs+=+r.prs||0});
  let w=mon(t), row=0; if(!weeks[w])w-=7*D;
  while(weeks[w]){row++;w-=7*D}
  return{n:n,prs:prs,weeks:row};
}

/* ---------- what the server gets ----------
   Hidden things are left out here and dropped there again. */
function pvBody(){
  const r=pvRec(); if(!r)return null;
  const p=pvOpen('program')?pvProgram():null, l=locShared()?locPlace():null, pron=pvWords('pron');
  return{at:r.at,on:r.on,strangers:r.strangers===true,hide:pvHide().filter(k=>PV_KEYS.indexOf(k)>=0),
    bio:pvOpen('bio')?pvWords('bio'):'',pron:pvOpen('pron')?pron.replace(/^~/,''):'',
    city:l&&r.on?{country:l.country,city:l.city||'',cityUk:l.cityUk||''}:null,
    sports:pvOpen('sports')?smoShown().filter(k=>k!=='other').join(','):'',
    program:p?{pack:pvEye('pdays')&&p.mine?p.pack:{programs:[Object.assign({},p.pack.programs[0],{own:[],days:p.pack.programs[0].days.map(d=>({name:'',slots:[{x:'x',sets:1}]}))})]},
      goal:p.goal,mine:p.mine,w:p.week?p.week.w:0,of:p.week?p.week.of:0,pct:p.week?p.week.pct:0}:null};
}
if(typeof module!=='undefined'&&module.exports)module.exports={PV_KEYS,PV_FOUND,PV_BIO,PV_PRON_MAX,PV_DAYS,pvStats};
