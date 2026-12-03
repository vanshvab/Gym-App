/* OVERHUMAN — shell
   Router, tabs, sheets, toasts — the chrome every screen sits in.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- tiny view helpers ---------- */
const $=s=>document.querySelector(s);
const V=()=>$('#view');
let TAB='train', NAV=[], SHEET=null;
function go(screen,params){NAV.push({screen,params:params||{}});render()}
function back(){if(NAV.length){NAV.pop();render()}}
function setTab(t){TAB=t;NAV=[];render();window.scrollTo(0,0)}
/* The logger is a place to come back to, not a page to open again: if it is
   already somewhere in the stack, everything above it is closed. */
const onLog=()=>NAV.length>0&&NAV[NAV.length-1].screen==='log';
function openLog(){
  if(!ST.draft)return;
  const i=NAV.map(x=>x.screen).lastIndexOf('log');
  if(i>=0)NAV.length=i+1;else NAV.push({screen:'log',params:{}});
  render();
}
function toast(msg){
  const el=document.createElement('div');el.className='toast';el.textContent=tr(msg);
  document.body.appendChild(el);setTimeout(()=>el.remove(),2600);
}
/* core/store.js calls this when the browser refuses a write. Once a minute at
   most: a full disk fails every save, and the logger saves on every keystroke. */
let SAVEWARN=0;
function onSaveFailed(){
  if(Date.now()-SAVEWARN<60000)return;
  SAVEWARN=Date.now();toast('Не вдалось зберегти — пам’ять браузера заповнена');
}
function sheet(html){SHEET=html;renderSheet()}
function closeSheet(){SHEET=null;renderSheet()}
function renderSheet(){
  let s=$('#scrim'); if(s)s.remove();
  if(!SHEET)return;
  const d=document.createElement('div');d.className='scrim';d.id='scrim';
  d.innerHTML='<div class="sheet"><div class="grabwrap"><div class="grab"></div></div>'+tr(SHEET)+'</div>';
  d.addEventListener('click',e=>{if(e.target===d)closeSheet()});
  document.body.appendChild(d);
  dragToClose(d);
}

/* Drag the sheet down to close it.
   A sheet with a grab bar at the top is a promise that it can be pulled down,
   and the app was not keeping it: the bar was decoration and the only ways out
   were the backdrop and a button. This makes the promise true.

   Two places can start the drag: the grab bar, always, and the body of the
   sheet, but only while it is already scrolled to the top — otherwise pulling
   down to read is indistinguishable from pulling down to dismiss, and the
   sheet would close under someone who meant to scroll.

   A quarter of the sheet's height, or a flick faster than half a pixel per
   millisecond, closes it. Anything less springs back, which is what tells the
   finger the gesture exists. */
function dragToClose(scrim){
  const sh=scrim.querySelector('.sheet'), bar=scrim.querySelector('.grabwrap');
  if(!sh)return;
  let y0=null,t0=0,dy=0,fromBar=false;

  const start=(e,viaBar)=>{
    if(e.touches&&e.touches.length>1)return;             // a pinch is not a drag
    if(!viaBar&&sh.scrollTop>0)return;                   // mid-scroll: let it scroll
    fromBar=viaBar; y0=(e.touches?e.touches[0]:e).clientY; t0=Date.now(); dy=0;
    sh.classList.add('dragging');
  };
  const move=e=>{
    if(y0==null)return;
    const y=(e.touches?e.touches[0]:e).clientY;
    dy=y-y0;
    if(dy<=0){                                           // pulled back up past the start
      dy=0;sh.style.transform='';scrim.style.background='';
      if(!fromBar&&sh.scrollTop>0){y0=null;sh.classList.remove('dragging')}
      return;
    }
    if(e.cancelable)e.preventDefault();
    sh.style.transform='translateY('+dy+'px)';
    /* The backdrop fades with the drag, so the gesture looks like it is doing
       something rather than sliding a panel over an unchanged screen. */
    const k=Math.max(0,1-dy/(sh.offsetHeight||600));
    scrim.style.background='rgba(0,0,0,'+(0.8*k).toFixed(3)+')';
  };
  const end=()=>{
    if(y0==null)return;
    const far=dy>(sh.offsetHeight||600)*0.25, fast=dy>40&&dy/Math.max(1,Date.now()-t0)>0.5;
    y0=null; sh.classList.remove('dragging');
    if(far||fast){
      sh.style.transform='translateY(100%)';scrim.style.background='rgba(0,0,0,0)';
      setTimeout(closeSheet,180);
    }else{ sh.style.transform='';scrim.style.background='' }
  };

  if(bar){
    bar.addEventListener('touchstart',e=>start(e,true),{passive:true});
    bar.addEventListener('mousedown',e=>start(e,true));
  }
  sh.addEventListener('touchstart',e=>{if(!bar||!bar.contains(e.target))start(e,false)},{passive:true});
  sh.addEventListener('touchmove',move,{passive:false});
  sh.addEventListener('touchend',end);
  sh.addEventListener('touchcancel',end);
  /* A mouse drag too, so the gesture can be driven on a desktop and in a test. */
  window.addEventListener('mousemove',move);
  window.addEventListener('mouseup',end);
}
/* A screen that could not be drawn. The cause is almost always state written
   by an older version; the consequence used to be worse than the cause, since
   a throw here left the page blank with no tab bar and no way to reach the
   control that would clear it. This is that way back. */
function viewBroken(e){
  return'<div class="empty"><b>Не вдалось показати екран</b>'+
    '<p class="sm">Щось у збережених даних не читається цією версією. Решта даних на місці.</p>'+
    (ST.draft?'<button class="btn primary" style="margin-top:14px" onclick="dropBrokenDraft()">Відхилити незавершене тренування</button>':'')+
    '<button class="btn ghost sm" style="margin-top:10px" onclick="NAV=[];TAB=\'train\';render()">На початок</button>'+
    '<p class="tiny dim" style="margin-top:16px">'+esc(String((e&&e.message)||e||''))+'</p></div>';
}
function dropBrokenDraft(){
  confirmSheet('Відхилити тренування?','Тренування буде закрито без запису.','Відхилити тренування',function(){
    ST.draft=null;save();NAV=[];TAB='train';render();
  });
}
function confirmSheet(title,body,okLabel,fn){
  window.__ok=fn;
  sheet('<h3>'+esc(title)+'</h3><p class="muted sm">'+esc(body)+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">Скасувати</button>'+
    '<button class="btn danger grow" onclick="var f=window.__ok;closeSheet();f()">'+esc(okLabel)+'</button></div>');
}
