/* OVERHUMAN — taking part in the pooled patterns (opt-in)
   The phone sends, at most once a week, the same summaries its own patterns
   screen shows — per entry, the averages with and without it — and nothing
   else: no days, no dates, no account, no age, no weight. The id it sends
   them under is random, made here and kept only in this browser's storage
   (not in the synced state), so the server cannot join it to an account, and
   the request goes without the sign-in token for the same reason.

   Turning it off deletes everything sent under that id, and forgets the id. Each phone has
   an id of its own, so each phone does this for itself: the one it was turned off on at once,
   any other once the answer has reached it (researchSettle), and one with no connection when
   it has one. The id is forgotten only after the server has answered. */

const RCID_KEY='oh_research_cid';
/* The answer is a decision, {v:'yes'|'no', at} (SYNC_DECISIONS, data/sync.js): the later
   one wins on every device, "no" included. Before 20 Dec it was a bare true/false, still read. */
function researchRec(){const v=ST.settings&&ST.settings.research;return v&&typeof v==='object'&&(v.v==='yes'||v.v==='no')?v:null}
const researchOn=()=>{const r=researchRec();return r?r.v==='yes':(ST.settings&&ST.settings.research)===true};
function researchCid(make){
  let c=null; try{c=localStorage.getItem(RCID_KEY)}catch(e){}
  if(!c&&make){
    const a=new Uint8Array(12); crypto.getRandomValues(a);
    c=Array.from(a,b=>b.toString(36).padStart(2,'0')).join('').slice(0,24);
    try{localStorage.setItem(RCID_KEY,c)}catch(e){}
  }
  return c;
}
/* fetch without the account token: anonymity is not a promise in a policy
   but a header that is not sent. */
async function rFetch(method,query,body){
  const res=await fetch('/api/research'+(query||''),{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'omit'});
  return res.json().catch(()=>({}));
}
function researchPayload(){
  const items=[];
  suppMine().forEach(function(x){
    const def=suppDef(x.id), p=suppPattern(x.id); if(!def||!p)return;
    const metrics={};
    p.metrics.forEach(function(m){if(m.enough&&m.with.m!=null&&m.without.m!=null)metrics[m.k]={w:m.with.m,o:m.without.m}});
    if(!Object.keys(metrics).length)return;
    /* A list entry goes by its id; the person's own goes by the name they
       typed, folded on the server. */
    items.push(def.custom?{label:def.n,metrics}:{cat:def.id,label:def.n,metrics});
  });
  return items;
}
/* The answer is no and this phone still has an id: what was sent under it is deleted. */
const researchOff=()=>{const r=researchRec();return r?r.v==='no':(ST.settings&&ST.settings.research)===false};
async function researchSettle(){
  if(!researchOff())return;
  const c=researchCid(false); if(!c)return;
  try{const r=await rFetch('DELETE','',{cid:c});if(!r||!r.ok)return}catch(e){return}
  try{localStorage.removeItem(RCID_KEY)}catch(e){}
}
async function researchSend(force){
  if(!researchOn())return researchSettle();
  const last=ST.settings.researchSent;
  if(!force&&last&&dayGap(last,today())<7)return;
  try{await rFetch('POST','',{cid:researchCid(true),items:researchPayload()});ST.settings.researchSent=today();save()}catch(e){}
}
async function researchRevoke(){
  ST.settings.research={v:'no',at:stampAt()};ST.settings.researchSent=null;save();
  await researchSettle();
}
const RPOOL={};
async function researchPool(id){
  const def=suppDef(id); if(!def)return null;
  const q=def.custom?'?label='+encodeURIComponent(def.n):'?cat='+encodeURIComponent(def.id);
  if(RPOOL[q])return RPOOL[q];
  try{RPOOL[q]=await rFetch('GET',q)}catch(e){RPOOL[q]={enough:false}}
  return RPOOL[q];
}

/* ---------- the consent ---------- */
function researchSheet(){
  const on=researchOn();
  sheet('<h3>'+esc(tr('Спільні закономірності'))+'</h3>'+
    '<p class="sm" style="margin:0;color:var(--fg-2)">'+esc(tr('Добровільно. Твої закономірності по добавках і своїх позначках — анонімно — додаються до спільних, і ти бачиш, що помічали інші люди з тим самим.'))+'</p>'+
    '<div class="rlist">'+
      '<div><b>'+esc(tr('Що надсилається'))+'</b><span>'+esc(tr('Раз на тиждень: назва позначки та середні значення сну, енергії, тренувань, крепатури й темпу ваги — з нею і без неї. Ті самі цифри, що на екрані «Закономірності».'))+'</span></div>'+
      '<div><b>'+esc(tr('Що не надсилається'))+'</b><span>'+esc(tr('Дні й дати, акаунт, пошта, імʼя, вік, вага, їжа, тренування, дози.'))+'</span></div>'+
      '<div><b>'+esc(tr('Як анонімно'))+'</b><span>'+esc(tr('Під випадковим кодом, що живе лише на цьому телефоні, без входу в акаунт. Спільне показується, лише коли за назвою щонайменше 30 людей.'))+'</span></div>'+
      '<div><b>'+esc(tr('Як прочитати'))+'</b><span>'+esc(tr('«У людей, що позначали X, сон у середньому такий-то» — не «X покращує сон»: хто щось приймає, часто міняє водночас і їжу, і сон, і тренування.'))+'</span></div>'+
      '<div><b>'+esc(tr('Відкликати'))+'</b><span>'+esc(tr('Будь-коли тут же. Усе надіслане видаляється одразу.'))+'</span></div>'+
    '</div>'+
    '<a class="linkbtn" href="privacy.html" target="_blank" rel="noopener" style="display:block;margin:12px 0 0">'+esc(tr('Політика конфіденційності'))+'</a>'+
    (on?'<button class="btn block danger" style="margin-top:16px" onclick="researchRevoke().then(function(){toast(tr(\'Участь вимкнено, надіслане видалено\'));setSheet()})">'+esc(tr('Вимкнути й видалити надіслане'))+'</button>'
       :'<button class="btn block primary" style="margin-top:16px" onclick="researchAgree()">'+esc(tr('Погоджуюсь брати участь'))+'</button>'+
        '<button class="btn block" style="margin-top:8px" onclick="setSheet()">'+esc(tr('Не зараз'))+'</button>'));
}
function researchAgree(){
  ST.settings.research={v:'yes',at:stampAt()};ST.settings.researchAt=today();save();
  researchSend(true);toast(tr('Дякую — участь увімкнено'));setSheet();
}
function researchRow(){
  return'<div class="setrow2 setinline"><span>'+esc(tr('Спільні закономірності'))+'</span>'+
    '<button class="btn sm" onclick="researchSheet()">'+esc(tr(researchOn()?'Увімкнено':'Вимкнено'))+'</button></div>'+
    '<p class="tiny dim" style="margin:-2px 0 8px">'+esc(tr('Анонімно ділитись закономірностями по добавках і бачити, що помічали інші. Добровільно, відкликається будь-коли.'))+'</p>';
}
document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{researchSend(false)}catch(e){}},4000)});
