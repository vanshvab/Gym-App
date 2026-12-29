/* OVERHUMAN — Maps on the phone, by region (Ivan, 29 Dec: «областями завантажувати», Europe and Ukraine first, a tap on
   the map or a tick in the list, one button with the whole size).

   A country's regions travel with the app (public/data/regions/<cc>.json, built by the route-planning work from Overture's
   divisions, ODbL): per region its outline for the map, the squares of the route graph and the addresses it covers, and
   their bytes. A square on a border belongs to both regions, so a size or a download is counted over the UNION of the
   squares: picking two neighbours never downloads a border square twice.

   A downloaded square is stored as mapJson keeps any map file ('f/route/<sq>.json', 'f/addr/<sq>.json'), so the planner
   and My map read it offline with no change. Each region on the phone has its record 'reg/<id>' = {at, cc, squares}; a
   region removed takes its squares with it, except the ones another region on the phone still lists.
   Nothing here is personal: the maps are the same for everybody, so they are not per account and never synced.
   Ukraine is the country within its recognised borders: its 27 units, Crimea and Sevastopol included. A region whose
   files are not offered yet carries `held` and has no squares. */
/* The countries that have their file, public/data/regions/index.json: {v, cc: ['NO', 'UA', …]} */
const REG_MEM={};
function regIndex(){
  if(!REG_MEM.index)REG_MEM.index=fetch('/data/regions/index.json').then(function(r){if(!r.ok)throw new Error('regions '+r.status);return r.json()})
    .then(function(d){return(d&&d.cc)||[]}).catch(function(e){REG_MEM.index=null;throw e});
  return REG_MEM.index;
}
function regCountry(cc){
  if(!REG_MEM['c'+cc])REG_MEM['c'+cc]=fetch('/data/regions/'+cc+'.json').then(function(r){if(!r.ok)throw new Error('regions '+r.status);return r.json()})
    .catch(function(e){REG_MEM['c'+cc]=null;throw e});
  return REG_MEM['c'+cc];
}
/* The squares of the regions picked, each once, and what they weigh; the ones already on the phone weigh nothing. */
function regUnion(C,ids,have){
  const sq={};
  (C.regions||[]).forEach(function(r){if(ids.indexOf(r.id)>=0&&!r.held)(r.squares||[]).forEach(function(k){sq[k]=1})});
  const keys=Object.keys(sq).filter(function(k){return!(have&&have[k])});
  const bytes=keys.reduce(function(s,k){const f=C.squares[k]||{};return s+(f.route||0)+(f.addr||0)},0);
  return{keys:keys,bytes:bytes};
}
/* Every region on the phone: {id: {at, cc, squares}} */
async function regOnPhone(){
  const out={};
  for(const k of await mapKeys())if(String(k).indexOf('reg/')===0){const r=await mapKv(k);if(r)out[String(k).slice(4)]=r}
  return out;
}
const regHeld=on=>{const h={};Object.keys(on).forEach(function(id){(on[id].squares||[]).forEach(function(k){h[k]=1})});return h};
/* One file, straight into the store: a download of 80 MB is never held in memory as mapJson's cache would hold it. */
async function regFile(name){
  const r=await fetch(MAP_BASE+name);
  if(r.status===404){const e=new Error('missing '+name);e.missing=true;throw e}
  if(!r.ok)throw new Error('map '+r.status);
  await mapKvPut('f/'+name,await r.json());
  delete MAP_MEM[name];
}
/* Downloads the regions picked; prog(done, all) after each file. A region is recorded only once all of its squares are
   there, so a download cut off half way leaves no region that says it is on the phone. */
async function regGet(cc,ids,prog){
  const C=await regCountry(cc), on=await regOnPhone(), U=regUnion(C,ids,regHeld(on));
  const files=[];U.keys.forEach(function(k){const f=C.squares[k]||{};if(f.route)files.push('route/'+k+'.json');if(f.addr)files.push('addr/'+k+'.json')});
  if(cc==='NO'&&!Object.keys(on).some(function(id){return on[id].cc==='NO'}))files.push('addr/streets.json');
  let done=0;if(prog)prog(0,files.length);
  for(const f of files){await regFile(f);done++;if(prog)prog(done,files.length)}
  const at=new Date().toISOString();
  for(const r of C.regions)if(ids.indexOf(r.id)>=0&&!r.held)await mapKvPut('reg/'+r.id,{at:at,cc:cc,squares:(r.squares||[]).slice()});
  return files.length;
}
/* Removes a region and every square no other region on the phone lists. */
async function regDrop(id){
  const on=await regOnPhone(), me=on[id]; if(!me)return;
  delete on[id];
  const keep=regHeld(on);
  for(const k of me.squares||[])if(!keep[k]){await mapKvDel('f/route/'+k+'.json');await mapKvDel('f/addr/'+k+'.json');delete MAP_MEM['route/'+k+'.json'];delete MAP_MEM['addr/'+k+'.json']}
  if(me.cc==='NO'&&!Object.keys(on).some(function(x){return on[x].cc==='NO'}))await mapKvDel('f/addr/streets.json');
  await mapKvDel('reg/'+id);
}
