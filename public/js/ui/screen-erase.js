/* OVERHUMAN — deleting the account from the app (worker/account.js).

   App Store guideline 5.1.1(v) and GDPR Art. 17: a person who can make an
   account here can delete it here, without writing to anyone.

   Settings → Profile → Delete account → a sheet that says what goes and what stays (no
   typing, so a sheet) → a code to the account's email → this screen, where the
   code is typed (typing is a screen of its own, never a popup) → the account
   and everything about the person on the server goes in one transaction. The
   data on this phone stays: it is the person's, and "Clear everything" is one
   tap away. The code step is there because the session token lives in
   localStorage: a stolen session alone must not be able to destroy an account. */

/* The sentence for a refusal, by the code the server answered with. */
function eraseSay(e){
  const say={'erase.code':'account.err.code','erase.locked':'account.err.locked','erase.wait':'account.err.wait',
    'erase.mail':'account.err.mail','erase.failed':'account.err.failed'}[e&&e.code];
  if(say)return t(say);
  return e&&e.message||t('net.failed',{n:e&&e.status||0});
}

/* Step 1: what happens, said before anything is sent. */
function eraseAsk(){
  sheet('<h3>'+esc(t('account.askTitle'))+'</h3><p class="muted sm">'+esc(t('account.askBody'))+'</p>'+
    '<p class="sm danger" id="er_msg" role="status" aria-live="polite"></p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">'+esc(t('account.cancel'))+'</button>'+
    '<button class="btn danger grow" id="er_ask" onclick="eraseRequest(this,true)">'+esc(t('account.askSend'))+'</button></div>');
}

/* Ask the server for a code. From the sheet it then opens the code screen;
   from the screen ("Send a new code") it only says the letter is on its way. */
async function eraseRequest(btn,fromSheet){
  const msg=$(fromSheet?'#er_msg':'#er_err');
  if(msg)msg.textContent='';
  try{
    const r=await uiBusy(btn,()=>api('account/erase/request',{method:'POST',body:{lang:LANGUAGE()}}));
    if(fromSheet){closeSheet();go('erase',{to:r&&r.to||''})}
    else toast(t('account.sent'),{kind:'ok'});
  }catch(e){if(msg)msg.textContent=eraseSay(e)}
}

/* Step 2: the code, typed on a screen of its own. */
function viewErase(params){
  /* The address the server says it wrote to: the phone may not know it (a
     Google sign-in never typed one). */
  const email=params&&params.to||CL().email||'';
  return uiScreen({title:t('account.title'),
    body:uiStack(
      '<p class="sm muted">'+esc(t('account.lead',{email:email||'…'}))+'</p>',
      uiField({id:'er_code',label:t('account.code'),mode:'numeric',place:'000000'}),
      '<p class="sm danger" id="er_err" role="status" aria-live="polite"></p>',
      uiBtn(t('account.again'),'eraseRequest(this,false)','ghost')),
    bar:uiBtn(t('account.go'),'eraseConfirm(this)','danger')});
}

/* Step 3: the deletion. On success this phone forgets the account (the
   server already has) and keeps its data. */
async function eraseConfirm(btn){
  const f=$('#er_code'), err=$('#er_err');
  const code=f?String(f.value).replace(/\D/g,''):'';
  if(err)err.textContent='';
  if(code.length!==6){if(err)err.textContent=t('account.err.code');return}
  try{
    await uiBusy(btn,()=>api('account/erase',{method:'POST',body:{code}}));
  }catch(e){if(err)err.textContent=eraseSay(e);return}
  /* The session, the push subscriptions and the account are gone on the
     server. signOut() clears them here the same way a sign-out does. */
  await signOut({erased:true});
  /* The shared patterns are kept without the account, so the server cannot find
     them by it: this phone takes back what it sent under its own code. With no
     connection it does so at the next start (researchSettle). */
  if(typeof researchRevoke==='function'&&(researchOn()||researchCid(false)))researchRevoke().catch(function(){});
  NAV=[];render();
  toast(t('account.done'),{kind:'ok'});
}
