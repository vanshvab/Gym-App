/* OVERHUMAN — what an AI model may hand back for an import, and nothing else
   The model's only job is to READ a photo or a text into a fixed shape. It
   does not choose catalogue exercises and does not count volume. This file is
   that shape, and the check every answer passes before the app looks at it:

     program:  {kind:"program", name, days:[{name, order, weekday|null,
                 block:"", week:null|1…52, deload:null|"semi"|"full",
                 restAfter:null|"optional"|"required",
                 items:[{raw, name, sets, repLow, repHigh, rir, rpe, rpeLast,
                         rest, superset:null|"A", technique, note, conf}]}],
                 unknownText:[...]}
     A program written over several weeks keeps each written week as its own
     days, with the block and the week they stand in (domain/program-format.js
     turns them into blocks and weeks); a one-week paste leaves them empty.
     workouts: {kind:"workouts", items:[{date|null, title, exercises:[{raw, name,
                 sets:[{w, unit:"kg"|"lb"|null, reps, rir, rpe,
                        type:"normal"|"warmup"|"drop"|"failure"}]}]}]}

   What does not fit is dropped and named in `dropped`, never guessed at.
   What fits but is doubtful stays, with its reasons in `flags` (keyed by the
   row's path, e.g. "d0.i3"): a number out of bounds (checkSetSpec), a number
   that disagrees with the row's own `raw` text read by parseSetSpec, a low
   `conf`. The person sees every flagged row; nothing flagged is written
   without them.

   A warm-up is time, not sets: such a row comes back as track "dur" (one
   block of minutes, as domain/exercise-search.js defines it), and a cardio
   machine as track "dist" (time, and distance when written). Minutes are read
   from `raw` when the model gave none; any sets or reps put on either are
   dropped.

   The same file runs in the Worker (the server's check) and in the app (the
   check on a recorded reply in the tests): plain functions, no DOM, and a
   CommonJS export at the end for the Worker's bundler.
*/

/* The set reader: a global in the app, the module beside this one in the
   Worker (which loads this file as a module, where globals are not shared). */
const isSS=()=>typeof parseSetSpec==='function'?{parseSetSpec,checkSetSpec,setSpecDiffers}:require('./set-spec.js');

const IS_LIMIT={days:14,items:40,workouts:60,exercises:40,sets:30,unknown:20,
  name:80,dayName:60,raw:200,note:300,title:80,text:200,block:60,tech:80,week:52};
const IS_SET_TYPES=['normal','warmup','drop','failure'];
const IS_CONF_LOW=0.6;
/* A row that is time, not sets. The words are ones a plan or a log is
   written in; "Warm-up sets" on a lift is still a lift. */
const IS_DUR_NAME=/^(?:warm[\s-]?up|розминка|cool[\s-]?down|заминка|cardio|кардіо|stretch(?:ing)?|розтяжка|mobility|мобільність|мобіліті)(?:\s*\(.*\))?$/i;
const IS_DIST_NAME=/(?:^|[^a-zа-яіїєґ])(?:treadmill|бігова доріжка|exercise bike|stationary bike|bike|велотренажер|elliptical|орбітрек|еліпс|rowing machine|rower|гребний тренажер|stair ?master|stair climber)(?![a-zа-яіїєґ])/i;
const IS_KM=/(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:km|км)(?![a-zа-яіїєґ])/i;
const IS_DUR_MIN=/(\d{1,3})\s*(?:min|mins|minutes|хв|хвилин[а-яіїєґ]*)(?![a-zа-яіїєґ])/i;
/* weekday in a day's name: Mon / Monday / Пн / Понеділок … → 0 = Monday */
/* \b knows only Latin letters, so the edges of a word are spelled out:
   "Чт / Lower" has to find "Чт" */
const IS_WD=w=>new RegExp('(?:^|[^a-zа-яіїєґ\'’])(?:'+w+')(?![a-zа-яіїєґ])','i');
const IS_WEEKDAYS=['mon(?:day)?|пн|понеділ[а-яіїєґ]*|man(?:dag)?','tue(?:s(?:day)?)?|вт|вівтор[а-яіїєґ]*|tir(?:sdag)?',
  'wed(?:nesday)?|ср|серед[а-яіїєґ]*|ons(?:dag)?','thu(?:rs(?:day)?)?|чт|четвер[а-яіїєґ]*|tor(?:sdag)?',
  'fri(?:day)?|пт|п.ятниц[а-яіїєґ]*|fre(?:dag)?','sat(?:urday)?|сб|субот[а-яіїєґ]*|lør(?:dag)?',
  'sun(?:day)?|нд|неділ[а-яіїєґ]*|søn(?:dag)?'].map(IS_WD);

const isStr=(x,max)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
const isNum=x=>{
  if(x==null||x==='')return null;
  const n=typeof x==='number'?x:+String(x).replace(',','.');
  return isFinite(n)?n:NaN;
};
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);

/* The model's reply is text; the JSON is the outermost {...} in it, which
   tolerates a code fence or a sentence around it. Not JSON → null. */
function importJson(text){
  if(isObj(text))return text;
  const s=String(text==null?'':text);
  const a=s.indexOf('{'), b=s.lastIndexOf('}');
  if(a<0||b<=a)return null;
  try{const o=JSON.parse(s.slice(a,b+1));return isObj(o)?o:null}catch(e){return null}
}

function isWeekday(name){
  for(let i=0;i<IS_WEEKDAYS.length;i++)if(IS_WEEKDAYS[i].test(name))return i;
  return null;
}

/* One number field of a row: kept, emptied, or flagged. */
function isField(row,src,k,flag,drop){
  const v=isNum(src[k]);
  if(v===null){row[k]=null;return}
  if(isNaN(v)){row[k]=null;drop(k);return}
  row[k]=v;
}

/* ---------- a program ---------- */
function checkProgramStructure(input){
  const o=importJson(input);
  if(!o)return{ok:false,reason:'not-json'};
  if(o.kind!=='program')return{ok:false,reason:'kind'};
  const dropped=[], flags={};
  const flag=(p,why)=>{(flags[p]=flags[p]||[]).indexOf(why)<0&&flags[p].push(why)};
  const out={kind:'program',name:isStr(o.name,IS_LIMIT.name),days:[],unknownText:[]};
  const days=Array.isArray(o.days)?o.days:[];
  if(!Array.isArray(o.days))dropped.push('days');
  if(days.length>IS_LIMIT.days)dropped.push('days['+IS_LIMIT.days+'+]');
  days.slice(0,IS_LIMIT.days).forEach((d,di)=>{
    if(!isObj(d)){dropped.push('d'+di);return}
    const name=isStr(d.name,IS_LIMIT.dayName);
    let wd=isNum(d.weekday);
    if(!(wd>=0&&wd<=6&&wd%1===0))wd=null;
    if(wd==null)wd=isWeekday(name);
    const wk=isNum(d.week);
    const day={name:name,order:out.days.length,weekday:wd,
      block:isStr(d.block,IS_LIMIT.block),week:wk>=1&&wk<=IS_LIMIT.week&&wk%1===0?wk:null,
      deload:d.deload==='semi'||d.deload==='full'?d.deload:null,
      restAfter:d.restAfter==='optional'||d.restAfter==='required'?d.restAfter:null,items:[]};
    if(d.week!=null&&day.week==null)dropped.push('d'+di+'.week');
    const items=Array.isArray(d.items)?d.items:[];
    if(items.length>IS_LIMIT.items)dropped.push('d'+di+'.items['+IS_LIMIT.items+'+]');
    items.slice(0,IS_LIMIT.items).forEach((it,ii)=>{
      const p='d'+out.days.length+'.i'+day.items.length;
      if(!isObj(it)){dropped.push('d'+di+'.i'+ii);return}
      const name=isStr(it.name,IS_LIMIT.name), raw=isStr(it.raw,IS_LIMIT.raw);
      if(!name){dropped.push('d'+di+'.i'+ii+'.name');return}
      const row={raw:raw,name:name,sets:null,repLow:null,repHigh:null,rir:null,rpe:null,rpeLast:null,rest:null,
        superset:null,technique:isStr(it.technique,IS_LIMIT.tech),note:isStr(it.note,IS_LIMIT.note),conf:null,track:null,minutes:null};
      ['sets','repLow','repHigh','rir','rpe','rpeLast','rest'].forEach(k=>isField(row,it,k,flag,why=>{dropped.push(p+'.'+why);flag(p,'not-a-number')}));
      /* the last set's effort, when the author writes one apart from the early sets: RPE 1–10 */
      if(row.rpeLast!=null&&!(row.rpeLast>=1&&row.rpeLast<=10)){row.rpeLast=null;flag(p,'rpe')}
      const ss=typeof it.superset==='string'?it.superset.trim().toUpperCase():'';
      if(/^[A-F]$/.test(ss))row.superset=ss;
      const conf=isNum(it.conf);
      row.conf=conf>=0&&conf<=1?conf:null;
      if(row.conf!=null&&row.conf<IS_CONF_LOW)flag(p,'low-conf');
      const timed=isTimed(name);
      if(timed){
        /* time, not sets */
        Object.assign(row,isTime(it,raw,timed));
        row.sets=row.repLow=row.repHigh=row.rir=row.rpe=row.rpeLast=null;
      }else{
        if(row.repLow==null&&row.repHigh!=null)row.repLow=row.repHigh;
        if(row.repHigh==null&&row.repLow!=null)row.repHigh=row.repLow;
        isSS().checkSetSpec(row).issues.forEach(x=>flag(p,x));
        if(row.sets==null)flag(p,'no-sets');
        /* the row's own words against its numbers */
        const seen=raw?isSS().parseSetSpec(raw):null;
        const diff=isSS().setSpecDiffers(row,seen);
        if(diff.length)flag(p,'raw-differs:'+diff.join(','));
      }
      day.items.push(row);
    });
    out.days.push(day);
  });
  (Array.isArray(o.unknownText)?o.unknownText:[]).slice(0,IS_LIMIT.unknown)
    .forEach(x=>{const s=isStr(x,IS_LIMIT.text);if(s)out.unknownText.push(s)});
  Object.keys(o).forEach(k=>{if(['kind','name','days','unknownText'].indexOf(k)<0)dropped.push(k)});
  if(!out.days.some(d=>d.items.length))return{ok:false,reason:'empty',dropped:dropped};
  return{ok:true,value:out,dropped:dropped,flags:flags};
}

/* A warm-up, cool-down or stretch is one block of time; a cardio machine is
   time and distance. Read from the model's numbers, or else the row's own
   words ("10 min", "2,5 km"); what is in neither stays null. */
const isTimed=name=>IS_DIST_NAME.test(name)?'dist':(IS_DUR_NAME.test(name)?'dur':null);
function isTime(it,raw,timed){
  const m=isNum(it.minutes), mr=(raw.match(IS_DUR_MIN)||[])[1];
  const o={track:timed,minutes:m>0&&m<=240?m:(mr?+mr:null)};
  if(timed==='dist'){const k=isNum(it.km), kr=(raw.match(IS_KM)||[])[1];o.km=k>0&&k<=100?k:(kr?+String(kr).replace(',','.'):null)}
  return o;
}

/* ---------- logged workouts ---------- */
function checkWorkoutsStructure(input){
  const o=importJson(input);
  if(!o)return{ok:false,reason:'not-json'};
  if(o.kind!=='workouts')return{ok:false,reason:'kind'};
  const dropped=[], flags={};
  const flag=(p,why)=>{(flags[p]=flags[p]||[]).indexOf(why)<0&&flags[p].push(why)};
  const out={kind:'workouts',items:[]};
  const items=Array.isArray(o.items)?o.items:[];
  if(items.length>IS_LIMIT.workouts)dropped.push('items['+IS_LIMIT.workouts+'+]');
  items.slice(0,IS_LIMIT.workouts).forEach((w,wi)=>{
    if(!isObj(w)){dropped.push('w'+wi);return}
    const date=typeof w.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(w.date)&&!isNaN(Date.parse(w.date+'T00:00:00Z'))?w.date:null;
    if(w.date!=null&&!date)dropped.push('w'+wi+'.date');
    const wo={date:date,title:isStr(w.title,IS_LIMIT.title),exercises:[]};
    const pw='w'+out.items.length;
    if(!date)flag(pw,'no-date');
    (Array.isArray(w.exercises)?w.exercises:[]).slice(0,IS_LIMIT.exercises).forEach((e,ei)=>{
      if(!isObj(e)){dropped.push(pw+'.e'+ei);return}
      const name=isStr(e.name,IS_LIMIT.name);
      if(!name){dropped.push(pw+'.e'+ei+'.name');return}
      const pe=pw+'.e'+wo.exercises.length;
      const raw=isStr(e.raw,IS_LIMIT.raw), timed=isTimed(name);
      const ex=Object.assign({raw:raw,name:name,track:null,sets:[]},timed?isTime(e,raw,timed):null);
      (Array.isArray(e.sets)?e.sets:[]).slice(0,IS_LIMIT.sets).forEach((s,si)=>{
        if(!isObj(s)){dropped.push(pe+'.s'+si);return}
        const ps=pe+'.s'+ex.sets.length;
        const unit=s.unit==='lb'||s.unit==='lbs'?'lb':(s.unit==='kg'||s.unit==null?'kg':null);
        if(unit==null){dropped.push(ps+'.unit');}
        const row={w:null,unit:unit||'kg',reps:null,sec:null,rir:null,rpe:null,
          type:IS_SET_TYPES.indexOf(s.type)>=0?s.type:'normal'};
        if(s.type!=null&&IS_SET_TYPES.indexOf(s.type)<0)dropped.push(ps+'.type');
        ['w','reps','sec','rir','rpe'].forEach(k=>isField(row,s,k,flag,why=>{dropped.push(ps+'.'+why);flag(ps,'not-a-number')}));
        /* A hold is seconds, not reps: "Plank 3 × 60 s" was three empty sets
           and went nowhere (audit W1). A set with seconds alone is a set. */
        if(!(row.sec>0&&row.sec<=3600))row.sec=null;
        if(row.w==null&&row.reps==null&&row.sec==null){dropped.push(ps);return}
        const c=isSS().checkSetSpec({w:row.w,unit:row.unit,repLow:row.reps,repHigh:row.reps,rir:row.rir,rpe:row.rpe});
        row.w=c.spec.w; row.unit=row.w==null?null:'kg'; if(c.spec.fromLb)row.fromLb=true;
        c.issues.forEach(x=>flag(ps,x));
        ex.sets.push(row);
      });
      if(!ex.sets.length&&!ex.track)flag(pe,'no-sets');
      wo.exercises.push(ex);
    });
    if(wo.exercises.length)out.items.push(wo);
  });
  Object.keys(o).forEach(k=>{if(['kind','items'].indexOf(k)<0)dropped.push(k)});
  if(!out.items.length)return{ok:false,reason:'empty',dropped:dropped};
  return{ok:true,value:out,dropped:dropped,flags:flags};
}

/* how many rows the person has to look at */
const importFlagCount=r=>r&&r.flags?Object.keys(r.flags).length:0;

if(typeof module!=='undefined'&&module.exports)
  module.exports={importJson,checkProgramStructure,checkWorkoutsStructure,importFlagCount,IS_LIMIT};
