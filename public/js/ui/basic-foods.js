/* OVERHUMAN — basic foods as sliders of pictures (Add food)
   Ivan, 22 Dec: «ці базові продукти, що там є, вони мають бути слайдером. І вони повинні розбитись за категоріями,
   тобто напої, фрукти, овочі, м'ясо, dairy…»; of the calmer picture, basic-v5: «перший варіант краще». From the top: the
   person's most eaten, one slim row that is always there once the diary has something; the strip of groups; the chosen
   group's foods in two rows, sideways too; Drinks have their runs over them. A tap picks a food with its usual portion,
   one more tap adds one more; the tray under the list changes the amount, opens the food's page and logs everything
   together, with one Undo. The groups and portions are domain/food-basic.js; the groups' pictures data/basic-art.js, the
   foods' data/food-icons.js. */
const BZ_G={drinks:'food.bgDrinks',fruit:'food.bgFruit',veg:'food.bgVeg',meat:'food.bgMeat',dairy:'food.bgDairy',
  grain:'food.bgGrains',legume:'food.bgLegume',fat:'food.bgFats',other:'food.bgOther'};
const BZ_R={coffee:'food.cafG_coffee',tea:'food.cafG_tea',juice:'food.brJuice',milk:'food.brMilk',soda:'food.brSoda',water:'food.brWater'};
const bzG=k=>esc(t(BZ_G[k]));
const bzArt=(k,w)=>'<svg class="bzart" viewBox="0 0 72 52" width="'+w+'" height="'+Math.round(w*52/72)+'" aria-hidden="true">'+BASIC_ART[k]+'</svg>';
/* A basic food or a drink has its drawing; any other food on the plate (a search result, a scan, a recent) its own
   thumbnail, the photo of the product where there is one. */
const bzPic=(o,s)=>o.b||o.d?foodIcon(o.x.en||o.x.name,s):foodThumb(o.x,s);

const bzName=o=>baseName(o.x);
/* the amount as it is said: 2 pc, 30 ml, 2 × slice, 150 g */
function bzAmt(o,q){
  if(o.d)return fmtNum(o.ug*q)+' '+t('food.bzMl');
  if(!o.unit)return fmtNum(fnum(q))+' '+t('food.wrG');
  const n=/^з 1/.test(o.unit)?t('food.bzPc'):tr(unitShown(o.unit)).replace(/\s*\(.*\)$/,''); /* cyr-ok a stored unit name */
  return q===1||n===t('food.bzPc')||n===t('food.bzMl')?fmtNum(fnum(q,1))+' '+n:fmtNum(fnum(q,1))+' × '+n;
}

/* The pick is what is on screen now, not a choice to keep: like the diary's (FSEL) it lives here and is gone on reload.
   It stays while the search is left and opened again; one made for the diary is not carried into a dish, nor back. */
let BZSEL=[], BZCUR=null, BZDISH=false, BZREST=false;
/* The plate (Ivan, 28 Dec: «щоб збиралася тарілка спочатку, а потім воно все одним паком, додавалося однією кнопкою»).
   The same pick, made for the diary, now holds any food: a basic tile, a row's +, a food's page, a scan. It is kept as
   it changes, the way an unfinished form is (core/drafts.js, never synced): iOS stops the app in the background and a
   plate of six things is not a thing to lose. A dish's pick is not kept: the dish has its own draft. */
const PLATE_ID='plate';
function bzKeep(){
  if(BZDISH||typeof formDraftPut!=='function')return;
  formDraftPut(PLATE_ID,{pl:BZSEL.length?JSON.stringify(BZSEL.map(function(s){
    return{k:s.k,q:s.q,x:s.o.b||s.o.d?null:s.o.x,u:s.o.unit,ug:s.o.ug,st:s.o.step}})):''});
}
/* What was on the plate, put back once after a restart. A read: it writes nothing. */
function bzRestore(){
  if(BZREST||BZDISH||BZSEL.length)return;
  BZREST=true;
  const r=typeof formDraftOf==='function'?formDraftOf(PLATE_ID):null; if(!r||!r.f||!r.f.pl)return;
  let l=[]; try{l=JSON.parse(r.f.pl)}catch(e){return}
  (Array.isArray(l)?l:[]).forEach(function(v){
    if(!v||typeof v.k!=='string'||!(+v.q>0)||bzSel(v.k))return;
    let o=null;
    if(/^[bd]:/.test(v.k)){o=basicItem(v.k);if(o&&v.u!==o.unit){o=Object.assign({},o,{unit:v.u||null,ug:+v.ug>0?+v.ug:1,step:+v.st>0?+v.st:50})}}
    else if(v.x&&typeof v.x==='object'&&v.x.per&&typeof v.x.name==='string')o={k:v.k,x:v.x,unit:v.u||null,ug:+v.ug>0?+v.ug:1,q0:+v.q,step:+v.st>0?+v.st:50};
    if(o)BZSEL.push({k:v.k,o:o,q:+v.q});
  });
  BZCUR=BZSEL.length?BZSEL[BZSEL.length-1].k:null;
}
/* Which pick is on screen: the diary's plate, or a dish's ingredients, or a recipe's swap. */
function bzMode(){
  const to=rcpPicking()?'swap':rcPicking();
  if(BZDISH!==to){BZDISH=to;BZSEL=[];BZCUR=null;BZREST=false}
  if(!BZDISH)bzRestore();
}
/* Any food as a line of the plate: in the unit it was chosen in (2 slices, 1 serving), else in grams. */
function bzItemOf(f,g,un,qty){
  /* foodUnits lists millilitres (a drink) and grams first; a unit after them is the food's own. */
  const us=foodUnits(f), i=un?us.findIndex(function(x){return x.n===un}):-1, u=i>=(isLiquidFood(f)?2:1)?us[i]:null;
  const o={k:'f:'+foodKey(f),x:f,unit:null,ug:1,q0:Math.round(g*10)/10,step:g<100?10:50};
  if(u&&+qty>0&&+u.g>0){o.unit=u.n;o.ug=+u.g;o.q0=+qty;o.step=1}
  return o;
}
/* A food onto the plate; the same food again takes the new amount. */
function bzPut(o){
  const s=bzSel(o.k);
  if(s){s.o=o;s.q=o.q0}else BZSEL.push({k:o.k,o:o,q:o.q0});
  BZCUR=o.k;bzKeep();
}
const bzSel=k=>BZSEL.find(function(s){return s.k===k});
const bzCheck=s=>s?icon('check',12,0,true):'';
function bzTile(o){
  const s=bzSel(o.k);
  return'<button type="button" class="bzt'+(s?' on':'')+'" data-k="'+o.k+'" aria-pressed="'+!!s+'" onclick="bzTap(\''+o.k+'\')">'+
    bzPic(o,30)+'<span class="bztxt"><span class="bzn">'+esc(bzName(o))+'</span><span class="bza num">'+esc(bzAmt(o,s?s.q:o.q0))+'</span></span>'+
    '<span class="bzck" aria-hidden="true">'+bzCheck(s)+'</span></button>';
}
/* One of the most eaten: its picture and the short name (the part before the comma), said in full to VoiceOver. */
function bzChip(o){
  const s=bzSel(o.k), n=bzName(o);
  return'<button type="button" class="bzt bzc'+(s?' on':'')+'" data-k="'+o.k+'" aria-pressed="'+!!s+'" aria-label="'+esc(n)+'" onclick="bzTap(\''+o.k+'\')">'+
    bzPic(o,20)+'<span class="bzn">'+esc(n.split(',')[0])+'</span><span class="bzck" aria-hidden="true">'+bzCheck(s)+'</span></button>';
}
const bzTilesHtml=ks=>ks.map(basicItem).filter(Boolean).map(bzTile).join('');
/* What stands under the groups: the chosen one's foods, over the drinks the switch of their runs. */
function bzUnder(){
  const g=basicGroup(), r=basicRun(), dr=g==='drinks';
  return(dr?'<div class="hstrip bzs bzsw" id="bzr" role="group" aria-label="'+bzG(g)+'">'+BASIC_RUNS.map(function(x){
      return'<button type="button" class="'+(x.k===r?'on':'')+'" data-r="'+x.k+'" aria-pressed="'+(x.k===r)+'" onclick="bzRun(\''+x.k+'\')">'+esc(t(BZ_R[x.k]))+'</button>'}).join('')+'</div>':'')+
    '<div class="hstrip bzs bz2" id="bzf" role="group" aria-label="'+(dr?esc(t(BZ_R[r])):bzG(g))+'">'+bzTilesHtml(dr?basicRunKeys(r):basicKeys(g))+'</div>';
}
/* The groups' strip. Holding a group lifts it to be moved along the strip: the Health day strip's own hold and drag
   (data-hthold, ui/screen-health.js), which calls bzMoved with the new order. */
function bzGroups(){
  const g=basicGroup();
  return basicOrder().map(function(k){
    return'<button type="button" class="bzg'+(g===k?' on':'')+'" data-g="'+k+'" data-k="'+k+'" data-htile aria-pressed="'+(g===k)+'" onclick="bzOpen(\''+k+'\')">'+
      bzArt(k,67)+'<span class="bzgn">'+bzG(k)+'</span></button>'}).join('');
}
function bzBlock(){
  bzMode();
  const often=basicOften().map(basicItem).filter(Boolean);
  return(often.length?'<div class="hstrip bzs bzq" id="bzq" role="group" aria-label="'+esc(t('food.bgOften'))+'"><span class="bzql" aria-hidden="true">'+esc(t('food.bgOften'))+'</span>'+often.map(bzChip).join('')+'</div>':'')+
    '<div class="bzhd"><div class="sublabel" id="bz_h">'+esc(t('food.secBasic'))+'</div>'+
      '<button type="button" class="iconbtn plain" aria-label="'+esc(t('food.bzOrder'))+'" onclick="bzOrderSheet()">'+icon('drag',18)+'</button></div>'+
    '<div class="hstrip bzs" id="bzg" data-hthold="1" data-htdrop="bzMoved" role="group" aria-labelledby="bz_h">'+bzGroups()+'</div>'+
    '<div id="bzu">'+bzUnder()+'</div>';
}
/* The strip in its new order, left where it was scrolled to. */
function bzRegroup(){const s=$('#bzg');if(s){const x=s.scrollLeft;s.innerHTML=tr(bzGroups());s.scrollLeft=x}}
function bzMoved(ids){basicOrderSet(ids);bzRegroup()}
/* The same order without the long hold: a row each, moved by its arrows (VoiceOver, a keyboard) or held and dragged up
   and down, and the way back to the usual order while it is not that. */
function bzOrderSheet(){
  const o=basicOrder();
  sheet('<h3>'+esc(t('food.bzOrder'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(t('food.bzOrderHint'))+'</p>'+
    '<div class="menu roword" id="bzord" data-sort="bzRowMove" data-sortarg="">'+o.map(function(k,i){
      const b=function(d,ic,key,off){return'<button type="button" class="iconbtn plain" data-mv="'+k+d+'" aria-label="'+esc(t(key,{name:t(BZ_G[k])}))+'"'+(off?' disabled':'')+' onclick="bzRowStep('+i+','+d+')">'+icon(ic,18)+'</button>'};
      return'<div class="rorow bzrow" data-sortrow><span aria-hidden="true">'+bzArt(k,40)+'</span><span class="grow"><b>'+bzG(k)+'</b></span>'+
        b(-1,'up','food.bzUp',!i)+b(1,'down','food.bzDown',i===o.length-1)+'</div>'}).join('')+'</div>'+
    '<div class="k-stack bzordb">'+(basicOrderOwn()?uiBtn(t('food.bzUsual'),'bzUsual()','ghost'):'')+uiBtn(t('plans.done'),'closeSheet()','primary')+'</div>');
}
function bzRowMove(_,from,to){const o=basicOrder(), k=o.splice(from,1)[0];o.splice(to,0,k);bzMoved(o);bzOrderSheet()}
function bzRowStep(i,d){
  const k=basicOrder()[i]; bzRowMove('',i,i+d);
  /* the focus stays on the row that moved, for VoiceOver and a keyboard */
  const b=$('[data-mv="'+k+d+'"]'), c=b&&!b.disabled?b:$('[data-mv="'+k+(-d)+'"]'); if(c)c.focus();
}
function bzUsual(){basicOrderSet(BASIC_GROUPS.map(function(g){return g.k}));bzRegroup();bzOrderSheet()}
/* A group chosen: its foods come in under it, the strip of groups stays where the finger left it. */
function bzOpen(g){
  const i=$('#sq'); if(i)i.blur();
  viewSet('food.basics',g);
  document.querySelectorAll('.bzg').forEach(function(b){const on=b.dataset.g===g;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
  const u=$('#bzu'); if(u)u.innerHTML=tr(bzUnder());
  bzSee('#bzg');bzSee('#bzr');
}
/* A run of drinks chosen: the switch stays where it is, its drinks change under it. */
function bzRun(r){
  const i=$('#sq'); if(i)i.blur();
  const s=$('#bzr'), x=s?s.scrollLeft:0;
  viewSet('food.basicsRun',r);
  const u=$('#bzu'); if(u)u.innerHTML=tr(bzUnder());
  const n=$('#bzr'); if(n)n.scrollLeft=x;
  bzSee('#bzr');
  const b=$('#bzr .on'); if(b)b.focus({preventScroll:true});
}
/* The chosen one stands whole in its strip, with a piece of the next one beside it. */
function bzSee(id){
  const s=$(id), e=s&&s.querySelector('.on'); if(!e)return;
  const l=e.offsetLeft-s.offsetLeft, r=l+e.offsetWidth, peek=48;
  if(l-peek<s.scrollLeft)s.scrollLeft=Math.max(0,l-peek);
  else if(r+peek>s.scrollLeft+s.clientWidth)s.scrollLeft=r+peek-s.clientWidth;
}
function bzTap(k){
  const i=$('#sq'); if(i)i.blur();
  const s=bzSel(k), o=basicItem(k); if(!o)return;
  if(rcpPicking()){rcpPicked(o.x);return}   // one food for a recipe's ingredient, in the recipe's own amount
  if(s){if(foodAmountOk((s.q+s.o.step)*s.o.ug))s.q+=s.o.step}else BZSEL.push({k:k,o:o,q:o.q0});
  const was=!!$('.bztray');
  BZCUR=k;bzKeep();bzMark();
  /* On a small phone the tray that has just come would stand over the tile under the finger: the block moves up whole,
     its title under the search buttons. */
  const b=was?null:$('#bzf .bzt.on[data-k="'+k+'"]'), f=b&&b.closest('.bzs'), l=$('#sres');
  if(f&&f.getBoundingClientRect().bottom>l.getBoundingClientRect().bottom){$('.bzhd').scrollIntoView({block:'start'});f.scrollIntoView({block:'nearest'})}
}
function bzDrop(k){BZSEL=BZSEL.filter(function(s){return s.k!==k});if(BZCUR===k)BZCUR=BZSEL.length?BZSEL[BZSEL.length-1].k:null}
function bzStep(d){
  const s=bzSel(BZCUR); if(!s)return;
  const q=s.q+d*s.o.step;
  if(q<=0)bzDrop(s.k);else if(foodAmountOk(q*s.o.ug))s.q=q;
  bzKeep();bzMark();
}
/* The amount typed on the pad: pieces, grams, or a drink's millilitres. */
function bzTyped(v){
  const s=bzSel(BZCUR), n=decNum(v); if(!s||!(n>0))return;
  const q=s.o.d?n/s.o.ug:n; if(!foodAmountOk(q*s.o.ug))return;
  s.q=q;bzKeep();bzTiles();
  $('.bztm').textContent=bzLine(s);$('#bzadd').textContent=BZDISH?bzAddTxt():plateAddTxt();
}
function bzClear(){BZSEL=[];BZCUR=null;bzKeep();bzMark()}
function bzFocus(k){BZCUR=k;bzMark()}
/* The food's own page, for its full contents and any unit: the way a tap on its row led there. */
function bzPage(){const s=bzSel(BZCUR);if(!s)return;const f=s.o.x;bzDrop(s.k);bzKeep();openPortion(f)}
/* Only the tiles' marks and amounts change: nothing is redrawn under the finger. */
function bzTiles(){
  document.querySelectorAll('.bzt').forEach(function(b){
    const s=bzSel(b.dataset.k), o=s?s.o:basicItem(b.dataset.k);
    b.classList.toggle('on',!!s);b.setAttribute('aria-pressed',String(!!s));
    b.querySelector('.bzck').innerHTML=bzCheck(s);
    const a=b.querySelector('.bza'); if(a)a.textContent=bzAmt(o,s?s.q:o.q0); /* the slim row says no amount */
  });
}
const bzGr=s=>s.q*s.o.ug, bzKcal=s=>s.o.x.per.kcal*bzGr(s)/100;
const bzLine=s=>bzAmt(s.o,s.q)+(s.o.unit?' · '+fmtNum(fnum(bzGr(s)))+' '+t('food.wrG'):'')+' · '+t('food.kcalN',{n:fmtNum(Math.round(bzKcal(s)))});
/* Where the plate goes and what its button says: "Add to Lunch · 640 kcal". */
let PLW=null;
const plMeals=()=>dayMeals(foodDay()).filter(function(m){return!m.none});
function plateWhen(){
  const ms=plMeals();
  let w=PLW||(FMEAL&&ms.some(function(m){return m.id===FMEAL})?FMEAL:pickTime()!=null?'time':'now'), t0;
  const m0=ms.find(function(m){return m.id===w});
  if(w==='time')t0=pickTime()!=null?pickTime():minsNow();
  else if(m0)t0=pfMealT(m0);
  else{w='now';t0=minsNow()}
  const id=m0?w:mealOfEntry({t:t0},ms), m=ms.find(function(x){return x.id===id});
  return{w:w,t:t0,mid:m0?w:null,meal:m?mealName(m):null};
}
const bzKcalAll=()=>Math.round(BZSEL.reduce(function(a,s){return a+bzKcal(s)},0));
function plateAddTxt(){
  const w=plateWhen(), kcal=fmtNum(bzKcalAll());
  return w.meal?t('food.plateAddTo',{meal:w.meal,kcal:kcal}):t('food.plateAddAt',{time:hmOf(w.t),kcal:kcal});
}
/* The plate's button: the bowl, and how many foods are on it. */
function plateBtn(){
  return'<button type="button" class="bzplate" aria-label="'+esc(t('food.plateOpen',{n:BZSEL.length}))+'" onclick="plateOpen()">'+icon('bowl',26)+
    '<span class="bzpn num" aria-hidden="true">'+BZSEL.length+'</span></button>';
}
const bzAddTxt=()=>t('food.bzAdd',{n:BZSEL.length,kcal:fmtNum(Math.round(BZSEL.reduce(function(a,s){return a+bzKcal(s)},0)))});
/* What the search keeps under its list (searchDef foot): the tray, while anything is picked. */
function bzTray(){
  bzMode();
  if(!bzSel(BZCUR)&&BZSEL.length)BZCUR=BZSEL[BZSEL.length-1].k;
  const s=bzSel(BZCUR); if(!s)return'';
  const nm=bzName(s.o);
  return uiBar('<div class="bztray" role="group" aria-label="'+esc(t('food.picked',{n:BZSEL.length}))+'">'+
    '<div class="bztr"><button type="button" class="bzto" aria-label="'+esc(t('food.bzPage',{name:nm}))+'" onclick="bzPage()">'+bzPic(s.o,36)+
      '<span class="bztx"><span class="bztn">'+esc(nm)+'</span><span class="bztm num">'+esc(bzLine(s))+'</span></span></button>'+
      '<span class="bzst"><button type="button" aria-label="'+esc(t('food.bzLess',{name:nm}))+'" onclick="bzStep(-1)">'+icon(s.q<=s.o.step?'trash':'minus',18)+'</button>'+
      uiPadField({id:'bz_q',value:fmtNum(fnum(s.o.d?bzGr(s):s.q,1)),label:t('food.bzQty',{name:nm}),max:5,oninput:'bzTyped(this.value)'})+
      '<button type="button" aria-label="'+esc(t('food.bzMoreA',{name:nm}))+'" onclick="bzStep(1)">'+icon('plus',18)+'</button></span></div>'+
    '<div class="bztr">'+(BZDISH?'<button type="button" class="iconbtn plain" aria-label="'+esc(t('food.pickNone'))+'" onclick="bzClear()">'+icon('close',18)+'</button>':plateBtn())+
      '<div class="hstrip bzth">'+BZSEL.map(function(x){return'<button type="button" class="'+(x.k===BZCUR?'on':'')+'" aria-pressed="'+(x.k===BZCUR)+'" aria-label="'+esc(bzName(x.o))+'" onclick="bzFocus(\''+x.k+'\')">'+bzPic(x.o,30)+'</button>'}).join('')+'</div>'+
      '<button type="button" class="k-btn primary" id="bzadd" onclick="bzAddAll()">'+esc(BZDISH?bzAddTxt():plateAddTxt())+'</button></div></div>');
}
function bzMark(){
  const isl=document.getElementById('island');if(isl&&isl.dataset.plate&&+isl.dataset.plate!==BZSEL.length)isl.remove();
  bzTiles();
  if(document.getElementById('kpad'))padClose();
  const f=$('#sfoot'); if(!f)return;
  const was=!!f.firstChild, h=$('.bzth'), x=h?h.scrollLeft:0;
  f.innerHTML=tr(bzTray());
  const n=$('.bzth'); if(!n)return;
  if(!was)$('.bztray').classList.add('in');
  n.scrollLeft=x;
  const on=n.querySelector('.on'), l=on?on.offsetLeft-n.offsetLeft:0;
  if(on&&(l<n.scrollLeft||l+on.offsetWidth>n.scrollLeft+n.clientWidth))n.scrollLeft=l;
}
/* The tray into the diary, or into the dish being made; then it is empty. Undo takes all of it back at once. */
function bzAddAll(){
  const list=BZSEL; if(!list.length)return;
  const w=BZDISH?null:plateWhen();
  BZSEL=[];BZCUR=null;
  if(rcPicking()){
    list.forEach(function(s){rcPut(s.o.x,bzGr(s))});
    toast(t('food.bzAdded',{n:list.length}),{kind:'ok'});return;
  }
  const ids=[]; let tip=null;
  list.forEach(function(s){
    LASTADD=null;
    tip=logFood(Object.assign(foodCore(s.o.x),{name:bzName(s.o),date:foodDay(),t:w.t,g:Math.round(bzGr(s)*10)/10,
      qty:s.o.unit?s.q:null,unit:s.o.unit,mid:w.mid}))||tip;
    if(LASTADD)ids.push(LASTADD.id);
  });
  bzKeep();PLW=null;
  /* The meal is made: back to the day it went into, the way a food's own Add goes (savePortion). */
  if(NAV.length&&NAV[NAV.length-1].screen==='plate'){
    while(NAV.length&&/^(plate|portion|search)$/.test(NAV[NAV.length-1].screen))NAV.pop();
    render();
  }else bzMark();
  if(tip){junkSheet(tip);return}
  toast(t('food.bzAdded',{n:ids.length}),{sub:list.map(function(s){return bzName(s.o)}).join(', '),kind:'ok',
    action:{label:t('train.undo'),fn:function(){bzUndo(ids)}}});
}
function bzUndo(ids){
  const gone=function(e){return ids.indexOf(e.id)>=0};
  ST.food.log.filter(gone).forEach(function(e){dropRec('food',e.id)});
  ST.food.log=ST.food.log.filter(function(e){return!gone(e)});
  save();if(!$('#srch'))render();
}

/* ---------- the plate's own screen ----------
   Everything collected, to look over before it goes in: the totals, each food with its amount, where it goes, and one
   button. A screen of its own (its amounts take typing), left with Back to the search it came from. */
function plateOpen(){bzMode();if(!BZSEL.length)return;go('plate')}
function plateStep(k,d){
  const s=bzSel(k); if(!s)return;
  const q=s.q+d*s.o.step;
  if(q<=0)bzDrop(k);else if(foodAmountOk(q*s.o.ug))s.q=q;
  bzKeep();haptic('light');render();
}
function plateTyped(k,v){
  const s=bzSel(k), n=decNum(v); if(!s||!(n>0))return;
  const q=s.o.d?n/s.o.ug:n; if(!foodAmountOk(q*s.o.ug))return;
  s.q=q;bzKeep();
  const r=document.querySelector('[data-pl="'+safeId(k)+'"] .k-sub'); if(r)r.textContent=bzLine(s);
  const b=$('#pl_add'); if(b)b.textContent=plateAddTxt();
  const n0=$('#pl_kcal'); if(n0)n0.textContent=fmtNum(bzKcalAll());
}
function plateClear(){
  confirmSheet(t('food.plateClear'),t('food.plateClearP'),t('food.plateClearYes'),function(){bzClear();navBack()});
}
function plateWhenSheet(){
  const w=plateWhen();
  sheet('<h3>'+esc(t('food.plateWhere'))+'</h3>'+'<div class="pfwsh">'+uiStack(
    uiList([pfWhenRow('now',t('food.whenNow'),hmOf(minsNow()),w.w==='now',{onclick:"plateWhenPick('now')"})]),
    uiList(plMeals().map(function(m){return pfWhenRow(m.id,mealName(m),hmOf(pfMealT(m)),w.w===m.id,{onclick:"plateWhenPick('"+esc(m.id)+"')"})}),t('food.whenMeals')))+'</div>');
}
function plateWhenPick(id){PLW=id;closeSheet();render()}
function viewPlate(){
  bzMode();
  if(!BZSEL.length)return navDropDead(/^plate$/);
  const sum=function(n){return Math.round(BZSEL.reduce(function(a,s){return a+(+s.o.x.per[n]||0)*bzGr(s)/100},0))};
  const tot='<div class="card pltot">'+[['pl_kcal',bzKcalAll(),t('food.plateKcal')],['',sum('p'),t('food.mP')],['',sum('f'),t('food.mF')],['',sum('c'),t('food.mC')]].map(function(x){
    return'<div><b class="num"'+(x[0]?' id="'+x[0]+'"':'')+'>'+fmtNum(x[1])+'</b><span class="tiny dim">'+esc(x[2])+'</span></div>'}).join('')+'</div>';
  const rows=BZSEL.map(function(s){
    const nm=bzName(s.o);
    return uiRow({cls:'platerow',attr:'data-pl="'+safeId(s.k)+'"',pic:bzPic(s.o,40),label:esc(nm),sub:esc(bzLine(s)),raw:true,
      end:'<span class="bzst"><button type="button" aria-label="'+esc(t('food.bzLess',{name:nm}))+'" onclick="plateStep(\''+s.k+'\',-1)">'+icon(s.q<=s.o.step?'trash':'minus',18)+'</button>'+
        uiPadField({id:'pl_'+safeId(s.k),value:fmtNum(fnum(s.o.d?bzGr(s):s.q,1)),label:t('food.bzQty',{name:nm}),max:5,oninput:'plateTyped(\''+s.k+'\',this.value)'})+
        '<button type="button" aria-label="'+esc(t('food.bzMoreA',{name:nm}))+'" onclick="plateStep(\''+s.k+'\',1)">'+icon('plus',18)+'</button></span>'});
  });
  const w=plateWhen();
  const body=uiStack(tot,uiList(rows,t('food.plateN',{n:BZSEL.length})),
    uiList([uiRow({pic:uiPic('plus'),label:esc(t('food.plateMore')),raw:true,onclick:'navBack()'})]));
  const bar='<div class="platebar">'+uiList([uiRow({pic:uiPic('clock'),label:esc(t('food.plateWhere')),raw:true,chev:true,onclick:'plateWhenSheet()',
      attr:'id="pl_when" aria-haspopup="dialog"',end:'<b class="k-value num">'+esc(w.meal?t('food.whenShown',{what:w.meal,time:hmOf(w.t)}):hmOf(w.t))+'</b>'})])+
    uiBtn(plateAddTxt(),'bzAddAll()','primary',' id="pl_add"')+'</div>';
  return uiScreen({title:t('food.plateT'),body:body,bar:bar,
    right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('food.plateClear'))+'" onclick="plateClear()">'+icon('trash',20)+'</button>'});
}
