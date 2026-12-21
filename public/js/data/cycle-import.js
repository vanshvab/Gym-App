/* OVERHUMAN — cycle data from another app, read on the device

   One way in for every file: sniff → reader → normalise → preview → merge.
     sniff      by the bytes, never by the name: a Period Calendar backup is
                called "backup.pc", "PeriodCalendar (3).pc", or nothing at all
                after a messenger renamed it;
     reader     one per format, each returning the same normal shape;
     preview    what was found, before anything is written (the screen);
     merge      cyiPlan / cyiApply: a person's own entry always wins, and
                importing the same file twice adds nothing the second time.

   The raw file never leaves the phone and is not kept: the reader returns the
   few fields below and the bytes are dropped with the closure.

   THE NORMAL SHAPE
     {source, periods:[{start, end|null, preg}], days:{date:{bbt?, note?}},
      found:{…counts for the preview}, range:{from, to}}
   Only what the app can name with certainty is kept. A field the source
   codes in a way nobody has verified (Period Calendar's symptom and mood ids,
   its ovulation-test values, its cervical-fluid lists) is counted for the
   preview and not stored: a wrong symptom shown as the person's own record is
   worse than none.

   NEVER READ: sexual activity (Period Calendar: intimate, sextimes, condom,
   masturbate, organsm), the profile (user: name, settings with an e-mail),
   contraception pills. The SQL below names its columns one by one; it never
   says SELECT *. test/cycle-import.test.js fills those columns with a marker
   and fails if the marker reaches anything the reader returns.

   Layer: data/ — this touches files and the SQLite engine, not the DOM.  */

const CYI_SQL_DIR='js/vendor/sqljs-1.17.0/';

/* ---------- what kind of file is this ---------- */
function cyiSniff(b){
  if(!b||b.length<4)return null;
  const at=(i,s)=>s.split('').every((c,k)=>b[i+k]===c.charCodeAt(0));
  if(b[0]===0xAC&&b[1]===0xED&&b[2]===0x00&&b[3]===0x05)return'java';       // Period Calendar .pc
  if(b[0]===0x50&&b[1]===0x4B&&b[2]===0x03&&b[3]===0x04)return'zip';        // Apple Health, Clue, a zip of CSVs
  if(b.length>=16&&at(0,'SQLite format 3'))return'sqlite';
  if(at(0,'%PDF'))return'pdf';
  if((b[0]===0xFF&&b[1]===0xD8)||(b[0]===0x89&&at(1,'PNG'))||(b.length>=12&&at(4,'ftyp')))return'image';
  let i=0;
  if(b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF)i=3;                             // UTF-8 BOM
  while(i<b.length&&(b[i]===0x20||b[i]===0x0A||b[i]===0x0D||b[i]===0x09))i++;
  if(b[i]===0x3C)return'xml';
  if(b[i]===0x7B||b[i]===0x5B)return'json';
  return'text';
}

/* ---------- Period Calendar (.pc) ---------- */
/* The file is a Java serialisation stream: AC ED 00 05, then block-data
   records — 0x7A with a 4-byte length (1024-byte chunks in the real file) or
   0x77 with a 1-byte one. Their payloads, joined, are a plain ZIP. Anything
   else in the stream is not a format we have seen, and is refused. */
function cyiJavaBlocks(b){
  if(cyiSniff(b)!=='java')throw new Error('cyi:not-pc');
  const parts=[]; let i=4, total=0;
  while(i<b.length){
    const tag=b[i];
    let n, h;
    if(tag===0x7A){if(i+5>b.length)throw new Error('cyi:truncated');n=((b[i+1]<<24)>>>0)+(b[i+2]<<16)+(b[i+3]<<8)+b[i+4];h=5}
    else if(tag===0x77){if(i+2>b.length)throw new Error('cyi:truncated');n=b[i+1];h=2}
    else throw new Error('cyi:unknown-block');
    if(i+h+n>b.length)throw new Error('cyi:truncated');
    parts.push(b.subarray(i+h,i+h+n)); total+=n; i+=h+n;
  }
  const out=new Uint8Array(total); let o=0;
  parts.forEach(p=>{out.set(p,o);o+=p.length});
  return out;
}

/* The SQLite engine (sql.js, MIT, vendored), loaded the first time a file
   needs it — about 700 KB that nobody else downloads. */
let CYI_SQL=null;
async function cyiSqlEngine(){
  if(CYI_SQL)return CYI_SQL;
  const init=await loadScript(CYI_SQL_DIR+'sql-wasm.js','initSqlJs');
  CYI_SQL=await init({locateFile:f=>CYI_SQL_DIR+f});
  return CYI_SQL;
}

/* yyyymmdd as an integer → 'YYYY-MM-DD', or null for anything that is not a
   real calendar day. */
function cyiYmd(v){
  const n=Math.round(+v);
  if(!(n>=19000101&&n<=21001231))return null;
  const y=Math.floor(n/10000), m=Math.floor(n/100)%100, d=n%100;
  const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;
  return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
/* A body temperature in °C. Period Calendar writes 0 for "not logged" and,
   with the Fahrenheit setting, °F — told apart by range, since no human
   temperature is in both. */
function cyiTemp(v){
  const x=+v;
  if(x>=34&&x<=43)return Math.round(x*100)/100;
  if(x>=93&&x<=109)return Math.round((x-32)*5/9*100)/100;
  return null;
}

/* The columns read, by name. Nothing else in the file is looked at. */
const CYI_PC_PERIOD='SELECT date, period, pregnancy FROM period';
const CYI_PC_NOTE='SELECT date, temperature, note, symptom, mood, ovulation_test, cervical_fluid, weight, waist, hip FROM note';

/* cloud.db (SQLite bytes) → the normal shape. SQL is an initialised sql.js. */
function cyiPcDb(SQL,dbBytes){
  const db=new SQL.Database(dbBytes);
  try{
    const has=n=>db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='"+n+"'").length>0;
    if(!has('period'))throw new Error('cyi:no-period-table');
    const rows=q=>{const r=db.exec(q);if(!r.length)return[];const c=r[0].columns;
      return r[0].values.map(v=>{const o={};c.forEach((k,i)=>o[k]=v[i]);return o})};
    const periods=[], seen={};
    let bad=0, withLen=0;
    rows(CYI_PC_PERIOD).forEach(r=>{
      const s=cyiYmd(r.date);
      if(!s){bad++;return}
      if(seen[s])return;
      /* A positive length is one the person set; a negative one is the app's
         default standing in for it. Only the first is a logged end. */
      const L=Math.round(+r.period);
      let end=null;
      if(L>=1&&L<=15){
        const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+L-1);end=d.toISOString().slice(0,10);withLen++;
      }
      seen[s]=1;periods.push({start:s,end:end,preg:!!(+r.pregnancy)});
    });
    periods.sort((a,b)=>a.start<b.start?-1:1);
    const days={}, found={periods:periods.length,withEnd:withLen,badDates:bad,notes:0,bbt:0,text:0,
      symptomDays:0,moodDays:0,lhDays:0,mucusDays:0,bodyDays:0};
    if(has('note'))rows(CYI_PC_NOTE).forEach(r=>{
      const d=cyiYmd(r.date); if(!d){found.badDates++;return}
      found.notes++;
      const rec={};
      const t=cyiTemp(r.temperature); if(t!=null){rec.bbt=t;found.bbt++}
      const txt=String(r.note||'').trim(); if(txt){rec.note=txt.slice(0,2000);found.text++}
      if(String(r.symptom||'').replace(/#/g,'').trim())found.symptomDays++;
      if(String(r.mood||'').replace(/,/g,'').trim())found.moodDays++;
      if(+r.ovulation_test)found.lhDays++;
      if(/[1-9]/.test(String(r.cervical_fluid||'')))found.mucusDays++;
      if(+r.weight>0||+r.waist>0||+r.hip>0)found.bodyDays++;
      if(Object.keys(rec).length)days[d]=Object.assign(days[d]||{},rec);
    });
    return{source:'period-calendar',periods:periods,days:days,found:found,
      range:periods.length?{from:periods[0].start,to:periods[periods.length-1].start}:null};
  }finally{db.close()}
}

/* A whole .pc file (bytes) → the normal shape. */
async function cyiReadPc(bytes,SQL){
  const zipBytes=cyiJavaBlocks(bytes);
  const z=await zipOpen(new Blob([zipBytes]));
  const en=z.entries.find(e=>e.base==='cloud.db');
  if(!en)throw new Error('cyi:no-cloud-db');
  return cyiPcDb(SQL||await cyiSqlEngine(),await z.read(en));
}

/* ---------- one entry point ---------- */
/* bytes → the normal shape, or an Error whose message is a code the screen
   turns into words (cyi:unknown, cyi:not-yet:<kind>). */
async function cyiRead(bytes,opts){
  const kind=cyiSniff(bytes);
  if(kind==='java')return cyiReadPc(bytes,opts&&opts.sql);
  if(kind==='sqlite'){
    const SQL=(opts&&opts.sql)||await cyiSqlEngine();
    return cyiPcDb(SQL,bytes);                       // a cloud.db taken out of the backup by hand
  }
  if(!kind)throw new Error('cyi:unknown');
  throw new Error('cyi:not-yet:'+kind);
}

/* ---------- merge ---------- */
/* What an import would change, against what the person already has.
   have: {periods:['YYYY-MM-DD'], ends:{first:last}, days:{date:{…}}}.
   A first day within 3 days of one already there is the same period, logged
   twice: the person's own date stays. An end is added only where none was
   logged. A day's field is added only where that field is empty.
   Pure: returns the plan, writes nothing. */
const CYI_SAME=3;
function cyiPlan(have,got){
  const own=(have.periods||[]).slice().sort();
  const ownN=own.map(s=>Date.parse(s+'T00:00:00Z')/864e5);
  const add=[], same=[], ends=[];
  (got.periods||[]).forEach(p=>{
    const n=Date.parse(p.start+'T00:00:00Z')/864e5;
    const j=ownN.findIndex(m=>Math.abs(m-n)<=CYI_SAME);
    if(j<0){add.push(p);if(p.end)ends.push({start:p.start,end:p.end});return}
    same.push(p.start);
    const mine=own[j];
    if(p.end&&!(have.ends||{})[mine]&&mine===p.start)ends.push({start:mine,end:p.end});
  });
  const days=[];
  Object.keys(got.days||{}).sort().forEach(d=>{
    const cur=(have.days||{})[d]||{}, rec={};
    Object.keys(got.days[d]).forEach(k=>{if(cur[k]==null||cur[k]==='')rec[k]=got.days[d][k]});
    if(Object.keys(rec).length)days.push({date:d,rec:rec});
  });
  const preg=add.filter(p=>p.preg).map(p=>p.start);
  return{add:add,same:same,ends:ends,days:days,preg:preg};
}

/* A plan → the private store (core/private.js). Her own entries were already
   kept by cyiPlan; this adds the new first days, the last days the plan
   allows, and a pregnancy mark on the first day a source gave it (so that
   gap stays out of the averages; audit C22). Days (temperatures, notes) are
   not written: SECURITY.md keeps an imported file to its dates. Returns
   how many first days were added. */
function cyiApplyPriv(plan){
  if(!plan||typeof PRIV==='undefined')return 0;
  PRIV.ends=PRIV.ends||{};
  (plan.add||[]).forEach(function(p){if(PRIV.periods.indexOf(p.start)<0)PRIV.periods.push(p.start)});
  PRIV.periods.sort();
  (plan.ends||[]).forEach(function(e){if(!PRIV.ends[e.start])PRIV.ends[e.start]=e.end});
  if((plan.preg||[]).length){PRIV.preg=PRIV.preg||{};plan.preg.forEach(function(d){PRIV.preg[d]=true})}
  psave();
  return(plan.add||[]).length;
}
