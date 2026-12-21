/* OVERHUMAN — an exercise the catalogue does not have, made with the person
   When an imported row matches nothing (data/ex-match.js: status "none"),
   it can become an exercise of the person's own. What it is — names in both
   languages, the muscles it trains, the equipment, compound or isolation,
   one side at a time or both — is proposed, shown in one row, and made only
   when the person confirms it.

   The proposal comes from an AI model when one is available, and from the
   rules otherwise (the muscle from the words, the equipment from the
   bracket — the same rules the Hevy history import uses). Either way it
   passes checkNewExercise(): muscles only from the app's own list,
   equipment and type only from the catalogue's own values. A model cannot
   invent a muscle the app does not count.

   Before anything is made, the name is checked against the catalogue and the
   person's own exercises: an exercise that already exists is offered
   instead of being made twice.

   Layer: data/ — reads the store, the catalogue and data/hevy.js.
*/

const NEWEX_EQ=['barbell','dumbbell','machine','cable','bodyweight','smith','plate','kettlebell','band','other'];
const NEWEX_T=['compound','isolation'];
// NEWEX_SEC holds the longest assisting list in the real catalogue (Clean and Press: 6, after the 20 Dec review),
// so every catalogue entry written as a proposal passes untouched (test/new-exercise.test.js).
const NEWEX_NAME=80, NEWEX_PRI=2, NEWEX_SEC=6;

const nxStr=(x,max)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
const nxMus=(list,max)=>{
  const out=[];
  (Array.isArray(list)?list:[]).forEach(k=>{if(typeof k==='string'&&hasOwn(MUS,k)&&out.indexOf(k)<0&&out.length<max)out.push(k)});
  return out;
};

/* A proposal, from a model or anywhere else, in the shape the app keeps —
   or null when it holds nothing usable. `dropped` names what did not fit. */
function checkNewExercise(o){
  if(!o||typeof o!=='object'||Array.isArray(o))return{ok:false,reason:'shape',dropped:[]};
  const dropped=[];
  const uk=nxStr(o.uk,NEWEX_NAME), en=nxStr(o.en,NEWEX_NAME);
  if(!uk&&!en)return{ok:false,reason:'name',dropped:dropped};
  const pri=nxMus(o.pri,NEWEX_PRI);
  if((Array.isArray(o.pri)?o.pri.length:0)!==pri.length)dropped.push('pri');
  const sec=nxMus(o.sec,NEWEX_SEC).filter(k=>pri.indexOf(k)<0);
  if((Array.isArray(o.sec)?o.sec.length:0)!==sec.length)dropped.push('sec');
  const eq=NEWEX_EQ.indexOf(o.eq)>=0?o.eq:'other';
  if(o.eq!=null&&eq!==o.eq)dropped.push('eq');
  const t=NEWEX_T.indexOf(o.t)>=0?o.t:(pri.length&&sec.length?'compound':'isolation');
  if(o.t!=null&&t!==o.t)dropped.push('t');
  Object.keys(o).forEach(k=>{if(['uk','en','pri','sec','eq','t','uni'].indexOf(k)<0)dropped.push(k)});
  return{ok:true,value:{uk:uk,en:en,pri:pri,sec:sec,eq:eq,t:t,uni:o.uni===true},dropped:dropped};
}

/* An exercise with this name that already exists, or null: the catalogue by
   an exact match, or one of the person's own by either name. */
function newExerciseTwin(names){
  for(const n of names){
    if(!n)continue;
    const m=matchExercise(n);
    if(m.status==='exact')return m.ex;
    const k=exmKey(n);
    const own=ST.customEx.find(e=>exmKey(e.name)===k||exmKey(e.uk)===k||exmKey(e.en)===k);
    if(own)return own;
  }
  return null;
}

/* The proposal for a name. `ai`: what a model answered (any shape — it is
   checked here), or null. The rules fill in when the model gave nothing
   usable. Nothing is written. */
function proposeNewExercise(name,ai){
  const n=nxStr(name,NEWEX_NAME);
  let source='rules', value=null, dropped=[];
  if(ai){
    const c=checkNewExercise(ai);
    if(c.ok&&c.value.pri.length){value=c.value;source='ai';dropped=c.dropped}
  }
  if(!value){
    /* the catalogue family's muscles first (data/hevy.js, guessMuscles), its words only without one */
    const g=guessMuscles(n);
    const cyr=/[а-яіїєґ]/i.test(n);
    value={uk:cyr?n:'',en:cyr?'':n,pri:g.pri.slice(0,NEWEX_PRI),sec:g.sec.slice(0,NEWEX_SEC),eq:NEWEX_EQ.indexOf(hevyEquip(n))>=0?hevyEquip(n):'other',
      t:g.t,uni:/\b(single|one)[\s-](arm|leg)\b|\bунілатерал|однією (рукою|ногою)/i.test(n)};
  }
  if(!value.uk&&!value.en)value.en=n;
  return{name:n,source:source,value:value,dropped:dropped,twin:newExerciseTwin([n,value.uk,value.en])};
}

/* Make it — only from a proposal the person confirmed. Returns the exercise
   (an existing twin when there is one: never a second copy). */
function makeConfirmedExercise(prop,made){
  if(!prop||!prop.ok)return null;
  const twin=newExerciseTwin([prop.name,prop.value.uk,prop.value.en]);
  if(twin)return twin;
  const v=prop.value;
  const ex={id:'u_'+uid(),name:v.en||v.uk||prop.name,uk:v.uk||'',en:v.en||'',pri:v.pri.slice(),sec:v.sec.slice(),
    eq:v.eq,t:v.t,uni:!!v.uni,custom:true,imported:true,src:'import'};
  ST.customEx.push(ex);
  if(made)made.push(ex);
  return ex;
}
