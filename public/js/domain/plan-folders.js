/* OVERHUMAN — folders for the lifter's programmes.
   Layer rule: files under domain/ never touch the DOM.

   A folder holds programmes the way a folder in Hevy holds routines: made,
   renamed, put in order, folded shut, and deleted without anything in it
   being lost. A programme is in one folder or in none.

   HOW IT IS STORED, AND WHY NOT AS A LIST OF FOLDER RECORDS.
   Four flat maps under ST.plans, every value plain:

     fname  {<folder id>: 'Cut 2027'}     '' = the folder was deleted
     ford   {<folder id>: 2}              its place among the folders
     fshut  {<folder id>: true|false}     folded shut
     fcolor {<folder id>: 'blue'}         its colour, '' = none (PLAN_COLORS)
     ficon  {<folder id>: 'flame'}        its icon, '' = the folder (PLAN_ICONS)
     in     {<plan id>:   '<folder id>'}  '' = in no folder
     pcolor, picon, pnote {<plan id>: …}  a programme's colour, icon and the
                                          lifter's own line about it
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

const FOLDER_NAME_MAX=40, PLAN_NOTE_MAX=600;
/* The small set a folder or a programme can be dressed in. Colours are names,
   not values: what 'blue' looks like is the theme's business (index.html,
   .pltile). Icons are the app's own line icons (ui/icons.js) — no emoji: they
   draw differently on every phone and break the one-weight look. */
const PLAN_COLORS=['','red','orange','amber','green','teal','blue','violet','pink'];
const PLAN_ICONS=['folder','barbell','flame','flash','heart','star','target','calendar','trendUp','weight','person','timer'];
const PLAN_SORTS=['manual','recent','name'];
const PLANS_MAPS=['fname','ford','fshut','fcolor','ficon','in','pcolor','picon','pnote'];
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
  const P=plansEdit(), id=uid(), all=planFolders();
  if(look){P.fcolor[id]=planColorOk(look.color);P.ficon[id]=planIconOk(look.icon)}
  /* The whole list gets numbers, so "at the end" holds whatever order the
     others were in before. */
  all.forEach((f,i)=>{P.ford[f.id]=i});
  P.fname[id]=n;P.ford[id]=all.length;P.fshut[id]=false;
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
/* A programme's own dress: {color, icon, note}. The icon '' is "none chosen":
   the screen draws its default. */
function planLook(m){
  const P=plansRead(), id=m?m.id:'';
  return{color:planColorOk(P.pcolor[id]),icon:planIconOk(P.picon[id]),note:typeof P.pnote[id]==='string'?P.pnote[id]:''};
}
/* A note is kept as typed (Ivan, 14 Dec: his warm-up's lines and indents turned into one line): \r\n is one newline,
   blank lines before the text and spaces after it go, nothing inside it is touched. */
const planNoteClean=t=>String(t==null?'':t).replace(/\r\n?/g,'\n').replace(/^(?:[ \t]*\n)+/,'').replace(/\s+$/,'').slice(0,PLAN_NOTE_MAX);
function planLookSet(m,look){
  if(!m||!look)return false;
  const P=plansEdit(), was=planLook(m); let moved=false;
  if(look.color!==undefined&&planColorOk(look.color)!==was.color){P.pcolor[m.id]=planColorOk(look.color);moved=true}
  if(look.icon!==undefined&&planIconOk(look.icon)!==was.icon){P.picon[m.id]=planIconOk(look.icon);moved=true}
  if(look.note!==undefined&&planNoteClean(look.note)!==was.note){P.pnote[m.id]=planNoteClean(look.note);moved=true}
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
  const all=planFolders();
  if(from<0||from>=all.length||to<0||to>=all.length||from===to)return false;
  all.splice(to,0,all.splice(from,1)[0]);
  const P=plansEdit();
  all.forEach((f,i)=>{P.ford[f.id]=i});
  return save();
}
/* Put a programme into a folder, or take it out ('' / null). Nothing else
   about the programme changes: not whether it is on, not where it stands in
   its block. */
function planMove(m,folderId){
  if(!m)return false;
  const id=folderId&&planFolderById(folderId)?folderId:'';
  if(planFolderOf(m)===id)return false;
  plansEdit().in[m.id]=id;
  return save();
}

/* Several programmes into one folder at once (the "add existing" list). */
function planMoveMany(ids,folderId){
  const fid=folderId&&planFolderById(folderId)?folderId:''; let n=0;
  const P=plansEdit();
  (ids||[]).forEach(id=>{const m=ST.mesos.find(x=>x.id===id);if(m&&planFolderOf(m)!==fid){P.in[m.id]=fid;n++}});
  if(n)save();
  return n;
}
/* Put a programme into a folder AT a place: before the programme `beforeId`
   of that folder, or at its end. One gesture — a drag from one folder into
   another — is one call. The place is kept in the one order line (m.ord) all
   programmes not on share; the programme that is on always stands first in
   its folder, so only its folder changes. */
function planPlace(m,folderId,beforeId){
  if(!m)return false;
  const fid=folderId&&planFolderById(folderId)?folderId:'';
  plansEdit().in[m.id]=fid;
  if(!m.active&&!m.archived){
    const rest=planList().rest.filter(x=>x!==m);
    let at=beforeId?rest.findIndex(x=>x.id===beforeId):-1;
    /* "before the one that is on" is the top of that folder */
    const top=ST.mesos.find(x=>x.id===beforeId&&x.active);
    if(at<0&&top)at=rest.findIndex(x=>planFolderOf(x)===fid);
    if(at<0){
      /* the end of that folder: after its last programme in the line */
      at=rest.length;
      for(let i=rest.length-1;i>=0;i--)if(planFolderOf(rest[i])===fid){at=i+1;break}
    }
    rest.splice(at,0,m);
    rest.forEach((x,i)=>{x.ord=i});
  }
  return save();
}

/* The list as the screen draws it: every folder with its programmes, then the
   programmes in no folder. Archived programmes are not here
   (planList().archived).
     [{folder:{id,name,shut,color,icon}|null, plans:[meso…]}]
   The loose group is always last and always present, even when empty.
   Inside each, by the lifter's choice (planSort):
     manual   the one that is on first, the rest in planList()'s order — the
              lifter's own, set by dragging
     recent   the one that is on first, then by the last day trained
     name     by name, the one that is on wherever its name puts it
   `nameOf` is the name as the screen shows it, when that differs from the
   one stored: a library programme's name is kept in one language and drawn
   in the reader's, and "by name" has to mean the name that is read. */
function planGroups(nameOf){
  const L=planList(), sort=planSort(), by={}, nm=typeof nameOf==='function'?nameOf:(m=>m.name);
  let all=(L.active?[L.active]:[]).concat(L.rest);
  if(sort==='recent')all=(L.active?[L.active]:[]).concat(L.rest.slice().sort((a,b)=>{
    const x=planLastUsed(a), y=planLastUsed(b);return x<y?1:x>y?-1:String(nm(a)).localeCompare(String(nm(b)))}));
  if(sort==='name')all=all.slice().sort((a,b)=>String(nm(a)).localeCompare(String(nm(b)))||(a.id<b.id?-1:1));
  all.forEach(m=>{const f=planFolderOf(m);(by[f]=by[f]||[]).push(m)});
  return planFolders().map(f=>({folder:f,plans:by[f.id]||[]})).concat([{folder:null,plans:by['']||[]}]);
}
/* The lifter's own order inside one folder (or among the loose ones). The
   order is one line across every programme not on, so the whole line is
   renumbered with this group's new order in its place. */
function planReorderIn(folderId,from,to){
  const fid=folderId||'', rest=planList().rest, mine=rest.filter(m=>planFolderOf(m)===fid);
  if(from<0||from>=mine.length||to<0||to>=mine.length)return false;
  mine.splice(to,0,mine.splice(from,1)[0]);
  let k=0;
  rest.map(m=>planFolderOf(m)===fid?mine[k++]:m).forEach((m,i)=>{m.ord=i});
  return save();
}
