/* OVERHUMAN — a plan to a start, day by day: a workout missed, a tired day, more done than planned
   (Ivan, 28 Dec, of the plan that rebuilds itself: «Це окей, це треба зробити.»)
   Layer rule: files under domain/ never touch the DOM.

   The weeks are counted by domain/start-plan.js, which also asks after a bad week. Here one week is moved about, and never
   made bigger: an offer comes with what was and what will be, waits for a tap and can be taken back.

     staMissed(p)    {k:'missed', x, slot, from, to, at, others}: the longest of this week's missed ones that has a free day left,
                     or `to` null: no day where the plan's rules let it stand. Once a week: the rest are left out. at: what
                     the day holds: '' nothing, 'gym' strength, 'after' it follows leg work
     staTired(p)     {k:'tired', x, slot, signs, easy, swap, first}: today's hard one, why, the easy one instead of it, and the
                     easy one of this week it can change places with
     staMore(p)      {k:'more', w, done, plan}: a week over its plan by more than the biggest step any plan
                     grows by; the plan is not raised
     staMove, staEasy, staSwap, staOut   the answers; each returns what staUndo takes back
     staLeave(a, p)  "as planned", "got it": not asked again about this workout on this day, or about this week

   Where a workout may stand is what stpBuild holds to: no hard or long one beside a hard or long one, none on the day before
   the start or near another start, no hard one in the last two days before it, no day away, no more than the day has time
   for, and never over a tenth past the longest of 30 days. Strength is on the day too: a day without any comes first, and a
   hard or long one never goes to a day with leg work (stpBuild puts it there only when a week has no other day; one missed
   can always be left out). No number of its own: every limit is one the app has already. */

/* A coach leads this sport (docs/team/specs/coach-accounts.md, 2.6): the accepted plan stays as written. The one place;
   nothing sets it yet. Pain and illness come before it. */
const stpLed=p=>!!(p.lead&&p.lead.k==='coach');

/* ---------- a day ---------- */
const staFast=x=>x.kind==='tempo'||x.kind==='int';
/* Hard or long, of any sport but strength: planned and not left out, or done. `not`: entries looked past. */
function staHard(d,not){
  if((calIdx().day[d]||[]).some(x=>not.indexOf(x.id)<0&&!x.skip&&x.sport!=='gym'&&calStatus(x)!=='missed'&&(x.kind==='race'||(x.prep?staFast(x)||x.kind==='long':calHard(x)!=='easy'))))return true;
  return calFacts(d,d).some(f=>{const s=f.sport==='gym'?{}:calFactSize(f);return s.min>0&&s.load/s.min*60>=FUEL.HARD_PER_H});
}
/* Strength on this very day, done, on the calendar or likely by the program: 'legs' with leg work in it, 'gym' without or not
   known, '' none. The weekdays of stpGym are the coming two weeks' and would miss yesterday's, or one put on a day by hand. */
const staLegs=l=>(l||[]).some(e=>e&&loadKindOf(exById(e.exId))===LOAD.KIND.lower);
function staGym(d){
  const l=calItems(d,d,'gym').filter(i=>i.fact||i.st!=='skipped'&&i.st!=='missed'); if(!l.length)return'';
  return l.some(i=>{if(i.fact&&i.fact.k==='sess')return staLegs(i.fact.rec.entries);const x=i.plan, m=x&&x.meso&&(ST.mesos||[]).find(y=>y&&y.id===x.meso.id), g=m&&m.days&&m.days[x.meso.d];return staLegs(g&&g.slots)})?'legs':'gym';
}
/* What stands in the way of a hard or long one there; an easy one minds only strength on the same day. */
const staAt=(d,heavy)=>staGym(d)?'gym':heavy&&staGym(addDays(d,-1))==='legs'?'after':'';
/* May a workout {km, k, fast} of plan p stand on day d? not: the entries that leave their own days. */
function staFits(p,q,d,not){
  const sp=p.sports[0], T=today(), own=p.own||{}, heavy=q.fast||q.k==='long', end=stfRaced(p)?p.to:'';
  if(d<T||end&&(d>=addDays(end,-1)||q.fast&&dayGap(d,end)<3)||stpRaces(sp,p.to,String(p.race||'').slice(2)).some(r=>Math.abs(dayGap(d,r.date))<2))return false;
  if((own.away||[]).some(a=>d>=a.from&&d<=a.to))return false;
  if((calIdx().day[d]||[]).some(x=>x.sport===sp&&!x.skip&&not.indexOf(x.id)<0)||calFacts(d,d).some(f=>f.sport===sp))return false;
  if(heavy&&[-1,1].some(n=>staHard(addDays(d,n),not))||heavy&&(staHard(d,not)||staGym(d)==='legs'))return false;
  /* as in stpBuild: the long one is run a little slower than the pace the week is counted at */
  const m=wdOf(d)>4?own.tWe:own.tWk; if(m&&q.km>m/60*stpEasy(staBy(p),{kmh:p.base.kmh},sp)*.96+staSlack(sp))return false;
  const before=stpActs(sp,addDays(d,-STP_LONG.DAYS),T).map(a=>a.km).concat(prepEntries(p).filter(x=>!x.off&&!x.skip&&x.date>=T&&x.date<d&&not.indexOf(x.id)<0).map(x=>x.dist||0));
  return q.km<=STP_LONG.UP*Math.max(0,...before)+staSlack(sp);
}
const staBy=p=>{const sp=p.sports[0], by=(p.by||{})[sp]||'min';return by==='pace'&&!(stpThr(sp)>0)?'min':by};
/* What rounding may add, km: a tenth of the sport's step, so ten metres of a swim and never more than 50 of a run. */
const staSlack=sp=>Math.min(.05,STP_DAY.STEP[sp]/10);
/* The best day of a list: with nothing on it, then one with strength, then the day after legs; one the person runs on; soonest. */
function staBest(p,days,heavy){
  const cost=d=>['','gym','after'].indexOf(staAt(d,heavy))*2+(p.days.indexOf(wdOf(d))<0?1:0), c={};days.forEach(d=>{c[d]=cost(d)});
  return days.slice().sort((a,b)=>c[a]-c[b]||(a<b?-1:1))[0]||null;
}
/* This week's workouts as the calendar has them, each with what it asks for; an entry changed by hand is as it was left. */
function staRows(p){
  const T=today(), w=p.weeks[stpWeekOf(p,T)]; if(T<p.from||T>p.to||!w)return{w:null,l:[]};
  return{w:w,l:stpWeek(p,w).filter(r=>r.x).map(r=>{const x=r.x, s=r.slot, own=x.kind!==s.k;return Object.assign(r,{st:calStatus(x),q:{km:x.dist||s.km,k:x.kind,fast:staFast(x)||!own&&s.hard>0}})})};
}

/* ---------- one missed ---------- */
function staMissed(p){
  const T=today(), sp=p.sports[0], {w,l}=staRows(p); if(!w||w.slots.some(s=>s.mv))return null;
  const miss=l.filter(r=>r.date<T&&r.st==='missed'&&r.q.km>0); if(!miss.length)return null;
  /* kilometres of the week no plan has: a workout done on another day is not missed, and one cut short is not run whole again */
  let extra=0;
  for(let d=w.from;d<=T;d=addDays(d,1))extra+=stpSum(calLink(d).loose.filter(f=>f.k==='act'&&f.sport===sp&&f.rec.dist>0&&!loadEbike(f.rec)).map(f=>+f.rec.dist));
  l.filter(r=>r.st==='more').forEach(r=>{const f=calLink(r.date).by[r.x.id].fact;extra+=Math.max(0,(+f.rec.dist||0)-r.q.km)});
  const all=stpSum(miss.map(r=>r.q.km)), rank=r=>r.q.k==='long'?0:r.q.fast?1:2, can=miss.filter(r=>extra+r.q.km<=all+(CAL.OVER-1)*r.q.km+1e-6).sort((a,b)=>rank(a)-rank(b)||b.q.km-a.q.km);
  if(!can.length)return null;
  const tired=staSigns(p).length>0, ahead=[];for(let d=T;d<=addDays(w.from,6);d=addDays(d,1))ahead.push(d);
  for(const r of can){
    const to=staBest(p,ahead.filter(d=>!(d===T&&tired&&rank(r)<2)&&staFits(p,r.q,d,[r.x.id])),rank(r)<2);
    if(to)return{k:'missed',x:r.x,slot:r.slot,w:w.w,from:r.date,to:to,at:staAt(to,rank(r)<2),others:miss.filter(o=>o!==r).map(o=>o.x.id)};
  }
  const r=can[0]; return rank(r)<2?{k:'missed',x:r.x,slot:r.slot,w:w.w,from:r.date,to:null,at:'',others:miss.filter(o=>o!==r).map(o=>o.x.id)}:null;
}

/* ---------- a tired day ---------- */
/* What the app already says about today, each by its own rule and with its numbers; nothing known is nothing said:
     mark   a leg place is marked (avoid.js)            ill   an illness still lasts (ill.js), past the days the plan waits
     back   the first workout of this sport after an illness that ended within the last week
     sleep, hrv   last night under the person's own usual (day-ready.js)
     pulse  resting pulse over the person's own usual (activities.js)
     legs   the legs are still inside their hours after a workout of another sport (cardio-rest.js, S43)
     load   five of seven mornings very tired (train-load.js)   sore   legs strongly sore today, for a swim the upper body (soreness.js)
     feel   the last two of the plan felt hard (start-own.js) */
function staSigns(p){
  const T=today(), out=[], m=sportMarked(p.sports[0]), r=dayReady(T), load=loadWarnings(T).find(x=>x.code==='tired'), sore=soreStrongNow().filter(k=>CARDIO_REST[p.sports[0]==='swim'?'UPPER':'LEGS'].indexOf(k)>=0), l=stpDid(p).slice(0,STP_SOFT.ROW);
  if(m)out.push({k:'mark',area:m});
  if(illNow())out.push({k:'ill'});
  /* back: an illness ended in the last days and no workout of this sport has been done since: the first one back is
     offered easier in every sport, as the gym's first one is (domain/ill.js illBack; check 5 point 5). The days are
     STP_TURN.ILL: past them the plan asks about the whole week away instead (stpAway). */
  const ie=illNow()?'':illLastEnd();
  if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&ie&&ie<=T&&dayGap(ie,T)<STP_TURN.ILL&&!stpActs(p.sports[0],ie,T).length)out.push({k:'back',date:ie});
  if(r.sleep&&r.sleep.low)out.push({k:'sleep',v:r.sleep.v,usual:r.sleep.mean});
  if(r.hrv&&r.hrv.low)out.push({k:'hrv',v:r.hrv.v,usual:r.hrv.mean});
  const rh=rhrState(T), lc=legsCardio();
  if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&rh&&rh.high)out.push({k:'pulse',v:rh.v,usual:Math.round(rh.mean)});
  if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&lc&&actSport(lc.act.type)!==p.sports[0])out.push({k:'legs',sport:actSport(lc.act.type),date:lc.act.date,load:Math.round(lc.load)});
  if(load)out.push({k:'load',days:load.nums.days,of:load.nums.of});
  if(sore.length)out.push({k:'sore',mus:sore});
  if(l.length===STP_SOFT.ROW&&l.every(x=>x.feel==='hard'))out.push({k:'feel',n:STP_SOFT.ROW});
  return out;
}
const staKey=x=>'calm:'+x.id+':'+x.date;
/* The same kilometres easy; a long one with a firm part stays the long one, without it. */
/* part: the share of a long one that is left on a morning with two or more readings worse than usual. */
function staEasySlot(p,s,km,part){
  const sp=p.sports[0], by=staBy(p), long=s.k==='long', climb=s.eff>0&&s.km>0&&!!stmGround(p.ground), trail=climb||long&&s.eff>0&&p.goal.up>0, f=part||1, cut=v=>f<1?Math.min(v,Math.max(stpDn(v*f,STP_DAY.STEP[sp]),STP_DAY.MIN[sp])):v;
  let r=stpSlot(sp,by,stpEasy(by,{kmh:p.base.kmh},sp),s.d,long?'long':'easy',cut(trail?s.eff:km||s.km),0);
  if(climb)r=stmClimb(r,s.up/s.km);else if(trail)r=stfTrail([{slots:[r]}],p.goal.km,p.goal.up)[0].slots[0];
  return Object.assign(r,{s:s.s,calm:true},s.mv?{mv:true}:{});
}
function staTired(p){
  /* the longest too, on a morning the shared verdict calls easy (domain/one-week.js) or with a marked place or an illness */
  const T=today(), {w,l}=staRows(p), all=staSigns(p), bad=(typeof WKO_ON==='object'&&WKO_ON.verdict)&&(wkoReady(T).word==='easy'||all.some(s=>s.k==='mark'||s.k==='ill'||s.k==='back')), r=l.find(x=>x.date===T&&x.st==='today'&&(x.q.fast||x.q.k==='long'&&bad)&&x.q.km>0); if(!w||!r)return null;
  const d=learnRead().dec[staKey(r.x)]; if(d&&d.choice==='plan')return null;
  /* what felt hard has been answered when this one was made softer already */
  const signs=all.filter(s=>s.k!=='feel'||!r.slot.soft), short=!r.q.fast&&r.q.k==='long'; if(!signs.length)return null;
  /* pain and illness are not over by Thursday, so there is no changing places then */
  const can=signs.some(s=>s.k==='mark'||s.k==='ill'||s.k==='back')||r.q.k==='long'?[]:l.filter(y=>y.date>T&&y.st==='planned'&&y.q.k==='easy'&&y.date<=addDays(w.from,6)&&staFits(p,r.q,y.date,[r.x.id,y.x.id])), day=staBest(p,can.map(y=>y.date),true), y=can.find(z=>z.date===day);
  return{k:'tired',x:r.x,slot:r.slot,w:w.w,signs:signs,short:short,easy:staEasySlot(p,r.slot,r.q.km,short?STP_LIGHT.LONG:1),swap:y?{x:y.x,slot:y.slot,date:y.date,at:staAt(y.date,true)}:null,first:y&&signs.every(s=>['sleep','hrv','sore','pulse','legs'].indexOf(s.k)>=0)?'swap':'easy'};
}

/* ---------- more than planned ---------- */
/* This week, or the one just ended: over its plan by more than the demanding size may grow in a week. Another start counts as planned;
   the last week is the start's own. */
function staMore(p){
  const T=today(), sp=p.sports[0], U=STP_UP.hard, i=stpWeekOf(p,T); if(T<p.from)return null;
  for(const w of [p.weeks[i],p.weeks[i-1]]){
    if(!w||w===p.weeks[p.weeks.length-1]&&stfRaced(p))continue;
    const end=addDays(w.from,6), plan=stpKm(w)+stpSum(calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sp&&x.date>=w.from&&x.date<=end).map(x=>x.dist||0)), done=stpDone(sp,w.from,end), d=learnRead().dec['more:'+p.id+':'+w.w];
    if(plan>0&&done>Math.max(plan*(1+U.by),plan+U[sp])+1e-6&&!(d&&d.choice==='plan'))return{k:'more',w:w.w,done:done,plan:stpR(plan)};
  }
  return null;
}

/* ---------- the week of an offer ---------- */
/* Seven days, Monday first: [{date, l: [{sport, slot, hard, to}]}]. to: 'gone' it leaves this day or was missed, 'new' it comes
   here, '' it stays. Beside the plan's own: strength, a start, and hard work of another sport; those have no slot. */
function staStrip(p,a){
  const {w,l}=staRows(p); if(!w)return[];
  const day={}, put=(d,o)=>(day[d]=day[d]||[]).push(o), sp=p.sports[0], own={}, slot=r=>r.x.kind===r.slot.k?r.slot:{k:r.x.kind}, out=[a.x.id].concat(a.others||[]), swap=a.k==='tired'&&a.first==='swap'&&a.swap;
  l.forEach(r=>{own[r.x.id]=1;if(r.st==='skipped')return;const gone=out.indexOf(r.x.id)>=0||r.st==='missed'||swap&&swap.x.id===r.x.id;put(r.date,{sport:sp,slot:slot(r),to:gone?'gone':''})});
  const of=id=>slot(l.find(r=>r.x.id===id));
  if(a.k==='missed'&&a.to)put(a.to,{sport:sp,slot:of(a.x.id),to:'new'});
  if(swap){put(a.x.date,{sport:sp,slot:of(swap.x.id),to:'new'});put(swap.date,{sport:sp,slot:of(a.x.id),to:'new'})}
  else if(a.k==='tired')put(a.x.date,{sport:sp,slot:a.easy,to:'new'});
  calItems(w.from,addDays(w.from,6)).forEach(i=>{
    const x=i.plan, f=i.fact, k=x?x.sport:f.sport; if(x&&own[x.id]||i.st==='skipped'||i.st==='missed')return;
    const s=f&&k!=='gym'?calFactSize(f):null, hard=x&&x.kind==='race'||(s?s.min>0&&s.load/s.min*60>=FUEL.HARD_PER_H:k!=='gym'&&calHard(x)!=='easy');
    if(k==='gym'||k===sp||hard)put(i.date,{sport:k,slot:null,hard:!!hard,to:''});
  });
  return[0,1,2,3,4,5,6].map(n=>{const d=addDays(w.from,n);return{date:d,l:day[d]||[]}});
}

/* ---------- the answers ---------- */
const staHas=id=>calAll().find(x=>x.id===id);
/* set: {entry id: {d: the day it goes to, slot: its new content, mv}}. The plan itself is changed, so its weeks, the calendar
   and what is sent to a watch are one; an entry the person changed by hand is theirs, and then the calendar alone is. */
function staDo(p,set,out){
  const ids=Object.keys(set), rows=ids.map(id=>calGet(id)), was=ids.concat(out||[]).map(id=>Object.assign({},staHas(id))), u={p:p.id,v:0,weeks:p.weeks,since:stpDecided(p),was:was,at:{}};
  if(rows.some(x=>!x))return null;
  if(ids.length&&!rows.some(x=>prepByHand(x,p))){
    const of=(w,s)=>set['p:'+p.id+':'+w.w+':'+s.s];
    const q=prepRebuild(p.id,{since:u.since,weeks:p.weeks.map(w=>w.slots&&w.slots.some(s=>of(w,s))?Object.assign({},w,{slots:w.slots.map(s=>{const c=of(w,s);return c?Object.assign({},c.slot||s,c.d?{d:dayGap(w.from,c.d)}:{},c.mv?{mv:true}:{}):s}).sort((a,b)=>a.d-b.d)}):w)});
    u.v=q.v;
  }else if(ids.length)calWrite(rows.map(x=>{
    const c=set[x.id], w=p.weeks.find(y=>y.w===x.prep.w), e=c.slot&&prepEntry(p,w,c.slot);
    return Object.assign({},x,c.d?{date:c.d}:{},e?{src:e.src,kind:e.kind,dur:e.dur,dist:e.dist,zone:e.zone,steps:e.steps,stw:'',prep:{id:x.prep.id,w:x.prep.w,s:x.prep.s,rev:x.prep.rev,v:x.prep.v}}:{});
  }));
  if(out&&out.length)calWrite(out.map(id=>Object.assign({},calGet(id),{skip:true})));
  was.forEach(x=>{u.at[x.id]=staHas(x.id).at});
  return u;
}
/* As it was before the answer. What was changed since stays as it is. */
function staUndo(u){
  const p=u&&prepGet(u.p); if(!p)return false;
  const back=u.was.filter(x=>{const y=staHas(x.id);return y&&y.at===u.at[x.id]}); let done=false;
  if(u.v&&p.v===u.v){prepRebuild(p.id,{weeks:u.weeks,since:u.since});done=true}
  const hand=back.filter(x=>!u.v||prepByHand(staHas(x.id),p)); if(hand.length){calWrite(hand);done=true}
  return done;
}
const staSay=(key)=>{learnState().dec[key]={choice:'plan',at:Date.now()};return save()};
const staMove=(p,a)=>a&&a.to?staDo(p,{[a.x.id]:{d:a.to,mv:true}},a.others):null;
const staOut=(p,a)=>a?staDo(p,{},[a.x.id].concat(a.others)):null;
const staEasy=(p,a)=>a?staDo(p,{[a.x.id]:{slot:a.easy}}):null;
const staSwap=(p,a)=>a&&a.swap?staDo(p,{[a.x.id]:{d:a.swap.date},[a.swap.x.id]:{d:a.x.date}}):null;
const staLeave=(a,p)=>staSay(a.k==='more'?'more:'+p.id+':'+a.w:staKey(a.x));
