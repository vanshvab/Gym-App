/* OVERHUMAN — learning the app (Vanshvab, 28 Dec: «має бути все максимально інтуїтивно, от просто і не надто складно
   для користувача. Особливо для новачків. Можливо, зробити якесь навчання, типу перший раз, коли людина заходить, або
   можна ще включити»; then, of the mock-up after looking at how the best apps do it: «Покажи мені відразу в застосунку»).

   Four parts, each one a pattern the best apps share, none of them in the way:
   - guideStartCard(): "How to start" at the top of Health until the first workout. Three steps, each a button to where
     it is done, ticked once it is; × closes it for good. It is the only thing that offers the tour.
   - guideTour(i): five steps over the tab bar, each tab lit with one sentence under it, Skip and Next. Only when asked
     for, from the card or from Settings. Nothing is stored: a tour is a reading, not a choice.
   - guideTip(key, …): a short card the first time a screen is empty or new, closed with ×. Today one: Analytics before
     the third workout. A tip is a value per key, so it can be put back.
   - viewGuide(): Settings › Learn the app — how to start, the tour again, tips on/off, read tips again. A small "?"
     beside Health's title leads to it for the first ten workouts, then steps aside (Vanshvab: «маленька кнопочка,
     вона не повинна заважати нікому… не завжди», «логічніше… в налаштуваннях. Або… на головному екрані… маленьке,
     непримітне»).

   State: ST.settings.guide, a flat map, every value one answer and synced per key (['settings','guide'] in SYNC_FIELDS):
     start: false   the card was closed
     tips:  false   tips are off
     t_<key>: true  that tip was closed; false puts it back
   Nothing here writes on a read: the map is attached by guideEdit, which only a tap calls. */

/* The small "?" icon: our line set, 24-px grid, stroke 2. */
ICON.help='<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.3-2.4 3.6"/><path d="M12 17h.01"/>';

/* The first ten workouts are when the "?" on Health is still offered. */
const GUIDE_NEW_SESSIONS=10;
/* Analytics says "empty for now" until this many workouts are logged (its own empty state names 2–3). */
const GUIDE_PROG_EMPTY=3;

function guideState(){const g=ST.settings&&ST.settings.guide;return g&&typeof g==='object'&&!Array.isArray(g)?g:{}}
function guideEdit(k,v){
  ST.settings.guide=Object.assign({},guideState());
  ST.settings.guide[k]=v;
  save();
}
const guideTipsOn=()=>guideState().tips!==false;
const guideIsNew=()=>(ST.sessions||[]).length<GUIDE_NEW_SESSIONS;

/* ---------- How to start ---------- */
function guideStartShown(){return guideState().start!==false&&!(ST.sessions||[]).length&&!ST.draft}
function guideSteps(){
  const plan=(ST.mesos||[]).some(m=>m.active), bw=(ST.profile&&ST.profile.bw||[]).length>0;
  return[
    {lb:t('guide.st1'),done:plan,go:"setTab('train')"},
    {lb:t('guide.st2'),done:false,go:"setTab('train')"},
    {lb:t('guide.st3'),done:bw,go:'guideToWeight()'}];
}
function guideStepsHtml(){
  return'<ol class="gd-steps">'+guideSteps().map((s,i)=>'<li><button type="button" class="gd-step'+(s.done?' done':'')+'" onclick="'+s.go+'">'+
    '<span class="gd-n" aria-hidden="true">'+(s.done?icon('check',16):(i+1))+'</span>'+
    '<span class="gd-l">'+esc(s.lb)+(s.done?'<span class="vh">, '+esc(t('guide.stDone'))+'</span>':'')+'</span>'+icon('fwd',14)+'</button></li>').join('')+'</ol>';
}
function guideStartCard(){
  if(!guideStartShown())return'';
  return'<section class="gd-card" aria-labelledby="gdStartT">'+
    '<div class="gd-head"><h3 id="gdStartT">'+esc(t('guide.startT'))+'</h3>'+
      '<button type="button" class="gd-x" aria-label="'+esc(t('guide.close'))+'" onclick="guideStartClose()">'+icon('close',18)+'</button></div>'+
    guideStepsHtml()+
    uiBtn(t('guide.tourBtn'),'guideTour(0)','primary gd-tourbtn')+
    '<p class="gd-foot">'+esc(t('guide.startF'))+'</p></section>';
}
function guideStartClose(){guideEdit('start',false);haptic('light');render()}
/* Step 3: the weigh-in field on this same screen. */
function guideToWeight(){
  if(TAB!=='health'||NAV.length)setTab('health');
  requestAnimationFrame(function(){const b=$('#hweight');if(!b)return;b.scrollIntoView({block:'center',behavior:'smooth'});const f=b.querySelector('input');if(f)f.focus({preventScroll:true})});
}

/* ---------- the tour of the tabs ---------- */
const GUIDE_TOUR=[['health','guide.tHealthT','guide.tHealth'],['train','guide.tTrainT','guide.tTrain'],['food','guide.tFoodT','guide.tFood'],
  ['prog','guide.tStatsT','guide.tStats'],['me','guide.tMoreT','guide.tMore']];
let GUIDE_AT=-1;
function guideTour(i){
  if(SHEET)closeSheet();
  GUIDE_AT=i;
  const st=GUIDE_TOUR[i];
  setTab(st[0]);
  requestAnimationFrame(()=>guideTourDraw(true));
  /* the live tab widens to show its name and the capsule slides to it: light it again once the bar has settled */
  const at=i;setTimeout(()=>{if(GUIDE_AT===at)guideTourDraw(false)},420);
}
function guideTourDraw(first){
  if(GUIDE_AT<0)return;
  const st=GUIDE_TOUR[GUIDE_AT], n=GUIDE_TOUR.length, last=GUIDE_AT===n-1;
  const tab=$('#tabbar [data-tab="'+st[0]+'"]');
  let lay=$('#gtour');
  if(!lay){lay=document.createElement('div');lay.id='gtour';document.body.appendChild(lay);document.addEventListener('keydown',guideKey)}
  lay.setAttribute('role','dialog');lay.setAttribute('aria-modal','true');lay.setAttribute('aria-label',t('guide.tourA'));
  const r=tab?tab.getBoundingClientRect():null;
  /* A tab bar at the bottom puts the bubble above its tab; the side bar of a computer puts it to the right. */
  const side=!!r&&r.left<innerWidth/2&&r.right<innerWidth*.35&&r.top<innerHeight*.8;
  const hole=r?'<div class="gt-hole" style="left:'+(r.left-4)+'px;top:'+(r.top-4)+'px;width:'+(r.width+8)+'px;height:'+(r.height+8)+'px"></div>':'<div class="gt-dim"></div>';
  const pos=!r?'bottom:calc(24px + var(--safe-b))':side?'left:'+(r.right+16)+'px;top:'+Math.max(16,Math.min(r.top-8,innerHeight-260))+'px':'bottom:'+(innerHeight-r.top+16)+'px';
  const dots=GUIDE_TOUR.map((_,k)=>'<i'+(k===GUIDE_AT?' class="on"':'')+'></i>').join('');
  lay.innerHTML=hole+'<div class="gt-bub'+(side?' side':'')+'" style="'+pos+'">'+
    '<div class="gt-top"><h3 class="gt-t" id="gtT">'+esc(t(st[1]))+'</h3><span class="gt-n">'+esc(t('guide.of',{i:GUIDE_AT+1,n:n}))+'</span></div>'+
    '<p class="gt-s">'+esc(t(st[2]))+'</p><div class="gt-dots" aria-hidden="true">'+dots+'</div>'+
    '<div class="gt-btns">'+(last?'':uiBtn(t('guide.skip'),'guideTourEnd()',''))+uiBtn(t(last?'guide.done':'guide.next'),last?'guideTourEnd()':'guideTour('+(GUIDE_AT+1)+')','primary')+'</div></div>';
  const go=lay.querySelector('.gt-btns .primary');if(go)go.focus({preventScroll:true});
  if(first)haptic('light');
}
function guideTourEnd(){
  GUIDE_AT=-1;
  const lay=$('#gtour');if(lay)lay.remove();
  document.removeEventListener('keydown',guideKey);
}
function guideKey(e){
  if(GUIDE_AT<0)return;
  if(e.key==='Escape')guideTourEnd();
  else if(e.key==='ArrowRight'&&GUIDE_AT<GUIDE_TOUR.length-1)guideTour(GUIDE_AT+1);
  else if(e.key==='ArrowLeft'&&GUIDE_AT>0)guideTour(GUIDE_AT-1);
}
/* The bar moves when the window is turned or resized: the light follows its tab. */
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',function(){if(GUIDE_AT>=0)guideTourDraw(false)});

/* ---------- tips on a screen ---------- */
/* guideTip(key, title, text, when): the card, or '' when tips are off, it was closed, or it does not apply. */
function guideTip(key,title,text,when){
  if(!when||!guideTipsOn()||guideState()['t_'+key]===true)return'';
  return'<aside class="gd-tip" aria-label="'+esc(title)+'">'+uiPic('info')+
    '<div class="gd-tb"><b>'+esc(title)+'</b><span>'+esc(text)+'</span></div>'+
    '<button type="button" class="gd-x" aria-label="'+esc(t('guide.tipClose'))+'" onclick="guideTipClose(\''+key+'\')">'+icon('close',18)+'</button></aside>';
}
function guideTipClose(k){guideEdit('t_'+k,true);haptic('light');render()}
/* Analytics before the third workout. */
function guideTipProg(){return guideTip('prog',t('guide.tipProgT'),t('guide.tipProg'),(ST.sessions||[]).length<GUIDE_PROG_EMPTY)}
const GUIDE_TIPS=['prog'];

/* ---------- Health: the small "?" beside the title ---------- */
function guideHelpBtn(){
  if(!guideIsNew())return'';
  return'<button type="button" class="iconbtn gd-help" aria-label="'+esc(t('guide.helpA'))+'" onclick="go(\'guide\')">'+icon('help',22)+'</button>';
}

/* ---------- Settings › Learn the app ---------- */
function guideRow(){return stRow({ic:'help',label:t('guide.learn'),onclick:"go('guide')",attr:'id="p_guide"'})}
function viewGuide(){
  return uiScreen({title:t('guide.learn'),body:setBody([
    stGroup('',[
      uiRow({pic:stTile('check'),raw:true,label:esc(t('guide.startT')),sub:esc(t('guide.guideS')),onclick:"go('guideStart')",chev:true,attr:'id="gd_start"'}),
      uiRow({pic:stTile('help'),raw:true,label:esc(t('guide.tour')),sub:esc(t('guide.tourS')),onclick:'guideTour(0)',chev:true,attr:'id="gd_tour"'})]),
    stGroup('',[stSwitch(t('guide.tips'),guideTipsOn(),'guideTipsSet',null,null,'id="gd_tips"'),
      stAct(t('guide.reset'),'guideReset()')],t('guide.tipsF'))])});
}
function guideTipsSet(v){guideEdit('tips',v==='1');haptic('light');render()}
/* Every tip that was closed comes back, and the card too while there is no workout yet. Values, never deletes. */
function guideReset(){
  ST.settings.guide=Object.assign({},guideState());
  GUIDE_TIPS.forEach(k=>{ST.settings.guide['t_'+k]=false});
  ST.settings.guide.start=true;ST.settings.guide.tips=true;
  save();haptic('success');toast(t('guide.resetDone'),{kind:'ok'});render();
}
/* Learn the app › How to start: the card's three steps, as a page of their own. */
function viewGuideStart(){
  return uiScreen({title:t('guide.startT'),body:uiStack('<div class="gd-card gd-page">'+guideStepsHtml()+uiBtn(t('guide.tourBtn'),'guideTour(0)','primary gd-tourbtn')+'</div>')});
}
