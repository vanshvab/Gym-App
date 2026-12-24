/* OVERHUMAN — folders for the lifter's programmes.
   Layer rule: files under domain/ never touch the DOM.

   A folder holds programmes the way a folder in Hevy holds routines: made,
   renamed, put in order, folded shut, and deleted without anything in it
   being lost. A programme is in one folder or in none.

   HOW IT IS STORED, AND WHY NOT AS A LIST OF FOLDER RECORDS.
   Flat maps under ST.plans, every value plain:

     fname  {<folder id>: 'Cut 2027'}     '' = the folder was deleted
     ford   {<folder id>: 2}              its place among the folders
     fshut  {<folder id>: true|false}     folded shut
     fcolor {<folder id>: 'blue'}         its colour, '' = none (PLAN_COLORS)
     ficon  {<folder id>: 'flame'}        its icon, '' = the folder (PLAN_ICONS)
     in     {<plan id>:   '<folder id>'}  '' = in no folder
     pord   {<plan id>:   3.5}            its place in its folder, set by hand
     pcolor, picon, pnote, pgoal {<plan id>: …}  a programme's colour, icon, the
                                          lifter's own line about it, its goal
     A workout done without a plan (freeWorkouts) stands in `in` and `pord`
     under its own key, planFreeId.
   and one plain value beside them:
     sort   'manual' | 'recent' | 'name'  how programmes are listed

   Each of these is one answer to one question, and two devices can answer
   different ones at the same time: the name changed on the phone while the
   folder was folded shut on the laptop. Kept as one record per folder, the
   later of the two would take the record whole and the other answer would be
   gone. Kept flat, data/sync.js stamps each value with the time it was last
   changed (SYNC_FIELDS) and a merge takes every answer from whichever device
   gave it later — a cleared one included, because clearing writes a value
   ('' or false), never removes a key (CLAUDE.md, State).

   So a folder exists exactly while it has a name. Deleting one writes '' and
   takes its programmes out to the top level; a programme whose folder is
   gone — deleted on the other device a moment before — is read as being in
   none, so no merge can strand it.

   Reads return defaults and never write (plansRead); the first change
   attaches the record (plansEdit). */

const FOLDER_NAME_MAX=40, PLAN_NOTE_MAX=160;
const PLAN_GOAL_MAX=60;   // @source S343
/* The small set a folder or a programme can be dressed in. Colours are names,
   not values: what 'blue' looks like is the theme's business (index.html,
   .pltile). Icons are the app's own line icons (ui/icons.js) — no emoji: they
   draw differently on every phone and break the one-weight look. */
const PLAN_COLORS=['','red','orange','amber','green','teal','blue','violet','pink'];
const PLAN_ICONS=['folder','barbell','flame','flash','heart','star','target','calendar','trendUp','weight','person','timer'];
const PLAN_SORTS=['manual','recent','name'];
const PLANS_MAPS=['fname','ford','fshut','fcolor','ficon','in','pord','pcolor','picon','pnote','pgoal'];
const plansMap=x=>(x&&typeof x==='object'&&!Array.isArray(x))?x:{};
function plansRead(){
  const p=plansMap(ST.plans), out={sort:PLAN_SORTS.indexOf(p.sort)>=0?p.sort:'manual'};
  PLANS_MAPS.forEach(k=>{out[k]=plansMap(p[k])});
  return out;
}
function plansEdit(){
  if(!ST.plans||typeof ST.plans!=='object'||Array.isArray(ST.plans))ST.plans={};
  const p=ST.plans;
  PLANS_MAPS.forEach(k=>{if(!p[k]||typeof p[k]!=='object'||Array.isArray(p[k]))p[k]={}});
  return p;
}
const planColorOk=c=>PLAN_COLORS.indexOf(c)>=0?c:'';
const planIconOk=i=>PLAN_ICONS.indexOf(i)>=0?i:'';
/* A name as it is kept: one line, no edge spaces, held to a length a row can
   show. '' when there is nothing left of it. */
function folderNameClean(name){
  return String(name==null?'':name).replace(/\s+/g,' ').trim().slice(0,FOLDER_NAME_MAX);
}

/* The folders in the lifter's order: [{id, name, shut, color, icon}]. Those never put in
   order by hand follow the ordered ones, by name; a tie is settled by id so
   two devices always draw the same list. */
function planFolders(){
  const P=plansRead(), num=v=>typeof v==='number'&&isFinite(v);
  return Object.keys(P.fname).filter(id=>typeof P.fname[id]==='string'&&P.fname[id]!=='')
    .map(id=>({id,name:P.fname[id],shut:P.fshut[id]===true,ord:num(P.ford[id])?P.ford[id]:null,
      color:planColorOk(P.fcolor[id]),icon:planIconOk(P.ficon[id])||'folder'}))
    .sort((a,b)=>{
      if((a.ord===null)!==(b.ord===null))return a.ord===null?1:-1;
      if(a.ord!==null&&a.ord!==b.ord)return a.ord-b.ord;
      const n=a.name.localeCompare(b.name);
      return n||(a.id<b.id?-1:a.id>b.id?1:0);
    }).map(f=>({id:f.id,name:f.name,shut:f.shut,color:f.color,icon:f.icon}));
}
function planFolderById(id){return planFolders().find(f=>f.id===id)||null}
/* The folder a programme is in: its id, or '' for none — also when the folder
   it names no longer exists. */
function planFolderOf(m){
  const P=plansRead(), id=m?P.in[m.id]:'';
  return(typeof id==='string'&&id&&typeof P.fname[id]==='string'&&P.fname[id]!=='')?id:'';
}
/* The folder of that exact name, or null. An import files into it instead of
   making a second one. */
function planFolderNamed(name){
  const n=folderNameClean(name).toLowerCase();
  return n?(planFolders().find(f=>f.name.toLowerCase()===n)||null):null;
}

/* A new folder at the end of the list. Returns its id, or null for a name
   with nothing in it. */
function planFolderAdd(name,look){
  const n=folderNameClean(name); if(!n)return null;
  const P=plansEdit(), id=uid(), all=planFolders().map(f=>f.id);
  if(look){P.fcolor[id]=planColorOk(look.color);P.ficon[id]=planIconOk(look.icon)}
  P.fname[id]=n;planOrdPut(P.ford,all,id,all.length);P.fshut[id]=false;
  save();
  return id;
}
function planFolderRename(id,name){
  const n=folderNameClean(name); if(!n||!planFolderById(id))return false;
  if(plansRead().fname[id]===n)return false;
  plansEdit().fname[id]=n;
  return save();
}
/* A folder's colour and icon. Each is a value of its own, so only what is
   given changes. */
function planFolderLook(id,look){
  if(!planFolderById(id)||!look)return false;
  const P=plansEdit(), R=plansRead(); let moved=false;
  if(look.color!==undefined&&planColorOk(look.color)!==planColorOk(R.fcolor[id])){P.fcolor[id]=planColorOk(look.color);moved=true}
  if(look.icon!==undefined&&planIconOk(look.icon)!==planIconOk(R.ficon[id])){P.ficon[id]=planIconOk(look.icon);moved=true}
  return moved?save():false;
}
/* A programme's own dress: {color, icon, note, goal}. The goal is the lifter's own words and may be none: the app
   never fills it in. The icon '' is "none chosen": the screen draws its default. */
function planLook(m){
  const P=plansRead(), id=m?m.id:'';
  return{color:planColorOk(P.pcolor[id]),icon:planIconOk(P.picon[id]),note:typeof P.pnote[id]==='string'?P.pnote[id]:'',goal:typeof P.pgoal[id]==='string'?P.pgoal[id]:''};
}
const planNoteClean=(t,max)=>String(t==null?'':t).replace(/\s+/g,' ').trim().slice(0,max||PLAN_NOTE_MAX);
function planLookSet(m,look){
  if(!m||!look)return false;
  const P=plansEdit(), was=planLook(m); let moved=false;
  if(look.color!==undefined&&planColorOk(look.color)!==was.color){P.pcolor[m.id]=planColorOk(look.color);moved=true}
  if(look.icon!==undefined&&planIconOk(look.icon)!==was.icon){P.picon[m.id]=planIconOk(look.icon);moved=true}
  if(look.note!==undefined&&planNoteClean(look.note)!==was.note){P.pnote[m.id]=planNoteClean(look.note);moved=true}
  if(look.goal!==undefined&&planNoteClean(look.goal,PLAN_GOAL_MAX)!==was.goal){P.pgoal[m.id]=planNoteClean(look.goal,PLAN_GOAL_MAX);moved=true}
  if(look.name!==undefined){const n=String(look.name).replace(/\s+/g,' ').trim().slice(0,60);if(n&&n!==m.name){m.name=n;moved=true}}
  return moved?save():false;
}
/* How the programmes are listed. */
function planSort(){return plansRead().sort}
function planSortSet(v){
  if(PLAN_SORTS.indexOf(v)<0||planSort()===v)return false;
  plansEdit().sort=v;
  return save();
}

/* Gone, and everything in it stays: its programmes stand at the top level. */
function planFolderDelete(id){
  if(!planFolderById(id))return false;
  const P=plansEdit();
  Object.keys(P.in).forEach(k=>{if(P.in[k]===id)P.in[k]=''});
  P.fname[id]='';
  return save();
}
function planFolderShut(id,on){
  if(!planFolderById(id))return false;
  plansEdit().fshut[id]=!!on;
  return save();
}
function planFolderReorder(from,to){
  const ids=planFolders().map(f=>f.id);
  if(!(from>=0&&from<ids.length&&to>=0&&to<ids.length)||from===to)return false;
  const id=ids.splice(from,1)[0];
  planOrdPut(plansEdit().ford,ids,id,to);
  return save();
}

/* ---------- places set by hand ----------
   Put `id` at place `at` among `ids` (the others, as they stand). A place is a number between its neighbours', so one
   move writes one number: two devices that moved different programmes keep both moves, and neither writes the other's
   order over. Those never placed stand first; they get numbers in the order they are seen, once, when something is put
   among them. When the room between two neighbours runs out the group is numbered again. */
const planNum=v=>typeof v==='number'&&isFinite(v);
function planOrdPut(map,ids,id,at){
  at=clamp(at,0,ids.length);
  let k=0; while(k<ids.length&&!planNum(map[ids[k]]))k++;
  const first=k<ids.length?map[ids[k]]:k;
  for(let i=0;i<k;i++)map[ids[i]]=first-(k-i);
  const lo=at>0?map[ids[at-1]]:null, hi=at<ids.length?map[ids[at]]:null;
  const v=lo===null?(hi===null?0:hi-1):hi===null?lo+1:(lo+hi)/2;
  if((lo===null||v>lo)&&(hi===null||v<hi)){map[id]=v;return}
  ids.slice(0,at).concat([id],ids.slice(at)).forEach((x,i)=>{map[x]=i});
}

/* Put a programme into a folder, or take it out ('' / null). Nothing else
   about the programme changes: not whether it is on, not where it stands in
   its block. One that had a place of its own goes to the end of the new
   folder; one never placed stands first there, like any new one. */
function planMove(m,folderId){
  if(!m)return false;
  const id=folderId&&planFolderById(folderId)?folderId:'';
  if(planFolderOf(m)===id)return false;
  if(planNum(plansRead().pord[m.id]))return planPut(m.id,id);
  plansEdit().in[m.id]=id;
  return save();
}

/* Several entries, programmes or workouts, into one folder at once (the "add existing" list). */
function planMoveMany(ids,folderId){
  const fid=folderId&&planFolderById(folderId)?folderId:''; let n=0;
  (ids||[]).forEach(id=>{if(planInFolder(id)!==fid&&planPut(id,fid))n++});
  return n;
}
/* ---------- what stands on the screen ----------
   One entry of the list: {id, m} a programme, or {id, w} a workout done without a plan, w from freeWorkouts().
   Its key is what it is made of, as freeWorkouts() tells one from another, short enough to be a key of a map. */
function planFreeId(ex){
  let h=5381; const k=ex.slice().sort().join('|'); for(let i=0;i<k.length;i++)h=((h*33)^k.charCodeAt(i))>>>0;
  return'w:'+ex.length+':'+h.toString(36);
}
const planInFolder=id=>planFolderOf({id:id});
/* {folders:[{folder, items}], loose:[…], free:[…]}: every folder with what is in it, the programmes in none, the
   workouts in none. Archived programmes are not here (planList().archived). By the lifter's choice (planSort):
     manual   the order set by hand (pord). One never placed stands before those that were, as the list stood before
              places were kept: the one that is on, then planList()'s order; so nothing moved for anybody
     recent   by the last day trained, the one that is on first
     name     by name
   The last two are ways of looking: the order set by hand stays as it is under them.
   `nameOf` is the name as the screen shows it, when that differs from the one stored: "by name" has to mean the name
   that is read. */
function planShelves(nameOf,by_){
  const L=planList(), P=plansRead(), sort=by_||planSort(), nm=typeof nameOf==='function'?nameOf:(m=>m.name);
  let all=(L.active?[L.active]:[]).concat(L.rest).map(m=>({id:m.id,m:m,day:planLastUsed(m)}))
    .concat(freeWorkouts().map(w=>({id:planFreeId(w.ex),w:w,day:w.s.date})));
  all.forEach((x,i)=>{x.i=i});
  if(sort==='recent')all.sort((a,b)=>(b.m&&b.m.active?1:0)-(a.m&&a.m.active?1:0)||(a.day<b.day?1:a.day>b.day?-1:a.i-b.i));
  else if(sort==='name')all.sort((a,b)=>String(nm(a.m||a.w)).localeCompare(String(nm(b.m||b.w)))||(a.id<b.id?-1:1));
  else all.sort((a,b)=>{
    const x=P.pord[a.id], y=P.pord[b.id], p=planNum(x), q=planNum(y);
    return p!==q?(p?1:-1):p&&x!==y?x-y:a.i-b.i;
  });
  const by={}, loose=[], free=[];
  all.forEach(x=>{const f=planInFolder(x.id);(f?(by[f]=by[f]||[]):x.m?loose:free).push(x)});
  return{folders:planFolders().map(f=>({folder:f,items:by[f.id]||[]})),loose:loose,free:free};
}
/* The programmes alone, the loose ones last: [{folder|null, plans:[meso…]}]. */
function planGroups(nameOf){
  const S=planShelves(nameOf&&(x=>x.s?'':nameOf(x))), only=L=>L.filter(x=>x.m).map(x=>x.m);
  return S.folders.map(g=>({folder:g.folder,plans:only(g.items)})).concat([{folder:null,plans:only(S.loose)}]);
}
/* The ids an entry stands among: its folder's, or the loose ones of its own kind, in the order set by hand,
   whichever way they are looked at now. */
function planPeers(id,fid){
  const S=planShelves(null,'manual'), g=fid&&S.folders.find(x=>x.folder.id===fid);
  return(g?g.items:/^w:/.test(id)?S.free:S.loose).map(x=>x.id);
}
/* Where an entry stands: {folder, at, of}. */
function planSpot(id){
  const fid=planInFolder(id), L=planPeers(id,fid);
  return{folder:fid,at:L.indexOf(id),of:L.length};
}
/* Put an entry into a folder ('' for none) at a place among the others there; no place is the end. Nothing else about
   it changes: not whether it is on, not where it stands in its block. */
function planPut(id,folderId,at){
  const fid=folderId&&planFolderById(folderId)?folderId:'', ids=planPeers(id,fid).filter(x=>x!==id), P=plansEdit();
  if(planInFolder(id)!==fid)P.in[id]=fid;
  planOrdPut(P.pord,ids,id,at==null?ids.length:at);
  return save();
}
