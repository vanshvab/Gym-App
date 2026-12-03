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
  profile:{name:'',goal:'bulk',height:181,bw:[],lm:{}},
  settings:{rest:150,theme:'',unit:'kg'},
  customEx:[], mesos:[], sessions:[], draft:null,
  food:{goals:{kcal:3000,p:175,c:380,f:90},log:[],custom:[],recent:[]},
  friends:[],
  onboard:null
}}
let ST=blank();
function load(){try{
  let r=localStorage.getItem(KEY);
  if(!r){const old=localStorage.getItem('meso.v1');if(old){r=old;localStorage.setItem(KEY,old)}}
  if(r)ST=Object.assign(blank(),JSON.parse(r));
}catch(e){}}
/* Returns false when the browser refused the write; the UI reports it. */
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST));return true}catch(e){if(typeof onSaveFailed==='function')onSaveFailed();return false}}

/* First run. Whoever already has a plan or a logged session is past it;
   an import alone does not count, because it happens inside the flow. */
function onboard(){
  if(!ST.onboard)ST.onboard={done:!!(ST.mesos.length||ST.sessions.some(s=>!s.hevy)),auth:false,imp:false};
  return ST.onboard;
}

const allEx=()=>CAT.concat(ST.customEx);
const exById=id=>allEx().find(e=>e.id===id)||null;
const exName=id=>{const e=exById(id);return e?e.name:'—'};
