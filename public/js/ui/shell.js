/* OVERHUMAN — shell
   Router, tabs, sheets, toasts — the chrome every screen sits in.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- tiny view helpers ---------- */
const $=s=>document.querySelector(s);
const V=()=>$('#view');
let TAB='train', NAV=[], SHEET=null;
/* The stack's own moves; ui/nav.js keeps the way back (scroll, the sheet a screen came from, the browser's back). */
function go(screen,params){NAV.push(navEntry(screen,params));render()}
/* ---------- abbreviations ----------
   The RP terms are kept — they are what every coach and video uses — but
   each one can be tapped for a plain explanation. One sheet holds them all,
   with the one asked about first.

   Each entry: [what the letters stand for, the explanation, the label shown
   when it is not the key itself]. The explanation is written for someone who
   has never heard the term: what it is, with a number, why it matters, and
   what the app does with it. No term is explained with another term. */
const ABBR={
  /* by key, English first (data/strings/prog.js), as HRV below */
  get MEV(){return[t('vol.mevName'),t('vol.mevText')]},
  MAV:['Максимальний адаптивний обʼєм','Кількість сетів, на якій ріст найкращий. Для грудей це приблизно від 6 до 16 сетів на тиждень: у цих межах кожен доданий сет ще дає помітну користь. План починає знизу і щотижня потроху додає.'],
  MRV:['Максимальний відновлюваний обʼєм','Стеля: стільки сетів на тиждень, скільки мʼяз ще встигає відновити. Більше — втома росте, а повтори падають. Коли двічі поспіль повторів виходить менше, ніж минулого тижня, застосунок вважає це твоєю стелею і зменшує сети без твоєї участі.'],
  RIR:['Повтори в запасі','Скільки повторів ще лишалось у запасі, коли сет закінчено. RIR 2 — можна було зробити ще два. RIR 0 — жодного, це відмова. На початку блоку план просить RIR 3 і щотижня зменшує його на один. За записаним RIR застосунок добирає вагу на наступний раз.'],
  RPE:['Оцінка зусилля','Та сама оцінка важкості сету, тільки шкала навпаки: від 1 до 10. RPE 10 — більше жодного повтору. RPE 8 — лишалось ще два, тобто те саме, що RIR 2. Яка шкала зручніша, обираєш у налаштуваннях.'],
  E1RM:['Орієнтовний одноповторний максимум','Вага, яку ти, ймовірно, піднімеш один раз. Пробувати максимум не треба: число рахується зі звичайного сету. Наприклад, 100 кг на 10 повторів — це приблизно 133 кг на один раз. Росте число від тренування до тренування — росте і сила.','1ПМ'],
  STIM:['Стимулюючі повтори','Останні, найважчі повтори сету — саме вони найбільше змушують мʼяз рости. Застосунок рахує до пʼяти таких на сет. Наприклад, сет на 10 повторів із RIR 2 дає 3 стимулюючі повтори. Так зручно порівнювати свої тижні між собою.','Стим.'],
  DL:['Розвантаження','Легкий тиждень у кінці блоку: половина сетів і менша вага. Тіло скидає накопичену втому, сили повертаються, і наступний блок починається свіжим.'],
  DEXA:['Двофотонна рентгенівська абсорбціометрія','Скан у клініці, що точно розділяє тіло на жир, мʼязи й кістки, з похибкою близько 1–2 пунктів. Наприклад, DEXA може показати 16 %, а оцінка за фото — 13–19 %. Застосунок такого скану не робить: його оцінки лише наближені.'],
  /* Written by key, English first (data/strings/ready.js); a getter, so it follows the language. */
  get HRV(){return[t('ready.hrvName'),t('ready.hrvText')]}
};
const abbrLabel=k=>(ABBR[k]&&ABBR[k][2])||k;
function abbrSheet(k){
  const ks=[k].concat(Object.keys(ABBR).filter(x=>x!==k));
  sheet('<h3>'+esc(tr('Що означають скорочення'))+'</h3>'+ks.map(x=>'<div class="abrow'+(x===k?' on':'')+'"><b>'+esc(tr(abbrLabel(x)))+'</b><div><strong>'+esc(tr(ABBR[x][0]))+'</strong><span>'+esc(tr(ABBR[x][1]))+'</span></div></div>').join(''));
}
/* "MEV ⓘ": the term stays, the circle says it can be explained. */
const abbr=(k,label)=>'<button class="abbr" onclick="event.stopPropagation();abbrSheet(\''+k+'\')" aria-label="'+esc(tr('Що таке'))+' '+k+'">'+(label==null?k:label)+uiInfoGlyph()+'</button>';
const infoBtn=k=>uiInfo({label:tr('Пояснення'),onclick:"event.stopPropagation();abbrSheet('"+k+"')"});
/* The small circled "i" that goes after a term wherever it is printed. A
   span, not a button: it sits inside rows and tiles that are buttons
   themselves, and a button inside a button is not HTML — the parser closes
   the outer one. The tap never reaches the row under it. */
const ABBR_KEY={MEV:'MEV',MAV:'MAV',MRV:'MRV',RIR:'RIR',RPE:'RPE',e1RM:'E1RM','1ПМ':'E1RM','1RM':'E1RM',E1RM:'E1RM',STIM:'STIM',DL:'DL',DEXA:'DEXA',HRV:'HRV'};
function abbrInfo(k){
  const key=ABBR_KEY[k]; if(!key)return'';
  const open="event.stopPropagation();event.preventDefault();abbrSheet('"+key+"')";
  return uiInfo({label:tr('Що таке')+' '+tr(abbrLabel(key)),onclick:open});
}
/* Put that circle after the first term found in a piece of escaped text:
   one per piece, so a sentence with three terms does not grow three circles.
   A number that belongs to the term stays with it: "RIR 2 ⓘ", not "RIR ⓘ 2". */
const ABBR_RE=/(^|[^\wЀ-ӿ])(MEV|MAV|MRV|RIR|RPE|e1RM|1ПМ|1RM)( \d+(?:[.,]\d+)?)?(?![\wЀ-ӿ])/;
const abbrHas=html=>ABBR_RE.test(String(html||''));
const abbrMark=html=>String(html||'').replace(ABBR_RE,(m,pre,k,num)=>pre+k+(num||'')+abbrInfo(k));

/* Any exercise name anywhere opens that exercise's card. From inside a sheet
   the sheet closes first, so back returns to the screen under it. */
function openEx(id){if(!id||!exById(id))return;if(SHEET)closeSheet();go('ex',{id:id});window.scrollTo(0,0)}
const exLink=(id,cls)=>'<button class="exlink'+(cls?' '+cls:'')+'" onclick="event.stopPropagation();openEx(\''+id+'\')">'+esc(exTitle(id))+'</button>';
function back(){if(NAV.length){NAV.pop();render()}}
/* A sheet belongs to the screen it was opened on: changing tab closes it
   (with it, a camera it held — ui/camera.js). */
function setTab(t){if(SHEET)closeSheet();TAB=t;NAV=[];render();window.scrollTo(0,0)}
/* The logger is a place to come back to, not a page to open again: if it is
   already somewhere in the stack, everything above it is closed. */
const onLog=()=>NAV.length>0&&NAV[NAV.length-1].screen==='log';
function openLog(){
  if(!ST.draft)return;
  const i=NAV.map(x=>x.screen).lastIndexOf('log');
  if(i>=0)NAV.length=i+1;else NAV.push({screen:'log',params:{}});
  render();
}
/* Notifications live where iOS puts its own: in a black capsule that grows
   out of the Dynamic Island at the top of the screen — an icon in a round
   well, the message, and an action when there is one to take. Black in both
   themes, because the Island is black in both. One at a time; a new one
   replaces the last.
   toast(msg, {kind:'ok'|'warn'|'bad'|'info'|'event', sub, icon, action:{label, fn, whole}})   */
let TOASTT=0;
/* Messages the patterns below would get wrong, named one by one. A new
   toast should pass its kind; this table is for the ones written before. */
const TOAST_KIND=[
  ['Збережені дані не читаються','bad'],['Не прочитано','bad'],
  ['Внеси вагу і повтори','warn'],['Відсоток жиру — число','warn'],['Додай посилання чи текст','warn'],
  ['Камера ще не готова','warn'],['Код із шести цифр','warn'],['Ліміт помічника','warn'],
  ['Немає жодної вправи для переносу','warn'],['Така вправа вже є','warn'],['Це твій власний лінк','warn'],
  ['Цей браузер не вміє сповіщень','warn'],
  ['Пропущено назв','info'],['Тренувань з імпорту без назв','info'],['Сповіщення вимкнено','info'],
  ['Далі — тиждень розвантаження','event'],['Новий блок розпочато','event']
];
function toastKind(m){
  for(const [p,k] of TOAST_KIND)if(String(m).indexOf(p)===0)return k;
  if(/Не вдалось|Помилка|недоступн|Немає зв|не читається|не завантаж|не запуст|Не знайдено/i.test(m))return'bad';
  if(/^Спочатку|^Введи|^Вкажи|^Обери|^Додай хоча|Потрібн|^Жодного/i.test(m))return'warn';
  return'ok';
}
/* The toast stands on the lowest thing at the bottom — the tab bar, the
   keyboard (both already in the CSS) or a screen's own bottom bar — and never
   over it: it is a layer above the screen, it does not move the content. */
function toastFit(el){
  const bars=document.querySelectorAll('.k-bar,#wkbar,#fselbar,#kpad');
  /* The screen's bottom, not the window's: iOS can hand a short window back for a moment (kit.js vvFloor). */
  const floor=typeof vvFloor==='function'?vvFloor():window.innerHeight;
  let top=floor; el.style.bottom='';
  bars.forEach(function(b){
    const r=b.getBoundingClientRect();
    if(b.id==='wkbar'&&r.bottom<=el.offsetTop)return;   // the folded tab, moved up its edge: nothing to stand on
    if(r.height>0&&r.top<floor&&r.bottom>0)top=Math.min(top,r.top);
  });
  el.style.bottom=top<floor?(window.innerHeight-top+12)+'px':'';
}
function toast(msg,opt){
  opt=opt||{};
  const kind=opt.kind||toastKind(msg), ic=opt.icon||{ok:'check',warn:'warn',bad:'warn',info:'info',event:/розвантаж/i.test(msg)?'sleep':/блок/i.test(msg)?'flame':'star'}[kind]||'info';
  let el=$('#island'); if(el)el.remove(); clearTimeout(TOASTT);
  el=document.createElement('div');el.id='island';el.className='island tk-'+kind;el.msg=tr(msg);el.setAttribute('role',kind==='bad'?'alert':'status');
  /* Composed like an iOS banner, minus the app-name line — these are the
     app talking inside itself: an icon tile, the title in semibold and the
     detail in regular (the app's own heading/body weights), an action. */
  const title=opt.sub?tr(msg):'', body=opt.sub?tr(opt.sub):tr(msg);
  el.innerHTML='<span class="iwell">'+icon(ic,20,0,true)+'</span>'+
    '<span class="itext">'+(title?'<b>'+esc(title)+'</b>':'')+'<span class="ibody'+(title?'':' solo')+'">'+esc(body)+'</span></span>'+
    (opt.action?'<button class="iact">'+esc(tr(opt.action.label))+'</button>':'')+
    /* VoiceOver cannot swipe the island away: it gets a button of its own. */
    '<button type="button" class="vh ihide" aria-label="'+esc(t('a11y.islandHide'))+'"></button>';
  if(opt.action)el.querySelector('.iact').onclick=function(e){if(islandJustSwiped(el))return;el.remove();clearTimeout(TOASTT);opt.action.fn()};
  const hb=el.querySelector&&el.querySelector('.ihide'); if(hb)hb.onclick=function(e){e.stopPropagation();hide()};
  /* action.whole: the banner itself is the way in (a new message opens its thread, Ivan 15 Dec), not only its button. */
  el.onclick=function(e){if(islandJustSwiped(el))return;if(!e.target.closest||!e.target.closest('.iact')){
    if(opt.action&&opt.action.whole&&!(e.target.closest&&e.target.closest('.ihide'))){el.remove();clearTimeout(TOASTT);opt.action.fn();return}
    hide()}};
  document.body.appendChild(el);
  toastFit(el);
  islandSwipe(el,hide,restart);
  function hide(to){
    clearTimeout(TOASTT);
    if(!el.parentNode)return;
    if(islandCalm()){el.remove();return}
    /* Swiped away: it leaves the way the finger threw it, not down. */
    if(to){el.style.transition='transform .2s ease-in,opacity .2s ease-in';el.style.transform=to;el.style.opacity='0'}
    else el.classList.add('out');
    setTimeout(()=>el.remove(),260);
  }
  function restart(){clearTimeout(TOASTT);TOASTT=setTimeout(hide,ISLAND_MS)}
  /* An event (a record, a finished block) is a moment, not a status: it opens
     wider out of the Island and gives one light tap where the phone can. */
  if(kind==='event')haptic('ok');else if(kind==='bad')haptic('bad');
  restart();
}
/* How long the island stays: 4.5 s for every kind, Undo included — long
   enough to read a line and reach the button, short enough not to sit over
   the next thing (Ivan, 11 Dec: 4–5 s). */
const ISLAND_MS=4500;
function islandJustSwiped(el){return !!el.swipedAt&&Date.now()-el.swipedAt<400}
function islandCalm(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}
/* The island is thrown away with a finger, sideways only: left or right, along
   one line (Ivan, 15 Dec: «…свайпнути тільки або вправо, або вліво…
   щоб була одна траєкторія»). It follows the finger along x and never along y;
   a drag up or down leaves it in place. A swipe only
   hides it — what the message is about stays done (a deleted set stays
   deleted; Undo is the button). The island takes the gesture itself
   (touch-action:none in its CSS), so the page under it never scrolls, and it
   waits while it is held. A tap is still a tap: under 8 px of travel nothing
   moves and the click goes to Undo or hides the island as before. */
function islandSwipe(el,hide,restart){
  if(!el.addEventListener)return;
  let x0=null,y0=null,dx=0,dy=0,id=null;
  const SLOP=8, GONE=40, base='translateX(-50%)';
  el.addEventListener('pointerdown',function(e){
    if(e.pointerType==='mouse'&&e.button!==0)return;
    x0=e.clientX;y0=e.clientY;dx=dy=0;id=e.pointerId;el.swiped=false;el.swipedAt=0;clearTimeout(TOASTT);
  });
  el.addEventListener('pointermove',function(e){
    if(x0==null||e.pointerId!==id)return;
    dx=e.clientX-x0;dy=e.clientY-y0;
    if(!el.swiped&&Math.hypot(dx,dy)<SLOP)return;
    if(!el.swiped){el.swiped=true;try{el.setPointerCapture(id)}catch(_){};el.style.animation='none';el.style.transition='none'}
    el.style.transform=base+' translateX('+dx+'px)';
    el.style.opacity=String(Math.max(.3,1-Math.abs(dx)/240));
  });
  function end(e){
    if(x0==null||e.pointerId!==id)return;
    x0=y0=null;
    if(!el.swiped){restart();return}
    /* a click that follows this pointerup belongs to the swipe, not to Undo;
       the next finger down clears it, so a tap right after still undoes */
    el.swiped=false;el.swipedAt=Date.now();
    if(Math.abs(dx)>=GONE){
      const W=window.innerWidth||400;
      hide(base+' translateX('+(dx>0?W:-W)+'px)');
    }else{
      el.style.transition=islandCalm()?'none':'transform .2s ease-out,opacity .2s ease-out';
      el.style.transform='';el.style.opacity='';restart();
    }
  }
  el.addEventListener('pointerup',end);
  el.addEventListener('pointercancel',end);
  /* A gesture that starts on the island is the island's alone. The swipe
     between tabs, the swipe rows, the drags and the pad all listen on the
     document; the island's text is none of the things they stand aside for,
     so a flick that threw the island away also flicked the screen under it
     (Ivan, 15 Dec, Food → Diary: «Якщо свайпати це вікно, яке вилітає, то
     часом можуть свайпнутись екрани. Це не ок»). Its finger stops here, after
     the island's own listeners above; the click is left alone (Undo, hide). */
  const mine=function(e){e.stopPropagation()};
  ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointermove','pointerup','pointercancel']
    .forEach(function(k){el.addEventListener(k,mine,{passive:true})});
}
/* core/store.js calls this when the browser refuses a write. Once a minute at
   most: a full disk fails every save, and the logger saves on every keystroke. */
let SAVEWARN=0;
/* Another tab of this browser changed the state (data/tabs.js). `other`: another account, or none, is signed in now, so
   nothing of the last one stays open. */
function onTabNews(other){
  if(!other){renderBg();return}
  NAV=[];if(SHEET)closeSheet();render();
}
function onSaveFailed(){
  if(Date.now()-SAVEWARN<60000)return;
  SAVEWARN=Date.now();toast(storeApp()?t('nd.fullApp'):'Не вдалось зберегти — пам’ять браузера заповнена',storeApp()?{kind:'bad'}:undefined);
}
/* A sheet drawn again in place is shown at rest. A pull-down slides the sheet off
   the screen and clears its backdrop (dragToClose), and a section sheet is then not
   closed but replaced by its parent in this very box: without this the parent was
   drawn below the screen under a transparent, blurred, tap-swallowing backdrop that
   nothing removed (Ivan, 11 Dec 16:42, test/sheet-stuck.test.js). */
function sheetAtRest(scrim){
  if(!scrim||!scrim.style)return;
  scrim.style.background='';
  const sh=scrim.querySelector&&scrim.querySelector('.sheet');
  if(sh){sh.style.transform='';sh.classList.remove('dragging')}
}
/* A sheet that is already open is updated in place: same box, same scroll,
   no slide-in. Re-rendering it from scratch on every tap (a toggle, a chip)
   replayed the entrance and threw the reader back to the top. */
/* ---------- the one on/off switch ----------
   Every yes/no setting in the app is this row: the label (and an optional
   icon and a line of explanation) on the left, an iOS switch on the right,
   the whole row tappable. A two-button "Так / Ні" segment for a single
   boolean made each setting take three times the room and read as a
   question rather than a state. `fn` is called with '1' or '0' — the same
   handlers the old segments called. */
function switchRow(label,on,fn,opt){
  opt=opt||{};
  return'<button type="button" class="swrow" role="switch" aria-checked="'+(!!on)+'" onclick="'+fn+'(\''+(on?'0':'1')+'\')">'+
    (opt.icon?icon(opt.icon,18):'')+'<span class="grow"><span class="swl">'+esc(tr(label))+'</span>'+
    (opt.sub?'<span class="tiny dim swsub">'+esc(tr(opt.sub))+'</span>':'')+'</span><i class="sw" aria-hidden="true"></i></button>';
}
/* The iOS Settings look (Ivan, 20 Dec: variant B): grouped inset lists, one line per row, the
   explanation in a footer under the group. Shared by every Settings section (Access and privacy first,
   ui/screen-access.js), so they all look the same. Built on the kit's uiRow.
   stTile: the icon on its grey tile. hue — 'train', 'food', 'health' or 'stats' — is for the rows that
   stand for an area (Settings: Training, Food, Health and cycle) and only those (Ivan, 21 Dec: the colour
   names the area; Access and privacy and the like stay grey). It colours the icon's lines (Ivan, 23 Dec), never the tile and never a state.
   stRow({ic, hue, label, value, ask, onclick, cls, attr}): tile, name, the value in grey (ask: an
   unanswered question, in the warning tone), a chevron when it leads somewhere.
   stGroup(title, rows, foot, cls): a small header, the rows, and a short footer. stPage wraps the groups. */
function stTile(ic,hue){return'<span class="k-ic'+(hue?' st-'+hue:'')+'" aria-hidden="true">'+icon(ic,20)+'</span>'}
function stRow(o){
  return uiRow({pic:o.ic?stTile(o.ic,o.hue):'',label:esc(o.label),raw:true,
    end:o.value!=null&&o.value!==''?'<span class="k-value'+(o.ask?' st-ask':'')+'">'+esc(o.value)+'</span>':'',
    chev:!!o.onclick,onclick:o.onclick||'',cls:o.cls||'',attr:o.attr||''});
}
function stGroup(title,rows,foot,cls){
  return'<div class="k-group'+(cls?' '+cls:'')+'">'+(title?'<div class="k-sec">'+esc(title)+'</div>':'')+
    '<div class="k-list">'+rows.join('')+'</div>'+(foot?'<p class="st-foot">'+esc(foot)+'</p>':'')+'</div>';
}
function stPage(groups){return'<div class="st-page">'+groups.join('')+'</div>'}
/* The rest of the Settings rows, on the same component (Ivan, 21 Dec, of the B+ sheets: «Да, підходить тоді.»).
   stSwitch(label, on, fn, ic, hue, attr): an on/off answer in the row, the kit's switchRow with a tile when the
   group has them. stCheck(label, on, onclick, o): one answer of a few, the chosen one ticked, the iOS way a
   multiple choice is asked (o.html: a label with markup, o.dis: shown, not offered yet). stAct(label,
   onclick, bad): an action, centred, in the warning red when it ends or deletes something. A tile of hue
   'theme' (stTile) is the one that carries more than one hue: the area hues behind «Aa» (Ivan, 21 Dec:
   «Тема варіант 2… от це подобається»), index.html. */
function stSwitch(label,on,fn,ic,hue,attr){
  return'<button type="button" class="swrow" role="switch" aria-checked="'+(!!on)+'"'+(attr?' '+attr:'')+' onclick="'+fn+'(\''+(on?'0':'1')+'\')">'+
    (ic?stTile(ic,hue):'')+'<span class="grow"><span class="swl">'+esc(label)+'</span></span><i class="sw" aria-hidden="true"></i></button>';
}
function stCheck(label,on,onclick,o){
  o=o||{};
  return uiRow({raw:true,label:o.html||esc(label),cls:'st-ck'+(o.dis?' st-dim':''),onclick:o.dis||!onclick?'void 0':onclick,
    attr:(o.dis?'disabled':'aria-pressed="'+(!!on)+'"')+(o.attr?' '+o.attr:''),end:'<span class="st-tick" aria-hidden="true">'+(on?icon('check',20):'')+'</span>'});
}
function stAct(label,onclick,bad){return uiRow({raw:true,label:esc(label),cls:'st-act'+(bad?' st-bad':''),onclick:onclick})}
function sheet(html){
  if(typeof signinHolds==='function'&&signinHolds())return;   // nothing opens over the sign-in screen (ui/screen-signin.js)
  const c=SHEET&&$('#scrim .sheetc');
  const to=navSheetShown(html,c&&c.parentNode?c.parentNode.scrollTop:null);   // ui/nav.js: the scroll this sheet comes back to
  SHEET=html;
  if(c&&c.parentNode){const sh=c.parentNode,y=sh.scrollTop,top0=sheetSizeFrom(sh),had=sheetFocusKey(c),segs=sheetSegsAt(c);sheetFix(sh);sheetAtRest(sh.parentNode);c.innerHTML=tr(html);sheetFocusBack(c,had);sheetPadAside(sh.parentNode);sh.scrollTop=to!=null?to:y;sheetSegsShow(c,segs);sheetSizeGlide(sh,top0);camGuard();return}
  renderSheet();
  if(to!=null){const sh=$('#scrim .sheet');if(sh)sh.scrollTop=to}
}
/* A switch in a sheet, as on a page (app.js render): one drawn again stays where it was slid to, and the chosen name is
   in full view. Without this a sheet opened with its last name chosen showed it cut by the edge (24 Dec). */
function sheetSegsAt(c){const o={};c.querySelectorAll('.k-segstrip').forEach(function(s){o[s.id]=s.scrollLeft});return o}
function sheetSegsShow(root,at){
  if(at)root.querySelectorAll('.k-segstrip').forEach(function(s){if(at[s.id])s.scrollLeft=at[s.id]});
  if(typeof segSettle==='function')segSettle(root);
}
/* A button of the sheet that had the focus has it again once the sheet is drawn anew: a choice made with a reader or
   a keyboard does not throw the person back to the top of the page. */
function sheetFocusKey(c){
  const a=document.activeElement;
  return a&&a.tagName==='BUTTON'&&c.contains(a)?a.getAttribute('onclick'):null;
}
function sheetFocusBack(c,js){
  const b=js&&Array.prototype.find.call(c.querySelectorAll('button[onclick]'),function(x){return x.getAttribute('onclick')===js});
  if(b)b.focus({preventScroll:true});
}
/* An open sheet whose content changes height — a section stepping back to the
   sheet it belongs to, a row that opens — glides to its new size instead of
   snapping in one frame (Ivan, 15 Dec: «екрани не повинні стрибати ніде ніяк»).
   The layout takes its new height at once; the sheet is drawn from where its
   top was and slides there over 250 ms (a transform, so nothing is laid out
   twice). A sheet that got shorter would leave a strip of the page under its
   bottom edge for that moment: a shadow in the sheet's own colour fills it.
   The same picks up a sheet that was pulled down when its section closed.
   The box is a new one at its new size (its content moved over, the grab bar
   and the drag bound again): it is the parent sheet arriving, not the old
   box stretched, and a browser that tracks laid-out boxes sees no jump in it.
   With reduce-motion it simply takes its place. The keyboard's sheet (its
   height is pinned to the keyboard) and the desktop dialog are left as they are. */
function sheetSizeFrom(sh){
  if(!sh||!sh.getBoundingClientRect)return null;
  const top=sh.getBoundingClientRect().top;
  if(sh.__glide){try{sh.__glide.cancel()}catch(e){}sh.__glide=null}
  return top;
}
function sheetSizeGlide(sh,top0){
  if(top0==null||!sh||!sh.isConnected||!sh.parentNode)return;
  if(sh.getAttribute('role')==='dialog'||document.documentElement.classList.contains('kb'))return;
  /* The drag's own transition would win over the glide (transitions cascade above
     animations): the transform it leaves is cleared without one. */
  sh.style.transition='none';sh.getBoundingClientRect();sh.style.transition='';
  const d=Math.round(top0-sh.getBoundingClientRect().top);
  if(Math.abs(d)<2)return;
  const scrim=sh.parentNode, y=sh.scrollTop, n=sh.cloneNode(false);
  n.style.animation='none';                       // not the entrance: it is already up
  Array.prototype.slice.call(sh.childNodes).forEach(function(ch){
    n.appendChild(ch.classList&&ch.classList.contains('grabwrap')?ch.cloneNode(true):ch)});
  if(scrim.__drag&&scrim.__drag.abort)scrim.__drag.abort();
  scrim.replaceChild(n,sh);
  n.scrollTop=y;
  dragToClose(scrim);
  if(!n.animate||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
  const cs=getComputedStyle(n), bg=cs.backgroundColor, own=cs.boxShadow&&cs.boxShadow!=='none'?','+cs.boxShadow:'';
  const fill=k=>'0 '+k+'px 0 0 '+bg+own;
  const a=n.animate([{transform:'translateY('+d+'px)',boxShadow:fill(Math.max(0,-d))},{transform:'translateY(0)',boxShadow:fill(0)}],
    {duration:250,easing:'cubic-bezier(.2,.8,.2,1)'});
  n.__glide=a;
  a.onfinish=a.oncancel=function(){if(n.__glide===a)n.__glide=null};
  sheetGlideTaps(n);
}
/* A tap belongs to what the finger came down on. While the sheet glides its
   rows move under a finger that is still down (a report's reasons slide
   about 540 px in 250 ms), so the finger came up over something else and the
   browser gave the click to neither: the tap did nothing at all. The press is
   remembered while the glide runs, and a click that lands on neither is given
   to the control it started on. A finger that moves more than 10 px is a drag
   (the pull that closes the sheet), never a tap.
   A sheet that glides SHORTER moves the control down and away, so the finger
   comes up over the dimmed backdrop: that click lands on the scrim, outside
   the sheet. The scrim hands it to sheetGlideTap() first, so the press still
   goes to its control and is never read as a tap on the backdrop. */
const GLIDE_TAP_SLOP=10;
function sheetGlideTaps(n){
  if(n.__taps)return;
  n.__taps=true;
  let x0=0, y0=0;
  n.__tapDown=null;
  n.addEventListener('pointerdown',function(e){
    n.__tapDown=n.__glide&&e.target&&e.target.closest?e.target.closest('button,a,[onclick]'):null;
    x0=e.clientX;y0=e.clientY;
  },true);
  n.addEventListener('pointermove',function(e){
    if(n.__tapDown&&Math.hypot(e.clientX-x0,e.clientY-y0)>GLIDE_TAP_SLOP)n.__tapDown=null;
  },true);
  n.addEventListener('click',function(e){sheetGlideTap(n,e)},true);
}
/* Gives a click that landed away from the control the press began on to that
   control. True when it did: the click is spent. */
function sheetGlideTap(n,e){
  const d=n&&n.__tapDown; if(n)n.__tapDown=null;
  if(!d||!d.isConnected||!n.contains(d)||d.contains(e.target))return false;
  e.stopPropagation();e.preventDefault();
  d.click();
  return true;
}
/* The app's number pad belongs to the field it was opened on. A sheet covers the
   page, so a pad left up for a field on the page stood over the sheet and hid its
   lower half ("food when": the portion's amount pad over the whole sheet, before
   and after its time section). When a sheet opens or its content is replaced, the
   pad stays only for a field inside the sheet — the same field drawn again (same
   id) keeps it, as after a redraw of a screen (kitFit) — and goes otherwise. */
function sheetPadAside(scrim){
  if(typeof PADEL==='undefined'||!PADEL||typeof padClose!=='function'||!scrim)return;
  if(!document.contains(PADEL)){
    const again=PADEL.id&&document.getElementById(PADEL.id);
    if(again&&again.hasAttribute('data-pad')&&scrim.contains(again)){PADEL=again;again.classList.add('padon');return}
    padClose();return;
  }
  if(!scrim.contains(PADEL))padClose();
}
/* A sheet whose body is a long list with a search on top (the exercise picker)
   is a fixed-height column: the head stays put, only the list scrolls. A sheet
   that sizes itself to its content jumped every time a search narrowed the
   list, and the field ended up under the keyboard. The marker is in the HTML,
   so the same open sheet can be reused for a normal one after it. */
function sheetFix(sh){
  if(!sh||!sh.classList)return;
  sh.classList.toggle('sfix',String(SHEET||'').indexOf('class="sfhead"')>=0);
}
/* The keyboard does not shrink the layout viewport on an iPhone, so a sheet
   pinned to the bottom of the screen sits behind it. The backdrop is fitted to
   what is actually visible instead. */
function fitScrim(){
  const s=$('#scrim'), vv=typeof window!=='undefined'&&window.visualViewport;
  if(!s||!vv)return;
  /* With no keyboard the backdrop goes down to the bottom of the screen (vvFloor, kit.js), not of the visible part:
     iOS keeps that part, or the whole window, short for a while after a keyboard, and the sheet ended above the
     edge with a black strip under it (Ivan's chat, 24 Dec). */
  const kb=document.documentElement.classList.contains('kb'), floor=typeof vvFloor==='function';
  const top=kb||!floor?Math.round(vv.offsetTop):0, h=kb||!floor?Math.round(vv.height):vvFloor();
  s.style.top=top+'px';
  s.style.height=h+'px';
  s.style.bottom='auto';
  s.style.setProperty('--vvh',h+'px');
  /* With the keyboard up the home-indicator strip is under it, so nothing
     at the bottom should keep room for it. */
  s.classList.toggle('kb',kb);
}
/* fitScrim runs from vvSync() in kit.js — the one keyboard listener — when the
   viewport actually changes, never per keystroke: re-measuring on every
   letter is what made the Add food sheet jump. */
function closeSheet(){
  /* Closed by the code: the sheet's own Save or Cancel ran, so a draft the kit
     kept for it is done with. A form that names its own draft (msSheet) ends it
     itself with uiFormDone. */
  if(SHEETDRAFT&&typeof uiFormDone==='function')uiFormDone(SHEETDRAFT);
  sheetFormGone();
  const sh=$('#scrim .sheet');navSheetClosed(sh&&sh.scrollTop);   // a screen opened now returns to this sheet
  SHEETDRAFT=null;SHEET=null;renderSheet();
}
/* Closed by the person — pulled down, the backdrop, Esc, the reader's button:
   what was typed is written to the draft before the sheet goes, and the same
   sheet opened again fills it back in. */
function sheetSoftClose(){
  if(typeof uiFormKeep==='function')uiFormKeep();
  sheetFormGone();
  SHEETDRAFT=null;
  if(navSheetDismiss())return;        // a section steps back up to the sheet it belongs to (ui/nav.js)
  navSheetClosed(0);NAVLAST=null;
  SHEET=null;renderSheet();
}
/* The form that lived in the sheet is gone with it: the next sheet must not
   read the old one as its own. */
function sheetFormGone(){
  if(typeof FORMNOW!=='undefined'&&FORMNOW&&(FORMNOW.root==='#scrim'||(FORMNOW.root&&FORMNOW.root.nodeType&&!FORMNOW.root.isConnected)))FORMNOW=null;
}
/* A sheet that takes typing and does not name a draft of its own gets one from
   the kit, named after what the sheet shows (the same record draws the same
   sheet). Checked after the opener has had its turn to call uiFormDraft. */
let SHEETDRAFT=null;
function sheetDraftId(html){let h=5381;for(let i=0;i<html.length;i++)h=((h<<5)+h+html.charCodeAt(i))|0;return'sheet:'+(h>>>0).toString(36)}
function sheetDraftWatch(d){
  const html=String(SHEET||'');
  SHEETDRAFT=null;
  Promise.resolve().then(function(){
    if(!d.isConnected||typeof uiFormDraft!=='function')return;
    if(!d.querySelector('input[id]:not([type=hidden]),textarea[id],select[id]'))return;
    if(typeof FORMNOW!=='undefined'&&FORMNOW&&FORMNOW.root&&(FORMNOW.root==='#scrim'||(FORMNOW.root.nodeType&&d.contains(FORMNOW.root))||(typeof FORMNOW.root==='string'&&d.querySelector(FORMNOW.root))))return;
    SHEETDRAFT=sheetDraftId(html);
    uiFormDraft(SHEETDRAFT,'#scrim');
  });
}
if(typeof document!=='undefined')document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&SHEET&&document.getElementById('scrim'))sheetSoftClose();
});
/* Locking the page while a sheet is over it.

   The class goes on html as well as body: html is the document's scrolling
   element, so locking the body alone did nothing at all — the page behind a
   sheet scrolled freely, and since it drifted while the sheet was open,
   closing the sheet left you somewhere you had never scrolled to. That is
   the jump.

   The offset is put back by hand too. Taking the scrollbar away can move the
   page on its own, and nothing else would notice. */

/* ---- One owner of backdrops, and a guard that never leaves one behind ----
   (Ivan, 11 Dec 23:45, twice: "the screen stays blurred after I changed the theme / closed a menu" -
   "this must not happen anywhere").

   Backdrops: renderSheet() above is the ONLY place a scrim is made (test/scrim-guard.test.js reads
   the source and fails on a second one). A scrim lives and dies with its sheet: SHEET set <=> one
   #scrim holding one visible sheet, and html/body carry sheet-open exactly then.

   The guard checks that after anything that can disturb it - every redraw, a setting changed, the
   page coming back from the background, a rotation, a sheet closing - and repairs what is wrong:
     - a scrim with no sheet, or a second scrim, is removed;
     - a sheet that is set but has no scrim is drawn again (re-attached);
     - a scrim whose sheet is parked off the screen, or whose backdrop is left overridden, and
       is not in the middle of its slide-out, is put back at rest;
     - sheet-open with no sheet is taken off;
     - the page (main, the bar) still blurred or scaled long after the last sheet went - a
       transition iOS did not finish - is reset with the transitions switched off for one frame. */
/* A monotonic clock: a changed or frozen wall clock must not decide whether a close is still sliding. */
const scrimNow=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
let SCRIMCLOSING=0, SHEETGONE=-1e9, SCRIMTIMER=0, SCRIMRAF=0;
/* The backdrop layer is released before it is removed: a compositor that keeps a removed
   backdrop-filter layer painted (seen after the theme changed under an open sheet) has nothing to keep. */
function scrimRelease(s){
  try{s.style.webkitBackdropFilter='none';s.style.backdropFilter='none';void s.offsetHeight}catch(e){}
  s.remove();
}
function scrimGuard(){
  if(typeof document==='undefined'||!document.body)return false;
  let fixed=false;
  const own=document.getElementById('scrim');
  document.querySelectorAll('.scrim,#scrim').forEach(function(e){
    if(e!==own||!SHEET){scrimRelease(e);fixed=true}
  });
  const live=SHEET?document.getElementById('scrim'):null;
  if(SHEET&&!live){renderSheet();fixed=true}
  else if(live&&scrimNow()>=SCRIMCLOSING){
    const sh=live.querySelector('.sheet'), r=sh&&sh.getBoundingClientRect();
    const away=!sh||(r&&r.top>=(typeof vvFloor==='function'?vvFloor():window.innerHeight)-4)||(sh.style.transform&&sh.style.transform!=='none');
    if(away||live.style.background){sheetAtRest(live);fixed=true}
  }
  const locked=document.documentElement.classList.contains('sheet-open')||document.body.classList.contains('sheet-open');
  if(!SHEET&&locked){sheetState(false);fixed=true}
  else if(SHEET&&!locked){sheetState(true);fixed=true}
  if(!SHEET&&!locked&&scrimNow()-SHEETGONE>800){
    const bad=['main','.appbar'].some(function(q){const e=document.querySelector(q);return e&&/blur/.test(getComputedStyle(e).filter||'')});
    if(bad){
      ['main','.appbar'].forEach(function(q){const e=document.querySelector(q);if(e&&e.style){e.style.filter='';e.style.transform=''}});   // an inline leftover
      const h=document.documentElement;h.classList.add('unstick');void h.offsetHeight;
      setTimeout(function(){h.classList.remove('unstick')},50);
      fixed=true;
    }
  }
  return fixed;
}
/* Looked at again once a transition has had time to finish, and on the next frame after any change. */
function scrimGuardLater(){
  if(typeof window==='undefined')return;
  clearTimeout(SCRIMTIMER);SCRIMTIMER=setTimeout(scrimGuard,900);
  scrimGuardSoon();
}
function scrimGuardSoon(){
  if(typeof window==='undefined'||SCRIMRAF)return;
  const run=function(){SCRIMRAF=0;scrimGuard()};
  SCRIMRAF=typeof requestAnimationFrame==='function'?requestAnimationFrame(run):setTimeout(run,16);
}
if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){
  new MutationObserver(scrimGuardSoon).observe(document.body||document.documentElement,{childList:true});
  new MutationObserver(scrimGuardSoon).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','lang']});
  /* A page left blurred has no event to announce it: a slow look every 2 s (a few selectors and two style reads). */
  const beat=setInterval(scrimGuard,2000);if(beat&&beat.unref)beat.unref();
  ['visibilitychange','pageshow','resize','orientationchange'].forEach(function(n){
    (n==='visibilitychange'?document:window).addEventListener(n,scrimGuardLater);
  });
}
let SHEETY=0, SHEETLOCK=false;
function sheetState(on){
  on=!!on;
  const h=document.documentElement, b=document.body;
  if(on&&typeof barUndock==='function')barUndock();   // the page is about to be moved by a transform (kit.js)
  if(on&&!SHEETLOCK)SHEETY=(typeof window!=='undefined'&&window.scrollY)||0;
  /* The page behind steps back around the middle of what is on the SCREEN. CSS shrinks an element around its own
     middle, and on a long page that is thousands of px below: the Feed fell out of sight when its "…" opened and
     climbed back when it closed (Ivan's recording, 22 Dec). */
  if(on&&!SHEETLOCK&&typeof document.querySelector==='function'){const m=document.querySelector('main');
    if(m&&m.style&&m.getBoundingClientRect)m.style.transformOrigin='50% '+Math.round(window.innerHeight/2-m.getBoundingClientRect().top)+'px'}
  [h,b].forEach(function(e){if(e&&e.classList&&e.classList.toggle)e.classList.toggle('sheet-open',on)});
  if(!on&&SHEETLOCK&&typeof window!=='undefined'&&typeof window.scrollTo==='function'&&
     Math.abs((window.scrollY||0)-SHEETY)>1)window.scrollTo(0,SHEETY);
  SHEETLOCK=on;
  if(typeof tabLag==='function'&&TBLAG)tabLag();   // a short window: the sheet is placed in the page before it is drawn (kit.js)
  if(!on)SHEETGONE=scrimNow();
  scrimGuardLater();
}
function renderSheet(){
  let s=$('#scrim');
  if(s){if(s.__drag&&s.__drag.abort)s.__drag.abort();scrimRelease(s)}
  sheetState(!!SHEET);
  if(typeof navHistory==='function')navHistory();   // a sheet is a step the browser's back can take (ui/nav.js)
  /* The app's number pad goes with a sheet's field when the sheet goes (pulled down, replaced): kitFit puts it away
     once its field is gone, or moves it onto the same field drawn again (kit.js). */
  if(!SHEET){camGuard();if(typeof kitFit==='function')kitFit();return}
  const d=document.createElement('div');d.className='scrim';d.id='scrim';
  /* No close button on a sheet (Ivan, 7 Dec: "these crosses go everywhere").
     A sheet is left the iOS way: pulled down by its grab bar or head, a tap on
     the dimmed backdrop, Esc on a keyboard. Nothing typed is lost on the way
     out — sheetSoftClose() keeps it in the form draft first. VoiceOver still
     needs a way out it can find, so the one close button is there for the
     reader only (.vh): no size, no paint, still in the accessibility tree. */
  d.innerHTML='<div class="sheet"><div class="grabwrap"><div class="grab"></div></div>'+
    '<div class="sheetc">'+tr(SHEET)+'</div>'+
    '<button class="vh sheetclose" onclick="sheetSoftClose()" aria-label="'+esc(tr('Закрити'))+'"></button></div>';
  /* A tap on the backdrop is a press AND a release on the backdrop. A press
     that began inside the sheet and came up over the backdrop (the sheet
     glided shorter under the finger) is not one: it never closes the sheet. */
  d.addEventListener('pointerdown',function(e){d.__pressIn=e.target!==d},true);
  d.addEventListener('pointercancel',function(){d.__pressIn=false},true);
  d.addEventListener('click',function(e){
    if(e.target!==d)return;
    const pin=d.__pressIn; d.__pressIn=false;
    if(sheetGlideTap(d.querySelector('.sheet'),e))return;
    if(pin)return;
    /* With the keyboard up the first tap outside only puts it away, as on iOS. */
    const a=document.activeElement;
    if(document.documentElement.classList.contains('kb')&&a&&d.contains(a)&&a.blur){a.blur();return}
    sheetSoftClose();
  });
  document.body.appendChild(d);
  sheetFix(d.querySelector('.sheet'));
  sheetPadAside(d);
  fitScrim();
  sheetSegsShow(d);
  dragToClose(d);
  sheetDraftWatch(d);
  camGuard();          // new content in the sheet: a camera whose video was replaced is off
  /* A sheet that comes without the pad's field (one opened over a screen's pad) puts the pad away, so the pad
     never stands over a sheet it does not type into; one that draws the same field again keeps it (kitFit). */
  if(typeof padClose==='function'&&PADEL&&!d.contains(PADEL)&&!(PADEL.id&&d.querySelector('[data-pad]#'+CSS.escape(PADEL.id))))padClose();
  else if(typeof kitFit==='function')kitFit();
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
  let y0=null,x0=0,t0=0,dy=0,fromBar=false,scr=sh,pulling=false;
  const drop=()=>{y0=null;pulling=false;sh.classList.remove('dragging','pulling')};

  const start=(e,viaBar)=>{
    if(e.touches&&e.touches.length>1)return;             // a pinch is not a drag
    /* A wheel is a control, not the sheet: a pull down on it turns it to a
       smaller value. Taken as a drag of the sheet, it was cancelled and the
       wheel could not be turned down at all (15 Dec, the rest wheel). */
    if(!viaBar&&e.target&&e.target.closest&&e.target.closest('.wheel,.whcol'))return;
    const sc=(e.target&&e.target.closest&&e.target.closest('.sfscroll'))||sh;
    if(!viaBar&&sc.scrollTop>0)return;                   // mid-scroll: let it scroll
    scr=sc;
    const p=e.touches?e.touches[0]:e;
    fromBar=viaBar; pulling=viaBar; y0=p.clientY; x0=p.clientX; t0=Date.now(); dy=0;
    sh.classList.add('dragging');
  };
  const move=e=>{
    if(y0==null)return;
    if(typeof dragHolds==='function'&&dragHolds()){drop();return}   // a row of the sheet is held (ui/drag-sort.js): the sheet stays
    const p=e.touches?e.touches[0]:e, y=p.clientY;
    /* The first few pixels say what the finger is doing. Sideways it is on a slider or a strip and the sheet stays
       where it is until the finger lifts, however far it drifts down: the soreness slider took the whole sheet with
       it (Ivan, 23 Dec: «Ці стрибки теж виправити треба»). */
    if(!pulling){
      const dx=Math.abs(p.clientX-x0), down=y-y0;
      if(down>dx&&e.cancelable)e.preventDefault();
      if(Math.max(dx,Math.abs(down))<6)return;
      if(dx>=Math.abs(down)){drop();return}
      pulling=true; if(down>0){y0=y;sh.classList.add('pulling')}
    }
    dy=y-y0;
    if(dy<=0){                                           // pulled back up past the start
      dy=0;sh.style.transform='';scrim.style.background='';
      if(!fromBar&&scr.scrollTop>0)drop()
      return;
    }
    if(e.cancelable)e.preventDefault();
    sh.style.transform='translateY('+dy+'px)';
    /* The backdrop fades with the drag, so the gesture looks like it is doing
       something rather than sliding a panel over an unchanged screen. */
    const k=Math.max(0,1-dy/(sh.offsetHeight||600));
    scrim.style.background='rgba(0,0,0,'+(0.45*k).toFixed(3)+')';
  };
  const end=()=>{
    if(y0==null)return;
    const far=dy>(sh.offsetHeight||600)*0.25, fast=dy>40&&dy/Math.max(1,Date.now()-t0)>0.5;
    drop();
    if(far||fast){
      sh.style.transform='translateY(100%)';scrim.style.background='rgba(0,0,0,0)';
      SCRIMCLOSING=scrimNow()+600;          // the slide-out is on purpose: the guard leaves it alone this long
      setTimeout(sheetSoftClose,180);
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
  /* A mouse drag too, so the gesture can be driven on a desktop and in a
     test. These two go on window rather than on the sheet, because a drag
     that leaves the sheet must still be followed — which means they outlive
     the sheet unless they are taken off deliberately. They were not: every
     sheet opened added another pair, and a long session ended up running
     dozens of dead handlers on every mouse move, each holding on to a sheet
     that no longer exists. The controller is aborted when the scrim goes. */
  if(typeof AbortController==='function'){
    const ac=new AbortController();
    scrim.__drag=ac;
    window.addEventListener('mousemove',move,{signal:ac.signal});
    window.addEventListener('mouseup',end,{signal:ac.signal});
  }else{
    window.addEventListener('mousemove',move);
    window.addEventListener('mouseup',end);
  }
}
/* A screen that could not be drawn. The cause is almost always state written
   by an older version; the consequence used to be worse than the cause, since
   a throw here left the page blank with no tab bar and no way to reach the
   control that would clear it. This is that way back. */
function viewBroken(e){
  if(brokenCode(e))return'<div class="upd"><div class="upd-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 1-14.3 4.9"/><path d="M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2"/><path d="M5.5 21v-4.2h4.2"/></svg></div>'+
    '<h2>'+esc(t('net.updTitle'))+'</h2><p>'+esc(t('net.updBody'))+'</p><div class="upd-bar" aria-hidden="true"><i></i></div>'+
    '<div class="upd-btns"><button class="btn primary block" onclick="reloadApp(this)">'+esc(t('net.updReload'))+'</button>'+
    '<button class="btn ghost" onclick="NAV=[];TAB=\'train\';render()">'+esc(t('net.updStart'))+'</button></div>'+
    '<div class="upd-err">'+esc(String((e&&e.message)||e||''))+'</div></div>';
  return'<div class="empty"><b>Не вдалось показати екран</b>'+
    '<p class="sm">Щось у збережених даних не читається цією версією. Решта даних на місці.</p>'+
    (ST.draft?'<button class="btn primary" style="margin-top:14px" onclick="dropBrokenDraft()">Відхилити незавершене тренування</button>':'')+
    '<button class="btn ghost sm" style="margin-top:10px" onclick="NAV=[];TAB=\'train\';render()">На початок</button>'+
    '<p class="tiny dim" style="margin-top:16px">'+esc(String((e&&e.message)||e||''))+'</p></div>';
}
/* A name the code calls that no loaded script defines is not the stored data:
   it is two versions of the app loaded side by side (15 Dec, Ivan mid-workout:
   «Can't find variable: uiStep», a new screen-train.js beside an old kit.js,
   and the screen's first button offered to throw the workout away). Safari
   says "Can't find variable", Chrome and Firefox "is not defined". */
/* A name read before its own `let` line (the temporal dead zone) is a ReferenceError
   too, but it is a bug in one version, not two versions side by side: reloading
   cannot cure it, so it gets the plain fallback with its way to the start. Ivan,
   21 Dec: «Cannot access 'APPVER' before initialization» behind «The app is
   updating», and "Reload the app" did nothing. Chrome and Firefox say "before
   initialization" / "can't access lexical declaration", Safari "uninitialized variable". */
function brokenCode(e){
  if(!e)return false;
  const m=String(e.message||e);
  if(/before initiali[sz]ation|uninitiali[sz]ed variable|can't access lexical declaration/i.test(m))return false;
  return (typeof ReferenceError==='function'&&e instanceof ReferenceError)||e.name==='ReferenceError'||
    /Can't find variable|is not defined/.test(m);
}
/* The cure for that: the app's own file caches go and the page loads again,
   from the network, as one version. The stored state (the workout under way
   included) lives in localStorage and is not touched; nor is the worker's
   registration, which holds the push subscription. Offline there is nothing
   to load in their place, so then the page only reloads. */
function reloadApp(btn){
  const go=function(){try{SWRELOADED=true}catch(x){}location.reload()};
  const work=function(){
    if(navigator.onLine===false||typeof caches==='undefined'||!caches.keys){go();return Promise.resolve()}
    return caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}).then(go,go);
  };
  if(btn&&typeof uiBusy==='function')uiBusy(btn,work);else work();
}
function dropBrokenDraft(){
  confirmSheet('Відхилити тренування?','Тренування буде закрито без запису.','Відхилити тренування',function(){
    ST.draft=null;save();NAV=[];TAB='train';render();
  });
}
/* Delete is an icon, and every delete asks first. The words "Видалити" in red
   under every card read as part of the card's text; a bin in a round button
   reads as an action, and the question that follows is what keeps a thumb
   that slipped from costing a workout. delBtn(title, body, fn): fn runs
   only after the confirmation. */
/* delKey(title, body, fn, undo): with `undo` the delete does not ask — it
   happens at once and a toast offers to take it back. fn then returns the
   function that puts the thing back. Only for something small and cheap to
   restore in place, a set in the live workout: asking before each of those is
   a sheet per thumb-flick, while Undo costs nothing when it was meant. */
const DELQ={};let DELN=0;
function delKey(title,body,fn,undo){
  const k='d'+(++DELN), q={title,body,fn,undo:undo||null}; DELQ[k]=q;
  if(DELN>4000){for(const x in DELQ)delete DELQ[x];DELN=0;DELQ[k]=q}
  return k;
}
function delBtn(title,body,fn){
  const k=delKey(title,body,fn);
  return'<button class="iconbtn del" aria-label="'+esc(tr('Видалити'))+'" onclick="askDel(\''+k+'\')">'+icon('trash',18)+'</button>';
}
function askDel(k){
  const q=DELQ[k]; if(!q)return;
  if(!q.undo){confirmSheet(q.title,q.body,'Видалити',q.fn);return}
  const back=q.fn();
  if(typeof back==='function')toast(q.undo,{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:back}});
}
function confirmSheet(title,body,okLabel,fn){
  window.__ok=fn;
  sheet('<h3>'+esc(title)+'</h3><p class="muted sm">'+esc(body)+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">Скасувати</button>'+
    '<button class="btn danger grow" onclick="var f=window.__ok;closeSheet();f()">'+esc(okLabel)+'</button></div>');
}

/* ---------- a wheel of values ----------
   "Default rest, seconds: 150" asked a person to do arithmetic to answer a
   question they think about in minutes. This is the control a phone uses for
   a duration: a column that scrolls, with the value in the middle selected.

   Deliberately a native scroller with CSS snap points rather than a gesture
   handler of its own — it then works with a thumb, a trackpad, a mouse wheel
   and the keyboard, and it scrolls at the speed the platform scrolls at,
   which no hand-written version ever quite matches. */
const REST_STEPS=(()=>{const a=[];for(let s=15;s<=600;s+=15)a.push(s);return a})();
/* "2 хв 45 с", and seconds alone under a minute. Not 2:45 — the thing being
   chosen is a length of time, not a clock reading.

   The language is read here rather than left to the dictionary, the same way
   fmtDur() and fmtD() do it. A label assembled from " хв" and " с" would need
   those two as dictionary keys, and " с" is one letter: it would match inside
   words all over the app. Built this way the English label contains no
   Cyrillic to translate in the first place. */
function restLabel(sec){
  const en=(typeof LANGUAGE==='function'&&LANGUAGE()==='en');
  const m=Math.floor(sec/60), s=sec%60;
  const S=en?' s':' с', M=en?' min':' хв';
  if(!m)return s+S;
  return m+M+(s?' '+s+S:'');
}
/* `id` names the wheel; `onpick` is called with the value whenever it lands. */
/* The function a wheel calls, by wheel id. It used to travel as a string in
   data-onpick and run through new Function — code built from a string, which
   the CSP (worker/headers.js) does not allow, so it would have silently done
   nothing. A wheel now carries a real function. */
const WHEEL_ON={};
/* `fmt`: what a value reads as; a length of rest when left out. */
function wheelHTML(id,values,cur,label,onpick,fmt){
  if(typeof onpick==='function')WHEEL_ON[id]=onpick;else delete WHEEL_ON[id];
  const near=values.reduce((a,b)=>Math.abs(b-cur)<Math.abs(a-cur)?b:a,values[0]);
  return'<div class="wheelbox"><div class="wheel" id="'+id+'" data-val="'+near+'"'+
' role="listbox" aria-label="'+esc(label||'')+'"'+
    ' onscroll="wheelScrolled(\''+id+'\')">'+
    '<div class="wpad"></div>'+
    values.map(v=>'<button role="option" data-v="'+v+'" aria-selected="'+(v===near)+'"'+
      ' onclick="wheelGo(\''+id+'\','+v+')">'+esc((fmt||restLabel)(v))+'</button>').join('')+
    '<div class="wpad"></div></div></div>';
}
/* Put the current value under the band once the sheet is in the document.
   Without this the wheel opens at the top and the chosen value is off-screen,
   which reads as the control having forgotten it. */
function wheelInit(id){
  const w=$('#'+id); if(!w)return;
  const b=w.querySelector('button[aria-selected="true"]')||w.querySelector('button');
  if(b)w.scrollTop=b.offsetTop-w.offsetTop-70;
}
function wheelGo(id,v){
  const w=$('#'+id); if(!w)return;
  const b=w.querySelector('button[data-v="'+v+'"]'); if(!b)return;
  w.scrollTo({top:b.offsetTop-w.offsetTop-70,behavior:'smooth'});
}
/* Which option is under the band. Debounced, because a scroll fires this
   dozens of times a second and the callback may redraw. */
let WHEELT=null;
function wheelScrolled(id){
  const w=$('#'+id); if(!w)return;
  const mid=w.scrollTop+90;                       // the band sits 70px down, 40px tall
  let best=null,bd=1e9;
  w.querySelectorAll('button').forEach(b=>{
    const c=b.offsetTop-w.offsetTop+b.offsetHeight/2, d=Math.abs(c-mid);
    if(d<bd){bd=d;best=b}
  });
  if(!best)return;
  w.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',b===best));
  const v=+best.dataset.v;
  if(+w.dataset.val===v)return;
  w.dataset.val=v;
  clearTimeout(WHEELT);
  const fn=WHEEL_ON[w.id];
  if(fn)WHEELT=setTimeout(()=>{try{fn(v)}catch(e){}},140);
}
const wheelVal=id=>{const w=$('#'+id);return w?+w.dataset.val:null};

/* ---------- swipe sideways between tabs ----------
   Five tabs side by side in the bar, so sideways is the direction the eye
   already expects them to move in.

   Most of this function is about where the gesture must NOT fire, because
   each of those cases is somewhere the swipe would be stealing a gesture
   that already belongs to something:

     a sheet is open            the sheet owns the screen and its own drag is
                                vertical; changing the page behind an open
                                dialog is never what was meant
     not at a tab root          inside a plan, an exercise or the logger the
                                back stack is the way out, and a stray flick
                                must not throw away where you are
     the first run              it is a sequence with its own next and back
     a sideways scroller        the muscle chips, the picker rows, the wheel:
                                the finger is scrolling that, not the page
     a control                  an input, a button, a chart — something is
                                already listening
     from the screen edge       iOS reads a swipe that starts at the very edge
                                as browser back, and a page that fights that
                                leaves people unable to leave it

   It also has to be clearly horizontal, or every slightly slanted scroll
   would change the tab under the reader. */
const SWIPE_TABS=tabIds(x=>x.swipe);   // the registry, ui/tabs.js
const SWIPE_MIN=60;      // px across before it is a swipe at all
const SWIPE_EDGE=28;     // px at either edge that belong to the browser
const SWIPE_SLOPE=1.7;   // how much more horizontal than vertical it must be

function swipeBlocked(el){
  /* A row that can be swiped to delete owns the sideways gesture there —
     both are horizontal, and this is exactly the collision the gesture
     tests exist for. See ui/swipe-row.js. */
  if(typeof swrRow==='function'&&swrRow(el))return true;
  for(let n=el;n&&n!==document.body;n=n.parentElement){
    if(n.matches&&n.matches('input,textarea,select,button,a,canvas,svg,[contenteditable]'))return true;
    const ox=getComputedStyle(n).overflowX;
    if((ox==='auto'||ox==='scroll')&&n.scrollWidth>n.clientWidth+4)return true;
  }
  return false;
}
function tabSwipe(){
  let x0=null,y0=null,t0=0;
  document.addEventListener('touchstart',e=>{
    x0=null;
    if(!e.touches||e.touches.length!==1)return;
    if($('#scrim'))return;
    if(NAV.length)return;
    if(typeof onboardStep==='function'&&onboardStep())return;
    const t=e.touches[0];
    if(t.clientX<SWIPE_EDGE||t.clientX>window.innerWidth-SWIPE_EDGE)return;
    if(swipeBlocked(e.target))return;
    x0=t.clientX;y0=t.clientY;t0=Date.now();
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(x0==null)return;
    const sx=x0,sy=y0; x0=null;
    const t=e.changedTouches&&e.changedTouches[0]; if(!t)return;
    const dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)<SWIPE_MIN)return;
    if(Math.abs(dx)<Math.abs(dy)*SWIPE_SLOPE)return;
    /* A flick that took five seconds is a slow drag someone changed their
       mind about, not a swipe. */
    if(Date.now()-t0>800)return;
    const i=SWIPE_TABS.indexOf(TAB); if(i<0)return;
    const j=i+(dx<0?1:-1);
    /* The ends do not wrap. Wrapping from the last tab to the first makes a
       flick at the edge land somewhere unrelated, and there is no bar
       animation here to show that it happened. */
    if(j<0||j>=SWIPE_TABS.length)return;
    setTab(SWIPE_TABS[j]);
  },{passive:true});
}
tabSwipe();

/* ---------- which effort scale is shown ----------
   Three ways of saying the same thing, and the engine only understands one.

   Reps in reserve is what the model is built on: every landmark, the ramp,
   the performance score and the volume ceiling are written in RIR, and
   NUTRITION.md and the mesocycle rules quote it. RPE is the same number
   upside down — RPE 8 is two reps in reserve — so it is a display, not a
   second field. It is converted on the way in and on the way out, and
   nothing below the UI ever learns which scale was shown. The alternative,
   storing whichever the lifter picked, would mean every rule downstream
   having to ask, and a log that changes meaning when a setting changes.

   'off' is a real answer too. Someone who does not want to be asked gets
   weight and reps only; the engine already treats a missing reserve as "the
   plan was followed" and says so in its own notes, so it degrades into a
   worse engine rather than a broken one — and the screen says as much. */
const EFFORT_SCALES={
  rir:{n:'Запас повторів (RIR)',
       d:'Скільки повторів лишалось у запасі. 0 — до відмови, 2 — лишалось два. Рушій побудований саме на цьому.'},
  rpe:{n:'RPE 6–10',
       d:'Та сама шкала навпаки: RPE 10 — до відмови, RPE 8 — лишалось два. Звична шкала в пауерліфтингу.'},
  off:{n:'Не питати',
       d:'Лише вага й повтори. Рушій тоді вважає, що план виконано, і сети ростимуть обережніше — без запасу він не бачить, коли ти близько до межі.'}
};
const effortScale=()=>{const x=ST.settings&&ST.settings.effort;return EFFORT_SCALES[x]?x:'rir'};
/* RIR as the lifter sees it, and back. */
const rirToShown=v=>effortScale()==='rpe'?10-v:v;
const shownToRir=v=>effortScale()==='rpe'?10-v:v;
/* The values offered, in the order they are shown. */
const effortChoices=()=>effortScale()==='rpe'?[10,9,8,7,6]:[0,1,2,3,4,5];
const effortLabel=v=>effortScale()==='rpe'
  ? (v===6?'≤6':String(v))
  : (v===5?'5+':String(v));
const effortName=()=>effortScale()==='rpe'?'RPE':'RIR';

/* ---------- a note from the coach ----------
   Six of these in a column all looked alike: severity was a 2px rule in a
   colour that is nearly invisible on black, so "you are training through a
   limit" read exactly like "the week went fine". Three things changed, and
   they are three because one would not have been enough.

   ORDER. Worst first. The engine produces notes in the order its rules run,
   which is an implementation detail, and it was putting the thing that
   needed doing underneath four paragraphs that did not.

   WEIGHT. A dot in the severity colour, and a tinted ground for the two
   kinds that are asking for something, so the eye finds them before reading.

   LENGTH. Anything that is not asking for something opens on a tap. Six
   paragraphs of explanation, all open, is a wall nobody reaches the end of. */
const COACH_RANK={bad:0,warn:1,cool:2,ok:3};
/* How many are shown before the rest go behind a line. Three, because that
   is about what a person acts on: a coach who opens with six warnings has
   given none of them. */
const COACH_SHOW=3;
let NOTESOPEN=false;
/* The analysis as a short list: a coloured symbol for how serious it is, a
   title, one line of numbers, and the rest a tap away in a sheet, where the
   muscles are drawn as bars against their landmark instead of a sentence. */
const COACH_SYM={bad:'!',warn:'!',ok:'✓'};
/* The neutral note's mark is the one (i) icon (icons.js), not a drawn letter. */
const coachSym=k=>COACH_SYM[k]||uiInfoGlyph();
let COACHLIST=[];
function coachNotes(list,o){
  o=o||{};
  const c=(list||[]).slice().sort((a,b)=>(COACH_RANK[a.k]==null?9:COACH_RANK[a.k])-(COACH_RANK[b.k]==null?9:COACH_RANK[b.k]));
  if(!c.length)return o.empty||'';
  COACHLIST=c;
  const shown=NOTESOPEN?c:c.slice(0,COACH_SHOW);
  let h='<div class="card anlist">'+shown.map(function(x,i){
    /* The line under the title is the paragraph's first sentence — taken AFTER
       the paragraph is in the reader's language. Cut first, the sentence was a
       string the dictionary had never seen, and English came out half
       Ukrainian ("ніби жиру none зовсім"). */
    const sub=x.s||(x.p?tr(x.p).split(/(?<=[.!?])\s/)[0]:'');
    /* One circle a row: after the term in the title, or else in the line under it. */
    let t=esc(tr(x.t)), u=esc(tr(sub));
    if(abbrHas(t))t=abbrMark(t); else u=abbrMark(u);
    return'<button class="anrow" onclick="coachSheet('+i+')"><span class="ansym '+esc(x.k||'')+'">'+coachSym(x.k)+'</span>'+
      '<span class="grow"><b>'+t+'</b>'+(sub?'<small>'+u+'</small>':'')+'</span>'+icon('fwd',16)+'</button>';
  }).join('');
  if(c.length>COACH_SHOW)h+='<button class="exmore" onclick="NOTESOPEN=!NOTESOPEN;render()">'+esc(tr(NOTESOPEN?'Згорнути':'Показати все'))+' · '+c.length+'</button>';
  return h+'</div>';
}
/* A row of the sheet. {l,v,of} is a bar against a landmark; {l,t} is a name
   with its figure and no bar; `raw` marks a label that is a name — an
   exercise — which the dictionary must leave alone. */
function coachSheet(i){
  const x=COACHLIST[i]; if(!x)return;
  COACHI=i;
  let t=esc(tr(x.t)), u=x.s?esc(tr(x.s)):'', marked=false;
  if(abbrHas(t)){t=abbrMark(t);marked=true} else if(abbrHas(u)){u=abbrMark(u);marked=true}
  let h='<div class="anhead"><span class="ansym big '+esc(x.k||'')+'">'+coachSym(x.k)+'</span><div><h3>'+t+'</h3>'+(x.s?'<span class="tiny dim">'+u+'</span>':'')+'</div></div>';
  if(x.items&&x.items.length){
    h+='<div class="anbars">'+x.items.map(function(it,n){
      const name=it.raw?usr(it.l):esc(tr(it.l));
      if(it.of==null)return'<div class="anbar"><div class="spread"><span>'+name+'</span><span class="num tiny dim">'+esc(tr(it.t||''))+'</span></div></div>';
      const pct=Math.max(4,Math.min(100,it.of?it.v/it.of*100:0));
      /* The unit is a term too; explained once, on the first bar, unless the head already did. */
      return'<div class="anbar"><div class="spread"><span>'+name+'</span><span class="num tiny dim">'+it.v+' / '+it.of+' '+esc(x.unit||'')+(n===0&&!marked?abbrInfo(x.unit):'')+'</span></div>'+
        '<i><b class="'+esc(x.k||'')+'" style="width:'+pct.toFixed(0)+'%"></b></i></div>';
    }).join('')+'</div>';
  }
  if(x.names&&x.names.length)h+='<div class="annames">'+x.names.map(n=>'<span>'+esc(n)+'</span>').join('')+'</div>';
  /* A note may carry its text as short blocks, each with a heading and a line or a list, so it can be scanned at a glance
     (27 Dec, Ivan: «щоб його було легше сканувати… якори… розділений на блоки»). The paragraph stays for everything else. */
  if(x.blocks&&x.blocks.length)h+='<div class="anblk">'+x.blocks.map(function(b){
    return'<div><h4>'+esc(b.h)+'</h4>'+(Array.isArray(b.t)?'<ul>'+b.t.map(function(l){return'<li>'+esc(l)+'</li>'}).join('')+'</ul>':'<p>'+esc(b.t)+'</p>')+'</div>';
  }).join('')+'</div>';
  else if(x.p)h+='<p class="anp">'+esc(tr(x.p))+'</p>';
  /* "Why, and what do I do?" under every verdict that asks for action.
     Signed in, the model says it for this lifter's numbers; otherwise — and
     whenever the model cannot — the rule's own short template answers
     (domain/explain.js), so the button never leads nowhere. */
  if(typeof explainable==='function'&&explainable(x))
    h+='<div id="anwhy">'+
       '<button class="btn block sm ghost" onclick="coachWhy('+i+')">'+
       esc(tr('Чому так і що робити?'))+'</button></div>';
  sheet(h);
}
/* Asked once per verdict per set of numbers: the Worker caches on a hash of
   exactly what was sent, so pressing it again on the same week costs
   nothing. A reply that carries a number the rules did not count is thrown
   away by both sides and nothing is shown — the rule's own explanation is
   already on the screen above. */
let COACHWHY={}, COACHI=0;     // COACHI: the verdict whose sheet is open, for the way back from the Pro screen
function coachWhy(i){
  const x=COACHLIST[i]; if(!x)return;
  const box=$('#anwhy'); if(!box)return;
  const brief=explainBrief(x);
  /* Signed out the allowance cannot be metered, so the call could only come
     back 401: the template answers straight away. */
  if(!brief||typeof signedIn!=='function'||!signedIn()){box.innerHTML=tr(coachWhyRule(x,''));return}
  const key=JSON.stringify(brief);
  if(COACHWHY[key]){box.innerHTML=tr(coachWhyHtml(COACHWHY[key]));return}
  box.innerHTML='<p class="tiny dim" style="margin:10px 0 0">'+uiWaitIn('Думаю…')+'</p>';
  api('ai/explain',{method:'POST',body:{brief:brief,lang:LANGUAGE()}}).then(function(r){
    const b=$('#anwhy'); if(!b)return;
    if(!r||r.off||!r.text){b.innerHTML=tr(coachWhyRule(x,r&&r.reason==='limit'?r:(r&&r.reason)));return}
    if(explainInvented(r.text,brief)){b.innerHTML=tr(coachWhyRule(x,'invented'));return}
    COACHWHY[key]=r.text;
    b.innerHTML=tr(coachWhyHtml(r.text));
  }).catch(function(){const b=$('#anwhy');if(b)b.innerHTML=tr(coachWhyRule(x,'down'))});
}
/* The model's words, set apart, with a line that says whose they are. */
function coachWhyHtml(text){
  return'<div class="anwhy"><p>'+esc(text)+'</p>'+
    '<small>'+esc(t('age.aiNote'))+'</small></div>';
}
/* The rule's template: a why and one to three actions, and a line saying it
   is the general advice, so nobody takes it for advice about them. */
/* `reason` is the Worker's answer when a ceiling was reached ({limit,retry}):
   the line then says when the AI can be asked again (aiLimitText). */
function coachWhyRule(note,reason){
  const r=explainTemplate(note); if(!r)return'';
  const T=s=>esc(tr(s)), mark=h=>abbrHas(h)?abbrMark(h):h;
  const lim=reason&&typeof reason==='object'?esc(aiLimitText(reason))+' ':'';
  return'<div class="anwhy"><p>'+mark(T(r.why))+'</p><ul>'+r.do.map(d=>'<li>'+T(d)+'</li>').join('')+'</ul>'+
    '<small>'+lim+T('Загальна порада для такого пункту.')+'</small></div>'+proMark('explain','why');
}
