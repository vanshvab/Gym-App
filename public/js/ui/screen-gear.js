/* OVERHUMAN — gear: how far each bike, pair of shoes and board has gone, and when to check it (domain/gear.js)

   Ivan, 24 Dec: «слідкувати за одометром. Щоб все було професійно». The look, the order of the screens and the way in
   (Sport, Manage, Gear) have his yes of the same day; every category of a new thing stands on the screen at once, a new
   bike is offered its usual parts in one tap, and footwear has a row of its own on a workout.

     gear       everything in use as pictures, the nearest care under each and what is due first; a chip per group
     gearItem   one thing: its odometer, parts and care by how soon they are due, defaults, workouts
     gearEdit   a new thing (no id: its kind, then its name), or its settings
     gearKit    the usual parts of a new bike, ticked
     gearPart   a new part on a thing {g} (its kind, then its name), or a part's name and start {id}
     gearSwap   a part replaced: the old one to history, the new one from zero
     gearRem    a kind of care or a reminder {of}, or its settings {id}
     gearOld    past workouts given to a thing, many at once
     gearFile   the names bikes and shoes have in imported files
     gearOut    what is taken off, and the retired
     gearWas    the parts a thing had before
     gearAll    every workout of a thing

   30 Dec, Ivan: «Простіше, стильовіше, легше для сприйняття але без втрати функцій», his yes to the pictures of that day: a list
   says one thing per row, and what explains it stands one tap away, in the part's sheet and under the odometer.

   No figure is kept: each is added up by the domain as the screen is drawn. In a part's sheet, a reminder's form and under a
   thing stands in grey what such a thing usually gives (GEAR_USUAL, sources S741), and its reminder offers the low end with one tap; nothing is
   filled in by itself, and the app never says a thing is worn or safe. A photo stays on the phone it was taken on; the record says only that there is one.

   GEAR_OPEN: on since Ivan's yes of 29 Dec to opening gear («Да, відкриваємо, звісно») and to its privacy paragraph («Так, можна
   публікувати»). Off means no row, no route, nothing on a workout. */
let GEAR_OPEN=true;              // let: a test may close it to see that nothing shows; nothing in the app writes it

const GR_KIND={bike:'gear.kBike',trainer:'gear.kTrainer',runshoes:'gear.kRun',hikeshoes:'gear.kHike',snowboard:'gear.kBoard',ski:'gear.kSki',bikeshoes:'gear.kBikeShoe',snowboots:'gear.kSnowBoot',other:'gear.kOther'};
const GR_PART={chain:'gear.pChain',crank:'gear.pCrank',derailleur:'gear.pDerail',cassette:'gear.pCassette',chainring:'gear.pRing',groupset:'gear.pGroup',drive:'gear.pDrive',pads:'gear.pPads',tyre:'gear.pTyre',cable:'gear.pCable',
  fork:'gear.pFork',saddle:'gear.pSaddle',insole:'gear.pInsole',binding:'gear.pBinding',skin:'gear.pSkin',cleat:'gear.pCleat',other:'gear.pOther'};
const GR_CARE={check:'gear.cCheck',rotate:'gear.cRotate',calib:'gear.cCalib',lube:'gear.cLube',service:'gear.cService',wax:'gear.cWax',edge:'gear.cEdge',proof:'gear.cProof',other:'gear.cOther'};
const GR_IC={bike:'bike',trainer:'bike',runshoes:'run',hikeshoes:'hike',snowboard:'ski',ski:'ski',bikeshoes:'footsteps',snowboots:'footsteps',other:'bag'};
const GR_HUE={bike:'bike',trainer:'bike',runshoes:'run',hikeshoes:'hike',snowboard:'snow',ski:'snow',bikeshoes:'bike',snowboots:'snow'};
const GR_DEF={bike:'gear.defBike',trainer:'gear.defTrainer',bikeshoes:'gear.defShoe',runshoes:'gear.defRun',hikeshoes:'gear.defHike',snowboard:'gear.defBoard',ski:'gear.defSki',snowboots:'gear.defSki'};
const GR_SNOW={snowboard:1,ski:1,snowboots:1};
const GR_OF={km:'gear.ofKm',h:'gear.ofH',n:'gear.ofN',days:'gear.ofDays',cal:'gear.ofDays'};
const GR_OVER={km:'gear.overKm',h:'gear.overH',n:'gear.overN',days:'gear.overDays',cal:'gear.overDays'};
const GR_MEAS={km:'gear.mKm',h:'gear.mH',n:'gear.mN',days:'gear.mDays',cal:'gear.mCal'};
const GR_EVERY={km:'gear.everyKm',h:'gear.everyH',n:'gear.everyN',days:'gear.everyDays',cal:'gear.everyDays'};
const GR_NAME_MAX=40, GR_PAGE=100;

/* ---------- small parts ---------- */
/* The footwear is the drawing the walking warm-up already has (EX_ICON, ui/icons.js), in the line of the other icons. */
const grIcon=(k,size)=>ICON[k]?icon(k,size):'<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+EX_ICON[k]+'</svg>';
const grTop=()=>NAV.length?NAV[NAV.length-1]:null;
const grP=()=>{const e=grTop();if(!e.params)e.params={};return e.params};
const grJs=(fn,...a)=>fn+'('+a.map(x=>typeof x==='number'?x:"'"+String(x).replace(/[^\w|:.-]/g,'')+"'").join(',')+')';
const grGo=(scr,o)=>"go('"+scr+"',{"+Object.keys(o||{}).map(k=>k+":'"+safeId(o[k])+"'").join(',')+'})';
const grLabel=x=>[x.brand,x.name].filter(Boolean).join(' ')||t((x.k==='thing'?GR_KIND:x.k==='part'?GR_PART:GR_CARE)[x.kind]||'gear.kOther');
const grSport=k=>tr((ACT[k]||ACT.other).n);
/* A figure in the measure it is counted in: whole days and times, distance to a tenth while it is short. */
const grN=(v,m)=>m==='km'?(v<100?Math.round(v*10)/10:Math.round(v)):m==='h'?(v<10?Math.round(v*10)/10:Math.round(v)):Math.round(v);
const grSay=(v,m)=>m==='km'?t('gear.km',{v:fmtNum(grN(v,m))}):m==='h'?t('gear.h',{v:fmtNum(grN(v,m))}):m==='n'?t('gear.timesN',{n:grN(v,m)}):t('gear.daysN',{n:grN(v,m)});
/* What a thing is counted in first: days on snow, distance, or hours where there is no distance. */
const grMain=(kind,u)=>GR_SNOW[kind]?'days':kind==='trainer'?'h':u.km>0||kind!=='other'?'km':'h';
const grBig=(v,m)=>'<span class="gr-v">'+actFig(grSay(v,m))+'</span>';
const grBar=(f,due)=>'<span class="cal-tr'+(due?' gr-over':'')+'" aria-hidden="true"><i style="width:'+Math.min(100,Math.max(0,f*100)).toFixed(1)+'%"></i></span>';
const grDueTag=()=>'<span class="gr-due">'+icon('bell',14)+esc(t('gear.due'))+'</span>';
const grHue=x=>x&&GR_HUE[x.kind]||'';
/* The drawing of each kind (img/gear, 29 Dec, its style approved on the bike tile: «Воно окей виглядає»), «other» a crate
   and a bolt. The person's own photo of the thing lies over the drawing. */
const GR_ART={thing:['bike','trainer','runshoes','hikeshoes','bikeshoes','snowboard','ski','snowboots','other'],
  part:['chain','cassette','chainring','crank','derailleur','groupset','drive','pads','tyre','cable','fork','saddle','insole','cleat','binding','skin','other']};
/* Gear itself, a bag (29 Dec, Ivan: «Да, іконки окей»), on its row in More and on a sport's page. */
const grGearPic=()=>'<span class="k-ic gr-pic" aria-hidden="true"><img class="gr-art" src="img/gear/gear.webp" alt=""></span>';
const grArt=x=>x&&(GR_ART[x.k==='part'?'part':'thing']||[]).indexOf(x.kind)>=0?'<img class="gr-art" src="img/gear/'+(x.k==='part'?'part-':'')+x.kind+'.webp" alt="">':'';
const grPic=(x,big)=>{const a=grArt(x);return'<span class="k-ic gr-pic'+(big?' gr-big':'')+'"'+(grHue(x)&&!a?sportAttr(grHue(x)):'')+' aria-hidden="true">'+(a||grIcon(GR_IC[x.kind]||'other',big?28:20))+(x.pic?'<img data-photo="gear-'+safeId(x.id)+'" alt="">':'')+'</span>'};
const grPartPic=p=>grArt(p)?grPic(p):'';
/* A kind to choose, before any thing of it exists: its drawing, or the app's tag for «something else». */
const grKindPic=(kind,part)=>'<span class="gr-kp" aria-hidden="true">'+grArt({k:part?'part':'thing',kind:kind})+'</span>';
const grSec=(k,html,note)=>'<div class="k-group"><div class="sectitle">'+esc(t(k))+'</div>'+html+(note?'<p class="gr-nt">'+esc(note)+'</p>':'')+'</div>';
const grScr=(hue,o,blocks)=>'<div class="gr">'+uiScreen(Object.assign({},o,{body:hue?sportIn(hue,uiBlocks(blocks)):uiBlocks(blocks)}))+'</div>';
const grGone=()=>grScr('',{title:t('gear.title')},['<div class="card"><p class="sm muted">'+esc(t('gear.gone'))+'</p></div>']);
const grIcBtn=(ic,label,js)=>'<button type="button" class="iconbtn" aria-label="'+uiAttr(label)+'" onclick="'+uiAttr(js)+'">'+icon(ic,20)+'</button>';
const grTick=on=>'<span class="gr-tick'+(on?' on':'')+'" aria-hidden="true">'+(on?icon('check',16):'')+'</span>';
const grDay=w=>dateY(w.slice(0,10));
/* The usual range and the check that decides (domain GEAR_USUAL), in words: '' where nothing sourced is known. */
const GR_U={km:'gear.uKm',days:'gear.uDays',chains:'gear.uChains',cassettes:'gear.uCassettes',season:'gear.uSeason'};
const GR_TIP={Shoe:'gear.uShoe',Boot:'gear.uBoot',Chain:'gear.uChain',Cassette:'gear.uCassette',Ring:'gear.uRing',Tyre:'gear.uTyre',Pads:'gear.uPads',Cleat:'gear.uCleat',
  Wax:'gear.uWax',Edge:'gear.uEdge',Tune:'gear.uTune',Calib:'gear.uCalib'};
function grUsualSay(u){
  if(!u)return'';
  const r=u.mix?t('gear.uMix',{lo:fmtNum(u.lo),hi:fmtNum(u.hi),k:u.mix.hard,n:u.mix.n}):u.alt?t('gear.uKm2',{lo:fmtNum(u.lo),hi:fmtNum(u.hi),lo2:fmtNum(u.alt.lo),hi2:fmtNum(u.alt.hi)}):u.m?t(GR_U[u.m],{lo:fmtNum(u.lo),hi:fmtNum(u.hi)}):'', tip=GR_TIP[u.tip]?t(GR_TIP[u.tip]):'';
  return r&&tip?r+' · '+tip:r||tip;
}
/* The same in a part's sheet: the range on a line of its own, then what bends it and the check that decides. */
function grUsualTip(u){
  if(!u)return'';
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1), stop=s=>/[.!?]$/.test(s)?s:s+'.', tip=GR_TIP[u.tip]?t(GR_TIP[u.tip]):'';
  const head=u.m?t(GR_U[u.m],{lo:fmtNum(u.lo),hi:fmtNum(u.hi)}):'', by=u.mix?t('gear.uMixS',{k:u.mix.hard,n:u.mix.n}):u.alt?t('gear.uMud',{lo:fmtNum(u.alt.lo),hi:fmtNum(u.alt.hi)}):'';
  const rest=[by,tip].filter(Boolean).map(x=>esc(stop(cap(x)))).join(' ');
  return head||rest?'<div class="gr-tip">'+(head?'<b>'+esc(head)+'</b>':'')+(rest?'<p>'+rest+'</p>':'')+'</div>':'';
}
/* A change that can be taken back from the island: `back` puts it as it was. */
/* Finished: back to the screen the part's sheet stood on, not to the sheet itself (Back without saving returns to it). */
function grDone(){const e=NAV[NAV.length-1];if(e)e.from=null;navBack()}
const grToast=(msg,back)=>toast(msg,{kind:'ok',action:back?{label:t('gear.undo'),fn(){back();render()}}:undefined});
/* Records put back the way they were, as a newer decision, so the other device follows too. */
const grRestore=l=>gearPut(l.map(x=>Object.assign({},x)));

/* Where a reminder stands: the line under a name, and how full its bar is. */
function grStand(c,tail){
  if(!c||!c.every||c.used==null)return{sub:'',f:null,due:false};
  const p={n:c.due?grN(c.used,c.every.m):c.every.v,v:fmtNum(grN(c.used,c.every.m)),m:fmtNum(c.every.v)};
  return{sub:esc(t(c.due?GR_OVER[c.every.m]:GR_OF[c.every.m],p))+(tail?' · '+esc(tail):''),f:c.used/c.every.v,due:c.due};
}

/* ---------- the way in, and the list ---------- */
/* The row under Calendar in Manage. */
function gearRow(sc){
  if(!GEAR_OPEN)return'';
  const due=gearDue().length, type={bike:'bike',run:'run'}[sc], d=type?gearDefault(type):null, loose=due||!gearThings().length?0:grLoose().length;
  return uiRow({cls:'gr-in',pic:grGearPic(),raw:true,label:esc(t('gear.title')),sub:esc(due?t('gear.rowDue',{n:due}):loose?t('gear.noGearN',{n:loose}):d?t('gear.rowDef',{name:grLabel(d)}):t('gear.rowSub')),chev:true,onclick:loose&&!due?"go('gearOld')":"go('gear')"});
}
/* The row in More: all the gear in one place, by kind (Ivan, 29 Dec: «загальний gears повинен бути в іншому»). */
function gearMoreRow(){
  if(!GEAR_OPEN)return'';
  const due=gearDue().length, n=gearThings().length;
  return uiBlocks([uiList([uiRow({cls:'gr-more',pic:grGearPic(),raw:true,label:esc(t('gear.title')),sub:esc(due?t('gear.rowDue',{n:due}):n?t('gear.things',{n:n}):t('gear.rowSub')),chev:true,onclick:"go('gear')"})])]);
}
/* What the thing is taken for by default, in words: '' when for nothing. */
function grDefSay(x){
  const l=x.sports.filter(s=>{const d=gearDefault(s,gearSlot(x));return d&&d.id===x.id});
  return!l.length?'':GR_DEF[x.kind]&&l[0]===x.sports[0]?t(GR_DEF[x.kind]):t('gear.defSome',{list:l.map(grSport).join(', ')});
}
const grCap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function grThingRow(x){
  const u=gearUsed(x.id), m=grMain(x.kind,u);
  return uiRow({pic:grPic(x),raw:true,label:'<span translate="no">'+esc(grLabel(x))+'</span>',sub:esc(x.out?t('gear.retiredOn',{date:grDay(x.out)}):grCap(grDefSay(x))||t(GR_KIND[x.kind])),end:grBig(u[m],m),chev:true,onclick:grGo('gearItem',{id:x.id})});
}
/* Workouts no thing was chosen for and no file names one: of the kinds of sport this thing is for, or any thing in use. */
function grLoose(x){
  const l=x?[x]:gearThings(), want={'':{},foot:{}}; l.forEach(y=>y.sports.forEach(s=>{want[gearSlot(y)][s]=1}));
  return gearRides().filter(r=>x&&gearSlot(x)?want.foot[r.type]&&!r.foot&&r.footHow==='':want[''][r.type]&&!r.g&&r.how==='');
}
/* Every reminder of a thing and of what is mounted on it, the one nearest its number first. */
const grNear=x=>[x.id].concat(gearParts(x.id).now.map(y=>y.id)).reduce((l,id)=>l.concat(gearCare(id).filter(c=>c.every&&c.used!=null)),[]).sort((a,b)=>b.used/b.every.v-a.used/a.every.v);
/* What a reminder is about, short: the part, or the care. */
function grCareName(c){const of=gearGet(c.of);return of&&of.k==='part'?grPartName(of):c.kind==='check'?t('gear.checkN'):grLabel(Object.assign({k:'care'},c))}
/* A part by its kind; by its own name where the kind does not tell it from another on the same thing. */
function grPartName(p){
  const twin=p.kind==='other'||gearParts(gearHost(p)).now.some(y=>y.id!==p.id&&y.kind===p.kind);
  return twin?grLabel(p):t(GR_PART[p.kind]||'gear.pOther');
}
const grLeft=c=>t('gear.left',{v:grSay(c.left,c.every.m)});
const grPhoto=x=>x.pic?'<img data-photo="gear-'+safeId(x.id)+'" alt="">':'';
/* One thing as a picture: its odometer, and under it the nearest care with how full it is. */
function grTile(x){
  const u=gearUsed(x.id), m=grMain(x.kind,u), near=grNear(x), c=near[0], due=near.filter(y=>y.due).length;
  const say=!c?t('gear.noReminds'):due>1?t('gear.dueN',{n:due}):t(c.due?'gear.careDue':'gear.careLeft',{name:grCareName(c),v:grSay(c.left||0,c.every.m)});
  return'<button type="button" class="gr-tile"'+(grHue(x)?sportAttr(grHue(x)):'')+' onclick="'+uiAttr(grGo('gearItem',{id:x.id}))+'" aria-label="'+uiAttr([grLabel(x),grSay(u[m],m),grDefSay(x),say].filter(Boolean).join(', '))+'">'+
    '<span class="gr-main">'+(grDefSay(x)?'<i></i>'+esc(t('gear.main')):'')+'</span><span class="gr-shot">'+grArt(x)+grPhoto(x)+'</span>'+
    '<span class="gr-tn" translate="no">'+esc(grLabel(x))+'</span><span class="gr-tv">'+actFig(grSay(u[m],m))+'</span>'+
    (c?grBar(c.used/c.every.v,c.due):'')+'<span class="gr-ts'+(c&&c.due?' due':'')+'">'+esc(say)+'</span></button>';
}
/* The chip chosen, or all: a group with nothing left in it falls back to all. */
const GR_GKEY=['bike','shoe','snow','other'];
function grGroupNow(T){const v=viewOf('gear.group','all'), i=GR_GKEY.indexOf(v);return i>=0&&T.some(x=>GR_GROUPS[i][1].indexOf(x.kind)>=0)?v:'all'}
function gearGroupSet(v){viewSet('gear.group',v);haptic('tap');render()}
function viewGear(){
  const T=gearThings(), out=gearThings({out:true}), names=grNames(), shelf=gearShelf(), B=[];
  if(!T.length&&!out.length)B.push('<div class="card gr-first"><div class="gr-strip" aria-hidden="true">'+['bike','runshoes','ski','snowboard'].map(k=>grKindPic(k)).join('')+'</div><p class="sm muted">'+esc(t('gear.empty'))+'</p>'+uiBtn(t('gear.add'),"go('gearEdit')",'primary')+'</div>');
  const have=GR_GROUPS.map((g,i)=>[GR_GKEY[i],t(g[0]),g[1]]).filter(g=>T.some(x=>g[2].indexOf(x.kind)>=0)), cur=grGroupNow(T), only=have.find(g=>g[0]===cur);
  if(have.length>1)B.push(uiChips([['all',t('gear.all')]].concat(have),cur,'gearGroupSet'));
  if(T.length)B.push('<div class="gr-tiles">'+T.filter(x=>!only||only[2].indexOf(x.kind)>=0).map(grTile).join('')+'</div>');
  const rest=[], loose=T.length?grLoose().length:0, ask=names.filter(n=>n.g==null).length, off=out.length+shelf.length;
  if(loose)rest.push(uiRow({pic:uiPic('calendar'),raw:true,label:esc(t('gear.loose')),value:fmtNum(loose),chev:true,onclick:"go('gearOld')"}));
  if(names.length)rest.push(uiRow({pic:uiPic('label'),raw:true,label:esc(t('gear.fromFile')),sub:ask?esc(t('gear.fromFileN',{n:ask})):'',chev:true,onclick:"go('gearFile')"}));
  if(off)rest.push(uiRow({pic:uiPic('archive'),raw:true,label:esc(t('gear.offOut')),value:fmtNum(off),chev:true,onclick:"go('gearOut')"}));
  if(rest.length)B.push(uiList(rest));
  return grScr('',{title:t('gear.title'),right:grIcBtn('plus',t('gear.add'),"go('gearEdit')")},B);
}
function viewGearOut(){
  const out=gearThings({out:true}), shelf=gearShelf();
  return grScr('',{title:t('gear.offOut')},out.length||shelf.length?[shelf.length?grSec('gear.shelf',uiList(shelf.map(grPartRow))):'',out.length?grSec('gear.retired',uiList(out.map(grThingRow))):'']
    :['<div class="card"><p class="sm muted">'+esc(t('gear.gone'))+'</p></div>']);
}

/* ---------- one thing ---------- */
const grCells=l=>'<div class="actgrid">'+l.map(c=>'<div><span class="tiny dim">'+esc(t(c[0]))+'</span><b class="num">'+actFig(c[1])+'</b></div>').join('')+'</div>';
function grFigures(x,u){
  const c=GR_SNOW[x.kind]?[['gear.snowDays',fmtNum(u.days)],['gear.time',grSay(u.h,'h')],u.down!=null?['gear.descent',t('gear.m',{v:fmtNum(u.down)})]:['gear.workouts',fmtNum(u.n)]]
    :[u.km>0||x.kind!=='other'?['gear.dist',grSay(u.km,'km')]:null,['gear.time',grSay(u.h,'h')],['gear.workouts',fmtNum(u.n)]].filter(Boolean);
  const b=x.base||{}, m=GR_SNOW[x.kind]?'days':'km', was=b[m]>0?grSay(b[m],m):b.h>0?grSay(b.h,'h'):'';
  const note=[x.out?'':grUsualSay(gearUsual(x)),was?t('gear.before',{v:was}):'',GR_SNOW[x.kind]?u.km>0?t('gear.lifts',{v:grSay(u.km,'km')}):'':u.noKm&&u.km>0?t('gear.noKm',{n:u.noKm}):''].filter(Boolean);
  return'<div class="card fm-card">'+grCells(c)+note.map(s=>'<p class="gr-nt">'+esc(s)+'</p>').join('')+'</div>';
}
/* What the odometer is made of: the figures, what was before the app, what a watch leaves out. A tap on the odometer. */
function gearOdoSheet(id){
  const x=gearGet(id); if(!x||x.k!=='thing')return;
  const from=x.from?t('gear.since',{date:grDay(x.from)}):'';
  sheet('<div class="gr"><h3 translate="no">'+esc(grLabel(x))+'</h3><p class="gr-nt gr-lead">'+esc([t(GR_KIND[x.kind]),from].filter(Boolean).join(' · '))+'</p>'+grFigures(x,gearUsed(id))+
    uiList([uiRow({pic:uiPic('edit'),raw:true,label:esc(t('gear.odoEdit')),onclick:'closeSheet();'+grGo('gearEdit',{id:id})})])+'</div>');
}
/* A part's own reminder is its «check»; the first one, if there are more. */
const grCheck=id=>gearCare(id).find(c=>c.every)||null;
/* One part: what it is, and one figure: how far to its check, or how far it has gone where nobody asked for a reminder. */
function grPartRow(p){
  const host=gearGet(gearHost(p)), c=grCheck(p.id), u=gearUsed(p.id), m=host?grMain(host.kind,u):u.km>0||!u.days?'km':'days';
  const next=host?gearQueue(host.id).filter(y=>y.kind===p.kind):[], on=p.on[p.on.length-1];
  const sub=next.length?t(next.length>1?'gear.nextMore':'gear.nextIs',{name:grLabel(next[0]),n:next.length-1}):!host&&on&&on.to?t('gear.offOn',{date:grDay(on.to)}):'';
  return'<button type="button" class="k-row gr-part" onclick="'+uiAttr(grJs('gearPartSheet',p.id))+'">'+(grPartPic(p)||'')+'<span class="k-main"><span class="gr-l"><span class="k-label">'+esc(host?grPartName(p):grLabel(p))+'</span>'+
    '<em'+(c&&c.due?' class="due"':'')+'>'+esc(c?c.due?t('gear.due'):grLeft(c):grSay(u[m],m))+'</em></span>'+(c?grBar(c.used/c.every.v,c.due):'')+(sub?'<span class="k-sub">'+esc(sub)+'</span>':'')+'</span>'+icon('fwd',14)+'</button>';
}
function grWasRow(p){
  const u=gearUsed(p.id), l=p.on, a=l[0].from, z=l[l.length-1].to||p.out, m=u.km>0||!u.days?'km':'days';
  return uiRow({pic:grPartPic(p)||undefined,raw:true,label:esc(grLabel(p)),sub:esc([a?grDay(a):t('gear.fromStart'),z?grDay(z):''].filter(Boolean).join(' – ')),end:grBig(u[m],m),chev:true,onclick:grJs('gearPartSheet',p.id)});
}
/* A part waiting its turn: its own distance, and the button that puts it on in place of the one of its kind. */
function grQueueRow(p){
  const u=gearUsed(p.id), on=p.on[p.on.length-1], g=gearGet(on.g), cur=g?gearParts(g.id).now.find(y=>y.kind===p.kind):null;
  const sub=esc([grSay(u.km,'km'),on.to&&on.to!==on.from?t('gear.offOn',{date:grDay(on.to)}):''].filter(Boolean).join(' · '));
  return'<div class="k-row gr-care"><button type="button" class="gr-hit" onclick="'+uiAttr(grJs('gearPartSheet',p.id))+'">'+grPartPic(p)+'<span class="k-main"><span class="k-label">'+esc(grLabel(p))+'</span><span class="k-sub">'+sub+'</span></span></button>'+
    '<button type="button" class="k-btn gr-do" aria-label="'+uiAttr(t('gear.putOf',{name:grLabel(p)}))+'" onclick="'+uiAttr(cur?grJs('gearRotateDo',cur.id,p.id):grJs('gearMoveDo',p.id,on.g))+'">'+esc(t('gear.put'))+'</button></div>';
}
function gearRotateDo(id,next){
  const was=[gearGet(id),gearGet(next)].concat(gearAll('care').filter(c=>c.kind==='rotate'&&c.of===gearHost(gearGet(id)||{}))), n=gearGet(next);
  if(!was[0]||!n||!gearRotate(id,next))return;
  haptic('tap');closeSheet();render();grToast(t('gear.rotated',{name:grLabel(n)}),function(){grRestore(was)});
}
/* The row opens the care's settings; the tick beside it says it is done, now. */
function grCareRow(c){
  const name=grLabel(Object.assign({k:'care'},c)), m=c.since.km>0?'km':c.since.days?'days':'h', bar=c.every&&c.used!=null;
  return'<div class="k-row gr-care"><button type="button" class="gr-hit" onclick="'+uiAttr(grGo('gearRem',{id:c.id}))+'"><span class="k-main"><span class="gr-l"><span class="k-label">'+esc(name)+'</span>'+
    '<em'+(c.due?' class="due"':'')+'>'+esc(bar?c.due?t('gear.due'):grLeft(c):grSay(c.since[m],m))+'</em></span>'+(bar?grBar(c.used/c.every.v,c.due):c.last?'<span class="k-sub">'+esc(t('gear.lastOn',{date:grDay(c.last)}))+'</span>':'')+'</span></button>'+
    '<button type="button" class="iconbtn gr-ok" aria-label="'+uiAttr(t('gear.didOf',{name:name}))+'" onclick="'+uiAttr(grJs('gearDid',c.id))+'">'+icon('check',20)+'</button></div>';
}
function gearDid(id){
  const was=gearGet(id); if(!was||!gearCareDone(id))return;
  haptic('tap');closeSheet();render();grToast(t('gear.didToast'),function(){grRestore([was])});
}
/* One switch per kind of sport: whether its new workouts take this thing. */
const GR_TAKE={bike:'gear.takeBike',run:'gear.takeRun',treadmill:'gear.takeMill'};
const grTakeSay=s=>GR_TAKE[s]?t(GR_TAKE[s]):t('gear.takeSport',{sport:grSport(s)});
function grDefRows(x){
  return x.sports.map(function(s){
    const d=gearDefault(s,gearSlot(x)), on=!!d&&d.id===x.id;
    return switchRow(grTakeSay(s),on,"gearDefTap('"+x.id+"','"+s+"')",{sub:d&&!on?t('gear.swOther',{name:d.name}):''});
  }).join('');
}
const gearDefTap=(id,s)=>function(v){
  const x=gearGet(id); if(!x)return;
  gearDefaultSet(s,v==='1'?id:'',null,gearSlot(x)); render();
};
function grRideRow(r,end){
  return uiRow({pic:sportPic(sportOfAct({type:r.type})),raw:true,label:esc(grSport(r.type)),sub:esc([dateY(r.date),r.min?actTime(r.min):''].filter(Boolean).join(' · ')),end:r.km?grBig(r.km,'km'):'',chev:!end,
    onclick:end||(r.sess?"histOpen('"+safeId(r.id)+"')":"actDetail('"+safeId(r.id)+"')")});
}
/* A list with its plus on the title's line; an empty one is a row that adds the first. */
const grPlus=(k,html,label,js)=>'<div class="k-group"><div class="gr-sec"><div class="sectitle">'+esc(t(k))+'</div>'+(js&&html?grIcBtn('plus',t(label),js):'')+'</div>'+(html||uiList([uiRow({pic:uiPic('plus'),raw:true,label:esc(t(label)),onclick:js})]))+'</div>';
/* The parts that have been on it, without one that only ever waited its turn. */
const grWas=id=>gearParts(id).was.filter(y=>y.on.some(o=>o.g===id&&o.from!==o.to));
function viewGearItem(p){
  const x=gearGet(p&&p.id); if(!x||x.k!=='thing')return grGone();
  const u=gearUsed(x.id), P=gearParts(x.id), was=grWas(x.id), C=gearCare(x.id), R=gearRidesOf(x.id), B=[], bike=x.kind==='bike', snow=GR_SNOW[x.kind], m=grMain(x.kind,u), us=gearUsual(x);
  const say=[m==='h'?'':grSay(u.h,'h'),snow&&u.down!=null?t('gear.down',{v:fmtNum(u.down)}):'',t('gear.workouts')+': '+fmtNum(u.n)].filter(Boolean).join(' · ');
  B.push('<div class="gr-hero"><span class="gr-shot">'+grArt(x)+grPhoto(x)+'</span><button type="button" class="gr-odo" onclick="'+uiAttr(grJs('gearOdoSheet',x.id))+'"><span class="gr-tv">'+actFig(grSay(u[m],m))+'</span><span class="gr-ts">'+esc(say)+uiInfoGlyph()+'</span></button>'+
    (x.out?'<span class="gr-ts">'+esc(t('gear.retiredOn',{date:grDay(x.out)}))+'</span>':us&&us.m?'<span class="gr-ts">'+esc(t(GR_U[us.m],{lo:fmtNum(us.lo),hi:fmtNum(us.hi)}))+'</span>':'')+'</div>');
  const near=y=>{const c=grCheck(y.id);return c?c.used/c.every.v:-1}, by=l=>l.map(y=>[near(y),y]).sort((a,b)=>b[0]-a[0]).map(o=>o[1]);
  const sets=P.now.filter(y=>y.kind==='groupset'), inSet=y=>sets.some(g=>g.id===y.set), loose=by(P.now.filter(y=>y.kind!=='groupset'&&!inSet(y))).map(grPartRow);
  if(bike&&!P.now.length&&!x.out)loose.push(uiRow({pic:uiPic('check'),raw:true,label:esc(t('gear.addSet')),chev:true,onclick:grGo('gearKit',{id:x.id})}));
  const lists=sets.map(g=>uiList([grPartRow(g)].concat(by(P.now.filter(y=>y.set===g.id)).map(grPartRow)))).concat(loose.length?uiList(loose):[]);
  /* waiting with nothing of their kind on: the others stand under the part they wait for */
  const Q=x.out?[]:gearQueue(x.id).filter(y=>!P.now.some(z=>z.kind===y.kind)), own=bike||snow||P.now.length>0, add=x.out?'':grGo('gearPart',{g:x.id});
  const partSec=own&&(lists.length||add)?grPlus('gear.parts',lists.length?'<div class="k-stack">'+lists.join('')+'</div>':'','gear.addPart',add):'';
  const queueSec=Q.length?grSec('gear.queue',uiList(Q.map(grQueueRow)),t('gear.queueSub')):'', shoe=/shoes|boots/.test(x.kind);
  const care=C.slice().sort((a,b)=>(b.due?1:0)-(a.due?1:0)||(b.every?b.used/b.every.v:-1)-(a.every?a.used/a.every.v:-1)).map(grCareRow);
  const careSec=care.length||!x.out?grPlus('gear.care',care.length?uiList(care):'',shoe?'gear.addRemind':'gear.addCare',x.out?'':grGo('gearRem',{of:x.id})):'';
  if(bike)B.push(partSec,queueSec,careSec);else B.push(careSec,partSec,queueSec);
  if(!x.out&&x.sports.length)B.push(uiList([grDefRows(x)]));
  const end=[R.length?uiRow({pic:uiPic('calendar'),raw:true,label:esc(t('gear.allRides')),value:fmtNum(R.length),chev:true,onclick:grGo('gearAll',{id:x.id})}):uiRow({pic:uiPic('calendar'),raw:true,label:esc(t('gear.noRides'))})];
  if(was.length)end.push(uiRow({pic:uiPic('repeat'),raw:true,label:esc(t('gear.wasParts')),value:fmtNum(was.length),chev:true,onclick:grGo('gearWas',{id:x.id})}));
  if(!own&&add)end.push(uiRow({pic:uiPic('plus'),raw:true,label:esc(t('gear.addPart')),onclick:add}));
  end.push(x.out?uiRow({pic:uiPic('undo'),raw:true,label:esc(t('gear.backUse')),onclick:grJs('gearBackDo',x.id)}):uiRow({pic:uiPic('archive'),raw:true,label:esc(t('gear.retire')),onclick:grJs('gearRetireDo',x.id)}));
  B.push(uiList(end));
  return grScr(grHue(x),{title:grLabel(x),compact:true,right:grIcBtn('edit',t('gear.edit'),grGo('gearEdit',{id:x.id}))},B);
}
function viewGearWas(p){
  const x=gearGet(p&&p.id), l=x?grWas(x.id):[]; if(!x)return grGone();
  return grScr(grHue(x),{title:t('gear.wasParts')},[l.length?uiList(l.map(grWasRow)):'<div class="card"><p class="sm muted">'+esc(t('gear.gone'))+'</p></div>']);
}
function gearRetireDo(id){
  const x=gearGet(id), defs=x?x.sports.filter(s=>{const d=gearDefault(s,gearSlot(x));return d&&d.id===id}):[];
  if(!gearRetire(id))return;
  render();grToast(t('gear.retiredT'),function(){gearBack(id);defs.forEach(s=>gearDefaultSet(s,id))});
}
function gearBackDo(id){if(gearBack(id))render()}
function viewGearAll(p){
  const x=gearGet(p&&p.id); if(!x)return grGone();
  const R=gearRidesOf(x.id).slice().reverse(), n=p.n||GR_PAGE;
  return grScr(grHue(x),{title:x.name},[R.length?uiList(R.slice(0,n).map(r=>grRideRow(r))):'<div class="card"><p class="sm muted">'+esc(t('gear.noRides'))+'</p></div>',R.length>n?uiBtn(t('gear.more'),'gearMore()',''):'']);
}
function gearMore(){const p=grP();p.n=(p.n||GR_PAGE)+GR_PAGE;render()}

/* ---------- forms ----------
   A choice made by a tap (the kind, the measure, a switch) is a hidden field beside the typed ones: one draft keeps them
   all, and Save appears for any of them (uiDirty). A tap draws the form again with every field as it stood. */
let GRLIVE=null;                // the fields, held for the one redraw a tap asks for
const grFormId=()=>{const e=grTop(), p=e&&e.params||{};return({gearEdit:'gear',gearPart:'gearpart',gearSwap:'gearswap',gearRem:'gearrem'}[e&&e.screen]||'')+':'+(p.id||(p.g||p.of?'+'+(p.g||p.of):''))};
const grVal=(id,def)=>{const f=GRLIVE||(formDraftOf(grFormId())||{}).f||{};return f[id]!=null&&f[id]!==''?f[id]:def};
const grPicks=v=>String(v||'').split(',').filter(k=>k&&k!=='-');
const grFields=()=>{const o={};[].forEach.call(document.querySelectorAll('#grform input[id]'),e=>{o[e.id]=e.value});return o};
function grSet(id,v){GRLIVE=Object.assign(grFields(),{[id]:v});haptic('tap');render()}
function grFlip(id,k){const l=grPicks((document.getElementById(id)||{}).value), i=l.indexOf(k);if(i<0)l.push(k);else l.splice(i,1);grSet(id,l.join(',')||'-')}
/* After every draw (app.js): what was typed comes back, and is kept from here on. */
function gearAfterRender(now){
  if(now==='gear')consentAskGear();
  if(['gearEdit','gearPart','gearSwap','gearRem'].indexOf(now)<0||!document.getElementById('grform')){GRLIVE=null;return}
  const live=GRLIVE; GRLIVE=null;
  uiFormDraft(grFormId(),'#grform');
  if(!live)return;
  Object.keys(live).forEach(k=>{const e=document.getElementById(k);if(e)e.value=live[k]});
  uiDirty(document.querySelector('#grform input'));uiFormKeep();
}
const grField=(id,label,v,o)=>'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span><input type="'+(o&&o.type||'text')+'" id="'+id+'" autocomplete="off"'+(o&&o.mode?' inputmode="'+o.mode+'"':'')+(o&&o.max?(o.type?' max="'+o.max+'"':' maxlength="'+o.max+'"'):'')+
  ' placeholder="'+uiAttr(o&&o.ph||'')+'" value="'+esc(v==null?'':String(v))+'" oninput="uiDirty(this)"></label>';
const grNumV=v=>v>0?fmtNum(v,{useGrouping:false}):'';
const grTwo=(a,b)=>'<div class="cal-two">'+a+b+'</div>';
const grNote=s=>'<p class="gr-nt">'+esc(s)+'</p>';
/* The kinds, all on the screen at once (Ivan, 24 Dec): nothing waits behind a sideways scroll. */
const grGrid=(id,cur,l,two)=>'<div class="gr-kinds'+(two?' two':'')+'" role="group">'+l.map(k=>'<button type="button" class="gr-kind'+(k[0]===cur?' on':'')+'" aria-pressed="'+(k[0]===cur)+'" onclick="'+grJs('grSet',id,k[0])+'">'+(k[2]||'')+'<span>'+esc(t(k[1]))+'</span></button>').join('')+'</div>';
/* A new thing or part in two short steps: what it is, all the kinds at once; then its name and how far it has gone. The rest
   stands in rows and opens where it is. What was typed stays when the kind is changed (the draft keeps it). */
function grKindPick(k){const p=grP(), was=(formDraftOf(grFormId())||{}).f;p.kind=k;p.ask=false;GRLIVE=Object.assign({},was,grFields(),{gr_kind:k});haptic('tap');render()}
function grKindAsk(){uiFormKeep();grP().ask=true;haptic('tap');render()}
const grKindNow=p=>grVal('gr_kind',p&&p.kind||'');
const grPickGrid=(kinds,name,part)=>'<div class="gr-kinds" role="group">'+kinds.map(k=>'<button type="button" class="gr-kind tall" onclick="'+grJs('grKindPick',k)+'">'+grKindPic(k,part)+'<span>'+esc(t(name[k]))+'</span></button>').join('')+'</div>';
const grKindCard=(kind,name,part)=>'<div class="gr-kc">'+grKindPic(kind,part)+'<b>'+esc(t(name[kind]))+'</b>'+uiBtn(t('gear.kindOther'),'grKindAsk()','')+'</div>';
/* A row that opens into its fields, once: open from the start where something is already in them. */
const grIsOpen=k=>(grP().open||[]).indexOf(k)>=0;
function grOpen(k){const f=grFields(), p=grP();p.open=(p.open||[]).concat(k);GRLIVE=f;haptic('tap');render()}
const grFold=(k,ic,label,value)=>uiRow({pic:uiPic(ic),raw:true,label:esc(label),value:value||'',chev:true,onclick:grJs('grOpen',k)});
const grSave=js=>uiBtn(t('gear.save'),js,'primary gr-go k-idle',' data-save');
/* Which measures a reminder can count in, for what it looks after. */
const grMeasures=kind=>GR_SNOW[kind]?['days','h','cal']:['km','h','n','cal'];
/* u: the usual range of what it looks after (GEAR_USUAL); with one in a measure of this form, its low end is one tap away,
   the earlier check of the two. Nothing is filled in by itself: the number is the person's. */
function grEvery(kind,e,u){
  const l=grMeasures(kind), m0=e?e.m:l[0], m=grVal('gr_m',m0), items=l.indexOf(m)<0?l.concat(m):l, take=u&&!u.alt&&l.indexOf(u.m)>=0;
  const say=grUsualSay(u), btn=take?'<button type="button" class="k-btn gr-take" onclick="'+uiAttr(grJs('grTake',u.m,u.lo))+'">'+esc(t('gear.uTake',{v:grSay(u.lo,u.m)}))+'</button>':'';
  return'<div class="k-stack">'+uiHidden('gr_m',m0)+uiSeg({id:'grm',label:t('gear.measure'),cur:m,act:"grSet('gr_m',{v})",fit:true,items:items.map(k=>[k,t(k==='days'&&GR_SNOW[kind]?'gear.mDays':GR_MEAS[k])])})+
    grField('gr_every',t(GR_EVERY[m]),e?grNumV(e.v):'',{mode:'decimal',ph:t('gear.everyPh'),max:7})+(say?'<div class="gr-uline">'+grNote(say)+btn+'</div>':grNote(t('gear.everySub')))+'</div>';
}
const grSetTap=gid=>function(v){grSet('gr_set',v==='1'?gid:'-')};
const grQTap=v=>grSet('gr_q',v==='1'?'1':'0');
function grTake(m,v){GRLIVE=Object.assign(grFields(),{gr_m:m,gr_every:String(v)});haptic('tap');render()}
/* A typed number: 0 for an empty field, null for what is not one. */
const grNum=id=>{const e=document.getElementById(id), s=e?e.value.trim():'';if(!s)return 0;const n=decNum(s);return n==null||n<0?null:n};
const grStop=(id,msg)=>{const e=document.getElementById(id);if(e)e.focus();toast(msg,{kind:'warn'});return false};
/* {m, v}, null for no reminder, false after saying what is wrong. */
function grEveryRead(){
  if(!document.getElementById('gr_every'))return null;
  const v=grNum('gr_every'); if(v==null)return grStop('gr_every',t('gear.badNum'));
  return v?{m:document.getElementById('gr_m').value,v:v}:null;
}
/* The list by kind: bikes, shoes, snow, the rest («відкриваєш gears папку, і в тебе там сноуборд, лижі, кросівки 1, кросівки 2,
   велосипед 1, велосипед 2»). */
const GR_GROUPS=[['gear.gBike',['bike','trainer']],['gear.gShoe',['runshoes','hikeshoes','bikeshoes']],['gear.gSnow',['snowboard','ski','snowboots']],['gear.gOther',['other']]];
const GR_NEW=['bike','runshoes','hikeshoes','ski','snowboard','trainer','bikeshoes','snowboots','other'];
function viewGearEdit(p){
  const id=p&&p.id, x=id?gearGet(id):null; if(id&&(!x||x.k!=='thing'))return grGone();
  const kind=x?x.kind:grKindNow(p), K=GEAR_KINDS[kind];
  if(!x&&(p&&p.ask||!K))return grScr('',{title:t('gear.kindQ')},[grPickGrid(GR_NEW,GR_KIND)]);
  const b=x&&x.base||{}, snow=GR_SNOW[kind], B=[], more=x||grIsOpen('more')||grVal('gr_from','')||grVal('gr_h',''), rem=!x&&(grIsOpen('rem')||grVal('gr_every',''));
  if(!x)B.push(uiHidden('gr_kind',kind)+grKindCard(kind,GR_KIND));
  const hours=grField('gr_h',t('gear.baseH'),grNumV(b.h),{mode:'decimal',ph:'0',max:7}), from=grField('gr_from',t('gear.from'),x?x.from:'',{type:'date',max:today()});
  const far=snow?grField('gr_days',t('gear.baseDays'),grNumV(b.days),{mode:'numeric',ph:t('gear.swapPh'),max:6}):grField('gr_km',t('gear.baseKm'),grNumV(b.km),{mode:'decimal',ph:t('gear.swapPh'),max:8});
  B.push('<div class="k-stack gr-form">'+grTwo(grField('gr_brand',t('gear.brand'),x?x.brand||'':'',{max:GR_NAME_MAX,ph:t('gear.brandPh')}),grField('gr_name',t('gear.name'),x?x.name:'',{max:GR_NAME_MAX,ph:t('gear.namePh')}))+
    '<div class="k-stack">'+(more?grTwo(far,hours):far)+(more?grNote(t('gear.baseSub')):'')+'</div>'+(more?from:'')+'</div>');
  const has=x?x.pic==='own':!!grVal('gr_pic',''), src=x?'gear-'+x.id:'gear-new', rows=[];
  /* the kinds of sport: fixed by the kind of thing; for «something else» the person says them */
  if(!x&&kind!=='other'){
    const slot=K.foot?'foot':'', free=K.sports.filter(s=>!gearDefault(s,slot)).join(',')||'-', on=grPicks(grVal('gr_def-'+kind,free));
    B.push(uiHidden('gr_def-'+kind,free));
    K.sports.forEach(function(s){const d=gearDefault(s,slot), y=on.indexOf(s)>=0;rows.push(switchRow(grTakeSay(s),y,"grFlipDef('"+kind+"','"+s+"')",{sub:d&&!y?t('gear.swOther',{name:d.name}):''}))});
  }
  if(!x&&kind!=='bike'&&!rem)rows.push(grFold('rem','bell',t('gear.every')));
  rows.push(uiRow({pic:'<span class="k-ic" aria-hidden="true">'+icon('camera',20)+(has?'<img data-photo="'+safeId(src)+'" alt="">':'')+'</span>',raw:true,label:esc(t('gear.photo')),sub:esc(t('gear.photoSub')),value:t(has?'gear.photoNew':'gear.photoAdd'),chev:true,onclick:grJs('gearPhoto',id||'')}));
  if(x&&has)rows.push(uiRow({pic:uiPic('trash'),raw:true,label:esc(t('gear.photoDel')),onclick:grJs('gearPhotoOff',x.id)}));
  if(!more)rows.push(grFold('more','calendar',t('gear.moreStart')));
  if(rem)B.push(grSec('gear.every',grEvery(kind,null,GEAR_USUAL[kind])));
  B.push((x?'':uiHidden('gr_pic',''))+uiList(rows));
  if(kind==='other'){
    const s0=x?x.sports.join(',')||'-':'-', on=grPicks(grVal('gr_sp',s0));
    B.push(uiHidden('gr_sp',s0)+grSec('gear.forWhat',uiList(Object.keys(ACT).map(s=>uiRow({pic:grTick(on.indexOf(s)>=0),raw:true,attr:'aria-pressed="'+(on.indexOf(s)>=0)+'"',label:esc(grSport(s)),onclick:grJs('grFlip','gr_sp',s)})))));
  }
  if(x)B.push(uiList([uiRow({pic:uiPic('trash'),raw:true,cls:'gr-del',label:esc(t('gear.del')),onclick:grJs('gearDel',x.id)})]));
  const s=grScr(GR_HUE[kind]||'',{title:t(x?'gear.setT':'gear.newT'),bar:grSave('gearSave()')},B);
  return s.replace('<div class="gr">','<div class="gr" id="grform">');
}
const grFlipDef=(kind,s)=>function(){grFlip('gr_def-'+kind,s)};
function gearSave(){
  const e=grTop(), id=e.params&&e.params.id||'', x=id?gearGet(id):null, V=grFields(), kind=x?x.kind:V.gr_kind, snow=GR_SNOW[kind], from=V.gr_from||'';
  if(!V.gr_name.trim()){document.getElementById('gr_name').focus();toast(t('gear.namePh'),{kind:'warn'});return}
  const d=grNum(snow?'gr_days':'gr_km'), h=grNum('gr_h'); if(d==null)return void grStop(snow?'gr_days':'gr_km',t('gear.badNum')); if(h==null)return void grStop('gr_h',t('gear.badNum'));
  if(from&&!gearWhen(from))return void grStop('gr_from',t('gear.badDate'));
  const o={kind:kind,brand:(V.gr_brand||'').trim(),name:V.gr_name.trim(),from:from,base:Object.assign({},x&&x.base,snow?{days:d}:{km:d},{h:h})}, fid=grFormId();
  if(V.gr_sp)o.sports=grPicks(V.gr_sp);
  if(x){gearEdit(id,o);uiFormDone(fid);grDone();return}
  const ev=kind==='bike'?null:grEveryRead(); if(ev===false)return;
  const nid=gearAdd(o); if(!nid)return;
  if(ev)gearAddCare(nid,{kind:'check',every:ev});
  grPicks(V['gr_def-'+kind]).forEach(s=>gearDefaultSet(s,nid));
  uiFormDone(fid);
  if(V.gr_pic)grPicTake(nid);
  NAV.pop();go('gearItem',{id:nid}); if(kind==='bike')go('gearKit',{id:nid});
}
/* The photo picked before the thing existed becomes its own. */
async function grPicTake(id){
  try{const b=await photoGet('gear-new'); if(!b)return; await photoPut('gear-'+id,b); photoDel('gear-new'); gearEdit(id,{pic:'own'}); renderBg()}catch(e){toast(t('gear.photoBad'),{kind:'warn'})}
}
/* Drawn again through a canvas (photoShrink), so where and with what it was taken stays behind; never sent. */
function gearPhoto(id){
  const i=document.createElement('input');i.type='file';i.accept='image/'+'*';i.hidden=true;
  i.onchange=function(){const f=i.files&&i.files[0];i.remove();if(f)gearPhotoKeep(id,f)};
  document.body.appendChild(i);i.click();
}
async function gearPhotoKeep(id,f){
  try{await photoPut('gear-'+(id||'new'),await photoShrink(f))}catch(e){toast(t('gear.photoBad'),{kind:'warn'});return}
  if(id)gearEdit(id,{pic:'own'});
  if(document.getElementById('grform'))grSet(id?'gr_was':'gr_pic','1');else renderBg();
}
function gearPhotoOff(id){confirmSheet(t('gear.photoDel')+'?',t('gear.photoSub'),t('gear.del'),function(){photoDel('gear-'+id);gearEdit(id,{pic:''});grSet('gr_was','1')})}
function gearDel(id){
  const x=gearGet(id); if(!x)return;
  confirmSheet(t('gear.delQ',{name:grLabel(x)}),t(x.k==='thing'?'gear.delThing':x.k==='part'?'gear.delPart':'gear.delCare'),t('gear.del'),function(){
    uiFormDone(grFormId()); gearOff(id); if(x.k==='thing')photoDel('gear-'+id);
    const e=grTop(), at=e&&e.screen;
    if(x.k==='thing'){while(NAV.length&&(grTop().params||{}).id===id)NAV.pop();render()}
    else if(at==='gearRem'||at==='gearPart')grDone();else render();
  });
}

/* ---------- the usual parts of a new bike ---------- */
const GR_KIT={each:['chain','cassette','tyre','pads','cable'],drive:['drive','tyre','pads','cable'],groupset:['groupset','tyre']};
const grKit=p=>({how:p.how||'each',no:p.no||[],since:p.since!==false});
function viewGearKit(p){
  const x=gearGet(p&&p.id); if(!x||x.kind!=='bike')return grGone();
  const o=grKit(p), l=GR_KIT[o.how], n=l.filter(k=>o.no.indexOf(k)<0).length, b=x.base||{}, was=b.km>0?grSay(b.km,'km'):b.h>0?grSay(b.h,'h'):'';
  const rows=l.map(k=>{const on=o.no.indexOf(k)<0;return uiRow({pic:grTick(on),raw:true,attr:'aria-pressed="'+on+'"',label:esc(t(GR_PART[k])),sub:k==='drive'?esc(t('gear.driveSub')):k==='groupset'?esc(t('gear.groupSub')):'',onclick:grJs('gearKitTap',k)})});
  return grScr('bike',{title:t('gear.kitT'),bar:uiBtn(t('gear.kitSkip'),'navBack()','ghost gr-go')+(n?uiBtn(t('gear.kitAdd',{n:n}),'gearKitAdd()','primary gr-go'):'')},[grNote(t('gear.kitLead')),
    uiSeg({id:'grkit',label:t('gear.kitHow'),cur:o.how,act:'gearKitHow({v})',fit:true,items:[['each',t('gear.kitEach')],['drive',t('gear.pDrive')],['groupset',t('gear.pGroup')]]}),
    uiList(rows),was?uiList([switchRow(t('gear.kitSince'),o.since,'gearKitSince',{sub:t('gear.kitSinceS',{v:was})})]):'']);
}
function gearKitHow(v){grP().how=v;render()}
function gearKitTap(k){const p=grP(), l=p.no||[];p.no=l.indexOf(k)<0?l.concat(k):l.filter(y=>y!==k);haptic('tap');render()}
function gearKitSince(v){grP().since=v==='1';render()}
function gearKitAdd(){const p=grP(), o=grKit(p);gearAddSet(p.id,GR_KIT[o.how].filter(k=>o.no.indexOf(k)<0),o.since);haptic('tap');navBack()}

/* ---------- one part ---------- */
function gearPartSheet(id){
  const x=gearGet(id); if(!x)return;
  const u=gearUsed(id), host=gearGet(gearHost(x)), c=grCheck(id), on=x.on[x.on.length-1], live=!x.out&&host&&!host.out, big=[], small=[], m=host?grMain(host.kind,u):u.km>0||!u.days?'km':'days';
  /* the short word on the button, the whole of it for who listens */
  const b=(ic,k,full,js)=>small.push('<button type="button" class="gr-act1" aria-label="'+uiAttr(full)+'" onclick="'+uiAttr(js)+'">'+icon(ic,20)+'<span>'+esc(t(k))+'</span></button>');
  const main=(k,full,js,kind)=>big.push(uiBtn(t(k),js,kind,' aria-label="'+uiAttr(full)+'"'));
  const say=[m==='h'?'':grSay(u.h,'h'),t('gear.workouts')+': '+fmtNum(u.n),on&&on.from?t('gear.since',{date:grDay(on.from)}):''].filter(Boolean).join(' · ');
  const swap='closeSheet();'+grGo('gearSwap',{id:id}), rem='closeSheet();'+grGo('gearRem',c?{id:c.id}:{of:id}), move=!x.out&&grMoveTo(x).length;
  if(live){
    if(c)main('gear.sChecked',t('gear.checked'),grJs('gearDid',c.id),'primary');
    main('gear.swap',t('gear.swap'),swap,c?'':'primary');
    if(!c)main('gear.sRemind',t('gear.remindNo'),rem,'');
    if(gearQueue(host.id).some(y=>y.kind===x.kind))b('repeat','gear.sNext',t('gear.rotate'),grJs('gearNext',id));
  }else if(move)main('gear.moveOn',t('gear.moveOn'),grJs('gearMoveSheet',id),'primary');
  if(live){
    if(move)b(host.kind==='bike'?'bike':'other','gear.sMove',t(host.kind==='bike'?'gear.move':'gear.moveAny'),grJs('gearMoveSheet',id));
    b('archive','gear.sOff',t('gear.off'),grJs('gearMoveDo',id,''));
    if(c)b('bell','gear.sRemind',t('gear.remindIs',{v:grSay(c.every.v,c.every.m)}),rem);
  }
  b('edit','gear.edit',t('gear.edit'),'closeSheet();'+grGo('gearPart',{id:id}));
  b('trash','gear.del',t('gear.del'),grJs('gearDel',id));
  const kind=t(GR_PART[x.kind]||'gear.pOther');
  sheet('<div class="gr gr-ps"'+(grHue(host)?sportAttr(grHue(host)):'')+'><div class="gr-pt"><span class="gr-shot">'+grArt(x)+'</span><div><h3 translate="no">'+esc(grLabel(x))+'</h3>'+(grLabel(x)===kind?'':'<span class="gr-ts">'+esc(kind)+'</span>')+
    '<span class="gr-tv">'+actFig(grSay(u[m],m))+'</span><span class="gr-ts">'+esc(say)+'</span></div></div>'+
    (c&&live?'<div>'+grBar(c.used/c.every.v,c.due)+'<p class="gr-nt'+(c.due?' due':'')+'">'+esc((c.due?t('gear.due')+' · ':'')+grStand(c,c.due?'':t('gear.leftIn',{v:grSay(c.left,c.every.m)})).sub)+'</p></div>':'')+
    (big.length?'<div class="gr-two">'+big.join('')+'</div>':'')+(x.out?'':grUsualTip(gearUsual(x)))+'<div class="gr-acts'+(small.length===4||small.length===2?' two':'')+'">'+small.join('')+'</div></div>');
}
/* The next one in turn goes on; with several waiting, which of them. */
function gearNext(id){
  const x=gearGet(id), l=x?gearQueue(gearHost(x)).filter(y=>y.kind===x.kind):[]; if(!l.length)return;
  if(l.length===1)return void gearRotateDo(id,l[0].id);
  sheet('<div class="gr"><h3>'+esc(t('gear.rotate'))+'</h3>'+uiList(l.map(y=>uiRow({pic:grPic(y),raw:true,label:esc(grLabel(y)),sub:esc(grSay(gearUsed(y.id).km,'km')),onclick:grJs('gearRotateDo',id,y.id)})))+'<p class="gr-nt gr-foot">'+esc(t('gear.queueSub'))+'</p></div>');
}
/* Where a part can go: things in use that have such a part, but the one it is on. */
const grMoveTo=x=>gearThings().filter(y=>y.id!==gearHost(x)&&GEAR_KINDS[y.kind].parts.indexOf(x.kind)>=0&&(x.kind!=='other'||y.kind===((gearGet(x.on[x.on.length-1].g)||{}).kind)));
function gearMoveSheet(id){
  const x=gearGet(id); if(!x)return;
  sheet('<div class="gr"><h3>'+esc(t('gear.moveOn'))+'</h3>'+uiList(grMoveTo(x).map(y=>uiRow({pic:grPic(y),raw:true,label:'<span translate="no">'+esc(grLabel(y))+'</span>',sub:esc(t(GR_KIND[y.kind])),onclick:grJs('gearMoveDo',id,y.id)})))+'</div>');
  hydratePhotos();
}
function gearMoveDo(id,g){
  const was=gearGet(id), to=g?gearGet(g):null; if(!was||!gearMove(id,g))return;
  const mem=was.kind==='groupset'?gearAll('part').filter(y=>y.set===id):[];
  closeSheet();render();grToast(to?t(mem.length?'gear.setMoved':'gear.moved',{name:to.name}):t('gear.offDone'),function(){grRestore([was].concat(mem))});
}
function viewGearPart(p){
  const x=p&&p.id?gearGet(p.id):null, g=x?gearGet(x.on[x.on.length-1].g):gearGet(p&&p.g); if(p&&p.id?!x||x.k!=='part':!g)return grGone();
  const kinds=g?GEAR_KINDS[g.kind].parts:[], kind=x?x.kind:grKindNow(p), snow=g&&GR_SNOW[g.kind], b=x&&x.base||{}, B=[];
  if(!x&&(p.ask||kinds.indexOf(kind)<0))return grScr(grHue(g),{title:t('gear.kindQ')},[snow?'':grScanRow(),grPickGrid(kinds,GR_PART,1)]);
  if(!x)B.push(uiHidden('gr_kind',kind)+grKindCard(kind,GR_PART,1));
  if(!x&&!snow)B.push(grScanRow());
  let h=grTwo(grField('gr_brand',t('gear.brand'),x?x.brand||'':'',{max:GR_NAME_MAX,ph:t('gear.brandPh')}),grField('gr_name',t('gear.name'),x?x.name:'',{max:GR_NAME_MAX,ph:t(kind==='other'?'gear.namePh':'gear.partNote')}));
  h+=snow?grField('gr_days',t('gear.baseDays'),grNumV(b.days),{mode:'numeric',ph:t('gear.swapPh'),max:6}):grField('gr_km',t('gear.baseKm'),grNumV(b.km),{mode:'decimal',ph:t('gear.swapPh'),max:8});
  /* a day the person cleared (from the very start) is a choice too: the field stays open to show it */
  const when=!x&&(grIsOpen('when')||grVal('gr_from',today())!==today()), rem=!x&&(grIsOpen('rem')||grVal('gr_every',''));
  if(when)h+=grField('gr_from',t('gear.partFrom'),today(),{type:'date',max:today()})+grNote(t('gear.partFromS'));
  const gs=!x&&g&&GEAR_SET_KINDS.indexOf(kind)>=0?gearParts(g.id).now.find(y=>y.kind==='groupset'):null, inS=gs&&grVal('gr_set',gs.id)!=='-';
  /* a second chain: it waits its turn by default, it does not stand on the bike beside the first */
  const same=!x&&g&&kind==='chain'?gearParts(g.id).now.find(y=>y.kind===kind):null, inQ=same&&grVal('gr_q','1')==='1', rows=[];
  if(same){h+=uiHidden('gr_q',inQ?'1':'0');rows.push(switchRow(t('gear.inQueue'),inQ,'grQTap',{sub:t('gear.inQueueSub',{name:grLabel(same)})}))}
  if(gs&&!inQ){h+=uiHidden('gr_set',inS?gs.id:'-');rows.push(switchRow(t('gear.inSet',{name:grLabel(gs)}),inS,"grSetTap('"+gs.id+"')",{sub:t('gear.inSetSub')}))}
  if(!x&&!when)rows.push(grFold('when','calendar',t('gear.partFrom'),grDay(today())));
  if(!x&&!rem)rows.push(grFold('rem','bell',t('gear.every')));
  B.push('<div class="k-stack gr-form">'+h+'</div>');
  if(rem)B.push(grSec('gear.every',grEvery(g.kind,null,gearUsualOn(g,kind))));
  if(rows.length)B.push(uiList(rows));
  if(x)B.push(uiList([uiRow({pic:uiPic('trash'),raw:true,label:esc(t('gear.del')),onclick:grJs('gearDel',x.id)})]));
  return grScr(grHue(g),{title:t(x?'gear.partSet':'gear.partNew'),bar:grSave('gearPartSave()')},B).replace('<div class="gr">','<div class="gr" id="grform">');
}
/* ---------- a part from its photo (worker/gear-scan.js) ----------
   Ivan, 29 Dec: a photo of a Shimano RD-U4000 or a SRAM code is read, and the part fills itself in. Only the photo goes, drawn
   again small without its place and time; the answer only fills the form, and the person saves or changes it. Asked once,
   by its own question, like food from a photo (data/ai-feat.js AI_ASKED). */
let GRSCAN=false;                // a photo is being read
function grScanRow(){
  return uiList([uiRow({cls:'gr-scan',pic:'<span class="k-ic" aria-hidden="true">'+icon(GRSCAN?'clock':'scan',20)+'</span>',raw:true,label:esc(t('gear.scan')),
    sub:GRSCAN?uiWaitIn(t('gear.scanWait')):esc(t('gear.scanSub')),chev:!GRSCAN,onclick:GRSCAN?'':'grScan()'})]);
}
function grScan(){
  if(!signedIn())return void toast(t('gear.scanSign'),{kind:'warn'});
  if(typeof aiAllOff==='function'&&aiAllOff())return void toast(t('gear.scanAiOff'),{kind:'warn'});
  if(!aiFeatOn('gear'))return void grScanAsk();
  grScanPick();
}
function grScanAsk(){
  sheet('<div class="syas"><h3>'+esc(t('gear.scanAskT'))+'</h3><ul>'+[['camera','gear.scanAsk1'],['pin','gear.scanAsk2'],['edit','gear.scanAsk3']].map(function(x){return'<li>'+icon(x[0],22)+'<span>'+esc(t(x[1]))+'</span></li>'}).join('')+'</ul>'+
    '<details class="symore"><summary>'+esc(t('gear.scanMore'))+icon('down',16)+'</summary><p>'+esc(t('gear.scanAskB'))+'</p></details>'+
    uiStack(uiBtn(t('gear.scanYes'),'grScanYes()','primary',' id="gr_scyes"'),uiBtn(t('gear.scanNo'),'closeSheet()','ghost'))+'</div>');
}
function grScanYes(){aiFeatSet('gear',true);closeSheet();grScanPick()}
function grScanPick(){
  const i=document.createElement('input');i.type='file';i.accept='image/'+'*';i.hidden=true;
  i.onchange=function(){const f=i.files&&i.files[0];i.remove();if(f)grScanRead(f)};
  document.body.appendChild(i);i.click();
}
const GR_SCAN_PX=1568, GR_SCAN_SURE=.6;   // the photo's longer side; under this the answer is said to need a look
/* The kind of thing the part is for: the one other word that goes with the photo. */
const grScanOf=()=>{const g=gearGet(grP().g);return g?g.kind:'other'};
async function grScanRead(f){
  let img; try{const b=await photoShrink(f,GR_SCAN_PX,.82);img=await new Promise(function(res,rej){const r=new FileReader();r.onload=function(){res(r.result)};r.onerror=rej;r.readAsDataURL(b)})}
  catch(e){return void toast(t('gear.photoBad'),{kind:'warn'})}
  const keep=grFields(); GRSCAN=true; GRLIVE=keep; render();
  let r; try{r=await api('ai/gear',{method:'POST',body:{image:img,of:grScanOf()}})}catch(e){r={off:true,reason:/^(offline|unreachable|timeout)$/.test(e&&e.code)?'net':'down'}}
  GRSCAN=false;
  const cur=Object.assign({},keep,grFields()), L=r&&!r.off&&Array.isArray(r.parts)?r.parts:null;
  GRLIVE=cur;renderBg();
  if(!L||!L.length){haptic('bad');return void toast(t(!L?(r&&r.reason==='net'?'gear.scanNet':r&&r.reason==='limit'?'gear.scanLimit':'gear.scanDown'):'gear.scanNone'),{kind:'warn'})}
  GRSCANL=L;
  if(L.length>1)return void grScanWhich();
  grScanUse(0,r.need==='label');
}
let GRSCANL=null;                // what the photo held, while the person picks one
/* The name the form takes: maker, model, the variant marked on the box, the speeds. */
const grScanName=p=>[p.model,p.size].filter(Boolean).join(' ')+(p.speeds?' · '+t('gear.speeds',{n:p.speeds}):'');
/* Several different products on one photo: which one is this part. */
function grScanWhich(){
  const L=GRSCANL||[];
  sheet('<div class="gr"><h3>'+esc(t('gear.scanWhich'))+'</h3>'+uiList(L.map(function(p,i){return uiRow({raw:true,label:esc([p.brand,grScanName(p)].filter(Boolean).join(' ')||t(GR_PART[p.kind]||'gear.pOther')),sub:esc(t(GR_PART[p.kind]||'gear.pOther')),chev:true,onclick:'grScanPickIt('+i+')'})}))+'</div>');
}
function grScanPickIt(i){closeSheet();grScanUse(i,false)}
function grScanUse(i,label){
  const p=(GRSCANL||[])[i]; GRSCANL=null; if(!p)return;
  const g=gearGet(grP().g), kinds=g?GEAR_KINDS[g.kind].parts:[], cur=grFields(), name=grScanName(p);
  if(kinds.indexOf(p.kind)>=0){cur.gr_kind=p.kind;grP().kind=p.kind;grP().ask=false}
  if(p.brand)cur.gr_brand=p.brand.slice(0,GR_NAME_MAX);
  if(p.model&&name)cur.gr_name=name.slice(0,GR_NAME_MAX);
  GRLIVE=cur;render();
  if(label||!p.model){haptic('tap');return void toast(t('gear.scanLabel'),{kind:'warn'})}
  haptic('ok');toast(t(p.sure<GR_SCAN_SURE?'gear.scanCheck':'gear.scanDone'),{kind:p.sure<GR_SCAN_SURE?'warn':'ok'});
}
function gearPartSave(){
  const p=grP(), x=p.id?gearGet(p.id):null, V=grFields(), f=V.gr_days!=null?'gr_days':'gr_km', n=grNum(f), kind=x?x.kind:V.gr_kind, fid=grFormId();
  if(kind==='other'&&!V.gr_name.trim())return void grStop('gr_name',t('gear.namePh'));
  if(n==null)return void grStop(f,t('gear.badNum'));
  const base=Object.assign({},x&&x.base,f==='gr_days'?{days:n}:{km:n});
  if(x){gearEdit(x.id,{brand:V.gr_brand||'',name:V.gr_name,base:base});uiFormDone(fid);grDone();return}
  if(V.gr_from&&!gearWhen(V.gr_from))return void grStop('gr_from',t('gear.badDate'));
  const ev=grEveryRead(); if(ev===false)return;
  const id=gearAddPart(p.g,{kind:kind,brand:V.gr_brand||'',name:V.gr_name,from:V.gr_from==null?today():V.gr_from,base:base,set:V.gr_set&&V.gr_set!=='-'?V.gr_set:'',queue:V.gr_q==='1'}); if(!id)return;
  if(ev)gearAddCare(id,{kind:'check',every:ev});
  uiFormDone(fid);grDone();
}
function viewGearSwap(p){
  const x=gearGet(p&&p.id), g=x&&x.k==='part'?gearGet(gearHost(x)):null; if(!g)return grGone();
  const u=gearUsed(x.id), snow=GR_SNOW[g.kind], c=grCheck(x.id), now=gearNow();
  const old=[snow?['gear.snowDays',fmtNum(u.days)]:['gear.dist',grSay(u.km,'km')],['gear.time',grSay(u.h,'h')],['gear.workouts',fmtNum(u.n)]];
  return grScr(grHue(g),{title:t('gear.swapT',{name:grLabel(x)}),bar:uiBtn(t('gear.swap'),'gearSwapSave()','primary gr-go')},[
    '<div class="card fm-card"><p class="gr-nt">'+esc(t('gear.swapOld'))+'</p>'+grCells(old)+'</div>',
    grSec('gear.swapNew','<div class="k-stack gr-form">'+grField('gr_name',t('gear.name'),x.name,{max:GR_NAME_MAX,ph:t('gear.partNote')})+
      (snow?grField('gr_days',t('gear.baseDays'),'',{mode:'numeric',ph:t('gear.swapPh'),max:6}):grField('gr_km',t('gear.swapKm'),'',{mode:'decimal',ph:t('gear.swapPh'),max:8}))+
      grField('gr_when',t('gear.swapWhen'),now,{type:'datetime-local',max:now})+grNote(t('gear.swapWhenS')+(c?' '+t('gear.swapEvery',{v:grSay(c.every.v,c.every.m)})+'.':''))+'</div>')
  ]).replace('<div class="gr">','<div class="gr" id="grform">');
}
function gearSwapSave(){
  const id=grP().id, V=grFields(), f=V.gr_days!=null?'gr_days':'gr_km', n=grNum(f); if(n==null)return void grStop(f,t('gear.badNum'));
  const nid=gearReplace(id,{name:V.gr_name,base:f==='gr_days'?{days:n}:{km:n},when:V.gr_when||null}); if(!nid)return void grStop('gr_when',t('gear.badWhen'));
  uiFormDone(grFormId());grDone();toast(t('gear.swapped'),{kind:'ok'});
}

/* ---------- care and reminders ---------- */
function viewGearRem(p){
  const c=p&&p.id?gearGet(p.id):null, of=gearGet(c?c.of:p&&p.of); if(!of||of.k==='care'||p.id&&!c)return grGone();
  const host=of.k==='part'?gearGet(gearHost(of)):of, hk=host?host.kind:'other', kinds=of.k==='part'?['check']:GEAR_KINDS[of.kind].care, k0=c?c.kind:kinds[0], kind=grVal('gr_kind',k0), B=[], last=c&&(c.done||[]).slice(-1)[0]||'';
  let h=''; if(!c)h+=uiHidden('gr_kind',k0)+(kinds.length>1?grGrid('gr_kind',kind,kinds.map(k=>[k,GR_CARE[k]])):'');
  if(kind==='other'||c&&c.name)h+=grField('gr_name',t('gear.name'),c?c.name:'',{max:GR_NAME_MAX,ph:t('gear.namePh')});
  if(!c)h+=grField('gr_last',t('gear.careLast'),'',{type:'date',max:today()})+grNote(t('gear.careLastS'));
  if(h)B.push('<div class="k-stack gr-form">'+h+'</div>');
  B.push(grSec(kind==='check'?'gear.every':'gear.everyDo',grEvery(hk,c&&c.every,c?gearUsual(c):of.k==='part'?gearUsual(of):GEAR_USUAL[of.kind+'@'+kind]||(kind==='check'?gearUsual(of):null))));
  if(c)B.push(uiList([last?uiRow({pic:uiPic('undo'),raw:true,label:esc(t('gear.careUndo',{date:grDay(last)})),onclick:grJs('gearUndoLast',c.id)}):'',uiRow({pic:uiPic('trash'),raw:true,label:esc(t('gear.del')),onclick:grJs('gearDel',c.id)})].filter(Boolean)));
  return grScr(grHue(host),{title:c?(of.k==='part'?grLabel(of):grLabel(c)):t(of.k==='part'?'gear.careRemT':'gear.careNew'),bar:grSave('gearRemSave()')},B).replace('<div class="gr">','<div class="gr" id="grform">');
}
function gearUndoLast(id){const c=gearGet(id), l=c&&(c.done||[]).slice(-1)[0];if(l&&gearCareUndo(id,l))render()}
function gearRemSave(){
  const p=grP(), c=p.id?gearGet(p.id):null, V=grFields(), kind=c?c.kind:V.gr_kind, ev=grEveryRead(), fid=grFormId(); if(ev===false)return;
  if(kind==='other'&&V.gr_name!=null&&!V.gr_name.trim())return void grStop('gr_name',t('gear.namePh'));
  if(c)gearEdit(c.id,Object.assign({every:ev},V.gr_name!=null?{name:V.gr_name}:{}));
  else{
    if(V.gr_last&&!gearWhen(V.gr_last))return void grStop('gr_last',t('gear.badDate'));
    const id=gearAddCare(p.of,{kind:kind,name:V.gr_name,every:ev}); if(!id)return; if(V.gr_last)gearCareDone(id,V.gr_last);
  }
  uiFormDone(fid);grDone();
}

/* ---------- past workouts, many at once ---------- */
/* Which thing, which year, which are ticked: with the screen (NAV), nothing is a choice kept for later. */
function grOld(){
  const p=grP(), T=gearThings(), x=T.find(y=>y.id===p.g)||T.find(y=>grLoose(y).length)||T[0]; if(!x)return null;
  const all=grLoose(x).reverse(), years=all.map(r=>r.date.slice(0,4)).filter((y,i,a)=>a.indexOf(y)===i), year=years.indexOf(p.y)>=0?p.y:years[0], list=all.filter(r=>r.date.slice(0,4)===year);
  const has={};all.forEach(r=>{has[r.key]=1});
  return{x:x,years:years,year:year,list:list,on:(p.on||[]).filter(k=>has[k]),n:p.n||GR_PAGE};
}
function viewGearOld(){
  const o=grOld(); if(!o)return grGone();
  const x=o.x, b=x.base||{}, was=GR_SNOW[x.kind]?b.days>0?grSay(b.days,'days'):'':b.km>0?grSay(b.km,'km'):b.h>0?grSay(b.h,'h'):'', every=o.list.length&&o.list.every(r=>o.on.indexOf(r.key)>=0), B=[];
  B.push(uiList([uiRow({pic:grPic(x),raw:true,label:'<span translate="no">'+esc(grLabel(x))+'</span>',sub:esc(t('gear.oldTo')),chev:true,onclick:'gearOldTo()'})]));
  if(o.years.length>1)B.push(uiSeg({id:'gry',label:t('gear.oldYear'),cur:o.year,act:'gearOldYear({v})',items:o.years.map(y=>[y,y])}));
  if(was&&o.list.length)B.push('<div class="card">'+grNote(t('gear.oldBase',{name:x.name,v:was}))+'</div>');
  if(!o.list.length)B.push('<div class="card"><p class="sm muted">'+esc(t('gear.oldEmpty'))+'</p></div>');
  const by={};o.list.slice(0,o.n).forEach(r=>{const m=r.date.slice(0,7);(by[m]=by[m]||[]).push(r)});
  Object.keys(by).forEach(m=>B.push('<div class="k-group"><div class="sectitle">'+esc(grCap(fmtDate(m+'-01',{month:'long'})))+'</div>'+uiList(by[m].map(function(r){
    const on=o.on.indexOf(r.key)>=0;
    return uiRow({pic:grTick(on),raw:true,attr:'aria-pressed="'+on+'"',label:esc(grSport(r.type)),sub:esc([calDate(r.date),r.min?actTime(r.min):''].filter(Boolean).join(' · ')),end:r.km?grBig(r.km,'km'):'',onclick:'gearOldTap('+o.list.indexOf(r)+')'})}))+'</div>'));
  if(o.list.length>o.n)B.push(uiBtn(t('gear.more'),'gearMore()',''));
  const s=gearAdds(o.on,x.id), m=GR_SNOW[x.kind]?'days':s.km>0?'km':'h';
  return grScr(grHue(x),{title:t('gear.oldT'),right:o.list.length?'<button type="button" class="k-btn gr-all" onclick="gearOldAll()">'+esc(every?t('gear.oldNone'):t('gear.oldAll',{n:fmtNum(o.list.length)}))+'</button>':'',
    bar:o.on.length?uiBtn(t('gear.oldGo',{n:fmtNum(o.on.length),v:grSay(m==='days'?s.days:s[m],m)}),'gearOldGo()','primary gr-go'):''},B);
}
function gearOldTap(i){const o=grOld(), r=o&&o.list[i];if(!r)return;grP().on=o.on.indexOf(r.key)<0?o.on.concat(r.key):o.on.filter(k=>k!==r.key);haptic('tap');render()}
function gearOldYear(y){const p=grP();p.y=y;p.n=0;render()}
function gearOldAll(){
  const o=grOld(), all={}; o.list.forEach(r=>{all[r.key]=1}); const rest=o.on.filter(k=>!all[k]), full=o.list.every(r=>o.on.indexOf(r.key)>=0);
  grP().on=full?rest:rest.concat(Object.keys(all));haptic('tap');render();
}
function gearOldTo(){
  const cur=grOld(); if(!cur)return;
  sheet('<div class="gr"><h3>'+esc(t('gear.oldTo'))+'</h3>'+uiList(gearThings().map(y=>uiRow({pic:grPic(y),raw:true,label:'<span translate="no">'+esc(grLabel(y))+'</span>',sub:esc(t('gear.noGearN',{n:grLoose(y).length})),end:grTick(y.id===cur.x.id),onclick:grJs('gearOldPick',y.id)})))+'</div>');
  hydratePhotos();
}
function gearOldPick(id){const p=grP();p.g=id;p.on=null;p.y='';p.n=0;closeSheet();render()}
function gearOldGo(){
  const o=grOld(); if(!o||!o.on.length)return;
  const was=gearAssign(o.on,o.x.id), p=grP(), kept=o.on.slice(); p.on=null; p.g=o.x.id; render();
  grToast(t('gear.oldDone',{n:kept.length}),function(){gearAssignBack(was);const e=grTop();if(e&&e.screen==='gearOld')e.params.on=kept});
}

/* ---------- the names bikes and shoes have in files ---------- */
/* [{name, n, from, to, g}]: g null while nobody has said what it is, '' for not one of mine. */
function grNames(){
  const ask=gearAsk().map(a=>Object.assign({g:null},a)), m=ST.gear&&ST.gear.name||{};
  return ask.concat(Object.keys(m).filter(k=>m[k]&&m[k].g!=null&&(m[k].g===''||gearGet(m[k].g))).map(k=>({name:m[k].n,g:m[k].g})));
}
function viewGearFile(){
  const l=grNames();
  return grScr('',{title:t('gear.fromFile')},[grNote(t('gear.fileLead')),l.length?uiList(l.map(function(a,i){
    const y=a.from?[a.from.slice(0,4),a.to.slice(0,4)]:null;
    return uiRow({pic:a.g?grPic(gearGet(a.g)):uiPic('label'),raw:true,cls:'gr-wrap',label:'<span translate="no">'+esc(a.name)+'</span>',sub:y?esc(t('gear.fileN',{n:a.n,years:y[0]===y[1]?y[0]:y.join('–')})):'',value:a.g==null?t('gear.filePick'):a.g?gearGet(a.g).name:t('gear.fileNot'),chev:true,onclick:'gearFileSheet('+i+')'})})):'']);
}
function gearFileSheet(i){
  const a=grNames()[i]; if(!a)return;
  sheet('<div class="gr"><h3>'+esc(t('gear.fileWhat',{name:a.name}))+'</h3>'+uiList(gearThings().concat(gearThings({out:true})).map(y=>uiRow({pic:grPic(y),raw:true,label:'<span translate="no">'+esc(grLabel(y))+'</span>',sub:esc(t(GR_KIND[y.kind])),end:a.g===y.id?grTick(1):'',onclick:'gearFileSay('+i+",'"+y.id+"')"}))
    .concat(uiRow({pic:uiPic('close'),raw:true,label:esc(t('gear.fileNot')),end:a.g===''?grTick(1):'',onclick:'gearFileSay('+i+",'')"}),uiRow({pic:uiPic('plus'),raw:true,label:esc(t('gear.add')),onclick:"closeSheet();go('gearEdit')"})))+'</div>');
  hydratePhotos();
}
function gearFileSay(i,g){const a=grNames()[i];if(!a)return;gearMatch(a.name,g);closeSheet();render()}

/* ---------- on a workout ---------- */
/* The rows of one workout: what it was done on, and the footwear where the person has any for that sport. Nothing while
   there is no gear for it. For screen-act.js, which only places them. */
function gearActRows(a){
  if(!GEAR_OPEN)return'';
  const r=gearRide(a); if(!r)return'';
  const row=function(slot){
    const x=gearOf(a,slot), l=gearFor(r.type,slot), ask=!slot&&r.how==='ask'; if(!x&&!l.length&&!ask)return'';
    const u=x&&gearUsed(x.id), m=x&&grMain(x.kind,u);
    return uiRow({cls:'gr-act',pic:x?grPic(x):uiPic('minus'),raw:true,label:x?'<span translate="no">'+esc(grLabel(x))+'</span>':esc(t('gear.actNone')),
      sub:esc(x?t(slot?'gear.actFoot':'gear.actMain',{v:grSay(u[m],m)}):ask?t('gear.actFile',{name:r.file}):t(slot?'gear.pickNoneF':'gear.pickNone')),chev:true,onclick:"gearPick('"+safeId(a.id)+"','"+slot+"')"});
  }, rows=[row(''),row('foot')].filter(Boolean);
  return rows.length?uiList(rows):'';
}
function gearPick(aid,slot){
  const a=actGet(aid), r=a&&gearRide(a); if(!r)return;
  const cur=slot?r.foot:r.g, d=gearDefault(r.type,slot), l=gearFor(r.type,slot), now=cur&&!l.some(y=>y.id===cur)?gearGet(cur):null, bike=l.length&&l.every(y=>y.kind==='bike');
  const opt=(y,on)=>{const u=gearUsed(y.id), v=grSay(u[grMain(y.kind,u)],grMain(y.kind,u));return uiRow({pic:grPic(y),raw:true,attr:'aria-pressed="'+on+'"',label:'<span translate="no">'+esc(grLabel(y))+'</span>',sub:esc(d&&d.id===y.id?t('gear.pickDef',{v:v}):v),end:grTick(on),onclick:"gearPickIt('"+aid+"','"+y.id+"','"+slot+"')"})};
  sheet('<div class="gr"><h3>'+esc(t(slot?'gear.pickFoot':bike?'gear.pickBike':'gear.pickMain'))+'</h3>'+uiList((now?[now]:[]).concat(l).map(y=>opt(y,y.id===cur)).concat(
    uiRow({pic:uiPic('minus'),raw:true,attr:'aria-pressed="'+!cur+'"',label:esc(t(slot?'gear.pickNoneF':'gear.pickNone')),end:grTick(!cur),onclick:"gearPickIt('"+aid+"','','"+slot+"')"})))+'<p class="gr-nt gr-foot">'+esc(t('gear.pickOnly'))+'</p></div>');
  hydratePhotos();
}
/* Before a start (the «before the start» screen of a ride, a run, a day on snow): what this workout is done on. It is the
   kind's default from now on, so the workout that is saved takes it by itself (gearDefault, a moment never reaches back).
   Ivan, 29 Dec: choose what you ride or run in before you start. '' while gear is closed or
   there is nothing of the kind. */
function gearStartRow(type,slot){
  if(!GEAR_OPEN)return'';
  const l=gearFor(type,slot||''); if(!l.length)return'';
  const d=gearDefault(type,slot||''), u=d&&gearUsed(d.id), m=d&&grMain(d.kind,u);
  return uiRow({cls:'gr-start',pic:d?grPic(d):uiPic('minus'),raw:true,
    label:d?'<span translate="no">'+esc(grLabel(d))+'</span>':esc(t(slot?'gear.pickNoneF':'gear.pickNone')),sub:esc(d?grSay(u[m],m):t('gear.startSub')),chev:true,onclick:"gearStartPick('"+safeId(type)+"','"+(slot||'')+"')"});
}
function gearStartPick(type,slot){
  const d=gearDefault(type,slot), l=gearFor(type,slot);
  const opt=y=>{const u=gearUsed(y.id), m=grMain(y.kind,u), on=!!d&&d.id===y.id;return uiRow({pic:grPic(y),raw:true,attr:'aria-pressed="'+on+'"',label:'<span translate="no">'+esc(grLabel(y))+'</span>',sub:esc(grSay(u[m],m)),end:grTick(on),onclick:"gearStartIt('"+type+"','"+y.id+"','"+slot+"')"})};
  sheet('<div class="gr"><h3>'+esc(t(slot?'gear.pickFoot':'gear.pickMain'))+'</h3>'+uiList(l.map(opt).concat(uiRow({pic:uiPic('minus'),raw:true,attr:'aria-pressed="'+!d+'"',label:esc(t(slot?'gear.pickNoneF':'gear.pickNone')),end:grTick(!d),onclick:"gearStartIt('"+type+"','','"+slot+"')"})))+'<p class="gr-nt gr-foot">'+esc(t('gear.startNote'))+'</p></div>');
  hydratePhotos();
}
function gearStartIt(type,g,slot){closeSheet();gearDefaultSet(type,g,null,slot);haptic('tap');render()}
function gearPickIt(aid,g,slot){
  const a=actGet(aid), r=a&&gearRide(a); if(!r)return;
  closeSheet(); if((slot?r.foot:r.g)===g)return;
  const was=gearAssign([r.key],g,slot), x=g?gearGet(g):null; haptic('tap');render();
  grToast(x?t('gear.picked',{name:x.name}):t(slot?'gear.pickNoneF':'gear.pickNone'),function(){gearAssignBack(was)});
}

/* ---------- reopened after a restart ---------- */
if(typeof uiFormDef==='function'){
  const at=(id,scr,key)=>{const k=String(id||'').split(':')[1]||'', isNew=k.charAt(0)==='+', x=isNew?k.slice(1):k;
    if(x&&!gearGet(x)){formDraftDrop(id);return}
    go(scr,!x?{}:isNew?{[key]:x}:{id:x})};
  uiFormDef('gear',{get title(){return t('gear.title')},open:(f,id)=>at(id,'gearEdit','id')});
  uiFormDef('gearpart',{get title(){return t('gear.partNew')},open:(f,id)=>at(id,'gearPart','g')});
  uiFormDef('gearswap',{get title(){return t('gear.swap')},open:(f,id)=>at(id,'gearSwap','id')});
  uiFormDef('gearrem',{get title(){return t('gear.careRemT')},open:(f,id)=>at(id,'gearRem','of')});
}
