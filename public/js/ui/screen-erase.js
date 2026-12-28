/* OVERHUMAN — deleting the account from the app (worker/account.js).

   App Store guideline 5.1.1(v) and GDPR Art. 17: a person who can make an
   account here can delete it here, without writing to anyone.

   Settings → Profile → Delete account, a quiet line at the foot (Ivan, 23 Dec: «повинно бути менш примітнішим») → one page:
   a word for staying, what goes, a copy first, and two equal buttons, Stay and Delete → a code to the account's email →
   the screen where the code is typed → the account and everything about the person on the server goes in one transaction.
   Two taps and a code: a sentence to type by hand stood between them until 24 Dec (Ivan, «виправляй»: the App Store does
   not take an app that makes deleting needlessly hard). The data on this phone stays: it is the person's, and "Clear
   everything" is one tap away. The code step is there because the session token lives in localStorage: a stolen
   session alone must not be able to destroy an account. */

/* The sentence for a refusal, by the code the server answered with. */
function eraseSay(e){
  const say={'erase.code':'account.err.code','erase.locked':'account.err.locked','erase.wait':'account.err.wait',
    'erase.mail':'account.err.mail','erase.failed':'account.err.failed'}[e&&e.code];
  if(say)return t(say);
  return e&&e.message||t('net.failed',{n:e&&e.status||0});
}

/* Step 1, one page: an honest word for staying (Ivan, 23 Dec: «ти маєш просити людину залишитися») with what the person
   has here, counted from their own records; what goes; a copy; the lighter ways out. Stay and Delete are the same size
   and the same look. Nobody under age is talked into staying: for them the page is only what goes and the way on. */
function eraseAsk(){
  if(SHEET)closeSheet();
  go('eraseStart');
}
function eraseNums(){
  const done=(ST.sessions||[]).length, sets=(ST.sessions||[]).reduce(function(n,s){
    return n+(s.entries||[]).reduce(function(m,x){return m+(x.sets||[]).filter(function(q){return q.done&&!q.warm}).length},0)},0);
  const days=new Set(((ST.food||{}).log||[]).map(function(x){return x&&x.date}).filter(Boolean)).size;
  const cells=[[done,'workouts'],[sets,'sets'],[days,'days']].filter(function(c){return c[0]>0}).map(function(c){
    const k='account.stay.'+c[1], line=t(k,{n:c[0]}), n=line.match(/^[\d\s\u00a0\u202f.,]+/)[0];
    return'<div><b>'+esc(n.trim())+'</b><span>'+esc(line.slice(n.length))+'</span></div>'}).join('');
  return cells?'<div class="er-nums">'+cells+'</div>':'';
}
function viewEraseStart(){
  const under=typeof ageBlocked==='function'&&ageBlocked();
  const row=function(ic,label,sub,f){return uiRow({pic:stTile(ic),raw:true,label:esc(label),sub:esc(sub),chev:!!f,onclick:f||''})};
  const goes=function(ic,w){const k='account.gone.'+w,ks=k+'Sub';return row(ic,t(k),t(ks))};
  const other=function(ic,w,f){const k='account.stay.'+w,ks=k+'Sub';return row(ic,t(k),t(ks),f)};
  const gone=uiList([goes('barbell','data'),goes('crew','people'),goes('person','me')],t('account.goneTitle'));
  const copy=uiList([row('download',t('account.copy'),t('account.copySub'),'exportData()')],t('account.copyFirst'));
  const last='<p class="sm muted">'+esc(t('account.phone'))+'</p>';
  const send='eraseRequest(this,true)';
  if(under)return uiScreen({title:t('account.title'),
    body:uiStack('<p class="er-lead">'+esc(t('account.askBody'))+'</p>',gone,copy,last),
    bar:'<div class="er-ways one">'+uiBtn(t('account.stay.go'),send,'',' id="er_ask"')+'</div>'});
  return uiScreen({title:'',
    body:uiStack(
      '<div class="er-stay"><img src="img/more/tortoise.webp" width="638" height="560" alt=""><h2>'+esc(t('account.stay.title'))+'</h2><p>'+esc(t('account.stay.lead'))+'</p></div>',
      eraseNums(), gone, '<p class="sm muted">'+esc(t('account.askBody'))+'</p>', copy,
      uiList([other('bell','quiet','notifSheet()'),other('person','out',"go('setId')")],t('account.stay.or')), last),
    bar:'<div class="er-ways">'+uiBtn(t('account.stay.keep'),'back()')+uiBtn(t('account.stay.go'),send,'',' id="er_ask"')+'</div>'});
}

/* Ask the server for a code. From the first page it then opens the code screen;
   from the screen ("Send a new code") it only says the letter is on its way.
   A refusal is said under the code, and on the first page over its buttons. */
async function eraseRequest(btn,first){
  const msg=first?null:$('#er_err');
  if(msg)msg.textContent='';
  try{
    const r=await uiBusy(btn,()=>api('account/erase/request',{method:'POST',body:{lang:LANGUAGE()}}));
    if(first){if((NAV[NAV.length-1]||{}).screen==='eraseStart')go('erase',{to:r&&r.to||''})}
    else toast(t('account.sent'),{kind:'ok'});
  }catch(e){if(msg)msg.textContent=eraseSay(e);else toast(eraseSay(e),{kind:'warn'})}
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
    bar:'<div class="er-ways one">'+uiBtn(t('account.go'),'eraseConfirm(this)','danger')+'</div>'});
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
  toast(t('account.done'),{kind:'ok',sub:t('account.doneSub')});
}
