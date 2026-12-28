/* OVERHUMAN — the sign-in screen that everything else stands behind (Ivan, 22 Dec). Drawn by app.js render() in place of any screen while there is no session on this phone:
   the email, then the six-digit code, on one full screen.

   What gates is the ABSENCE of a session (signedIn(), data/api.js), read off the phone: a signed-in person with no
   connection, or whose server does not answer, gets in as always. Two screens come before it, because neither is the
   app: an invitation not answered yet (ui/crew-look.js) and the screen for under 18 (ui/screen-age.js). The first run
   comes after it.

   The place the person was at (TAB, NAV) and everything they logged stay as they are under it, so a session that ended
   by itself comes back to the same screen. Whose data goes where is data/sync.js syncArrive; requests and errors
   are ui/account.js. */

/* The pictures: one row each, `say` its headline, `wide` from edge to edge, `only` the one language it is
   shown in (Ivan, 22 Dec, of the ants: yes in Ukrainian, no in English). A new picture is a file in img/signin, a row here
   and its headline in strings/signin.js. */
const SIGN_PICS=[
  {id:'rheli',say:()=>t('signin.rheli')},
  {id:'elephant2',say:()=>t('signin.elephant2')},
  {id:'octopus',say:()=>t('signin.octopus')},
  {id:'panda',say:()=>t('signin.panda')},
  {id:'sloth',say:()=>t('signin.sloth')},
  {id:'cat',say:()=>t('signin.cat')},
  {id:'walrus',say:()=>t('signin.walrus')},
  {id:'ants',say:()=>t('signin.ants'),only:'uk'},
  {id:'tortoise',say:()=>t('signin.tortoise')},
  {id:'rabbit',say:()=>t('signin.rabbit')},
  {id:'mole',say:()=>t('signin.mole')},
  {id:'huskies',say:()=>t('signin.huskies'),wide:true},
  {id:'crab',say:()=>t('signin.crab')},
  {id:'penguins',say:()=>t('signin.penguins')},
  {id:'ostrich',say:()=>t('signin.ostrich')},
];
const SIGN_CODE_MS=10*60*1000;      // how long a code lives (worker/index.js CODE_TTL): the code step is offered again that long
let SIGN_PIC='';                    // the picture on screen now
let SIGN_MSG='';                    // a refusal that outlives a redraw (another account's data is here)
let SIGN_LAND=false;                // back from Google, the session on its way
let SIGN_LEAVE='';                  // 'apple' or 'google': on the way to their page (ui/account.js authLeave)
let SIGN_OWN=0;                     // the one sheet this screen opens itself: 1 asked for, 2 up

const signRows=()=>SIGN_PICS.filter(x=>!x.only||x.only===LANGUAGE());
/* The row for a picture; one this language does not have gives way to the first that it has. */
const signRow=id=>{const L=signRows();return L.find(x=>x.id===id)||L[0]};

/* An invitation waits for its yes first; the yes (invite.go) leads here. */
function gateOn(){
  if(signedIn())return false;
  if(typeof invShown==='function'&&invShown()&&!ST.invite.go)return false;
  return !(typeof ageBlocked==='function'&&ageBlocked());
}
/* The screen opens: at a start with no session, at a sign-out, when a session ended. A picture that is not the last one
   shown is chosen and remembered here, never while drawing. It is kept with the session's own part of the state (CL()),
   which never syncs, and not with the view choices: those travel in the settings, and one written here would read as an
   unsent change of the account that was signed in last, so the next person's sign-in would be refused (syncSettled). */
function signinOpen(last){
  const was=last||CL().pic, L=signRows().filter(x=>!was||x.id!==signRow(was).id);
  SIGN_PIC=L[Math.floor(Math.random()*L.length)].id;SIGN_MSG='';
  CL().pic=SIGN_PIC;save();
}
/* The code step while a code sent from this phone still lives: iOS stops the app while the person reads the letter. */
const signinStep=()=>CL().email&&Date.now()-(+CL().codeAt||0)<SIGN_CODE_MS?'code':'email';
function signinSent(on){CL().codeAt=on?Date.now():0;SIGN_MSG='';save()}

/* A SKETCH, switched off (for Ivan to look at, 24 Dec): on a phone with records that belong to no account, how many workouts
   wait, and saving them to a file as a button instead of behind the small link. The link stays: erasing is there. */
let SIGN_WAITS=false;
const signinWaits=()=>SIGN_WAITS&&!syncOwner()?ST.sessions.length:0;

function viewSignin(){
  if(!SIGN_LAND&&!SIGN_LEAVE&&freshNow()&&freshNow().step==='age')return viewAgeAsk();      // a new account: the date of birth (ui/screen-age.js)
  const p=signRow(SIGN_PIC), away=SIGN_LAND||!!SIGN_LEAVE, f=away?null:freshNow(), ask=!!f&&f.step==='ask', have=!!f&&!ask;
  const code=!away&&!ask&&signinStep()==='code', way=f?WAY_NAME[f.via]:'';
  const own=!syncEmpty(syncSnapshot()), who=syncOwner()?CL().ownerName:'';
  const lead=away?'':code?esc(t('signin.codeS',{email:CL().email})):ask?esc(t('signin.haveS',{way})):have?esc(t('signin.haveInS',{way})):esc(who?t('signin.again',{handle:who}):own?t('signin.keep'):t('signin.lead'));
  const n=code||away||ask||have?0:signinWaits();
  signOptLoad();
  if(!code&&!away&&!ask)setTimeout(function(){if(document.querySelector('.signin #au_mail'))uiFormDraft('signin','.signin')},0);
  const field=(id,label,more)=>'<label class="k-field"><input id="'+id+'" aria-label="'+esc(label)+'" '+more+'></label>';
  /* The way already proven is not offered again beside the account being looked for. */
  const ap=appleMay()&&!(have&&f.via==='apple'), go=googleMay()&&!(have&&f.via==='google');
  const msg='<p class="sm" id="au_msg" role="status" aria-live="polite">'+esc(SIGN_MSG)+'</p>';
  const form=()=>(code?field('au_code',t('signin.code'),'type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" placeholder="000000" data-nodraft '+
        'oninput="this.value=this.value.replace(/\\D/g,\'\');if(this.value.length===6)authVerify()"')+
      uiBtn(t('signin.go'),'authVerify()','primary',' id="au_vgo"')
    :field('au_mail',t('signin.mail'),'type="email" inputmode="email" autocomplete="email" autocapitalize="off" value="'+esc(CL().email||'')+'" placeholder="'+esc(t('signin.mail'))+'" '+
        'onkeydown="if(event.key===\'Enter\')authRequest()"')+
      uiBtn(t('signin.send'),'authRequest()','primary',' id="au_go"'))+
    msg+
    (code?uiBtn(t('signin.other'),'signinOther()'):(ap||go?'<div class="signin-or">'+esc(t('signin.or'))+'</div><div class="signin-ways">'+(ap?appleBtn():'')+(go?googleMark():'')+'</div>':'')+
      (have?uiBtn(t('signin.haveBack'),"freshStep('ask')"):'')+
      (n?'<button type="button" class="k-btn" id="au_save" onclick="exportData()">'+icon('download',18)+esc(t('signin.waitsSave'))+'</button>':''));
  return'<div class="signin'+(code?' code':'')+'">'+
    (invShown()?uiBackRow('signinInvite()'):langWeb()?'<div class="signin-top"><b class="fs-mark">OVERHUMAN</b><a href="'+langSite()+'">'+esc(t('signin.about'))+'</a></div>':'')+
    '<div class="signin-pic'+(p.wide?' wide':'')+'"><img src="img/signin/'+p.id+'.webp" alt="" draggable="false" decoding="async"></div>'+
    '<h1>'+esc(code?t('signin.codeT'):ask?t('signin.haveT'):have?t('signin.haveInT'):n?t('signin.waits',{n}):p.say())+'</h1>'+
    (away?uiWait(SIGN_LAND?t('signin.wait'):SIGN_LEAVE==='apple'?t('signin.toApple'):t('signin.toGoogle')):
    '<p class="signin-lead">'+(n?esc(t('signin.waitsS')):lead)+'</p>'+
    (ask?uiBtn(t('signin.haveYes'),"freshStep('in')",'primary')+uiBtn(t('signin.haveNo'),'freshNo()','',' id="au_new"')+msg:form()))+
    '<div class="fs-legal"><span>'+esc(t('start.legal'))+'</span><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('start.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('start.priv'))+'</a></div>'+
    (own?'<div class="fs-legal"><button type="button" class="signin-data" onclick="signinData()">'+esc(t('signin.data'))+'</button></div>':'')+'</div>';
}
function signinOther(){signinSent(false);render()}
/* Back to who invited you, where it can also be declined. */
function signinInvite(){if(ST.invite)ST.invite.go=false;signinSent(false);render()}

/* What this phone holds is the person's own, so it can be taken away or erased without an account: after the account was deleted
   («Data on this phone stays», strings/account.js), and when the account it belongs to can no longer be signed into.
   Settings, where both live, stands behind this screen. */
function signinData(){
  SIGN_OWN=1;
  sheet('<h3>'+esc(t('signin.data'))+'</h3><p class="sm muted">'+esc(t('signin.dataS'))+'</p>'+
    uiStack(uiBtn(t('signin.dataOut'),'exportData()'),uiBtn(t('signin.dataDel'),'wipe()','danger')));
}
/* No other sheet opens over this screen (ui/shell.js sheet()): a sheet leads into the app. */
function signinHolds(){
  if(typeof SCREEN==='undefined'||SCREEN!=='signin'||!gateOn())return false;
  if(SIGN_OWN===1){SIGN_OWN=2;return false}
  if(SIGN_OWN===2&&SHEET)return false;      // its own next step: the question before erasing
  SIGN_OWN=0;return true;
}
