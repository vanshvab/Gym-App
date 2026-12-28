/* OVERHUMAN — the account's screens: sign in (email code, Google), coming back
   from a provider, sign out, nickname and name, the account card.
   The requests and the session in the state are data/api.js (api, authKeep,
   authForget); this file only draws and asks. Moved out of data/api.js (audit D1).
*/

/* ---------- sign in ---------- */
/* Every "Sign in" button in the app. It was a popup with the email in it; now it is the one screen that stands
   before everything while there is no session (ui/screen-signin.js; Ivan, 22 Dec). */
function authSheet(){if(typeof closeSheet==='function'&&SHEET)closeSheet();render()}
/* Google sits under the code, not above it: the code works for everyone,
   needs no account anywhere else, and is the way back in when a provider is
   having a bad day. */
function googleBtn(){
  if(!googleMay())return'';
  return '<div class="tiny dim center" style="margin:16px 0 10px">або</div>'+
    '<button class="btn block" onclick="authGoogle()">Увійти через Google</button>'+
    '<p class="tiny dim" style="margin-top:10px">Та сама адреса — той самий акаунт, '+
    'хоч кодом, хоч через Google.</p>';
}
/* The sign-in screen's own: Google's logo as downloaded with its branding guidelines, never drawn or recoloured by us. */
const googleMark=()=>'<button type="button" class="k-btn signin-way googlebtn" aria-label="'+esc(t('signin.google'))+'" onclick="authGoogle()"><img src="img/google/g-neutral.png" alt="" width="60" height="60"></button>';
/* A full page move, not fetch: the provider has to show its own screen, and
   an embedded view is refused by Google anyway. */
function authGoogle(){authLeave('google')}
/* From the Home Screen iOS puts its browser bars over this very page the moment it leaves for the provider's, and for
   the seconds that one loads the form under them read as a second sign-in (Ivan, 24 Dec: «Виглядає як браузер по кліку на
   еппл та гугл»). So the form steps aside for where we are going; Back, or a page that never came, brings it back. */
let AUTHBACK=null;
function authLeave(way){
  uiFormKeep();FORMNOW=null;               // the email being typed waits for a return; the form that goes away does not save itself empty
  SIGN_LEAVE=way;render();
  clearTimeout(AUTHBACK);AUTHBACK=setTimeout(authStay,20000);
  setTimeout(function(){location.href='/api/auth/'+way+'/start?ask=1'},50);     // drawn first
}
function authStay(){clearTimeout(AUTHBACK);if(!SIGN_LEAVE)return;SIGN_LEAVE='';render()}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('pageshow',function(e){if(e.persisted)authStay()});

/* ---------- Sign in with Apple (Ivan, 24 Dec; worker/apple.js) ----------
   On the website the button stands once the server has its keys (appleWeb) and Apple's logo file is really there; until
   then the screen is as it was. It leads to Apple's page and back through authLanding, as Google does.
   In the App Store app:
   Apple lets the App Store app offer Google only beside an equal private way (App Review Guideline 4.8), so there Google
   is shown only while Apple's button is. That takes three things, and any one missing leaves the code by email alone:
   the server has its secrets (auth/options), the shell can show Apple's sheet, and it brings Apple's own logo file —
   the mark is never drawn by us. The Google Play app stays as it was and asks nothing. */
let SIGN_OPT=null, SIGNOPTAT=0;                 // what the server answered; when it was last asked
/* Apple's logo-only artwork, as downloaded (developer.apple.com/design/resources, "Sign in with Apple Logo"). */
const APPLE_WEB_LOGO={black:'img/apple/logo-black.svg',white:'img/apple/logo-white.svg'};
let APPLEWEB=false;                             // set up on the server, and both files load
const appleLogo=()=>storeApp()==='ios'?shellHas('appleLogo'):APPLE_WEB_LOGO;
const appleMay=()=>storeApp()===''?APPLEWEB:storeApp()==='ios'&&!!(SIGN_OPT&&SIGN_OPT.apple&&shellHas('appleSignIn')&&shellHas('appleLogo'));
const googleMay=()=>storeApp()!=='ios'||(appleMay()&&!!SIGN_OPT.google);
function signOptLoad(){
  if(storeApp()==='android'||SIGN_OPT||Date.now()-SIGNOPTAT<15000)return;
  SIGNOPTAT=Date.now();
  api('auth/options').then(async r=>{
    SIGN_OPT=r;
    if(storeApp()===''){
      if(!r.appleWeb)return;
      await Promise.all(Object.values(APPLE_WEB_LOGO).map(src=>{const i=new Image();i.src=src;return i.decode()}));
      APPLEWEB=true;
    }
    if(!signedIn())renderBg();
  }).catch(()=>{});   // not answered: asked again by a later drawing
}
/* Apple's rules for a button of one's own (Human Interface Guidelines, Sign in with Apple): black on light and white on
   dark, a square with their logo-only file at the button's full height. The words are its name for VoiceOver. */
function appleBtn(){
  const g=appleLogo();
  return'<button type="button" class="k-btn signin-way applebtn" id="au_apple" aria-label="'+esc(t('signin.apple'))+'" onclick="authApple()">'+
    '<img class="on-l" src="'+esc(g.white)+'" alt=""><img class="on-d" src="'+esc(g.black)+'" alt=""></button>';
}
const APPLE_SAY={'apple.mail':'signin.appleMail','apple.down':'signin.appleDown'};
const appleSay=c=>t(APPLE_SAY[c]||'signin.appleNo');
async function authApple(){
  if(storeApp()===''){authLeave('apple');return}
  const say=x=>{const el=$('#au_msg');if(el)el.textContent=x};
  say('');
  try{
    const r=await uiBusy($('#au_apple'),async()=>{
      const n=await api('auth/apple/nonce',{method:'POST',body:{ask:1}});
      let a;
      try{a=await shellHas('appleSignIn')({nonce:n.nonce})}
      catch(e){if(e&&e.code==='canceled')return null;throw e}
      return api('auth/apple',{method:'POST',body:{id:n.id,token:a.identityToken,code:a.authorizationCode,given:a.givenName||'',family:a.familyName||''}});
    });
    if(r&&r.fresh)authFresh('apple',r.key);else if(r)authLanded(r);
  }catch(e){
    const c=e&&e.code;
    say(APPLE_SAY[c]?appleSay(c):/^(offline|unreachable|timeout|server|refused)$/.test(c)?tr(e.message):appleSay(c));
  }
}

/* ---------- coming back from a provider ----------
   The browser returns carrying a one-time code, which is worth nothing on
   its own: it lives a minute, dies on first use, and is traded here for the
   real session over a POST. The address bar is cleaned before anything
   else, so the code does not sit in history or travel in a Referer — and so
   that a reload cannot try to spend it twice. */
async function authLanding(){
  const q=new URLSearchParams(location.search);
  const code=q.get('signin'), err=q.get('signin_error'), fresh=q.get('signin_new');
  if(!code&&!err&&!fresh)return false;
  q.delete('signin');q.delete('signin_new');q.delete('signin_error');
  const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(err){toast(/^apple\./.test(err)?appleSay(err):err);return false}
  if(!code){if((WAY_NAME[fresh]||fresh==='email')&&!signedIn())authFresh(fresh);return false}
  SIGN_LAND=true;render();                    // "Signing in…" in place of the form (ui/screen-signin.js)
  try{
    const r=await api('auth/exchange',{method:'POST',body:{code}});
    SIGN_LAND=false;authLanded(r);
    return true;
  }catch(e){SIGN_LAND=false;render();toast(tr(e.message)||'Не вдалось завершити вхід');return false}
}
/* ---------- nobody has the address Apple or Google gave ----------
   Ivan, 24 Dec: a second account is never made in silence. The person says whether they have one already; "yes" is signing in
   to it, and that session adds the new way in. What the provider proved waits on the server, under a cookie this code cannot
   read (worker/oauth.js oauthNew; the App Store app has no cookies there and keeps the key itself); here is only which provider and which step, kept because iOS stops the app while the
   person reads the letter with the code. It is with the session's own part of the state, which never syncs. */
const WAY_NAME={apple:'Apple',google:'Google'}, FRESH_MS=29*60*1000;     // a minute less than the server waits
const freshNow=()=>{const f=CL().fresh;return f&&(WAY_NAME[f.via]||f.via==='email')&&Date.now()-f.at<FRESH_MS?f:null};
/* An address proven by a letter's code or link ('email') has nothing to ask but the date of birth: "ask" is for Apple and
   Google. On a phone where a new account was refused for that date it is refused again (domain/age-policy.js ageStopped). */
function authFresh(via,key){
  CL().fresh={via,key:key||'',at:Date.now(),step:via==='email'?'age':'ask'};
  if(ageStopped()){ageLetGo();CL().fresh=false;AGE_HAVE=false}
  signinSent(false);render();
}
function freshStep(step){const f=freshNow();if(f)f.step=step;signinSent(false);render()}
/* "No, a new one": the date of birth comes first (ui/screen-age.js ageAskDone makes the account). */
function freshNo(){
  /* This phone still holds another account's unsent changes: the sign-in would be refused, so no account is made for it. */
  const f=CL().fresh;                       // read first: another account's state put aside takes it along
  if(typeof syncArrive==='function'&&syncArrive({id:'new'})){authRefuse(null);return}
  CL().fresh=f;freshStep('age');
}
/* Signed in to the account they have: the new way in is added to it, with what it knows for the empty places. */
async function freshLink(f){
  const way=WAY_NAME[f.via];
  try{
    const r=await api('auth/link',{method:'POST',body:{key:f.key}}), c=CL();
    if((r.named&&!c.named)||r.photo)c.via=r.via;
    if(r.photo)c.photoIn=1;
    if(r.named)c.named=r.named;
    save();toast(t('signin.linked',{way}),{kind:'ok'});
  }catch(e){toast(e.code==='link.taken'?t('signin.linkTaken',{way}):t('signin.linkNo',{way}),{kind:'warn'})}
}
/* What happens once a session exists, whichever door it came through. */
let LANDING=false;      // signed in a moment ago: the account's answers and its copy are on their way
/* What the sign-in put into an empty profile, said once, with the way to change it. */
function profileCame(named,photo){
  const tx=named&&photo?t('profile.cameBoth'):photo?t('profile.camePhoto'):CL().via==='google'?t('profile.cameName'):CL().via==='apple'?t('profile.cameApple'):'';
  if(typeof renderBg==='function')renderBg();
  if(tx)toast(tx,{kind:'ok',action:{label:t('profile.cameChange'),fn:function(){idSheet()}}});
}
function authLanded(r){
  /* Ivan, 20 Dec 2026: an account's data never goes into another account. This phone
     may still hold another account's state that never reached it (its session ran out
     with changes unsent): then this sign-in is not kept, and the person is told which
     account to sign into first (data/sync.js syncArrive). */
  const add=freshNow();                       // read first: another account's state put aside takes it along
  const no=typeof syncArrive==='function'?syncArrive(r.user):'';
  if(no){authRefuse(r,no);return}
  CL().fresh=false;
  authKeep(r);
  signinSent(false);
  if(typeof closeSheet==='function')closeSheet();
  toast('Вітаю, '+(r.user.name||r.user.handle));
  /* A link opened while signed out (a friend request, an invitation) waited
     for the account; it goes on now, whichever door the sign-in came through. */
  if(typeof inviteFlush==='function')inviteFlush();
  if(typeof openFlush==='function')openFlush();
  /* The account's consents decide whether there is a copy to fetch; the two
     questions are asked here, at sign-in, if the account has no answer yet. */
  LANDING=true;
  (add&&add.step==='in'?freshLink(add):Promise.resolve()).then(()=>typeof consentLoad==='function'?consentLoad():null).then(()=>{if(typeof consentAsk==='function')consentAsk();return syncNow(true)}).then(ageFill)
    .then(()=>{LANDING=false},e=>{LANDING=false;throw e}).then(()=>cloudPush()).then(()=>{renderBg();if(typeof avaPush==='function')avaPush();if(typeof aiFeatSync==='function')aiFeatSync()});render();
}
/* The new session is given back to the server unused: its token was never kept. */
function authRefuse(r,why){
  if(typeof closeSheet==='function')closeSheet();
  const h=CL().ownerName;
  const say=h?t('account.in.other',{handle:h}):t('account.in.otherAnon');   // why: 'other', the one refusal
  toast(say,{kind:'warn'});
  signinSent(false);SIGN_MSG=say;             // and it stays on the form after the toast has gone
  if(r)api('auth/logout',{method:'POST',body:{},headers:{authorization:'Bearer '+r.token}}).catch(function(){});
  render();
}
async function authRequest(){
  const email=($('#au_mail').value||'').trim().toLowerCase();
  if(!email){toast(t('signin.noMail'));return}
  CL().email=email;save();
  /* The button says it is working (kit uiBusy); the line under it is for
     what came back. */
  $('#au_msg').textContent='';
  try{
    await uiBusy($('#au_go'),()=>api('auth/request',{method:'POST',body:{email,lang:LANGUAGE()}}));
    if(typeof uiFormDone==='function')uiFormDone('signin');
    signinSent(true);render();                // the code step of the same screen
  }catch(err){const el=$('#au_msg');if(el)el.textContent=tr(err.message)}
}
async function authVerify(){
  const code=($('#au_code').value||'').trim();
  if(code.length<6){toast(t('signin.noCode'));return}
  $('#au_msg').textContent='';
  try{
    const r=await uiBusy($('#au_vgo'),()=>api('auth/verify',{method:'POST',body:{email:CL().email,code,date:1,have:!!(freshNow()&&freshNow().step==='in')}}));
    if(r.fresh)authFresh(r.fresh,r.key);else authLanded(r);
  }catch(err){const el=$('#au_msg');if(el)el.textContent=tr(err.message)}
}
/* o.erased: the account was just deleted (ui/screen-erase.js); there is nothing to send
   to and its data stays on the phone. Otherwise the account's data leaves the phone,
   and only once all of it is in the account (data/sync.js syncLeave, Ivan 20 Dec);
   if it cannot be, nothing is signed out and the person is told why. */
async function signOut(o){
  o=o||{};
  if(!o.erased&&typeof syncLeave==='function'){
    const why=await syncLeave();
    if(why){toast(why==='workout'?t('account.out.workout'):why==='onlyHere'?t('account.out.onlyHere'):t('account.out.unsynced'),{kind:'warn'});return false}
  }
  /* This phone stops getting the account's pushes before the token goes. */
  /* settings.push may be another device's "off" (settings travel), so the permission is asked too. */
  if(typeof pushOff==='function'&&(ST.settings.push||(typeof Notification!=='undefined'&&Notification.permission==='granted')))await pushOff(true);
  try{api('auth/logout',{method:'POST',body:{}})}catch(e){}
  PULSE={requests:0,unread:0,invites:0,last:null};appBadge();
  const pic=CL().pic;authForget(!!o.erased);
  /* The sign-in screen is what is left: the next person starts at the first tab, not where this one was. */
  NAV=[];TAB=TABS[0].id;signinOpen(pic);render();
  return true;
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
        'border:1px solid var(--line);border-right:0;border-radius:var(--r-sm) 0 0 var(--r-sm);font-size:calc(16px + 16px*(var(--ts,1) - 1))">@</span>'+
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
    '. '+esc(t(typeof syncAllowed==='function'&&syncAllowed()?'account.card.kept':'account.card.here'))+'</div>'+
    '<div class="row" style="margin-top:10px">'+
    '<button class="btn sm grow" onclick="cloudPush(true).then(function(){toast(\'Надіслано\');render()})">Надіслати у стрічку</button>'+
    '<button class="btn sm ghost danger" onclick="signOut()">Вийти</button></div></div>';
}
