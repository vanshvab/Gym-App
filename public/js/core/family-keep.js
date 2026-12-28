/* OVERHUMAN — a family's shopping list as this phone holds it (data/family.js sends and fetches, ui/screen-family.js draws)
   Layer rule: files under core/ never touch the DOM.

   The list lives on the server (worker/family.js), shared by up to five people; it is not part of ST, because it is
   nobody's own state and the sync of one person's copy must never carry it. What this phone keeps is a copy, so the
   list opens in a shop with no connection (Ivan, 28 Dec, the picture of step 2: «⏳ надішлеться»):
     fam, incoming, items, log, people — what the server last answered;
     q — the changes made here and not sent yet, each with the moment the person made it (`at`), so the server can let
         a later decision on another phone stand (worker/family.js applyOps);
   per account, so two people signing in on one phone never see each other's family. */
const FAMKEEP_KEY='overhuman.family.v1';
const FAMKEEP_Q_MAX=200;   // changes waiting for a connection; the server takes up to FAMILY_OPS_MAX (100) a request, data/family.js sends in turns
function famKeepAll(){try{const o=JSON.parse(localStorage.getItem(FAMKEEP_KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}}
const famKeepWho=()=>{const c=typeof CL==='function'?CL():null;return c&&c.user&&c.user.id?String(c.user.id):''};
function famKeep(){const who=famKeepWho(), o=who?famKeepAll()[who]:null;return o&&typeof o==='object'?o:{}}
function famKeepSet(patch){
  const who=famKeepWho(); if(!who)return false;
  const all=famKeepAll(); all[who]=Object.assign({},all[who]||{},patch);
  try{localStorage.setItem(FAMKEEP_KEY,JSON.stringify(all));return true}catch(e){return false}
}
function famKeepDrop(){
  const who=famKeepWho(); if(!who)return;
  const all=famKeepAll(); delete all[who];
  try{if(Object.keys(all).length)localStorage.setItem(FAMKEEP_KEY,JSON.stringify(all));else localStorage.removeItem(FAMKEEP_KEY)}catch(e){}
}
const famIn=()=>!!famKeep().fam;
const famQ=()=>{const q=famKeep().q;return Array.isArray(q)?q:[]};
/* A change made here: kept at once, sent when there is a connection. Two changes to one line while offline are both
   kept, in order: the server reads them as two decisions, the later standing. */
function famQAdd(op){
  const q=famQ().concat([Object.assign({at:Date.now()},op)]).slice(-FAMKEEP_Q_MAX);
  famKeepSet({q:q});
  return q.length;
}
/* The ones sent are taken off the front; what was added meanwhile stays to go next. */
function famQSent(n){famKeepSet({q:famQ().slice(n)})}

/* The list as the person sees it now: what the server answered, with the changes still waiting laid over it the way
   the server will lay them (worker/family.js applyOps), each line marked `wait` until it has gone. */
function famLines(){
  const k=famKeep(), me=k.me||'', by={}, order=[];
  (Array.isArray(k.items)?k.items:[]).forEach(function(x){if(x&&x.id){by[x.id]=Object.assign({},x);order.push(x.id)}});
  famQ().forEach(function(o){
    if(o.op==='new'){order.forEach(function(id){const r=by[id];if(r.on&&r.got){r.on=0;r.wait=1}});return}
    let r=by[o.id];
    if(o.op==='put'){
      if(!r){r=by[o.id]=Object.assign({id:o.id,on:1,got:0,g:0,mine:0,n:0,by:me,at:o.at},o.data||{});order.push(o.id)}
      else if(!r.on){r.on=1;r.got=0;r.gotBy=null;r.also=null;r.by=me}
      const g=+o.g>0?+o.g:0; r.g=Math.max(0,(+r.g||0)-(+r.mine||0)+g); r.mine=g; if(+o.n>0)r.n=+o.n;
      r.wait=1;return;
    }
    if(!r)return;
    if(o.op==='got'){
      if(o.on&&r.got){if(r.gotBy!==me&&!r.also)r.also=me}
      else{r.got=o.on?1:0;r.gotBy=o.on?me:null;r.also=null}
    }else if(o.op==='off'){r.on=0}
    else if(o.op==='back'){r.on=1;r.got=0;r.gotBy=null;r.also=null}
    r.wait=1;
  });
  return order.map(function(id){return by[id]});
}
/* A person of the family by nickname: the name and the photo the server gave, or the nickname alone. */
function famPerson(h){
  const p=(famKeep().people||[]).find(function(x){return x&&x.handle===h});
  return p||(h?{handle:h,name:h,ava:null}:null);
}
