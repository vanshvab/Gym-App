/* OVERHUMAN — the check-in: what a person enters, and when it is time

   Ivan, 22 Dec: «Чек-ін — це там, де ти вносиш свої дані: час помірятись, час зважитись,
   час додати фото». Three things, each with its own last date and its own next one:

     weight   CK_WEIGH_DAYS after the last weigh-in; with none yet, now
     tape     the measuring weekday the person chose (msDueAfter, ui/screen-body.js)
     photo    the same weekday, counted from the last photos and not from the tape

   Not this time is an answer: the day it was given is kept as a plain setting
   (ST.settings.ckSkipW / M / P, 'YYYY-MM-DD', '' once taken back), so it is stamped and
   synced like every other setting, and it counts as that thing done on that day — the next
   due date is worked out from it, never "off for good".

   Layer rule: files under domain/ and core/ never touch the DOM. */

const CK_WEIGH_DAYS=4;   // @source S212
const CK_SKIP={weight:'ckSkipW',tape:'ckSkipM',photo:'ckSkipP'};

/* The day a thing was put off, or null. A reading does not write. */
function ckSkipped(k){
  const v=ST.settings&&ST.settings[CK_SKIP[k]];
  return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)?v:null;
}
function ckSkipSet(k,d){ST.settings[CK_SKIP[k]]=d||'';return save()}
/* The later of two days, either of which may be missing. */
const ckLater=(a,b)=>!a?b||null:!b?a:(a>b?a:b);
/* The day the next weigh-in is due. */
function ckWeighDue(){
  const b=(ST.profile.bw||[]).find(x=>x&&x.date&&x.kg!=null), from=ckLater(b&&b.date,ckSkipped('weight'));
  return from?addDays(from,CK_WEIGH_DAYS):today();
}
