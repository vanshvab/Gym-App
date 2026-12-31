/* OVERHUMAN — Food › Recipes: the catalogue, and a recipe's own page

   The catalogue is six rows of picture cards, one for each meal of the day (data/recipes.js), narrowed by a meal, a
   level, what is in the dish and the hearts. The person's own recipes stand over it, one list: the dishes they made
   (saveDish) and the recipes of ours they changed for themselves. Without any the page ends as it always did
   (viewRecipes, ui/screen-sport.js). A recipe's page: the picture, what a portion holds, the ingredients for the portions chosen,
   the steps, and "Add to diary", which hands the dish to the same portion page every food goes through — nothing is
   stored that a dish of one's own would not store.

   Every figure comes from domain/recipe-rules.js. No words lie over a picture: the credit, or "Illustration" for the
   ones made with AI, stands under it. Layer rule: UI only. */

const rcpT=(key,p)=>t(key,p);   // a key whose end is an id of the catalogue: 'recipes.meal.'+meal
const rcpName=id=>rcpT('recipes.r.'+id+'.name');
const rcpKcal=m=>Math.round(m.kcal), rcpG=x=>Math.round(x);
function rcpTime(r){return t(r.wait==='night'?'recipes.minNight':'recipes.min',{m:recipeMin(r)})}
/* The picture: a card picks between 480 and 720 pixels (a card on a 3x phone is about 770 wide), a recipe's page may
   also take the full 1200. */
function rcpPic(id,sizes,card){
  const p='/img/recipes/'+id;
  return'<img class="rcp-img" src="'+p+'-s.webp" srcset="'+p+'-s.webp 480w, '+p+'-m.webp 720w'+(card?'':', '+p+'.webp 1200w')+'" sizes="'+sizes+'" width="480" height="360" alt="" decoding="async"'+(card?' loading="lazy"':'')+'>';
}

/* ---------- what is chosen ---------- */
function rcpQuery(){
  const meal=viewOf('rcp.meal',''), level=viewOf('rcp.level',''), tags=String(viewOf('rcp.tags','')).split(',');
  return{meal:RECIPE_MEALS.indexOf(meal)>=0?meal:'',level:RECIPE_LEVELS.indexOf(level)>=0?level:'',
    tags:RECIPE_TAGS.filter(function(k){return tags.indexOf(k)>=0}),fav:viewOf('rcp.fav',0)===1};
}
function rcpFilterBar(q){
  const btn=function(id,on,text,label,js){
    return'<button type="button" class="rcp-f'+(on?' on':'')+'" id="'+id+'" aria-haspopup="dialog" aria-label="'+esc(label)+'" onclick="'+js+'"><span>'+esc(text)+'</span>'+icon('down',16)+'</button>'};
  const meal=q.meal?rcpT('recipes.meal.'+q.meal):t('recipes.meals');
  const n=q.tags.length, first=q.level?rcpT('recipes.lv.'+q.level):n?rcpT('recipes.lb.'+q.tags[0]):t('recipes.levels'), more=q.level?n:n-1;
  const lev=more>0?t('recipes.plus',{v:first,k:more}):first;
  return'<div class="rcp-fs">'+btn('rcp_fm',!!q.meal,meal,t('recipes.filterMealNow',{v:meal}),'rcpMealSheet()')+
    btn('rcp_fl',!!(q.level||n),lev,t('recipes.filterLevelNow',{v:lev}),'rcpLevelSheet()')+
    '<button type="button" class="rcp-f rcp-fh'+(q.fav?' on':'')+'" id="rcp_ff" aria-pressed="'+q.fav+'" aria-label="'+esc(t('recipes.favOnly'))+'" onclick="rcpFavOnly()">'+icon('heart',20)+'</button></div>';
}
const rcpTick=on=>'<span class="pftick">'+(on?icon('check',18):'')+'</span>';
function rcpMealSheet(){
  const q=rcpQuery();
  sheet('<h3>'+esc(t('recipes.filterMeal'))+'</h3><div class="rcp-shl">'+uiList([''].concat(RECIPE_MEALS).map(function(k){
    const on=q.meal===k;
    return uiRow({raw:true,label:esc(k?rcpT('recipes.meal.'+k):t('recipes.meals')),onclick:"rcpMeal('"+k+"')",attr:'aria-pressed="'+on+'"',end:rcpTick(on)})}))+'</div>');
}
function rcpMeal(k){viewSet('rcp.meal',k);closeSheet();render();window.scrollTo(0,0)}
function rcpLevelSheet(){
  const q=rcpQuery(), n=recipeFind(q).length;
  sheet('<h3>'+esc(t('recipes.filterLevel'))+'</h3><div class="k-stack rcp-shl">'+uiList([''].concat(RECIPE_LEVELS).map(function(k){
      const on=q.level===k;
      return uiRow({cls:'rcp-wrap',raw:true,label:esc(k?rcpT('recipes.lv.'+k):t('recipes.levels')),sub:k?esc(rcpT('recipes.lvSub.'+k)):'',onclick:"rcpLevel('"+k+"')",attr:'aria-pressed="'+on+'"',end:rcpTick(on)})}))+
    '<h4 class="rcp-h4">'+esc(t('recipes.content'))+'</h4>'+
    uiChips(RECIPE_TAGS.map(function(k){return[k,rcpT('recipes.lb.'+k)]}),q.tags,'rcpTag')+
    uiBtn(n?t('recipes.show',{n:n}):t('recipes.none'),'closeSheet()','primary',n?'':' disabled')+'</div>');
}
function rcpLevel(k){viewSet('rcp.level',k);render();rcpLevelSheet()}
function rcpTag(k){
  const has=rcpQuery().tags;
  viewSet('rcp.tags',RECIPE_TAGS.filter(function(x){return x===k?has.indexOf(k)<0:has.indexOf(x)>=0}).join(','));
  render();rcpLevelSheet();
}
function rcpFavOnly(){viewSet('rcp.fav',rcpQuery().fav?0:1);render()}
function rcpReset(){['rcp.meal','rcp.level','rcp.tags'].forEach(function(k){viewSet(k,'')});viewSet('rcp.fav',0);render()}

/* ---------- the catalogue ---------- */
function rcpCard(r){
  const m=recipeMacros(r), g=rcpG(m.p), kcal=rcpKcal(m), time=rcpTime(r), name=rcpName(r.id), ai=r.img.kind==='ai';
  const said=t('recipes.cardLabel',{name:name,g:g,kcal:kcal,time:time});
  return'<button type="button" class="rcp-card" aria-label="'+esc(ai?t('recipes.cardAi',{card:said}):said)+'" onclick="rcpOpen(\''+r.id+'\')">'+
    rcpPic(r.id,'(min-width:700px) 280px, 66vw',1)+
    '<span class="rcp-ct"><b class="rcp-nm">'+esc(name)+'</b><span class="rcp-pr">'+esc(t('recipes.protein',{g:g}))+'</span>'+
    '<span class="rcp-kt">'+esc(t('recipes.kcalTime',{kcal:kcal,time:time}))+(ai?'<span class="rcp-ai">'+esc(t('recipes.aiShort'))+'</span>':'')+'</span></span></button>';
}
/* A row to swipe where there are more than two, two equal cards side by side where there are not, and one chosen
   meal laid out whole. */
function rcpSection(k,list,q){
  const grid=!!q.meal||list.length<3;
  return'<div class="rcp-sec"><div class="rcp-sh1"><h3 class="sectitle">'+esc(rcpT('recipes.meal.'+k))+'</h3><span class="rcp-n num">'+list.length+'</span></div>'+
    '<div class="'+(grid?'rcp-grid':'hstrip rcp-strip')+'"'+(grid?'':' id="rcp_s_'+k+'"')+'>'+list.map(rcpCard).join('')+'</div></div>';
}
/* The person's own, one portion of each: our picture for a recipe made from ours, the dish's photo or drawing else. */
const rcpMine=()=>dishList().filter(function(d){return d.parts.length&&!d.off});
function rcpMineCard(d){
  /* from the parts, so a card says what the page of the same dish does; per 100 g is rounded */
  const r=recipeOfDish(d), m=recipeMacros({items:d.parts.map(function(x){return['',x.g/((d.cook&&+d.cook.s)||1),x]})}), kcal=rcpKcal(m), g=m.p==null?null:rcpG(m.p), time=r?rcpTime(r):'';
  const name=baseName(d), kt=time?t('recipes.kcalTime',{kcal:kcal,time:time}):t('recipes.kcalOnly',{kcal:kcal});
  return'<button type="button" class="rcp-card" aria-label="'+esc([name,g==null?'':t('recipes.protein',{g:g}),kt].filter(Boolean).join(', '))+'" onclick="openRecipe(dishById(\''+safeId(d.id)+'\'))">'+
    (r?rcpPic(r.id,'(min-width:700px) 280px, 66vw',1):'<span class="rcp-img rcp-nop">'+foodThumb(d,72)+'</span>')+
    '<span class="rcp-ct"><b class="rcp-nm">'+fName(d)+'</b>'+(g==null?'':'<span class="rcp-pr">'+esc(t('recipes.protein',{g:g}))+'</span>')+
    '<span class="rcp-kt">'+esc(kt)+'</span></span></button>';
}
function rcpMineBlock(list){
  const grid=list.length<3;
  return'<div class="rcp-sec" id="rcp_mine"><div class="rcp-bh"><div class="rcp-sh1"><h3 class="sectitle">'+esc(t('recipes.mine'))+'</h3><span class="rcp-n num">'+list.length+'</span></div>'+
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t('nd.rcNew'))+'" onclick="openRecipe(null)">'+icon('plus',22)+'</button></div>'+
    '<div class="'+(grid?'rcp-grid':'hstrip rcp-strip')+'"'+(grid?'':' id="rcp_s_mine"')+'>'+list.map(rcpMineCard).join('')+'</div></div>';
}
function viewRcpCatalogue(){
  const q=rcpQuery(), found=recipeFind(q), mine=rcpMine();
  const secs=RECIPE_MEALS.map(function(k){return[k,found.filter(function(r){return r.meal===k})]}).filter(function(x){return x[1].length});
  const none=q.fav&&!recipeFind({fav:1}).length;
  return uiBlocks([rcpFilterBar(q)].concat(!mine.length?[]:[rcpMineBlock(mine),
    '<div class="rcp-sug"><h2 class="k-title">'+esc(t('recipes.suggested'))+'</h2>'+(found.length?'<p class="rcp-sub">'+esc(t('recipes.fromUs',{n:found.length}))+'</p>':'')+'</div>'],
    secs.length?secs.map(function(x){return rcpSection(x[0],x[1],q)}):
      ['<div class="rcp-none"><p class="sm muted">'+esc(t(none?'recipes.noneFav':'recipes.none'))+'</p>'+uiBtn(t('recipes.reset'),'rcpReset()','')+'</div>'],
    mine.length?[]:['<h3 class="sectitle">'+esc(t('food.myDishes'))+'</h3>'+viewRecipes()]));
}

/* ---------- a recipe's page ----------
   The number of portions rides in the screen's entry (NAV), so it is still there after iOS has stopped the app. */
const RCP_MAX=6;   // portions the stepper goes to
function rcpOpen(id){go('rcp',{id:id,n:1});rcpFix(id)}
function rcpTop(){const x=NAV[NAV.length-1];return x&&x.screen==='rcp'&&x.params?x.params:null}
const rcpN=p=>Math.max(1,Math.min(RCP_MAX,Math.round(+(p&&p.n))||1));
function rcpStep(d,el){const p=rcpTop()||NAV.length&&NAV[NAV.length-1].screen==='recipe'&&RC;if(!p)return;p.n=rcpN({n:rcpN(p)+d});haptic('tap');uiKeep(el,render)}
function rcpHeart(id){recipeFavSet(id,!recipeFav(id));haptic('tap');render()}
/* A dish for the diary: the same record "New dish" makes, of n portions, handed to the portion page. It is eaten
   today and now unless the person says otherwise there. */
function rcpDish(r,n){
  /* rcp: which recipe it came from; the portion page says from it that the grams are the weight before cooking. */
  const f=recipeFood({name:rcpName(r.id),servings:n,items:r.items.map(function(x){return rcItem(x[2]||baseById(x[0]),x[1]*n)})});
  return f&&Object.assign(f,{rcp:r.id});
}
function rcpAdd(id){
  const r=rcpNow(id), f=r&&rcpDish(r,rcpN(rcpTop()));
  if(!f){toast(t('recipes.swapNoKcal'),{kind:'warn'});return}   // every ingredient swapped for water
  FDAY=null;FHOUR=null;FMEAL=null;FMEALT=null;
  openPortion(f);
}
/* The recipe as this person makes it: their own products in it, with what others corrected on a packet (fixApply). */
function rcpNow(id){
  const r=recipeById(id), m=r&&recipeNow(r);
  return m===r?r:Object.assign({},m,{items:m.items.map(function(x){return x[2]?[x[0],x[1],fixApply(x[2])]:x})});
}
function rcpFix(id){
  const r=recipeById(id); if(r)fixFetch(recipeNow(r).items.map(function(x){return x[2]}).filter(Boolean),renderBg);
}
const rcpAmt=(x,n)=>!x[2]&&x[0]==='water'?t('recipes.ml',{ml:x[1]*n}):t('recipes.grams',{g:x[1]*n});
function rcpIng(x,n){
  const own=x[2], b=own||baseById(x[0]), c=own?null:recipeCount(x[0],x[1]*n), a=rcpAmt(x,n);
  return uiRow({raw:true,cls:'rcp-ing'+(own?' rcp-own':''),pic:foodPic(b,32),label:fName(b),
    sub:own?esc(t('recipes.swapOwn')):c?esc(rcpT('recipes.u.'+c.word,{n:c.n})):'',
    end:'<b class="rcp-g num">'+esc(a)+'</b>',chev:true,onclick:"rcpSwapSheet('"+x[0]+"')",
    attr:'aria-haspopup="dialog" aria-label="'+esc(t(own?'recipes.swapLabelOwn':'recipes.swapLabel',{name:baseName(b),amount:a}))+'"'});
}

/* ---------- a product of one's own in place of an ingredient ----------
   The sheet leads to the scanner, the label or the food search as they are; the food chosen there comes back here
   (openPortion and quickFood ask rcpPicking first). Which ingredient it is for rides in this page's entry on the
   stack, so it is still known after iOS has stopped the app. */
let RCPREC=[];   // the recent foods the open sheet offers
/* k: the ingredient's id on a recipe's page, or the number of the part on the page of one made one's own. */
function rcpTarget(k){
  if(typeof k==='number'){
    const x=NAV.length&&NAV[NAV.length-1].screen==='recipe'?RC.items[k]:null;
    return x&&{base:x.of||x.base,name:baseName(x.of?baseById(x.of):x),amount:rcpPartAmt(x),cur:x,own:!!x.of&&!recipePartKept(x),js:String(k),put:'rcpOwnPut'};
  }
  const p=rcpTop(), r=p&&recipeById(p.id), it=r&&r.items.find(function(x){return x[0]===k}), cur=it&&recipeSwap(r.id,k);
  return it&&{base:k,name:baseName(baseById(k)),amount:rcpAmt(it,rcpN(p)),cur:cur,own:!!cur,js:"'"+k+"'",put:'rcpPut'};
}
function rcpSwapSheet(k){
  const T=rcpTarget(k); if(!T)return;
  const way=function(ic,label,how){return uiRow({raw:true,pic:uiPic(ic),label:esc(label),chev:true,onclick:'rcpFind('+T.js+",'"+how+"')"})};
  const day=function(d){return d===today()?t('recipes.swapToday'):d===addDays(today(),-1)?t('recipes.swapYesterday'):d?t('recipes.swapOn',{date:fmtDate(d,{day:'numeric',month:'long'})}):''};
  RCPREC=recipeRecent(T.base,T.cur);
  sheet('<h3>'+usr(T.name)+'</h3><div class="k-stack rcp-shl"><p class="sm muted rcp-p">'+esc(t('recipes.swapIn',{amount:T.amount}))+'</p>'+
    uiList([way('scan',t('recipes.swapScan'),'scan'),way('label',t('recipes.swapPhoto'),'label'),way('search',t('recipes.swapFind'),'search')])+
    (RCPREC.length?uiList(RCPREC.map(function(x,i){
      return uiRow({raw:true,cls:'rcp-wrap',pic:foodPic(x.food,32),label:fName(x.food),sub:esc(day(x.last)),onclick:'rcpTake('+T.js+','+i+')',
        end:'<b class="rcp-g">'+esc(t('recipes.swapTake'))+'</b>'})}),t('food.secRecent')):'')+
    (T.own?uiList([uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('undo'),label:esc(t('recipes.swapBack')),sub:usr(T.name),onclick:T.put+'('+T.js+',null)'})]):'')+'</div>');
}
function rcpFind(k,how){
  const a=rcpPickAt(); if(!a||NAV[a.i+1])return;
  a.o.pick=k;
  if(how==='search'){closeSheet();FRECO=null;openSearch('food',{swap:1})}
  else scanSheet(how==='label'?'label':'barcode');
}
function rcpTake(k,i){const x=RCPREC[i]; if(x)(typeof k==='number'?rcpOwnPut:rcpPut)(k,x.food)}
/* The topmost page a food can be chosen for: a recipe's, or a dish being made; o is where its `pick` rides. */
function rcpPickAt(){
  let i=NAV.length-1; while(i>=0&&!/^(rcp|recipe)$/.test(NAV[i].screen))i--;
  const p=i<0?null:NAV[i].params, o=p&&(NAV[i].screen==='rcp'?p:p.rc);
  return o?{i:i,o:o}:null;
}
/* The ingredient a food is being chosen for, {k}, or null: the page with the search its sheet opened over it, or with
   a sheet of its own (the scanner, the label, the form it fills). A part being added has its amount asked first, so
   it goes the way of every dish (rcPut). */
function rcpPicking(){
  if(typeof sayPicking==='function'&&sayPicking())return{k:-2,say:true};   // a food for a line that was said (ui/screen-say.js)
  if(typeof fePicking==='function'&&fePicking())return{k:-3,fe:true};   // an ingredient for an entry of the diary (ui/screen-food.js)
  const a=rcpPickAt(), k=a?a.o.pick:null, up=a&&NAV[a.i+1];
  if(k==null||k===-1)return null;
  return(up?up.screen==='search'&&up.params&&up.params.swap:SHEET)?{k:k}:null;
}
/* The scanner opened by anything else than the sheet is for the diary. */
function rcpPickOver(){const a=rcpPickAt();if(a&&!NAV[a.i+1]&&a.o.pick!=null&&!SHEET)a.o.pick=null}
function rcpPicked(f){const w=rcpPicking(), k=w.k;if(w.say){sayPicked(f);return}if(w.fe){fePicked(f);return}(typeof k==='number'?rcpOwnPut:rcpPut)(k,f)}
function rcpPut(base,f){
  while(NAV.length&&NAV[NAV.length-1].screen!=='rcp')NAV.pop();
  const p=rcpTop(); if(!p)return;
  p.pick=null;
  if(!recipeSwapSet(p.id,base,f))toast(t('recipes.swapNoKcal'),{kind:'warn'});
  if(SHEET)closeSheet();
  haptic('tap');render();rcpFix(p.id);
}
/* The block of numbers of m, one portion, for n of them; `why` is what rcpWhy takes. */
function rcpNumbers(m,n,tags,why){
  const fig=function(v,label,mk){return'<div class="rcp-fig'+(mk?' m-'+mk:'')+'"><b class="num">'+v+'</b><span>'+(mk?'<i></i>':'')+esc(label)+'</span></div>'};
  const gr=function(v){return v==null?'—':esc(t('recipes.grams',{g:rcpG(v*n)}))};
  const step=function(d,ic,label,off){return'<button type="button" data-k="rcp'+d+'" aria-label="'+esc(label)+'"'+(off?' disabled':'')+' onclick="rcpStep('+d+',this)">'+icon(ic,18)+'</button>'};
  return'<div class="rcp-por"><span><b>'+esc(t('recipes.portions',{n:n}))+'</b>'+
        (n>1?'<small>'+esc(m.p==null?t('recipes.perOneKcal',{kcal:rcpKcal(m)}):t('recipes.perOne',{kcal:rcpKcal(m),g:rcpG(m.p)}))+'</small>':'')+'</span>'+
        '<span class="istep">'+step(-1,'minus',t('recipes.less'),n<=1)+'<i></i>'+step(1,'plus',t('recipes.more'),n>=RCP_MAX)+'</span></div>'+
      '<p class="rcp-kcal"><b class="num">'+fmtNum(rcpKcal({kcal:m.kcal*n}))+'</b><span>'+esc(t('recipes.kcal'))+'</span></p>'+
      (m.sp==null?'':'<div class="rcp-bar" aria-hidden="true">'+[[m.p*4,'p'],[m.f*9,'f'],[m.c*4,'c']].map(function(x){return x[0]>0?'<i class="m-'+x[1]+'" style="flex-grow:'+Math.round(x[0])+'"></i>':''}).join('')+'</div>')+
      '<div class="rcp-figs">'+fig(gr(m.p),t('recipes.mP'),'p')+fig(gr(m.f),t('recipes.mF'),'f')+fig(gr(m.c),t('recipes.mC'),'c')+'</div>'+
      (tags.length?'<button type="button" class="rcp-tags" aria-haspopup="dialog" onclick="rcpWhy('+why+')"><span>'+esc(tags.map(function(k){return rcpT('recipes.lb.'+k)}).join(' · '))+'</span>'+uiInfoGlyph()+'</button>':'');
}
function rcpHero(r){
  return'<div class="rcp-hero">'+rcpPic(r.id,'(min-width:700px) 640px, 100vw')+
    '<p class="rcp-cr">'+esc(r.img.kind==='ai'?t('recipes.aiPic'):t('recipes.photoBy',{name:r.img.by}))+'</p></div>';
}
/* off: the dish is no longer what the steps speak of, and one line says so. */
function rcpSteps(r,off,cook){
  const li=[];for(let i=1;i<=r.steps;i++){
    const tx=esc(rcpT('recipes.r.'+r.id+'.s'+i)), on=cook&&rcpCkHas('rcp.cks',i-1);
    /* cooking: a step is ticked by a tap on it, and drawn done */
    li.push(cook?'<li class="rcp-st'+(on?' on':'')+'"><button type="button" class="rcp-stb" aria-pressed="'+on+'" aria-label="'+esc(t('recipes.cookStep',{n:i}))+'. '+tx+'" onclick="rcpCk(\'rcp.cks\','+(i-1)+',this)">'+tx+'</button></li>':'<li>'+tx+'</li>');
  }
  return'<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.steps'))+'</h3>'+(off?'<p class="rcp-taste rcp-off">'+esc(t('recipes.stepsOrig'))+'</p>':'')+'<ol class="rcp-steps">'+li.join('')+'</ol></div>';
}
const rcpTrace=r=>r.trace.length?'<p class="rcp-taste">'+esc(t('recipes.toTaste',{list:r.trace.map(function(k){return rcpT('recipes.tr.'+k)}).join(', ')}))+'</p>':'';
const rcpIngHead=(ic,label,js,id)=>'<div class="rcp-bh"><h3 class="sectitle">'+esc(t('recipes.ingredients'))+'</h3>'+
  (label?'<button type="button" class="rcp-hb" id="'+id+'" onclick="'+js+'">'+icon(ic,18)+'<span>'+esc(label)+'</span></button>':'')+'</div>';
function viewRcp(p){
  const r=rcpNow(p&&p.id); if(!r)return navDropDead(/^rcp$/);
  const n=rcpN(p), m=recipeMacros(r), fav=recipeFav(r.id), tags=recipeTags(r), own=r.items.some(function(x){return x[2]}), cook=rcpCooking(r.id);
  if(typeof setTimeout==='function')setTimeout(rcpWakeSync,0);   // the screen kept on while cooking, let go otherwise
  const body=rcpHero(r)+
    '<div class="rcp-top"><h2 class="k-title">'+esc(rcpName(r.id))+'</h2><p class="rcp-sub">'+esc(rcpT('recipes.r.'+r.id+'.sub'))+'</p>'+
      '<p class="rcp-meta">'+icon('clock',16)+'<span>'+esc([rcpTime(r),rcpT('recipes.diff.'+recipeDiff(r)),recipeFails(r).length?'':rcpT('recipes.lm.'+r.level)].filter(Boolean).join(' · '))+'</span></p></div>'+
    '<div class="rcp-card2">'+rcpNumbers(m,n,tags,"'"+r.id+"'")+'</div>'+rcpShopBtn(r.id,n)+
    '<div class="rcp-cook">'+uiList([rcpCookRow(r.id,cook)])+'</div>'+
    '<div class="rcp-block">'+rcpIngHead('edit',t('recipes.makeOwn'),"rcpMake('"+r.id+"')",'rcp_make')+
      uiList(r.items.map(function(x,i){return cook?rcpIngCook(x,n,i):rcpIng(x,n)}))+
      '<p class="rcp-taste">'+esc(t(cook?'recipes.cookHint':own?'recipes.swapDone':'recipes.swapHint'))+'</p>'+
      rcpTrace(r)+'</div>'+rcpSteps(r,false,cook);
  return uiScreen({body:body,
    right:'<button type="button" class="iconbtn plain rcp-heart" id="rcp_heart" aria-pressed="'+fav+'" aria-label="'+esc(t('recipes.fav'))+'" onclick="rcpHeart(\''+r.id+'\')">'+icon('heart',22)+'</button>',
    bar:uiBtn(t('recipes.add'),"rcpAdd('"+r.id+"')",'primary rcp-add')});
}
/* What the level asks of a recipe and why each label is on it, with this dish's own figures. */
function rcpWhy(id){
  const own=id==null, r=own?recipeWith(recipeById(RC.rcp),RC.items):rcpNow(id); if(!r)return;
  const m=recipeMacros(r), G=RECIPE_GATE[r.level], L=RECIPE_LABEL, unsure=recipeSugarUnsure(r), pc=function(x){return Math.round(x*100)};
  const why={hp:{v:pc(m.sp),lim:pc(L.hp)},lc:{v:pc(m.sc),lim:pc(L.lc)},lf:{v:pc(m.sf),lim:pc(L.lf)},ns:{},hf:{v:Math.round(m.fib100*10)/10,lim:L.hf}};
  const gates=[t('recipes.gateP',{pct:pc(G.p)}),t('recipes.gateG',{g:recipeIsMeal(r)?G.meal:G.snack})]
    .concat(G.f!=null?[t('recipes.gateF',{pct:pc(G.f)})]:[],[G.free?t('recipes.gateS',{pct:pc(G.free)}):t(unsure.length?'recipes.gateS0Own':'recipes.gateS0')],
      unsure.length?[t('recipes.sugarUnsure',{list:unsure.map(function(b){return baseName(baseById(b))}).join(', ')})]:[],G.dens?[t('recipes.gateD',{kcal:G.dens})]:[]);
  /* A product of one's own can take the dish out of its level: then nothing is said of the level. Nor of a recipe
     made one's own: the level is what our recipe was made for. */
  const lv=!own&&!recipeFails(r).length;
  sheet('<h3>'+esc(t(lv?'recipes.levelInfo':'recipes.labelInfo'))+'</h3><div class="k-stack rcp-shl">'+
    uiList(recipeTags(r).map(function(k){return uiRow({cls:'rcp-wrap',raw:true,label:esc(rcpT('recipes.lb.'+k)),sub:esc(rcpT('recipes.lbWhy.'+k,why[k]))})}))+
    (lv?'<h4 class="rcp-h4">'+esc(rcpT('recipes.lv.'+r.level))+'</h4><p class="sm muted rcp-p">'+esc(rcpT('recipes.lvSub.'+r.level))+'.</p>'+
    '<ul class="rcp-ul">'+gates.map(function(x){return'<li>'+esc(x)+'</li>'}).join('')+'</ul>':'')+'<p class="tiny dim rcp-p">'+esc(t('recipes.ourRule'))+'</p></div>');
}

/* ---------- a recipe made one's own ----------
   "Make it yours" opens a copy: our picture and steps, the person's name for it, and parts that can be swapped,
   weighed, removed and added. It is a dish (saveDish) and its page is the dish screen, so what a dish being made has
   it has too: RC, the entry it rides in, the draft, the search that adds a part (ui/screen-food.js). RC also has
     rcp   the recipe it was made from       n     the portions the page shows; the parts are one portion
     was   what it was when it was opened or saved: Save is offered only while it differs
     pick  the number of the part a food is being chosen for, -1 for a new one, null otherwise */
const rcpSig=()=>JSON.stringify([RC.name.trim(),RC.items.map(function(x){return[x.of||'',x.base||'',x.name,x.g,x.per.kcal]})]);
function rcpOwnGo(o){
  RC=Object.assign({key:null,id:null,w:'',s:'1',dirty:false,ph:0,drink:0,n:1,pick:null},o);
  RC.was=rcpSig();
  const d=formDraftOf(rcDraftId());
  if(d&&d.f){
    let it=null;try{it=JSON.parse(d.f.rc_items)}catch(e){}
    if(typeof d.f.rc_n==='string')RC.name=d.f.rc_n;
    if(Array.isArray(it))RC.items=it.filter(function(x){return x&&typeof x.name==='string'&&+x.g>0&&x.per});
    RC.dirty=rcpDirty();
  }
  if(SHEET)closeSheet();
  while(NAV.some(function(x){return x.screen==='recipe'}))NAV.pop();
  rcGo();
  uiFormDraft(rcDraftId(),'#rc_form');
}
const rcpPart=(f,g,of)=>Object.assign(rcItem(f,g),of?{of:of}:{});
function rcpMake(id){
  const r=rcpNow(id); if(!r)return;
  rcpOwnGo({name:rcpName(id),rcp:id,n:rcpN(rcpTop()),items:r.items.map(function(x){return rcpPart(x[2]||baseById(x[0]),x[1],x[0])})});
}
function rcpOwnOpen(d){rcpOwnGo({id:d.id,name:d.name,rcp:d.rcp,items:JSON.parse(JSON.stringify(d.parts))})}
/* Deleted meanwhile, here or on another phone: what is on the page can be saved again, as a new one. */
const rcpDirty=()=>rcpSig()!==RC.was||!!RC.id&&!dishById(RC.id);
function rcpOwnKeep(){
  RC.dirty=rcpDirty();
  const h=$('#rc_items'); if(h)h.value=JSON.stringify(RC.items);
  if(RC.dirty)formDraftPut(rcDraftId(),rcFields());else formDraftDrop(rcDraftId());
}
function rcpOwnFood(n){
  const f=recipeFood({name:RC.name,servings:n,items:RC.items.map(function(x){return n>1?Object.assign({},x,{g:x.g*n}):x})});
  return f&&Object.assign(f,{rcp:RC.rcp});
}
const rcpPartG=x=>{const g=x.g*rcpN(RC);return fnum(g,g<10?1:0)};
const rcpPartAmt=x=>x.base==='water'?t('recipes.ml',{ml:rcpPartG(x)}):t('recipes.grams',{g:rcpPartG(x)});
function rcpOwnRow(x,i){
  const b=recipePartBase(x)||x, mk=recipePartMark(x), nm=baseName(b);
  const sub=mk==='added'?t('recipes.added'):mk==='own'?t('recipes.swapOwn'):mk?t('recipes.instead',{name:rcpT('recipes.of.'+x.of)}):'';
  return'<div class="k-row rcp-ing rcp-oi'+(mk?' rcp-own':'')+'" data-padrow>'+
    '<button type="button" class="rcp-on" aria-haspopup="dialog" aria-label="'+esc(t(sub?'recipes.partOf':'recipes.part',{name:nm,what:sub}))+'" onclick="rcpSwapSheet('+i+')"><span class="k-pic">'+foodPic(b,32)+'</span>'+
      '<span class="k-main"><span class="k-label">'+fName(b)+'</span>'+(sub?'<span class="k-sub">'+esc(sub)+'</span>':'')+'</span></button>'+
    '<label class="rcp-gw">'+uiPadField({id:'rcpo_g'+i,value:fmtNum(rcpPartG(x)),label:t(x.base==='water'?'food.rcMlOf':'food.rcGramsOf',{name:nm}),max:6,oninput:'rcpOwnGrams('+i+',this)',attrs:' data-selall'})+
      '<span>'+esc(t(x.base==='water'?'food.wrMl':'food.wrG'))+'</span></label>'+
    '<button type="button" class="iconbtn plain rcp-del" aria-label="'+esc(t('recipes.dropPart',{name:nm}))+'" onclick="rcpOwnDrop('+i+')">'+icon('trash',19)+'</button></div>';
}
const rcpOwnNumbers=function(){const r=recipeWith(recipeById(RC.rcp),RC.items);return rcpNumbers(recipeMacros(r),rcpN(RC),RC.items.length?recipeTags(r):[],'')};
const rcpOwnHead=()=>recipeChanged(recipeById(RC.rcp),RC.items)?rcpIngHead('undo',t('recipes.backAll'),'rcpOwnReset()','rcp_back'):rcpIngHead();
/* With the free plan's places taken a changed recipe is still eaten: it goes into the diary without being kept. */
const rcpOwnFits=()=>!!dishById(RC.id)||ownRoom('recipes');
const rcpOwnBar=()=>RC.dirty?(rcpOwnFits()?'':uiBtn(t('recipes.add'),'rcpOwnAdd()','rcp-add'+(rcpOwnFood(1)?'':' k-idle')))+uiBtn(t('recipes.saveOwn'),'rcpOwnSave()','primary rcp-add'+(rcpOwnFood(1)?'':' k-idle'),' data-save'):uiBtn(t('recipes.add'),'rcpOwnAdd()','primary rcp-add');
function viewRcpOwn(){
  const r=recipeById(RC.rcp); if(!r)return navDropDead(/^recipe$/);
  if(!SHEET)RC.pick=null;   // the search or the scanner it was for has been left
  const saved=dishById(RC.id);
  const body=rcpHero(r)+
    '<div class="rcp-top" id="rc_form">'+uiField({id:'rc_n',label:t('recipes.nameOwn'),value:RC.name,oninput:'rcEdited()'})+
      '<input type="hidden" id="rc_items" value="'+esc(JSON.stringify(RC.items))+'"><p class="rcp-sub">'+esc(t('recipes.basedOn',{name:rcpName(r.id)}))+'</p></div>'+
    '<div class="rcp-card2" id="rcpo_sum">'+rcpOwnNumbers()+'</div>'+
    '<div class="rcp-block"><div id="rcpo_head">'+rcpOwnHead()+'</div>'+
      uiList(RC.items.map(rcpOwnRow).concat(uiRow({raw:true,pic:icon('plus',22),label:esc(t('recipes.addIng')),onclick:'rcpOwnMore()'})))+
      '<p class="rcp-taste">'+esc(t('recipes.ownHint'))+'</p>'+rcpTrace(r)+'</div>'+
    rcpSteps(r,recipeStepsOff(r,RC.items));
  return uiScreen({body:body,bar:rcpOwnBar(),
    right:saved?'<button type="button" class="iconbtn plain" id="rcpo_del" aria-label="'+esc(t('recipes.delOwn'))+'" onclick="rcpOwnDel()">'+icon('trash',20)+'</button>':''});
}
/* While a name or a weight is typed only what depends on it is drawn again; the fields keep the caret. */
function rcpOwnDraw(){
  const put=function(q,h){const e=document.querySelector(q);if(e&&e.innerHTML!==h)e.innerHTML=h};
  put('#rcpo_sum',rcpOwnNumbers());put('#rcpo_head',rcpOwnHead());put('#view .k-bar',rcpOwnBar());
}
function rcpOwnGrams(i,el){
  const x=RC.items[i], g=decNum(el.value)/rcpN(RC); if(!x)return;
  if(g>0&&g<=FOOD_MAX_G)x.g=Math.round(g*10)/10;
  rcpOwnKeep();rcpOwnDraw();
}
/* Every change of the list: kept, drawn, and where it takes something away, Undo gives it back. */
function rcpOwnList(items,say){
  const rc=RC, was=RC.items;
  RC.items=items;RC.pick=null;rcpOwnKeep();haptic('tap');render();
  if(say)toast(say,{kind:'info',icon:'undo',action:{label:t('train.undo'),fn:function(){if(RC===rc){RC.items=was;rcpOwnKeep();render()}}}});
}
function rcpOwnDrop(i){
  const x=RC.items[i];
  if(x)rcpOwnList(RC.items.filter(function(y){return y!==x}),t('recipes.dropped',{name:baseName(x)}));
}
function rcpOwnReset(){
  rcpOwnList(recipeById(RC.rcp).items.map(function(x){return rcpPart(baseById(x[0]),x[1],x[0])}),t('recipes.backDone'));
}
function rcpOwnMore(){RC.pick=-1;rcAdd()}
/* f in place of part i, in its grams; null: the recipe's own product again. */
function rcpOwnPut(i,f){
  if(!RCON)rcRestore();
  while(NAV.length&&NAV[NAV.length-1].screen!=='recipe')NAV.pop();
  const x=RC.items[i], ok=x&&(f?recipeFoodOk(f):x.of);
  if(SHEET)closeSheet();
  if(!ok){RC.pick=null;render();toast(t('recipes.swapNoKcal'),{kind:'warn'});return}
  const y=rcpPart(f||baseById(x.of),x.g,x.of);
  rcpOwnList(RC.items.map(function(z){return z===x?y:z}));
}
function rcpOwnSave(){
  rcRead();
  const f=rcpOwnFood(1); if(!f){toast(t('food.rcIncomplete'));return}
  if(!rcpOwnFits()){rcpOwnKeep();proDoor('recipes');return}
  const d=saveDish(f,dishById(RC.id)?RC.id:null);
  uiFormDone(rcDraftId());
  RC.id=d.id;RC.name=d.name;RC.was=rcpSig();RC.dirty=false;
  haptic('tap');render();uiFormDraft(rcDraftId(),'#rc_form');
  toast(t('recipes.savedOwn'),{kind:'ok'});
}
/* The dish itself, so many whole ones; a copy nothing was changed in goes as our recipe does. */
function rcpOwnAdd(){
  const n=rcpN(RC), d=dishById(RC.id), f=d?Object.assign({},d,{g:dishW(d)*n,qty:n,unit:d.units[0].n}):rcpOwnFood(n);
  if(!f){toast(t('recipes.swapNoKcal'),{kind:'warn'});return}
  FDAY=null;FHOUR=null;FMEAL=null;FMEALT=null;
  openPortion(f);
}
function rcpOwnDel(){
  const id=RC.id, d=dishById(id); if(!d)return;
  confirmSheet(t('recipes.delOwn'),t('food.dishDelBody',{name:d.name}),t('food.actDelete'),function(){
    if(!delDish(id))return;
    if(d.ph)photoDel('dish:'+id);
    uiFormDone(rcDraftId());back();
    toast(t('recipes.deletedOwn'),{kind:'info',icon:'trash'});
  });
}
/* Deleted from its food page: the page under that one, of a dish that is no more, goes with it. */
function rcpOwnGone(id){
  const x=NAV[NAV.length-2], r=x&&x.screen==='recipe'&&x.params&&x.params.rc;
  if(r&&r.rcp&&r.id===id){uiFormDone(rcDraftId());NAV.splice(NAV.length-2,1)}
}

/* ---------- cooking now (Ivan, 28 Dec, after Paprika: «Охуєнно робимо») ----------
   A switch on the recipe's page. While it is on, a tap on an ingredient ticks it (instead of offering another product)
   and a tap on a step ticks the step, so a glance shows where the cooking is; the screen stays on, as it does through
   a session (ui/breath.js). Which recipe is cooking and its ticks are view choices (core/view.js): iOS stopping the app
   in the background, or a look at another screen, loses nothing. The ticks are bits of a number, one per ingredient
   and one per step, cleared each time cooking starts. */
const rcpCooking=id=>!!id&&viewOf('rcp.cook','')===id;
const rcpCkHas=(k,i)=>(Math.floor(viewOf(k,0)/Math.pow(2,i))%2)===1;
function rcpCook(id){
  const on=!rcpCooking(id);
  viewSet('rcp.cook',on?id:'');viewSet('rcp.cki',0);viewSet('rcp.cks',0);
  haptic('tap');render();
}
function rcpCk(k,i,el){
  const v=viewOf(k,0), b=Math.pow(2,i);
  viewSet(k,rcpCkHas(k,i)?v-b:v+b);
  haptic('tap');uiKeep(el,render);
}
function rcpCookRow(id,on){
  return uiRow({raw:true,cls:'rcp-cookrow',pic:icon('flame',22),label:esc(t('recipes.cook')),sub:esc(t('recipes.cookSub')),
    end:'<button type="button" class="pp-sw" id="rcp_cook" role="switch" aria-checked="'+on+'" aria-label="'+esc(t('recipes.cook'))+'" onclick="rcpCook(\''+id+'\')"><i class="sw" aria-hidden="true"></i></button>'});
}
function rcpIngCook(x,n,i){
  const own=x[2], b=own||baseById(x[0]), c=own?null:recipeCount(x[0],x[1]*n), a=rcpAmt(x,n), on=rcpCkHas('rcp.cki',i);
  return uiRow({raw:true,cls:'rcp-ing rcp-ck'+(on?' on':''),pic:foodPic(b,32),label:fName(b),
    sub:own?esc(t('recipes.swapOwn')):c?esc(rcpT('recipes.u.'+c.word,{n:c.n})):'',
    end:'<b class="rcp-g num">'+esc(a)+'</b><span class="rcp-box" aria-hidden="true">'+(on?icon('check',16):'')+'</span>',onclick:"rcpCk('rcp.cki',"+i+",this)",
    attr:'aria-pressed="'+on+'" aria-label="'+esc(baseName(b)+', '+a)+'"'});
}
let RCPWL=null;
function rcpWake(on){
  if(!on){if(RCPWL){RCPWL.then(function(l){if(l)l.release()}).catch(function(){});RCPWL=null}return}
  if(RCPWL||typeof navigator==='undefined'||!navigator.wakeLock||document.hidden)return;
  RCPWL=navigator.wakeLock.request('screen').catch(function(){RCPWL=null;return null});
}
/* On while the recipe that is cooking is the page on screen; iOS lets the lock go when the app is hidden, so coming
   back takes it again. */
function rcpWakeSync(){
  if(typeof document==='undefined')return;
  const p=rcpTop();
  if(document.hidden)RCPWL=null;
  const shop=!NAV.length&&typeof TAB!=='undefined'&&TAB==='food'&&viewOf('food.scope','log')==='shop'&&rcpShopAwake();
  rcpWake((!!p&&rcpCooking(p.id)||shop)&&!document.hidden);
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',rcpWakeSync);

/* ---------- the shopping list (Ivan, 28 Dec: «давай додавати її, виглядає прикольно») ----------
   A recipe is put on the list from its page with the portions chosen there; the list (screen 'rshop') adds the same
   foods of every recipe together, by the shop's sections, and a tap ticks what is bought (domain/recipe-rules.js). */
function rcpShopBtn(id,n){
  const has=recipeShopN(id);
  const label=!has?t('recipes.shopAdd'):has===n?t('recipes.shopIn',{n:has}):t('recipes.shopUpdate',{n:n});
  return'<button type="button" class="k-btn rcp-shop'+(has===n?' on':'')+'" id="rcp_shop" onclick="'+(has===n?'rcpShopOpen()':"rcpShopAdd('"+id+"')")+'">'+
    icon(has===n?'check':'bag',18)+'<span>'+esc(label)+'</span></button>';
}
function rcpShopAdd(id){
  const p=rcpTop(); if(!p)return;
  recipeShopSet(id,rcpN(p));if(rcpFam())famPutRecipe(id,rcpN(p));haptic('success');render();
  toast(t('recipes.shopAdded'),{kind:'ok',action:{label:t('recipes.shopTitle'),fn:rcpShopOpen}});
}
/* The list is the fourth mode of Food's switch, right after Recipes (Ivan, 28 Dec: «за рецептами зверху в слайдері»),
   a list for the shop the way the best list apps keep one (Bring!, AnyList, Reminders): one field to add anything,
   food or not, a box to tick, what is in the bag going down out of the way with an Undo, the shop's sections. */
function rcpShopOpen(){NAV=[];TAB='food';viewSet('food.scope','shop');render();window.scrollTo(0,0)}
function rcpShopRecipes(){NAV=[];TAB='food';viewSet('food.scope','recipes');render();window.scrollTo(0,0)}
const RCP_GRP={veg:'veg',meat:'meat',dairy:'dairy',egg:'dairy',grain:'grain',potato:'grain',legume:'grain',fat:'fat'};
const RCP_GRPS=['veg','meat','dairy','grain','fat','other','home'];
const RCP_GRP_T={veg:'recipes.grp.veg',meat:'recipes.grp.meat',dairy:'recipes.grp.dairy',grain:'recipes.grp.grain',fat:'recipes.grp.fat',other:'recipes.grp.other',home:'recipes.grp.home'};
function rcpShopGrp(it){
  if(it.txt)return'home';
  const b=it.base?baseById(it.base):it.own&&it.own.base?baseById(it.own.base):null;return(b&&RCP_GRP[b.cat])||'other';
}
const rcpShopFood=it=>it.own||(it.base?baseById(it.base):null);
const rcpShopName=it=>it.txt||baseName(rcpShopFood(it));
function rcpShopAmt(it){return it.n>0?t('recipes.pcs',{n:it.n}):it.g>0?t('recipes.grams',{g:fmtNum(Math.round(it.g))}):''}
const rcpShopPic=it=>it.txt?uiPic('bag'):foodPic(rcpShopFood(it),32);
function rcpShopRow(it,i){
  const on=recipeGot(it.key), a=rcpShopAmt(it), c=it.base&&it.g>0&&!it.n?recipeCount(it.base,it.g):null;
  const sub=[c?rcpT('recipes.u.'+c.word,{n:c.n}):'',it.from.map(rcpName).join(' · ')].filter(Boolean).join(' · ');
  return'<div class="k-row rcp-ing rcp-ck rcp-shrow'+(on?' on':'')+'">'+
    '<button type="button" class="rcp-tick" translate="no" aria-pressed="'+on+'" aria-label="'+esc(t('recipes.shopGot',{name:rcpShopName(it),amount:a||'—'}))+'" onclick="rcpShopGot('+i+',this)"><span class="rcp-box" aria-hidden="true">'+(on?icon('check',16):'')+'</span></button>'+
    '<button type="button" class="rcp-shopit" onclick="go(\'shopitem\',{k:'+esc(JSON.stringify(it.key))+'})">'+
      '<span class="k-pic">'+rcpShopPic(it)+'</span>'+
      '<span class="k-main"><span class="k-label">'+(it.txt?'<span translate="no">'+usr(it.txt)+'</span>':fName(rcpShopFood(it)))+'</span>'+(sub?'<span class="k-sub">'+esc(sub)+'</span>':'')+'</span>'+
      (a?'<b class="rcp-g num">'+esc(a)+'</b>':'')+'</button></div>';
}
function viewRcpShopTab(){
  if(typeof famIn==='function'&&famIn())return viewFamShopTab();   // in a family, the family's list (ui/screen-family.js)
  if(typeof famPollSync==='function')famPollSync(false);
  const fam=typeof famEntry==='function'?famEntry():'';
  const ids=recipeShopIds(), items=recipeShopItems();
  setTimeout(rcpWakeSync,0);
  const add='<button type="button" class="rcp-shopadd" onclick="rcpShopFind()">'+icon('plus',20)+'<span>'+esc(t('recipes.shopAddOwn'))+'</span></button>';
  if(!items.length)return uiBlocks([fam,add,'<div class="rcp-none"><p class="sm muted">'+esc(t('recipes.shopEmpty'))+'</p>'+uiBtn(t('recipes.shopToRecipes'),'rcpShopRecipes()','')+'</div>',rcpShopAgainBlock()]);
  const left=items.filter(function(x){return!recipeGot(x.key)}), bag=items.filter(function(x){return recipeGot(x.key)});
  const groups=RCP_GRPS.map(function(g){return[g,left.filter(function(it){return rcpShopGrp(it)===g})]}).filter(function(x){return x[1].length});
  const head='<p class="rcp-sub rcp-shopsum" role="status">'+esc(left.length?t('recipes.shopLeft',{left:left.length,all:items.length}):t('recipes.shopAllGot'))+'</p>';
  const awake=uiList([uiRow({raw:true,cls:'rcp-cookrow',pic:icon('phoneUp',22),label:esc(t('recipes.shopAwake')),sub:esc(t('recipes.shopAwakeSub')),
    end:'<button type="button" class="pp-sw" id="shop_awake" role="switch" aria-checked="'+rcpShopAwake()+'" aria-label="'+esc(t('recipes.shopAwake'))+'" onclick="rcpShopAwakeSet()"><i class="sw" aria-hidden="true"></i></button>'})]);
  const recipes=ids.length?'<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.shopRecipes'))+'</h3>'+uiList(ids.map(function(id){
    const n=recipeShopN(id), name=rcpName(id);
    return uiRow({raw:true,cls:'rcp-shoprc',label:esc(name),sub:esc(t('recipes.portions',{n:n})),
      end:'<span class="istep"><button type="button" aria-label="'+esc(t('recipes.less'))+'"'+(n<=1?' disabled':'')+' onclick="rcpShopStep(\''+id+'\',-1,this)">'+icon('minus',18)+'</button><i></i>'+
        '<button type="button" aria-label="'+esc(t('recipes.more'))+'"'+(n>=RCP_MAX?' disabled':'')+' onclick="rcpShopStep(\''+id+'\',1,this)">'+icon('plus',18)+'</button></span>'+
        '<button type="button" class="iconbtn plain" aria-label="'+esc(t('recipes.shopDrop',{name:name}))+'" onclick="rcpShopDrop(\''+id+'\')">'+icon('trash',20)+'</button>'});
  }))+'</div>':'';
  return uiBlocks([head,fam,add].concat(
    groups.map(function(x){return'<div class="rcp-block"><h3 class="sectitle">'+esc(t(RCP_GRP_T[x[0]]))+'</h3>'+uiList(x[1].map(function(it){return rcpShopRow(it,items.indexOf(it))}))+'</div>'}),
    bag.length?['<div class="rcp-block rcp-bag"><h3 class="sectitle">'+esc(t('recipes.shopBagT',{n:bag.length}))+'</h3>'+uiList(bag.map(function(it){return rcpShopRow(it,items.indexOf(it))}))+'</div>']:[],
    [recipes,awake,'<div class="k-stack endact">'+uiBtn(t('recipes.shopClear'),'rcpShopClear()','')+'</div>']));
}
/* Recent lines and what the person usually eats, each back on the list with one tap: under an empty list, and in the
   search before anything is typed. */
function rcpShopAgainBlock(){
  const r=shopRecent(), u=shopUsual();
  const plus=function(js,name){return'<button type="button" class="iconbtn plain" aria-label="'+esc(t('recipes.shopPut',{name:name}))+'" onclick="'+js+'">'+icon('plus',20)+'</button>'};
  return'<div class="k-stack">'+(r.length?'<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.shopRecent'))+'</h3>'+uiList(r.map(function(x){
      const it={key:x.key,base:x.b,own:x.f,txt:x.t,g:x.g,n:x.n};
      return uiRow({raw:true,pic:rcpShopPic(it),label:x.t?'<span translate="no">'+usr(x.t)+'</span>':fName(rcpShopFood(it)),sub:esc(rcpShopAmt(it)),end:plus('rcpShopAgain('+esc(JSON.stringify(x.key))+')',rcpShopName(it))});
    }))+'</div>':'')+
    (u.length?'<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.shopUsual'))+'</h3>'+uiList(u.map(function(x){
      const b=baseById(x.base);
      return uiRow({raw:true,pic:foodPic(b,32),label:fName(b),sub:esc(t('recipes.shopUsualSub',{n:x.n,g:fmtNum(x.g)})),end:plus("rcpShopUsualAdd('"+x.base+"',"+x.g+")",baseName(b))});
    }))+'</div>':'')+'</div>';
}
function rcpShopDone(name){haptic('tap');renderBgOr();toast(t('recipes.shopPutDone',{name:name}),{kind:'ok'})}
const renderBgOr=()=>{if(NAV.length&&NAV[NAV.length-1].screen==='search')searchTyped();else render()};
function rcpShopUsualAdd(b,g){const f=baseById(b);if(!f)return;if(rcpFam())famPut(f,g);else shopAdd(f,g);rcpShopDone(baseName(f))}
function rcpShopAgain(k){if(rcpFam()){const r=shopRecs()[k];if(r&&r.t)famPutText(r.t);else if(r&&(r.b||r.f))famPut(r.b?baseById(r.b):r.f,r.g);rcpShopDone(r?r.t||baseName(r.b?baseById(r.b):r.f):'');return}shopAgain(k);const it=recipeShopItems().find(function(x){return x.key===k});rcpShopDone(it?rcpShopName(it):'')}
/* The screen kept on while the list is open, if the person wants it in the shop (a view choice: it travels nowhere). */
const rcpShopAwake=()=>viewOf('shop.awake',0)===1;
function rcpShopAwakeSet(){viewSet('shop.awake',rcpShopAwake()?0:1);haptic('tap');render()}
/* The search of the list: anything typed can go on as it is (paper, soap); foods of the catalogue match as in the food
   search; before typing, the recent lines and the usual foods. A tap puts it on and the search stays for the next one. */
function rcpShopFind(){openSearch('shop')}
/* In a family, what is put on goes on the family's list (ui/screen-family.js). */
const rcpFam=()=>typeof famIn==='function'&&famIn();
let SHOPHITS=[];
searchDef('shop',{
  title:function(){return t('recipes.shopAddTitle')},
  placeholder:function(){return t('recipes.shopAddPh')},
  focus:true,
  body:function(q){
    q=String(q||'').trim(); SHOPHITS=[];
    if(!q)return(shopRecent().length||shopUsual().length?rcpShopAgainBlock():'')||'<p class="sm muted">'+esc(t('recipes.shopAddHint'))+'</p>';
    const has={}; (rcpFam()?famLines().filter(function(x){return x.on&&!x.got}).map(function(x){return{key:x.id}}):recipeShopItems()).forEach(function(it){has[it.key]=1});
    SHOPHITS=baseFind(q).filter(function(x){return!x.more}).slice(0,12);
    const free=uiList([uiRow({raw:true,pic:uiPic('plus'),label:esc(t('recipes.shopAddText',{text:q})),onclick:'rcpShopText()'})]);
    return free+(SHOPHITS.length?uiList(SHOPHITS.map(function(f,i){
      const on=!!has[shopKeyOf(f)];
      return uiRow({raw:true,pic:foodPic(f,32),label:fName(f),sub:on?esc(t('recipes.shopOnList')):'',onclick:on?'':'rcpShopHit('+i+')',
        end:on?'<span class="rcp-g">'+icon('check',18)+'</span>':'<span class="rcp-g" aria-hidden="true">'+icon('plus',20)+'</span>'});
    })):'');
  }
});
function rcpShopText(){const q=searchNow();if(!String(q).trim())return;if(rcpFam())famPutText(q);else shopAddText(q);const i=$('#sq');if(i){i.value='';try{i.focus({preventScroll:true})}catch(e){}}rcpShopDone(String(q).trim())}
function rcpShopHit(i){const f=SHOPHITS[i];if(!f)return;if(rcpFam())famPut(f,0);else shopAdd(f,0);rcpShopDone(baseName(f))}
/* One line of the list: how much, in grams or pieces, beyond what the recipes need. */
function viewShopItem(){
  const p=NAV[NAV.length-1].params||{}, k=p.k, it=recipeShopItems().find(function(x){return x.key===k});
  if(!it)return navDropDead(/^shopitem$/);
  const m=shopMine().find(function(x){return x.key===k}), pcs=!!(m&&m.n), mine=m?(pcs?m.n:m.g):0, rec=it.g-(m&&!pcs?m.g:0);
  const unit=uiHidden('si_u',pcs?'n':'g');
  const body='<div class="k-stack">'+
    (rec>0?'<p class="sm muted rcp-p">'+esc(t('recipes.shopFromRcp',{g:fmtNum(Math.round(rec))}))+'</p>':'')+
    fdPadField('si_q',t(rec>0?'recipes.shopMore':'recipes.shopHowMuch'),mine?fmtNum(mine):'','uiDirty(this)')+unit+
    uiChips([['g',t('recipes.shopUnitG')],['n',t('recipes.shopUnitN')]],pcs?'n':'g','rcpShopUnit')+
    (it.mine?uiList([uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('trash'),label:esc(t('recipes.shopOff')),onclick:'rcpShopOff('+esc(JSON.stringify(k))+')'})]):'')+'</div>';
  setTimeout(function(){uiFormDraft('shopitem:'+k,'#view')},0);
  return uiScreen({title:rcpShopName(it),compact:true,body:body,bar:'<button type="button" class="k-btn primary k-idle" data-save onclick="rcpShopItemSave()">'+esc(t('recipes.shopSave'))+'</button>'});
}
function rcpShopUnit(u){
  const h=$('#si_u'); if(!h)return; h.value=u;
  [].forEach.call(document.querySelectorAll('#view .k-chips .k-chip'),function(c,i){const on=(i===0?'g':'n')===u;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)});
  uiDirty(h);
}
function rcpShopItemSave(){
  const k=(NAV[NAV.length-1].params||{}).k, it=recipeShopItems().find(function(x){return x.key===k}); if(!it)return;
  const q=decNum(($('#si_q')||{}).value)||0, u=($('#si_u')||{}).value==='n'?'n':'g';
  const m=shopMine().find(function(x){return x.key===k});
  shopMineSet(k,{on:q>0||!!m?1:0,b:it.base,f:it.base?null:it.own,t:it.txt||'',g:u==='g'&&q>0?Math.round(q):0,n:u==='n'&&q>0?Math.round(q):0});
  uiFormDone('shopitem:'+k);haptic('success');navBack();
}
function rcpShopOff(k){
  confirmSheet(t('recipes.shopOffQ'),'',t('recipes.shopDropOk'),function(){shopMineSet(k,{on:0});uiFormDone('shopitem:'+k);navBack()});
}
/* A tick puts the line in the bag at the bottom; the toast offers it back, as a tap by mistake is easy in a shop. */
function rcpShopGot(i,el){
  const it=recipeShopItems()[i]; if(!it)return;
  const on=!recipeGot(it.key); recipeGotSet(it.key,on); haptic('tap'); render();
  if(on)toast(t('recipes.shopInBag',{name:rcpShopName(it)}),{action:{label:t('recipes.shopUndo'),fn:function(){recipeGotSet(it.key,false);render()}}});
}
function rcpShopStep(id,d,el){
  const n=recipeShopN(id)+d; if(n<1||n>RCP_MAX)return;
  recipeShopSet(id,n);haptic('tap');uiKeep(el,render);
}
function rcpShopDrop(id){
  confirmSheet(t('recipes.shopDropQ'),t('recipes.shopDropBody',{name:rcpName(id)}),t('recipes.shopDropOk'),function(){recipeShopSet(id,0);render()});
}
function rcpShopClear(){
  confirmSheet(t('recipes.shopClearQ'),t('recipes.shopClearBody'),t('recipes.shopClearOk'),function(){recipeShopClear();render()});
}
