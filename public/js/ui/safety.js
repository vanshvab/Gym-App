/* OVERHUMAN — the safety screen before the first workout (Ivan, 24 Dec 2026).

   Asked once, before a workout begins and never inside one. safetyFirst(run) is the one guard: it stands at the head of
   every function that begins a workout (a plan day, an empty workout, a peak test, a sport's clock, cardio and a machine's
   photo), never in a button, so a new button needs nothing. test/safety-first.test.js finds the places that begin one and
   fails on a new one without the guard. Breathing and meditation are not a workout and do not ask.
   The answer is a value with its version and time, ST.settings.safety, so it works with no account and no network; the
   account keeps the same record (worker/consent.js, kind `safety`) once it keeps a copy at all: after "Only on this phone" the
   record stays here too. Raise SAFETY_V when the words change in substance:
   everyone is asked again at their next workout. A wording fix leaves it alone. */
const SAFETY_V='2026-12-28';
let SAFETYRUN=null;                      // what was tapped, to go on with after the answer
function safetyRec(){
  const s=ST.settings.safety, c=consentOf('safety');
  return s&&String(s.v)>=SAFETY_V?s:c&&c.granted&&String(c.v)>=SAFETY_V?c:null;
}
/* True when the workout has to wait: the caller returns, and `run` is called after the answer. */
function safetyFirst(run){
  if(ST.draft||smoRun()||safetyRec())return false;
  SAFETYRUN=run;
  const row=(ic,hue,l,s)=>uiRow({raw:true,cls:'wk-wrap',pic:cnIcon(ic,hue),label:esc(l),sub:esc(s)});
  sheet('<div class="cnsheet" data-safety>'+uiStack('<h3>'+esc(t('safety.title'))+'</h3>',
    uiList([row('warn','bad',t('safety.stop'),t('safety.stopT')),row('barbell','train',t('safety.you'),t('safety.youT')),
      row('heart','health',t('safety.doctor'),t('safety.doctorT'))]),
    '<p class="tiny dim">'+esc(t('safety.once'))+'</p>')+
    '<div class="cnacts">'+uiBtn(t('safety.yes'),'safetyYes()','primary',' data-yes')+uiBtn(t('safety.no'),'closeSheet()','',' data-no')+'</div></div>');
  return true;
}
function safetyYes(){
  ST.settings.safety={v:SAFETY_V,at:stampAt()};save();
  const run=SAFETYRUN;SAFETYRUN=null;closeSheet();safetyTell();if(run)run();
}
/* The account is told now, or after its answers are read next time (data/consent.js consentRead). */
function safetyTell(){
  const s=ST.settings.safety, c=consentOf('safety');
  if(s&&signedIn()&&consentOk('sync')&&c!==undefined&&!(c&&String(c.v)>=String(s.v)))consentSet('safety',true).catch(function(){});
}
