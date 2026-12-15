/* OVERHUMAN — the account's screens: sign in (email code, Google), coming back
   from a provider, sign out, nickname and name, the account card.
   The requests and the session in the state are data/api.js (api, authKeep,
   authForget); this file only draws and asks. Moved out of data/api.js (audit D1).
*/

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
    if(authMergeAsk(r))return true;
    authLanded(r);
    return true;
  }catch(e){toast(tr(e.message)||'Не вдалось завершити вхід');return false}
}
/* A sign-in that arrived through the address bar (a letter's link, Google)
   was not typed on this phone, so before anything this phone holds goes to
   the account, the person is asked — when the phone has records of its own
   and the account is not the one it last used. Nothing is synced or pushed
   until they say yes; No signs the new session out again. The six-digit code
   typed here is the person's own act and is not asked about. */
function authHasData(){
  return typeof SYNC_HISTORY!=='undefined'&&SYNC_HISTORY.some(h=>{const v=h[1](ST);return Array.isArray(v)&&v.length>0});
}
function authMergeAsk(r){
  const was=CL().lastUid||(CL().user&&CL().user.id)||'';
  if(!r||!r.user||!authHasData()||was===r.user.id)return false;
  window.__authAsk=r;
  const who='@'+r.user.handle;
  sheet('<h3>'+esc(t('auth.mergeTitle',{who}))+'</h3>'+
    '<p class="muted sm">'+esc(t('auth.mergeBody',{who}))+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="authMergeNo()">'+esc(t('auth.mergeNo'))+'</button>'+
    '<button class="btn primary grow" onclick="authMergeYes()">'+esc(t('auth.mergeYes'))+'</button></div>');
  return true;
}
function authMergeYes(){const r=window.__authAsk;window.__authAsk=null;if(r)authLanded(r)}
function authMergeNo(){
  const r=window.__authAsk;window.__authAsk=null;closeSheet();
  /* The session the link made is ended on the server; this phone never kept it. */
  if(r&&r.token)fetch('/api/auth/logout',{method:'POST',headers:{authorization:'Bearer '+r.token}}).catch(()=>{});
  toast(t('auth.mergeKept'));
}
/* What happens once a session exists, whichever door it came through. */
function authLanded(r){
  authKeep(r);
  if(typeof closeSheet==='function')closeSheet();
  toast('Вітаю, '+(r.user.name||r.user.handle));
  /* A link opened while signed out (a friend request, an invitation) waited
     for the account; it goes on now, whichever door the sign-in came through. */
  if(typeof inviteFlush==='function')inviteFlush();
  if(typeof openFlush==='function')openFlush();
  /* The account's consents decide whether there is a copy to fetch; the two
     questions are asked here, at sign-in, if the account has no answer yet. */
  (typeof consentLoad==='function'?consentLoad():Promise.resolve()).then(()=>{if(typeof consentAsk==='function')consentAsk();return syncNow(true)})
    .then(()=>cloudPush()).then(()=>{renderBg();if(typeof avaPush==='function')avaPush()});render();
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
  authForget();render();
}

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
