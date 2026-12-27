/* OVERHUMAN — what the comparison of two periods shows: the person's own choice

   Ivan, 27 Dec, of the comparison: «Треба зробити зручнішою, стильовішою і професійнішою. З детальною кастомізацією та
   налаштуваннями»; of the picture: «Виглядає гарно і професійно… публікуй».

   A set says which areas and figures stand on the screen, in which order, and which lifts. Three are there from the
   start and can be changed too; the person adds their own and names it.

     duoSets()            the sets in order: {id, name (own ones), own, changed}
     duoSet(id)           one, whole: {id, n, o: areas in order, x: switched off, on: switched on beside the usual, l: lifts or null}
     duoSetNow()          the one on the screen (view 'periods.set')
     duoSetPut(id, s)     keeps a change;  duoSetAdd(name, from) → id;  duoSetDrop(id)
     duoShown(P, s)       the areas, rows, totals and gaps of a pair, as the set asks

   State: ST.settings.duo = {id: text}. One set is one answer, kept as text, so the sync (SYNC_FIELDS) takes the newer
   of two whole; '' is a ready-made set as it came, false a set of one's own that was deleted. A reading writes nothing.

   Layer rule: files under domain/ never touch the DOM. */

const DUO_ORDER=['gym','run','bike','other','body','food'];
const DUO_TRAIN=['gym','run','bike','other'];
/* How many lifts of one's own choice stand in a set. @source S386 */
const DUO_LIFTS_OWN=8;
const DUO_READY={all:[],gym:['run','bike','other','food'],end:['gym','food']};
/* Figures that are off until asked for; every other one is on. */
const DUO_EXTRA=['ltop','lvol','grec','mus','hrv','steps'];
/* What an area can show, in the order of its page. */
const DUO_FIGS={gym:['lift','ltop','lvol','sets','mus','grec'],run:['dist','pace','far'],bike:['dist','far','w20'],other:[],body:['weight','sleep','rhr','hrv','steps'],food:['kcal','prot']};

const duoText=()=>{const d=ST.settings&&ST.settings.duo;return d&&typeof d==='object'&&!Array.isArray(d)?d:{}};
function duoSet(id){
  const raw=duoText()[id], own=!Object.prototype.hasOwnProperty.call(DUO_READY,id);
  let s=null; if(typeof raw==='string'&&raw)try{s=JSON.parse(raw)}catch(e){}
  if(own&&(!s||typeof s!=='object'))return null;
  s=s&&typeof s==='object'?s:{x:DUO_READY[id]};
  const list=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[], o=list(s.o).filter((k,i,l)=>DUO_ORDER.indexOf(k)>=0&&l.indexOf(k)===i);
  return{id,own,n:own?String(s.n||''):'',o:o.concat(DUO_ORDER.filter(k=>o.indexOf(k)<0)),x:list(s.x),on:list(s.on).filter(k=>DUO_EXTRA.indexOf(k)>=0),
    l:Array.isArray(s.l)?list(s.l).slice(0,DUO_LIFTS_OWN):null,t:+s.t||0};
}
function duoSets(){
  const d=duoText();
  return Object.keys(DUO_READY).map(duoSet).concat(Object.keys(d).filter(k=>!Object.prototype.hasOwnProperty.call(DUO_READY,k)).map(duoSet).filter(Boolean).sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1)));
}
const duoSetNow=()=>duoSet(viewOf('periods.set','all'))||duoSet('all');
const duoSetTouched=id=>!!duoText()[id];
function duoSetWrite(id,v){
  const s=ST.settings||(ST.settings={});
  s.duo=Object.assign({},duoText(),{[id]:v});
  save();
}
const duoSetPut=(id,s)=>duoSetWrite(id,JSON.stringify({n:s.n,o:s.o,x:s.x,on:s.on,l:s.l,t:s.t}));
function duoSetAdd(name,from){
  const id='u'+uid();
  duoSetPut(id,Object.assign({},from,{n:name,t:Date.now()}));
  return id;
}
const duoSetDrop=id=>duoSetWrite(id,Object.prototype.hasOwnProperty.call(DUO_READY,id)?'':false);

/* Is a figure of an area on: 'pace' stands for both ways the pace is said. */
const duoFigOn=(s,area,k)=>DUO_EXTRA.indexOf(k)>=0?s.on.indexOf(k)>=0:s.x.indexOf(area+'.'+k)<0;
const duoAreaOn=(s,k)=>s.x.indexOf(k)<0;
const duoLiftOn=(s,id)=>s.x.indexOf('lift:'+id)<0;
function duoFlip(s,key,on){                                                       // key: an area, 'run.far', 'lift:<id>' or an extra
  const extra=DUO_EXTRA.indexOf(key)>=0, f=extra?'on':'x', l=s[f].filter(x=>x!==key);
  if(extra===!!on)l.push(key);
  return Object.assign({},s,{[f]:l});
}
/* A pair as the set asks for it. Off is only not shown: nothing is deleted and nothing else is counted another way. */
function duoShown(P,s){
  const lifts=s.l&&s.l.filter(id=>duoLiftOn(s,id)), D=duoData(P,{l:lifts,on:s.on,areas:DUO_TRAIN.filter(k=>duoAreaOn(s,k))});
  const areas=s.o.filter(k=>duoAreaOn(s,k)).map(k=>D.areas.find(A=>A.k===k)).filter(Boolean)
    .map(A=>({k:A.k,rows:A.rows.filter(r=>A.k==='other'||duoFigOn(s,A.k,r.k==='easy'?'pace':r.k))})).filter(A=>A.rows.length);
  return{tot:D.tot,areas,miss:D.miss.filter(m=>{const a=m.x==='lift'?'gym':DUO_FIGS.body.indexOf(m.x)>=0?'body':m.x;return duoAreaOn(s,a)&&(m.x===a||duoFigOn(s,a,m.x))})};
}
