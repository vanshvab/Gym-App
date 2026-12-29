/* OVERHUMAN — cloud client: api() with its error codes, the session in the
   state (sign in / out), and the workout summaries sent to the feed.
   Training works without any of it. The screens are in ui/account.js and
   ui/screen-crew.js (audit D1): this file draws nothing.
*/
function CL(){ if(!ST.cloud)ST.cloud={token:null,user:null,synced:{},email:''}; return ST.cloud }

/* How long a request may take before the person is told so. Photos read by
   AI, the AI coach and the whole-state sync are slow by nature. */
const API_401_OTHER=/^(auth\/|import\/hevy$)/;       // a 401 here is about what was typed, never about the session
const API_TIMEOUT={normal:30000,slow:90000,slowPaths:/^(ai\/|import\/(vision|suggest)|food\/label|state$)/};

/* One request to the Worker. Every way it can fail ends as an Error with a
   sentence the person can act on, in their language, and a `code` a screen
   can branch on — never a raw "Failed to fetch":
     offline      the phone has no connection
     unreachable  it has one, but the server cannot be reached
     timeout      the server did not answer in time
     server       the server failed (5xx) — not the person's doing
     <server's>   a refusal the server explains: {error:{code,message}}, or {error:'area.key'}
                  (that string is the code), or {error:'a sentence'} (code 'refused');
                  .status is the HTTP status, the message is the server's own words
   A request the caller cancelled (its own AbortSignal) is rethrown as it is. */
/* The sentence for a key, or the key itself where core/lang.js is not loaded
   (a headless harness), which is what t() returns for a key it does not know. */
const apiSay=(k,p)=>typeof t==='function'?t(k,p):k;
/* Server codes a screen shows as they come (tr(e.message)): the sentence for
   each, in the reader's language. e.code stays the code. */
const SRV_SAY={'social.many':'net.tooMany','link.none':'signin.haveNone','link.gone':'signin.haveGone'};
async function api(path,opts){
  opts=opts||{};
  /* An AI feature the person turned off answers here, as the Worker would, and nothing is sent (data/ai-feat.js). */
  const featOff=typeof aiFeatGate==='function'?aiFeatGate(path):null;
  if(featOff&&featOff.raise){const e=new Error(featOff.raise);e.code=featOff.raise;e.status=featOff.status;e.data={error:featOff.raise};throw e}
  if(featOff)return featOff;
  const h=Object.assign({},opts.headers||{});
  if(opts.body!==undefined){h['content-type']='application/json';opts.body=JSON.stringify(opts.body)}
  const sentAs=CL().token; if(sentAs)h.authorization='Bearer '+sentAs;
  const limit=opts.timeout||(API_TIMEOUT.slowPaths.test(path)?API_TIMEOUT.slow:API_TIMEOUT.normal);
  const clock=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(limit):null;
  const signal=opts.signal&&clock&&AbortSignal.any?AbortSignal.any([opts.signal,clock]):(opts.signal||clock||undefined);
  const fail=(code,msg,status)=>{const e=new Error(msg);e.code=code;e.status=status||0;return e};
  let res;
  try{res=await fetch('/api/'+path,Object.assign({},opts,{headers:h,signal}))}
  catch(e){
    if(opts.signal&&opts.signal.aborted)throw e;                       // the caller cancelled it
    if(e&&e.name==='TimeoutError'||(clock&&clock.aborted))throw fail('timeout',apiSay('net.slow'));
    if(typeof navigator!=='undefined'&&navigator.onLine===false)throw fail('offline',apiSay('net.offline'));
    throw fail('unreachable',apiSay('net.unreachable'));
  }
  /* Read as JSON only when it says it is JSON: an HTML page (a 404 page, a
     Wi-Fi login portal) is never handed to the parser. A 200 that is not
     JSON did not come from the Worker, so the server was not reached. */
  const r=await jsonRead(res), data=r.data||{};
  if(res.ok&&!r.json)throw fail('unreachable',apiSay('net.unreachable'),res.status);
  /* A 401 that is not our server's own word on the session leaves the person signed in: a page that is not JSON is a Wi-Fi
     portal's, and these paths answer 401 about something else (a mistyped code, a Hevy key Hevy refused).
     The session ended without a sign-out: the state stays, and whose it is is written
     down first (data/sync.js syncOwner) — the user went with the session, and without
     an owner this state would count as nobody's and join the next account signed into.
     It speaks of the session it was asked with: a late no to the last one never signs out the one signed into since. */
  if(res.status===401&&r.json&&sentAs&&CL().token===sentAs&&!API_401_OTHER.test(path)){
    const u=CL().user;
    if(CL().owner==null&&u&&u.id!=null){CL().owner=String(u.id);CL().ownerName=u.handle||''}
    seenWipe();CL().token=null;CL().user=null;save();
    /* The sign-in screen takes over at once, over the same place (ui/screen-signin.js). */
    if(typeof signinOpen==='function'){signinOpen();renderBg()}
  }
  if(!res.ok){
    const er=data&&data.error, said=typeof er==='string'?er:(er&&typeof er.message==='string'?er.message:'');
    const e=res.status>=500&&(!said||res.status===500)?fail('server',apiSay('net.server'),res.status)
      :fail(er&&er.code||(/^[a-z][a-z_]*(\.[a-z_]+)+$/.test(said)?said:(res.status>=500?'server':'refused')),(SRV_SAY[said]&&apiSay(SRV_SAY[said]))||said||apiSay('net.failed',{n:res.status}),res.status);
    /* Words the server refused (worker/moderation.js): one kind sentence, wherever they were typed. */
    const words={'text.sexual':'body.mod.text','text.abuse':'body.mod.abuse'}[e.code];
    if(words&&typeof t==='function')e.message=t(words);
    e.data=data;
    /* Not known to be 18 (worker/age.js ageGate): the app asks the date, or stops (data/age.js). */
    if(/^age\.(ask|under18)$/.test(e.code)){e.message=apiSay('age.ask.leadIn');if(sentAs&&CL().token===sentAs&&typeof ageSaid==='function')ageSaid(e.code)}
    throw e;
  }
  return data;
}
/* The body of a reply, parsed only when its content type says JSON (and a
   204 is an empty answer). Shared by api() and jsonFetch(). */
async function jsonRead(res){
  if(res.status===204)return {data:{},json:true};
  const type=String(res.headers&&res.headers.get&&res.headers.get('content-type')||'');
  if(!/\bjson\b/i.test(type))return {data:null,json:false};
  try{return {data:await res.json(),json:true}}catch(e){return {data:null,json:false}}
}
/* A JSON request to an outside service (Open Food Facts), failing the way
   api() does — an Error with a code: offline, unreachable, timeout (the
   caller's own time limit or AbortSignal), server (5xx), refused (another
   error status, with .status and .data), reply (an answer that is not JSON). */
async function jsonFetch(url,opts){
  const fail=(code,status,data)=>{const e=new Error(code);e.code=code;e.status=status||0;e.data=data||{};return e};
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw fail('offline');
  let res;
  try{res=await fetch(url,opts||{})}
  catch(e){
    if(e&&(e.name==='AbortError'||e.name==='TimeoutError'))throw fail('timeout');
    throw fail(typeof navigator!=='undefined'&&navigator.onLine===false?'offline':'unreachable');
  }
  const r=await jsonRead(res);
  if(!res.ok)throw fail(res.status>=500?'server':'refused',res.status,r.data);
  if(!r.json)throw fail('reply',res.status);
  return r.data;
}
const signedIn=()=>!!(CL().token&&CL().user);


/* ---------- the session: what signing in and out change in the state ----------
   The screens that ask for the email and the code are in ui/account.js. */
/* A session exists, whichever door it came through. The account's data comes
   first (rev 0, no hash): on a second device that is what fills it. */
function authKeep(r){
  if(!CL().user||!r.user||String(CL().user.id)!==String(r.user.id))seenWipe();   // another account: nothing of the one before
  /* The same person again on a phone that held their copy: what they changed since is still theirs (data/sync.js syncFirst). */
  CL().mine=(CL().rev||CL().mine)&&r.user&&CL().owner===String(r.user.id)?1:0;
  CL().token=r.token;CL().user=r.user;CL().rev=0;CL().hash=null;
  /* The account's own address and name. The address typed on this phone may be another account's: Settings showed it under
     an account Apple had opened with a hidden address (24 Dec). */
  if(r.email)CL().email=r.email;
  CL().via=r.via||'';CL().photoIn=r.photo?1:0;
  CL().named=r.named||'';                    // waits for the account's copy (data/sync.js nameArrive)
  /* The state on this phone is now this account's (data/sync.js, syncOwner): one that
     belonged to nobody goes into it with this sign-in's merge, and only this once. */
  if(r.user&&r.user.id!=null){CL().owner=String(r.user.id);CL().ownerName=r.user.handle||''}
  save();
}
/* Signed out: this phone forgets the account, and the account's data leaves the phone
   with it (Ivan, 20 Dec: «Дані А лишаються на сервері в А й повертаються, коли ти знову
   входиш в А») — the caller has made sure it is all in the account (syncLeave).
   keepData: the account itself was deleted (ui/screen-erase.js), so its data has nowhere
   else to be: it stays on the phone and belongs to nobody now. */
function authForget(keepData){
  seenWipe();                              // core/last-seen.js
  if(!keepData&&typeof syncStartOver==='function'){syncStartOver('');return}
  /* What never went to the account stays with its data: nobody's now (core/private.js,
     data/photos.js). */
  const was=typeof syncOwner==='function'?syncOwner():'';
  if(typeof privOwner==='function')privOwner('','give');
  ST.settings.avaSent='';
  CL().token=null;CL().user=null;CL().synced={};CL().rev=0;CL().hash=null;CL().owner='';CL().ownerName='';CL().inv=null;save();
  if(was&&typeof photoGive==='function')photoGive(was);
  if(was&&typeof trackErase==='function')trackErase(was).catch(()=>{});      // where they went goes with the account (data/map-store.js)
}
/* What a nickname may be, in one place, so the screen and the check cannot
   drift apart. The server enforces the same rule; this is here so that the
   answer arrives before a round trip rather than after one. */
const HANDLE_RE=/^[A-Za-z0-9_]{3,20}$/;
const handleBare=h=>String(h||'').trim().replace(/^@+/,'');

/* ---------- sync ---------- */
function toPayload(s){
  const st=sessionStats(s);
  return{id:s.id,date:s.date,title:s.dayName||'Тренування',
    meso:(ST.mesos.find(m=>m.id===s.mesoId)||{}).name||'',week:s.week||0,
    duration_min:s.durationMin||0,volume_kg:st.vol,sets:st.sets,
    /* id: the feed card draws each movement as the mannequin and names it in the
       reader's language; prs: lifts with a new record, the card's star (liftNewBests,
       the rule of the session summary).
       fig: the man's or the woman's mannequin friends see it drawn on (Ivan, 23 Dec: «якщо там дівчина, повинен бути
       жіночий силует»); absent while the profile does not say. */
    payload:{stim:st.stim,prs:toPayloadPrs(s),...(SEX()?{fig:SEX()}:{}),exercises:s.entries.map(e=>toPayloadEx(e,s))}};
}
/* One movement as the post shares it (Ivan, 15 Dec: «Екран 1, як у Hevy»): every
   set done — weight, reps, kind (w warm-up, d drop, f failure: the logger's own
   marks, setMark) and a record mark (isPR, the logger's rule). The set's weight
   is what was logged: for a body-weight movement that is the added kilos (bw),
   for an assisted one the help (asst) — the person's body weight is never sent. */
function toPayloadEx(e,s){
  const ex=typeof exById==='function'?exById(e.exId):null, sets=(e.sets||[]).filter(x=>x&&x.done!==false&&(+x.reps||+x.w));
  const o={id:e.exId,name:exName(e.exId),sets:(e.sets||[]).filter(x=>!x.warm).length,
    rows:sets.map((x,i)=>{
      const k=x.warm?'w':(x.fail||x.rir===0||x.rir==='0')?'f':x.drop?'d':'';
      /* a record once: a set an earlier one of this movement already matched
         (as heavy, as many reps) is not marked again — five sets of 90 × 10 are one record */
      const met=sets.slice(0,i).some(y=>!y.warm&&(+y.w||0)>=(+x.w||0)&&(+y.reps||0)>=(+x.reps||0));
      let pr=0;try{pr=!x.warm&&!met&&typeof isPR==='function'&&isPR(e.exId,x,s.id,s.date)?1:0}catch(err){}
      return{w:+x.w||0,r:+x.reps||0,k:k,pr:pr};
    })};
  if(ex&&ex.eq==='bodyweight')o.bw=1;
  if(ex&&ex.asst)o.asst=1;
  return o;
}
function toPayloadPrs(s){
  if(typeof liftNewBests!=='function')return 0;
  const seen={};let n=0;
  (s.entries||[]).forEach(e=>{if(!e||seen[e.exId])return;seen[e.exId]=1;try{if(liftNewBests(e.exId,s).length)n++}catch(x){}});
  return n;
}
/* The newest shared workouts go once more when the mannequin friends should see changed, so the change does not
   wait for the next workout. The server updates the same rows: no new post, no second notice. */
const FIG_AGAIN=5;
function cloudFig(){
  if(!SEX()||CL().figSent===SEX())return;
  ST.sessions.filter(s=>CL().synced[s.id]).sort((a,b)=>a.date<b.date?1:-1).slice(0,FIG_AGAIN).forEach(s=>{CL().synced[s.id]=0});
  CL().figSent=SEX();
}
/* Tonnage counts both dumbbells of a pair since 23 Dec 2026: what friends see of the workouts shared before goes once
   more with the new figure, newest first, 40 a time. */
function cloudBells(){
  if(CL().bells===1)return;
  ST.sessions.forEach(s=>{if(CL().synced[s.id]&&(s.entries||[]).some(e=>e&&exBells(e.exId)===2))CL().synced[s.id]=0});
  CL().bells=1;
}
async function cloudPush(force){
  if(!signedIn())return;
  pvPush();
  cloudFig();cloudBells();
  const todo=ST.sessions.filter(s=>force||!CL().synced[s.id]).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,40);
  if(!todo.length)return;
  try{
    await api('workouts',{method:'POST',body:{workouts:todo.map(toPayload)}});
    todo.forEach(s=>CL().synced[s.id]=1);save();
  }catch(e){/* offline — next time */}
}

