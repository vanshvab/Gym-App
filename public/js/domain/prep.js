/* OVERHUMAN — preparation for a start: how a plan is kept and laid on the calendar
   Layer rule: files under domain/ never touch the DOM.

   Spec: docs/team/specs/preparation-model.md (1, 2). What counts the weeks (levels, three sizes of plan) is domain/start-plan.js:
   a plan arrives with its weeks ready, and laying it out only copies them.

     ST.prep[id] = {id, at, off, made, rev, v, rules, by:{run, bike, swim}, st:'on'|'done'|'stopped', goal, race, sports,
                    level, from, to, base, gym, weeks:[{w, from, phase, light, slots:[slot]}]}
     slot        = {s, d, sp, k, min, km, zone, st}     d: 0 Monday … 6 Sunday
     st          = null, or the steps: [k, amount, lo, hi, 'm'?] — seconds, metres with 'm'; a repeat is [n, [steps]]
     made        when the plan was first made; it never changes
     rev         grows with every rebuild, stop and levelling
     v           the time of the last making, rebuild or stop; levelling (prepLevel) leaves it
     since       0, or `v` of the decision about the weeks before one day of them was moved (domain/start-adapt.js)
     by          what the targets of a sport are aimed by: 'watt' | 'pace' | 'pulse' | 'min' (no targets)

   An entry of a plan stands in ST.cal under `p:<plan>:<week>:<slot>` with prep:{id, w, s, rev, v}, the same to the letter
   on every phone. The plan stamps it made + rev, a time near the plan's birth; a person's change gets the real time
   (calWrite), so it is always later and always wins. That is the whole of "changed by hand". */

/* Entries are written for this week and the three after it; the later weeks are read off the plan. */
const PREP={AHEAD:3};      // @source S341
const PREP_AIM={watt:'power',pace:'pace',pulse:'hr'};

const prepGet=id=>{const p=ST.prep&&ST.prep[id];return p&&typeof p==='object'?p:null};
const prepList=()=>Object.keys(ST.prep||{}).map(prepGet).filter(Boolean);
const prepLive=p=>!p.off&&p.st==='on';
/* All of the plan's entries: switched off, past, done and changed by hand too. */
const prepEntries=p=>calAll().filter(x=>x.prep&&x.prep.id===p.id);
const prepByHand=(x,p)=>x.at>p.made+x.prep.rev;
/* May the plan rewrite it? Not what a person changed, not a day behind, not what a workout already answers. */
function prepFree(x,p){
  if(prepByHand(x,p))return false;
  return x.off||(x.date>=today()&&!calLink(x.date).by[x.id]);
}
const prepTopRev=p=>prepEntries(p).reduce((n,x)=>Math.max(n,x.prep.rev),p.rev);

function prepSteps(list,m,id){
  let n=0;
  const node=x=>Array.isArray(x[1])?{id:id+':'+n++,k:'rep',n:x[0],steps:x[1].map(node)}
    :Object.assign({id:id+':'+n++,k:x[0],dur:{t:x[4]==='m'?'dist':'time',v:x[1]},tgt:m&&x[2]!=null?{m:m,lo:x[2],hi:x[3]}:null},x[5]||{});   // x[5]: a swim's drill (domain/swim-drills.js)
  return list.map(node);
}
/* One slot as an entry of the calendar. No field may depend on the phone or the moment: two phones write the same text. */
function prepEntry(p,w,s){
  const id='p:'+p.id+':'+w.w+':'+s.s, by=(p.by||{})[s.sp], aim=by==='pace'&&s.sp==='swim'?'css':PREP_AIM[by]||null;
  return{id:id,at:p.made+p.rev,off:false,date:addDays(w.from,s.d),t:null,sport:s.sp,sub:'',src:s.st?'stw':'free',kind:s.k,
    dur:s.min||null,dist:s.km||null,zone:s.zone||null,name:'',stw:'',steps:s.st?prepSteps(s.st,aim,id):null,meso:null,
    note:'',ser:'',skip:false,fact:null,by:null,prep:Object.assign({id:p.id,w:w.w,s:s.s,rev:p.rev,v:p.v},s.f?{f:s.f}:{})};      // f: which kind of fast work, for its name
}
/* What the plan wants from today on, by id. Nothing when it is stopped, finished or switched off. all: the days behind too. */
function prepWant(p,all){
  const out={}, t=today();
  if(prepLive(p))(p.weeks||[]).forEach(w=>(w.slots||[]).forEach(function(s){const e=prepEntry(p,w,s);if(all||e.date>=t)out[e.id]=e}));
  return out;
}
const prepEdge=()=>addDays(weekStart(today()),7*(PREP.AHEAD+1)-1);
/* Entries not written yet, up to the edge. True when any was. */
function prepFill(want){
  const edge=prepEdge(), add=Object.keys(want).filter(id=>!ST.cal[id]&&want[id].date<=edge);
  add.forEach(id=>{ST.cal[id]=want[id]});
  return add.length>0;
}
/* The whole plan again: each entry of its own takes the plan's content, and what the plan does not have goes off — under
   the plan's own rev and v, or it would look like another plan's for ever. */
function prepLay(p){
  if(!ST.cal||typeof ST.cal!=='object'||Array.isArray(ST.cal))ST.cal={};
  const want=prepWant(p), all=prepWant(p,true);
  /* a missed one the plan now has on a day ahead goes there; one brought back to a day behind stands there again */
  prepEntries(p).filter(x=>prepFree(x,p)||want[x.id]&&!prepByHand(x,p)&&!calLink(x.date).by[x.id]).forEach(function(x){
    ST.cal[x.id]=all[x.id]||Object.assign({},x,{at:p.made+p.rev,off:true,prep:Object.assign({},x.prep,{rev:p.rev,v:p.v})});
  });
  prepFill(want);
}
function prepPut(p){
  if(!ST.prep||typeof ST.prep!=='object'||Array.isArray(ST.prep))ST.prep={};
  ST.prep[p.id]=p;prepLay(p);
}

/* ---------- what a person decides ---------- */
/* A new plan from {goal, race, sports, level, from, to, by, base, gym, rules, weeks}. */
function prepMake(o){
  const at=stampAt();
  prepPut(Object.assign({goal:'',race:'',sports:[],level:'',from:'',to:'',by:{},base:{},gym:null,rules:1,weeks:[]},
    JSON.parse(JSON.stringify(o)),{id:uid(),at:at,made:at,v:at,rev:0,off:false,st:'on'}));
  save();
  return prepList().find(p=>p.made===at);
}
/* A decision about a plan: above every rev its entries hold, not only above its own, or an entry of a rebuild made on
   another phone would outrank the new one. */
function prepDecide(id,patch){
  const p=prepGet(id); if(!p)return null;
  const at=Math.max(stampAt(),p.at+1);
  prepPut(Object.assign({},p,{since:0},JSON.parse(JSON.stringify(patch)),{id:p.id,made:p.made,at:at,v:at,rev:prepTopRev(p)+1}));
  save();
  return prepGet(id);
}
const prepRebuild=(id,o)=>prepDecide(id,Object.assign({},o,{st:'on',off:false}));
/* Stopping takes every coming workout of the plan off the calendar, the ones the person moved by hand too, as the
   question says («Its coming workouts leave the calendar»); what was done and the start stay. Returns the plan with
   `hand`: the ids prepBack puts back. */
function prepStop(id){
  const p=prepGet(id); if(!p)return null;
  if(!(typeof WKO_ON==='object'&&WKO_ON.stop))return prepDecide(id,{st:'stopped'});
  const T=today(), hand=prepEntries(p).filter(x=>!x.off&&!x.skip&&x.date>=T&&x.kind!=='race'&&prepByHand(x,p)&&!calLink(x.date).by[x.id]).map(x=>x.id);
  const q=prepDecide(id,{st:'stopped'}), at=stampAt();
  hand.forEach(function(i){ST.cal[i]=Object.assign({},ST.cal[i],{off:true,at:at})});
  if(hand.length)save();
  return Object.assign({},q,{hand:hand});
}
/* Undo of a stop: the plan in force again, with the workouts moved by hand on their days. */
function prepBack(id,hand){
  const at=stampAt();
  (hand||[]).forEach(function(i){if(ST.cal&&ST.cal[i])ST.cal[i]=Object.assign({},ST.cal[i],{off:false,at:at})});
  return prepRebuild(id,{});
}
const prepOff=id=>prepDecide(id,{off:true});

/* ---------- where the state arrives ---------- */
/* Two phones rebuilt or stopped the plan apart. The later plan won whole, but the merge took each entry by itself, so a
   week may be put together from two plans. Then the plan takes a rev above every entry and lays itself out again. Every
   phone does the same from the same data, and a second pass finds nothing to do. A stopped plan is levelled too: the
   other phone's rebuild may have left its entries on. */
function prepLevel(p){
  const live=prepLive(p);
  const odd=prepEntries(p).some(x=>x.prep.rev>p.rev||((x.prep.v!==p.v||(!live&&!x.off))&&prepFree(x,p)));
  if(!odd)return false;
  prepPut(Object.assign({},p,{rev:prepTopRev(p)+1,at:p.at+1}));
  return true;
}
/* At start and after every sync, before the state is remembered (data/sync.js syncApply). True when something was written. */
function normalizePrep(){
  if(!ST.prep||typeof ST.prep!=='object')return false;
  let done=false;
  prepList().forEach(function(p){if(prepLevel(p)||(ST.cal&&prepFill(prepWant(p))))done=true});
  return done;
}
