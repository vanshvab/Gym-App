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
     in     {<plan id>:   '<folder id>'}  '' = in no folder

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

const FOLDER_NAME_MAX=40;
const plansMap=x=>(x&&typeof x==='object'&&!Array.isArray(x))?x:{};
function plansRead(){
  const p=plansMap(ST.plans);
  return{fname:plansMap(p.fname),ford:plansMap(p.ford),fshut:plansMap(p.fshut),in:plansMap(p.in)};
}
function plansEdit(){
  if(!ST.plans||typeof ST.plans!=='object'||Array.isArray(ST.plans))ST.plans={};
  const p=ST.plans;
  ['fname','ford','fshut','in'].forEach(k=>{if(!p[k]||typeof p[k]!=='object'||Array.isArray(p[k]))p[k]={}});
  return p;
}
/* A name as it is kept: one line, no edge spaces, held to a length a row can
   show. '' when there is nothing left of it. */
function folderNameClean(name){
  return String(name==null?'':name).replace(/\s+/g,' ').trim().slice(0,FOLDER_NAME_MAX);
}

/* The folders in the lifter's order: [{id, name, shut}]. Those never put in
   order by hand follow the ordered ones, by name; a tie is settled by id so
   two devices always draw the same list. */
function planFolders(){
  const P=plansRead(), num=v=>typeof v==='number'&&isFinite(v);
  return Object.keys(P.fname).filter(id=>typeof P.fname[id]==='string'&&P.fname[id]!=='')
    .map(id=>({id,name:P.fname[id],shut:P.fshut[id]===true,ord:num(P.ford[id])?P.ford[id]:null}))
    .sort((a,b)=>{
      if((a.ord===null)!==(b.ord===null))return a.ord===null?1:-1;
      if(a.ord!==null&&a.ord!==b.ord)return a.ord-b.ord;
      const n=a.name.localeCompare(b.name);
      return n||(a.id<b.id?-1:a.id>b.id?1:0);
    }).map(f=>({id:f.id,name:f.name,shut:f.shut}));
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
function planFolderAdd(name){
  const n=folderNameClean(name); if(!n)return null;
  const P=plansEdit(), id=uid(), all=planFolders();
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

/* The list as the screen draws it: every folder with its programmes, then the
   programmes in no folder. Inside each, the one that is on first and the rest
   in planList()'s order. Archived programmes are not here (planList().archived).
     [{folder:{id,name,shut}|null, plans:[meso…]}]
   The loose group is always last and always present, even when empty. */
function planGroups(){
  const L=planList(), all=(L.active?[L.active]:[]).concat(L.rest), by={};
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
