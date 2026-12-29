/* OVERHUMAN — ride traces on this phone (domain/ride-trace.js)
   Kept in the photos' store (data/photos.js): the same rule that what is an
   account's stays that account's, and nothing here ever leaves the phone. A trace
   is named after its file (`file:<start>`, the id its activity remembers), so it is
   found from any record the file was joined to, and importing a file again
   brings it back. */
const traceKey=ext=>'ride:'+ext;
const TRACEHAVE={};                        // ext -> true, once seen in the store or written
/* The phone's own line goes last outdoors: a watch or a bike computer joined to it draws the way (domain/act-merge.js actTake). */
const traceExts=a=>{const x=actExts(a).filter(x=>/^file:/.test(x));return x.length>1&&actPhone(a)&&a.place==='out'&&x[0]===a.ext?x.slice(1).concat(x[0]):x};
async function traceGet(a){
  for(const x of traceExts(a)){const tr=await photoGet(traceKey(x));if(tr&&tr.v===1){TRACEHAVE[x]=true;return tr}}
  return null;
}
/* Which of these files already have their trace here: asked before the import's card is drawn. */
async function traceLook(exts){for(const x of exts)if(!TRACEHAVE[x]&&await photoGet(traceKey(x)))TRACEHAVE[x]=true}
/* After an import: the trace of every file whose workout is in the history now, added, joined or there before. */
function traceSave(traces){
  const here={}; acts().forEach(a=>actExts(a).forEach(x=>{here[x]=1}));
  return Promise.all(Object.keys(traces||{}).filter(x=>here[x]).map(x=>photoPut(traceKey(x),traces[x]).then(()=>{TRACEHAVE[x]=true},()=>{})));      // a full phone: no chart, the workout is kept
}
function traceDrop(exts){(exts||[]).forEach(x=>{if(/^file:/.test(x)){delete TRACEHAVE[x];photoDel(traceKey(x))}})}
/* A workout deleted on another phone goes from here by the sync, and its trace would stay: it goes too. An empty history
   is not a reason to delete anything (a state that has not arrived yet). */
async function traceSweep(){
  if(!acts().length)return 0;
  const pre=photoKeyOf(photoOwner(),'ride:'), here={}; acts().forEach(a=>actExts(a).forEach(x=>{here[x]=1}));
  let keys=[]; try{await photoJoin();keys=await photoTx('readonly',s=>s.getAllKeys())}catch(e){}
  const gone=keys.filter(k=>String(k).indexOf(pre)===0).map(k=>String(k).slice(pre.length)).filter(x=>!here[x]);
  traceDrop(gone); return gone.length;
}
