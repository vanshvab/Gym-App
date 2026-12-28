/* OVERHUMAN — the age question and the screen for under 16
   (domain/age-policy.js, data/age.js, worker/age.js; Ivan, 15 Dec 2026: the app
   opens at 16, some things stay 18+).

   What a web app can honestly check, and what it does:
     - signed in: the account answers "I am 16 or over" once, before the two
       consents, in the same sheet (two buttons, nothing typed). The answer and
       the profile's date of birth are kept on the server, which decides from
       its own record and never from a request;
     - the date of birth is asked once and changed later only by writing to us
       (ui/screen-profile.js ageRequest), so a date under 18 cannot be moved
       older by hand. The first run reads the date back first when it gives
       under 16, since that one closes the app;
     - under 16 the app shows this screen and nothing else.
   A store build adds the age range the phone's owner declared to the store
   (docs/legal/age-16-research.md, C6; data/age.js, ageStoreAsk). */

/* The question, in the consent sheet (ui/screen-consent.js asks it first). */
function ageQHtml(){
  return'<div class="cnsheet" data-consent="age">'+uiStack(
    '<h3>'+esc(t('age.q.title'))+'</h3>',
    '<p class="sm">'+esc(t('age.q.lead'))+'</p>',
    '<p class="tiny dim">'+esc(t('age.q.why'))+'</p>',
    uiBtn(t('age.q.yes'),'ageAnswer(true,this)','primary',' data-yes'),
    uiBtn(t('age.q.no'),'ageAnswer(false,this)','',' data-no'),
    '<a class="tiny cnlink" href="/privacy.html#age" target="_blank" rel="noopener">'+esc(t('consent.privacy'))+'</a>')+'</div>';
}
async function ageAnswer(yes,el){
  try{await uiBusy(el,()=>ageDeclare(yes))}
  catch(e){toast(t('consent.fail'),{kind:'warn'});return}
  CONSENTQ=null;
  if(ageBlocked()){closeSheet();render();return}
  consentAsk(true);
  if(!CONSENTQ)closeSheet();
}

/* Under 16: this, and nothing else (app.js viewFor). */
function viewAgeUnder(){
  return uiScreen({back:false,title:t('age.under.title'),body:uiStack(
    '<p class="sm" data-age="under">'+esc(t('age.under.body'))+'</p>',
    CL().age&&CL().age.store==='under'?'<p class="sm" data-age="store">'+esc(t('age.under.store'))+'</p>':'',
    uiBtn(t('age.under.wrong'),'ageWrong()',''),
    typeof signedIn==='function'&&signedIn()?uiBtn(t('age.under.erase'),'eraseAsk()','danger'):'')});
}
function ageWrong(){
  const acc=typeof signedIn==='function'&&signedIn()?CL():null;
  location.href='mailto:'+SUPPORT_MAIL+'?subject='+encodeURIComponent(t('age.under.mail'))+
    '&body='+encodeURIComponent((acc&&acc.user?'@'+acc.user.handle+'\n':'')+(BDAY()||BORN()||''));
}

/* The first run's date of birth: a date under 16 is read back before it is kept. */
function ageBdayCheck(v,keep){
  const a=typeof ageAt==='function'?ageAt(v):null;
  if(a==null||a>=AGE_MIN){keep(v);return}
  window.__agebd={v:v,keep:keep};
  sheet('<h3>'+esc(t('age.bday.title'))+'</h3>'+
    '<p class="sm">'+esc(t('age.bday.body',{n:a}))+'</p>'+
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
    '<p class="sm">'+esc(t(a<AGE_MIN?'age.bday.body':'age.cut.read',{n:a}))+'</p>'+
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
