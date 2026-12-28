/* OVERHUMAN — the date of birth, asked before an account, and the screen for
   under 18 (domain/age-policy.js, data/age.js, worker/age.js; Ivan, 28 Dec 2026:
   the app is for people 18 and over).

   What a web app can honestly check, and what it does:
     - a new account: the date of birth is asked once the address is proven, in
       the same words for everyone and without saying what it is compared with.
       It is read back before it counts, because it is changed later only by
       writing to us (ui/screen-profile.js ageRequest);
     - 18 or over: the date goes with the request and is kept with the account.
       Under 18: it is not sent; the server is only told to let the proven
       address go. This phone keeps the day the person turns 18 (CL().adultOn,
       never synced) and shows the age screen until then, so going back does
       not ask again. Our letter to someone who mistyped carries /?dob=again,
       which takes that off. Clearing the browser's data does too, and nothing
       short of an identity check would stop it;
     - an account with no date is asked the same way before anything else, and
       one whose date says under 18 has this screen, its data and its deletion.
   A store build adds the age range the phone's owner declared to the store
   (docs/legal/age-16-research.md, C6; data/age.js, ageStoreAsk). */

let AGEASK={v:'',sure:false};        // the date on the screen, and whether it is being read back
const agePic=id=>'<div class="signin-pic"><img src="img/signin/'+id+'.webp" alt="" draggable="false" decoding="async"></div>';
/* In the place of the sign-in form for a new account, and over the app for one with no date. */
function viewAgeAsk(){
  const v=AGEASK.v, sure=AGEASK.sure&&!!v, inn=signedIn();
  const msg='<p class="sm" id="au_msg" role="status" aria-live="polite"></p>';
  return'<div class="signin ageask" data-age="ask">'+agePic('sloth')+
    '<h1>'+esc(sure?bdayLong(v):t('age.ask.title'))+'</h1>'+
    '<p class="signin-lead">'+esc(t(sure?'age.ask.check':inn?'age.ask.leadIn':'age.ask.lead'))+'</p>'+
    (sure?uiBtn(t('age.bday.yes'),'ageAskDone(this)','primary',' id="age_ok"')+uiBtn(t('age.bday.no'),'ageAskAgain()')
      :dtField('age_bd',{kind:'date',min:'1900-01-01',max:today(),start:addDays(today(),-365*30),value:v||BDAY()||'',label:t('age.cut.date'),empty:'—',onpick:ageAskPick})+
        uiBtn(t('age.ask.next'),'ageAskNext()','primary',' id="age_next"'))+msg+
    '<div class="fs-legal">'+(inn?'<button type="button" class="signin-data" onclick="ageData(this)">'+esc(t('age.under.data'))+'</button>'
      :'<button type="button" class="signin-data" onclick="ageAskLeave()">'+esc(t('age.ask.back'))+'</button>')+
      '<a href="/privacy.html#age" target="_blank" rel="noopener">'+esc(t('start.priv'))+'</a></div></div>';
}
function ageAskPick(v){AGEASK.v=v}
function ageAskAgain(){AGEASK.sure=false;render()}
function ageAskNext(){
  const v=($('#age_bd')||{}).value||'', a=/^\d{4}-\d\d-\d\d$/.test(v)?ageAt(v):-1;
  if(a<0||a>120||v>=today()){const el=$('#au_msg');if(el)el.textContent=t('age.ask.none');return}
  AGEASK={v:v,sure:true};render();
}
/* Back to the sign-in form: what was proven is let go. */
function ageAskLeave(){ageLetGo();CL().fresh=false;AGEASK={v:'',sure:false};signinSent(false);render()}
function ageLetGo(){const f=CL().fresh;if(f)api('auth/new',{method:'POST',body:{key:f.key||'',no:true}}).catch(function(){})}
async function ageAskDone(el){
  const v=AGEASK.v; if(!v)return;
  const say=x=>{const m=$('#au_msg');if(m)m.textContent=x};
  say('');
  if(!signedIn()){
    if(ageAt(v)<AGE_ADULT){ageStop(v);return}
    const key=(CL().fresh||{}).key||'';
    try{
      const r=await uiBusy(el,()=>api('auth/new',{method:'POST',body:{key:key,bday:v}}));
      CL().fresh=false;CL().adultOn='';AGEASK={v:'',sure:false};authLanded(r);
    }catch(e){
      if(e.code==='age.under18')ageStop(v);
      else if(e.code==='link.gone'){CL().fresh=false;AGEASK={v:'',sure:false};SIGN_MSG=e.message;save();render()}
      else say(tr(e.message));
    }
    return;
  }
  try{await uiBusy(el,()=>ageDeclare(true,v))}catch(e){say(tr(e.message));return}
  AGEASK={v:'',sure:false};
  render(); if(ageBlocked())return;
  syncNow(true).then(ageFill).then(()=>{renderBg();consentAsk()});
}
/* No account is made. */
function ageStop(v){
  ageLetGo();
  CL().fresh=false;CL().adultOn=ageAdultOn(v);CL().email='';AGEASK={v:'',sure:false};AGE_HAVE=false;
  if(typeof uiFormDone==='function')uiFormDone('signin');
  signinSent(false);render();
}
/* The link in our letter to a person who mistyped the date (app.js, at the start). */
function ageAgainLink(){
  const q=new URLSearchParams(location.search); if(q.get('dob')!=='again')return;
  q.delete('dob');const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(CL().adultOn){CL().adultOn='';save();render()}
}

/* Under 18: this, and nothing else (app.js viewFor). */
function viewAgeUnder(){
  const inn=signedIn(), store=CL().age&&/^(under|minor)$/.test(CL().age.store||''), own=inn||!syncEmpty(syncSnapshot());
  const link=(k,js)=>'<button type="button" class="signin-data" onclick="'+js+'">'+esc(t(k))+'</button>';
  return'<div class="signin ageask" data-age="under">'+agePic('tortoise')+
    '<h1>'+esc(t('age.under.title'))+'</h1>'+
    '<p class="signin-lead">'+esc(t(inn?'age.under.bodyIn':'age.under.body'))+'</p>'+
    (store?'<p class="signin-lead" data-age="store">'+esc(t('age.under.store'))+'</p>':'')+
    (own?'<button type="button" class="k-btn primary" id="age_data" onclick="ageData(this)">'+icon('download',18)+esc(t('age.under.data'))+'</button>':'')+
    '<button type="button" class="k-btn" id="age_wrong" onclick="ageWrong()">'+icon('send',18)+esc(t('age.under.wrong'))+'</button>'+
    '<div class="fs-legal">'+(inn?link('age.under.erase','eraseAsk()'):link('age.under.have','ageHave()'))+'</div></div>';
}
/* This phone may also be somebody else's, with an account of their own. */
function ageHave(){AGE_HAVE=true;render()}
/* The whole of it: the account's copy first, joined with what this phone has. */
async function ageData(el){
  try{
    await uiBusy(el,async()=>{
      if(!signedIn())return;
      const r=await api('state'); if(r&&r.rev)syncApply(syncCombine(await syncUnpack(r.enc,r.data)));
    });
  }catch(e){toast(t('age.under.dataNo'),{kind:'warn'});return}
  exportData();
}
function ageWrong(){
  const acc=typeof signedIn==='function'&&signedIn()?CL():null;
  location.href='mailto:'+SUPPORT_MAIL+'?subject='+encodeURIComponent(t('age.under.mail'))+
    '&body='+encodeURIComponent((acc&&acc.user?'@'+acc.user.handle+'\n':'')+(BDAY()||BORN()||''));
}

/* The first run's date of birth: a date that would stop the app is read back before it is kept. */
function ageBdayCheck(v,keep){
  const a=typeof ageAt==='function'?ageAt(v):null;
  if(a==null||a>=AGE_ADULT){keep(v);return}
  window.__agebd={v:v,keep:keep};
  sheet('<h3>'+esc(t('age.bday.title'))+'</h3>'+
    '<p class="sm">'+esc(t('age.cut.read',{n:a}))+'</p>'+
    uiStack(uiBtn(t('age.bday.yes'),'ageBdayKeep()','primary'),uiBtn(t('age.bday.no'),'closeSheet()','')));
}
function ageBdayKeep(){const x=window.__agebd;window.__agebd=null;closeSheet();if(x)x.keep(x.v)}

/* A cut is asked for and the date of birth is not known: the date first, then
   `then`. True when the caller has to wait. A person under 18 is told what the
   app does instead (domain/nutrition.js phaseKindFor). The date is read back
   before it is kept, as everywhere: it is changed later only on request. */
let AGECUT=null;
function ageCutAsk(kind,then){
  if(dietKind(kind)!=='cut'||phaseKindFor('cut')==='cut'||ageMinorNow())return false;
  AGECUT={then:then,v:null};
  ageCutDraw();
  return true;
}
function ageCutDraw(){
  sheet('<h3 id="agecut">'+esc(t('age.cut.title'))+'</h3><p class="sm">'+esc(t('age.cut.body'))+'</p>'+
    uiStack(dtField('agecut_bd',{kind:'date',min:'1920-01-01',max:today(),start:addDays(today(),-365*25),
      label:t('age.cut.date'),empty:'—',icon:'calendar',onpick:ageCutPick}),
    uiBtn(t('age.cut.later'),'closeSheet()','')));
}
function ageCutPick(v){
  if(!AGECUT||!/^\d{4}-\d\d-\d\d$/.test(v||''))return;
  const a=ageAt(v); if(a<10||a>100){toast(t('age.cut.check'),{kind:'warn'});return}
  AGECUT.v=v;
  sheet('<h3>'+esc(t('age.bday.title'))+'</h3><div class="bdconf"><b>'+esc(bdayLong(v))+'</b></div>'+
    '<p class="sm">'+esc(t('age.cut.read',{n:a}))+'</p>'+
    uiStack(uiBtn(t('age.bday.yes'),'ageCutKeep()','primary'),uiBtn(t('age.bday.no'),'ageCutDraw()','')));
}
function ageCutKeep(){
  const x=AGECUT; AGECUT=null; if(!x||!x.v)return closeSheet();
  ST.profile.born=+x.v.slice(0,4); ST.profile.bday=x.v; phaseAgeCheck(); save();
  if(typeof ageSync==='function')ageSync();
  closeSheet();
  if(ageAllowsNow('deficit')){x.then();return}
  render(); if(!ageBlocked())toast(t('age.noDeficit'));
}
