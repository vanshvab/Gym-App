/* OVERHUMAN — the tabs on a computer, page by page

   From 1280 px a tab is laid out by its plan here instead of flowing in two
   columns (ui/desktop.js does the moving, the looks are in index.html's
   desktop block). A plan only says what stands where: every node is the
   screen's own, found by the same marks the screen is drawn with. A drawing
   the plan does not recognise — the edit mode, an empty page — answers null
   and flows in columns as before; a card it does not know goes under the
   rest, so a new card is never lost.

   What only a finger could do gets its button here: a strip swiped sideways
   stands open or has ‹ ›. Those buttons are marked .dkown and go when the
   places are taken out. */

/* The screen's own children, from the first that matches to the next that starts something else. */
const dkKids=root=>[].slice.call(root.children);
const dkIs=(e,s)=>!!e&&e.matches(s);
/* Cut into named runs: `starts` is [[name, selector or test], …]; a child that
   starts none belongs to the run before it. A test is told that run's name. */
function dkRuns(root,starts){
  const out={}; let cur='head';
  dkKids(root).forEach(function(e){
    const s=starts.find(function(x){return typeof x[1]==='function'?x[1](e,cur):e.matches(x[1])});
    if(s)cur=s[0];
    (out[cur]=out[cur]||[]).push(e);
  });
  return out;
}
function dkOwn(html){const d=document.createElement('div');d.innerHTML=tr(html);const e=d.firstElementChild;e.classList.add('dkown');return e}
/* The same block again, the very node, while what it says has not changed: the focus stays where it was. */
const DKSAME={};
function dkSame(key,html){const k=DKSAME[key];return k&&k.html===html?k.el:(DKSAME[key]={html:html,el:dkOwn(html)}).el}
/* ‹ › on both sides of a strip's dots. */
function dkSteps(strip,dots){
  if(!strip||!dots)return;
  const b=function(n,ic,k){return'<button type="button" class="k-icon" onclick="dkStep(\''+strip.id+'\','+n+')" aria-label="'+esc(t(k))+'">'+icon(ic,18)+'</button>'};
  dots.classList.add('dkdots');
  dots.insertAdjacentElement('beforebegin',dkOwn(b(-1,'back','desk.prev')));dots.insertAdjacentElement('afterend',dkOwn(b(1,'fwd','desk.next')));
}
function dkStep(id,n){const s=document.getElementById(id);if(s)s.scrollBy({left:n*s.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}

/* ---------- Food ---------- the diary in the middle, the day and what is added to it beside it, the rest under them */
DESK_PLANS.food=function(v){
  const root=v.querySelector(':scope>.fselroom')||v;
  if(typeof cedOn==='function'&&cedOn('food')||!root.querySelector(':scope>.dvhead'))return null;
  const title=e=>dkIs(e,'.sectitle'), late=c=>c==='week'||c==='stats'||c==='habits';
  const r=dkRuns(root,[['side','.dash'],['drink','.wcard,.cafcard'],['diary','.dvhead'],['week','#fd_week'],['foot','.ced-foot'],
    ['stats',e=>title(e)&&dkIs(e.nextElementSibling,'#anstrip')],['habits',(e,c)=>title(e)&&(late(c)||c==='diary')],['supp',title],
    ['phase',(e,c)=>e.getAttribute('onclick')==="go('strategy')"&&c!=='side'&&!late(c)],
    ['notes',(e,c)=>c==='phase']]);
  const find=dkOwn('<button type="button" class="dksearch" onclick="addAt(null)" aria-keyshortcuts="/">'+icon('search',18)+'<span>'+esc(t('desk.findFood'))+'</span><kbd>/</kbd></button>');
  dkSteps(root.querySelector('#dashrow'),root.querySelector('#dashdots'));
  const cards=['supp','phase','notes'].filter(k=>r[k]), w=cards.length?'s'+12/cards.length:'';
  return{root:root,tree:[{c:'dktop',n:r.head||[]},
    {c:'dkw',n:[{c:'dkm',n:r.diary},{c:'dks',n:[find].concat(r.side||[],r.drink||[])}]},
    {c:'dkg',n:cards.map(k=>({c:w+' dkfill',n:r[k]})).concat(
      r.week?{c:(r.stats||r.habits?'s6':'')+' dkfill',n:r.week}:[],
      r.stats||r.habits?{c:(r.week?'s6':'')+' dkopen',n:(r.stats||[]).concat(r.habits||[])}:[],
      r.foot?{c:'',n:r.foot}:[])}]};
};

/* ---------- Health ---------- today and recovery across, the weight beside its reminders, the body's three cards in a row */
DESK_PLANS.health=function(v){
  const root=v.querySelector(':scope>.k-blocks');
  if(!root||cedOn('health')||!root.querySelector(':scope>#hweight'))return null;
  const kids=dkKids(root), id=s=>root.querySelector(':scope>#'+s), has=s=>kids.find(e=>e.querySelector(s));
  const today=has('.ht-strip'), folds=has('.hfold'), foot=has('.ced-foot'), wt=id('hweight'), rem=id('hremind');
  const three=['htape','hfat','hphotos'].map(id).filter(Boolean);
  const known=[today,folds,foot,wt,rem].concat(three), top=[], low=[];
  kids.filter(e=>known.indexOf(e)<0).forEach(e=>(kids.indexOf(e)<kids.indexOf(wt)?top:low).push(e));
  const row=(e,c)=>e&&{c:c+' dkcard1',n:[e]};
  return{root:root,after:dkWeightFit,tree:[{c:'dkg',n:[row(today,'')].concat(top.map(e=>row(e,'')),
    [row(wt,rem?'s7':''),row(rem,'s5')],three.map(e=>row(e,'s'+12/three.length)),low.map(e=>row(e,'')),[row(folds,''),row(foot,'')])}]};
};
/* The weight's line takes the height its card has beside the reminders: drawn again for that box, the phone's drawing hidden under it. */
function dkWeightFit(){
  const box=document.querySelector('.dkx>#hweight .chartbox'); if(!box)return;
  const old=box.querySelector('.dkown'); if(old)old.remove();
  const w=Math.floor(box.clientWidth), h=Math.floor(box.clientHeight), pts=bodyWeightPts();
  if(w<340||pts.length<2)return;
  box.appendChild(dkOwn(bodyWeightLine(pts,{w:w,h:Math.max(160,h)})));
}

/* ---------- My programs ---------- the list on the left, the programme picked in it open on the right */
DESK_PLANS['go:plans']=function(v){
  const root=v.querySelector(':scope>.k-screen'), body=root&&root.querySelector(':scope>.k-body'), m=body&&dkPlanPicked();
  if(!m)return null;
  const act=body.querySelector(':scope>#plact'), list=dkKids(body).filter(e=>e!==act), top=dkKids(root).filter(e=>e!==body);
  return{root:root,open:[body],tree:[{c:'dkplhd',n:top},act&&{c:'',n:[act]},{c:'dkl',n:[{c:'dklist',n:list},{c:'dkdet',n:[dkSame('plan'+LANGUAGE(),planDetailHtml(m,true))]}]}].filter(Boolean),
    after:function(){dkPlanMark(m.id)},   // a press on a row picks it (planOpen, ui/plan-card.js)
    undo:function(){dkPlanMark(null)}};
};
function dkPlanMark(id){document.querySelectorAll('#plgroups .plrow[data-plan]').forEach(e=>{if(e.getAttribute('data-plan')===id)e.setAttribute('aria-current','true');else e.removeAttribute('aria-current')})}
function dkPlanPicked(){
  const L=ST.mesos.filter(m=>!m.archived), id=viewOf('plans.pick','');
  return L.find(m=>m.id===id)||L.find(m=>m.active)||L[0]||null;
}
/* "/" opens the food search from the diary, as on every site with a search. Never while something is being typed. */
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('keydown',function(e){
  if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||!document.body.classList.contains('dkp')||TAB!=='food'||document.getElementById('scrim'))return;
  if(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]'))return;
  e.preventDefault();addAt(null);
});
