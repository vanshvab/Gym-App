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
     pcolor, picon, pnote, pgoal {<plan id>: …}  a programme's colour (a name or
                                          the person's own '#db4f95'), icon, the
                                          lifter's own line about it, its goal
     fpic   {<folder id>: 'f-ghost'}      its picture (PLAN_PICS), '' = the plain
                                          folder
     pgym   {<plan id>: '<gym id>'}       the gym it is for, '' = any gym
     lname  {<label id>: 'Strength'}      a label; '' = deleted
     lcolor, lord {<label id>: …}         its colour and its place
     plab   {'<plan id>:<label id>': true|false}  the programme wears it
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
const PLANS_MAPS=['fname','ford','fshut','fcolor','ficon','in','pcolor','picon','pnote','pgoal',
  'fpic','pgym','lname','lcolor','lord','plab'];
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
/* A programme's colour: one of the names picked before 27 Dec, or any colour of the person's own (Ivan: «людина може
   тиснути будь-яку частину і брати свій колір»), kept as '#rrggbb' in small letters. Folders and labels keep to the names. */
const planHueOk=c=>/^#[0-9a-f]{6}$/.test(c)?c:planColorOk(c);
/* The pictures a folder can have (img/plans/<id>.webp), in the order they are offered: folders with something inside,
   then things on their own. The first is what a folder has until another is chosen, and what an unknown id shows. */
const PLAN_PICS=['f-plain','f-ghost','f-eyes','f-arm','f-cool','f-tired','f-cactus','f-robot','f-flag','f-heart','f-avocado','f-egg','f-brain','f-sleep','f-spring','f-astro','f-rocket','f-ufo','f-knight','f-cup','f-peak','f-volcano','f-storm','f-sun','f-flower','f-gems','f-thumb','f-scope','f-shoe','f-mat','f-plate'];
/* The calm ones: no faces, no jokes (Ivan, 24 Dec: serious folders for serious people). */
const PLAN_PICS_CALM=['f-band','f-tabs','f-watch','f-chart','f-lock','f-list','f-month','f-pen','f-chess','f-sand','f-compass','f-key','f-roll','f-medal','f-pulse','f-seal','f-wrist'];
const PLAN_PICS_ICON=['flame','bolt','target','crown','battery','wink','alarm','coffee','donut','icecream','mushroom','socks','toaster','hat','ring','dice','pad','tape','vinyl','disco','planet','anchor','snow'];
/* The things a programme can wear, and only a programme: a folder is offered folders (Ivan, 27 Dec: «вони не повинні бути
   доступні тоді на папки»). A folder that already had a thing keeps it. The first three are drawn elsewhere in img/. */
const PLAN_THINGS=['dumbbell','plates','stack'].concat(PLAN_PICS_ICON);
/* What was picked from the old line icons stays stored as it was: these have a thing of the same meaning and are drawn
   as it, the rest are still drawn as the line icon. */
const PLAN_ICON_NOW={barbell:'dumbbell',flash:'bolt',weight:'plates',timer:'alarm'};
const planIconOk=i=>PLAN_ICONS.indexOf(i)>=0||PLAN_THINGS.indexOf(i)>=0?i:'';
const planFolderIconOk=i=>PLAN_ICONS.indexOf(i)>=0?i:'';
const planThing=i=>PLAN_THINGS.indexOf(i)>=0?i:Object.prototype.hasOwnProperty.call(PLAN_ICON_NOW,i)?PLAN_ICON_NOW[i]:'';
const planPicOk=p=>p!==PLAN_PICS[0]&&PLAN_PICS.concat(PLAN_PICS_CALM,PLAN_PICS_ICON).indexOf(p)>=0?p:'';
/* A name as it is kept: one line, no edge spaces, held to a length a row can
   show. '' when there is nothing left of it. */
function folderNameClean(name){
  return String(name==null?'':name).replace(/\s+/g,' ').trim().slice(0,FOLDER_NAME_MAX);
}

/* The folders in the lifter's order: [{id, name, shut, color, icon, pic}]. Those never put in
   order by hand follow the ordered ones, by name; a tie is settled by id so
   two devices always draw the same list. */
function planFolders(){
  const P=plansRead(), num=v=>typeof v==='number'&&isFinite(v);
  return Object.keys(P.fname).filter(id=>typeof P.fname[id]==='string'&&P.fname[id]!=='')
    .map(id=>({id,name:P.fname[id],shut:P.fshut[id]===true,ord:num(P.ford[id])?P.ford[id]:null,
      color:planColorOk(P.fcolor[id]),icon:planFolderIconOk(P.ficon[id])||'folder',pic:planPicOk(P.fpic[id])}))
    .sort((a,b)=>{
      if((a.ord===null)!==(b.ord===null))return a.ord===null?1:-1;
      if(a.ord!==null&&a.ord!==b.ord)return a.ord-b.ord;
      const n=a.name.localeCompare(b.name);
      return n||(a.id<b.id?-1:a.id>b.id?1:0);
    }).map(f=>({id:f.id,name:f.name,shut:f.shut,color:f.color,icon:f.icon,pic:f.pic}));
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
  if(look){P.fcolor[id]=planColorOk(look.color);P.ficon[id]=planFolderIconOk(look.icon);if(planPicOk(look.pic))P.fpic[id]=planPicOk(look.pic)}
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
/* A folder's colour, icon and picture. Each is a value of its own, so only what is
   given changes. */
function planFolderLook(id,look){
  if(!planFolderById(id)||!look)return false;
  const P=plansEdit(), R=plansRead(); let moved=false;
  if(look.color!==undefined&&planColorOk(look.color)!==planColorOk(R.fcolor[id])){P.fcolor[id]=planColorOk(look.color);moved=true}
  if(look.icon!==undefined&&planFolderIconOk(look.icon)!==planFolderIconOk(R.ficon[id])){P.ficon[id]=planFolderIconOk(look.icon);moved=true}
  if(look.pic!==undefined&&planPicOk(look.pic)!==planPicOk(R.fpic[id])){P.fpic[id]=planPicOk(look.pic);moved=true}
  return moved?save():false;
}
/* A programme's own dress: {color, icon, note, goal}. The icon '' is "none chosen":
   the screen draws its default. The goal is the lifter's own words and may be
   none: the app never fills it in. */
function planLook(m){
  const P=plansRead(), id=m?m.id:'';
  return{color:planHueOk(P.pcolor[id]),icon:planIconOk(P.picon[id]),note:typeof P.pnote[id]==='string'?P.pnote[id]:'',goal:typeof P.pgoal[id]==='string'?P.pgoal[id]:''};
}
const planNoteClean=(t,max)=>String(t==null?'':t).replace(/\s+/g,' ').trim().slice(0,max||PLAN_NOTE_MAX);
/* The note is kept as typed (Ivan, 14 Dec: a warm-up written as a column of 1, 2, 3 points with indents came back as
   one line): \r\n is one newline, blank lines before the text and spaces after it go, nothing inside it is touched.
   The goal stays one line (planNoteClean). */
const planNoteLines=t=>String(t==null?'':t).replace(/\r\n?/g,'\n').replace(/^(?:[ \t]*\n)+/,'').replace(/\s+$/,'').slice(0,PLAN_NOTE_MAX);
function planLookSet(m,look){
  if(!m||!look)return false;
  const P=plansEdit(), was=planLook(m); let moved=false;
  if(look.color!==undefined&&planHueOk(look.color)!==was.color){P.pcolor[m.id]=planHueOk(look.color);moved=true}
  if(look.icon!==undefined&&planIconOk(look.icon)!==was.icon){P.picon[m.id]=planIconOk(look.icon);moved=true}
  if(look.note!==undefined&&planNoteLines(look.note)!==was.note){P.pnote[m.id]=planNoteLines(look.note);moved=true}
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
/* What a delete of a folder takes, kept so that Undo can put it back: its name and which programmes lay in it. */
function planFolderKeep(id){
  const f=planFolderById(id), P=plansRead();
  return f?{id:id,name:P.fname[id],ids:Object.keys(P.in).filter(k=>P.in[k]===id)}:null;
}
function planFolderBack(k){
  if(!k||planFolderById(k.id))return false;
  const P=plansEdit();P.fname[k.id]=k.name;
  k.ids.forEach(x=>{if(!P.in[x])P.in[x]=k.id});   // one moved elsewhere since stays where it was put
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

/* ---------- which gym a programme is for ----------
   The person's own choice when they made one ('' = any gym). Otherwise the gym
   of the last workout done from it. Otherwise null: nothing is known, and it
   stands under "All" only. A gym deleted since is no answer. Read, never kept:
   the choice alone is stored.
     -> {<plan id>: '<gym id>' | ''}   a plan with no answer has no key
   One pass over the sessions for the whole list, not one per programme. */
function planGymMap(){
  const P=plansRead(), live=gymIds(), out={}, last={};
  (ST.sessions||[]).forEach(s=>{
    if(!s||!s.mesoId||!s.gym||live.indexOf(s.gym)<0)return;
    const l=last[s.mesoId], at=s.date+'|'+String(s.started||0).padStart(15,'0');
    if(!l||at>l.at)last[s.mesoId]={at:at,gym:s.gym};
  });
  (ST.mesos||[]).forEach(m=>{
    const c=P.pgym[m.id];
    if(c===''||(typeof c==='string'&&live.indexOf(c)>=0))out[m.id]=c;
    else if(last[m.id])out[m.id]=last[m.id].gym;
  });
  return out;
}
function planGymOf(m){const g=m?planGymMap()[m.id]:undefined;return g===undefined?null:g}
/* gym: an id, or '' for any. */
function planGymSet(m,gym){
  const g=gym&&gymIds().indexOf(gym)>=0?gym:'';
  if(!m||plansRead().pgym[m.id]===g)return false;
  plansEdit().pgym[m.id]=g;
  return save();
}

/* ---------- labels ----------
   Free words the person puts on programmes: any name, a colour or none, as
   many as they like, several on one programme (Ivan, 24 Dec:
   people are not to be limited). A label exists while it has a name, like a folder. */
const planLabelLive=(P,id)=>typeof P.lname[id]==='string'&&P.lname[id]!=='';
/* In the person's order: [{id, name, color}]. */
function planLabels(){
  const P=plansRead(), ord=id=>typeof P.lord[id]==='number'&&isFinite(P.lord[id])?P.lord[id]:Infinity;
  return Object.keys(P.lname).filter(id=>planLabelLive(P,id))
    .map(id=>({id:id,name:P.lname[id],color:planColorOk(P.lcolor[id])}))
    .sort((a,b)=>{const x=ord(a.id), y=ord(b.id);return x!==y?(x<y?-1:1):a.name.localeCompare(b.name)||(a.id<b.id?-1:1)});
}
function planLabelById(id){return planLabels().find(l=>l.id===id)||null}
function planLabelNamed(name){
  const n=folderNameClean(name).toLowerCase();
  return n?(planLabels().find(l=>l.name.toLowerCase()===n)||null):null;
}
/* A new label at the end; the one that already has this name when there is one. */
function planLabelAdd(name,color){
  const n=folderNameClean(name); if(!n)return null;
  const same=planLabelNamed(n); if(same)return same.id;
  const P=plansEdit(), id=uid(), all=planLabels();
  all.forEach((l,i)=>{P.lord[l.id]=i});
  P.lname[id]=n;P.lcolor[id]=planColorOk(color);P.lord[id]=all.length;
  save();
  return id;
}
/* false when nothing changed, or when another label has that name. */
function planLabelEdit(id,o){
  const l=planLabelById(id); if(!l||!o)return false;
  const P=plansEdit(); let moved=false;
  if(o.name!==undefined){
    const n=folderNameClean(o.name), same=planLabelNamed(n);
    if(!n||(same&&same.id!==id))return false;
    if(n!==l.name){P.lname[id]=n;moved=true}
  }
  if(o.color!==undefined&&planColorOk(o.color)!==l.color){P.lcolor[id]=planColorOk(o.color);moved=true}
  return moved?save():false;
}
/* Gone from the list and off every programme; the programmes stay. */
function planLabelDelete(id){
  if(!planLabelById(id))return false;
  const P=plansEdit();
  Object.keys(P.plab).forEach(k=>{if(k.slice(k.lastIndexOf(':')+1)===id&&P.plab[k])P.plab[k]=false});
  P.lname[id]='';
  return save();
}
function planLabelReorder(from,to){
  const all=planLabels();
  if(from<0||from>=all.length||to<0||to>=all.length||from===to)return false;
  all.splice(to,0,all.splice(from,1)[0]);
  const P=plansEdit();
  all.forEach((l,i)=>{P.lord[l.id]=i});
  return save();
}
/* The labels a programme wears, in the person's order. `all` is planLabels()
   when a whole list is drawn, so it is worked out once. */
function planLabelsOf(m,all){
  if(!m)return[];
  const on=plansRead().plab;
  return(all||planLabels()).filter(l=>on[m.id+':'+l.id]===true);
}
/* One label on or off one programme or several: one save. Returns how many changed. */
function planLabelSet(ids,labelId,on){
  if(!planLabelById(labelId))return 0;
  const R=plansRead().plab, P=plansEdit(); let n=0;
  [].concat(ids||[]).forEach(id=>{
    const k=id+':'+labelId;
    if((R[k]===true)!==!!on&&ST.mesos.some(m=>m.id===id)){P.plab[k]=!!on;n++}
  });
  if(n)save();
  return n;
}
/* The labels some programme of `plans` wears, the most used first (a tie keeps
   the person's order): [{id, name, color, n}]. */
function planLabelsUsed(plans){
  const all=planLabels(), on=plansRead().plab;
  return all.map((l,i)=>Object.assign({n:plans.filter(m=>on[m.id+':'+l.id]===true).length,i:i},l))
    .filter(l=>l.n).sort((a,b)=>b.n-a.n||a.i-b.i).map(l=>({id:l.id,name:l.name,color:l.color,n:l.n}));
}
/* A copy, or the same days started over, keeps the gym chosen and the labels. */
function planTagsCopy(from,to){
  if(!from||!to)return false;
  const R=plansRead(), P=plansEdit(); let n=0;
  if(typeof R.pgym[from.id]==='string'){P.pgym[to.id]=R.pgym[from.id];n++}
  planLabelsOf(from).forEach(l=>{P.plab[to.id+':'+l.id]=true;n++});
  return n?save():false;
}

/* ---------- the filter of the list ----------
   gym '' = every gym; labels [] = any. The gym AND any one of the labels. A
   programme for any gym answers to each of them. */
function planFilterOf(gym,labels){
  const g=gym?planGymMap():null, on=plansRead().plab, ls=labels||[];
  return m=>(!g||g[m.id]===gym||g[m.id]==='')&&(!ls.length||ls.some(id=>on[m.id+':'+id]===true));
}
