/* OVERHUMAN — cloud client
   Account, sync and crew. Training works without any of it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   OVERHUMAN — cloud layer: account, sync, crew
   Training works offline; the account adds friends, feed and invites.
   ============================================================ */
function CL(){ if(!ST.cloud)ST.cloud={token:null,user:null,synced:{},email:''}; return ST.cloud }

/* How long a request may take before the person is told so. Photos read by
   AI, the AI coach and the whole-state sync are slow by nature. */
const API_TIMEOUT={normal:30000,slow:90000,slowPaths:/^(ai\/|import\/(vision|suggest|hevy-link)|food\/label|state$)/};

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
async function api(path,opts){
  opts=opts||{};
  const h=Object.assign({},opts.headers||{});
  if(opts.body!==undefined){h['content-type']='application/json';opts.body=JSON.stringify(opts.body)}
  if(CL().token)h.authorization='Bearer '+CL().token;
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
  if(res.status===401&&CL().token){CL().token=null;CL().user=null;save()}
  if(!res.ok){
    const er=data&&data.error, said=typeof er==='string'?er:(er&&typeof er.message==='string'?er.message:'');
    const e=res.status>=500&&(!said||res.status===500)?fail('server',apiSay('net.server'),res.status)
      :fail(er&&er.code||(/^[a-z][a-z_]*(\.[a-z_]+)+$/.test(said)?said:(res.status>=500?'server':'refused')),said||apiSay('net.failed',{n:res.status}),res.status);
    e.data=data;throw e;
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

/* ---------- sign in ---------- */
function authSheet(){
  const e=CL().email||'';
  sheet('<h3>Вхід</h3>'+
    '<p class="muted sm">Пароля немає. Надішлемо на пошту код із шести цифр. '+
    'Увійди тією самою поштою на кожному пристрої — тренування, програма й профіль будуть усюди однакові.</p>'+
    '<label class="field" style="margin-top:14px"><span>Пошта</span>'+
    '<input type="email" id="au_mail" inputmode="email" autocomplete="email" value="'+esc(e)+'" placeholder="you@example.com"></label>'+
    '<button class="btn block primary" id="au_go" style="margin-top:12px" onclick="authRequest()">Надіслати код</button>'+
    '<div id="au_msg" class="tiny muted center" style="margin-top:10px"></div>'+
    googleBtn());
}
/* Google sits under the code, not above it: the code works for everyone,
   needs no account anywhere else, and is the way back in when a provider is
   having a bad day. */
function googleBtn(){
  return '<div class="tiny dim center" style="margin:16px 0 10px">або</div>'+
    '<button class="btn block" onclick="authGoogle()">Увійти через Google</button>'+
    '<p class="tiny dim" style="margin-top:10px">Та сама адреса — той самий акаунт, '+
    'хоч кодом, хоч через Google.</p>';
}
/* A full page move, not fetch: the provider has to show its own screen, and
   an embedded view is refused by Google anyway. */
function authGoogle(){ location.href='/api/auth/google/start' }

/* ---------- coming back from a provider ----------
   The browser returns carrying a one-time code, which is worth nothing on
   its own: it lives a minute, dies on first use, and is traded here for the
   real session over a POST. The address bar is cleaned before anything
   else, so the code does not sit in history or travel in a Referer — and so
   that a reload cannot try to spend it twice. */
async function authLanding(){
  const q=new URLSearchParams(location.search);
  const code=q.get('signin'), err=q.get('signin_error');
  if(!code&&!err)return false;
  q.delete('signin');q.delete('signin_error');
  const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(err){toast(err);return false}
  try{
    const r=await api('auth/exchange',{method:'POST',body:{code}});
    authLanded(r);
    return true;
  }catch(e){toast(tr(e.message)||'Не вдалось завершити вхід');return false}
}
/* What happens once a session exists, whichever door it came through. */
function authLanded(r){
  CL().token=r.token;CL().user=r.user;save();
  if(typeof closeSheet==='function')closeSheet();
  toast('Вітаю, '+(r.user.name||r.user.handle));
  /* The account's data first: on a second device this is what fills it. */
  CL().rev=0;CL().hash=null;save();
  /* A link opened while signed out (a friend request, an invitation) waited
     for the account; it goes on now, whichever door the sign-in came through. */
  if(typeof inviteFlush==='function')inviteFlush();
  if(typeof openFlush==='function')openFlush();
  /* The account's consents decide whether there is a copy to fetch; the two
     questions are asked here, at sign-in, if the account has no answer yet. */
  (typeof consentLoad==='function'?consentLoad():Promise.resolve()).then(()=>{if(typeof consentAsk==='function')consentAsk();return syncNow(true)})
    .then(()=>cloudPush()).then(()=>{render();if(typeof avaPush==='function')avaPush()});render();
}
/* The sign-in form exists twice: inline on the first-run screen and in a
   sheet. The one in the open sheet is the one being typed into. */
const au=id=>document.querySelector('#scrim #'+id)||$('#'+id);
async function authRequest(){
  const email=(au('au_mail').value||'').trim().toLowerCase();
  if(!email){toast('Введи пошту');return}
  CL().email=email;save();
  /* The button says it is working (kit uiBusy); the line under it is for
     what came back. */
  au('au_msg').textContent='';
  try{
    await uiBusy(au('au_go'),()=>api('auth/request',{method:'POST',body:{email,lang:LANGUAGE()}}));
    sheet('<h3>Код надіслано</h3>'+
      '<p class="muted sm">Лист пішов на <b>'+esc(email)+'</b>. Код — у темі листа й у ньому самому. Введи його тут.</p>'+
      '<label class="field" style="margin-top:14px"><span>Код доступу</span>'+
      /* type=text, not number: a number input refuses iOS one-time-code autofill
         and eats a leading zero. maxlength and the oninput filter keep it to six
         digits, and a full code submits itself — one less tap at the gym. */
      '<input type="text" id="au_code" inputmode="numeric" pattern="[0-9]*" maxlength="6" '+
      'autocomplete="one-time-code" placeholder="000000" '+
      'oninput="this.value=this.value.replace(/\\D/g,\'\');if(this.value.length===6)authVerify()" '+
      'style="font-size:26px;text-align:center;letter-spacing:.3em;font-variant-numeric:tabular-nums"></label>'+
      '<button class="btn block primary" id="au_vgo" style="margin-top:12px" onclick="authVerify()">Увійти</button>'+
      '<div id="au_msg" class="tiny muted center" style="margin-top:10px"></div>'+
      '<button class="btn block ghost sm" style="margin-top:10px" onclick="authSheet()">Інша адреса</button>');
  }catch(err){const el=au('au_msg');if(el)el.textContent=tr(err.message)}
}
async function authVerify(){
  const code=(au('au_code').value||'').trim();
  if(code.length<6){toast('Код із шести цифр');return}
  au('au_msg').textContent='';
  try{
    const r=await uiBusy(au('au_vgo'),()=>api('auth/verify',{method:'POST',body:{email:CL().email,code}}));
    authLanded(r);
  }catch(err){const el=au('au_msg');if(el)el.textContent=tr(err.message)}
}
async function signOut(){
  /* This phone stops getting the account's pushes before the token goes. */
  if(typeof pushOff==='function'&&ST.settings.push)await pushOff(true);
  try{api('auth/logout',{method:'POST',body:{}})}catch(e){}
  PULSE={requests:0,unread:0,invites:0,last:null};appBadge();
  /* The next account on this phone has not been sent the photo yet. */
  ST.settings.avaSent='';
  CL().token=null;CL().user=null;CL().synced={};CL().rev=0;CL().hash=null;save();render();
}
/* What a nickname may be, in one place, so the screen and the check cannot
   drift apart. The server enforces the same rule; this is here so that the
   answer arrives before a round trip rather than after one. */
const HANDLE_RE=/^[A-Za-z0-9_]{3,20}$/;
const handleBare=h=>String(h||'').trim().replace(/^@+/,'');

function editAccount(){
  const u=CL().user;
  /* The @ is shown, not typed. It used to be part of the value in the field,
     so the field arrived holding "@vanshvab" — which the server rejects,
     every time, for a character the person never entered. */
  sheet('<h3>Акаунт</h3>'+
    '<label class="field"><span>Нікнейм</span>'+
    '<div class="row" style="gap:0;align-items:stretch">'+
      '<span class="dim" style="display:flex;align-items:center;padding:0 2px 0 14px;background:var(--tile-2);'+
        'border:1px solid var(--line);border-right:0;border-radius:var(--r-sm) 0 0 var(--r-sm);font-size:16px">@</span>'+
      '<input type="text" id="ac_h" class="grow" style="border-radius:0 var(--r-sm) var(--r-sm) 0;padding-left:2px" '+
      'autocapitalize="off" value="'+esc(handleBare(u.handle))+'" oninput="acCheck()">'+
    '</div></label>'+
    '<p class="tiny dim" style="margin:6px 0 0">За ним тебе знаходять друзі. Пошуку людей у застосунку немає — тільки точний нікнейм. '+
    'Від 3 до 20 символів: латинські літери, цифри, _</p>'+
    '<label class="field" style="margin-top:12px"><span>Імʼя</span><input type="text" id="ac_n" value="'+esc(u.name||'')+'"></label>'+
    '<button class="btn block primary" id="ac_go" style="margin-top:14px" onclick="saveAccount()">Зберегти</button>'+
    '<div id="ac_msg" class="tiny center" style="margin-top:10px"></div>');
}
/* Say what is wrong while it is being typed, in the one place the eye is
   already looking. */
function acCheck(){
  const f=$('#ac_h'), m=$('#ac_msg'), b=$('#ac_go'); if(!f||!m)return true;
  const h=handleBare(f.value), ok=HANDLE_RE.test(h);
  if(b)b.disabled=!ok;
  if(ok||!h){m.textContent='';m.style.color='';return ok}
  m.style.color='var(--bad)';
  m.textContent=tr(h.length<3?'Закороткий нікнейм: від 3 символів.':
    h.length>20?'Задовгий нікнейм: до 20 символів.':
    'Тільки латинські літери, цифри та _');
  return false;
}
async function saveAccount(){
  const b=$('#ac_go'), m=$('#ac_msg');
  if(!acCheck())return;
  /* A tap used to do nothing visible for as long as the network took, and a
     refusal came back looking exactly like the help text under it. Both now
     say what they are. */
  if(m){m.textContent='';m.style.color=''}
  try{
    const r=await uiBusy(b,()=>api('me',{method:'POST',body:{handle:handleBare($('#ac_h').value),name:$('#ac_n').value}}));
    /* A 200 with a body that is not the user — a captive portal, a proxy, a
       stray HTML page — would otherwise set the account to undefined and look
       exactly like being signed out. */
    if(!r||!r.user||!r.user.handle)throw new Error('Неочікувана відповідь сервера. Спробуй ще раз.');
    CL().user=r.user;save();closeSheet();render();toast('Збережено');
  }catch(err){
    if(m){m.style.color='var(--bad)';
      m.textContent=tr(err&&err.message?err.message:'Не вдалось зберегти — немає звʼязку. Спробуй ще раз.')}
  }
}

/* ---------- sync ---------- */
function toPayload(s){
  const st=sessionStats(s);
  return{id:s.id,date:s.date,title:s.dayName||'Тренування',
    meso:(ST.mesos.find(m=>m.id===s.mesoId)||{}).name||'',week:s.week||0,
    duration_min:s.durationMin||0,volume_kg:st.vol,sets:st.sets,
    payload:{stim:st.stim,exercises:s.entries.map(e=>({name:exName(e.exId),sets:e.sets.filter(x=>!x.warm).length}))}};
}
async function cloudPush(force){
  if(!signedIn())return;
  const todo=ST.sessions.filter(s=>force||!CL().synced[s.id]).slice(0,40);
  if(!todo.length)return;
  try{
    await api('workouts',{method:'POST',body:{workouts:todo.map(toPayload)}});
    todo.forEach(s=>CL().synced[s.id]=1);save();
  }catch(e){/* offline — next time */}
}

/* ============================================================
   SCREEN: crew
   ============================================================ */
let CREW='feed', CREWDATA={}, CREWBUSY={}, CHAT=null;
function viewCrew(){
  if(!signedIn())return'<div class="empty"><b>Потрібен акаунт</b>'+
    '<p class="sm">Тренування пишуться й без нього. Акаунт потрібен для друзів, стрічки, '+
    'повідомлень і спільних тренувань.</p>'+
    '<button class="btn primary" style="margin-top:16px" onclick="authSheet()">Увійти поштою</button></div>';
  let h='<div class="seg crewseg">'+
    [['feed','Стрічка'],['chats','Чати'],['friends','Друзі'],['invites','Разом']].map(([k,l])=>
    '<button aria-pressed="'+(CREW===k)+'" onclick="setCrew(\''+k+'\')">'+tr(l)+badge(pulseOf(k))+'</button>').join('')+'</div>';
  h+=pushNudge();
  const d=CREWDATA[CREW];
  if(d===undefined){
    if(!CREWBUSY[CREW]){CREWBUSY[CREW]=1;setTimeout(loadCrew,0)}
    return h+uiSkel(4);
  }
  /* Design audit V10: the reason, and a way to try again without leaving. */
  if(d===null)return h+'<div class="empty crewoff"><p class="sm">'+esc(t('crew.offline'))+'</p>'+uiBtn(t('crew.retry'),'setCrew(CREW)','primary')+'</div>';
  if(CREW==='feed')return h+renderFeed(d);
  if(CREW==='friends')return h+renderFriends(d);
  if(CREW==='invites')return h+renderInvites(d);
  return h+renderChats(d);
}
function setCrew(k){CREW=k;CREWDATA[k]=undefined;delete CREWBUSY[k];CHAT=null;render()}
async function loadCrew(){
  const k=CREW;
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{CREWDATA[k]=await api(route)}catch(e){CREWDATA[k]=null}
  delete CREWBUSY[k];
  if(CREW===k)render();
}

/* ---------- feed ---------- */
function renderFeed(d){
  const f=d.feed||[];
  if(!f.length)return'<div class="empty"><b>Стрічка порожня</b>'+
    '<p class="sm">Тут зʼявляться твої тренування й тренування друзів. Додай когось у вкладці «Друзі».</p></div>';
  return f.map(w=>
    '<div class="card" style="margin-bottom:12px">'+
      '<div class="spread"><div class="favrow">'+avaFor(w.handle,w.name,w.ava)+'<div><b class="sm">'+esc(w.name)+'</b>'+
      (w.mine?' <span class="pill">ти</span>':'')+
      '<div class="tiny dim">@'+esc(w.handle)+' · '+fmtD(w.date)+'</div></div></div>'+
      (w.meso?'<span class="pill cool">'+esc(w.meso)+(w.week?' W'+w.week:'')+'</span>':'')+'</div>'+
      '<div style="font-family:var(--font-display);font-weight:800;font-size:17px;margin-top:10px">'+esc(w.title||'Тренування')+'</div>'+
      '<div class="row tiny muted" style="gap:18px;margin-top:8px">'+
      '<span>Час <b class="num">'+(w.duration_min||0)+' хв</b></span>'+
      '<span>Сети <b class="num">'+(w.sets||0)+'</b></span>'+
      (w.stim!=null?'<span>Стим. повт. <b class="num">'+w.stim+'</b></span>'
        :'<span>Обʼєм <b class="num">'+Math.round(w.volume_kg||0)+' кг</b></span>')+'</div>'+
      (w.exercises&&w.exercises.length?'<div class="tiny dim" style="margin-top:8px">'+
        w.exercises.map(e=>esc(e.sets+' × '+e.name)).join(' · ')+'</div>':'')+
      feedActions(w)+
      '</div>').join('');
}
/* The row under a workout. Icons, not worded buttons: three full-width
   buttons stacked under every card turned a feed into a column of calls to
   action, and a heart needs no label in any language. The count sits beside
   the glyph and is absent at zero, so an untouched card stays quiet.

   The liked heart is not filled. Nothing in this icon set is (see ui/icons.js):
   a filled glyph beside outlined ones reads as another family, so the pressed
   state is carried the same way the live tab carries it — full colour and a
   heavier stroke. */
function feedAct(on,name,n,label,call,colour){
  return'<button class="fact'+(on?' on':'')+'" aria-pressed="'+(on?'true':'false')+'" '+
    'aria-label="'+esc(tr(label))+'" onclick="'+call+'"'+
    (on&&colour?' style="color:'+colour+'"':'')+'>'+
    icon(name,21,0,on)+(n?'<span class="num tiny">'+n+'</span>':'')+'</button>';
}
function feedActions(w){
  return'<div class="facts">'+
    feedAct(w.liked,'heart',w.likes,'Лайк','toggleLike(\''+w.id+'\','+(w.liked?'false':'true')+')','var(--bad)')+
    feedAct(false,'comment',w.comments,'Коментарі','openComments(\''+w.id+'\')')+
    (w.mine?'':feedAct(false,'send',0,'Написати','openChat(\''+esc(w.handle)+'\')'))+
    (w.mine?'':feedAct(false,'more',0,t('crew.more'),'safMore({handle:\''+esc(w.handle)+'\',kind:\'workout\',id:\''+esc(w.id)+'\',friend:true})'))+
    '</div>';
}
/* ---------- comments ---------- */
/* Held open while the sheet is: the list is fetched once per opening and the
   sheet redraws from COMM, so typing does not re-request. */
let COMM=null;
async function openComments(id){
  COMM={id,list:undefined,draft:''};
  commDraw();
  try{COMM.list=(await api('comments?workout_id='+encodeURIComponent(id))).comments||[]}
  catch(e){COMM.list=null;COMM.err=e.message}
  if(COMM&&COMM.id===id)commDraw();
}
function commDraw(){
  const c=COMM; if(!c)return;
  let h='<h3>Коментарі</h3>';
  if(c.list===undefined)h+=uiWait('Завантажую…');
  else if(c.list===null)h+='<p class="muted sm center" style="padding:20px">'+esc(c.err||'Немає звʼязку.')+'</p>';
  else if(!c.list.length)h+='<p class="muted sm" style="margin:10px 0 0">Ще нічого не написано. Будь першим.</p>';
  else h+='<div class="stack" style="margin-top:12px;gap:14px">'+c.list.map(function(m){
    return'<div class="spread" style="align-items:flex-start;gap:10px"><div class="grow">'+
      '<b class="sm">'+usr(m.name)+'</b>'+(m.mine?' <span class="pill">ти</span>':'')+
      '<div class="tiny dim" style="margin-top:1px">@'+usr(m.handle)+' · '+esc(commWhen(m.at))+'</div>'+
      '<div class="sm" style="margin-top:5px;white-space:pre-wrap">'+usr(m.body)+'</div></div>'+
      (m.mine?'<button class="fact" aria-label="'+esc(tr('Видалити'))+'" onclick="delComment(\''+m.id+'\')">'+icon('trash',17)+'</button>'
        :'<button class="fact" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(m.handle)+'\',kind:\'comment\',id:\''+esc(m.id)+'\',back:\'comments\'})">'+icon('more',17)+'</button>')+
    '</div>';
  }).join('')+'</div>';
  /* The field is live even while the list loads: there is nothing to read
     first before you can write, and a disabled box would only say "wait". */
  h+='<div class="row" style="margin-top:16px">'+
    '<input type="text" id="comm_in" class="grow" maxlength="500" placeholder="'+esc(tr('Написати коментар'))+'" '+
    'value="'+esc(c.draft||'')+'" oninput="if(COMM)COMM.draft=this.value" '+
    'onkeydown="if(event.key===\'Enter\')sendComment()">'+
    '<button class="btn primary send" aria-label="'+esc(tr('Надіслати'))+'" onclick="sendComment()">'+icon('send',18)+'</button></div>';
  sheet(h);
}
/* "щойно / 14 хв / 3 год", then the date. A clock time under every line in a
   thread of four is noise; the age is what the reader wants. */
function commWhen(ts){
  const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return'щойно';
  if(s<3600)return Math.round(s/60)+' хв';
  if(s<86400)return Math.round(s/3600)+' год';
  return fmtD(new Date(ts).toISOString().slice(0,10));
}
async function sendComment(){
  const c=COMM; if(!c)return;
  const el=$('#comm_in'), body=((el&&el.value)||c.draft||'').trim();
  if(!body)return;
  c.draft='';if(el)el.value='';
  try{
    await api('comments',{method:'POST',body:{workout_id:c.id,body:body}});
    c.list=(await api('comments?workout_id='+encodeURIComponent(c.id))).comments||[];
    commCount(c.id,c.list.length);
    commDraw();render();
  }catch(e){c.draft=body;toast(e.message)}
}
async function delComment(cid){
  const c=COMM; if(!c)return;
  try{
    await api('comments',{method:'DELETE',body:{workout_id:c.id,id:cid}});
    c.list=(c.list||[]).filter(function(m){return m.id!==cid});
    commCount(c.id,c.list.length);
    commDraw();render();
  }catch(e){toast(e.message)}
}
/* Keep the number under the card in step with the sheet without refetching
   the whole feed for one word. */
function commCount(id,n){
  const w=((CREWDATA.feed||{}).feed||[]).find(function(x){return x.id===id});
  if(w)w.comments=n;
}

async function toggleLike(id,on){
  try{
    await api('likes',{method:on?'POST':'DELETE',body:{workout_id:id}});
    const w=(CREWDATA.feed.feed||[]).find(x=>x.id===id);
    if(w){w.liked=on;w.likes=(w.likes||0)+(on?1:-1);if(w.likes<0)w.likes=0}
    render();
  }catch(e){toast(e.message)}
}

/* ---------- friends ---------- */
function renderFriends(d){
  const fr=d.friends||[];
  const inc=fr.filter(f=>f.status==='pending'&&f.incoming);
  const out=fr.filter(f=>f.status==='pending'&&!f.incoming);
  const ok=fr.filter(f=>f.status==='accepted');
  let h='<div class="card"><div class="spread"><div class="grow">'+
    '<div class="tiny dim">Твій нікнейм</div><b class="sm">@'+esc(CL().user.handle)+'</b></div>'+
    '<button class="btn sm" onclick="addFriendPrompt()">Додати</button></div>'+
    '<button class="btn block" style="margin-top:12px" onclick="shareInvite()">'+icon('send',18)+'Поділитися лінком</button>'+
    '<p class="tiny muted" style="margin:10px 0 0">Лінк відкриє застосунок із уже вписаним нікнеймом. '+
    'Списку людей і пошуку в застосунку немає — інакше тебе не знайти.</p></div>';
  if(inc.length)h+='<div class="sectitle" style="margin-top:18px">Запити до тебе</div><div class="card">'+
    inc.map(f=>'<div class="lrow"><div class="grow"><span class="nm sm">'+esc(f.name)+'</span>'+
      '<div class="tiny dim">@'+esc(f.handle)+'</div></div>'+
      '<button class="btn sm primary" onclick="respondFriend(\''+esc(f.handle)+'\',true)">Прийняти</button>'+
      '<button class="btn sm ghost" onclick="respondFriend(\''+esc(f.handle)+'\',false)">Ні</button>'+
      '<button class="iconbtn" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(f.handle)+'\',kind:\'user\'})">'+icon('more',16)+'</button></div>').join('')+'</div>';
  if(ok.length)h+='<div class="sectitle" style="margin-top:18px">Друзі</div><div class="card">'+
    ok.map(f=>'<div class="lrow">'+avaFor(f.handle,f.name,f.ava)+'<div class="grow"><span class="nm sm">'+esc(f.name)+'</span>'+
      '<div class="tiny dim">@'+esc(f.handle)+'</div></div>'+
      '<button class="btn sm" onclick="openChat(\''+esc(f.handle)+'\')">Написати</button>'+
      '<button class="iconbtn" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(f.handle)+'\',name:\''+esc(f.name).replace(/'/g,'')+'\',kind:\'user\',friend:true})">'+icon('more',16)+'</button></div>').join('')+'</div>';
  if(out.length)h+='<div class="sectitle" style="margin-top:18px">Надіслані запити</div><div class="card">'+
    out.map(f=>'<div class="lrow"><span class="grow sm">@'+esc(f.handle)+'</span>'+
      '<span class="pill">чекає</span></div>').join('')+'</div>';
  if(!fr.length)h+='<div class="empty"><b>Друзів ще немає</b><p class="sm">Додай когось за нікнеймом.</p></div>';
  /* Who is blocked, behind a tap; and, for the owner only, the reports to act on. */
  const extra=[];
  if(d.reports!=null)extra.push(uiRow({label:esc(t('crew.reports')),raw:true,value:String(d.reports),chev:true,onclick:'safReports()',cls:'safreports'}));
  if(d.blocked)extra.push(uiRow({label:esc(t('crew.blockedList')),raw:true,value:String(d.blocked),chev:true,onclick:'safBlockedSheet()',cls:'safblocked'}));
  if(extra.length)h+='<div class="safrows">'+uiList(extra)+'</div>';
  return h;
}
function addFriendPrompt(pre){
  sheet('<h3>Додати друга</h3><label class="field"><span>Нікнейм</span>'+
    '<input type="text" id="fr_h" placeholder="нікнейм" autocapitalize="off" value="'+esc(pre||'')+'"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="addFriend()">Надіслати запит</button>'+
    '<div id="fr_msg" class="tiny muted center" style="margin-top:10px"></div>');
}
/* ---------- invite by link ----------
   A nickname typed from memory is one letter away from a request sent to a
   stranger. A link carries it exactly, and opens the app on the request with
   the field already filled. */
function inviteLink(handle){
  return location.origin+'/?add='+encodeURIComponent(handle||(CL().user||{}).handle||'');
}
async function shareInvite(){
  const h=(CL().user||{}).handle; if(!h)return;
  const url=inviteLink(h);
  const data={title:'OVERHUMAN',text:tr('Додай мене в OVERHUMAN: @')+h,url:url};
  /* The system sheet where there is one: it reaches the messenger the two of
     them actually use, which no in-app list could guess. Clipboard otherwise,
     and the link shown in plain text if even that is refused, so the invite
     is never a button that silently does nothing. */
  try{ if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return} }
  catch(e){ if(e&&e.name==='AbortError')return }
  try{ await navigator.clipboard.writeText(url); toast('Лінк скопійовано'); return }catch(e){}
  sheet('<h3>Твій лінк</h3><p class="sm muted">Скопіюй і передай другові.</p>'+
    '<input type="text" class="block" readonly onclick="this.select()" value="'+esc(url)+'" style="margin-top:12px">');
}
/* A link opened on this device: ?add=handle. Consumed once and stripped from
   the URL, so a reload does not reopen the sheet, and held until there is an
   account to send the request from. */
let ADDWANT=null;
function inviteFromUrl(){
  const m=/[?&]add=([^&]+)/.exec(location.search||'');
  if(!m)return;
  let h=''; try{h=decodeURIComponent(m[1])}catch(e){h=m[1]}
  h=String(h).trim().replace(/^@/,'').toLowerCase();
  history.replaceState(null,'',location.pathname+location.hash);
  if(!/^[a-z0-9_.-]{2,32}$/.test(h))return;
  ADDWANT=h;
}
/* Called from the render loop: the sheet needs an account, and that may only
   arrive after the sign-in round trip. */
function inviteFlush(){
  if(!ADDWANT||!CL().token||!CL().user)return;
  const h=ADDWANT; ADDWANT=null;
  if(h===(CL().user.handle||'').toLowerCase()){toast('Це твій власний лінк');return}
  TAB='me';setCrew('friends');addFriendPrompt(h);
}
async function addFriend(){
  try{
    const r=await api('friends/request',{method:'POST',body:{handle:$('#fr_h').value}});
    closeSheet();
    toast(r.status==='accepted'?'Тепер ви друзі':r.status==='pending'?'Запит надіслано':'Ви вже друзі');
    setCrew('friends');pulse();
  }catch(e){$('#fr_msg').textContent=e.code==='block.first'?t('crew.blockFirst'):tr(e.message)}
}
async function respondFriend(handle,accept){
  try{
    const r=await api('friends/respond',{method:'POST',body:{handle,accept}});
    if(accept&&r.status==='accepted')toast(tr('Тепер ви друзі'));
    crewQuiet('friends');pulse();
  }catch(e){toast(tr(e.message))}
}
/* Ending a friendship is its own route: "declining" only answers a request
   that is still pending, and the server refuses it for an accepted one. */
async function removeFriend(handle){
  try{await api('friends',{method:'DELETE',body:{handle}});crewQuiet('friends');pulse()}
  catch(e){toast(tr(e.message))}
}
function unfriend(handle,name){
  confirmSheet(tr('Видалити з друзів?'),'@'+handle+' · '+tr('Листування закриється. Додати знову можна новим запитом.'),'Видалити',function(){removeFriend(handle)});
}

/* ---------- reporting and blocking (worker/safety.js, App Store 1.2) ----------
   One sheet of actions for a person or something of theirs, then the next
   step drawn into the same sheet (a popup never opens over another): the
   reasons, then the thank-you with the offer to block. Choices only, no
   typing. o = {handle, name?, kind: 'workout'|'comment'|'user', id?,
   friend?, back?} — back:'comments' returns to the comments sheet once the
   report is sent. */
let SAF=null;
/* code → key, each key written out whole (test/strings.test.js) */
const SAF_WHY={spam:'crew.why.spam',abuse:'crew.why.abuse',sexual:'crew.why.sexual',hate:'crew.why.hate',violence:'crew.why.violence',other:'crew.why.other'};
const SAF_KIND={comment:'crew.kind.comment',message:'crew.kind.message',workout:'crew.kind.workout',user:'crew.kind.user'};
function safMore(o){SAF=o;safDraw()}
/* Where "Back" and "Done" return to: the comments sheet this came from, or nowhere. */
function safDone(){const o=SAF;SAF=null;if(o&&o.back==='comments'&&COMM)commDraw();else closeSheet()}
function safDraw(){
  const o=SAF; if(!o)return;
  const h=o.handle, rows=[];
  const what={workout:t('crew.reportPost'),comment:t('crew.reportComment'),user:t('crew.reportUser',{h:h})}[o.kind];
  if(what)rows.push(uiRow({label:esc(what),raw:true,pic:uiPic('warn'),onclick:'safReasons()',cls:'safreport'}));
  rows.push(uiRow({label:esc(t('crew.block',{h:h})),raw:true,pic:uiPic('close'),onclick:'safBlockAsk()',cls:'safblock'}));
  if(o.friend)rows.push(uiRow({label:esc(t('crew.unfriend')),raw:true,pic:uiPic('trash'),onclick:"SAF=null;unfriend('"+esc(h)+"','"+esc(o.name||h).replace(/'/g,'')+"')",cls:'safunfriend'}));
  sheet('<div class="safsheet">'+uiStack('<h3>@'+usr(h)+'</h3>',uiList(rows),uiBtn(o.back?'Назад':'Скасувати','safDone()'))+'</div>');
}
function safReasons(){
  const o=SAF; if(!o)return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.why'))+'</h3>',
    uiList(Object.keys(SAF_WHY).map(k=>uiRow({label:esc(t(SAF_WHY[k])),raw:true,onclick:"safSend('"+k+"',this)",cls:'safwhy','attr':'data-why="'+k+'"'}))),
    uiBtn('Назад','safDraw()'))+'</div>');
}
async function safSend(reason,el){
  const o=SAF; if(!o)return;
  try{
    await uiBusy(el,()=>api('reports',{method:'POST',body:{kind:o.kind,id:o.kind==='user'?o.handle:o.id,reason:reason}}));
    if(SAF!==o)return;
    sheet('<div class="safsheet safthanks">'+uiStack('<h3>'+esc(t('crew.done'))+'</h3>','<p class="sm">'+esc(t('crew.reported'))+'</p>',
      uiBtn(t('crew.block',{h:o.handle}),'safBlockAsk()','danger'),uiBtn(t('crew.done'),'safDone()','primary'))+'</div>');
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
function safErr(e){
  const k={'report.own':'crew.err.report.own','report.gone':'crew.err.report.gone','report.many':'crew.err.report.many'}[e&&e.code];
  return t(k||'crew.err.other');
}
function safBlockAsk(){
  const o=SAF; if(!o)return;
  const h=o.handle;
  confirmSheet(t('crew.blockQ',{h:h}),t('crew.blockWhat'),t('crew.blockOk'),function(){safBlock(h)});
}
async function safBlock(h){
  SAF=null;
  try{
    await api('blocks',{method:'POST',body:{handle:h}});
    toast(t('crew.blocked',{h:h}));
    if(typeof haptic==='function')haptic('ok');
    /* Out of their conversation, and every list redrawn without them. */
    if(CHAT&&CHAT.handle===h){CHAT=null;NAV=[];}
    CREWDATA={};setCrew(CREW);if(typeof pulse==='function')pulse();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safBlockedSheet(){
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.blockedList'))+'</h3>',uiWait('Завантажую…'))+'</div>');
  let list=null;
  try{list=(await api('blocks')).blocked||[]}catch(e){toast(safErr(e),{kind:'warn'});return}
  if(!$('#scrim .safsheet'))return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.blockedList'))+'</h3>',
    list.length?uiList(list.map(b=>uiRow({label:usr(b.name),raw:true,sub:'@'+usr(b.handle),
      end:uiBtn(t('crew.unblock'),"safUnblock('"+esc(b.handle)+"',this)",'sm')}))):'<p class="sm muted">'+esc(t('crew.blockedNone'))+'</p>',
    uiBtn(t('crew.done'),'closeSheet()'))+'</div>');
}
async function safUnblock(h,el){
  try{
    await uiBusy(el,()=>api('blocks',{method:'DELETE',body:{handle:h}}));
    toast(t('crew.unblocked',{h:h}));
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safBlockedSheet();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
/* The owner's queue: what was reported, by whom, about whom, and the copy of
   it kept when it was reported. Remove takes the content; dismiss closes. */
async function safReports(){
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',uiWait('Завантажую…'))+'</div>');
  let list=null;
  try{list=(await api('reports')).reports||[]}catch(e){toast(safErr(e),{kind:'warn'});return}
  if(!$('#scrim .safsheet'))return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',
    list.length?list.map(r=>'<div class="card safrep">'+uiStack(
      '<b class="sm">'+esc(t(SAF_KIND[r.kind]||SAF_KIND.user))+'</b>',
      '<span class="tiny dim">'+esc(t('crew.reportBy',{by:r.by||'—',about:r.about||'—',why:t(SAF_WHY[r.reason]||SAF_WHY.other)}))+'</span>',
      '<p class="sm safcopy">'+usr(r.content||'')+'</p>',
      '<div class="k-chips">'+(r.kind==='user'?'':uiBtn(t('crew.remove'),"safResolve('"+esc(r.id)+"','remove',this)",'danger sm'))+
        uiBtn(t('crew.dismiss'),"safResolve('"+esc(r.id)+"','dismiss',this)",'sm')+'</div>')+'</div>').join('')
      :'<p class="sm muted">'+esc(t('crew.reportsNone'))+'</p>',
    uiBtn(t('crew.done'),'closeSheet()'))+'</div>');
}
async function safResolve(id,action,el){
  try{
    await uiBusy(el,()=>api('reports/resolve',{method:'POST',body:{id:id,action:action}}));
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safReports();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}

/* ---------- messages ---------- */
function renderChats(d){
  const t=(d.threads||[]).filter(x=>x.last_at||true);
  if(!t.length)return'<div class="empty"><b>Нема з ким листуватись</b><p class="sm">Додай друзів.</p></div>';
  return'<div class="card">'+t.map(x=>
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="openChat(\''+esc(x.handle)+'\')">'+
    '<span class="nm sm">'+esc(x.name||x.handle)+'</span>'+
    '<div class="tiny dim">'+(x.last_body?esc(String(x.last_body).slice(0,52)):'—')+'</div></button>'+
    badge(x.unread)+'</div>').join('')+'</div>';
}
async function openChat(handle){
  CHAT={handle,data:undefined};TAB='me';CREW='chats';
  NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}];render();
  try{CHAT.data=await api('messages?with='+encodeURIComponent(handle))}catch(e){CHAT.data=null}
  render();chatToEnd(false);
  if(typeof pulse==='function')pulse();
}
function closeChat(){back()}
/* ---------- a thread ----------
   Drawn the way a phone draws one: a run of messages from one person is one
   block with a single tail, a time appears where a run ends rather than
   under every line, and the day is named once above the first message of it.
   Anything else turns four words into four cards. */
function chatWhen(ts){
  return new Date(ts).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
}
function chatDay(ts){
  const d=new Date(ts), t=new Date(), y=new Date(Date.now()-86400000);
  const same=(a,b)=>a.toDateString()===b.toDateString();
  if(same(d,t))return'Сьогодні';
  if(same(d,y))return'Вчора';
  return d.toLocaleDateString(LOC(),{day:'numeric',month:'long'});
}
/* Two messages belong to the same run when the same person sent them close
   enough together that a second timestamp would say nothing. */
const CHAT_RUN=5*60*1000;
function chatRuns(ms){
  return ms.map(function(m,i){
    const pv=ms[i-1], nx=ms[i+1];
    const openerOf=function(a,b){return!a||a.mine!==b.mine||(b.at-a.at)>CHAT_RUN};
    const first=openerOf(pv,m), last=!nx||openerOf(m,nx);
    return{m:m,first:first,last:last,
      day:(!pv||new Date(pv.at).toDateString()!==new Date(m.at).toDateString())?chatDay(m.at):null};
  });
}
function viewChat(){
  const d=CHAT.data;
  /* A conversation is a full screen of its own, like every messenger's: its
     own header with Back, the thread scrolling in the middle and the field on
     the bottom edge — directly over the keyboard when it is open. It is
     pinned to the VISIBLE part of the screen (chatFit), so iOS opening the
     keyboard cannot push the field into the middle of the page with the tab
     bar floating over a black gap, which is what a page-flow chat did. */
  let h='<div class="chatv" id="chatv"><div class="chathead">'+
    '<button class="iconbtn plain chatback" aria-label="'+esc(tr('Чати'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait('Завантажую…')+'</div>';
  if(d===null)return h+'</div><p class="muted sm center" style="padding:20px">Немає звʼязку.</p></div>';
  h+='<div class="grow chatwho"><b>'+usr(d.with.name)+'</b><span>@'+usr(d.with.handle)+'</span></div>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(d.with.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  /* Messages still on their way out are shown in place, greyed, so the thread
     answers immediately and a slow network is visible rather than silent. */
  h+='<div class="thread" id="thread">'+chatThread()+'</div>';
  h+='<div class="composer"><textarea id="msg_in" rows="1" maxlength="2000" aria-label="'+esc(t('a11y.message'))+'" '+
     'placeholder="'+esc(tr('Напиши повідомлення'))+'" oninput="chatGrow(this)" '+
     'onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();sendMsg()}">'+
     esc(CHAT.draft||'')+'</textarea>'+
     '<button class="btn primary send" aria-label="'+esc(tr('Надіслати'))+'" onpointerdown="event.preventDefault()" onclick="sendMsg()">'+
     icon('send',18)+'</button></div></div>';
  return h;
}
/* Pin the conversation to what is actually visible. On an iPhone the keyboard
   shrinks the visual viewport and scrolls it; the layout viewport (which a
   fixed element follows) stays put. So the box takes the visible rectangle's
   top and height, the page behind is locked, and the tab bar is covered —
   a conversation has Back, not tabs. Called after every render and on every
   viewport change; off the chat it only undoes itself. */
function chatFit(){
  const v=document.getElementById('chatv'), root=document.documentElement;
  if(!v){root.classList.remove('chat-open');return}
  root.classList.add('chat-open');
  const vv=window.visualViewport;
  const top=vv?Math.round(vv.offsetTop):0, hgt=vv?Math.round(vv.height):window.innerHeight;
  v.style.top=top+'px'; v.style.height=hgt+'px';
  /* The keyboard is up when the visible height is well short of the window. */
  v.classList.toggle('kb',!!vv&&window.innerHeight-hgt>120);
}
/* Called by vvSync() in kit.js, the one keyboard listener: refit the open
   chat, and keep the last message in sight if it was in sight. */
function chatRefit(){
  if(!document.getElementById('chatv'))return;
  const t=document.getElementById('thread'), end=t&&t.scrollHeight-t.scrollTop-t.clientHeight<80;
  chatFit(); if(end)chatToEnd(false);
}
/* The messages alone, so a live update can redraw them without touching the
   box being typed into. */
function chatThread(){
  let h='';
  const d=CHAT.data, all=(d.messages||[]).concat(CHAT.pending||[]);
  if(!all.length)h+='<p class="muted sm center" style="padding:24px 0">Поки тиша.</p>';
  chatRuns(all).forEach(function(r){
    if(r.day)h+='<div class="bubt">'+esc(tr(r.day))+'</div>';
    const side=r.m.mine?'me':'you';
    const pos=r.first&&r.last?'solo':(r.first?'top':(r.last?'end':'mid'));
    h+='<div class="bub '+side+' '+pos+(r.first?' first':'')+(r.last?' tail':'')+'"'+
      (r.m.pending?' style="opacity:.55"':'')+'>'+usr(r.m.body)+'</div>';
    if(r.last)h+='<div class="bubw'+(r.m.mine?'':' you')+(r.m.pending?' pend':'')+'">'+
      (r.m.pending?uiWaitIn('Надсилаю…'):esc(chatWhen(r.m.at)))+'</div>';
  });
  return h;
}
/* The box grows with the text instead of scrolling a single line. */
function chatGrow(el){
  if(CHAT)CHAT.draft=el.value;
  el.style.height='auto';
  el.style.height=Math.min(120,el.scrollHeight)+'px';
}
/* A thread opens at its end, the way every messenger does. Called after the
   render that drew it; `instant` on open, smooth once the thread is on screen. */
function chatToEnd(smooth){
  const t=$('#thread'); if(!t)return;
  /* The thread scrolls inside the conversation, not the page. */
  const go=function(){t.scrollTo({top:t.scrollHeight,behavior:smooth?'smooth':'auto'})};
  go(); requestAnimationFrame(go);
}
/* Only the thread is redrawn around a send: replacing the box would close
   the keyboard after every message. */
function chatRedraw(){const t=$('#thread');if(t)t.innerHTML=tr(chatThread());else render()}
async function sendMsg(){
  if(!CHAT)return;
  const el=$('#msg_in'), body=((el&&el.value)||CHAT.draft||'').trim();
  if(!body)return;
  /* Shown before the round trip, and taken back if the send fails: the draft
     returns to the box rather than the words being lost. */
  const tmp={id:'p'+Date.now(),mine:true,body:body,at:Date.now(),pending:true};
  CHAT.pending=(CHAT.pending||[]).concat([tmp]);
  CHAT.draft='';if(el){el.value='';chatGrow(el)}
  chatRedraw();chatToEnd(true);
  try{
    await api('messages',{method:'POST',body:{to:CHAT.handle,body:body}});
    const fresh=await api('messages?with='+encodeURIComponent(CHAT.handle));
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.data=fresh;chatRedraw();chatToEnd(true);
  }catch(e){
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.draft=body;if(el){el.value=body;chatGrow(el)}chatRedraw();
    toast(e.message);
  }
}

/* ---------- joint sessions ---------- */
function renderInvites(d){
  const inv=d.invites||[];
  let h='<button class="btn block primary" onclick="newInvite()">Покликати на тренування</button>';
  if(!inv.length)return h+'<div class="empty"><b>Запрошень немає</b>'+
    '<p class="sm">Признач час, місце — і поклич друзів. Кожен відповідає окремо.</p></div>';
  h+='<div style="height:16px"></div>';
  inv.forEach(i=>{
    const dt=new Date(i.starts_at);
    const when=dt.toLocaleDateString(LOC(),{weekday:'short',day:'2-digit',month:'short'})+
      ' · '+dt.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
    const going=i.guests.filter(g=>g.status==='going');
    h+='<div class="card" style="margin-bottom:12px">'+
      '<div class="spread"><div><div class="tiny dim">'+(i.is_host?'Ти кличеш':'Кличе @'+esc(i.host))+'</div>'+
      '<div style="font-family:var(--font-display);font-weight:800;font-size:17px;margin-top:4px">'+esc(when)+'</div></div>'+
      (i.my_status==='going'?'<span class="pill ok">йду</span>':
       i.my_status==='declined'?'<span class="pill bad">не йду</span>':
       i.is_host?'<span class="pill cool">host</span>':'<span class="pill warn">чекає</span>')+'</div>'+
      (i.place?'<div class="sm" style="margin-top:8px">'+esc(i.place)+'</div>':'')+
      (i.note?'<p class="tiny muted" style="margin:6px 0 0">'+esc(i.note)+'</p>':'')+
      '<div class="tiny dim" style="margin-top:9px">'+
        (going.length?'Йдуть: '+going.map(g=>esc(g.name||g.handle)).join(', '):'Поки ніхто не підтвердив')+
        ' · запрошено '+i.guests.length+'</div>';
    if(i.is_host)h+='<button class="btn sm ghost danger" style="margin-top:10px" onclick="cancelInvite(\''+i.id+'\')">Скасувати</button>';
    else h+='<div class="row" style="margin-top:10px">'+
      '<button class="btn sm primary grow" onclick="respondInvite(this,\''+i.id+'\',\'going\')">Йду</button>'+
      '<button class="btn sm grow" onclick="respondInvite(this,\''+i.id+'\',\'declined\')">Не зможу</button></div>';
    h+='</div>';
  });
  return h;
}
async function newInvite(){
  if(!CREWDATA.friends){try{CREWDATA.friends=await api('friends')}catch(e){}}
  const fr=((CREWDATA.friends||{}).friends||[]).filter(f=>f.status==='accepted');
  if(!fr.length){toast('Спочатку додай друзів');setCrew('friends');return}
  const d=new Date(Date.now()+86400000); d.setMinutes(0,0,0);
  const local=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  sheet('<h3>Спільне тренування</h3>'+
    '<label class="field"><span>Коли</span><input type="datetime-local" id="iv_at" value="'+local+'"></label>'+
    '<label class="field" style="margin-top:10px"><span>Де</span><input type="text" id="iv_pl" placeholder="Назва залу"></label>'+
    '<label class="field" style="margin-top:10px"><span>Нотатка</span><input type="text" id="iv_nt" placeholder="Що тренуємо"></label>'+
    '<div class="sectitle" style="margin-top:16px">Кого кличеш</div><div id="iv_g">'+
    fr.map(f=>'<div class="lrow"><button class="chk" id="g_'+esc(f.handle)+'" aria-checked="false" '+
      'onclick="var b=this;b.setAttribute(\'aria-checked\',b.getAttribute(\'aria-checked\')===\'true\'?\'false\':\'true\')">✓</button>'+
      '<span class="grow sm">'+esc(f.name||f.handle)+' <span class="dim">@'+esc(f.handle)+'</span></span></div>').join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="createInvite()">Надіслати запрошення</button>'+
    '<div id="iv_msg" class="tiny muted center" style="margin-top:10px"></div>');
}
async function createInvite(){
  const at=$('#iv_at').value; if(!at){toast('Обери час');return}
  const guests=[];
  Array.prototype.forEach.call($('#iv_g').querySelectorAll('.chk'),b=>{
    if(b.getAttribute('aria-checked')==='true')guests.push(b.id.slice(2));
  });
  if(!guests.length){$('#iv_msg').textContent=tr('Обери хоча б одного');return}
  try{
    await api('invites',{method:'POST',body:{starts_at:new Date(at).getTime(),
      place:$('#iv_pl').value,note:$('#iv_nt').value,guests}});
    closeSheet();toast('Запрошення надіслано');setCrew('invites');
  }catch(e){$('#iv_msg').textContent=tr(e.message)}
}
/* The answer is said either way: the button turns while it is sent, a toast
   confirms it, and a refusal or a lost connection is a toast with the reason. */
async function respondInvite(btn,id,status){
  try{
    await uiBusy(btn,()=>api('invites/respond',{method:'POST',body:{id,status}}));
    toast(status==='going'?'Відповідь надіслано: йду':'Відповідь надіслано: не зможу',{kind:'ok'});
    setCrew('invites');
  }catch(e){toast(e.message||apiSay('net.failed',{n:0}),{kind:'bad'})}
}
function cancelInvite(id){
  confirmSheet('Скасувати тренування?','Запрошені побачать, що його більше немає.','Скасувати',async function(){
    try{await api('invites/cancel',{method:'POST',body:{id}});setCrew('invites')}catch(e){toast(e.message)}
  });
}

/* ---------- account card for the profile tab ---------- */
function accountCard(){
  if(!signedIn())return'<div class="card" style="border-color:var(--signal)">'+
    '<div class="spread"><div class="grow"><b class="sm">Акаунт не підключений</b>'+
    '<div class="tiny muted" style="margin-top:4px">Тренування зберігаються на цьому пристрої. '+
    'Акаунт додає друзів, стрічку й спільні тренування.</div></div></div>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="authSheet()">Увійти поштою</button></div>';
  const u=CL().user,n=ST.sessions.filter(s=>!CL().synced[s.id]).length;
  return'<div class="card"><div class="spread"><div class="grow">'+
    '<b class="sm">'+esc(u.name||u.handle)+'</b>'+
    '<div class="tiny dim">@'+esc(u.handle)+' · '+esc(CL().email||'')+'</div></div>'+
    '<button class="btn sm" onclick="editAccount()">Змінити</button></div>'+
    '<div class="tiny muted" style="margin-top:10px">'+
    (n?'Ще не у стрічці: <b class="num">'+n+'</b>':'Усі тренування у стрічці')+
    '. На сервер іде підсумок для друзів; самі записи лишаються на цьому пристрої.</div>'+
    '<div class="row" style="margin-top:10px">'+
    '<button class="btn sm grow" onclick="cloudPush(true).then(function(){toast(\'Надіслано\');render()})">Надіслати у стрічку</button>'+
    '<button class="btn sm ghost danger" onclick="signOut()">Вийти</button></div></div>';
}

/* ---------- links that arrive with something to do ----------
   Signing in from the letter's /login page now comes back as ?signin=<one-time
   code>, the same as Google, and authLanding() trades it. An old #t= link (a
   session token in the address, which is no longer issued) is only wiped from
   the address bar, never used. */
document.addEventListener('DOMContentLoaded',function(){
  if(/^#t=/.test(location.hash||''))history.replaceState(null,'',location.pathname+location.search);
  inviteFromUrl();
  if(ADDWANT&&typeof render==='function')setTimeout(function(){inviteFlush();render()},0);
});
