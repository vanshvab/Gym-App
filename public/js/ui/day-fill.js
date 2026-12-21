/* OVERHUMAN — the Food card "Fill the rest of the day" (domain/day-fill.js)
   Ivan, 21 Dec 2026, of picture v3: «Погоджую, подобається». On «Їжа →
   Щоденник» under the day's buttons:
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
    '<button type="button" class="dfmain" aria-label="'+esc(t('food.fillRowAct',{name:r.name}))+'" onclick="dfillRowSheet('+ka+')">'+
      '<span class="dfnm">'+esc(r.name)+'</span><span class="dfsb">'+sub+'</span></button>'+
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
/* The live line: this row's change, what else moves, the total — before Done. */
function dfillLive(k,g,g2){
  const pv=dfillPreview(k,g,g2); if(!pv)return'';
  const r=pv.before.rows.find(function(x){return x.k===k}), L=pv.plan.L, tot=pv.plan.tot;
  const sg=n=>(n>=0?'+':'−')+dfillN(Math.abs(n));
  const lines=[esc(t('food.fillLiveRow',{name:r.name,from:dfillN(r.g),to:dfillN(g),dk:sg(pv.d.kcal),dp:sg(pv.d.p)}))];
  const short=L.p>0&&dfillTot(pv.before.rows.map(function(x){return x.k===k?Object.assign({},x,{g:g,g2:g2!=null?g2:x.g2}):x})).p<DFILL_P_MIN*L.p;
  Object.keys(pv.plan.moved).forEach(function(mk){
    const m=pv.plan.rows.find(function(x){return x.k===mk}); if(!m)return;
    lines.push(esc(t(short?'food.fillLiveMoveP':'food.fillLiveMoveK',{name:m.name,from:dfillN(pv.plan.moved[mk]),to:dfillN(m.g)})));
  });
  lines.push(pv.plan.ok?esc(t('food.fillLiveTot',{kcal:dfillN(tot.kcal),left:dfillN(L.kcal),p:dfillN(tot.p),lp:dfillN(L.p)})):esc(t('food.fillLiveOff')));
  return lines.join('<br>');
}
function dfillTotHtml(plan){
  const T=plan.tot, L=plan.L;
  return'<div class="dftot"><span>'+esc(t('food.fillTot',{kcal:dfillN(T.kcal),left:dfillN(L.kcal),p:dfillN(T.p),lp:dfillN(L.p)}))+'</span></div>'+
    '<div class="dftot2"><span>'+esc(t('food.fillTot2',{c:dfillN(T.c),lc:dfillN(L.c),f:dfillN(T.f),lf:dfillN(L.f)}))+'</span>'+
      (plan.ok?'<span class="dfok">'+icon('check',14)+esc(t('food.fillOk'))+'</span>':'')+'</div>'+
    (plan.ok||!plan.rows.length?'':'<p class="dfnote">'+esc(t('food.fillOffBand'))+'</p>');
}
function dfillCard(d){
  if(d!==today())return'';
  const plan=dfillPlan(d); if(!plan)return'';
  let h='<div class="card dfcard" id="dfcard"><div class="dfhead"><h3>'+esc(t('food.fillTitle'))+'</h3>'+
    '<button type="button" class="dfib" aria-label="'+esc(t('food.fillHow'))+'" onclick="dfillInfo()">'+icon('info',18)+'</button></div>';
  if(plan.state==='off')h+='<p class="dfwhy">'+esc(t(plan.why==='skip'?'food.fillWhySkip':plan.why==='one'?'food.fillWhyOne':'food.fillWhyProtein'))+'</p>';
  (plan.slots||[]).forEach(function(s){
    const rows=plan.rows.filter(function(r){return r.slot===s.id}); if(!rows.length)return;
    h+='<div class="dfmeal">'+esc(dfillSlotName(plan.slots,s.id))+'</div>'+
      rows.map(function(r,i){return dfillRowHtml(r,plan,i,i===rows.length-1)}).join('');
  });
  if(plan.rows.length)h+=dfillTotHtml(plan)+
    '<div class="dfbtns">'+uiBtn(t(plan.state==='off'?'food.fillAddPart':'food.fillAddAll'),'dfillAddAll()','primary')+'</div>';
  if(plan.state==='off'&&plan.skips)
    h+='<div class="dfskip"><span>'+esc(t('food.fillSkipped',{n:plan.skips}))+'</span>'+uiBtn(t('food.fillBringBack'),'dfillBringBack()','')+'</div>';
  DFILL_SHOWMV=false;
  if(DFILL_OPEN&&typeof queueMicrotask==='function')queueMicrotask(dfillBind);
  return h+'</div>';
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
  sheet('<h3>'+esc(t('food.fillHow'))+'</h3>'+uiStack(
    ['food.fillInfo1','food.fillInfo2','food.fillInfo3','food.fillInfo4'].map(function(k){return'<p class="dfinfo">'+esc(t(k))+'</p>'}).join('')));
}
