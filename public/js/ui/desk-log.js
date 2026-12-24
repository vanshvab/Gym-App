/* OVERHUMAN — the workout on a computer

   The logger is the phone's own screen (viewLog, ui/screen-train.js), drawn
   once. From 1024 px a column stands beside it and stays in sight while the
   sets scroll: the rest, the last times of the movement in hand, the list of
   movements. The looks are in the desktop block of index.html (body.dk-work);
   under 1024 px nothing here draws anything.

     the column     #dkside, a sibling of #view: a redraw of the screen never
                    takes it away, and it is written again only when what it
                    says has changed.
     the keyboard   Enter in a set's field saves the set and goes on to the
                    next one not done; ↑ ↓ change the number by the field's
                    step; Esc leaves the field. All of it only when the key is
                    pressed IN a set's field: a note or a search types freely.
     the place      a redraw replaces the control that had the focus, so the
                    same control is found again and focused: without it Tab
                    began from the top of the page after every set. */

const DKW_ON='(min-width:1024px)', DKW_TIMES=4;
let DKW_EN=null,      // the movement in hand: where the focus last was, else the first with a set to do
    DKW_FOC=null,     // the control that had the focus, by its id or its own handler
    DKW_WANT=null,    // the set Enter asked to save: once it is done the focus goes on from it
    DKW_HTML='';

const deskLogOn=()=>deskOn(DKW_ON)&&onLog()&&!!ST.draft&&!(typeof fsBlankOn==='function'&&fsBlankOn(ST.draft));
/* The movements of the plan: the warm-up and cool-down blocks have a place on the screen, not in this list. */
const deskLogMain=d=>d.entries.map((en,ei)=>({en,ei})).filter(x=>!x.en.wc);
const deskLogLeft=en=>en.sets.findIndex(s=>!s.done);
function deskLogCur(d){
  if(DKW_EN&&d.entries.indexOf(DKW_EN)>=0)return DKW_EN;
  const l=deskLogMain(d), x=l.find(o=>deskLogLeft(o.en)>=0)||l[0];
  return x?x.en:null;
}

/* ---- the column ---- */
/* One past session's sets of a movement: "72,5 кг × 10, 10, 8" while the
   weight was one; sets of different weights are named by the best of them. */
function deskLogSets(en){
  const work=workSets(en), id=en.exId, tk=exTrack(exById(id));
  if(!trackHasReps(tk))return work.map(s=>[s.km?t('dlog.km',{n:fmtNum(+s.km)}):'',s.sec?fmtLen(s.sec):''].filter(Boolean).join(' · ')).join(', ');
  const one=work.every(s=>(+s.w||0)===(+work[0].w||0));
  if(!one)return exHistSum(Object.assign({},en,{sets:work}));
  const reps=work.map(s=>s.reps).join(', ');
  return+work[0].w?liftSetOf(id,+work[0].w,reps):t('dlog.reps',{n:reps});
}
function deskLogTimes(exId,d){
  return ST.sessions.filter(s=>s.id!==d.id).map(s=>({s,en:exEntryOf(s,exId,e=>workSets(e).length)})).filter(x=>x.en)
    .sort((a,b)=>a.s.date<b.s.date?1:a.s.date>b.s.date?-1:(b.s.started||0)-(a.s.started||0)).slice(0,DKW_TIMES);
}
function deskLogHTML(d){
  const cur=deskLogCur(d), list=deskLogMain(d);
  let h='<section class="dkcard dkrest" aria-label="'+esc(t('dlog.rest'))+'"><div class="dkhd"><h3>'+esc(t('dlog.rest'))+'</h3><span id="dkrest_of"></span></div>'+
    '<b class="num dkbig" id="dkrest_v" role="timer"></b><i class="dkbar"><i id="dkrest_b"></i></i>'+
    '<div class="dkkeys"><button class="btn sm" onclick="bumpRest(-15)">−15</button><button class="btn sm" onclick="bumpRest(15)">+15</button>'+
    '<button class="btn sm dkskip" onclick="skipRest(1)">'+esc(t('dlog.skip'))+'</button></div></section>';
  if(cur){
    const past=deskLogTimes(cur.exId,d);
    h+='<section class="dkcard"><h3>'+esc(tr(exTitle(cur.exId)))+'</h3><p class="dksm">'+esc(t(past.length?'dlog.last':'dlog.first'))+'</p>'+
      (past.length?'<dl class="dkpast">'+past.map(x=>'<div><dt>'+esc(fmtDate(x.s.date,{day:'numeric',month:'long'}))+'</dt><dd class="num">'+esc(deskLogSets(x.en))+'</dd></div>').join('')+'</dl>':'')+'</section>';
  }
  h+='<section class="dkcard"><h3>'+esc(t('dlog.list'))+'</h3><div class="dkexs">'+list.map(o=>{
    const w=o.en.sets.filter(s=>!s.warm), n=w.filter(s=>s.done).length, all=n===w.length&&n>0;
    return'<button type="button" class="dkex'+(all?' done':'')+'" data-ei="'+o.ei+'" onclick="deskLogGo('+o.ei+')"'+(o.en===cur?' aria-current="true"':'')+'>'+
      exPic(exById(o.en.exId),32,{place:'workout'})+'<b>'+esc(tr(exTitle(o.en.exId)))+'</b><span class="num">'+esc(t('dlog.of',{n,all:w.length}))+'</span></button>'}).join('')+'</div>'+
    '<button type="button" class="btn block dkadd" onclick="pickExercise(function(id){addEntry(id)})">'+icon('plus',18)+esc(t('dlog.add'))+'</button></section>';
  const key=(k,s)=>'<dt>'+k.map(x=>'<kbd>'+x+'</kbd>').join('')+'</dt><dd>'+esc(t(s))+'</dd>';
  const arrow=(c,s)=>'<i class="'+c+'" role="img" aria-label="'+esc(t(s))+'">'+icon('fwd',12)+'</i>', up=arrow('up','dlog.up'), down=arrow('dn','dlog.down');
  return h+'<dl class="dkkbd">'+key(['Enter'],'dlog.kEnter')+key([up,down],'dlog.kStep')+key(['Tab'],'dlog.kTab')+key(['Esc'],'dlog.kEsc')+
    (list.length>1?key(['Alt',up,down],'dlog.kMove'):'')+'</dl>';
}
/* The rest, once a second with everything else that shows time (drawRest).
   With no rest running the card says how long the next one will be, at the
   same height, so nothing under it moves when a rest begins or ends. */
function deskLogRest(){
  if(!deskLogOn())return;
  const v=document.getElementById('dkrest_v'), d=ST.draft; if(!v||!d)return;
  const left=restLeft(d.rest,Date.now()), cur=deskLogCur(d);
  const next=cur&&trackHasSets(exTrack(exById(cur.exId)))?restFor(cur):0;
  const tot=left?(d.rest.total||left):next, card=v.closest('.dkrest');
  v.textContent=fmtClock(left||next);
  document.getElementById('dkrest_of').textContent=left?t('dlog.restOf',{t:fmtClock(tot)}):t('dlog.restNext');
  document.getElementById('dkrest_b').style.width=(left?100*left/Math.max(tot,1):0).toFixed(1)+'%';
  card.classList.toggle('on',!!left);card.classList.toggle('ending',!!left&&left<=5);
  card.querySelectorAll('button').forEach(b=>{if(b.disabled!==!left)b.disabled=!left});
}
/* After every redraw, and when another movement takes the focus. */
function deskLogDraw(){
  const on=deskLogOn(), v=document.getElementById('view'); let a=document.getElementById('dkside');
  document.body.classList.toggle('dk-work',on);
  if(!on){if(a)a.remove();DKW_HTML='';if(!onLog())DKW_EN=DKW_FOC=DKW_WANT=null;return}
  if(!a){a=document.createElement('aside');a.id='dkside';a.setAttribute('aria-label',t('dlog.side'));v.insertAdjacentElement('afterend',a);DKW_HTML='';
    a.inert=!!document.getElementById('scrim')}
  const h=deskLogHTML(ST.draft);
  if(h!==DKW_HTML){a.innerHTML=h;DKW_HTML=h}
  deskLogRest();
  deskLogFocus();
}

/* ---- the keyboard ---- */
const deskLogField=e=>{const m=e&&e.id&&/^s[wr]_(\d+)_(\d+)$/.exec(e.id);return m?{ei:+m[1],si:+m[2]}:null};
const deskLogBox=(ei,si)=>document.getElementById('sw_'+ei+'_'+si)||document.getElementById('sr_'+ei+'_'+si);
/* The set after this one: the same movement's next; in a superset its
   partner's; then the movements after it, then any left behind. */
function deskLogNext(ei,si){
  const a=ST.draft.entries, n=a.length, g=a[ei].ss, left=i=>deskLogLeft(a[i]);
  if(g){for(let k=1;k<=n;k++){const i=(ei+k)%n;if(a[i].ss===g&&left(i)>=0)return{ei:i,si:left(i)}}}
  const on=a[ei].sets.findIndex((s,i)=>i>si&&!s.done);
  if(on>=0)return{ei,si:on};
  for(let k=0;k<=n;k++){const i=(ei+k)%n;if(left(i)>=0)return{ei:i,si:left(i)}}
  return null;
}
function deskLogTo(p){const b=p&&deskLogBox(p.ei,p.si);if(b){b.focus({preventScroll:true});padReveal(b)}return!!b}
function deskLogGo(ei){
  const d=ST.draft, en=d&&d.entries[ei]; if(!en)return;
  DKW_EN=en;
  const si=deskLogLeft(en), head=document.querySelector('.exhead[data-ei="'+ei+'"]');
  if(head){const bar=document.querySelector('.appbar'), calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top:Math.max(0,window.scrollY+head.getBoundingClientRect().top-bar.getBoundingClientRect().bottom-16),behavior:calm?'auto':'smooth'})}
  const b=deskLogBox(ei,si>=0?si:0); if(b)b.focus({preventScroll:true});
  deskLogDraw();
}
/* The control that had the focus, found again after a redraw. */
function deskLogFocus(){
  if(document.getElementById('scrim'))return;
  const w=DKW_WANT;
  if(w){
    const ei=ST.draft.entries.indexOf(w.en), si=ei<0?-1:w.en.sets.indexOf(w.s);
    if(si>=0&&w.s.done){DKW_WANT=null;if(!(w.s.mk==='myo'&&!w.s.warm)&&deskLogTo(deskLogNext(ei,si)))return}
  }
  const f=DKW_FOC, at=document.activeElement;
  if(!f||(at&&at!==document.body))return;
  const e=f.id?document.getElementById(f.id):[].find.call(document.querySelectorAll('#view button,#dkside button,.appbar button'),b=>b.getAttribute('onclick')===f.on);
  if(e&&!e.disabled)e.focus({preventScroll:true});
}
function deskLogKey(e){
  if(!document.body.classList.contains('dk-work')||e.isComposing||e.metaKey||e.ctrlKey)return;
  const el=e.target, row=el&&el.closest&&el.closest('.dkex');
  if(row){
    if(!e.altKey||(e.key!=='ArrowUp'&&e.key!=='ArrowDown'))return;
    /* Past the neighbour in this list: a warm-up block between the two is not in it. */
    const l=deskLogMain(ST.draft), i=l.findIndex(o=>o.ei===+row.dataset.ei), to=l[i+(e.key==='ArrowUp'?-1:1)];
    e.preventDefault(); if(!to)return;
    DKW_FOC={on:'deskLogGo('+to.ei+')'};
    moveEntry(l[i].ei,to.ei-l[i].ei);
    return;
  }
  const f=deskLogField(el); if(!f||e.altKey)return;
  const stop=()=>{e.preventDefault();e.stopPropagation()};
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){stop();if(typeof PADEL!=='undefined'&&PADEL!==el)padOpen(el);padKey(e.key==='ArrowUp'?'up':'dn');return}
  if(e.key==='Escape'){stop();DKW_FOC=null;padClose();el.blur();return}
  if(e.key!=='Enter')return;
  stop(); if(e.repeat)return;
  const en=ST.draft.entries[f.ei], s=en&&en.sets[f.si]; if(!s)return;
  if(s.done){deskLogTo(deskLogNext(f.ei,f.si));return}   // a saved set is never taken back by Enter
  DKW_WANT={en,s};
  doneSet(f.ei,f.si,{pad:true});
  /* Not saved, and no question on the screen: a number is missing. To the box that lacks it. */
  if(!s.done&&!document.getElementById('scrim')){DKW_WANT=null;
    const b=['sw_','sr_'].map(k=>document.getElementById(k+f.ei+'_'+f.si)).find(x=>x&&x.value==='');
    if(b)b.focus({preventScroll:true})}
}
function deskLogIn(e){
  if(!document.body.classList.contains('dk-work')||!ST.draft)return;
  const el=e.target; if(!el||!el.closest||!el.closest('#view,#dkside,.appbar'))return;
  DKW_FOC=el.id?{id:el.id}:el.getAttribute('onclick')?{on:el.getAttribute('onclick')}:null;
  const b=el.closest('.exblock'), hd=b&&b.querySelector('.exhead[data-ei]'), en=hd&&ST.draft.entries[+hd.dataset.ei];
  if(en&&!en.wc&&en!==deskLogCur(ST.draft)){DKW_EN=en;deskLogDraw()}else if(en&&!en.wc)DKW_EN=en;
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('keydown',deskLogKey,true);
  document.addEventListener('focusin',deskLogIn);
  /* A press on nothing lets go of the place: the next redraw must not take the focus back. */
  document.addEventListener('pointerdown',function(e){
    if(DKW_FOC&&e.target.closest&&!e.target.closest('button,input,textarea,select,a,#scrim'))DKW_FOC=null},true);
  if(typeof window!=='undefined'&&window.matchMedia){
    const m=window.matchMedia(DKW_ON), f=function(){if(typeof NAV!=='undefined')deskLogDraw()};
    if(m.addEventListener)m.addEventListener('change',f);else if(m.addListener)m.addListener(f);
  }
}
