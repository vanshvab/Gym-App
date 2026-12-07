/* OVERHUMAN — how many sets, how many reps: the one reader
   Every way a set prescription reaches the app goes through here: a line of
   a pasted program, a word read off a photo, and the fields an AI model
   returns. One reader, so the program parser, the photo import and the
   check on the model's answer can never disagree about what "3 × 8–12 @RIR 2"
   means.

     parseSetSpec(text)   → what the text says, or null if it says no sets/reps
     checkSetSpec(spec)   → the same spec in kilograms, with what is out of bounds
     setSpecDiffers(a,b)  → the fields two readings disagree on

   The forms read, each seen in a real program or export (the six-day Hevy
   picture in test/fixtures-hevy6-words.json carries most of them):
     "5 sets - 8-15 reps", "3 sets: 10-12 reps", "3sets- 12-18 reps", "4 x 8-12",
     "3×10", "3 sets of 10", "3 підходи по 10", "4 сети 8–12 повт.", "3 sett x 10",
     "3 x AMRAP", "2 sets to failure", "3 підходи до відмови",
     "8-10 @RIR2", "RIR 1-2", "@RPE 8.5", "@8", "rest 90s", "відпочинок 2 хв",
     "A1." / "B2)" superset tags, and the logged form "100 kg x 5", "225 lb × 5".

   The reader is lenient and the check is strict, on purpose: a count of 12
   sets is read as 12 (it was written), and the check then says it is past 10,
   so the row is shown for the person to confirm instead of being dropped or
   silently capped.

   Pure: text in, plain object out. Layer rule: no DOM.
*/

const SS_SETWORD='(?:sets?|сет(?:и|ів|а)?|підх(?:ід|оди|одів)|serier|sett|series)';
const SS_REPWORD='(?:reps?|повт\\w*\\.?|раз(?:и|ів)?|ganger|rep)';
const SS_RANGE='(\\d{1,3})(?:\\s*-\\s*(\\d{1,3}))?';
const SS_OPEN='(amrap|max(?:imum)?|макс\\w*|до\\s+відмови|to\\s+failure|failure|відмов\\w*)';
/* tried in this order; the first that matches is the count */
const SS_COUNT=[
  /* "3 sets of 10", "3 підходи по 8-12", "5 sets - 8-15 reps", "3sets- 12-18" */
  {re:new RegExp('(\\d{1,2})\\s*'+SS_SETWORD+'\\s*(?:[·x,:\\-]|of|по)?\\s*'+SS_RANGE+'\\s*'+SS_REPWORD+'?','i'),k:'range'},
  /* "3 x AMRAP", "2 sets to failure", "3 підходи до відмови" */
  {re:new RegExp('(\\d{1,2})\\s*(?:'+SS_SETWORD+'|x)\\s*(?:of|по|-)?\\s*'+SS_OPEN,'i'),k:'open'},
  /* "4 x 8-12", "3x10" — but never "60 x 12 kg", which is a logged set */
  {re:new RegExp('(?:^|[^\\d.,a-zа-яіїєґ])(\\d{1,2})\\s*x\\s*'+SS_RANGE+'(?!\\s*(?:kg|кг|lbs?|фунт))','i'),k:'range'},
  /* "2 sets" with no reps written */
  {re:new RegExp('(\\d{1,2})\\s*'+SS_SETWORD+'(?![a-zа-я])','i'),k:'sets'}
];
/* reps with no count: "8-10 @RIR2", "10-12 reps", "AMRAP" alone */
const SS_REPSONLY=new RegExp('(?:^|[^\\d.,])'+SS_RANGE+'\\s*(?:'+SS_REPWORD+'|(?=\\s*@|\\s*\\(?\\s*(?:rir|rpe)))','i');
const SS_OPENONLY=new RegExp('(?:^|[^a-zа-яіїєґ])'+SS_OPEN+'(?![a-zа-яіїєґ])','i');
const SS_LOGGED=/(\d{1,3}(?:[.,]\d{1,2})?)\s*(kg|кг|lbs?|фунт\w*)\s*x\s*(\d{1,3})(?!\s*(?:kg|кг|lb))|(\d{1,3}(?:[.,]\d{1,2})?)\s*x\s*(\d{1,3})\s*(kg|кг|lbs?)/i;
/* "RIR 1-2" is looked for before "2 RIR": in "8-12 RIR 1-2" the leftmost
   match of one combined pattern was the "12 RIR", a reserve of 2 */
const SS_RIR_PRE=/\brir\s*[:=]?\s*(\d)(?:\s*-\s*(\d))?|\bзапас\s*(\d)/i, SS_RIR_POST=/(?:^|[^\d-])(\d)(?:\s*-\s*(\d))?\s*rir\b/i;
const SS_RPE=/\brpe\s*[:=]?\s*(\d{1,2}(?:[.,]5)?)(?:\s*-\s*(\d{1,2}(?:[.,]5)?))?|@\s*(\d{1,2}(?:[.,]5)?)(?![\d.,]|\s*(?:kg|кг|lb|%))/i;
const SS_REST=/(?:rest|відпочинок|пауза|pause|hvile)\s*[:\-]?\s*(?:(\d{1,2})\s*(?:min|хв|m)\w*\.?\s*(?:(\d{1,2})\s*(?:s|с|sec)\w*)?|(\d{1,2}):(\d{2})|(\d{2,3})\s*(?:s|с|sec)\w*)|(\d{1,2})\s*(?:min|хв)\w*\.?\s+(?:rest|відпочинку|паузи)|(\d{2,3})\s*(?:s|с|sec)\w*\s+(?:rest|відпочинку)/i;
const SS_SUPER=/^\s*([a-f])\s*([1-6])\s*[.):\-]?\s+/i;
const SS_SUPERWORD=/\b(?:superset|суперсет|ss)\b/i;

function ssNorm(s){
  return String(s==null?'':s).replace(/[   ]/g,' ').replace(/[–—−]/g,'-').replace(/[×х](?=\s*\d|\s*(?:amrap|max))/gi,'x')
    .replace(/(\d)\s*[×х]\s*(?=\d|amrap|max)/gi,'$1 x ').replace(/\s+/g,' ').trim();
}
const ssNum=x=>x==null||x===''?null:+String(x).replace(',','.');

/* text → {sets, repLow, repHigh, amrap, failure, rir, rirHigh, rpe, rest,
   superset, w, unit, at, len} with null for what the text does not say;
   at/len: where the sets-and-reps part sits, so the rest of the line can be
   read as the name. null when the text holds no count, reps or logged set. */
function parseSetSpec(text){
  const s=ssNorm(text);
  if(!s)return null;
  const out={sets:null,repLow:null,repHigh:null,amrap:false,failure:false,rir:null,rirHigh:null,rpe:null,
    rest:null,superset:null,w:null,unit:null,at:-1,len:0};
  let found=false;
  const lg=s.match(SS_LOGGED);
  if(lg){
    const w=ssNum(lg[1]!=null?lg[1]:lg[4]), u=(lg[2]||lg[6]).toLowerCase(), r=+(lg[3]!=null?lg[3]:lg[5]);
    out.w=w; out.unit=/^l|фунт/.test(u)?'lb':'kg'; out.repLow=out.repHigh=r;
    out.at=lg.index; out.len=lg[0].length; found=true;
  }else{
    for(const c of SS_COUNT){
      const m=s.match(c.re); if(!m)continue;
      const sets=+m[1];
      if(!(sets>=1&&sets<=12))continue;                 // a bigger number before "x" is a weight or a page
      out.sets=sets;
      if(c.k==='range'){
        let lo=+m[2], hi=m[3]!=null?+m[3]:lo;
        if(lo>=1&&lo<=100&&hi>=1&&hi<=100){if(hi<lo){const t=lo;lo=hi;hi=t}out.repLow=lo;out.repHigh=hi}
      }else if(c.k==='open')ssOpen(out,m[2]);
      const lead=m[0].length-m[0].trimStart().length;
      out.at=m.index+lead; out.len=m[0].trim().length; found=true;
      break;
    }
    if(!found){
      const r=s.match(SS_REPSONLY);
      if(r){
        let lo=+r[1], hi=r[2]!=null?+r[2]:lo;
        if(lo>=1&&lo<=100&&hi>=1&&hi<=100){
          if(hi<lo){const t=lo;lo=hi;hi=t}
          out.repLow=lo; out.repHigh=hi;
          const lead=r[0].length-r[0].replace(/^[^\d]+/,'').length;
          out.at=r.index+lead; out.len=r[0].length-lead; found=true;
        }
      }
    }
    if(!found){const o=s.match(SS_OPENONLY);if(o){ssOpen(out,o[1]);out.at=o.index;out.len=o[0].length;found=true}}
  }
  /* failure written anywhere on the line, even beside a rep range */
  if(!out.amrap&&!out.failure&&/до\s+відмови|to\s+failure|\bfailure\b/i.test(s))out.failure=true;
  const pre=s.match(SS_RIR_PRE), post=pre?null:s.match(SS_RIR_POST);
  if(pre||post){
    const a=pre?(pre[1]!=null?pre[1]:pre[3]):post[1], b=pre?pre[2]:post[2];
    out.rir=+a; out.rirHigh=b!=null?+b:null;
    if(out.rirHigh!=null&&out.rirHigh<out.rir){const t=out.rir;out.rir=out.rirHigh;out.rirHigh=t}
  }
  const rpe=s.replace(SS_LOGGED,' ').match(SS_RPE);
  if(rpe)out.rpe=ssNum(rpe[1]!=null?rpe[1]:rpe[3]);
  const rest=s.match(SS_REST);
  if(rest){
    let sec=null;
    if(rest[1]!=null)sec=(+rest[1])*60+(+(rest[2]||0));
    else if(rest[3]!=null)sec=(+rest[3])*60+(+rest[4]);
    else if(rest[5]!=null)sec=+rest[5];
    else if(rest[6]!=null)sec=(+rest[6])*60;
    else if(rest[7]!=null)sec=+rest[7];
    if(sec!=null&&sec>=15&&sec<=900)out.rest=Math.round(sec/15)*15;
  }
  const sup=s.match(SS_SUPER);
  if(sup)out.superset={group:sup[1].toUpperCase(),pos:+sup[2]};
  else if(SS_SUPERWORD.test(s))out.superset={group:null,pos:null};
  if(!found&&out.rir==null&&out.rpe==null)return null;
  return out;
}
function ssOpen(out,word){
  if(/amrap|max|макс/i.test(word))out.amrap=true; else out.failure=true;
}

/* ---------- the check ----------
   Bounds a prescription or a logged set has to be inside before it is
   written anywhere. Takes what parseSetSpec returns or the fields a model
   returned ({sets, repLow, repHigh, rir, rpe, rest, w, unit}). Nothing is
   dropped or capped: an out-of-bounds field is named in `issues` and the row
   goes to the person. Pounds become kilograms here, once, and say so. */
const SS_LIMITS={sets:[1,10],reps:[1,60],rir:[0,5],rpe:[5,10],rest:[15,900],kg:[0,600]};
const SS_LB=0.45359237;
function checkSetSpec(spec){
  const issues=[], out=Object.assign({},spec||{});
  const bad=(k,v,lim)=>v!=null&&!(typeof v==='number'&&isFinite(v)&&v>=lim[0]&&v<=lim[1]);
  ['sets','repLow','repHigh','rir','rirHigh','rpe','rest','w'].forEach(k=>{
    if(out[k]!=null&&typeof out[k]!=='number'){
      const n=ssNum(out[k]); out[k]=isFinite(n)?n:NaN;
    }
  });
  if(out.sets!=null&&(bad('sets',out.sets,SS_LIMITS.sets)||out.sets%1))issues.push('sets');
  if(bad('reps',out.repLow,SS_LIMITS.reps)||bad('reps',out.repHigh,SS_LIMITS.reps))issues.push('reps');
  if(out.repLow!=null&&out.repHigh!=null&&out.repLow>out.repHigh)issues.push('reps-order');
  if(bad('rir',out.rir,SS_LIMITS.rir)||bad('rir',out.rirHigh,SS_LIMITS.rir))issues.push('rir');
  if(bad('rpe',out.rpe,SS_LIMITS.rpe))issues.push('rpe');
  if(bad('rest',out.rest,SS_LIMITS.rest))issues.push('rest');
  if(out.w!=null){
    if(out.unit==='lb'){out.w=Math.round(out.w*SS_LB*100)/100;out.unit='kg';out.fromLb=true;issues.push('lb')}
    if(bad('kg',out.w,SS_LIMITS.kg))issues.push('weight');
  }
  if(out.rir!=null&&out.rpe!=null&&Math.abs((10-out.rpe)-out.rir)>1)issues.push('rir-rpe');
  return{spec:out,issues:issues};
}

/* The numeric fields two readings of the same row disagree on — the model
   and the reader on the phone, or the model's fields and its own `raw`.
   A field one side left empty is not a disagreement; it is a gap. */
const SS_COMPARE=['sets','repLow','repHigh','rir','rpe','w'];
function setSpecDiffers(a,b){
  if(!a||!b)return[];
  return SS_COMPARE.filter(k=>a[k]!=null&&b[k]!=null&&Math.abs(+a[k]-+b[k])>(k==='w'?0.5:0));
}

/* The Worker imports this file through its bundler; the app loads it as a
   plain script. */
if(typeof module!=='undefined'&&module.exports)module.exports={parseSetSpec,checkSetSpec,setSpecDiffers,SS_LIMITS};
