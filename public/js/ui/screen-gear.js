/* OVERHUMAN — gear: how far each bike, pair of shoes and board has gone, and when to check it (domain/gear.js)

   Ivan, 24 Dec: «слідкувати за одометром. Щоб все було професійно». The look, the order of the screens and the way in
   (Sport, Manage, Gear) have his yes of the same day; every category of a new thing stands on the screen at once, a new
   bike is offered its usual parts in one tap, and footwear has a row of its own on a workout.

     gear       everything in use, what is due, past workouts, names from files, the retired
     gearItem   one thing: its figures, parts, care, defaults, history
     gearEdit   a new thing (no id), or its settings
     gearKit    the usual parts of a new bike, ticked
     gearPart   a new part on a thing {g}, or a part's name and start {id}
     gearSwap   a part replaced: the old one to history, the new one from zero
     gearRem    a kind of care or a reminder {of}, or its settings {id}
     gearOld    past workouts given to a thing, many at once
     gearFile   the names bikes and shoes have in imported files
     gearOut    the retired
     gearAll    every workout of a thing

   No figure is kept: each is added up by the domain as the screen is drawn. Under a part, a care and a thing stands in grey
   what such a thing usually gives (GEAR_USUAL, sources S741), and its reminder offers the low end with one tap; nothing is
   filled in by itself, and the app never says a thing is worn or safe. A photo stays on the phone it was taken on; the record says only that there is one.

   GEAR_OPEN: on since Ivan's yes of 29 Dec to opening gear («Да, відкриваємо, звісно») and to its privacy paragraph («Так, можна
   публікувати»). Off means no row, no route, nothing on a workout. */
let GEAR_OPEN=true;              // let: a test may close it to see that nothing shows; nothing in the app writes it

const GR_KIND={bike:'gear.kBike',trainer:'gear.kTrainer',runshoes:'gear.kRun',hikeshoes:'gear.kHike',snowboard:'gear.kBoard',ski:'gear.kSki',bikeshoes:'gear.kBikeShoe',skiboots:'gear.kSkiBoot',boardboots:'gear.kBoardBoot',snowboots:'gear.kSnowBoot',other:'gear.kOther'};
const GR_PART={chain:'gear.pChain',crank:'gear.pCrank',derailleur:'gear.pDerail',cassette:'gear.pCassette',chainring:'gear.pRing',groupset:'gear.pGroup',drive:'gear.pDrive',pads:'gear.pPads',tyre:'gear.pTyre',cable:'gear.pCable',
  fork:'gear.pFork',saddle:'gear.pSaddle',insole:'gear.pInsole',binding:'gear.pBinding',skin:'gear.pSkin',cleat:'gear.pCleat',other:'gear.pOther'};
const GR_CARE={check:'gear.cCheck',rotate:'gear.cRotate',calib:'gear.cCalib',lube:'gear.cLube',service:'gear.cService',wax:'gear.cWax',edge:'gear.cEdge',proof:'gear.cProof',other:'gear.cOther'};
const GR_IC={bike:'bike',trainer:'bike',runshoes:'run',hikeshoes:'hike',snowboard:'ski',ski:'ski',bikeshoes:'footsteps',skiboots:'footsteps',boardboots:'footsteps',snowboots:'footsteps',other:'bag'};
const GR_HUE={bike:'bike',trainer:'bike',runshoes:'run',hikeshoes:'hike',snowboard:'snow',ski:'snow',bikeshoes:'bike',skiboots:'snow',boardboots:'snow',snowboots:'snow'};
const GR_DEF={bike:'gear.defBike',trainer:'gear.defTrainer',bikeshoes:'gear.defShoe',runshoes:'gear.defRun',hikeshoes:'gear.defHike',snowboard:'gear.defBoard',ski:'gear.defSki',skiboots:'gear.defSkiBoot',boardboots:'gear.defBoardBoot',snowboots:'gear.defSki'};
const GR_SNOW={snowboard:1,ski:1,snowboots:1,skiboots:1,boardboots:1};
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
const GR_ART={thing:['bike','trainer','runshoes','hikeshoes','bikeshoes','snowboard','ski','snowboots','skiboots','boardboots','other'],
  part:['chain','cassette','chainring','crank','derailleur','groupset','drive','pads','tyre','cable','fork','saddle','insole','cleat','binding','skin','other']};
/* Gear itself, a bag (29 Dec, Ivan: «Да, іконки окей»), on its row in More and on a sport's page. */
const grGearPic=()=>'<span class="k-ic gr-pic" aria-hidden="true"><img class="gr-art" src="img/gear/gear.webp" alt=""></span>';
const GR_ARTOF={skiboots:'snowboots'};   // the old shared boots were drawn as an alpine ski boot
const grArt=x=>x&&(GR_ART[x.k==='part'?'part':'thing']||[]).indexOf(x.kind)>=0?'<img class="gr-art" src="img/gear/'+(x.k==='part'?'part-':'')+(GR_ARTOF[x.kind]&&x.k!=='part'?GR_ARTOF[x.kind]:x.kind)+'.webp" alt="">':'';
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
const grUsualLine=x=>{const s=grUsualSay(gearUsual(x));return s?'<span class="gr-usual">'+esc(s)+'</span>':''};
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
const grSub=(s,extra)=>(s.due?grDueTag()+'<br>':'')+[s.sub,extra].filter(Boolean).join(' · ')+(s.f!=null?grBar(s.f,s.due):'');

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
function viewGear(){
  const T=gearThings(), out=gearThings({out:true}), due=gearDue(), names=grNames(), shelf=gearShelf(), B=[];
  if(!T.length&&!out.length)B.push('<div class="card gr-first"><div class="gr-strip" aria-hidden="true">'+['bike','runshoes','ski','snowboard'].map(k=>grKindPic(k)).join('')+'</div><p class="sm muted">'+esc(t('gear.empty'))+'</p>'+uiBtn(t('gear.add'),'gearKindSheet()','primary')+'</div>');
  if(due.length)B.push(grSec('gear.due',uiList(due.map(function(c){
    const of=gearGet(c.of), th=of.k==='part'?gearGet(gearHost(of)):of, s=grStand(c);
    return uiRow({pic:grPic(th),raw:true,label:esc(of.k==='part'?grLabel(of):c.kind==='check'?grLabel(of):grLabel(c)),sub:(of.k==='thing'&&c.kind==='check'?'':'<span translate="no">'+esc(th.name)+'</span> · ')+s.sub,chev:true,onclick:grGo('gearItem',{id:th.id})})}))));
  GR_GROUPS.forEach(function(gp){const l=T.filter(x=>gp[1].indexOf(x.kind)>=0);if(l.length)B.push(grSec(gp[0],uiList(l.map(grThingRow))))});
  const rest=[], loose=T.length?grLoose().length:0, ask=names.filter(n=>n.g==null).length;
  if(loose)rest.push(uiRow({pic:uiPic('calendar'),raw:true,label:esc(t('gear.assignOld')),sub:esc(t('gear.noGearN',{n:loose})),chev:true,onclick:"go('gearOld')"}));
  if(names.length)rest.push(uiRow({pic:uiPic('label'),raw:true,label:esc(t('gear.fromFile')),sub:ask?esc(t('gear.fromFileN',{n:ask})):'',chev:true,onclick:"go('gearFile')"}));
  if(out.length)rest.push(uiRow({pic:uiPic('archive'),raw:true,label:esc(t('gear.retired')),value:fmtNum(out.length),chev:true,onclick:"go('gearOut')"}));
  if(shelf.length)B.push(grSec('gear.shelf',uiList(shelf.map(grPartRow))));
  if(rest.length)B.push(uiList(rest));
  return grScr('',{title:t('gear.title'),right:grIcBtn('plus',t('gear.add'),'gearKindSheet()')},B);
}
function viewGearOut(){
  const out=gearThings({out:true});
  return grScr('',{title:t('gear.retired')},[out.length?uiList(out.map(grThingRow)):'<div class="card"><p class="sm muted">'+esc(t('gear.gone'))+'</p></div>']);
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
/* A part's own reminder is its «check»; the first one, if there are more. */
const grCheck=id=>gearCare(id).find(c=>c.every)||null;
function grPartRow(p){
  const host=gearGet(gearHost(p)), c=grCheck(p.id), u=gearUsed(p.id), m=host?grMain(host.kind,u):u.km>0?'km':'days', on=p.on[p.on.length-1];
  const s=grStand(c,c&&!c.due&&c.left!=null?t('gear.leftIn',{v:grSay(c.left,c.every.m)}):''), from=on&&on.from?t('gear.since',{date:grDay(on.from)}):t('gear.fromStart');
  return uiRow({pic:grPartPic(p)||undefined,raw:true,label:esc(grLabel(p)),sub:(c?grSub(s):esc(from+' · '+t('gear.noRemind')))+(p.out?'':grUsualLine(p)),end:c?'':grBig(u[m],m),chev:true,onclick:grJs('gearPartSheet',p.id)});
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
/* The row opens the care's settings; the button beside it says it is done, now. */
function grCareRow(c){
  const s=grStand(c,c.last?t('gear.lastOn',{date:grDay(c.last)}):''), m=c.since.km>0?'km':c.since.days?'days':'h';
  const sub=(c.every?grSub(s):esc([grSay(c.since[m],m),c.last?t('gear.lastOn',{date:grDay(c.last)}):''].filter(Boolean).join(' · ')))+grUsualLine(gearGet(c.id));
  return'<div class="k-row gr-care"><button type="button" class="gr-hit" onclick="'+uiAttr(grGo('gearRem',{id:c.id}))+'"><span class="k-main"><span class="k-label">'+esc(grLabel(Object.assign({k:'care'},c)))+'</span><span class="k-sub">'+sub+'</span></span></button>'+
    '<button type="button" class="k-btn gr-do" aria-label="'+uiAttr(t('gear.didOf',{name:grLabel(Object.assign({k:'care'},c))}))+'" onclick="'+uiAttr(grJs('gearDid',c.id))+'">'+esc(t('gear.did'))+'</button></div>';
}
function gearDid(id){
  const was=gearGet(id); if(!was||!gearCareDone(id))return;
  haptic('tap');closeSheet();render();grToast(t('gear.didToast'),function(){grRestore([was])});
}
/* One switch per kind of sport: whether its new workouts take this thing. */
function grDefRows(x){
  return x.sports.map(function(s){
    const d=gearDefault(s,gearSlot(x)), on=!!d&&d.id===x.id;
    return switchRow(grSport(s),on,"gearDefTap('"+x.id+"','"+s+"')",{sub:on?t('gear.swOn'):d?t('gear.swOther',{name:d.name}):t('gear.swNone')});
  }).join('');
}
const gearDefTap=(id,s)=>function(v){
  const x=gearGet(id); if(!x)return;
  gearDefaultSet(s,v==='1'?id:'',null,gearSlot(x)); renderKeep();
};
function grRideRow(r,end){
  return uiRow({pic:sportPic(sportOfAct({type:r.type})),raw:true,label:esc(grSport(r.type)),sub:esc([dateY(r.date),r.min?actTime(r.min):''].filter(Boolean).join(' · ')),end:r.km?grBig(r.km,'km'):'',chev:!end,
    onclick:end||(r.sess?"histOpen('"+safeId(r.id)+"')":"actDetail('"+safeId(r.id)+"')")});
}
function viewGearItem(p){
  const x=gearGet(p&&p.id); if(!x||x.k!=='thing')return grGone();
  const u=gearUsed(x.id), P=gearParts(x.id), C=gearCare(x.id), R=gearRidesOf(x.id), parts=GEAR_KINDS[x.kind].parts, B=[], bike=x.kind==='bike', def=grDefSay(x);
  const line=x.out?t('gear.retiredOn',{date:grDay(x.out)}):[x.from?t('gear.since',{date:grDay(x.from)}):'',def].filter(Boolean).join(' · ');
  B.push('<div class="gr-h">'+grPic(x,1)+'<div><b>'+esc(t(GR_KIND[x.kind]))+'</b>'+(line?'<div class="tiny muted">'+esc(x.from&&!x.out?line:grCap(line))+'</div>':'')+'</div></div>');
  B.push(grFigures(x,u));
  /* the old shared snow boots: which they are, once (until then they count days on skis and on a board) */
  if(x.kind==='snowboots'&&!x.out)B.push(uiList([uiRow({pic:grKindPic('boardboots'),raw:true,label:esc(t('gear.bootAsk')),sub:esc(t('gear.bootAskSub')),chev:true,onclick:grJs('gearBootSheet',x.id)})]));
  /* the sizes printed on it: filled in on its form, whenever */
  if((GEAR_SIZES[x.kind]||[]).length)B.push(uiList([uiRow({pic:uiPic('ruler'),raw:true,label:esc(t('gear.sizeT')),sub:esc(grSizeSay(x)||t('gear.sizeSub')),chev:true,onclick:grGo('gearEdit',{id:x.id})})]));
  const care=C.map(grCareRow), shoe=GR_KIND[x.kind]&&/shoes|boots/.test(x.kind);
  if(!x.out)care.push(uiRow({pic:uiPic('plus'),raw:true,label:esc(t(shoe?'gear.addRemind':'gear.addCare')),onclick:grGo('gearRem',{of:x.id})}));
  const careSec=care.length?grSec(shoe?'gear.remind':'gear.care',uiList(care)):'';
  const due=y=>{const c=grCheck(y.id);return c&&c.due?1:0}, byDue=l=>l.slice().sort((a,b)=>due(b)-due(a));
  const sets=P.now.filter(y=>y.kind==='groupset'), inSet=y=>sets.some(g=>g.id===y.set), partRows=byDue(P.now.filter(y=>y.kind!=='groupset'&&!inSet(y))).map(grPartRow);
  const setLists=sets.map(g=>uiList([grPartRow(g)].concat(byDue(P.now.filter(y=>y.set===g.id)).map(grPartRow)))).join('');
  const Q=x.out?[]:gearQueue(x.id);
  if(!x.out){
    if(bike&&!P.now.length)partRows.push(uiRow({pic:uiPic('check'),raw:true,label:esc(t('gear.addSet')),chev:true,onclick:grGo('gearKit',{id:x.id})}));
    partRows.push(uiRow({pic:uiPic('plus'),raw:true,label:esc(t('gear.addPart')),onclick:grGo('gearPart',{g:x.id})}));
  }
  const partSec=(partRows.length||setLists)&&parts.length?grSec('gear.parts',setLists+uiList(partRows)):'';
  const queueSec=Q.length?grSec('gear.queue',uiList(Q.map(grQueueRow)),t('gear.queueSub')):'';
  if(bike)B.push(partSec,queueSec,careSec);else B.push(careSec,GR_SNOW[x.kind]||P.now.length?partSec:'',queueSec);
  if(!x.out&&x.sports.length)B.push(grSec('gear.forWhat',uiList([grDefRows(x)])));
  if(P.was.length)B.push(grSec('gear.history',uiList(P.was.map(grWasRow))));
  const last=R.slice(-2).reverse().map(r=>grRideRow(r));
  last.push(R.length?uiRow({pic:grPic(x),raw:true,label:esc(t('gear.allRides')),value:fmtNum(R.length),chev:true,onclick:grGo('gearAll',{id:x.id})}):uiRow({raw:true,label:esc(t('gear.noRides'))}));
  B.push(grSec('gear.recent',uiList(last)));
  const end=[];
  if(!x.out&&!bike&&!GR_SNOW[x.kind]&&!P.now.length)end.push(uiRow({pic:uiPic('plus'),raw:true,label:esc(t('gear.addPart')),onclick:grGo('gearPart',{g:x.id})}));
  end.push(x.out?uiRow({pic:uiPic('undo'),raw:true,label:esc(t('gear.backUse')),onclick:grJs('gearBackDo',x.id)}):uiRow({pic:uiPic('archive'),raw:true,label:esc(t('gear.retire')),sub:esc(t('gear.retireSub')),onclick:grJs('gearRetireDo',x.id)}));
  B.push(uiList(end));
  return grScr(grHue(x),{title:x.name,right:grIcBtn('edit',t('gear.edit'),grGo('gearEdit',{id:x.id}))},B);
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
function grSet(id,v){GRLIVE=Object.assign(grFields(),{[id]:v});haptic('tap');renderKeep()}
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
function grTake(m,v){GRLIVE=Object.assign(grFields(),{gr_m:m,gr_every:String(v)});haptic('tap');renderKeep()}
/* A typed number: 0 for an empty field, null for what is not one. */
const grNum=id=>{const e=document.getElementById(id), s=e?e.value.trim():'';if(!s)return 0;const n=decNum(s);return n==null||n<0?null:n};
const grStop=(id,msg)=>{const e=document.getElementById(id);if(e)e.focus();toast(msg,{kind:'warn'});return false};
/* {m, v}, null for no reminder, false after saying what is wrong. */
function grEveryRead(){
  const v=grNum('gr_every'); if(v==null)return grStop('gr_every',t('gear.badNum'));
  return v?{m:document.getElementById('gr_m').value,v:v}:null;
}
/* The list by kind: bikes, shoes, snow, the rest («відкриваєш gears папку, і в тебе там сноуборд, лижі, кросівки 1, кросівки 2,
   велосипед 1, велосипед 2»). */
const GR_GROUPS=[['gear.gBike',['bike','trainer']],['gear.gShoe',['runshoes','hikeshoes','bikeshoes']],['gear.gSnow',['snowboard','ski','skiboots','boardboots','snowboots']],['gear.gOther',['other']]];
/* Adding a thing (Ivan, 29 Dec: «все незручно додавати, незручно обирати, дуже багато кроків»): the kind first, in a popup
   with the drawings to swipe like «Мої зали», the usual ones there and the rest under «Ще»; then one short form: photo,
   brand and name, where it starts. Sizes, reminders and what it is used for by default are on its card, for later. */
const GR_PICK=['bike','trainer','runshoes','ski','snowboard','skiboots','boardboots'], GR_RARE=['hikeshoes','bikeshoes','other'];
const GR_MAIN=GR_PICK.concat(GR_RARE);
let GRK=0, GRKIN=false;        // the card in the middle of the popup; whether a choice there changes the form that is open
function gearKindSheet(inForm){
  GRKIN=inForm===true; const i=GR_PICK.indexOf(inForm===true?grVal('gr_kind',''):''); GRK=i<0?0:i;
  const cards=GR_PICK.map(k=>'<div class="gy-card"><button type="button" tabindex="-1" class="gy-in" aria-label="'+uiAttr(t(GR_KIND[k]))+'" onclick="'+uiAttr(grJs('gearKindGo',k))+'">'+grArt({k:'thing',kind:k})+'</button></div>').join('');
  sheet('<div class="gr grk"><h3>'+esc(t('gear.pickT'))+'</h3>'+uiStack(
    '<div class="gy-car" id="grkcar" onscroll="grKindMove()">'+cards+'</div>'+
    '<div class="gy-dots" id="grkdots">'+GR_PICK.map((k,j)=>'<button type="button" aria-label="'+uiAttr(t(GR_KIND[k]))+'" onclick="grKindSlide('+j+')"><b'+(j===GRK?' class="on"':'')+'></b></button>').join('')+'</div>',
    '<h2 class="grk-now" id="grknow" aria-live="polite">'+esc(t(GR_KIND[GR_PICK[GRK]]))+'</h2>',
    uiBtn(t('gear.pickGo'),'gearKindGo()','primary'),
    uiList([uiRow({pic:uiPic('more'),raw:true,label:esc(t('gear.pickMore')),sub:esc(t('gear.pickMoreSub')),chev:true,onclick:'gearKindMore()'})]))+'</div>');
  const c=document.getElementById('grkcar'); if(c&&c.firstElementChild){c.scrollLeft=GRK*c.firstElementChild.offsetWidth;grKindMove()}
}
function grKindSlide(i){const c=document.getElementById('grkcar');if(c&&c.firstElementChild)c.scrollTo({left:i*c.firstElementChild.offsetWidth,behavior:'smooth'})}
/* The card in the middle stands full size, the others wait smaller and dim beside it (gyMove, ui/screen-gyms.js). */
function grKindMove(){
  const c=document.getElementById('grkcar'); if(!c||!c.children.length)return;
  const w=c.firstElementChild.offsetWidth||1, x=c.scrollLeft/w, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  [].forEach.call(c.children,function(k,i){
    const d=Math.max(-1,Math.min(1,i-x)), n=k.firstElementChild;
    n.style.opacity=1-Math.abs(d)*.66;
    if(!calm)n.style.transform='translateX('+(d*7)+'%) scale('+(1-Math.abs(d)*.42)+')';
  });
  const at=Math.max(0,Math.min(GR_PICK.length-1,Math.round(x))); if(at===GRK&&c.dataset.at)return;
  GRK=at; c.dataset.at='1';
  [].forEach.call(document.querySelectorAll('#grkdots b'),function(b,i){b.classList.toggle('on',i===at)});
  const n=document.getElementById('grknow'); if(n)n.textContent=t(GR_KIND[GR_PICK[at]]);
}
function gearKindMore(){
  sheet('<div class="gr grk"><h3>'+esc(t('gear.pickMore'))+'</h3>'+uiList(GR_RARE.map(k=>uiRow({pic:grKindPic(k),raw:true,label:esc(t(GR_KIND[k])),chev:true,onclick:grJs('gearKindGo',k)})))+
    uiList([uiRow({pic:uiPic('back'),raw:true,label:esc(t('gear.pickT')),onclick:'gearKindSheet('+GRKIN+')'})])+'</div>');
}
function gearBootSheet(id){
  sheet('<div class="gr grk"><h3>'+esc(t('gear.bootAsk'))+'</h3>'+uiList(['skiboots','boardboots'].map(k=>uiRow({pic:grKindPic(k),raw:true,label:esc(t(GR_KIND[k])),onclick:grJs('gearBootIs',id,k)})))+'</div>');
}
function gearBootIs(id,k){haptic('tap');closeSheet();if(gearEdit(id,{kind:k}))render()}
function gearKindGo(k){
  k=typeof k==='string'?k:GR_PICK[GRK]; haptic('tap'); closeSheet();
  if(GRKIN&&document.getElementById('grform'))grSet('gr_kind',k);else go('gearEdit',{kind:k});
}
/* A day on the app's own wheels, said in full («29 грудня 2026»), never the browser's field that reads like a box of digits. */
const grDayLong=v=>v?fmtDate(v,{day:'numeric',month:'long',year:'numeric'}):'';
const grDate=(id,label,v,o)=>dtField(id,Object.assign({kind:'date',value:v||'',max:today(),label:label,empty:t('gear.dayPick'),track:true,show:grDayLong,onpick:function(d){grSet(id,d)}},o||{}));
/* Quick days under a date: today, the first workout of these sports, the season's or the year's start. */
function grQuick(id,first,snow){
  const y=+today().slice(0,4), m=+today().slice(5,7), start=snow?(m>=9?y:y-1)+'-09-01':y+'-01-01';
  const q=[['gear.qToday',today()],first?['gear.qFirst',first]:null,[snow?'gear.qSeason':'gear.qYear',start]].filter(Boolean);
  return'<div class="gr-quick">'+q.map(a=>'<button type="button" class="k-btn" onclick="'+uiAttr(grJs('grSet',id,a[1]))+'">'+esc(t(a[0]))+'</button>').join('')+'</div>';
}
/* Where a new thing starts: from nothing, from the workouts already in the account, or from a figure typed in. One of the
   three, so nothing is counted twice: taking workouts leaves the typed figure empty. */
function grStart(kind,K,sports){
  const st=grVal('gr_st','zero'), snow=GR_SNOW[kind], out=[uiHidden('gr_st','zero'),
    uiSeg({id:'grst',label:t('gear.startT'),cur:st,act:"grSet('gr_st',{v})",fit:true,items:[['zero',t('gear.stZero')],['past',t('gear.stPast')],['hand',t('gear.stHand')]]})];
  if(st==='zero')out.push(grNote(t('gear.stZeroSub')));
  if(st==='past'){
    const all=gearSpan({kind:kind,sports:sports},'0000-01-01',''), first=all.free.length?all.free[0].date:'';
    const from=grVal('gr_from',first||today()), to=grVal('gr_to',''), S=gearSpan({kind:kind,sports:sports},from,to), sum=gearSum(S.free), m=snow?'days':sum.km>0?'km':'h';
    out.push('<div class="k-stack">'+grDate('gr_from',t('gear.spanFrom'),from)+grQuick('gr_from',first,snow)+grDate('gr_to',t('gear.spanTo'),to,{empty:t('gear.spanToNow'),min:from})+'</div>');
    out.push('<div class="card gr-span" id="grspan"><b>'+esc(S.free.length?t('gear.spanN',{n:S.free.length,v:grSay(m==='days'?sum.days:sum[m],m)}):t('gear.spanNone'))+'</b>'+
      (S.busy?grNote(t('gear.spanBusy',{n:S.busy})):'')+grNote(t('gear.stPastSub'))+'</div>');
  }
  if(st==='hand'){
    out.push('<div class="k-stack">'+grTwo(snow?grField('gr_days',t('gear.baseDays'),'',{mode:'numeric',ph:'0',max:6}):grField('gr_km',t('gear.baseKm'),'',{mode:'decimal',ph:'0',max:8}),grField('gr_h',t('gear.baseH'),'',{mode:'decimal',ph:'0',max:7}))+grNote(t('gear.baseSub'))+'</div>');
    out.push(grDate('gr_from',t('gear.from'),grVal('gr_from','')));
  }
  return'<div class="k-stack">'+out.join('')+'</div>';
}
/* The sizes a maker prints (domain GEAR_SIZES), on the card's form only. */
const GR_SZ={len:['gear.szLen','numeric'],waist:['gear.szWaist','numeric'],radius:['gear.szRadius','decimal'],width:['gear.szWidth','numeric'],
  mondo:['gear.szMondo','decimal'],shoe:['gear.szShoe','decimal'],frame:['gear.szFrame',''],wheel:['gear.szWheel','']};
function grSizes(x){
  const l=GEAR_SIZES[x.kind]||[], z=x.size||{}; if(!l.length)return'';
  const f=k=>grField('gr_sz-'+k,t(GR_SZ[k][0]),z[k]||'',{mode:GR_SZ[k][1]||undefined,max:24});
  const rows=[]; for(let i=0;i<l.length;i+=2)rows.push(l[i+1]?grTwo(f(l[i]),f(l[i+1])):f(l[i]));
  return grSec('gear.sizeT','<div class="k-stack">'+rows.join('')+'</div>',t('gear.sizeSub'));
}
const grSizeSay=x=>{const z=x.size||{};return(GEAR_SIZES[x.kind]||[]).filter(k=>z[k]).map(k=>t(GR_SZ[k][0]).replace(/,.*$/,'')+' '+z[k]).join(' · ')};
function viewGearEdit(p){
  const id=p&&p.id, x=id?gearGet(id):null; if(id&&(!x||x.k!=='thing'))return grGone();
  const k0=x?x.kind:GEAR_KINDS[p&&p.kind]&&!GEAR_KINDS[p.kind].old?p.kind:'bike', kind=x?x.kind:grVal('gr_kind',k0), K=GEAR_KINDS[kind], b=x&&x.base||{}, snow=GR_SNOW[kind], B=[];
  let h='';
  if(!x)h+=uiHidden('gr_kind',k0)+uiList([uiRow({pic:grKindPic(kind),raw:true,label:esc(t(GR_KIND[kind])),value:esc(t('gear.kindCh')),chev:true,attr:'id="gr_kindrow"',onclick:'gearKindSheet(true)'})]);
  const has=x?x.pic==='own':!!grVal('gr_pic',''), src=x?'gear-'+x.id:'gear-new';
  h+=(x?'':uiHidden('gr_pic',''))+uiList([uiRow({pic:'<span class="k-ic" aria-hidden="true">'+icon('camera',20)+(has?'<img data-photo="'+safeId(src)+'" alt="">':'')+'</span>',raw:true,label:esc(t('gear.photo')),sub:esc(t('gear.photoSub')),value:t(has?'gear.photoNew':'gear.photoAdd'),chev:true,onclick:grJs('gearPhoto',id||'')}),
    x&&has?uiRow({pic:uiPic('trash'),raw:true,label:esc(t('gear.photoDel')),onclick:grJs('gearPhotoOff',x.id)}):''].filter(Boolean));
  h+=grTwo(grField('gr_brand',t('gear.brand'),x?x.brand||'':'',{max:GR_NAME_MAX,ph:t('gear.brandPh')}),grField('gr_name',t('gear.name'),x?x.name:'',{max:GR_NAME_MAX,ph:t('gear.namePh')}));
  const s0=x?x.sports.join(',')||'-':'-', spOn=grPicks(grVal('gr_sp',s0)), sports=kind==='other'?spOn:K.sports;
  if(x){
    h+='<div class="k-stack">'+grTwo(snow?grField('gr_days',t('gear.baseDays'),grNumV(b.days),{mode:'numeric',ph:'0',max:6}):grField('gr_km',t('gear.baseKm'),grNumV(b.km),{mode:'decimal',ph:'0',max:8}),grField('gr_h',t('gear.baseH'),grNumV(b.h),{mode:'decimal',ph:'0',max:7}))+grNote(t('gear.baseSub'))+'</div>';
    h+=grDate('gr_from',t('gear.from'),grVal('gr_from',x.from||''));
  }
  B.push('<div class="k-stack gr-form">'+h+'</div>');
  /* the kinds of sport: fixed by the kind of thing; for «something else» the person says them */
  if(kind==='other')B.push(uiHidden('gr_sp',s0)+grSec('gear.forWhat',uiList(Object.keys(ACT).map(s=>uiRow({pic:grTick(spOn.indexOf(s)>=0),raw:true,attr:'aria-pressed="'+(spOn.indexOf(s)>=0)+'"',label:esc(grSport(s)),onclick:grJs('grFlip','gr_sp',s)})))));
  /* new workouts of its sports take it, where nothing else is taken yet; changed on its card */
  if(!x){const slot=K.foot?'foot':'';B.push(uiHidden('gr_def-'+kind,K.sports.filter(s=>!gearDefault(s,slot)).join(',')||'-'))}
  if(!x)B.push(grStart(kind,K,sports));
  if(x)B.push(grSizes(x));
  if(x)B.push(uiList([uiRow({pic:uiPic('trash'),raw:true,cls:'gr-del',label:esc(t('gear.del')),onclick:grJs('gearDel',x.id)})]));
  const s=grScr(GR_HUE[kind]||'',{title:t(x?'gear.setT':'gear.newT'),bar:grSave('gearSave()')},B.filter(Boolean));
  return s.replace('<div class="gr">','<div class="gr" id="grform">');
}
const grFlipDef=(kind,s)=>function(){grFlip('gr_def-'+kind,s)};
function gearSave(){
  const e=grTop(), id=e.params&&e.params.id||'', x=id?gearGet(id):null, V=grFields(), kind=x?x.kind:V.gr_kind, snow=GR_SNOW[kind], st=x?'hand':V.gr_st||'zero';
  if(!V.gr_name.trim()){document.getElementById('gr_name').focus();toast(t('gear.namePh'),{kind:'warn'});return}
  const d=st==='hand'?grNum(snow?'gr_days':'gr_km'):0, h=st==='hand'?grNum('gr_h'):0; if(d==null)return void grStop(snow?'gr_days':'gr_km',t('gear.badNum')); if(h==null)return void grStop('gr_h',t('gear.badNum'));
  /* from zero: from today; from the workouts: the first day taken; typed in: the day said, if any */
  const from=st==='zero'?today():V.gr_from||'', to=st==='past'?V.gr_to||'':'';
  if(from&&!gearWhen(from))return void grStop('gr_from',t('gear.badDate'));
  const o={kind:kind,brand:(V.gr_brand||'').trim(),name:V.gr_name.trim(),from:from,base:Object.assign({},x&&x.base,snow?{days:d}:{km:d},{h:h})}, fid=grFormId();
  if(V.gr_sp)o.sports=grPicks(V.gr_sp);
  if(x){const z={};(GEAR_SIZES[x.kind]||[]).forEach(k=>{if(V['gr_sz-'+k]!=null)z[k]=V['gr_sz-'+k]});o.size=z;gearEdit(id,o);uiFormDone(fid);grDone();return}
  const nid=gearAdd(o); if(!nid)return;
  grPicks(V['gr_def-'+kind]).forEach(s=>gearDefaultSet(s,nid));
  uiFormDone(fid);
  if(V.gr_pic)grPicTake(nid);
  /* the workouts of the span are taken at once, with one Undo; any of them comes off on its own on «All workouts» */
  const span=st==='past'?gearSpan(gearGet(nid),from,to).free:[], was=span.length?gearAssign(span.map(r=>r.key),nid):null;
  NAV.pop();go('gearItem',{id:nid}); if(kind==='bike')go('gearKit',{id:nid});
  if(was&&was.length)grToast(t('gear.addedPast',{n:was.length}),function(){gearAssignBack(was)});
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
function gearKitHow(v){grP().how=v;renderKeep()}
function gearKitTap(k){const p=grP(), l=p.no||[];p.no=l.indexOf(k)<0?l.concat(k):l.filter(y=>y!==k);haptic('tap');renderKeep()}
function gearKitSince(v){grP().since=v==='1';renderKeep()}
function gearKitAdd(){const p=grP(), o=grKit(p);gearAddSet(p.id,GR_KIT[o.how].filter(k=>o.no.indexOf(k)<0),o.since);haptic('tap');navBack()}

/* ---------- one part ---------- */
function gearPartSheet(id){
  const x=gearGet(id); if(!x)return;
  const u=gearUsed(id), host=gearGet(gearHost(x)), c=grCheck(id), on=x.on[x.on.length-1], live=!x.out&&host&&!host.out, rows=[], r=(ic,label,js,sub)=>rows.push(uiRow({pic:uiPic(ic),raw:true,label:esc(label),sub:sub?esc(sub):'',onclick:js}));
  const say=[u.km>0||host&&grMain(host.kind,u)==='km'?grSay(u.km,'km'):'',grSay(u.h,'h'),host&&GR_SNOW[host.kind]?grSay(u.days,'days'):t('gear.workouts')+': '+fmtNum(u.n),on&&on.from?t('gear.since',{date:grDay(on.from)}):''].filter(Boolean).join(' · ');
  if(live){
    if(c)r('check',t('gear.checked'),grJs('gearDid',c.id),t('gear.checkedS'));
    const nx=gearQueue(host.id).find(y=>y.kind===x.kind);
    if(nx)r('repeat',t('gear.rotate'),grJs('gearRotateDo',id,nx.id),t('gear.rotateS',{name:grLabel(nx)}));
    r('repeat',t('gear.swap'),'closeSheet();'+grGo('gearSwap',{id:id}),t('gear.swapSub'));
  }
  if(!x.out&&grMoveTo(x).length)r(host&&host.kind!=='bike'?'other':'bike',t(!live?'gear.moveOn':host.kind==='bike'?'gear.move':'gear.moveAny'),grJs('gearMoveSheet',id),t('gear.moveSub'));
  if(live){
    r('archive',t('gear.off'),grJs('gearMoveDo',id,''),t('gear.offSub'));
    r('bell',c?t('gear.remindIs',{v:grSay(c.every.v,c.every.m)}):t('gear.remindNo'),'closeSheet();'+grGo('gearRem',c?{id:c.id}:{of:id}),c&&!c.due?grCap(t('gear.leftIn',{v:grSay(c.left,c.every.m)})):'');
  }
  r('edit',t('gear.partSet'),'closeSheet();'+grGo('gearPart',{id:id}));
  r('trash',t('gear.del'),grJs('gearDel',id));
  sheet('<div class="gr"><h3 translate="no">'+esc(grLabel(x))+'</h3><p class="gr-nt gr-lead">'+esc(say)+'</p>'+uiList(rows)+'</div>');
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
  const kinds=g?GEAR_KINDS[g.kind].parts:[], k0=x?x.kind:kinds[0], kind=grVal('gr_kind',k0), snow=g&&GR_SNOW[g.kind], b=x&&x.base||{}, B=[];
  let h=''; if(!x&&g&&!snow)B.push(grScanRow());
  if(!x)h+=uiHidden('gr_kind',k0)+grGrid('gr_kind',kind,kinds.map(k=>[k,GR_PART[k],grKindPic(k,1)]));
  h+=grTwo(grField('gr_brand',t('gear.brand'),x?x.brand||'':'',{max:GR_NAME_MAX,ph:t('gear.brandPh')}),grField('gr_name',t('gear.name'),x?x.name:'',{max:GR_NAME_MAX,ph:t(kind==='other'?'gear.namePh':'gear.partNote')}));
  h+=snow?grField('gr_days',t('gear.baseDays'),grNumV(b.days),{mode:'numeric',ph:t('gear.swapPh'),max:6}):grField('gr_km',t('gear.baseKm'),grNumV(b.km),{mode:'decimal',ph:t('gear.swapPh'),max:8});
  if(!x)h+=grField('gr_from',t('gear.partFrom'),today(),{type:'date',max:today()})+grNote(t('gear.partFromS'));
  const gs=!x&&g&&GEAR_SET_KINDS.indexOf(kind)>=0?gearParts(g.id).now.find(y=>y.kind==='groupset'):null, inS=gs&&grVal('gr_set',gs.id)!=='-';
  /* a second chain: it waits its turn by default, it does not stand on the bike beside the first */
  const same=!x&&g&&kind==='chain'?gearParts(g.id).now.find(y=>y.kind===kind):null, inQ=same&&grVal('gr_q','1')==='1';
  if(same)h+=uiHidden('gr_q',inQ?'1':'0')+switchRow(t('gear.inQueue'),inQ,'grQTap',{sub:t('gear.inQueueSub',{name:grLabel(same)})});
  if(gs&&!inQ)h+=uiHidden('gr_set',inS?gs.id:'-')+switchRow(t('gear.inSet',{name:grLabel(gs)}),inS,"grSetTap('"+gs.id+"')",{sub:t('gear.inSetSub')});
  B.push('<div class="k-stack gr-form">'+h+'</div>');
  if(!x)B.push(grSec('gear.every',grEvery(g.kind,null,gearUsualOn(g,kind))));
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
  if(kinds.indexOf(p.kind)>=0)cur.gr_kind=p.kind;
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
  const id=gearAddPart(p.g,{kind:kind,brand:V.gr_brand||'',name:V.gr_name,from:V.gr_from,base:base,set:V.gr_set&&V.gr_set!=='-'?V.gr_set:'',queue:V.gr_q==='1'}); if(!id)return;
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
function gearOldTap(i){const o=grOld(), r=o&&o.list[i];if(!r)return;grP().on=o.on.indexOf(r.key)<0?o.on.concat(r.key):o.on.filter(k=>k!==r.key);haptic('tap');renderKeep()}
function gearOldYear(y){const p=grP();p.y=y;p.n=0;renderKeep()}
function gearOldAll(){
  const o=grOld(), all={}; o.list.forEach(r=>{all[r.key]=1}); const rest=o.on.filter(k=>!all[k]), full=o.list.every(r=>o.on.indexOf(r.key)>=0);
  grP().on=full?rest:rest.concat(Object.keys(all));haptic('tap');renderKeep();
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
    .concat(uiRow({pic:uiPic('close'),raw:true,label:esc(t('gear.fileNot')),end:a.g===''?grTick(1):'',onclick:'gearFileSay('+i+",'')"}),uiRow({pic:uiPic('plus'),raw:true,label:esc(t('gear.add')),onclick:"closeSheet();gearKindSheet()"})))+'</div>');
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
