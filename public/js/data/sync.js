/* OVERHUMAN — the account's data on every device
   Until now an account carried only the feed: everything else lived in one
   browser, so a second phone, a laptop or the home-screen app (which on
   iPhone has storage of its own, apart from Safari) started empty and asked
   the first-run questions again. Now the whole of ST travels with the
   account.

   What travels: ST, minus the session token (`cloud`) and a workout in
   progress (`draft`). What never does: the intimate store, which is not in ST
   at all (core/private.js, SECURITY.md) — this file cannot send what it
   cannot see.

   How: the server keeps one snapshot and a revision number. Every change is
   sent a few seconds later with the revision this copy started from. Used one
   device after another — the ordinary case — the newer snapshot simply
   replaces the older, deletions included. If two devices changed things
   between syncs, the server answers with its copy and the two are merged:
   records are joined by id, so nothing logged on either side is lost; a
   record deleted on one side while the other was offline may come back.

   Layer rule: files under domain/ and core/ never touch the DOM or the network.
*/

/* 'forms' is what is being typed right now and not saved (core/drafts.js):
   it belongs to this device and this moment, not to the account. */
/* 'forms' is what is being typed right now and not saved (core/drafts.js):
   it belongs to this device and this moment, not to the account. */
/* 'trails' is a route's heart, its done mark and day, and an own file's name (domain/routes.js): together they say where the
   person went and when, and the privacy policy promises My map and its places stay on the phone. */
const SYNC_SKIP=['cloud','draft','forms','invite','trails'];   // invite: a link opened on this phone and not yet answered (ui/crew-look.js)
let SYNCT=null, SYNCING=null, SYNCAGAIN=false, LASTPULL=0;
/* Set while a push is pulling first to put its own history back, so the
   pull's own push does not turn around and do it again. */
let SYNCFIX=false;

function syncSnapshot(){
  const o={};
  /* The cycle goes into the account only with its own consent: until then
     neither ST.cycle nor a tombstone, a time or a journal line that speaks of
     it goes out (core/private.js privLocal; the server takes them out too,
     whatever arrives: worker/consent.js cycleCut). */
  const keep=syncCycHere();
  /* Left out only when it holds something — the test the server applies
     (worker/consent.js cycleCut): the empty record (no answer, no
     period, no day) is no health data, and dropping it would change the
     snapshot, and so the hash, the moment a consent is answered, as if the
     state had news (test/reads-dont-write.test.js). */
  const cy=ST.cycle, cyFull=!!(cy&&typeof cy==='object'&&((Array.isArray(cy.periods)&&cy.periods.length)||(Array.isArray(cy.days)&&cy.days.length)||cy.has||cy.ask||cy.pg));
  Object.keys(ST).forEach(k=>{if(SYNC_SKIP.indexOf(k)<0&&!(keep&&k==='cycle'&&cyFull))o[k]=ST[k]});
  if(syncGearHere()&&gearAny(o.gear))delete o.gear;      // only on this phone without its own yes (core/gear-keep.js)
  if(keep){
    const less=(f,re)=>{if(!syncRec(o[f]))return;const g={};let n=0;for(const k in o[f])if(re.test(k))n++;else g[k]=o[f][k];if(n)o[f]=g};
    less('gone',/^cyc(day)?:/);
    less('stamps',/^(pick:|rec:)?cyc(le|day)?[.:]/);
    const f=syncCycFood(o.food,(o.profile||{}).sex);
    if(f)o.food=f;
    if(Array.isArray(o.synclog)&&o.synclog.some(syncCycLine))o.synclog=o.synclog.filter(e=>!syncCycLine(e));
  }
  return o;
}
/* The cycle is kept on this phone only, for want of its own consent. */
const syncCycHere=()=>typeof privLocal==='function'&&privLocal();
/* The gear likewise: until its question is answered yes (core/gear-keep.js). */
const syncGearHere=()=>typeof gearHere==='function'&&gearHere();
/* A line of the sync's journal about one of the cycle's lists (SYNC_HISTORY). */
const syncCycLine=e=>/period first days|cycle days/.test(JSON.stringify(e)||'');
/* The two places in the diet's records that say something of the cycle: a check-in held for the
   water around a period, and a plan measured over one cycle's length (worker/consent.js cycleCut).
   A copy without them, or null when there are none. */
function syncCycFood(f,sex){
  if(!syncRec(f))return null;
  const w=x=>syncRec(x)&&x.why==='water', p=syncRec(f.plan)?f.plan:null;
  const c=Array.isArray(f.checkins)&&f.checkins.some(w), last=!!p&&p.last==='water';
  const days=!!p&&p.days!=null&&[28,21,14].indexOf(p.days)<0&&sex!=='m';
  if(!c&&!last&&!days)return null;
  const out=Object.assign({},f);
  if(c)out.checkins=f.checkins.map(x=>{if(!w(x))return x;const y=Object.assign({},x);delete y.why;return y});
  if(last||days){out.plan=Object.assign({},p);if(last)out.plan.last=null;if(days)delete out.plan.days}
  return out;
}
/* The account's copy came without them: this phone keeps what it says of its own records. */
function syncCycFoodKeep(out,local){
  const a=syncRec(out)&&out.food, b=syncRec(local)&&local.food;
  if(!syncCycHere()||!syncRec(a)||!syncRec(b))return out;
  const same=(x,y)=>syncRec(x)&&syncRec(y)&&x.date===y.date&&x.kcal===y.kcal&&x.tdee===y.tdee;
  const held=(Array.isArray(b.checkins)?b.checkins:[]).filter(x=>syncRec(x)&&x.why==='water');
  if(held.length&&Array.isArray(a.checkins))a.checkins=a.checkins.map(x=>syncRec(x)&&x.why===undefined&&held.some(y=>same(x,y))?Object.assign({},x,{why:'water'}):x);
  if(same(a.plan,b.plan)){
    if(a.plan.days==null&&b.plan.days!=null)a.plan=Object.assign({},a.plan,{days:b.plan.days});
    if(a.plan.last==null&&b.plan.last==='water')a.plan=Object.assign({},a.plan,{last:'water'});
  }
  return out;
}
/* FNV-1a: a cheap fingerprint, so an unchanged state is not sent again. */
function syncHash(s){
  let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}
  return (h>>>0).toString(36)+':'+s.length;
}

/* ---------- gzip, where the browser has it ---------- */
async function syncPack(json){
  if(typeof CompressionStream!=='function')return{enc:'json',data:json};
  const buf=await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const b=new Uint8Array(buf); let bin='';
  for(let i=0;i<b.length;i+=0x8000)bin+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));
  return{enc:'gzip64',data:btoa(bin)};
}
/* What arrives, unpacked: what was erased by choice goes from both copies first, before either is compared with the other
   (data/wipe.js). */
const syncOpen=async(enc,data)=>{const s=await syncUnpack(enc,data);return typeof wipeSettle==='function'?wipeSettle(s):s};
async function syncUnpack(enc,data){
  if(enc!=='gzip64')return JSON.parse(data);
  const bin=atob(data), b=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}

/* ---------- merging two copies ----------
   `a` is the side that wins where both hold the same thing; `b` fills in
   whatever `a` does not have. Lists of records are joined by their identity,
   maps key by key, plain values taken from `a`. */
function syncKey(x){
  if(!x||typeof x!=='object')return'v:'+JSON.stringify(x);
  if(x.id!=null)return'i:'+x.id;
  if(x.sig!=null)return's:'+x.sig;
  if(x.date!=null&&x.name==null)return'd:'+x.date;     // a day's weight, a day's tape
  if(x.name!=null)return'n:'+x.name;                    // a recent food
  return'j:'+JSON.stringify(x);
}
/* a wins, b fills the gaps — except that a DEFAULT is not an answer.

   The third argument is the matching slice of blank(): the value this field
   has when nobody has touched it. Without it the merge could only tell apart
   null and undefined, and everything else counted as a decision — so an
   account nobody had filled in beat the device where the lifter had just
   filled it in. The name was '' and won; the targets were 0, which is how
   store.js says "not measured yet", and won; the goal was 'bulk', which is
   simply what blank() starts at, and won over a cut chosen a minute ago.
   Compared with the default, all three are the same bug and this is the
   whole of the fix. */
/* ---------- a decision, and when it was made ----------

   Everything below merges field by field, which is right for a store that
   grows — two devices each adding weigh-ins — and wrong for a CHOICE. A
   choice is one thing: the phase's rate, its length and its "still needs
   aiming" flag were decided together in one tap and mean nothing apart.
   Merged field by field they came back as a mixture of two decisions, and
   a field the lifter had cleared could not be cleared at all, because the
   other side still had it and an absence cannot win against a value.

   That is the whole of "I have chosen the rate three times today": one
   device still held the un-aimed phase, changed something of its own, and
   the merge read the old flag and the old rate straight back off it.

   So a record may carry `at` — when the person decided it. Then:
     · both sides stamped  → the newer decision, whole, shape and all;
     · one side stamped    → the decision beats a copy nobody decided;
     · neither             → field by field, exactly as before.
   Whole, because half of Tuesday's decision joined to half of Friday's is
   a decision nobody made. Nothing is stamped unless a person chose it, so
   a record the app built by itself never beats one the lifter set.

   Two devices' clocks can disagree by a few minutes. One device never
   stamps two decisions alike (stampAt, core/store.js), so an equal `at` is
   two devices deciding in the same millisecond. Then the record whose JSON
   sorts later wins, on both devices alike: "this device wins" kept each
   phone's own answer for ever, and the two never agreed again. Equal JSON is
   the same answer, and either copy will do.                              */
const syncAt=x=>(x&&typeof x==='object'&&!Array.isArray(x)&&typeof x.at==='number'&&isFinite(x.at))?x.at:null;
/* a's decision wins over b's: later, or — at the same moment — the one that sorts later */
function syncNewer(a,b){
  const ta=syncAt(a)||0, tb=syncAt(b)||0;
  if(ta!==tb)return ta>tb;
  return JSON.stringify(a)>=JSON.stringify(b);
}
/* `inRec`: the two sides are the same record, matched by id inside a list. A list INSIDE a
   record — a plan day's movements, a day's slots, a workout's exercises and their sets — has
   no ids of its own, so joining it by content made every changed movement a second one: a set
   count raised on one device came back as the bench press planned twice, a corrected set as
   the exercise logged twice (integration audit A5, P0-1, P0-2). Such a list is one answer and
   is taken whole from the side that wins the record, never joined. */
function syncMerge(a,b,d,inRec){
  if(a===undefined||a===null)return b;
  if(b===undefined||b===null)return a;
  const ta=syncAt(a), tb=syncAt(b);
  if(ta!==null||tb!==null){
    if(ta!==null&&tb!==null)return Object.assign({},syncNewer(a,b)?a:b);
    return Object.assign({},ta!==null?a:b);
  }
  if(inRec&&(Array.isArray(a)||Array.isArray(b)))return a;
  if(Array.isArray(a)&&Array.isArray(b)){
    const seen={}, out=[];
    a.forEach(x=>{seen[syncKey(x)]=out.length;out.push(x)});
    b.forEach(function(x){
      const k=syncKey(x);
      if(!(k in seen)){seen[k]=out.length;out.push(x);return}
      /* The same record on both sides. Keeping `a` whole throws away every
         field only `b` has: one check-in measured on the phone (waist, hips)
         and finished on the laptop (chest) came back as half of itself, and
         nothing said so. The two are merged by the same rules as everything
         else — `a` wins where both answered, `b` fills the gaps, and a
         record carrying `at` is still taken whole from whoever decided
         later. */
      const i=seen[k];
      if(syncRec(out[i])&&syncRec(x))out[i]=syncMerge(out[i],x,undefined,true);
    });
    return out;
  }
  if(typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
    const out={}, dd=(d&&typeof d==='object'&&!Array.isArray(d))?d:null;
    Object.keys(b).forEach(k=>out[k]=b[k]);
    Object.keys(a).forEach(k=>out[k]=syncMerge(a[k],b[k],dd?dd[k]:undefined,inRec));
    return out;
  }
  if(d!==undefined&&a===d&&b!==d)return b;
  /* And an empty string loses even where there is no default to compare
     with: it is the absence of an answer in every field it can appear in. */
  if(a===''&&typeof b==='string'&&b!=='')return b;
  return a;
}
/* ---------- a decision is a decision, however the state arrives ----------

   A push REPLACES the account's copy; it does not merge. So a device that
   is behind — a tab left open, an old phone, a restored backup — writes its
   whole stale state over the newer one, and the next device to pull takes
   that whole state back, because a pull with nothing changed locally takes
   the account's copy entire.

   That bypassed every rule written to protect a decision: the phase's
   stamp, the per-field times for a setting, the tombstones. Ivan chose the
   same rate four times because of it, and the journal names the moment —
   "the account handed back a phase with no rate ... this device had
   bulk/slow at 1796589157757, the account 0".

   So the rules are applied on EVERY path, not only on a merge. A record
   carrying `at` is a decision: if this device holds a newer one than the
   state arriving, this device keeps it. Which records those are is listed
   here, once. */
/* oddOk: "it is correct" about a kind of strange set, per movement (domain/validate.js). The list
   stays one JSON array with no comment inside it: test/thresholds.test.js reads it as JSON. */
const SYNC_DECISIONS=[['food','phase'],['food','race'],['food','year'],['food','rswap','*'],['food','rshopx','*'],['learn','dec','*'],['profile','lmSet','*'],['profile','swapRun','*'],['profile','exNote','*'],['profile','injBack','*'],['profile','gyms','*'],['profile','gymCur'],['profile','marks','*'],['thr','*'],['cal','*'],['calSent','*'],['prep','*'],['exAliases','*'],['oddOk','*'],
  ['profile','loc'],['profile','locShare'],['profile','locOffers'],['profile','locCoach'],['settings','feedVis'],['settings','planShare'],['settings','profVis'],['settings','safety'],['profile','bio'],['profile','pron'],['settings','aiImport'],['settings','aiFeat','*'],['settings','research'],
  ['gear','item','*'],['gear','use','*'],['gear','def','*'],['gear','name','*'],['cycle','has'],['cycle','ask'],['cycle','pg'],['recap','*'],['sleepFix','*']];   // the safety text before a route is followed (ui/screen-routes.js); where I am from, and its switches (domain/geo.js); who sees my workouts (ui/screen-crew.js); my weekly plan for friends (ui/screen-compete.js); what others see in my profile, its description and pronouns (domain/profile-vis.js); a program read with AI (domain/imports.js); each AI feature on or off (data/ai-feat.js); taking part in the shared patterns (data/research.js);
     // a bike or shoes, what a workout was done on, what new ones take, a name in a file (domain/gear.js); has a cycle, asks the daily questions (core/private.js); a month's recap: its card put away, its tip taken or undone (domain/recap.js);
     // a product of one's own in place of a recipe's ingredient (domain/recipe-rules.js); one mark on the body or one change in life (SYNC_MARKS below)
/* A path ending in '*' stands for every key of that object: each answer to
   a learned proposal (learn.dec, one per muscle and goal) and each muscle's
   hand landmarks (profile.lmSet) is a decision of its own, stamped with `at`,
   and listing sixty paths by hand would go stale with the first new muscle. Each
   answer to "which of ours is this name" (exAliases, data/ex-match.js; a
   watch exercise's answer too, data/garmin-link.js) is the same kind of
   decision, one key per name or code.
   The keys are whatever the states at hand hold, plus any this device
   remembers having decided. Each training threshold (thr, domain/thresholds.js)
   is a decision of its own in the same way, kept under its id. */
function syncDecPaths(p,states,remembered){
  if(p[p.length-1]!=='*')return[p];
  const parent=p.slice(0,-1), pre=parent.join('.')+'.', keys={};
  (states||[]).forEach(st=>{const o=syncPath(st,parent);if(o)Object.keys(o).forEach(k=>{keys[k]=1})});
  Object.keys(remembered||{}).forEach(k=>{if(k.indexOf(pre)===0)keys[k.slice(pre.length)]=1});
  return Object.keys(keys).map(k=>parent.concat([k]));
}
/* The newest decision this device has ever held, kept beside the session so
   it survives a reload. A push replaces the account's copy outright, so
   without this a device whose own state had gone backwards — a tab resumed
   from before the choice, a restored backup — would write that backwards
   state into the account and every other device would take it. */
function syncRemember(st){
  const c=CL(); if(!syncRec(c.dec))c.dec={};
  for(const p0 of SYNC_DECISIONS)for(const p of syncDecPaths(p0,[st])){
    const o=syncPath(st,p.slice(0,-1)); if(!o)continue;
    const v=o[p[p.length-1]]; if(!syncRec(v))continue;
    const key=p.join('.'), at=syncAt(v)||0, had=c.dec[key];
    if(at>0&&(!had||at>(syncAt(had)||0)))c.dec[key]=Object.assign({},v);
  }
}
/* The goal is a copy of the phase that was decided, so it follows it: in what arrives (syncApply) and in what is put
   back before a push (syncGuardPush). */
function syncGoalFollows(why){
  const ph=ST.food&&ST.food.phase; if(!ph||!ph.kind||!ph.at||!ST.profile||ST.profile.goal===ph.kind)return;
  if(typeof phaseNote==='function')phaseNote(why,ph,{note:'goal was '+ST.profile.goal});
  ST.profile.goal=ph.kind;
}
/* Put the remembered decision back into what is about to be sent, when what
   is about to be sent is older than it. The snapshot shares its records with
   ST, so this phone is put right too: a copy would leave it showing one
   answer while the account holds another. */
function syncGuardPush(snap){
  const c=CL(); if(!syncRec(c.dec))return snap;
  /* Kept on this phone: the cycle's remembered answers are not put into what is sent. */
  const here=syncCycHere(), gear=syncGearHere(); let marks=false, phase=false;
  for(const p0 of SYNC_DECISIONS)for(const p of here&&p0[0]==='cycle'||gear&&p0[0]==='gear'?[]:syncDecPaths(p0,[snap],c.dec)){
    const key=p.join('.'), had=c.dec[key]; if(!syncRec(had))continue;
    const o=syncPath(snap,p.slice(0,-1)); if(!o)continue;
    const k=p[p.length-1], v=o[k];
    if((syncRec(v)?(syncAt(v)||0):0)<(syncAt(had)||0)){o[k]=Object.assign({},had);if(p0[1]==='marks')marks=true;if(key==='food.phase')phase=true}
  }
  if(marks)syncMarksShow(snap.profile);    // a mark put back in its map stands in its list too
  /* Or the account is sent a bulk beside the goal of a cut, and the next screen drawn corrects the goal instead. */
  if(phase){
    syncGoalFollows('sync: the goal follows the phase put back');if(ST.phlog)snap.phlog=ST.phlog;
    if(SYNCBASE&&ST.profile)SYNCBASE['profile.goal']=ST.profile.goal;      // nobody chose it just now: no stamp, and nothing more to send
  }
  return snap;
}
function syncKeepDecisions(incoming,local){
  if(syncFirst())return incoming;          // nothing was ever decided on this device
  for(const p0 of SYNC_DECISIONS)for(const p of syncDecPaths(p0,[local,incoming])){
    const mine=syncPath(local,p.slice(0,-1)), theirs=syncPath(incoming,p.slice(0,-1));
    if(!mine||!theirs)continue;
    const k=p[p.length-1], a=mine[k], b=theirs[k];
    if(!syncRec(a))continue;
    const ta=syncAt(a)||0, tb=syncRec(b)?(syncAt(b)||0):0;
    if(ta>tb||(ta>0&&ta===tb&&syncNewer(a,b)))theirs[k]=a;
  }
  return incoming;
}

/* ---------- what was deleted stays deleted ----------
   Arrays are joined by id, so a record this device no longer has is simply
   taken from the one that still has it. The tombstones in ST.gone say which
   of those are gone on purpose; this sweeps them back out of the merge.
   Where each kind lives is written once, here, because the merge is the
   only place that has to know. */
const SYNC_GONE=[
  ['food',       s=>(s.food||{}).log,    x=>x.id,  (s,v)=>{if(s.food)s.food.log=v}, x=>x.back],   // put back by undoing an import (undoImport)
  ['foodCustom', s=>(s.food||{}).custom, x=>x.id,  (s,v)=>{if(s.food)s.food.custom=v}],
  ['ex',         s=>s.customEx,          x=>x.id,  (s,v)=>{s.customEx=v}],
  ['sess',       s=>s.sessions,          x=>x.id,  (s,v)=>{s.sessions=v}],
  ['supp',       s=>(s.supps||{}).custom,x=>x.id,  (s,v)=>{if(s.supps)s.supps.custom=v}],
  ['meso',       s=>s.mesos,             x=>x.id,  (s,v)=>{s.mesos=v}, x=>x.back],   // put back by Undo (planRestore)
  /* An activity typed by hand: an id of ours, so a tombstone like the rest.
     One from a watch keeps its own older list (ST.extGone), because the
     import reads that when deciding what to bring in again. */
  ['act',        s=>s.activities,        x=>x.id,  (s,v)=>{s.activities=v}],
  /* A meditation session (domain/sport-modes.js, ST.mind): kept apart from activities so it carries no load. */
  ['mind',       s=>s.mind,              x=>x.id,  (s,v)=>{s.mind=v}],
  /* The body-fat readings worked out from photos. dropRec('bfai') was being
     written and nothing ever read it, because the kind had no row here — so
     a reading deleted on one device was joined back off the other. */
  ['bfai',       s=>s.profile&&s.profile.bfAi, x=>x.id, (s,v)=>{(s.profile=s.profile||{}).bfAi=v}],
  /* An own profile photo: its id is the picture's fingerprint, so one deleted and uploaded again stands. */
  ['ava',        s=>s.profile&&s.profile.avaMine, x=>x.id, (s,v)=>{(s.profile=s.profile||{}).avaMine=v}, x=>x.at],
  ['imp',        s=>s.imports,           x=>x.id,  (s,v)=>{s.imports=v}],
  /* One glass of water (domain/water.js): each tap is an entry, deleted from the water screen. */
  ['water',      s=>(s.water||{}).ent,   x=>x.id,  (s,v)=>{if(s.water)s.water.ent=v}],
  /* A taught file format is keyed by the signature of its columns, which is
     also how the merge joins the list (syncKey, 's:'). Unlike everything
     above it, the same id can come BACK: forget the format, import another
     file of that shape, teach it again — and the columns give the same
     signature. So this row carries a fifth entry, when the person put it
     there (`at`, written by learnMapping), and a record taught after it was
     forgotten stands. Without it the import would silently never remember
     that shape again, and a tombstone cannot be deleted: a delete does not
     travel, so the other device would hand it straight back. */
  /* A period's first day and one day's cycle record (core/private.js). Each
     carries `at`, so a first day marked again after it was removed stands. */
  ['cyc',        s=>(s.cycle||{}).periods, x=>x.id, (s,v)=>{if(s.cycle)s.cycle.periods=v}, x=>x.at],
  ['cycday',     s=>(s.cycle||{}).days,    x=>x.id, (s,v)=>{if(s.cycle)s.cycle.days=v},    x=>x.at],
  ['impmap',     s=>s.importMaps,        x=>x.sig, (s,v)=>{s.importMaps=v}, x=>x.at],
];
function syncSweepGone(out,local,server){
  syncSweepUndone(out,local,server);
  const g=Object.assign({},syncRec(server.gone)?server.gone:{});
  const lg=syncRec(local.gone)?local.gone:{};
  for(const k in lg)if(!(k in g)||lg[k]>g[k])g[k]=lg[k];
  out.gone=g;
  if(!Object.keys(g).length)return out;
  for(const [kind,pick,idOf,put,timeOf] of SYNC_GONE){
    const list=pick(out);
    if(!Array.isArray(list))continue;
    const kept=list.filter(function(x){
      if(!x)return true;                          // junk, but not this function's to drop
      const tomb=g[kind+':'+String(idOf(x))];
      if(!tomb)return true;
      return timeOf?(+timeOf(x)||0)>tomb:false;   // put back after it was deleted
    });
    if(kept.length!==list.length)put(out,kept);
  }
  return out;
}

/* ---------- an import taken back stays taken back ----------
   A weigh-in, a day's tape and a watch's day have no id of their own — they
   are joined by date — so no tombstone can name them, and an undone import
   came back whole with the next sync (audit G1, 15 Dec: weigh-ins and
   nights alike). The import's entry is kept instead, marked `undone`
   (data/hevy.js), and it is the tombstone: whatever still carries that
   import's `imp` is taken out here, on every path a state arrives by. A
   record put back from what the file had displaced carries another `imp`,
   or none, and stays. Records with an id get their own tombstones as well. */
function syncUndoneOf(states){
  const U={};
  states.forEach(s=>{(syncRec(s)&&Array.isArray(s.imports)?s.imports:[]).forEach(b=>{
    if(syncRec(b)&&b.undone&&b.id!=null)U[b.id]=1;
  })});
  return U;
}
function syncSweepUndone(out,local,server){
  if(!syncRec(out))return out;
  const U=syncUndoneOf([out,local,server]);
  if(!Object.keys(U).length)return out;
  const mine=x=>syncRec(x)&&x.imp!=null&&typeof x.imp!=='object'&&U[x.imp];
  const p=syncRec(out.profile)?out.profile:null;
  if(Array.isArray(out.sessions))out.sessions=out.sessions.filter(x=>!mine(x));
  if(Array.isArray(out.activities))out.activities=out.activities.filter(x=>!mine(x));
  if(syncRec(out.food)&&Array.isArray(out.food.log))out.food.log=out.food.log.filter(x=>!mine(x));
  if(p&&Array.isArray(p.bw))p.bw=p.bw.filter(x=>!mine(x));
  /* tape field by field: a day can hold a waist from one file and a neck from another */
  if(p&&Array.isArray(p.ms))p.ms=p.ms.filter(function(r){
    if(!syncRec(r)||!syncRec(r.imp))return true;
    let hit=false;
    for(const k of Object.keys(r.imp))if(U[r.imp[k]]){
      delete r[k]; delete r.imp[k]; if(syncRec(r.src))delete r.src[k]; hit=true;
    }
    return !hit||Object.keys(r).some(k=>k!=='date'&&k!=='imp'&&k!=='src');
  });
  if(syncRec(out.daily)){
    const ld=syncRec(local)&&syncRec(local.daily)?local.daily:{}, sd=syncRec(server)&&syncRec(server.daily)?server.daily:{};
    Object.keys(out.daily).forEach(function(d){
      if(!mine(out.daily[d])){
        /* a day put back from before the file, joined with the file's own
           fields by the merge: the day as it stood is taken whole */
        const back=[ld[d],sd[d]].find(x=>syncRec(x)&&!mine(x)&&x.imp===out.daily[d].imp);
        const lost=[ld[d],sd[d]].some(x=>mine(x));
        if(back&&lost)out.daily[d]=Object.assign({},back);
        return;
      }
      const keep=[ld[d],sd[d]].find(x=>syncRec(x)&&!mine(x));
      if(keep)out.daily[d]=Object.assign({},keep); else delete out.daily[d];
    });
  }
  return out;
}

/* One active mesocycle, whichever side had one first. */
/* Every list of days, newest first, in the order the screens read them.
   The lists are joined by identity when two copies merge, which appends
   whatever the other side had at the END — so a check-in made today could
   come back after one from November. The screens take ms[0] as "the latest",
   and a read may not sort the state it is drawing (a read that writes makes
   the sync carry news nobody made), so the order is put right HERE, where
   the state arrives. Ivan's 7 December measurements were in the state the
   whole time; the card simply showed the first row of an unsorted list. */
const SYNC_SORTED=[s=>s.sessions,s=>s.profile&&s.profile.ms,
  s=>s.profile&&s.profile.bw,s=>s.profile&&s.profile.bp,s=>s.activities,s=>s.mind,
  s=>s.cycle&&s.cycle.periods,s=>s.cycle&&s.cycle.days];
const syncByDate=(x,y)=>x.date<y.date?1:x.date>y.date?-1:0;
/* ---------- one activity from a watch, one record ----------
   Each device that fetches from Garmin before it has synced writes the same activity under
   an id of its own; joined by id, both copies stayed, and every sum that reads activities
   directly — endurance minutes for the kind of day, training calories, the sport's weeks —
   counted the ride twice (audit A5, P0-3: a real 14.4-minute ride read as 28.8). Here, where
   the state arrives, copies with one `ext` are folded into the one with the smallest id —
   the same choice on every device — taking any field it lacks from the others; the others
   get a tombstone, so the device that still holds one drops it at its next merge, and an
   import batch that listed it points at the one kept. */
function syncFoldActs(s){
  const l=s.activities; if(!Array.isArray(l)||l.length<2)return 0;
  const by={};
  l.forEach(a=>{if(syncRec(a)&&a.ext&&a.id!=null)(by[a.ext]=by[a.ext]||[]).push(a)});
  const gone={}; let n=0;
  Object.keys(by).forEach(ext=>{
    const g=by[ext]; if(g.length<2)return;
    g.sort((x,y)=>String(x.id)<String(y.id)?-1:String(x.id)>String(y.id)?1:0);
    const keep=g[0];
    g.slice(1).forEach(d=>{
      for(const f of Object.keys(d))if(keep[f]===undefined||keep[f]===null||keep[f]==='')keep[f]=d[f];
      gone[d.id]=keep.id; n++;
    });
  });
  if(!n)return 0;
  s.activities=l.filter(a=>!(syncRec(a)&&a.id in gone&&gone[a.id]!==a.id));
  if(!syncRec(s.gone))s.gone={};
  const t=Date.now();
  Object.keys(gone).forEach(id=>{s.gone['act:'+id]=t});
  (Array.isArray(s.imports)?s.imports:[]).forEach(b=>{
    if(b&&Array.isArray(b.acts))b.acts=Array.from(new Set(b.acts.map(id=>id in gone?gone[id]:id)));
  });
  return n;
}
function syncTidy(s){
  syncFoldActs(s);
  let seen=false;
  (s.mesos||[]).forEach(m=>{if(m.active){if(seen)m.active=false;seen=true}});
  SYNC_SORTED.forEach(function(pick){
    const l=pick(s);
    if(Array.isArray(l)&&l.every(x=>x&&x.date))l.sort(syncByDate);
  });
  /* The journal travels, so two devices' lines join into one list and it can
     arrive longer than either kept. Newest first, and trimmed here. */
  if(Array.isArray(s.synclog)){
    s.synclog.sort((x,y)=>(y.at||0)-(x.at||0));
    if(s.synclog.length>SYNC_LOG_MAX)s.synclog.length=SYNC_LOG_MAX;
  }
  return s;
}
/* What arrives is filled in against a blank store, one level down as well as
   at the top. Object.assign alone is shallow: a state whose `profile` holds
   only {name, goal} — an older device, a partial write, a hand-made backup —
   REPLACED the blank profile outright, and with it went `bw`, `ms`, `events`
   and the rest. The weight history and every measurement vanished, and three
   tabs stopped drawing because they read arrays that were no longer there.

   Only plain objects are merged like this. An array that arrives is the
   whole answer — half of somebody's weigh-ins joined to half of this
   device's would be a history neither of them ever had. */
const syncRec=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function syncFill(base,inc){
  if(!syncRec(inc))return inc===undefined?base:inc;
  const out=Object.assign({},base);
  for(const k in inc){
    const a=base?base[k]:undefined, b=inc[k];
    out[k]=(syncRec(a)&&syncRec(b))?syncFill(a,b):b;
  }
  return out;
}
/* ---------- a record of something that happened never disappears ----------

   Ivan's 7 December check-in was in the state and the card showed November,
   because a merged list came back unsorted (SYNC_SORTED above). Looking for
   that turned up the sharper edge: a list that ARRIVES is the whole answer,
   so any path that takes the account's copy — and a pull with nothing
   changed locally takes it entire — replaces this device's history with
   whatever the account holds. A device that pushed a stale state, a restored
   backup, a tab left open for a week: each one can delete history on every
   other device, silently, without anybody deleting anything.

   So history is kept here, on EVERY path, the way decisions are. A record
   this device holds and the arriving state does not is put back, unless it
   was deliberately deleted — a tombstone (SYNC_GONE) is the only thing that
   removes a record, which is the rule written at the top of this file.

   And when something is put back, the journal says so: what, how many, and
   which days. Four times the phase was guessed at before `phlog` was added;
   this is the same tool for the same reason. */
const SYNC_HISTORY=[
  ['sessions',     s=>s.sessions,                (s,v)=>{s.sessions=v},                 'sess'],
  ['measurements', s=>s.profile&&s.profile.ms,   (s,v)=>{(s.profile=s.profile||{}).ms=v},null],
  ['weigh-ins',    s=>s.profile&&s.profile.bw,   (s,v)=>{(s.profile=s.profile||{}).bw=v},null],
  ['photo days',   s=>s.profile&&s.profile.bp,   (s,v)=>{(s.profile=s.profile||{}).bp=v},null],
  /* Each of these is a record of something that happened on a day, so each
     belongs here by the rule above; all three were simply missing. */
  ['body-fat readings',  s=>s.profile&&s.profile.bf,  (s,v)=>{(s.profile=s.profile||{}).bf=v},  null],
  ['photo body-fat',     s=>s.profile&&s.profile.bfAi,(s,v)=>{(s.profile=s.profile||{}).bfAi=v},'bfai'],
  ['soreness check-ins', s=>s.soreLog,                (s,v)=>{s.soreLog=v},                     null],
  ['food entries', s=>s.food&&s.food.log,        (s,v)=>{(s.food=s.food||{}).log=v},    'food'],
  ['activities',   s=>s.activities,              (s,v)=>{s.activities=v},               'act'],
  ['water entries',s=>s.water&&s.water.ent,      (s,v)=>{(s.water=s.water||{}).ent=v},  'water'],
  ['meditation',   s=>s.mind,                    (s,v)=>{s.mind=v},                     'mind'],
  /* Ivan, 15 Dec: cycle data moves between devices and nothing is lost. */
  ['period first days', s=>s.cycle&&s.cycle.periods, (s,v)=>{(s.cycle=s.cycle||{}).periods=v},'cyc'],
  ['cycle days',        s=>s.cycle&&s.cycle.days,    (s,v)=>{(s.cycle=s.cycle||{}).days=v},   'cycday'],
];
const syncCycKind=k=>k==='cyc'||k==='cycday';
const SYNC_LOG_MAX=30;
function syncNote(st,what){
  if(!Array.isArray(st.synclog))st.synclog=[];
  st.synclog.unshift(Object.assign({at:Date.now()},what));
  if(st.synclog.length>SYNC_LOG_MAX)st.synclog.length=SYNC_LOG_MAX;
}
/* The day a record is about, for the journal — a date, or an id. */
const syncWhen=x=>(x&&(x.date||x.id))||'?';
/* How much history this device has held, per list: the number of records and
   the newest day. Kept beside the session (CL(), local to this device) and
   updated whenever a state arrives or is accepted.

   It exists because a push REPLACES the account's copy. Defending the
   arriving state (syncKeepHistory, below) saves the device that pulls, but
   not the account: a device whose own copy has lost history — a tab from
   last week, a restored backup, a state cut short by a bug — writes that
   shortened history over everybody's. The next device to install the app
   fresh then gets the short copy and has nothing of its own to put back.

   So a push that would make a list shorter than this device has held does
   not go out. It pulls first, which merges the two and brings the records
   back, and sends that. A record deleted on purpose has a tombstone, and
   the tombstones are counted in, so deleting still works. */
function syncHistMark(st){
  const m={}, gone=syncRec(st.gone)?st.gone:{};
  /* What an import taken back removed from a list that has no tombstone
     kind (weigh-ins, tape): counted on the import's entry (data/hevy.js). */
  const undone={'weigh-ins':0,'measurements':0};
  (Array.isArray(st.imports)?st.imports:[]).forEach(function(b){
    const u=syncRec(b)&&b.undone&&syncRec(b.undoneN)?b.undoneN:null;
    if(u){undone['weigh-ins']+=+u.bw||0;undone['measurements']+=+u.ms||0}
  });
  const here=syncCycHere();
  SYNC_HISTORY.forEach(function(h){
    /* The cycle kept on this phone only (core/private.js) left the state, not the phone. */
    if(here&&syncCycKind(h[3]))return;
    const l=h[1](st);
    if(!Array.isArray(l))return;
    /* Only this list's OWN tombstones. Counting every tombstone in the state
       would let a workout deleted on purpose license a check-in to go
       missing — the very loss this guard is here to catch. A list with no
       tombstone kind (measurements, weigh-ins, photo days) is never
       shortened on purpose, so it gets no allowance at all. */
    const kind=h[3];
    const n=kind?Object.keys(gone).filter(k=>k.indexOf(kind+':')===0).length:0;
    m[h[0]]={n:l.length,gone:n+(undone[h[0]]||0)};
  });
  return m;
}
function syncRememberHistory(st){
  const c=CL(), was=syncRec(c.hist)?c.hist:{}, now=syncHistMark(st), out={};
  Object.keys(now).forEach(function(k){
    /* The high-water mark, allowing for whatever has been deleted on
       purpose since: a device that deleted ten sessions is not "missing" ten. */
    const w=was[k];
    out[k]=(w&&w.n-(now[k].gone-w.gone)>now[k].n)?w:now[k];
  });
  c.hist=out;
}
/* Would this push shorten a history? Then it must not be sent as it is. */
function syncPushShrinks(snap){
  const c=CL(), was=syncRec(c.hist)?c.hist:null;
  if(!was||!CL().rev)return null;
  const now=syncHistMark(snap);
  for(const k in was){
    const w=was[k], n=now[k];
    if(!w||!n)continue;
    const deleted=Math.max(0,n.gone-w.gone);      // removed on purpose since
    if(n.n<w.n-deleted)return{list:k,had:w.n,sending:n.n,deleted:deleted};
  }
  return null;
}

function syncKeepHistory(out,local){
  if(!syncRec(out)||!syncRec(local))return out;
  const gone=Object.assign({},syncRec(local.gone)?local.gone:{},syncRec(out.gone)?out.gone:{});
  const idOf={};
  SYNC_GONE.forEach(function(g){idOf[g[0]]=g[2]});
  SYNC_HISTORY.forEach(function(h){
    const name=h[0], pick=h[1], put=h[2], kind=h[3];
    const mine=pick(local);
    if(!Array.isArray(mine)||!mine.length)return;
    const theirs=pick(out);
    const have={};
    if(Array.isArray(theirs))theirs.forEach(function(x){have[syncKey(x)]=1});
    const back=mine.filter(function(x){
      if(have[syncKey(x)])return false;
      /* Deleted on purpose stays deleted. */
      return !(kind&&idOf[kind]&&gone[kind+':'+String(idOf[kind](x))]);
    });
    if(!back.length)return;
    put(out,(Array.isArray(theirs)?theirs:[]).concat(back));
    /* The journal counts the cycle's records and never names their days. */
    syncNote(out,{kept:name,n:back.length,days:syncCycKind(kind)?[]:back.slice(0,6).map(syncWhen),
      note:'the arriving state did not have '+back.length+' of this device\'s '+name});
  });
  /* what was just put back may belong to an import taken back on the other device */
  return syncSweepUndone(out,local,null);
}

function syncApply(state){
  /* A phone joining the account: the decisions it remembers were made outside it, and its next push would put each one
     back over the account's (syncGuardPush). A cut in the account became the bulk the phone had been told before
     signing in (28 Dec). From here on it remembers what the two came to (syncRemember below). */
  if(syncFirst())CL().dec={};
  const keep={cloud:ST.cloud,draft:ST.draft,invite:ST.invite,trails:ST.trails};   // invite: answered on this phone only (ui/crew-look.js)
  /* Both paths come through here — the merge and the pure take-it-whole — so
     this is where history is defended and where every list of days is put in
     order, rather than in one of the two callers. */
  state=syncTidy(syncCycFoodKeep(syncKeepHistory(state||{},ST),ST));
  /* What this device held before the account's copy replaced it, so that a
     phase arriving with its rate unanswered can be recorded against the one
     it displaced. Four times Ivan has re-chosen the same rate and every
     investigation had to reason backwards from the end state. */
  const was=ST.food&&ST.food.phase?Object.assign({},ST.food.phase):null;
  if(syncGearHere()&&state)state.gear=gearJoin(state.gear,ST.gear);      // the account has none of it to give back
  ST=Object.assign(syncFill(blank(),state||{}),keep);
  if(typeof gearSweep==='function')gearSweep(ST,CL().dec);      // a workout that is gone takes the gear chosen on it (core/gear-keep.js)
  /* One decision, written down twice, merged by two different rules: the
     phase whole by its stamp, profile.goal field by field with no stamp. A
     merge could therefore leave today's phase beside the other device's
     goal, and whatever read them next treated the disagreement as a goal
     change and opened a phase with no rate. The phase was decided; the goal
     is a copy of that decision, so it follows. */
  /* Cleaned up here, where it arrives, rather than on every read. */
  if(typeof normalizeFood==='function')try{normalizeFood()}catch(e){}
  if(typeof phaseAgeCheck==='function')try{phaseAgeCheck()}catch(e){}   // no cut under 18 (nutrition.js)
  if(typeof phaseHoldCheck==='function')try{phaseHoldCheck()}catch(e){}   // nor a pace for weight while it is held (nutrition.js)
  if(typeof phaseDue==='function')try{phaseDue()}catch(e){}   // a planned phase whose day has come (nutrition.js)
  if(typeof normalizeLandmarks==='function')try{normalizeLandmarks()}catch(e){}
  if(typeof normalizeLearn==='function')try{normalizeLearn()}catch(e){}
  if(typeof normalizeDeload==='function')try{normalizeDeload()}catch(e){}
  if(typeof normalizePlans==='function')try{normalizePlans()}catch(e){}
  if(typeof planDaysDue==='function')try{planDaysDue()}catch(e){}   // a plan on another number of days whose Monday has come (plan-days.js)
  if(typeof normalizeExMerged==='function')try{normalizeExMerged()}catch(e){}
  if(typeof normalizeSessions==='function')try{normalizeSessions()}catch(e){}
  if(typeof normalizeGarminRpe==='function')try{normalizeGarminRpe()}catch(e){}
  if(typeof normalizeAiImport==='function')try{normalizeAiImport()}catch(e){}
  if(typeof dayMigrate==='function')try{dayMigrate()}catch(e){}
  if(typeof fixTimedRecords==='function')try{fixTimedRecords()}catch(e){}
  /* A preparation plan rebuilt on two phones: its entries are brought to one plan (domain/prep.js). Before syncRemember:
     what is remembered is put back into every push. */
  let moved=false;
  if(typeof normalizePrep==='function')try{moved=normalizePrep()}catch(e){}
  const ph=ST.food&&ST.food.phase;
  syncGoalFollows('sync: the goal follows the phase that arrived');
  syncRemember(ST);
  syncRememberHistory(ST);
  if(typeof phaseNote==='function'&&ph&&ph.fresh&&was&&!was.fresh)
    phaseNote('sync: the account handed back a phase with no rate',ph,
      {note:'this device had '+(was.kind||'?')+'/'+(was.preset||'?')+' at '+(was.at||0)+', the account '+(ph.at||0)});
  /* What arrived is not an answer given on this device, so the baseline
     moves to it without anything being stamped. Without this the next save
     compared the account's state against what was here before the pull and
     marked every field as answered just now — which would make this device
     win every later merge by sheer coincidence of having synced. */
  syncBaseReset();
  save();
  return moved;      // written here, so the account does not have it yet
}
/* Never synced on this device: what the account holds wins every setting, and
   this device's records are added to it — a fresh phone's blank profile must
   not overwrite the real one. Synced before and both changed: this device
   wins the settings, and the records are joined. */
/* The account's copy arrives on a phone it has never been on: at a first sign-in, whichever door it came through. A phone
   that held it and only lost its session (CL().mine, data/api.js authKeep) is not one: what it changed since is news. */
let SYNCTAB=false;                   // two tabs of one browser are joined (data/tabs.js): neither is new here
const syncFirst=()=>!SYNCTAB&&!CL().rev&&!CL().mine;
/* ---------- signing in only fills what is empty ----------
   Ivan, 24 Dec: «Якщо вже дані заповнені, і людина входить іншим методом, вони не мають змінюватись, лише доповнюватись».
   What the account holds stays: a value, a list of ticks, a decision, however late the phone's own is. A field cleared on
   purpose has its time in `stamps` and is an answer too. The phone gives only what the account does not have, and its
   records join. A default is an answer in an account somebody lives with: kilograms nobody ever tapped are their unit. */
function syncGive(a,b,d,lived){
  if(a===undefined||a===null||(a===''&&typeof b==='string'))return b===undefined?a:b;
  if(b===undefined||b===null)return a;
  if(Array.isArray(a)&&Array.isArray(b))return syncMerge(a,b);
  if(syncAt(a)!==null)return a;
  if(syncRec(a)&&syncRec(b)){
    if(!Object.keys(a).length||syncAt(b)!==null&&d&&syncHash(JSON.stringify(a))===syncHash(JSON.stringify(d)))return b;
    const out=Object.assign({},b), dd=syncRec(d)?d:{};
    for(const k in a)out[k]=syncGive(a[k],b[k],dd[k],lived);
    return out;
  }
  return a===d&&b!==d&&(!a||!lived)?b:a;
}
function syncFillIn(server,local){
  const sa=syncRec(server.stamps)?server.stamps:{}, p=syncRec(server.profile)?server.profile:{};
  /* A name a sign-in brought is nobody's life in the account yet, or the order of the doors would decide the units. */
  const lived=!syncEmpty(Object.assign({},server,{profile:sa['profile.name']?p:Object.assign({},p,{name:''})}));
  const out=syncTidy(syncGive(server,local,blank(),lived)), la=syncRec(local.stamps)?local.stamps:{};
  const put=function(path,f){const src=syncPath(server,path), dst=syncPath(out,path);if(src&&dst&&Object.prototype.hasOwnProperty.call(src,f))dst[f]=Array.isArray(src[f])?src[f].slice():src[f]};
  for(const k in sa)if(sa[k]&&!/^(pick|rec):/.test(k)){const i=k.lastIndexOf('.');put(k.slice(0,i).split('.'),k.slice(i+1))}
  for(const p of SYNC_PICKS){const f=p[p.length-1], src=syncPath(server,p.slice(0,-1)), l=src&&src[f];if(Array.isArray(l)&&(l.length||sa[syncPickKey(p)]))put(p.slice(0,-1),f)}
  /* The goal is a copy of the phase (syncApply): with no phase and no answer in the account it is only the default. */
  if(!sa['profile.goal']&&!(server.food||{}).phase&&p.goal===blank().profile.goal&&(local.profile||{}).goal)out.profile.goal=local.profile.goal;
  /* A decision is one thing (syncMerge): one the account keeps from before they had a time is not filled up from the phone's. */
  for(const p0 of SYNC_DECISIONS)for(const p of syncDecPaths(p0,[server])){
    const v=(syncPath(server,p.slice(0,-1))||{})[p[p.length-1]];
    if(syncRec(v)&&syncAt(v)===null&&Object.keys(v).length)put(p.slice(0,-1),p[p.length-1]);
  }
  /* A time goes with the answer it is of. The phone's own on an answer that stayed the account's would beat a change
     another phone of the account has not sent yet. */
  const was=syncFlat(server), mine=syncFlat(local), now=syncFlat(out), held=syncRecFlat(server);
  out.stamps=Object.assign({},sa);
  for(const k in la)if(!(k in sa)&&(k.indexOf('rec:')===0?!(k in held):k in mine&&now[k]===mine[k]&&was[k]!==mine[k]))out.stamps[k]=la[k];
  return out;
}
/* Two copies that both have a life: by when each thing was changed, and what was deleted stays deleted. */
function syncJoin(local,server){
  syncMarksHeard(local);syncMarksHeard(server);
  return syncSweepGone(syncSettleMarks(syncSettleRecs(syncSettlePicks(syncByTime(syncMerge(local,server,blank()),local,server),local,server),local,server),local,server),local,server);
}
function syncCombine(server){
  const local=syncSnapshot(), fresh=syncFirst(), d=blank();
  syncMarksHeard(local);syncMarksHeard(server);
  const out=fresh?syncFillIn(server,local):syncTidy(syncMerge(local,server,d));
  /* The theme's '' is an answer, "as the system", not a blank: a new phone nobody has set must not darken the account. */
  if(fresh&&syncRec(server.settings)&&!server.settings.theme&&syncRec(local.settings)&&local.settings.theme===d.settings.theme)out.settings.theme='';
  /* A device that has never synced takes the account's answers whole, which
     is the rule above; after that, each tracked field goes to whichever side
     answered it later — a cleared value cannot win on its own, because it
     looks exactly like a value nobody ever set. */
  /* A deletion is a decision like any other and travels in both
     directions, including to the device that has never synced: otherwise a
     new phone resurrects everything its owner ever threw away. */
  return syncSweepGone(syncSettleMarks(fresh?out:syncSettleRecs(syncSettlePicks(syncByTime(out,local,server),local,server),local,server),local,server),local,server);
}
/* A device with nothing on it yet: no sessions, plans, weights or food — and
   nothing answered about the person either. That last part was missing, and
   it is what made a typed name disappear: someone who had just installed the
   app, signed in and written their name still counted as an empty device, so
   the account's copy was taken whole and took the name with it. Anything the
   person has told the app is something on the device. */
function syncEmpty(s){
  const p=s.profile||{}, f=s.food||{}, w=s.water||{};
  /* Anything the person has told the app. The profile answers, the diet
     phase and its targets, a check-in, the water tracker — none of these is
     a "record" in the sense of a workout or a weigh-in, and all of them used
     to count for nothing, so a phone where a phase had just been chosen
     counted as a blank device and had the account's emptiness copied over
     it. That is the whole of the bug behind "it does not remember my
     strategy". */
  const told=!!(p.name||p.sex||p.born||p.height)||!!(p.bw||[]).length||
    !!(p.ms||[]).length||!!(p.bf||[]).length||
    !!f.phase||!!(f.phases||[]).length||!!(f.checkins||[]).length||
    !!((f.goals||{}).kcal>0)||!!f.plan||
    !!(w.on||w.goal>0||Object.keys(w.log||{}).length||(w.ent||[]).length)||
    !!Object.keys((s.learn||{}).dec||{}).length||!!Object.keys(s.prep||{}).length||
    !!(s.soreLog||[]).length||!!Object.keys(p.marks||{}).length;
  /* A watch archive or any file imported before signing in is on the device too: counted
     as empty, the account's copy was taken whole and the days of sleep, HRV and resting
     pulse went with it, and the import could no longer be undone (audit A5, P1-3). */
  return !told&&!(s.sessions||[]).length&&!(s.mesos||[]).length&&
    !(f.log||[]).length&&!(s.customEx||[]).length&&
    !Object.keys((s.gear||{}).item||{}).length&&
    !(s.activities||[]).length&&!Object.keys(s.daily&&typeof s.daily==='object'?s.daily:{}).length&&!(s.imports||[]).length;
}

/* ---------- the two directions ---------- */
/* Only with the person's consent to keep a copy in the account
   (data/consent.js, worker/consent.js): without it nothing is sent and
   nothing is fetched — the data lives on this phone. */
function syncAllowed(){const c=CL().consent;return !!(c&&c.sync&&c.sync.granted)}
/* Is anything of the cycle in the state that would be sent, with this device's word that it may be? */
function syncCycAccount(){
  const c=ST.cycle, k=CL().consent;
  return !!(k&&k.cycle&&k.cycle.granted&&syncRec(c)&&((c.periods||[]).length||(c.days||[]).length||c.has||c.ask||c.pg));
}
/* The account keeps no cycle: this device takes the account's answer and holds its records under
   the phone's own key (core/private.js privSettle). Nothing on the phone is deleted. */
async function syncCycBack(){
  if(syncCycHere()||typeof privLocal!=='function')return;
  if(typeof consentFresh==='function'&&await consentFresh(true)){
    /* Given again in the meantime: the next sync sends the state with it. */
    if(!syncCycHere())CL().hash=null;
    return;
  }
  CL().consent=Object.assign({},CL().consent||{},{cycle:{granted:false,at:Date.now(),v:'?'}});save();
  if(typeof privSettle==='function')privSettle();
}
async function syncPush(){
  if(!signedIn()||!syncAllowed())return;
  /* Never send a decision older than the newest this device has held: the
     account's copy is replaced outright by a push, so one stale device
     would otherwise undo a choice for every other. */
  const snap=syncGuardPush(syncSnapshot());
  /* A push replaces the account's copy, so a device that has lost history
     must not send it: it pulls first, which merges the account's copy back
     in, and the pull sends the result. */
  const shrank=syncPushShrinks(snap);
  if(shrank&&!SYNCFIX){
    syncNote(ST,{held:shrank.list,n:shrank.had,sending:shrank.sending,
      note:'a push would have shortened '+shrank.list+' from '+shrank.had+' to '+shrank.sending+
        '; pulled the account\'s copy instead'});
    save();
    /* Fetched outright, not through syncPull: this device is AT the
       account's revision — that is how it came to be sending a short state
       in the first place — and a pull at the same revision fetches nothing
       and pushes. The copy is merged in (local wins where both answered,
       the account fills the gaps), and the merged state is what goes out. */
    SYNCFIX=true;
    try{
      const got=await api('state');
      if(got&&got.rev){
        const seen=syncShown(), server=await syncOpen(got.enc,got.data);
        syncApply(syncCombine(server));
        /* This device now holds everything the account held as well, so the
           count it remembers can be no higher than what is here: what is still
           missing is missing everywhere and nobody can send it back. Lowered
           to what exists — otherwise every later push found the same "gap",
           pulled again and redrew the whole screen, every 4.4 s forever (P0,
           Ivan, 13 Dec: photos blinking, the Today strip and "Day by day"
           snapping back). */
        const left=syncPushShrinks(syncGuardPush(syncSnapshot()));
        if(left)syncNote(ST,{held:left.list,n:left.had,sending:left.sending,
          note:'the account had no more '+left.list+' than this device ('+left.sending+'); '+left.had+' can no longer be reached, so that is the count now'});
        CL().hist=syncHistMark(ST);
        CL().rev=got.rev; CL().hash=null; CL().syncedAt=got.updated_at; save();
        if(syncShown()!==seen&&typeof renderBg==='function')renderBg();
      }
      return await syncPush();
    }finally{SYNCFIX=false}
  }
  const json=JSON.stringify(snap), h=syncHash(json);
  if(h===CL().hash)return;
  /* The cycle is about to go: only on the account's answer as it stands now. */
  const cyc=syncCycAccount(), gear=typeof gearAny==='function'&&gearAny(snap.gear)&&!syncGearHere();      // the gear likewise
  if((cyc||gear)&&typeof consentFresh==='function'){
    await consentFresh();
    if(!syncAllowed())return;
    if(cyc&&syncCycHere()||gear&&syncGearHere())return syncPush();
  }
  const pk=await syncPack(json);
  try{
    const r=await api('state',{method:'POST',body:{base:CL().rev||0,enc:pk.enc,data:pk.data}});
    CL().rev=r.rev; CL().hash=h; CL().syncedAt=r.updated_at;
    syncRememberHistory(ST);
    save();
    /* The account left the cycle out: its consent is not there. It goes back onto this phone. */
    if(Array.isArray(r.left)&&r.left.indexOf('cycle')>=0)await syncCycBack();
  }catch(err){
    /* The consent was withdrawn on another device: this one stops too. */
    if(err.status===403&&err.code==='consent.sync'){
      CL().consent=Object.assign({},CL().consent||{},{sync:{granted:false,at:Date.now(),v:'?'}});CL().rev=0;CL().hash=null;save();
      return;
    }
    if(err.status===409&&err.data&&err.data.rev){
      const seen=syncShown(), server=await syncOpen(err.data.enc,err.data.data);
      syncApply(syncCombine(server));
      CL().rev=err.data.rev; CL().hash=null; save();
      if(syncShown()!==seen&&typeof renderBg==='function')renderBg();
      return syncPush();
    }
    throw err;
  }
}
async function syncPull(){
  if(!signedIn()||!syncAllowed())return;
  LASTPULL=Date.now();
  /* The account's answers first: another device may have changed one since. */
  if(typeof consentFresh==='function'){await consentFresh();if(!syncAllowed())return}
  const r=await api('state');
  if(!r.rev){CL().rev=0;CL().hash=null;return syncPush()}   // the account has nothing, or no longer (the copy turned off elsewhere and given again): this device seeds it
  if(r.rev===CL().rev)return syncPush();                // up to date; send anything changed here
  const seen=syncShown(), server=await syncOpen(r.enc,r.data);
  const local=syncSnapshot();
  /* Nothing changed here since the last sync, or nothing here at all: the
     account's copy is simply taken. Otherwise the two are merged and sent.
     A phone that has just joined is always merged: a unit or a supplement
     ticked on it is no life of its own (syncEmpty), but an answer all the
     same, and the account may never have given one (syncFillIn). */
  let moved=false;
  const pure=(CL().rev&&syncHash(JSON.stringify(local))===CL().hash)||(syncEmpty(local)&&!syncFirst());
  if(pure){
    if(!CL().rev&&ST.settings&&ST.settings.lang&&!(server.settings||{}).lang)       // only an account with no language takes the phone's
      server.settings=Object.assign({},server.settings||{},{lang:ST.settings.lang});
    /* Taking the account's copy whole is right for everything that merely
       accumulated, and wrong for anything somebody decided: a push does not
       merge, so a device that was behind can have written its stale copy
       over a newer decision. Those are kept here, and what was deleted
       stays deleted, exactly as on the merging path. */
    const had=syncMarksPrint(server);
    syncMarksHeard(local);syncMarksHeard(server);
    moved=syncApply(syncSweepGone(syncSettleMarks(syncSettlePicks(syncKeepDecisions(server,local),local,server),local,server),local,server));
    if(syncMarksPrint(ST)!==had)moved=true;                 // a mark the account's copy had lost goes back to it
  }else syncApply(syncCombine(server));
  CL().rev=r.rev; CL().syncedAt=r.updated_at;
  CL().hash=pure&&!moved?syncHash(JSON.stringify(syncSnapshot())):null;
  save();
  if(syncShown()!==seen&&typeof renderBg==='function')renderBg();
  return syncPush();
}
/* What the screen draws from: the state the person sees, without the cloud
   session and the sync's own bookkeeping, which nothing on screen shows. A
   state that arrived and changed nothing of this needs no redraw — a redraw
   rebuilds every node, so a photo reloads, a strip loses its place and a
   section that was opened closes. */
function syncShown(){return syncHash(JSON.stringify(ST,function(k,v){return k==='cloud'||k==='synclog'?undefined:v}))}
/* The account's name, from Google, Apple or the account card, goes into a profile that has none (Ivan, 24 Dec: «No name»
   after signing in with either: the name stopped at the server). Only once the account's own copy has been here: a name
   the person typed on another device is theirs and wins. It arrived, nobody answered it on this phone, so it is stamped
   neither as an answer (syncBaseReset) nor as the half-yearly change of name (profile.nameAt). */
function nameArrive(){
  const c=CL(), p=ST.profile;
  if(!(c.named||c.photoIn)||!signedIn()||(syncAllowed()&&!c.rev))return false;
  /* A name cleared on purpose has its time in `stamps`: decided, not empty. */
  const n=c.named, fill=!!n&&!p.name&&!syncStamps()['profile.name'], pic=c.photoIn;
  c.named='';c.photoIn=0;if(fill)p.name=n;
  syncBaseReset();save();
  if(pic&&typeof avaArrive==='function')avaArrive(fill);else if(fill&&typeof profileCame==='function')profileCame(true,false);
  return fill;
}
/* One at a time; a change made while one runs is sent right after it. */
function syncNow(pull){
  if(!signedIn())return Promise.resolve();
  if(SYNCING){SYNCAGAIN=true;return SYNCING}
  const first=!CL().rev&&syncAllowed();        // the profile says it is on its way (ui/screen-profile.js idComing)
  SYNCING=(pull?syncPull():syncPush()).then(()=>{syncRetryClear()},e=>{console.log('sync',e&&e.message);syncRetryLater(e)})
    .then(()=>{SYNCING=null;if((nameArrive()||first)&&typeof renderBg==='function')renderBg();if(SYNCAGAIN){SYNCAGAIN=false;return syncNow(false)}});
  return SYNCING;
}
/* A sync that could not reach the account is tried again (VoC A2, 14 Dec): a workout logged
   in a gym with no signal stayed on the phone, and when the network came back with the app
   open nothing sent it until the next tap, or a return from the background after 30 s. The
   app syncs the moment the connection returns ('online'), and a sync that failed for want of
   a network (status 0: offline, timed out, cut off) is tried again on a growing delay while
   the app is on screen — 15 s, then 30, 60, at most every 5 min. An answer from the account
   (a 4xx or 5xx) is not retried here: it is not the network's doing. */
let SYNCRETRY=null, SYNCRETRYN=0;
const SYNC_RETRY_MS=[15000,30000,60000,120000,300000];
function syncRetryClear(){clearTimeout(SYNCRETRY);SYNCRETRY=null;SYNCRETRYN=0}
function syncRetryLater(e){
  if(!e||e.status||!signedIn()||!syncAllowed())return;
  if(SYNCRETRY)return;          // a retry already waits: another failure meanwhile does not push it further away
  const ms=SYNC_RETRY_MS[Math.min(SYNCRETRYN++,SYNC_RETRY_MS.length-1)];
  SYNCRETRY=setTimeout(()=>{SYNCRETRY=null;if(document.visibilityState!=='hidden')syncNow(true)},ms);
}
window.addEventListener('online',()=>{syncRetryClear();syncNow(true)});
function syncSoon(){
  if(!signedIn())return;
  clearTimeout(SYNCT); SYNCT=setTimeout(()=>syncNow(false),4000);
}

/* ---------- whose data this phone holds ----------
   Ivan, 20 Dec 2026: «Дані акаунта ніколи не переходять в інший акаунт. Якщо ти виходиш з
   акаунта А й входиш у Б, на телефоні з'являються лише дані Б. Дані А лишаються на сервері
   в А й повертаються, коли ти знову входиш в А. Записи, зроблені без входу, ідуть у перший
   акаунт, у який ти увійдеш. Переносити дані можна тільки експортом, вручну.»

   Until then the state on the phone belonged to nobody. Signing out left A's whole state
   here; signing into B then met a device that had "never synced" (authKeep sets rev 0), so
   syncCombine joined A's records into B's copy and the push wrote them into B's account —
   and syncKeepHistory, syncGuardPush and syncPushShrinks, which exist to defend this
   device's history and decisions, defended A's.

   So the state carries its owner, CL().owner: the account id it belongs to, or '' for
   nobody (kept in `cloud`, which never syncs: it is this phone's fact about its copy).
   Undefined is a phone from before the rule; the signed-in account is its owner then, and
   with nobody signed in it counts as nobody's — the old behaviour, the only one it knew.
     · signing out: A's changes are sent to A first, and the phone starts over empty and
       nobody's. Refused, and the person told why, when they cannot be: no connection
       ('unsynced'), the account keeps no copy ('onlyHere'), a workout running ('workout').
     · signing in as B over nobody's state: the normal merge takes it into B, once; from
       then on it is B's.
     · signing in as B over A's state (a session that expired): A's state is set aside
       only if A's account already holds all of it; otherwise the sign-in is refused
       ('other'), because A's token is gone and nothing could send it there.        */
function syncOwner(){
  const c=CL();
  if(c.owner!=null)return String(c.owner);
  return c.user&&c.user.id!=null?String(c.user.id):'';
}
/* Everything here is already in the account: this exact state was the last one sent to
   it, or taken from it (the same test syncPull uses for "nothing changed here"). */
function syncSettled(){
  return !!CL().rev&&CL().hash!=null&&syncHash(JSON.stringify(syncSnapshot()))===CL().hash;
}
/* The phone starts over: a blank state that belongs to `owner` ('' = nobody). Only what
   describes the phone stays — its language and look, the first-run already done, a link
   opened here and not answered — and the email, so the sign-in form is filled in. The
   account's bookkeeping goes with the data: the history and decisions this device
   remembers (CL().hist, CL().dec) are A's and must not guard anything of B's. */
function syncStartOver(owner,name){
  if(typeof gearPutAside==='function')gearPutAside(syncOwner());
  const c=CL(), s=ST.settings||{}, keep={lang:s.lang,theme:s.theme};
  const onboard=ST.onboard, invite=ST.invite;
  clearTimeout(SYNCT);SYNCT=null;syncRetryClear();
  ST=blank();
  Object.keys(keep).forEach(k=>{if(keep[k]!==undefined)ST.settings[k]=keep[k]});
  ST.onboard=onboard;
  if(invite!==undefined)ST.invite=invite;
  ST.cloud={token:null,user:null,synced:{},email:c.email||'',rev:0,hash:null,
    owner:owner?String(owner):'',ownerName:owner?(name||''):''};
  syncBaseReset();
  save();
}
/* Before signing out: '' when A's data is safe in A's account (or there is none), else
   why not. Sends what is waiting first, and waits for it. */
async function syncLeave(){
  if(!signedIn())return'';
  if(ST.draft)return'workout';
  if(typeof gearPutAside==='function'&&!gearPutAside(syncOwner()))return'onlyHere';      // no room to put it aside: it would be lost
  if(syncEmpty(syncSnapshot()))return'';
  if(!syncAllowed())return'onlyHere';
  clearTimeout(SYNCT);SYNCT=null;
  await syncNow(false);
  if(!syncAllowed())return'onlyHere';
  return syncSettled()?'':'unsynced';
}
/* An account has just answered a sign-in, before its session is kept: '' to go on (the
   phone set aside another account's state if it had to), or 'other' to refuse. */
function syncArrive(user){
  const was=syncOwner(), who=user&&user.id!=null?String(user.id):'';
  if(!was||!who||was===who)return'';
  if(ST.draft||(!syncEmpty(syncSnapshot())&&!syncSettled()))return'other';
  syncStartOver('');
  return'';
}

/* ---------- when each setting was last answered ----------

   Turning something OFF is an answer, and the merge could not carry one.
   null lost to anything; a value back at the blank state's default lost to
   the guard that stops an untouched account from beating a filled-in
   device; '' lost for the same reason. So switching the water tracker off,
   clearing a mistyped height, or putting a target back to "not set" all
   came back on the next sync — the app undoing what had just been done.

   The guard is right about an UNTOUCHED value and wrong about a CLEARED
   one, and the difference is not the value: it is whether anybody decided
   it, and when. So each of these fields gets the time it was last changed
   on this device. The merge then takes whichever side answered it later,
   whatever the answer was — empty, off and zero included.

   Per field, not per section: a section is not one decision. Name, height
   and sex sit in the profile together and are answered at different times
   on different devices, so taking the newer profile whole would lose a name
   typed on the other one.

   Written here, in the one place every change already passes through, so a
   screen that changes a setting needs to know nothing about any of this. */
const SYNC_FIELDS=['settings','water','supps','profile',['food','goals'],'food','learn',
  /* The set timer's interval beep, per movement: each value one answer, off (0) included. */
  ['settings','ibeep'],
  /* The reminder of each supplement and a dose put off (domain/supplements.js): each one answer. */
  ['supps','rem'],['supps','snz'],
  /* The blocks a person hid (ui/card-edit.js): each key one answer, off (false) included. */
  ['settings','cards'],
  /* Learning the app (ui/guide.js): the start card closed, tips off, each tip closed — each key one answer, false included. */
  ['settings','guide'],
  /* What the comparison of two periods shows (domain/compare-sets.js): each set one answer, deleted (false) included. */
  ['settings','duo'],
  /* The figures on the screen of a running workout (domain/play-fields.js): each sport and page one answer, '' (the ready ones) included. */
  ['settings','tiles'],
  /* The hearts on the catalogue's recipes (domain/recipe-rules.js): each one answer, off (0) included. */
  ['food','rfav'],
  /* The shopping list (domain/recipe-rules.js): each recipe's portions and each tick one answer, off (0) included. */
  ['food','rshop'],
  ['food','rgot'],
  /* The folders of the programmes: flat maps, every value one answer of
     its own (domain/plan-folders.js). */
  ['plans','fname'],['plans','ford'],['plans','fshut'],['plans','in'],
  ['plans','fcolor'],['plans','ficon'],['plans','pcolor'],['plans','picon'],['plans','pnote'],['plans','pgoal'],
  ['plans','fpic'],['plans','pgym'],['plans','lname'],['plans','lcolor'],['plans','lord'],['plans','plab'],
  'plans'];                              // and the one plain value beside them: plans.sort
const syncPath=(o,p)=>{for(const k of [].concat(p)){if(!syncRec(o))return null;o=o[k]}return syncRec(o)?o:null};
/* The plain values of the tracked sections, flattened to 'water.on' and the
   like. What is nested — the water log, the weigh-ins — is history rather
   than an answer and is left to the ordinary merge. */
function syncFlat(root){
  const out={};
  for(const p of SYNC_FIELDS){
    const key=[].concat(p).join('.'), o=syncPath(root,p);
    if(!o)continue;
    for(const k in o){const v=o[k];if(k!=='at'&&(v===null||typeof v!=='object'))out[key+'.'+k]=v}
  }
  for(const p of SYNC_PICKS){
    const o=syncPath(root,p.slice(0,-1)); if(!o)continue;
    const v=o[p[p.length-1]];
    /* As text, not the array itself: suppAdd pushes into the list in place,
       and a baseline holding the same array would change with it and report
       that nothing had happened. */
    if(Array.isArray(v))out[syncPickKey(p)]=JSON.stringify(v);
  }
  return out;
}

/* ---------- a list of ticks is one answer ----------
   Ivan, 7 December: "supplements like creatine spam again and again even if
   I unselect them. I take the tick off omega-3 and after a while it is
   back." The stack is a list of what he chose to take, and a merge JOINS two
   lists — so the supplement he removed here was taken straight back off the
   copy that still had it. Any day he ticks something as taken before the
   sync has caught up, this device pushes from an older revision, the two
   states are merged, and the removal is undone.

   A tombstone is the wrong tool, and this is the line between the two: a
   tombstone is for a record of something that HAPPENED — a workout, a meal,
   a check-in — and it is forever. A tick is a switch the person flips both
   ways, so a tombstone would make taking omega-3 again impossible.

   So the whole list is one answer. It is stamped when it changes, exactly
   like a setting that can be switched off, and the side that answered later
   takes it entire — shorter included. Removal and taking it up again both
   travel, because both are answers.

   Each entry is the path to the list: the last name is the field, what comes
   before it is where it lives. A new list whose membership is somebody's
   choice goes here, and `test/sync-picks.test.js` fails until it does. */
const SYNC_PICKS=[
  ['supps','stack'],        // what I take
  ['food','fav'],           // my favourite foods
  ['food','fillSkip'],      // foods put aside for a few days in Fill the rest of the day (domain/day-fill.js): {k, until}
  ['profile','gym','no'],   // the machines my gym does not have
  ['profile','gym','have'], // the stations my gym has (T44): the whole list is one answer, empty included
  ['profile','gym','lack'], // the things marked missing in my first gym (domain/gyms.js): one answer, empty included
  ['profile','gym','own'],  // the household things there are for it
  ['profile','sports'],     // what I do (first run, T37): in the order tapped, ['none'] is an answer too
  ['profile','swim','eq'],  // what I take to the pool (domain/swim-drills.js): one answer, empty included
  ['profile','week','free'],// the days I can train (first run): seven ticks, Monday first
  ['profile','focus'],      // the zones my program leans on (first run): [] is "no emphasis"
  ['profile','mobility'],   // the mobility zones after a session (first run): [] is "none"
  ['profile','inj'],        // what hurts
  ['profile','limb'],       // a limb out of action
  ['profile','events'],     // what changed in my life (removed by index: splice)
  ['settings','todayOrder'],// the order of the Health day strip, set by holding and dragging a tile: one answer, in order
  ['settings','basicOrder'],// the order of the basic foods' groups on Add food (domain/food-basic.js): one answer, [] is the usual order
  ['friends'],
];
const syncPickKey=p=>'pick:'+p.join('.');
/* Settle the pick lists between two states by when each was last answered.
   Runs on every path, like the decisions and the history above: a push
   replaces the account's copy, so a device that was behind can have written
   its own longer list over a removal, and the pull that follows must undo
   that rather than hand the removal back. */
function syncSettlePicks(out,local,server){
  /* A device that has never synced takes the account's answers whole — the
     same rule as syncByTime and syncKeepDecisions. Otherwise a phone where
     somebody ticked one supplement before signing in would wipe the list
     the account already held. */
  if(syncFirst())return out;
  const la=syncRec(local.stamps)?local.stamps:{}, sa=syncRec(server.stamps)?server.stamps:{};
  for(const p of SYNC_PICKS){
    const key=syncPickKey(p), lt=+la[key]||0, st=+sa[key]||0;
    if(lt===st)continue;
    const from=lt>st?local:server, f=p[p.length-1];
    const src=syncPath(from,p.slice(0,-1)), dst=syncPath(out,p.slice(0,-1));
    if(src&&dst&&Array.isArray(src[f]))dst[f]=src[f].slice();
  }
  return out;
}
/* ---------- one mark, one decision ----------
   A painful knee marked on one phone and a painful lower back on the other, before either had synced: the lists are
   ticks, the one answered later was taken whole, and one of the two marks was gone (check of 28 Dec 2026) — with it the
   app offered the movements that load it. "Moved house" noted on the second phone wiped out an illness, or undid "I'm
   better". What hurts, a limb out of action and what changed in life are not one answer each: every mark in them is.

   So each mark carries its own decision, in profile.marks: key -> {at, v}. `v` is what stands under the key, and [] says
   it was taken off: a value, so clearing travels (`was`: the day the mark taken off was from). The lists stay what every
   screen reads; the map is written in save() beside the other stamps, and the lists are drawn from it where a state
   arrives.
     inj:<area>          the place itself, without its single movements
     hurt:<area>:<ex>    "it hurts" on one movement
     limb:<limb>:<side>
     ev:<kind>:<day>:<note>
   A mark with no entry was made before this, or by an older version: the whole list still decides about it
   (SYNC_PICKS), as before. */
const SYNC_MARKS=['inj','limb','events'];
const syncMarkList=k=>/^(inj|hurt):/.test(k)?'inj':k.indexOf('limb:')===0?'limb':'events';
/* The record of the list a key belongs to: a place and its movements are one record. */
const syncMarkRow=k=>{const a=k.split(':');return a[0]==='hurt'?'inj:'+a[1]:k};
const syncMarkRowOf=(f,x)=>!syncRec(x)?'':f==='inj'?'inj:'+x.area:f==='limb'?'limb:'+x.limb+':'+(x.side||''):'ev:'+x.kind+':'+x.date+':'+(x.note||'');
const syncCanon=x=>JSON.stringify(x,(k,v)=>syncRec(v)?Object.keys(v).sort().reduce((o,f)=>{o[f]=v[f];return o},{}):v);
/* The same answer? For a movement only whether it hurts: its day is the record's. */
const syncMarkIs=(k,v)=>!Array.isArray(v)?'':k.indexOf('hurt:')===0?(v.length?'1':''):v.map(syncCanon).sort().join();
const syncMarkDay=v=>v.map(x=>syncRec(x)?x.since||x.date||'':x).sort().pop()||'';
/* The lists taken apart: key -> copies of what stands under it. */
function syncMarkParts(p){
  const out={};
  if(!syncRec(p))return out;
  SYNC_MARKS.forEach(f=>(Array.isArray(p[f])?p[f]:[]).forEach(x=>{
    const k=syncMarkRowOf(f,x); if(!k)return;
    const r=Object.assign({},x);
    if(f==='inj'){
      delete r.off;
      (Array.isArray(x.off)?x.off:[]).forEach(id=>{const h='hurt:'+x.area+':'+id;if(!out[h])out[h]=[x.since||'']});
      if(x.how==='move'&&!x.dx)return;                    // only its movements are marked, not the place
    }
    (out[k]=out[k]||[]).push(r);
  }));
  return out;
}
const syncMarksPrint=s=>syncCanon({p:syncMarkParts(s.profile),m:(s.profile||{}).marks||{}});
/* The lists as the map says. A record nothing was decided about stays as it is, in its place. */
function syncMarksShow(p){
  if(!syncRec(p)||!syncRec(p.marks))return;
  const P=syncMarkParts(p), rows={}, by={};
  for(const k in p.marks){
    const m=p.marks[k]; if(!syncRec(m)||!Array.isArray(m.v)||syncMarkIs(k,m.v)===syncMarkIs(k,P[k]||[]))continue;
    P[k]=m.v;rows[syncMarkRow(k)]=1;by[syncMarkList(k)]=1;
  }
  const build=row=>{
    const v=(P[row]||[]).map(x=>Object.assign({},x)); if(row.indexOf('inj:')!==0)return v;
    const area=row.slice(4), pre='hurt:'+area+':', on=Object.keys(P).filter(k=>k.indexOf(pre)===0&&P[k].length);
    if(!v.length&&on.length)v.push({area:area,how:'move',since:on.map(k=>P[k][0]).sort()[0]});
    v.forEach((x,i)=>{x.off=i?[]:on.map(k=>k.slice(pre.length))});
    return v;
  };
  for(const f in by){
    const put={}, out=[];
    (Array.isArray(p[f])?p[f]:[]).forEach(x=>{
      const row=syncMarkRowOf(f,x);
      if(!rows[row])out.push(x);
      else if(!put[row]){put[row]=1;out.push(...build(row))}
    });
    Object.keys(rows).filter(r=>syncMarkList(r)===f&&!put[r]).forEach(r=>out.push(...build(r)));
    p[f]=f==='events'?out.sort(syncByDate):out;           // newest first: addEvent lets the last ones go
  }
}
/* A state whose list and map disagree was written by an older version, which knows the list alone. What the person did
   there is taken where it can be told from a stale list: a mark changed; put on again on a later day; taken off, which
   leaves profile.injBack; "I'm better", which leaves the day; a change in life other than an illness taken off. Anything else is a list that never heard of the mark, or
   of its going, and the map stands. */
function syncMarksHeard(s){
  const p=s&&s.profile; if(!syncRec(p)||!syncRec(p.marks))return s;
  const P=syncMarkParts(p), st=syncRec(s.stamps)?s.stamps:{}, back=syncRec(p.injBack)?p.injBack:{};
  /* A change in life of its own in the list: it was answered by adding, not by taking one off. */
  const added=Object.keys(P).some(k=>k.indexOf('ev:')===0&&!p.marks[k]);
  for(const k in p.marks){
    const m=p.marks[k], v=P[k]||[];
    if(!syncRec(m)||!Array.isArray(m.v)||syncMarkIs(k,m.v)===syncMarkIs(k,v))continue;
    const f=syncMarkList(k), t=+st['pick:profile.'+f]||0, at0=syncAt(m)||0;
    let at=0;
    if(f==='events'){
      const open=l=>l.some(e=>e.end===null);
      if(v.length?m.v.length&&(open(m.v)&&!open(v)||v.length>m.v.length):k.indexOf('ev:ill:')!==0&&!added)at=t;
    }else if(v.length)at=m.v.length||syncMarkDay(v)>(m.was||'')?t:0;
    else{
      const a=k.split(':'), id=a.slice(2).join(':');
      for(const b in back){
        const r=back[b]; if(!syncRec(r))continue;
        const hit=a[0]==='limb'?r.limb===a[1]&&(r.side||'')===id:
          r.area===a[1]&&!r.limb&&(a[0]==='hurt'?(r.off||[]).indexOf(id)>=0:r.how!=='move');
        if(hit)at=Math.max(at,syncAt(r)||0);
      }
    }
    if(at>at0)p.marks[k]=syncMarkEntry(at,v,m.v);
  }
  syncMarksShow(p);
  return s;
}
const syncMarkEntry=(at,v,had)=>v.length?{at:at,v:v}:{at:at,v:v,was:syncMarkDay(had||[])};
/* Between two states: each mark by its later decision. At a first sign-in what the account holds stays, and the phone
   adds the marks the account knows nothing of (syncFillIn). */
function syncSettleMarks(out,local,server){
  const of=s=>syncRec(s.profile)&&syncRec(s.profile.marks)?s.profile.marks:{};
  const a=of(local), b=of(server), M=Object.assign({},b), first=syncFirst(), acc=first?syncMarkParts(server.profile):null;
  for(const k in a)if(!(k in b)?!(first&&acc[k]):!first&&syncNewer(a[k],b[k]))M[k]=a[k];
  if(!Object.keys(M).length||!syncRec(out.profile))return out;
  out.profile=Object.assign({},out.profile,{marks:M});
  syncMarksShow(out.profile);
  syncIllOne(out);
  return out;
}
/* A person is ill once at a time (domain/ill.js). Marked on two phones, it is one illness: the earlier day stays. And
   "I'm better" said after both ends both, or the other phone's mark would undo it. */
function syncIllOne(s){
  const p=s.profile, M=p.marks, P=syncMarkParts(p), at=k=>syncAt(M[k])||0;
  const ill=Object.keys(P).filter(k=>k.indexOf('ev:ill:')===0), open=k=>P[k].some(e=>e.end===null);
  const put=(k,t,v)=>{M[k]=syncMarkEntry(t,v,P[k]);P[k]=v};
  ill.filter(k=>open(k)&&at(k)).forEach(k=>{
    const y=ill.find(j=>!open(j)&&at(j)>at(k)&&P[j].some(e=>e.end&&e.end>=P[k][0].date)); if(!y)return;
    const end=P[y].map(e=>e.end||'').sort().pop();
    put(k,at(y),P[k].map(e=>e.end===null?Object.assign({},e,{end:end}):e));
  });
  const on=ill.filter(open).sort((x,y)=>P[x][0].date<P[y][0].date?-1:P[x][0].date>P[y][0].date?1:x<y?-1:1);
  if(on.length>1&&on.some(at))on.slice(1).forEach(k=>
    put(k,(at(k)||+(s.stamps||{})['pick:profile.events']||0)+1,P[k].filter(e=>e.end!==null)));
  syncMarksShow(p);
}
/* In save(): the marks that have just changed. Later than every decision this phone has seen, whatever its clock says:
   a mark from a phone whose clock is fast could otherwise not be taken off here. */
let SYNCMARKBASE=null;
function syncNoteMarks(t){
  const p=ST.profile, now=syncMarkParts(p), was=SYNCMARKBASE||{}; SYNCMARKBASE=now;
  const ch=Object.keys(Object.assign({},was,now)).filter(k=>syncMarkIs(k,was[k]||[])!==syncMarkIs(k,now[k]||[])&&
    !(syncRec(p.marks)&&syncRec(p.marks[k])&&syncMarkIs(k,p.marks[k].v)===syncMarkIs(k,now[k]||[])));
  if(!ch.length)return;
  const M=syncRec(p.marks)?p.marks:(p.marks={});
  for(const k in M)t=Math.max(t,(syncAt(M[k])||0)+1);
  ch.forEach(k=>{M[k]=syncMarkEntry(t,now[k]||[],was[k])});
}
let SYNCBASE=null;                 // the flat values as they were at the last save
const syncStamps=()=>{if(!syncRec(ST.stamps))ST.stamps={};return ST.stamps};
/* Note the time of every plain value that has just changed. The first call
   only takes the baseline: what was already on the device when it started
   was not answered now. */
function syncNoteChanges(){
  const now=syncFlat(ST), recs=syncRecFlat(ST);
  if(!SYNCBASE){SYNCBASE=now;SYNCRECBASE=recs;SYNCMARKBASE=syncMarkParts(ST.profile);return}
  const st=syncStamps(), t=Date.now();
  for(const k in now)if(JSON.stringify(now[k])!==JSON.stringify(SYNCBASE[k]))st[k]=t;
  /* A record that was already here and changed: when. A new record needs no time —
     nothing on another device can be an older copy of it. A record gone takes its time
     with it, so the map stays the size of what is edited. */
  const was=SYNCRECBASE||{};
  for(const k in recs)if(k in was&&recs[k]!==was[k])st[k]=t;
  for(const k in st)if(k.indexOf('rec:')===0&&!(k in recs))delete st[k];
  SYNCBASE=now; SYNCRECBASE=recs;
  syncNoteMarks(t);
}

/* ---------- a record changed later wins whole ----------
   Records in a list that one device can edit while another still holds the old copy:
   a plan (its sets move after every workout) and a day's weigh-in. Joined by id, the two copies used to be merged field by field with this
   device winning — so a device that was behind put its older plan, its older set or its
   older weight back over the newer one on every device (integration audit A5, P1-1; rule 8:
   an older value never overwrites a newer one). Each such record now carries, in stamps,
   when it was last changed on any device ('rec:<list>:<key>'), and the merge takes the
   later one whole. Neither side changed it since it arrived: the ordinary merge, as before. */
/* Plans and weigh-ins only, for now: they are what changes after it has synced, and they
   are small. Fingerprinting every workout and activity on each save() doubled its cost
   (24 ms on a 967 KB state); a workout corrected afterwards still merges
   field by field, this device winning (audit A5, remaining). */
const SYNC_RECS=[
  ['mesos',    s=>s.mesos],
  ['bw',       s=>s.profile&&s.profile.bw]
];
let SYNCRECBASE=null;
/* 'rec:<list>:<key>' → a fingerprint of the record. */
function syncRecFlat(root){
  const out={};
  for(const [name,pick] of SYNC_RECS){
    const l=pick(root||{}); if(!Array.isArray(l))continue;
    for(const x of l)if(syncRec(x))out['rec:'+name+':'+syncKey(x)]=syncHash(JSON.stringify(x));
  }
  return out;
}
function syncSettleRecs(out,local,server){
  const la=syncRec(local.stamps)?local.stamps:{}, sa=syncRec(server.stamps)?server.stamps:{};
  for(const [name,pick] of SYNC_RECS){
    const l=pick(out); if(!Array.isArray(l))continue;
    const pre='rec:'+name+':', byKey=list=>{const m={};(Array.isArray(list)?list:[]).forEach(x=>{if(syncRec(x))m[syncKey(x)]=x});return m};
    const L=byKey(pick(local)), S=byKey(pick(server));
    for(let i=0;i<l.length;i++){
      const x=l[i]; if(!syncRec(x))continue;
      const k=syncKey(x), lt=+la[pre+k]||0, st=+sa[pre+k]||0;
      if(lt===st)continue;
      const src=lt>st?L[k]:S[k];
      if(src)l[i]=JSON.parse(JSON.stringify(src));
    }
  }
  return out;
}
/* Settle the tracked fields between two states by when each was answered.
   A field nobody has a time for is left exactly as the ordinary merge left
   it, so a device that has never answered anything changes nothing. */
function syncByTime(out,local,server){
  const la=syncRec(local.stamps)?local.stamps:{}, sa=syncRec(server.stamps)?server.stamps:{};
  const stamps=Object.assign({},sa);
  for(const k in la)if(!(k in stamps)||la[k]>stamps[k])stamps[k]=la[k];
  for(const k in stamps){
    if(k.indexOf('pick:')===0||k.indexOf('rec:')===0)continue;     // a whole list (syncSettlePicks) or a whole record (syncSettleRecs)
    const lt=+la[k]||0, st=+sa[k]||0;
    if(lt===st)continue;
    const from=lt>st?local:server;
    const i=k.lastIndexOf('.'), path=k.slice(0,i).split('.'), f=k.slice(i+1);
    const src=syncPath(from,path), dst=syncPath(out,path);
    if(src&&dst&&Object.prototype.hasOwnProperty.call(src,f))dst[f]=src[f];
  }
  out.stamps=stamps;
  return out;
}

/* Every save stamps what changed and schedules a sync. store.js stays
   ignorant of both: they are hooks in its registry (saveHook, core/store.js). */
saveHook('before',syncNoteChanges);
saveHook('before',function(){syncRemember(ST)});
saveHook('after',function(){syncSoon()});
/* What lives only on this phone — the cycle and day records (core/private.js) — follows
   the owner of the state the moment it changes, so the next draw shows the new owner's
   and never the last one's (Ivan, 20 Dec 2026: «Дані акаунта ніколи не переходять в інший
   акаунт»), and nobody's photos join the account signed into (data/photos.js). */
let SYNC_DEVOWN=null;
function syncOwnerSee(){
  const o=syncOwner(); if(o===SYNC_DEVOWN)return; SYNC_DEVOWN=o;
  if(typeof privOwner==='function')privOwner(o);
  if(typeof gearTakeBack==='function')gearTakeBack(o);
  if(typeof photoJoin==='function')photoJoin();
  if(typeof trackSettle==='function')trackSettle().catch(()=>{});
}
saveHook('after',syncOwnerSee);
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&Date.now()-LASTPULL>30000)syncNow(true);
  if(document.visibilityState==='hidden'&&SYNCT){clearTimeout(SYNCT);SYNCT=null;syncNow(false)}
});
/* The account's consents first: they decide whether there is anything to sync. */
/* The baseline of what was already answered is taken when the page has loaded, before
   anybody can tap: otherwise the first save() after a start only took the baseline, the
   change made in it got no time, and a device that was offline or quick lost that change
   to the account's older copy at its next merge (audit A5, P1-2: water switched off and a
   height cleared came back on). */
/* The baseline as the state stands now: both what each field and what each record was.
   Whatever installs a whole state (a pull, a test opening another device) calls this. */
function syncBaseReset(){SYNCBASE=syncFlat(ST);SYNCRECBASE=syncRecFlat(ST);SYNCMARKBASE=syncMarkParts(ST.profile)}
function syncBaseline(){if(!SYNCBASE){syncMarksHeard(ST);syncBaseReset()}}      // an older version may have run here last
window.addEventListener('load',syncBaseline);
window.addEventListener('load',()=>{if(signedIn())(typeof consentLoad==='function'?consentLoad():Promise.resolve()).then(()=>{
  if(typeof consentAsk==='function')consentAsk();
  return syncNow(true);
})});
