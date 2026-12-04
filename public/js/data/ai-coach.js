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
const AI_COACH={swap:'ai/swap',timeout:9000};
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
      new Promise(res=>setTimeout(()=>res(null),AI_COACH.timeout))]);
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
