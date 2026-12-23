/* OVERHUMAN — Food › Recipes: the catalogue, and a recipe's own page

   The catalogue is six rows of picture cards, one for each meal of the day (data/recipes.js), narrowed by a meal, a
   level, what is in the dish and the hearts. The person's own dishes stand under it, as they always did (viewRecipes,
   ui/screen-sport.js). A recipe's page: the picture, what a portion holds, the ingredients for the portions chosen,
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
function viewRcpCatalogue(){
  const q=rcpQuery(), found=recipeFind(q);
  const secs=RECIPE_MEALS.map(function(k){return[k,found.filter(function(r){return r.meal===k})]}).filter(function(x){return x[1].length});
  const none=q.fav&&!recipeFind({fav:1}).length;
  return uiBlocks([rcpFilterBar(q)].concat(secs.length?secs.map(function(x){return rcpSection(x[0],x[1],q)}):
      ['<div class="rcp-none"><p class="sm muted">'+esc(t(none?'recipes.noneFav':'recipes.none'))+'</p>'+uiBtn(t('recipes.reset'),'rcpReset()','')+'</div>'],
    ['<h3 class="sectitle">'+esc(t('food.myDishes'))+'</h3>'+viewRecipes()]));
}

/* ---------- a recipe's page ----------
   The number of portions rides in the screen's entry (NAV), so it is still there after iOS has stopped the app. */
const RCP_MAX=6;   // portions the stepper goes to
function rcpOpen(id){go('rcp',{id:id,n:1});rcpFix(id)}
function rcpTop(){const x=NAV[NAV.length-1];return x&&x.screen==='rcp'&&x.params?x.params:null}
const rcpN=p=>Math.max(1,Math.min(RCP_MAX,Math.round(+(p&&p.n))||1));
function rcpStep(d,el){const p=rcpTop();if(!p)return;p.n=rcpN({n:rcpN(p)+d});haptic('tap');uiKeep(el,render)}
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
function rcpSwapSheet(base){
  const p=rcpTop(), r=p&&recipeById(p.id), it=r&&r.items.find(function(x){return x[0]===base}); if(!it)return;
  const own=!!recipeSwap(r.id,base), name=esc(baseName(baseById(base)));
  const way=function(ic,label,how){return uiRow({raw:true,pic:uiPic(ic),label:esc(label),chev:true,onclick:"rcpFind('"+base+"','"+how+"')"})};
  const day=function(d){return d===today()?t('recipes.swapToday'):d===addDays(today(),-1)?t('recipes.swapYesterday'):d?t('recipes.swapOn',{date:fmtDate(d,{day:'numeric',month:'long'})}):''};
  RCPREC=recipeRecent(r.id,base);
  sheet('<h3>'+name+'</h3><div class="k-stack rcp-shl"><p class="sm muted rcp-p">'+esc(t('recipes.swapIn',{amount:rcpAmt(it,rcpN(p))}))+'</p>'+
    uiList([way('scan',t('recipes.swapScan'),'scan'),way('label',t('recipes.swapPhoto'),'label'),way('search',t('recipes.swapFind'),'search')])+
    (RCPREC.length?uiList(RCPREC.map(function(x,i){
      return uiRow({raw:true,cls:'rcp-wrap',pic:foodPic(x.food,32),label:fName(x.food),sub:esc(day(x.last)),onclick:"rcpTake('"+base+"',"+i+")",
        end:'<b class="rcp-g">'+esc(t('recipes.swapTake'))+'</b>'})}),t('food.secRecent')):'')+
    (own?uiList([uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('undo'),label:esc(t('recipes.swapBack')),sub:name,onclick:"rcpPut('"+base+"',null)"})]):'')+'</div>');
}
function rcpFind(base,how){
  const p=rcpTop(); if(!p)return;
  p.pick=base;
  if(how==='search'){closeSheet();FRECO=null;openSearch('food',{swap:1})}
  else scanSheet(how==='label'?'label':'barcode');
}
function rcpTake(base,i){if(RCPREC[i])rcpPut(base,RCPREC[i].food)}
/* The page a food is being chosen for, or null: a recipe's page with the search its sheet opened over it, or with a
   sheet of its own (the scanner, the label, the form it fills). A dish being made on the way takes its own foods. */
function rcpPicking(){
  const i=NAV.map(function(x){return x.screen}).lastIndexOf('rcp'), p=i<0?null:NAV[i].params, up=NAV[i+1];
  if(!p||!p.pick||rcPicking())return null;
  return(up?up.screen==='search'&&up.params&&up.params.swap:SHEET)?p:null;
}
/* The scanner opened by anything else than the sheet is for the diary. */
function rcpPickOver(){const p=rcpTop();if(p&&p.pick&&!SHEET)p.pick=null}
function rcpPicked(f){const p=rcpPicking();rcpPut(p.pick,f)}
function rcpPut(base,f){
  while(NAV.length&&NAV[NAV.length-1].screen!=='rcp')NAV.pop();
  const p=rcpTop(); if(!p)return;
  p.pick=null;
  if(!recipeSwapSet(p.id,base,f))toast(t('recipes.swapNoKcal'),{kind:'warn'});
  if(SHEET)closeSheet();
  haptic('tap');render();rcpFix(p.id);
}
function viewRcp(p){
  const r=rcpNow(p&&p.id); if(!r)return navDropDead(/^rcp$/);
  const n=rcpN(p), m=recipeMacros(r), fav=recipeFav(r.id), tags=recipeTags(r), own=r.items.some(function(x){return x[2]});
  const fig=function(v,label,mk){return'<div class="rcp-fig'+(mk?' m-'+mk:'')+'"><b class="num">'+v+'</b><span>'+(mk?'<i></i>':'')+esc(label)+'</span></div>'};
  const gr=function(v){return v==null?'—':esc(t('recipes.grams',{g:rcpG(v*n)}))};
  const step=function(d,ic,label,off){return'<button type="button" data-k="rcp'+d+'" aria-label="'+esc(label)+'"'+(off?' disabled':'')+' onclick="rcpStep('+d+',this)">'+icon(ic,18)+'</button>'};
  const steps=[];for(let i=1;i<=r.steps;i++)steps.push('<li>'+esc(rcpT('recipes.r.'+r.id+'.s'+i))+'</li>');
  const body='<div class="rcp-hero">'+rcpPic(r.id,'(min-width:700px) 640px, 100vw')+
      '<p class="rcp-cr">'+esc(r.img.kind==='ai'?t('recipes.aiPic'):t('recipes.photoBy',{name:r.img.by}))+'</p></div>'+
    '<div class="rcp-top"><h2 class="k-title">'+esc(rcpName(r.id))+'</h2><p class="rcp-sub">'+esc(rcpT('recipes.r.'+r.id+'.sub'))+'</p>'+
      '<p class="rcp-meta">'+icon('clock',16)+'<span>'+esc([rcpTime(r),rcpT('recipes.diff.'+recipeDiff(r)),recipeFails(r).length?'':rcpT('recipes.lm.'+r.level)].filter(Boolean).join(' · '))+'</span></p></div>'+
    '<div class="rcp-card2"><div class="rcp-por"><span><b>'+esc(t('recipes.portions',{n:n}))+'</b>'+
        (n>1?'<small>'+esc(m.p==null?t('recipes.perOneKcal',{kcal:rcpKcal(m)}):t('recipes.perOne',{kcal:rcpKcal(m),g:rcpG(m.p)}))+'</small>':'')+'</span>'+
        '<span class="istep">'+step(-1,'minus',t('recipes.less'),n<=1)+'<i></i>'+step(1,'plus',t('recipes.more'),n>=RCP_MAX)+'</span></div>'+
      '<p class="rcp-kcal"><b class="num">'+fmtNum(rcpKcal({kcal:m.kcal*n}))+'</b><span>'+esc(t('recipes.kcal'))+'</span></p>'+
      (m.sp==null?'':'<div class="rcp-bar" aria-hidden="true">'+[[m.p*4,'p'],[m.f*9,'f'],[m.c*4,'c']].map(function(x){return x[0]>0?'<i class="m-'+x[1]+'" style="flex-grow:'+Math.round(x[0])+'"></i>':''}).join('')+'</div>')+
      '<div class="rcp-figs">'+fig(gr(m.p),t('recipes.mP'),'p')+fig(gr(m.f),t('recipes.mF'),'f')+fig(gr(m.c),t('recipes.mC'),'c')+'</div>'+
      (tags.length?'<button type="button" class="rcp-tags" aria-haspopup="dialog" onclick="rcpWhy(\''+r.id+'\')"><span>'+esc(tags.map(function(k){return rcpT('recipes.lb.'+k)}).join(' · '))+'</span>'+uiInfoGlyph()+'</button>':'')+'</div>'+
    '<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.ingredients'))+'</h3>'+uiList(r.items.map(function(x){return rcpIng(x,n)}))+
      '<p class="rcp-taste">'+esc(t(own?'recipes.swapDone':'recipes.swapHint'))+'</p>'+
      (r.trace.length?'<p class="rcp-taste">'+esc(t('recipes.toTaste',{list:r.trace.map(function(k){return rcpT('recipes.tr.'+k)}).join(', ')}))+'</p>':'')+'</div>'+
    '<div class="rcp-block"><h3 class="sectitle">'+esc(t('recipes.steps'))+'</h3><ol class="rcp-steps">'+steps.join('')+'</ol></div>';
  return uiScreen({body:body,
    right:'<button type="button" class="iconbtn plain rcp-heart" id="rcp_heart" aria-pressed="'+fav+'" aria-label="'+esc(t('recipes.fav'))+'" onclick="rcpHeart(\''+r.id+'\')">'+icon('heart',22)+'</button>',
    bar:uiBtn(t('recipes.add'),"rcpAdd('"+r.id+"')",'primary rcp-add')});
}
/* What the level asks of a recipe and why each label is on it, with this dish's own figures. */
function rcpWhy(id){
  const r=rcpNow(id); if(!r)return;
  const m=recipeMacros(r), G=RECIPE_GATE[r.level], L=RECIPE_LABEL, unsure=recipeSugarUnsure(r), pc=function(x){return Math.round(x*100)};
  const why={hp:{v:pc(m.sp),lim:pc(L.hp)},lc:{v:pc(m.sc),lim:pc(L.lc)},lf:{v:pc(m.sf),lim:pc(L.lf)},ns:{},hf:{v:Math.round(m.fib100*10)/10,lim:L.hf}};
  const gates=[t('recipes.gateP',{pct:pc(G.p)}),t('recipes.gateG',{g:recipeIsMeal(r)?G.meal:G.snack})]
    .concat(G.f!=null?[t('recipes.gateF',{pct:pc(G.f)})]:[],[G.free?t('recipes.gateS',{pct:pc(G.free)}):t(unsure.length?'recipes.gateS0Own':'recipes.gateS0')],
      unsure.length?[t('recipes.sugarUnsure',{list:unsure.map(function(b){return baseName(baseById(b))}).join(', ')})]:[],G.dens?[t('recipes.gateD',{kcal:G.dens})]:[]);
  /* A product of one's own can take the dish out of its level: then nothing is said of the level. */
  const lv=!recipeFails(r).length;
  sheet('<h3>'+esc(t(lv?'recipes.levelInfo':'recipes.labelInfo'))+'</h3><div class="k-stack rcp-shl">'+
    uiList(recipeTags(r).map(function(k){return uiRow({cls:'rcp-wrap',raw:true,label:esc(rcpT('recipes.lb.'+k)),sub:esc(rcpT('recipes.lbWhy.'+k,why[k]))})}))+
    (lv?'<h4 class="rcp-h4">'+esc(rcpT('recipes.lv.'+r.level))+'</h4><p class="sm muted rcp-p">'+esc(rcpT('recipes.lvSub.'+r.level))+'.</p>'+
    '<ul class="rcp-ul">'+gates.map(function(x){return'<li>'+esc(x)+'</li>'}).join('')+'</ul>':'')+'<p class="tiny dim rcp-p">'+esc(t('recipes.ourRule'))+'</p></div>');
}
