/* OVERHUMAN — the kit: the only building blocks a screen is made of (rule 12).

   Every screen is assembled from these and nothing else: no one-off margins,
   no position:absolute, no inline style spacing. Spacing comes from the
   --sp-* tokens and from `gap` on the containers below; a primitive never
   carries an outer margin, so two of them can never end up glued together
   or a mysterious 20px apart. test/layout-lint.test.js checks every screen.

     uiScreen(o)   a full-height screen: header, scrolling body, optional
                   bottom bar. o = {title, back:true|'js', right, body, bar}
     uiBar(html)   the one BottomBar: on the bottom edge with the home-
                   indicator inset, or on the keyboard's edge when it is up.
     uiList(rows)  a card of rows separated by hairlines.
     uiRow(o)      one row: {pic, label, sub, value, chev, onclick, cls, del}
                   del: a delKey() — the row swipes left to delete (ui/swipe-row.js,
                   the one gesture engine; the whole row, fields included)
     uiChips(items,cur,fn)  a wrapping row of single-choice chips.
     uiField(o)    a labelled input: {id, label, value, type, mode, place, oninput}
     uiBtn(label,onclick,kind)  kind: 'primary' | '' | 'ghost' | 'danger'
     uiStack(...parts)          parts stacked with the section gap.
     uiExBtn(o)    an exercise's picture and name as ONE tap target with one
                   aria-label: {id, size, onclick, sub, cls}. Wherever a movement
                   is shown with its picture, a tap on either opens the same thing.

   The keyboard has one implementation, here: vvSync() keeps --vvh / --vvt /
   html.kb from window.visualViewport, and every full-height layer (screens,
   the search, the chat, sheets) sizes itself from those. The viewport meta
   asks for interactive-widget=resizes-content where the browser honours it.

   Layer rule: UI only. */

/* ---------- the keyboard: one implementation ---------- */
function vvSync(){
  if(typeof window==='undefined'||!window.visualViewport)return;
  const vv=window.visualViewport, r=document.documentElement;
  r.style.setProperty('--vvh',Math.round(vv.height)+'px');
  r.style.setProperty('--vvt',Math.round(vv.offsetTop)+'px');
  /* The keyboard is up when the visible height falls well short of the window. */
  r.classList.toggle('kb',window.innerHeight-vv.height>120);
  kitFit();
}
/* A screen with a bottom bar fills the visible height, so a short page still
   has its bar on the bottom edge instead of under the last line. Called after
   every render and on every viewport change. */
function kitFit(){
  if(typeof document==='undefined')return;
  const ks=document.querySelectorAll('.k-screen.has-bar');
  document.body.classList.toggle('k-hasbar',ks.length>0);
  if(!ks.length)return;
  const vh=(window.visualViewport?window.visualViewport.height:window.innerHeight)||0;
  const bar=document.getElementById('tabbar'), nav=bar&&getComputedStyle(bar).display!=='none'?bar.offsetHeight:0;
  ks.forEach(function(k){
    k.style.minHeight='';
    const top=k.getBoundingClientRect().top+(window.scrollY||0);
    const need=Math.floor(vh-nav-top);
    if(need>0)k.style.minHeight=need+'px';
  });
}
if(typeof window!=='undefined'&&window.visualViewport&&window.addEventListener){
  window.visualViewport.addEventListener('resize',vvSync);
  window.visualViewport.addEventListener('scroll',vvSync);
  window.addEventListener('orientationchange',function(){setTimeout(vvSync,250)});
  vvSync();
}

/* ---------- redraws that do not move the page ----------
   A tap on a switch, a tab or ‹ › must leave that control under the finger.
   Redrawing the whole screen does not guarantee it: the document's height
   collapses for a moment, iOS clamps the scroll, and the page lands
   somewhere else (Progress → Trend, By week / By month, 2026-12-06).
     uiRedraw(id, html)  replace one part of the screen in place
     uiKeep(el, fn)      run fn (a redraw), then scroll so el — or, if el was
                         replaced, the control with the same data-k (a name
                         that survives a disabled state) or the same onclick —
                         is at the same height on screen as before          */
function uiRedraw(id,html){
  const e=document.getElementById(id); if(!e)return false;
  e.innerHTML=tr(html); return true;
}
function uiKeep(el,fn){
  const y0=el&&el.getBoundingClientRect?el.getBoundingClientRect().top:null;
  const dk=el&&el.getAttribute?el.getAttribute('data-k'):null, key=el&&el.getAttribute?el.getAttribute('onclick'):null;
  fn();
  if(y0==null)return;
  let n=el.isConnected?el:null;
  if(!n&&dk)n=document.querySelector('[data-k="'+dk.replace(/"/g,'')+'"]');
  if(!n&&key)n=Array.prototype.find.call(document.querySelectorAll('[onclick]'),x=>x.getAttribute('onclick')===key)||null;
  if(!n)return;
  const d=n.getBoundingClientRect().top-y0;
  if(Math.abs(d)>0.5)window.scrollBy(0,d);
}

/* ---------- primitives ---------- */
const uiAttr=s=>String(s==null?'':s).replace(/"/g,'&quot;');
function uiStack(){return'<div class="k-stack">'+Array.prototype.slice.call(arguments).filter(Boolean).join('')+'</div>'}
function uiBtn(label,onclick,kind,extra){
  return'<button type="button" class="k-btn'+(kind?' '+kind:'')+'" onclick="'+uiAttr(onclick)+'"'+(extra||'')+'>'+esc(tr(label))+'</button>';
}
function uiBack(js){
  return'<button type="button" class="k-back" aria-label="'+esc(tr('Назад'))+'" onclick="'+uiAttr(js||'back()')+'">'+icon('back',22)+'</button>';
}
function uiRow(o){
  const tag=o.onclick?'button type="button"':'div', end=o.onclick?'button':'div';
  return'<'+tag+' class="k-row'+(o.cls?' '+o.cls:'')+'"'+(o.del?' data-del="'+uiAttr(o.del)+'"':'')+(o.onclick?' onclick="'+uiAttr(o.onclick)+'"':'')+'>'+
    (o.pic?'<span class="k-pic">'+o.pic+'</span>':'')+
    '<span class="k-main"><span class="k-label">'+(o.raw?o.label:esc(tr(o.label)))+'</span>'+
      (o.sub?'<span class="k-sub">'+(o.raw?o.sub:esc(tr(o.sub)))+'</span>':'')+'</span>'+
    (o.value!=null&&o.value!==''?'<span class="k-value">'+esc(tr(String(o.value)))+'</span>':'')+
    (o.end||'')+(o.chev?icon('fwd',14):'')+'</'+end+'>';
}
function uiList(rows,title){
  return(title?'<div class="k-sec">'+esc(tr(title))+'</div>':'')+'<div class="k-list">'+rows.join('')+'</div>';
}
/* cur is the chosen value, or a list of them for a pick-several question. */
function uiChips(items,cur,fn){
  const on=v=>Array.isArray(cur)?cur.indexOf(v)>=0:v===cur;
  return'<div class="k-chips">'+items.map(it=>'<button type="button" class="k-chip'+(on(it[0])?' on':'')+'" aria-pressed="'+on(it[0])+'" onclick="'+fn+'(\''+it[0]+'\')">'+esc(tr(it[1]))+'</button>').join('')+'</div>';
}
function uiField(o){
  return'<label class="k-field">'+(o.label?'<span class="k-flabel">'+esc(tr(o.label))+'</span>':'')+
    '<input type="'+(o.type||'text')+'"'+(o.mode?' inputmode="'+o.mode+'"':'')+' id="'+o.id+'" autocomplete="off"'+
    (o.place?' placeholder="'+esc(tr(o.place))+'"':'')+(o.oninput?' oninput="'+uiAttr(o.oninput)+'"':'')+
    ' value="'+esc(o.value==null?'':String(o.value))+'"></label>';
}
function uiExBtn(o){
  const e=exById(o.id), name=exTitle(o.id);
  return'<button type="button" class="k-exbtn'+(o.cls?' '+o.cls:'')+'" aria-label="'+esc(tr(name))+'" onclick="'+uiAttr(o.onclick)+'">'+
    exPic(e,o.size||34)+'<span class="k-ext"><span class="k-exn">'+esc(name)+'</span>'+(o.sub?'<span class="k-exs">'+o.sub+'</span>':'')+'</span></button>';
}
function uiBar(html){return'<div class="k-bar">'+html+'</div>'}
function uiScreen(o){
  const back=o.back===false?'':uiBack(typeof o.back==='string'?o.back:null);
  return'<div class="k-screen'+(o.bar?' has-bar':'')+'">'+
    '<div class="k-head">'+back+(o.right?'<span class="k-headr">'+o.right+'</span>':'')+'</div>'+
    (o.title?'<h2 class="k-title">'+esc(tr(o.title))+'</h2>':'')+
    '<div class="k-body">'+(o.body||'')+'</div>'+
    (o.bar?uiBar(o.bar):'')+'</div>';
}
