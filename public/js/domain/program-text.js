/* OVERHUMAN — reading a program out of whatever it arrived in
   A training plan reaches the app as text more often than as data: a PDF from
   a coach, a photo of a Hevy folder, a note, a spreadsheet, a message. Every
   one of those ends up here as lines of text or a table, and comes out as one
   shape:

     {name, days:[{name, items:[{name, sets, repLow, repHigh, rest, note}]}]}

   Names are left as written. Matching them to the catalogue is the next step
   (data/program-import.js), because only there is it known which exercises
   this person has, and a guess must be shown to them, not made silently.

   Layer rule: files under domain/ and core/ never touch the DOM.            */

/* Set counts, rep targets and rest are read by parseSetSpec()
   (domain/set-spec.js) — the same reader that checks an AI model's answer,
   so the two can never read "3 x 8-12" differently. The forms it knows are
   listed there. */
const PT_REST=SS_REST;
const PT_HEADER=/^(?:d|day|день|тренування|workout|session|økt|dag|w\d+d)\s*\d+\b|\b(?:upper|lower|push|pull|legs|full body|верх|низ|ноги|руки|arms|weak points)\b.*(?:\/|·|—|-|:)|\/\s*rir\s*\d|^#+\s/i;
const PT_COUNT=/^\d+\s*(?:exercises?|вправ\w*|øvelser)$/i;
/* Lines that are the app's chrome around a shared plan, not the plan. */
const PT_NOISE=/^(?:share( folder| routine)?|copy( link)?|save( as)? image|print|view more|airdrop|messages|mail|notes|folder|routine|png image.*|\d+\s*\/\s*\d+|page \d+.*|hevy|hevy\.com.*|https?:\/\/\S+|start routine|edit routine|add exercise|\+\s*add.*|set|previous|kg|reps|rpe|✓|log in|sign up|sign in|download|get the app)$/i;
/* Where a copied web page stops being the program: Hevy's share page ends with
   the author, a save button and a muscle summary. */
const PT_END=/^(?:created by|copy routine link|save routine|routine summary|total sets|estimated duration)$/i;
const PT_NOISE_IN=/\b(?:share folder|copy link|save as image|home\s+workout\s+profile|log workout|start routine)\b|^\d{1,2}:\d{2}\s+\D/i;
const PT_NOT_MOVEMENT=/^(?:warm[\s-]?up|розминка|cool[\s-]?down|заминка|cardio|кардіо|stretch(?:ing)?|розтяжка)$/i;

function ptNorm(s){
  return String(s==null?'':s).replace(/[   ]/g,' ').replace(/[–—]/g,'-').replace(/×/g,'x')
    .replace(/\s+/g,' ').trim();
}
/* Text read off a picture brings the picture's furniture with it: an icon
   becomes "о" or "Ji", a thumbnail becomes "жу!". Tokens like that at either
   end of a line are dropped — short, punctuated, or in the other alphabet
   from the rest of the line — but never a number, "D6" or "1.", which are
   the plan's own. */
const PT_CYR=/[а-яіїєґ]/i, PT_LAT=/[a-z]/i;
function ptJunk(tok,latinLine){
  if(/^(?:[a-zа-я]?\d+[.)]?|\d+x\d+.*)$/i.test(tok))return false;
  if(!/[a-zа-яіїєґ0-9]/i.test(tok))return true;
  if(tok.length<=2)return true;
  if(tok.length<=4&&/[^a-zа-яіїєґ0-9()\-]/i.test(tok))return true;
  if(latinLine&&PT_CYR.test(tok)&&!PT_LAT.test(tok)&&tok.length<=3)return true;
  return false;
}
function ptClean(line){
  const toks=ptNorm(line).split(' ');
  const lat=(toks.join(' ').match(/[a-z]/gi)||[]).length, cyr=(toks.join(' ').match(/[а-яіїєґ]/gi)||[]).length;
  const latinLine=lat>cyr*2;
  while(toks.length>1&&ptJunk(toks[0],latinLine))toks.shift();
  /* At the end only what is plainly not a word: punctuation, or a letter
     from the other alphabet. "Warm Up" keeps its "Up". */
  const tailJunk=t=>!/^\d/.test(t)&&(!/[a-zа-яіїєґ0-9]/i.test(t)||/[^a-zа-яіїєґ0-9()\-]/i.test(t)&&t.length<=4||latinLine&&PT_CYR.test(t)&&!PT_LAT.test(t)&&t.length<=2);
  while(toks.length>1&&tailJunk(toks[toks.length-1]))toks.pop();
  const out=toks.join(' ');
  /* What is left must say something: three letters, or a set count. */
  const letters=(out.match(/[a-zа-яіїєґ]/gi)||[]).length;
  if(letters<3&&!/\d\s*(?:x|sets?|сет|підх)/i.test(out))return'';
  return out;
}
/* {sets, repLow, repHigh, at, len} found in a line, or null. A line with
   no set count is not a prescription line for the program parser, even when
   parseSetSpec finds reps or a reserve in it. */
function ptSetsReps(line){
  const p=parseSetSpec(line);
  if(!p||p.sets==null)return null;
  return{sets:p.sets,repLow:p.repLow,repHigh:p.repHigh,at:p.at,len:p.len};
}
function ptRest(line){const p=parseSetSpec(line);return p?p.rest:null}
/* The name left once numbering, bullets and the sets text are taken out. */
function ptName(line,sr){
  let s=ptNorm(line);
  if(sr)s=(s.slice(0,sr.at)+' '+s.slice(sr.at+sr.len));
  s=s.replace(PT_REST,' ');
  s=s.replace(/^\s*(?:\d{1,2}[.)]|[-•*·▪●○]|[a-f]\d?[.)])\s+/i,'');
  s=s.replace(/\s*[·|,:;.\-]+\s*$/,'').replace(/^\s*[·|,:;\-]+\s*/,'');
  s=s.replace(/\s*\(?\s*rir\s*\d+(?:\s*-\s*\d+)?\s*\)?\s*$/i,'').replace(/\s*@\s*rpe\s*[\d.]+\s*$/i,'');
  return s.replace(/\s+/g,' ').trim();
}
/* OCR reads "RIR 3" off a screenshot as "BIB 3" or Cyrillic "ВІВ 3". */
function ptHead(line){return ptDayName(ptNorm(line).replace(/^#+\s*/,'').replace(/\s*:$/,'')
  .replace(/(^|[\s\/])(?:BIB|BIK|RIK|RIB|BIR|PIR|ВІВ|ВІК|ВІR|RІR|РІР)\s*(\d)/gi,'$1RIR $2').trim())}
/* Hevy names a day "D1 / CUT MESO1 W1 / Upper Heavy / RIR 3": the day's
   number, the block, the name, the reserve. Only the name is the name — the
   rest is the program around it, and on screen it buried the one word that
   tells the days apart. With fewer than three parts it is left alone. */
function ptDayName(h){
  const parts=h.split(/\s*\/\s*/).map(function(x){return x.trim()}).filter(Boolean);
  if(parts.length<3)return h;
  const meta=/^(?:D|Day|День)\s*\d+$|^RIR\s*\d|^RPE\s*\d|\bW\s?\??\d|MESO|\bCUT\b|\bBULK\b|\bWEEK\s*\d|^Тиж/i;
  const keep=parts.filter(function(x){return !meta.test(x)});
  return keep.length?keep.join(' / '):h;
}
function ptLooksHeader(line){
  const s=ptNorm(line);
  return PT_HEADER.test(s)||/:$/.test(s)&&s.length<60;
}

/* Text in, program out. Structure only — no catalogue. An item whose sets
   could not be read keeps sets:null; the import shows it and asks. */
/* A line that carries a web address is never an exercise. Hevy's own Share
   button puts "check out my routine folder on Hevy. https://hevy.com/folder/…"
   on the clipboard, and pasted here that whole sentence became an exercise
   called exactly that, with somebody else's sets stuck to it. The address
   comes out and, if what is left is prose rather than a name, the line goes
   with it: six or more words and not a digit in sight is a sentence, and an
   exercise is called "Incline Dumbbell Press", not that. */
const PT_URL=/https?:\/\/\S+|\bwww\.\S+/gi;
function ptNoUrl(l){
  if(!PT_URL.test(l))return l;
  PT_URL.lastIndex=0;
  const s=l.replace(PT_URL,' ').replace(/\s+/g,' ').trim();
  const words=s.split(/\s+/).filter(w=>/[a-zа-яіїєґ]/i.test(w));
  return (words.length>=5&&!/\d/.test(s))?'':s;
}
/* What a picture leaves behind when OCR reads an exercise thumbnail as text:
   a line of one or two letters ("P", "J", "¢"), or a fragment glued in front
   of a set count ("E45 4 sets", "P 2 sets"). On a phone the reader draws the
   lines a little differently than anywhere else, so the parser cleans these
   up itself rather than trusting the column step to have caught them all —
   left in, "P" became an exercise and the real exercise above it a day. */
function ptJunkLine(l){
  const m=/^(\S{1,4})\s+(?=\d{1,2}\s*(?:sets?|сет[иів]*|підх\S*)\b)/i.exec(l);
  /* A real word in front of a count ("Row 3 sets") stays; a fragment is one
     or two characters, or carries a digit or a symbol. */
  const t=m&&(m[1].length<=2||/[^a-zа-яіїєґ]/i.test(m[1]))?l.slice(m[0].length):l;
  const letters=(t.match(/[a-zа-яіїєґ]/gi)||[]).length, digits=/\d/.test(t);
  if(!digits&&letters<3)return'';
  return t;
}
function parseProgramText(text){
  const raw=String(text==null?'':text).split(/\r?\n/).map(ptNorm).filter(l=>l&&!PT_NOISE_IN.test(l))
    .map(ptNoUrl).filter(Boolean)
    .map(ptClean).filter(Boolean).filter(l=>!PT_NOISE.test(l)&&!PT_NOISE_IN.test(l))
    .map(ptJunkLine).filter(Boolean);
  const out={name:'',days:[]};
  let day=null, last=null;
  const newDay=name=>{day={name:name||'',items:[]};out.days.push(day);last=null;return day};
  const isSROnly=l=>{const sr=ptSetsReps(l);return sr&&!ptName(l,sr).replace(/[^a-zа-яіїєґ0-9]/gi,'')};
  for(let i=0;i<raw.length;i++){
    const l=raw[i], next=raw[i+1]||'';
    if(PT_END.test(l))break;
    /* A sentence right under an exercise is its note ("RPE ceiling 7-8. Stop
       2 reps shy."), not another exercise. */
    /* ...unless it is the next day's heading. "D3 / CUT MESO1 W1 / Upper
       Light / RIR 3" is eight words with no digits that read as sets, so the
       sentence rule claimed it, and five of six days vanished into a note on
       somebody's lateral raise. A heading is never a note. */
    if(last&&!last.skip&&last.sets!=null&&!ptSetsReps(l)&&!isSROnly(next)&&!ptLooksHeader(l)&&
       (/[.,;!]/.test(l)||/^(?:rpe|rir|note|нотатка|примітка|tempo|темп)\b/i.test(l)||l.split(/\s+/).length>5)){
      last.note=(last.note?last.note+' ':'')+l;continue;
    }
    /* "11 exercises" with no exercise under it is the shape of a FOLDER
       page: Hevy's folder image and folder link list the days and how many
       movements each holds, and nothing else. Worth remembering, because
       the screen that gets an empty program out of this should say that
       rather than "no exercises found". */
    if(PT_COUNT.test(l)){out.counts=(out.counts||0)+1;continue}
    const rest=ptRest(l);
    const sr=ptSetsReps(l);
    if(sr&&isSROnly(l)){                                   // "4 sets · 8-15 reps" under a name
      if(last&&last.sets==null){last.sets=sr.sets;last.repLow=sr.repLow;last.repHigh=sr.repHigh}
      if(last&&rest)last.rest=rest;
      continue;
    }
    if(rest&&!sr&&ptName(l,null).length<3){if(last)last.rest=rest;continue}
    if(sr){                                                // "Bench Press 4x8-12"
      const nm=ptName(l,sr);
      if(!day)newDay('');
      if(PT_NOT_MOVEMENT.test(nm)){last=null;continue}
      last={name:nm,sets:sr.sets,repLow:sr.repLow,repHigh:sr.repHigh,rest:rest||null,note:''};
      day.items.push(last);continue;
    }
    /* No numbers on this line. A name whose numbers are on the next line is
       an exercise; a line followed by "11 exercises", or written like a day
       heading, is a day; the first line above a day is the program's title. */
    if(isSROnly(next)){
      const nm=ptName(l,null);
      if(!day)newDay('');
      if(PT_NOT_MOVEMENT.test(nm)){last={name:nm,skip:true};continue}
      last={name:nm,sets:null,repLow:null,repHigh:null,rest:rest||null,note:''};
      day.items.push(last);continue;
    }
    /* A bare line directly above an exercise that carries its own numbers is
       that group's heading ("Push Day", then "Bench Press 4x6-8"). */
    const nextSR=ptSetsReps(next), nextIsEx=nextSR&&!isSROnly(next);
    if(PT_COUNT.test(next)||ptLooksHeader(l)||(nextIsEx&&!(day&&day.items.length&&day.items[day.items.length-1].sets==null))){newDay(ptHead(l)).ord=ptDayNum(l);continue}
    if(!out.days.length&&!out.name&&i+1<raw.length&&(ptLooksHeader(next)||PT_COUNT.test(raw[i+2]||''))){out.name=l;continue}
    /* A bare line inside a day: probably an exercise written without numbers.
       Kept, marked unsure; the review screen decides with the person. */
    const nm=ptName(l,null);
    if((nm.match(/[a-zа-яіїєґ]/gi)||[]).length<5||nm.length>70||PT_NOT_MOVEMENT.test(nm)){continue}
    if(!day)newDay('');
    last={name:nm,sets:null,repLow:null,repHigh:null,rest:rest||null,note:'',bare:true};
    day.items.push(last);
  }
  out.days=out.days.filter(d=>d.items.length||d.name);
  /* A picture in columns is read column by column — D1, D3, D2, D4 — so when
     every day carries its number the days go back into that order. */
  /* One heading whose number the reader lost ("D1 /" sits where the
     pictures start and can be read as one): when the others are 2…n, it is
     the one left over. */
  const miss=out.days.filter(d=>d.ord==null);
  if(miss.length===1&&out.days.length>2){
    const have=out.days.map(d=>d.ord).filter(x=>x!=null), left=[];
    for(let k=1;k<=out.days.length;k++)if(have.indexOf(k)<0)left.push(k);
    if(left.length===1)miss[0].ord=left[0];
  }
  if(out.days.length>1&&out.days.every(d=>d.ord!=null)&&new Set(out.days.map(d=>d.ord)).size===out.days.length)
    out.days.sort((a,b)=>a.ord-b.ord);
  out.days.forEach(d=>{delete d.ord});
  return out;
}
/* "D3 / …", "Day 3", "День 3" at the start of a heading. */
function ptDayNum(l){const m=/^\s*(?:#+\s*)?(?:D|Day|День)\s*(\d{1,2})\b/i.exec(ptNorm(l));return m?+m[1]:null}

/* A table in, program out: rows of a spreadsheet or CSV. Columns are found by
   their header in any of the app's languages; without a header the first text
   column is the exercise and the numbers are read as sets then reps. */
const PT_COL={
  day:/^(?:day|день|workout|routine|тренування|session|økt|dag|program|тиждень|week)$/i,
  ex:/^(?:exercise|exercise name|вправа|назва|movement|øvelse|name|title|exercise_title)$/i,
  sets:/^(?:sets?|сети|підходи|sett|serier|set count)$/i,
  reps:/^(?:reps?|повтори|повт\.?|rep range|repetitions|reps range|ganger)$/i,
  rest:/^(?:rest|відпочинок|pause|rest \(s\)|rest_seconds)$/i
};
function parseProgramTable(rows){
  rows=(rows||[]).map(r=>(r||[]).map(c=>ptNorm(c)));
  rows=rows.filter(r=>r.some(Boolean));
  if(!rows.length)return{name:'',days:[]};
  const head=rows[0], col={};
  head.forEach((h,i)=>{Object.keys(PT_COL).forEach(k=>{if(col[k]==null&&PT_COL[k].test(h))col[k]=i})});
  if(col.ex==null){
    /* No header we know: the rows are lines of text, joined and read. */
    return parseProgramText(rows.map(r=>r.filter(Boolean).join(' ')).join('\n'));
  }
  const out={name:'',days:[]}; let day=null, cur=null;
  rows.slice(1).forEach(r=>{
    const dn=col.day!=null?r[col.day]:'';
    if(dn&&(!day||day.name!==dn)){day={name:dn,items:[]};out.days.push(day)}
    if(!day){day={name:'',items:[]};out.days.push(day)}
    const nm=ptName(r[col.ex]||'',null);
    if(!nm){
      /* A blank exercise cell under a day column is a section break in many
         sheets; a row with only a day name starts that day. */
      return;
    }
    if(PT_NOT_MOVEMENT.test(nm))return;
    let sets=col.sets!=null?parseInt(r[col.sets],10):NaN;
    let lo=null,hi=null;
    if(col.reps!=null){const m=String(r[col.reps]||'').match(/(\d{1,3})(?:\s*-\s*(\d{1,3}))?/);if(m){lo=+m[1];hi=m[2]?+m[2]:lo}}
    if(!(sets>=1&&sets<=12)){
      const sr=ptSetsReps(r.join(' '));
      if(sr){sets=sr.sets;if(lo==null){lo=sr.repLow;hi=sr.repHigh}}
    }
    /* Hevy's own export repeats an exercise once per set: count them. */
    if(cur&&cur.name===nm&&col.sets==null&&day.items[day.items.length-1]===cur){cur.sets=(cur.sets||1)+1;return}
    let rest=null;
    if(col.rest!=null){const v=parseInt(r[col.rest],10);if(v>=15&&v<=900)rest=Math.round(v/15)*15}
    cur={name:nm,sets:sets>=1&&sets<=12?sets:null,repLow:lo,repHigh:hi,rest,note:''};
    day.items.push(cur);
  });
  out.days=out.days.filter(d=>d.items.length);
  return out;
}

/* Hevy's API (api.hevyapp.com/v1): routines with exercises and their sets,
   and the folders they live in. One folder becomes one program; a routine is
   a day. Warm-up sets are not counted as working sets. */
function parseHevyRoutines(routines,folders){
  const byFolder=new Map();
  (routines||[]).forEach(r=>{
    const k=r.folder_id==null?'':String(r.folder_id);
    if(!byFolder.has(k))byFolder.set(k,[]);
    byFolder.get(k).push(r);
  });
  const fname={};(folders||[]).forEach(f=>{fname[String(f.id)]=f.title});
  const progs=[];
  byFolder.forEach((list,k)=>{
    list.sort((a,b)=>(a.index||0)-(b.index||0));
    /* Hevy numbers a routine's supersets 0, 1, …; a day here names them A, B, … in order (audit H7). */
    const ssOf=r=>{const ids=[];(r.exercises||[]).forEach(e=>{if(e.superset_id!=null&&ids.indexOf(e.superset_id)<0)ids.push(e.superset_id)});
      return e=>{const i=e.superset_id==null?-1:ids.indexOf(e.superset_id);return i>=0&&i<26?String.fromCharCode(65+i):null}};
    progs.push({name:fname[k]||'',source:'hevy',days:list.map(r=>{const ss=ssOf(r);return{name:ptNorm(r.title||''),items:(r.exercises||[]).map(e=>{
      const work=(e.sets||[]).filter(s=>s.type!=='warmup');
      const rr=work.map(s=>s.rep_range).find(x=>x&&x.start!=null);
      const reps=work.map(s=>s.reps).filter(x=>x>0);
      const lo=rr?rr.start:(reps.length?Math.min.apply(null,reps):null);
      const hi=rr?(rr.end!=null?rr.end:rr.start):(reps.length?Math.max.apply(null,reps):null);
      /* Every set as Hevy has it — weight, reps, time, distance, the custom
         metric, warm-ups too — so the check can show what the plan cannot
         hold (a plan here prescribes sets and reps; the weight comes from the
         lifter's own history) instead of losing it without a word. */
      const pos=v=>typeof v==='number'&&v>0?v:null;
      const hevy=(e.sets||[]).map(s=>({type:s.type==='warmup'?'warmup':s.type||'normal',kg:pos(s.weight_kg),reps:pos(s.reps),
        lo:s.rep_range&&pos(s.rep_range.start),hi:s.rep_range&&pos(s.rep_range.end),sec:pos(s.duration_seconds),
        m:pos(s.distance_meters),cm:pos(s.custom_metric)}));
      /* A set of time or distance and no reps is a block of time here (a plank,
         a run): its minutes and kilometres are the sets' together. */
      const timed=work.length&&!reps.length&&!rr&&work.some(s=>pos(s.duration_seconds)||pos(s.distance_meters));
      const sum=k=>work.reduce((a,s)=>a+(pos(s[k])||0),0);
      const it={name:ptNorm(e.title||''),hevyId:e.exercise_template_id||null,sets:work.length||null,repLow:lo,repHigh:hi,
        rest:e.rest_seconds>=15?Math.round(e.rest_seconds/15)*15:null,note:ptNorm(e.notes||''),superset:ss(e),hevy:hevy};
      if(timed){it.track=sum('distance_meters')>0?'dist':'dur';it.minutes=sum('duration_seconds')>0?Math.round(sum('duration_seconds')/6)/10:null;
        it.km=it.track==='dist'?Math.round(sum('distance_meters'))/1000:null}
      return it;
    }).filter(it=>it.name&&!PT_NOT_MOVEMENT.test(it.name))}}).filter(d=>d.items.length)});
  });
  return progs.filter(p=>p.days.length);
}
