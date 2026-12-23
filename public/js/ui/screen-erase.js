/* OVERHUMAN — deleting the account from the app (worker/account.js).

   App Store guideline 5.1.1(v) and GDPR Art. 17: a person who can make an
   account here can delete it here, without writing to anyone.

   Settings → Profile → Delete account, a quiet line at the foot (Ivan, 23 Dec: «повинно бути менш примітнішим») → a page
   that says what goes, offers a copy first, and asks to type a sentence by hand, never pasted («саме переписати») →
   a code to the account's email → this screen, where the code is typed → the account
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

/* Step 1: what happens, said before anything is sent. The sentence is typed by hand, so nobody gets past this page
   by tapping: a paste or a drop is refused with a word why. Capitals, spaces and a full stop do not matter. */
function eraseAsk(){
  if(SHEET)closeSheet();
  if(typeof ageBlocked==='function'&&ageBlocked())go('eraseStart');      // nobody under age is talked into staying
  else go('eraseStay');
}
/* Before it: one honest word for staying (Ivan, 23 Dec: «ти маєш просити людину залишитися»). What the person has here,
   counted from their own records, and the lighter ways out. Once, and the way on is a button like any other. */
function viewEraseStay(){
  const done=(ST.sessions||[]).length, sets=(ST.sessions||[]).reduce(function(n,s){
    return n+(s.entries||[]).reduce(function(m,x){return m+(x.sets||[]).filter(function(q){return q.done&&!q.warm}).length},0)},0);
  const days=new Set(((ST.food||{}).log||[]).map(function(x){return x&&x.date}).filter(Boolean)).size;
  const cells=[[done,'workouts'],[sets,'sets'],[days,'days']].filter(function(c){return c[0]>0}).map(function(c){
    const k='account.stay.'+c[1], line=t(k,{n:c[0]}), n=line.match(/^[\d\s\u00a0\u202f.,]+/)[0];
    return'<div><b>'+esc(n.trim())+'</b><span>'+esc(line.slice(n.length))+'</span></div>'}).join('');
  const row=function(ic,w,f){const k='account.stay.'+w,ks=k+'Sub';return uiRow({pic:stTile(ic),raw:true,label:esc(t(k)),sub:esc(t(ks)),chev:!!f,onclick:f||''})};
  return uiScreen({title:'',body:uiStack(
    '<div class="er-stay"><img src="img/more/tortoise.webp" width="638" height="560" alt=""><h2>'+esc(t('account.stay.title'))+'</h2><p>'+esc(t('account.stay.lead'))+'</p></div>',
    cells?'<div class="er-nums">'+cells+'</div>':'',
    uiList([row('bell','quiet','notifSheet()'),row('person','out',"go('setId')")],t('account.stay.or')),
    '<div class="er-ways">'+uiBtn(t('account.stay.keep'),'back()','primary')+uiBtn(t('account.stay.go'),"go('eraseStart')")+'</div>')});
}
function eraseSame(v){
  const plain=function(x){return String(x||'').toLowerCase().replace(/[\s\u00a0]+/g,' ').trim().replace(/\s*[.!]+$/,'')};
  return plain(v)===plain(t('account.phrase'));
}
function eraseTyped(){
  const f=$('#er_phrase'), b=$('#er_ask'), m=$('#er_msg');
  if(b&&f)b.disabled=!eraseSame(f.value);
  if(m)m.textContent='';
}
function eraseWire(){
  const f=$('#er_phrase'); if(!f||f.dataset.wired)return;
  f.dataset.wired='1';
  const no=function(e){e.preventDefault();const m=$('#er_msg');if(m)m.textContent=t('account.byHand')};
  f.addEventListener('paste',no); f.addEventListener('drop',no);
  f.addEventListener('beforeinput',function(e){if(/^insertFrom(Paste|Drop)/.test(e.inputType||''))no(e)});
  eraseTyped();
}
function viewEraseStart(){
  setTimeout(eraseWire,0);
  const row=function(ic,w){const k='account.gone.'+w,ks=k+'Sub';return uiRow({pic:stTile(ic),raw:true,label:esc(t(k)),sub:esc(t(ks))})};
  return uiScreen({title:t('account.askTitle'),
    body:uiStack(
      '<p class="er-lead">'+esc(t('account.askBody'))+'</p>',
      uiList([row('barbell','data'),row('crew','people'),row('person','me')]),
      '<p class="sm muted">'+esc(t('account.phone'))+'</p>',
      uiList([uiRow({pic:stTile('download'),raw:true,label:esc(t('account.copy')),sub:esc(t('account.copySub')),chev:true,onclick:'exportData()'})],t('account.copyFirst')),
      '<div class="er-type"><p class="er-say">'+esc(t('account.type'))+'</p><p class="er-phrase">'+esc(t('account.phrase'))+'</p>'+
        uiField({id:'er_phrase',aria:t('account.typeName'),oninput:'eraseTyped()'})+
        '<p class="sm danger" id="er_msg" role="status" aria-live="polite"></p></div>'),
    bar:'<button type="button" class="k-btn danger grow" id="er_ask" disabled onclick="eraseRequest(this,true)">'+esc(t('account.askSend'))+'</button>'});
}

/* Ask the server for a code. From the first page it then opens the code screen;
   from the screen ("Send a new code") it only says the letter is on its way. */
async function eraseRequest(btn,first){
  if(first&&!eraseSame(($('#er_phrase')||{}).value))return;
  const msg=$(first?'#er_msg':'#er_err');
  if(msg)msg.textContent='';
  try{
    const r=await uiBusy(btn,()=>api('account/erase/request',{method:'POST',body:{lang:LANGUAGE()}}));
    if(first){if((NAV[NAV.length-1]||{}).screen==='eraseStart')go('erase',{to:r&&r.to||''})}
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
