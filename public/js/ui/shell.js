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
  d.innerHTML='<div class="sheet"><div class="grab"></div>'+tr(SHEET)+'</div>';
  d.addEventListener('click',e=>{if(e.target===d)closeSheet()});
  document.body.appendChild(d);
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
