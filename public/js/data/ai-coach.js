/* OVERHUMAN — the coach's AI features: the client side
   The ONE place the coach's newer AI features (swap, weekly summary, block
   draft) ask the Worker anything. Each call resolves to something the
   screen can show or to null, and null always means "keep the rule-made
   answer": no account, no key, a spent limit, a slow or broken network, a
   reply the Worker refused. Nothing here is needed for the app to work
   (SECURITY.md: the app works without the AI layer).

   What leaves the device is ids from the catalogue and the rules' own
   reason codes and numbers. Never a name a person typed, never food, never
   a note. */
const AI_COACH={swap:'ai/swap',weekly:'ai/weekly',draft:'ai/draft',timeout:9000,weeklyTimeout:20000,draftTimeout:30000};
/* One answer per question per visit: opening the same screen twice asks once. */
const AI_COACH_MEMO={};


/* The network, with a clock on it: a reply that comes after the person has
   already chosen helps nobody. */
async function aiCoachCall(path,body){
  if(typeof signedIn!=='function'||!signedIn())return null;
  const key=path+'|'+JSON.stringify(body);
  if(AI_COACH_MEMO[key])return AI_COACH_MEMO[key];
  try{
    const r=await Promise.race([api(path,{method:'POST',body:body}),
      new Promise(res=>setTimeout(()=>res(null),path===AI_COACH.draft?AI_COACH.draftTimeout:path===AI_COACH.weekly?AI_COACH.weeklyTimeout:AI_COACH.timeout))]);
    if(!r||r.off)return r&&r.off?{off:true,reason:r.reason}:null;
    AI_COACH_MEMO[key]=r;
    return r;
  }catch(e){return null}
}

/* Rule candidates in, the AI's order and reasons out — or null. Only
   catalogue movements are offered: a movement the lifter made has a name
   they typed, and that stays on the device. The answer is checked again
   here against what was offered. */
async function aiSwapRank(fromId,cands){
  const isCat=id=>CAT.some(e=>e.id===id);
  if(!isCat(fromId))return null;
  const offer=cands.filter(c=>isCat(c.id)).map(c=>({id:c.id,why:c.why.slice()}));
  if(offer.length<2)return null;
  const r=await aiCoachCall(AI_COACH.swap,{from:fromId,lang:LANGUAGE()==='en'?'en':'uk',cands:offer});
  if(!r||r.off||!Array.isArray(r.pick))return r&&r.off?r:null;
  const ok=new Set(offer.map(c=>c.id)), seen=new Set();
  const pick=r.pick.filter(p=>p&&ok.has(p.id)&&!seen.has(p.id)&&seen.add(p.id)&&typeof p.why==='string')
    .map(p=>({id:p.id,why:p.why.slice(0,90)}));
  return pick.length?{pick:pick}:null;
}

/* The weekly report's summary and decision wording, written by the AI from
   the rules' facts — or null. Kept in the state (ST.weekly, through save())
   once it arrives, so the same week opens with the same words on every
   device and offline, and the Worker is not asked again: one generation a
   week. Decision wording is kept only for decisions the rules made. */
function weeklyStore(){if(!ST.weekly||typeof ST.weekly!=='object')ST.weekly={};return ST.weekly}
async function aiWeekly(facts,decs){
  const r=await aiCoachCall(AI_COACH.weekly,weeklyRequest(facts,decs,LANGUAGE()));
  if(!r||r.off)return r&&r.off?r:null;
  const ok=a=>Array.isArray(a)&&a.every(x=>typeof x==='string');
  if(!ok(r.good)||!ok(r.bad)||!ok(r.focus)||!r.focus.length)return null;
  /* The decisions keep the rules' own words: they are what a tap will do. */
  const ai={good:r.good.slice(0,4),bad:r.bad.slice(0,4),focus:r.focus.slice(0,3)};
  const all=weeklyStore(), rec=all[facts.week]||(all[facts.week]={});
  rec.ai=ai; rec.at=Date.now();
  save();
  return ai;
}
/* When the report is due goes to the server, which sends the push at that
   hour in the lifter's time zone. Sent when it changes and again whenever
   it differs from what was last sent (a choice made on another device
   arrives here by sync and is passed on). */
let WEEKLY_PREFS_SENT='';
function weeklyPrefsSync(force){
  if(typeof signedIn!=='function'||!signedIn())return;
  const p=weeklyPref(), tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC');
  const at=ST.settings&&ST.settings.weekly&&ST.settings.weekly.at||0;
  const sig=p.dow+'|'+p.hour+'|'+tz+'|'+at;
  if(!force&&sig===WEEKLY_PREFS_SENT)return;
  const was=WEEKLY_PREFS_SENT; WEEKLY_PREFS_SENT=sig;
  api('ai/weekly-prefs',{method:'POST',body:{dow:p.dow,hour:p.hour,tz:tz,at:at}}).catch(function(){WEEKLY_PREFS_SENT=was});
}
if(typeof setInterval==='function')setInterval(function(){try{weeklyPrefsSync()}catch(e){}},30000);

/* A week laid out by the AI, as the builder's days — or null. Only pooled
   catalogue ids come back; the rules then judge it (draftCheck) like any
   other draft. */
async function aiDraft(inp){
  const req=draftRequest(inp,LANGUAGE());
  const r=await aiCoachCall(AI_COACH.draft,req);
  if(!r||r.off||!Array.isArray(r.days))return r&&r.off?r:null;
  const ok={}; Object.keys(req.pool).forEach(k=>req.pool[k].ex.forEach(id=>{ok[id]=1}));
  const days=r.days.map(d=>({name:String(d&&d.name||'').slice(0,30),
    slots:(d&&Array.isArray(d.slots)?d.slots:[]).filter(s=>s&&ok[s.ex]).map(s=>({exId:s.ex,sets:s.sets,repLow:s.lo,repHigh:s.hi}))}));
  return days.length===inp.days?{days:days}:null;
}
