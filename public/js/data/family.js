/* OVERHUMAN — a family on the network (worker/family.js): what the family is, the invitations, and the one shopping
   list, sent and fetched. What this phone holds is core/family-keep.js; the screens are ui/screen-family.js.

   A change is kept on the phone first and sent after (famQAdd, famSend), so the list works in a shop with no
   connection; when the connection is back the changes go by themselves, in turns of FAMILY_SEND_N. While the list is
   on screen it is fetched every FAMILY_POLL_MS (ui/screen-family.js famPollSync) so what someone else adds shows up
   without a pull; a redraw that nobody tapped for is renderBg(), never render(). */
const FAMILY_POLL_MS=15000;   // how often the list on screen asks what the others changed
const FAMILY_SEND_N=100;      // changes in one request (worker/family.js FAMILY_OPS_MAX)
let FAMBUSY=null, FAMOFF=false;

const famRedraw=()=>{if(typeof renderBg==='function')renderBg()};
/* What the server answered about the family; a family that was here and is not now, and not by this phone's own
   leaving, means the person was taken out: what was on the list goes to their own list, and they are told once. */
function famTook(r){
  if(!r||typeof r!=='object')return;
  const k=famKeep(), had=k.fam&&k.fam.id;
  const me=CL().user&&CL().user.handle||'';
  if(had&&!r.fam&&!k.leaving){famCopyMine(famLines());famKeepSet({out:Date.now()})}
  famKeepSet({fam:r.fam||null,incoming:Array.isArray(r.incoming)?r.incoming:[],max:+r.max||5,me:me,leaving:0});
  if(!r.fam)famKeepSet({items:[],log:[],q:[]});
}
function famTookList(r){
  if(!r||!Array.isArray(r.items))return;
  famKeepSet({items:r.items,log:Array.isArray(r.log)?r.log:[],people:Array.isArray(r.people)?r.people:[],at:+r.at||Date.now()});
}
/* Everything at once: who is in the family, then the list with what waits sent along. */
async function famLoad(){
  if(typeof signedIn!=='function'||!signedIn())return null;
  if(FAMBUSY)return FAMBUSY;
  FAMBUSY=(async function(){
    try{
      if(famLinkKept())await famJoinKept();
      const r=await api('family'); famTook(r); FAMOFF=false;
      if(r&&r.fam)await famSend(true);
      return r;
    }catch(e){if(!e.status)FAMOFF=true;return null}
    finally{FAMBUSY=null;famRedraw()}
  })();
  return FAMBUSY;
}
/* The waiting changes, in turns; with none, `fetch` still asks for the list. A failure keeps them: nothing is lost. */
async function famSend(fetch){
  if(!famIn())return;
  let q=famQ();
  if(!q.length&&!fetch)return;
  try{
    do{
      const part=q.slice(0,FAMILY_SEND_N);
      const r=part.length?await api('family/list',{method:'POST',body:{ops:part}}):await api('family/list');
      famQSent(part.length); famTookList(r); FAMOFF=false;
      q=famQ();
    }while(q.length);
  }catch(e){
    if(!e.status)FAMOFF=true;
    else if(e.status===404)await famLoadQuiet();     // not in the family any more: told by famTook
  }
}
async function famLoadQuiet(){try{famTook(await api('family'))}catch(e){}}
/* A change from a tap: on the phone at once, to the server right after. */
function famDo(op){famQAdd(op);famSend().then(famRedraw)}

/* The family itself: each answers with the family as the server now has it. */
async function famCall(path,body){
  const r=await api(path,{method:'POST',body:body||{}});
  famTook(r); return r;
}
const famCreate=()=>famCall('family/create');
const famInvite=h=>famCall('family/invite',{handle:h});
const famCancel=id=>famCall('family/cancel',{id:id});
const famRemove=h=>famCall('family/remove',{handle:h});
async function famLinkMake(){const r=await api('family/link',{method:'POST',body:{}});famLoad();return r&&r.token}
/* Joining: yes or no to an invitation; with `mine`, what is on the person's own list goes onto the family's. */
async function famRespond(id,yes,mine){
  const r=await famCall('family/respond',{id:id,accept:!!yes});
  if(yes&&r&&r.fam){if(mine)famPutMine();await famSend(true)}
  return r;
}
/* Leaving: what is on the list now is copied to the person's own list first, then the server is told. */
async function famLeave(to){
  famCopyMine(famLines());
  famKeepSet({leaving:1});
  const r=await famCall('family/leave',to?{to:to}:{});
  return r;
}
/* A link opened (?family=<token>): kept until there is an account, then turned into an invitation to say yes to. */
const FAMLINK_KEY='overhuman.family.link';
function famLinkKeep(tok){try{if(tok)localStorage.setItem(FAMLINK_KEY,tok);else localStorage.removeItem(FAMLINK_KEY)}catch(e){}}
function famLinkKept(){try{return localStorage.getItem(FAMLINK_KEY)||''}catch(e){return''}}
async function famJoinKept(){
  const tok=famLinkKept(); if(!tok||!signedIn())return null;
  famLinkKeep('');
  try{const r=await famCall('family/join',{token:tok});return r}catch(e){return{error:e.code||'family.gone'}}
}

/* The person's own list onto the family's: each line as theirs, with how much they need. */
function famPutMine(){
  recipeShopItems().forEach(function(it){
    if(recipeGot(it.key))return;
    famQAdd({op:'put',id:it.key,data:famDataOf(it),g:it.n?0:Math.round(it.g||0),n:it.n||0});
  });
}
/* What a line of the person's own list is, for the family: the food by id, their own food whole, or the words. */
function famDataOf(it){
  const d=it.txt?{t:it.txt}:it.base?{b:it.base}:{f:it.own};
  const food=it.own||(it.base&&baseById(it.base));
  d.name=it.txt||(food?baseName(food):'');
  if(it.from&&it.from.length&&typeof rcpName==='function')d.rc=it.from.map(rcpName).slice(0,6);
  return d;
}
/* The family's list into the person's own (leaving, taken out): what is not in the bag, as their own lines. */
function famCopyMine(lines){
  (lines||[]).forEach(function(x){
    if(!x||!x.on||x.got)return;
    if(x.t)shopAddText(x.t);
    else if(x.b&&typeof baseById==='function'&&baseById(x.b))shopAdd(baseById(x.b),x.n?0:x.g);
    else if(x.f)shopAdd(x.f,x.n?0:x.g);
  });
}
