/* OVERHUMAN — store
   Single state object, persistence, and the accessors everything else reads.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- state ---------- */
function blank(){return{
  v:1,
  profile:{name:'',goal:'bulk',height:181,bw:[]},
  settings:{rest:150,theme:'',unit:'kg'},
  customEx:[], mesos:[], sessions:[], draft:null,
  food:{goals:{kcal:3000,p:175,c:380,f:90},log:[],custom:[],recent:[]},
  friends:[]
}}
let ST=blank();
function load(){try{
  let r=localStorage.getItem(KEY);
  if(!r){const old=localStorage.getItem('meso.v1');if(old){r=old;localStorage.setItem(KEY,old)}}
  if(r)ST=Object.assign(blank(),JSON.parse(r));
}catch(e){}}
/* Returns false when the browser refused the write; the UI reports it. */
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST));return true}catch(e){if(typeof onSaveFailed==='function')onSaveFailed();return false}}

const allEx=()=>CAT.concat(ST.customEx);
const exById=id=>allEx().find(e=>e.id===id)||null;
const exName=id=>{const e=exById(id);return e?e.name:'—'};
