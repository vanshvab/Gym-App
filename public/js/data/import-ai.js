/* OVERHUMAN — import: the assistant's seam
   The ONE place the import can ask an AI model anything. It asks one thing:
   "here are the column names of a file nobody recognised — which column is
   which?" The answer only pre-fills the mapper; the person still confirms
   every field, exactly as with a mapping guessed from the column names.

   SHIPPED OFF. AI_IMPORT.on is false and the Worker holds no key, so
   aiSuggestMapping() resolves to null and the mapper asks its questions on
   its own. The app loses no function without this file, only a pre-filled
   form (SECURITY.md: the app works without the AI layer).

   To switch it on later — configuration, not a rewrite:
     1. wrangler secret put AI_IMPORT_KEY      (the key never reaches a browser)
     2. set AI_IMPORT_MODEL in wrangler.toml [vars]
     3. AI_IMPORT.on = true below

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
const AI_IMPORT={on:false,path:'import/suggest',rows:3,cols:80,head:60,cell:24};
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
async function aiSuggestMapping(columns,sampleRows){
  if(!AI_IMPORT.on)return null;
  try{
    const sent=aiImportPayload(columns,sampleRows);
    const r=await api(AI_IMPORT.path,{method:'POST',body:sent});
    if(!r||r.off||!r.cols||typeof r.cols!=='object')return null;
    const known={}; IMPORT_FIELDS.forEach(f=>known[f[0]]=1); MEASURE_KEYS.forEach(k=>known[k]=1);
    const cols={};
    Object.keys(r.cols).forEach(k=>{
      if(known[k]&&typeof r.cols[k]==='string'&&sent.columns.indexOf(r.cols[k])>=0)cols[k]=r.cols[k];
    });
    if(!Object.keys(cols).length)return null;
    return{cols:cols,app:typeof r.app==='string'?r.app.slice(0,40):'',why:typeof r.why==='string'?r.why.slice(0,400):''};
  }catch(e){return null}
}
