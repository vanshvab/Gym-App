/* OVERHUMAN — store
   Single state object, persistence, and the accessors everything else reads.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The localStorage key. It went missing when the app was split into layers:
   load() and save() both threw a ReferenceError inside their try blocks, so
   nothing was ever written and every reload started from a blank state. */
const KEY='overhuman.v1';

/* ---------- state ---------- */
function blank(){return{
  v:2,
  profile:{name:'',goal:'bulk',height:181,bw:[],ms:[],lm:{}},
  settings:{rest:150,theme:'',unit:'kg'},
  customEx:[], exNotes:{}, mesos:[], sessions:[], draft:null,
  /* Every import, so that any one of them can be taken back whole.
     A file picked by mistake used to be unrecoverable. */
  imports:[],
  /* A plan being built but not yet started. Kept so that leaving the
     builder, or closing the app, does not throw the work away. */
  planDraft:null,
  /* File formats the lifter taught the import: a column signature and what
     each column means. The second file of that shape is recognised on sight. */
  importMaps:[],
  /* food.days: the completeness judgement of every imported day — see
     domain/food.js. A day judged incomplete takes no part in any statistic. */
  food:{goals:{kcal:3000,p:175,c:380,f:90},log:[],custom:[],recent:[],days:{}},
  friends:[],
  onboard:null
}}
let ST=blank();
/* Set when there was stored state and it could not be read. The UI says so:
   starting silently on a blank slate looks exactly like losing everything,
   and the save() a second later would make that true. */
let LOADBROKEN=false;
function load(){
  let r=null;
  try{
    r=localStorage.getItem(KEY);
    if(!r){const old=localStorage.getItem('meso.v1');if(old){r=old;localStorage.setItem(KEY,old)}}
  }catch(e){return}                      // storage blocked entirely: run from memory
  if(!r)return;
  try{ST=Object.assign(blank(),JSON.parse(r))}
  catch(e){
    /* Unreadable. Move it aside rather than let the next write bury it: it is
       the only copy of the lifter's training, and a later version — or a
       person — may still get something out of it. */
    LOADBROKEN=true;
    try{localStorage.setItem(KEY+'.broken',r);localStorage.removeItem(KEY)}catch(e2){}
  }
}
/* Returns false when the browser refused the write; the UI reports it.
   An import writes thousands of records through the same small functions a
   single entry uses, and each of them saves. Serialising the whole state once
   per record turned a two-second import into minutes, so a bulk write holds
   the save and makes one at the end. Nothing else may hold it. */
let SAVEHOLD=0;
function bulkWrite(fn){
  SAVEHOLD++;
  let r; try{r=fn()}catch(e){SAVEHOLD--;throw e}   // a failed bulk write saves nothing: the caller puts the state back
  SAVEHOLD--; if(!SAVEHOLD)save();
  return r;
}
function save(){if(SAVEHOLD)return true;try{localStorage.setItem(KEY,JSON.stringify(ST));return true}catch(e){if(typeof onSaveFailed==='function')onSaveFailed();return false}}

/* First run. Whoever already has a plan or a logged session is past it;
   an import alone does not count, because it happens inside the flow. */
function onboard(){
  if(!ST.onboard)ST.onboard={done:!!(ST.mesos.length||ST.sessions.some(s=>!s.hevy&&!s.imp)),auth:false,imp:false};
  return ST.onboard;
}

const allEx=()=>CAT.concat(ST.customEx);
/* The built-in catalogue is fixed, so it is indexed once; the lifter's own list
   is short and read as it stands. A Map, not an object: an id from an import
   can be any string, and "constructor" is a string. */
const _CATIDX=new Map();
function exById(id){
  if(!_CATIDX.size)CAT.forEach(e=>_CATIDX.set(e.id,e));
  return _CATIDX.get(id)||ST.customEx.find(e=>e.id===id)||null;
}
const exName=id=>{const e=exById(id);return e?e.name:'—'};
