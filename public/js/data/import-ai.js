/* OVERHUMAN — import: the assistant's seam
   The ONE place the import can ask an AI model anything. It asks one thing:
   "here are the column names of a file nobody recognised — which column is
   which?" The answer only pre-fills the mapper; the person still confirms
   every field, exactly as with a mapping guessed from the column names.

   ON, and still optional. With no key on the Worker the route answers
   {off:true} and aiSuggestMapping() resolves to null, so the mapper asks its
   questions on its own exactly as before. The app loses no function without
   this file, only a pre-filled form (SECURITY.md: the app works without the
   AI layer).

   It was switched on together with the spending ceilings, in one commit, and
   not before: a paid call with no ceiling above it is the shape every runaway
   bill has. See the AI layer in worker/index.js.

   WHAT MAY LEAVE THE DEVICE, and nothing else:
     - the column names;
     - the first AI_IMPORT.rows rows, each cell only if it is a number, a
       date or a time. Any other cell — a food name, a note, the title of a
       workout, anything a person typed — is replaced before it is sent by a
       mark that says only "text, this long".
   Never the file, never more rows, never the store. A header row is not
   personal data; a food diary is. The Worker checks every cell against the
   same pattern again and refuses the request if one does not fit, so a
   mistake here cannot quietly become a leak there.
*/
const AI_IMPORT={on:true,path:'import/suggest',rows:3,cols:80,head:60,cell:24};
/* A number, a date, a time — with the punctuation those are written in. */
const AI_CELL=/^(?:[\d\s.,:\/\-+%TZ]*(?:[ap]m)?|\d{1,2} [a-z]{3,9} \d{4}(?:, \d{1,2}:\d{2})?)$/i;
function aiRedactCell(v){
  const s=String(v==null?'':v).trim();
  if(s==='')return'';
  return s.length<=AI_IMPORT.cell&&AI_CELL.test(s)?s:'‹text '+s.length+'›';
}
/* Exactly what would be sent. Pure, so it can be tested and read. */
function aiImportPayload(columns,rows){
  return{columns:(columns||[]).slice(0,AI_IMPORT.cols).map(c=>String(c==null?'':c).slice(0,AI_IMPORT.head)),
         samples:(rows||[]).slice(0,AI_IMPORT.rows).map(r=>(r||[]).slice(0,AI_IMPORT.cols).map(aiRedactCell))};
}
/* Returns {cols:{field:column}, app, why} or null. Null is the normal answer
   today, and the answer to every failure: no key, no network, a reply that
   does not make sense. Nobody waits on it and nothing depends on it. */
/* Said once per visit, not once per import: a person who retries a file
   three times does not need telling three times. */
let AI_SAID=0;
function aiSaidOnce(msg,sub){
  if(AI_SAID)return;
  AI_SAID=1;
  if(typeof toast==='function')toast(msg,{kind:'info',sub:sub});
}
async function aiSuggestMapping(columns,sampleRows){
  if(!AI_IMPORT.on)return null;
  /* The assistant is metered per person, so the Worker refuses it without a
     session — correctly, and with a 401. Asking anyway would spend a request
     to be told that, and would surface as a failure in the branch below. The
     import itself needs no account, so this is silent by design. */
  if(typeof signedIn==='function'&&!signedIn())return null;
  try{
    const sent=aiImportPayload(columns,sampleRows);
    const r=await api(AI_IMPORT.path,{method:'POST',body:sent});
    /* A ceiling was reached. Said once, plainly, because silence here looks
       like a broken feature: the person pressed a thing and nothing happened.
       The mapper carries on by itself either way. */
    if(r&&r.off&&r.reason==='limit'){
      /* the person's own burst is said as such; so is the month; any other limit only says when */
      aiSaidOnce(r.limit==='burst'||r.limit==='month'?aiLimitText(r):t('imp.aiLater',{when:aiLimitWhen(r.retry)}),
        'Стовпці доведеться вибрати вручну — усе інше працює як завжди');
      return null;
    }
    if(!r||r.off||!r.cols||typeof r.cols!=='object')return null;
    const known={}; IMPORT_FIELDS.forEach(f=>known[f[0]]=1); MEASURE_KEYS.forEach(k=>known[k]=1);
    const cols={};
    Object.keys(r.cols).forEach(k=>{
      if(known[k]&&typeof r.cols[k]==='string'&&sent.columns.indexOf(r.cols[k])>=0)cols[k]=r.cols[k];
    });
    if(!Object.keys(cols).length)return null;
    return{cols:cols,app:typeof r.app==='string'?r.app.slice(0,40):'',why:typeof r.why==='string'?r.why.slice(0,400):''};
  }catch(e){
    /* The provider had a bad day, the network went, the Worker answered
       something that is not an answer. Silence here is the failure the
       comment above describes: the person pressed a thing and nothing
       happened, and nothing on screen says whether the assistant is thinking,
       broken, or simply not for them. So it is said once, in the same calm
       terms as the ceiling — the import is unaffected either way, which is
       the part that matters and the part the message leads with. */
    aiSaidOnce('Помічник зараз недоступний',
      'Стовпці доведеться вибрати вручну — імпорт від цього не залежить');
    return null;
  }
}
