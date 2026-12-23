/* OVERHUMAN — the block "Fill the rest of the day" (domain/day-fill.js)
   Ivan, 21 Dec 2026, of picture v3: «Погоджую, подобається»; inside Add food,
   folded, since 22 Dec:
     · each row: the grams are a button that opens the app's wheel in place
       (5 g steps, 10–1000 g; a pair has two), with a live line of what else
       moves and "Done";
     · the row itself opens one sheet: "Replace with" (same role, same meal,
       up to 3) and "Remove for today";
     · "Finish the pack" under a row, only for a product with a known pack;
     · "Add all to diary", ordinary entries, one island with Undo.
   The card reads; it writes only on a tap: grams and swaps as view choices of
   the day, "Remove for today" in ST.food.fillSkip, entries through addFood(). */

/* What is open now: the row whose wheel is out and what the wheel says. A
   wheel half-turned is not a choice yet — nothing is kept until Done. */
let DFILL_OPEN=null, DFILL_PEND=null, DFILL_SHOWMV=false;
const DFILL_GR=(function(){const a=[];for(let g=10;g<=1000;g+=5)a.push(g);return a})();
const dfillN=x=>fmtNum(Math.round(x));
/* The day a food comes back, said as "until Thursday" (Ukrainian takes the genitive: «до четверга»). */
const DFILL_DAYK=['food.fillDay0','food.fillDay1','food.fillDay2','food.fillDay3','food.fillDay4','food.fillDay5','food.fillDay6'];
const dfillGi=g=>{let b=0;DFILL_GR.forEach(function(v,i){if(Math.abs(v-g)<Math.abs(DFILL_GR[b]-g))b=i});return b};
function dfillSlotName(slots,id){
  const g=(foodMeals(today())||[]).find(function(m){return m.id===id});
  const s=(slots||[]).find(function(m){return m.id===id});
  return t('food.fillMeal',{meal:g?mealName(g):t('food.mealS'),time:hmOf(s?s.t:g?g.t:0)});
}
const dfillGText=r=>r.pair?t('food.fillG2',{g:dfillN(r.g),g2:dfillN(r.g2)}):t('food.fillG',{g:dfillN(r.g)});
function dfillRowHtml(r,plan,i,last){
  const x=dfillRowTot(r), open=DFILL_OPEN===r.k, pk=open?null:dfillPack(plan,r.k);
  const mv=DFILL_SHOWMV&&plan.moved[r.k]!=null;
  let sub=esc(t('food.fillSub',{p:dfillN(x.p),kcal:dfillN(x.kcal)}));
  if(r.was)sub+=' · <i>'+esc(t('food.fillInstead',{name:r.was}))+'</i>';
  else if(pk&&pk.done)sub+=' · <i>'+esc(t('food.fillPackDone'))+'</i>';
  else if(plan.mine[r.k])sub+=' · <i>'+esc(t('food.fillMine'))+'</i>';
  if(mv)sub+=' · <i>'+esc(t('food.fillWas',{g:dfillN(plan.moved[r.k])}))+'</i>';
  const gs=dfillGText(open&&DFILL_PEND?Object.assign({},r,{g:DFILL_PEND.g,g2:DFILL_PEND.g2}):r);
  const ka=esc(JSON.stringify(r.k)).replace(/"/g,'&quot;');
  let h='<div class="dfr'+(last?' last':'')+(mv?' dfchg':'')+'">'+
    '<button type="button" class="dfmain" aria-label="'+esc(t(r.fav?'food.fillRowActFav':'food.fillRowAct',{name:r.name}))+'" onclick="dfillRowSheet('+ka+')">'+
      '<span class="dfnm">'+esc(r.name)+(r.fav?'<span class="dffav" aria-hidden="true">'+icon('star',13)+'</span>':'')+'</span><span class="dfsb">'+sub+'</span></button>'+
    '<button type="button" class="dfg'+(open?' on':'')+'" aria-label="'+esc(t('food.fillAmount',{g:gs}))+'" aria-expanded="'+open+'" onclick="dfillWheel('+ka+')">'+
      esc(gs)+icon(open?'up':'down',14)+'</button>'+
    /* the chevron opens the same sheet as the row: the same name, out of the tab order */
    '<button type="button" class="dfch" tabindex="-1" aria-label="'+esc(t('food.fillRowAct',{name:r.name}))+'" onclick="dfillRowSheet('+ka+')">'+icon('fwd',14)+'</button></div>';
  if(open)h+=dfillWheelHtml(r,plan);
  else if(pk&&!pk.done)h+='<div class="dfpack"><p>'+esc(t('food.fillPackLine',{g:dfillN(r.g),rest:dfillN(pk.rest),pack:dfillN(pk.pack),
      date:fmtDate(pk.since,{day:'numeric',month:'long'})}))+'</p>'+
    uiBtn(t('food.fillPackBtn',{g:dfillN(pk.left)}),'dfillFinish('+ka+')','')+
    '<p class="dfpk2">'+esc(t('food.fillPackAdd',{g:dfillN(pk.rest),kcal:dfillN(pk.add.kcal),p:dfillN(pk.add.p)}))+'<br>'+
      esc(t(pk.ok?'food.fillPackIn':'food.fillPackOut',{kcal:dfillN(pk.tot.kcal),left:dfillN(plan.L.kcal)}))+'</p></div>';
  return h;
}
function dfillWheelHtml(r,plan){
  const p=DFILL_PEND||{g:r.g,g2:r.g2};
  return'<div class="dfw"><div class="dtwheels"><div class="dtcols t"><div class="whband"></div>'+
      wheelHtml('dfw_a',DFILL_GR,dfillGi(p.g),function(v){return v}).replace('role="listbox"','role="listbox" aria-label="'+esc(r.name)+'"')+
      (r.pair?wheelHtml('dfw_b',DFILL_GR,dfillGi(p.g2),function(v){return v}).replace('role="listbox"','role="listbox" aria-label="'+esc(r.pair.name)+'"'):'')+
      '<span class="whunit">'+esc(t('food.fillG',{g:''}).trim())+'</span></div></div>'+
    '<div class="dflive" id="dflive" role="status" aria-live="polite">'+dfillLive(r.k,p.g,p.g2)+'</div>'+
    uiBtn(t('food.fillDone'),'dfillDone()','primary')+'</div>';
}
/* A food's name short enough for one line: up to its first comma and before the
   first word with a digit in it — "Ground beef 90% lean, cooked" is "Ground beef",
   «Грецький йогурт 0%» is «Грецький йогурт». A name that is nothing else stays whole. */
function dfillShort(name){
  const w=String(name||'').split(',')[0].trim().split(/\s+/), out=[];
  for(const x of w){if(/\d/.test(x))break;out.push(x)}
  return out.length?out.join(' '):String(name||'').split(',')[0].trim();
}
/* The live line: one sentence before Done — this row's change in kcal and what
   else moves to where (Ivan, 21 Dec, of the built card: «Пофікси це. Відразу.»). */
/* One sentence on one line: the key is read whole, then its names are set in
   a span that gives way with "…" when the line is too narrow; the words and
   numbers never do. The food being changed is not named: it is the row right
   above the wheel, and with both names on one line both were cut ("Greek yo… →
   Ground …"). */
function dfillOneLine(key,p){
  const q=Object.assign({},p,{moved:'\u0001b\u0001'}), nm={b:p.moved};
  return String(t(key,q)).split('\u0001').map(function(x,i){
    if(i%2)return'<span class="dfln '+x+'">'+esc(nm[x]||'')+'</span>';
    return x?'<span class="dflt">'+esc(x)+'</span>':'';
  }).join('');
}
function dfillLive(k,g,g2){
  const pv=dfillPreview(k,g,g2); if(!pv)return'';
  const L=pv.plan.L;
  const sg=n=>(n>=0?'+':'−')+dfillN(Math.abs(n));
  const dk=sg(pv.d.kcal);
  if(!pv.plan.ok)return dfillOneLine('food.fillLiveOff',{dk:dk});
  const moved=Object.keys(pv.plan.moved).map(function(mk){return pv.plan.rows.find(function(x){return x.k===mk})}).filter(Boolean);
  if(!moved.length)return dfillOneLine('food.fillLiveSame',{dk:dk,dp:sg(pv.d.p)});
  const short=L.p>0&&dfillTot(pv.before.rows.map(function(x){return x.k===k?Object.assign({},x,{g:g,g2:g2!=null?g2:x.g2}):x})).p<DFILL_P_MIN*L.p;
  const m=moved[0], two=moved.length>1;
  return dfillOneLine(short?(two?'food.fillLiveMoveP2':'food.fillLiveMoveP'):(two?'food.fillLiveMoveK2':'food.fillLiveMoveK'),{dk:dk,moved:dfillShort(m.name),g:dfillN(m.g)});
}
/* Carbs and fat do not decide whether a set is within target; one that comes up
   to 10 % over what is left reads "≈", not "of" (Ivan, 21 Dec: «Ж 26 з 24 · ✓ у
   межах цілі» read as a contradiction). The same tolerance as the calories, S177. */
const dfillNear=(v,l)=>l>0&&v>l&&v<=l*(1+DFILL_KCAL_TOL);
function dfillTotHtml(plan){
  const T=plan.tot, L=plan.L;
  const mac=function(keys,v,l){return t(keys[dfillNear(v,l)?1:0],{v:dfillN(v),l:dfillN(l)})};
  return'<div class="dftot"><span>'+esc(t('food.fillTot',{kcal:dfillN(T.kcal),left:dfillN(L.kcal),p:dfillN(T.p),lp:dfillN(L.p)}))+'</span></div>'+
    '<div class="dftot2"><span>'+esc(mac(['food.fillTotC','food.fillTotCNear'],T.c,L.c)+' · '+mac(['food.fillTotF','food.fillTotFNear'],T.f,L.f))+'</span>'+
      (plan.ok?'<span class="dfok">'+icon('check',14)+esc(t('food.fillOk'))+'</span>':'')+'</div>'+
    (plan.ok||!plan.rows.length?'':'<p class="dfnote">'+esc(t('food.fillOffBand'))+'</p>');
}
/* Why no set fits, in one line; with several meals ahead it names the one that falls short and by how much. */
function dfillWhy(plan){
  if(plan.why==='skip')return t('food.fillWhySkip');
  if(plan.why==='one')return t('food.fillWhyOne');
  const g=plan.gap, m=g&&(foodMeals(today())||[]).find(function(x){return x.id===g.slot});
  if(!m||g.has>=g.of)return t('food.fillWhyProtein');
  return t(g.by==='p'?'food.fillWhyMealP':'food.fillWhyMealK',{meal:mealName(m),has:dfillN(g.has),of:dfillN(g.of)});
}
/* The card can be turned off (Ivan, 21 Dec: «ця штука повинна бути опційною… може відключити її, і
   відповідно їй треба показати, де її потім знову включити»): key 'fill' of the screen cards
   (ui/card-edit.js) — its eye in Food's edit mode, «Hide this card» in its (i). */
/* Where the block stands (Ivan, 22 Dec: «не виносити його окремо на food, а щоб воно було всередині, коли ти
   натискаєш add food»; of the pictures, variant B: «Давай бі»): in Add food between Favourites and My dishes,
   folded to one line until it is opened, from five hours before the day's last meal (dfillLate). */
/* On the Food tab only while its screen is edited: one line with the eye, the way back to a hidden block. */
function dfillCard(d){
  if(d!==today()||!cedOn('food'))return'';
  return cardBlock('fill','<div class="card dfx" id="dfcard"><div class="dfxhead"><span class="dfxt"><b>'+esc(t('food.fillTitle'))+'</b></span></div></div>',{tab:'food'});
}
function dfillOpened(){return viewOf('fill.open','0')==='1'}
function dfillFold(){viewSet('fill.open',dfillOpened()?'0':'1');DFILL_OPEN=null;DFILL_PEND=null;haptic('light');render()}
/* The block in Add food, or nothing: hidden, a dish being built, another day, too early, or no plan. */
function dfillBox(){
  if(rcPicking()||rcpPicking()||foodDay()!==today()||!cardOn('fill')||!dfillLate(today(),minsNow()))return'';
  const plan=dfillPlan(today()); if(!plan)return'';
  const open=dfillOpened();
  return'<div class="card dfx'+(open?' open':'')+'" id="dfcard">'+
    '<button type="button" class="dfxhead" aria-expanded="'+open+'" onclick="dfillFold()"><span class="dfxt"><b>'+esc(t('food.fillTitle'))+'</b>'+
      '<span class="dfxl">'+esc(t('food.fillLeft',{kcal:dfillN(plan.L.kcal),p:dfillN(plan.L.p)}))+'</span></span>'+icon(open?'up':'down',18)+'</button>'+
    (open?dfillBody(plan):'')+'</div>';
}
/* The day as two bars: what is eaten, what this set adds, up to the day's target. */
function dfillBars(plan){
  const g=dayTargets(today()), T=plan.tot, L=plan.L;
  const bar=function(name,goal,left,add,txt){
    const pc=x=>Math.max(0,Math.min(100,x/Math.max(goal,1)*100)), ate=pc(goal-left);
    return'<div class="dfb"><div class="dfbt"><span>'+esc(name)+'</span><span>'+esc(txt)+'</span></div>'+
      '<div class="dfbar"><i style="width:'+ate.toFixed(1)+'%"></i><i class="s" style="width:'+Math.min(100-ate,pc(add)).toFixed(1)+'%"></i></div></div>'};
  return'<div class="dfbars">'+bar(t('food.fillBarK'),g.kcal,L.kcal,T.kcal,t('food.fillBarLeft',{n:dfillN(L.kcal)}))+
    bar(t('food.fillBarP'),+g.p||0,L.p,T.p,t('food.fillBarLeftP',{n:dfillN(L.p)}))+
    '<div class="dfleg"><span><i></i>'+esc(t('food.fillLegAte'))+'</span><span><i class="s"></i>'+esc(t('food.fillLegSet'))+'</span>'+
      '<button type="button" class="dfib" aria-label="'+esc(t('food.fillHow'))+'" onclick="dfillInfo()">'+uiInfoGlyph()+'</button></div></div>';
}
function dfillBody(plan){
  let h=dfillBars(plan);
  if(plan.state==='off')h+='<p class="dfwhy">'+esc(dfillWhy(plan))+'</p>';
  (plan.slots||[]).forEach(function(s){
    const rows=plan.rows.filter(function(r){return r.slot===s.id}); if(!rows.length)return;
    const x=dfillTot(rows);
    h+='<div class="dfgrp"><div class="dfgh"><b>'+esc(dfillSlotName(plan.slots,s.id))+'</b><span>'+esc(t('food.fillSub',{p:dfillN(x.p),kcal:dfillN(x.kcal)}))+'</span></div>'+
      rows.map(function(r,i){return dfillRowHtml(r,plan,i,i===rows.length-1)}).join('')+'</div>';
  });
  if(plan.rows.length)h+=dfillTotHtml(plan)+'<div class="dfbtns">'+uiBtn(t(plan.state==='off'?'food.fillAddPart':'food.fillAddAll'),'dfillAddAll()','primary')+'</div>';
  if(plan.state==='off'&&plan.skips)
    h+='<div class="dfskip"><span>'+esc(t('food.fillSkipped',{n:plan.skips}))+'</span>'+uiBtn(t('food.fillBringBack'),'dfillBringBack()','')+'</div>';
  h+='<button type="button" class="dfhide" onclick="dfillHide()">'+esc(t('food.fillHide'))+'</button>';
  DFILL_SHOWMV=false;
  if(DFILL_OPEN&&typeof queueMicrotask==='function')queueMicrotask(dfillBind);
  return h;
}
/* The wheel turns: the live line follows; nothing is kept until Done. */
function dfillBind(){
  ['dfw_a','dfw_b'].forEach(function(id,j){
    const el=document.getElementById(id); if(!el||el.dataset.bound)return;
    el.dataset.bound='1';
    wheelBind(id,function(i){
      if(!DFILL_PEND)return;
      if(j)DFILL_PEND.g2=DFILL_GR[i];else DFILL_PEND.g=DFILL_GR[i];
      const lv=document.getElementById('dflive'); if(lv)lv.innerHTML=dfillLive(DFILL_OPEN,DFILL_PEND.g,DFILL_PEND.g2);
      const b=el.closest('.dfw'), btn=b&&b.previousElementSibling&&b.previousElementSibling.querySelector('.dfg');
      const r=(dfillPlan(today())||{rows:[]}).rows.find(function(x){return x.k===DFILL_OPEN});
      if(btn&&r){const gs=dfillGText(Object.assign({},r,DFILL_PEND));btn.firstChild.textContent=gs;btn.setAttribute('aria-label',t('food.fillAmount',{g:gs}))}
    });
  });
}
function dfillWheel(k){
  if(DFILL_OPEN===k){DFILL_OPEN=null;DFILL_PEND=null;render();return}
  const p=dfillPlan(today()), r=p&&p.rows.find(function(x){return x.k===k}); if(!r)return;
  DFILL_OPEN=k;DFILL_PEND={g:r.g,g2:r.g2};
  render();
}
function dfillDone(){
  const p=dfillPlan(today()), r=p&&p.rows.find(function(x){return x.k===DFILL_OPEN});
  if(r&&DFILL_PEND&&(DFILL_PEND.g!==r.g||(r.pair&&DFILL_PEND.g2!==r.g2)))
    dfillSetRow(r.k,DFILL_PEND.g,r.pair?r.pair.k:null,r.pair?DFILL_PEND.g2:0);
  DFILL_OPEN=null;DFILL_PEND=null;DFILL_SHOWMV=true;
  haptic('tap');render();
}
/* "Finish the pack": the row takes what is left in it, as if set on the wheel. */
function dfillFinish(k){
  const p=dfillPlan(today()), pk=dfillPack(p,k); if(!pk)return;
  dfillSetGrams(k,pk.left);DFILL_SHOWMV=true;haptic('tap');render();
}
/* ---------- the row's sheet: replace or remove ---------- */
function dfillRowSheet(k){
  const p=dfillPlan(today()), r=p&&p.rows.find(function(x){return x.k===k}); if(!r)return;
  const x=dfillRowTot(r), sw=dfillSwaps(p,k), back=new Date(dfillBackOn()+'T00:00:00').getDay();
  const ka=esc(JSON.stringify(k)).replace(/"/g,'&quot;');
  sheet('<h3 class="dfshh">'+esc(r.name+' · '+dfillGText(r))+'</h3>'+
    '<p class="dfshs">'+esc(dfillSlotName(p.slots,r.slot)+' · '+t('food.fillSub',{p:dfillN(x.p),kcal:dfillN(x.kcal)}))+'</p>'+
    uiStack(
      sw.length?uiList(sw.map(function(o){const y=dfillRowTot(o.row);
        return uiRow({raw:1,label:esc(o.row.name),sub:esc(t('food.fillSwapSub',{g:dfillN(o.row.g),p:dfillN(y.p)})),value:t('food.kcalN',{n:dfillN(y.kcal)}),
          onclick:'dfillSwap('+ka+','+esc(JSON.stringify(o.c.k)).replace(/"/g,'&quot;')+')'})}),t('food.fillReplace')):'',
      '<div class="dfrm">'+uiBtn(t('food.fillRemove'),'dfillRemove('+ka+')','')+
        '<p class="dfcap">'+esc(t('food.fillBack',{day:t(DFILL_DAYK[back])}))+'</p></div>'));
}
function dfillSwap(k,k2){dfillSetSwap(k,k2);DFILL_OPEN=null;closeSheet();haptic('tap');render()}
function dfillRemove(k){
  const p=dfillPlan(today()), r=p&&p.rows.find(function(x){return x.k===k});
  const was=dfillSkipAdd(k);
  if(DFILL_OPEN===k){DFILL_OPEN=null;DFILL_PEND=null}
  closeSheet();render();
  toast(t('food.fillRemoved'),{sub:r?r.name:'',kind:'info',action:{label:t('train.undo'),fn:function(){dfillSkipSet(was);render()}}});
}
function dfillBringBack(){const was=(ST.food.fillSkip||[]).slice();dfillSkipSet([]);render();
  toast(t('food.fillBringBack'),{kind:'info',action:{label:t('train.undo'),fn:function(){dfillSkipSet(was);render()}}})}
/* ---------- "Add all to diary" ---------- */
function dfillAddAll(){
  const p=dfillPlan(today()); if(!p||!p.rows.length)return;
  const list=dfillEntries(p), added=[];
  list.forEach(function(o){const e=addFood(o);if(e)added.push(e)});
  DFILL_OPEN=null;DFILL_PEND=null;
  haptic('ok');render();
  const kcal=sumFood(added).kcal;
  toast(t('food.fillAdded',{n:added.length}),{sub:t('food.fillAddedSub',{kcal:fmtNum(kcal)}),kind:'ok',
    action:{label:t('train.undo'),fn:function(){added.forEach(undoAddFood);render()}}});
}
function dfillInfo(){
  /* The rule with today's own numbers: where the foods come from and over which span (the person may choose it),
     what is left, the band it makes, and the fat of the set shown. */
  const plan=dfillPlan(today()), L=plan&&plan.L||dfillRemain(today());
  const ahead=dfillSlots(today(),minsNow()), cs=dfillCands(today(),ahead[0]&&ahead[0].id), W=dfillWindow(today());
  const nf=cs.filter(function(c){return c.fav}).length, ch=dfillWinOf();
  const p=[t('food.fillInfo1',{fav:dfillN(nf),often:dfillN(cs.length-nf),share:dfillN(DFILL_REG_SHARE*100),min:dfillN(DFILL_REG_MIN)})];
  const n={logged:dfillN(W.logged),foods:dfillN(W.foods)};
  const why=!W.auto?(W.win==='all'?t('food.fillWinMineAll',n):t('food.fillWinMine',Object.assign({n:W.win},n)))
    :W.win!=='all'?t('food.fillWinAuto',Object.assign({n:W.win},n))
    :W.total<DFILL_WIN_LOGGED?t('food.fillWinAutoFew',n)
    :t('food.fillWinAutoAll',Object.assign({minDays:dfillN(DFILL_WIN_LOGGED),minFoods:dfillN(DFILL_WIN_FOODS)},n));
  const win='<div class="dfwin"><div class="sectitle">'+esc(t('food.fillWinTitle'))+'</div>'+
    uiChips([['auto',t('food.fillWinA')],['7',t('food.fillWin7')],['14',t('food.fillWin14')],['28',t('food.fillWin28')],['all',t('food.fillWinAll')]],ch,'dfillWinPick')+
    '<p class="dfinfo dfwhy2">'+esc(why)+'</p></div>';
  const q=[];
  if(L)q.push(t('food.fillInfo2',{left:dfillN(L.kcal),lp:dfillN(L.p),lo:dfillN(L.kcal*(1-DFILL_KCAL_TOL)),hi:dfillN(L.kcal*(1+DFILL_KCAL_TOL)),pmin:dfillN(L.p*DFILL_P_MIN)}));
  if(L&&plan&&plan.ok&&plan.rows&&plan.rows.length)q.push(t('food.fillInfo5',{f:dfillN(plan.tot.f),lf:dfillN(L.f)}));
  q.push(t('food.fillInfo6',{over:dfillN(DFILL_MEAL_OVER*100)}),t('food.fillInfo3'),t('food.fillInfo4'));
  const para=x=>'<p class="dfinfo">'+esc(x)+'</p>';
  sheet('<h3>'+esc(t('food.fillHow'))+'</h3>'+uiStack(p.map(para).join('')+win+q.map(para).join('')+
    (cardOn('fill')?uiBtn(t('food.fillHide'),'dfillHide()',''):'')));
}
/* A span chosen in the (i): kept as a value, the card drawn again under the sheet, the sheet with its new reason. */
function dfillWinPick(v){dfillWinSet(v);haptic('light');render();dfillInfo()}
/* «Hide this card»: off as a value (ST.settings.cards.fill=false, synced per key), and one line saying where it
   comes back, with a button that takes the person there — Food's edit mode, where the card waits dimmed
   with its eye. */
function dfillHide(){
  cardSet('fill',false);closeSheet();haptic('light');render();
  toast(t('food.fillHidden'),{sub:t('food.fillWhereBack'),action:{label:t('food.fillShowWhere'),fn:function(){
    TAB='food';NAV=[];FDAY=null;cedStart('food');
    const c=document.getElementById('dfcard');if(c)c.scrollIntoView({block:'center'});
  }}});
}
