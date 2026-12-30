/* OVERHUMAN — the way back (Ivan, 11 Dec: "I close a screen and land on the
   tab's main page, not where I came from").

   One stack, and every way out of a place returns to the place before it,
   as it was left:
     a screen's Back (navBack())              the screen under it, at its scroll
     a sheet pulled down, its backdrop, Esc   the sheet it was opened from ("‹ Settings"),
       (sheetSoftClose())                       at its scroll — or nothing, for a first sheet
     a screen opened from a sheet             Back reopens that sheet, at its scroll
     the browser's or the system's back       the same as the above, one step at a time

   The parts:
     - a screen's scroll is kept per level of the stack (UIYS, ui/workout-bar.js)
       and put back when the level above it closes (render(), app.js);
     - a sheet knows its parent from its own "‹ …" link (the backlink's onclick
       — the way the app already says where a section belongs);
     - a sheet knows how to draw itself again when its builder is one of
       SHEET_RETURN: builders that only draw, so calling one again has no other
       effect. A screen opened from such a sheet carries `from` in its stack
       entry, and closing the screen calls it;
     - the browser history holds one entry while anything is open over a tab's
       page, so its back button (and Android's) is a step back inside the app,
       and a deep link with nothing behind it still steps back to its parent.

   No close writes a tab or an empty stack by hand: going to the root is what
   Back does when the root is what is under. */

/* Sheets that only draw: calling one again draws the same sheet from the
   current state and does nothing else. A sheet that leads to a screen should
   be here, or the screen's Back cannot return to it. */
/* (Settings and its sections left this list on 20 Dec: they are screens, ui/screen-profile.js) */
const SHEET_RETURN=['avaTap','dataSheet','gyPickSheet',
  'planSheet','planFolderSheet','planMoveSheet','peSlot','exMenu','mealMenu','msSheet','actDetail','actAllSheet','gxAskSheet',
  'pfWhenSheet','wsPlace','wtSheet',    // wsPlace: a workout file that needs a threshold; its screen comes back here
  'gearOdoSheet',    // what a thing's odometer is made of: its settings are a screen, whose Back comes back here
  'gearPartSheet',   // a part on a bike or skis: its care, edit and replacement are screens, whose Back comes back here
  'suppEntry','suppDetail','suppPick',   // a supplement: its reminder and its form are screens, whose Back comes back here
  'caffeineInfo',    // the caffeine list: a drink's pencil opens its entry as a screen, whose Back comes back here
  'calDaySheet',     // a day with several workouts on Sport's open week: each opens as a screen
  'calTplSheet','calMineSheet',   // a ready or saved workout: Start now and Change a copy are screens, whose Back comes back here
  'jpSheet','fbkResSheet','painSheet',   // pain: "When to see a doctor" is a screen, whose Back comes back here (ui/screen-doctor.js)
  'yearMore',        // the year plan's menu: a new period and the order are screens
  'histOpen'];      // a finished workout: its Edit is a screen, whose Back comes back here   // the food page's When: its New meal is a screen, whose Back comes back here

let NAVCALL=null;       // the builder drawing a sheet right now: "setSheet()"
let NAVSELF=null;       // how to draw the open sheet again, or null
let NAVPARENT=null;     // the sheet the open one belongs to (its "‹ …" link)
let NAVUP=null;         // a sheet being returned to: its scroll is put back
let NAVLAST=null;       // the sheet the code closed this moment — a screen opened next returns to it
const NAVSY={};         // how far down each sheet was when it was left, by its expression

/* Wrap the builders once every script has loaded (app.js calls this before
   the first draw): each records how it was called, if its arguments are plain
   values that can be written down again. */
function navWrapSheets(){
  SHEET_RETURN.forEach(function(n){
    const f=typeof window!=='undefined'&&window[n];
    if(typeof f!=='function'||f.__nav)return;
    const w=function(){
      const a=[].slice.call(arguments);
      while(a.length&&a[a.length-1]===undefined)a.pop();
      const plain=a.every(function(x){return x===null||['string','number','boolean'].indexOf(typeof x)>=0});
      const was=NAVCALL;
      NAVCALL=plain?n+'('+a.map(function(x){return JSON.stringify(x)}).join(',')+')':null;
      try{return f.apply(this,a)}finally{NAVCALL=was}
    };
    w.__nav=1;window[n]=w;
  });
}
/* Draws a sheet again from its expression, "rirSet(0,1)": the name is looked up and called with its plain values.
   Never eval: the page's Content-Security-Policy refuses it, so on every phone the parent was silently not drawn,
   the pulled-down sheet left its blurred backdrop over the page and came back by itself (Ivan, 23 Dec: «Це не
   повинно так працювати»). -> false when nothing was called. */
function navRun(js){
  const m=/^\s*([A-Za-z_$][\w$]*)\(([\s\S]*)\)\s*;?\s*$/.exec(String(js||'')), f=m&&typeof window!=='undefined'?window[m[1]]:null;
  if(typeof f!=='function')return false;
  let a;
  try{a=JSON.parse('['+m[2].replace(/'([^'"\\]*)'/g,'"$1"')+']')}catch(e){return false}
  f.apply(window,a);
  return true;
}
/* sheet() is about to show `html`; `prevY` is the open sheet's scroll, if one is open.
   -> the scroll the new content should have, or null to leave it alone. */
function navSheetShown(html,prevY){
  if(NAVSELF&&prevY!=null)NAVSY[NAVSELF]=prevY;
  const m=/class="backlink"[^>]*onclick="([^"]+)"/.exec(String(html||''));
  const self=NAVCALL, was=NAVSELF, up=NAVUP||(self&&self===NAVPARENT?self:null);
  NAVPARENT=m?m[1].replace(/&quot;/g,'"').replace(/&#39;/g,"'"):null;
  NAVSELF=self;NAVUP=null;
  if(up&&self===up&&NAVSY[up]!=null)return NAVSY[up];
  /* another sheet in the same place starts at its top; the same one redrawn
     (a switch flipped in it) stays where it is */
  return prevY!=null&&self&&self!==was?0:null;
}
/* The person closed the sheet (pulled down, the backdrop, Esc, the reader's
   button, the browser's back). -> true when that was a step up to its parent. */
function navSheetDismiss(){
  if(!NAVPARENT)return false;
  const p=NAVPARENT, was=SHEET;NAVUP=p;
  let ok=false;
  try{ok=navRun(p)}catch(e){console.error(e)}
  /* The parent drew itself, or closed the sheet (Settings is a screen). Neither: the sheet the person closed is
     still the open one, and it goes all the same — never a backdrop with nothing on it. */
  if(ok&&SHEET!==was)return true;
  NAVUP=null;
  return false;
}
/* The code closed the sheet: remember it for the screen it may be opening. */
function navSheetClosed(y){
  NAVLAST=NAVSELF?{js:NAVSELF,y:y||0}:null;
  if(NAVLAST)setTimeout(function(){NAVLAST=null},0);   // only a screen opened in the same tap counts
  NAVSELF=null;NAVPARENT=null;
}
/* go(): the entry of the screen being opened. */
function navEntry(screen,params){
  const e={screen:screen,params:params||{}};
  if(NAVLAST&&!SHEET){e.from=NAVLAST.js;NAVSY[NAVLAST.js]=NAVLAST.y;NAVLAST=null}
  return e;
}
/* The person's Back — the header's arrow, the old text link, the browser's
   back: the screen closes, and one opened from a sheet reopens that sheet.
   back() alone is the code's own step (a form saved, a flow finished): what
   the sheet was for is done, so it is not drawn again. */
function navBack(){
  if(!NAV.length)return;
  const e=NAV[NAV.length-1];
  back();
  if(e&&e.from){NAVUP=e.from;if(!navRun(e.from))NAVUP=null}
}

/* ---------- the browser's back ---------- */
let NAVPUSHED=false;      // this page has an entry of its own on top of the browser history (never one from before a reload)
function navOpen(){return NAV.length>0||!!SHEET}
let NAVHTIMER=0;
function navHistory(){
  /* Read once the tap is over: closing a sheet and opening a screen from it is
     one step, not a back followed by a forward. */
  if(NAVHTIMER)return;
  NAVHTIMER=setTimeout(function(){NAVHTIMER=0;navHistoryNow()},0);
}
/* One history entry of the app's own while anything is open over a tab's
   page. Back at the tab's page the entry is left where it is (taking it away
   would be a navigation of its own, racing whatever the person does next) and
   used again the next time something opens. The browser does not move the
   page on these steps: the app puts the scroll back itself. */
function navHistoryNow(){
  if(typeof history==='undefined'||!history.pushState)return;
  try{history.scrollRestoration='manual'}catch(e){}
  if(navOpen()&&!NAVPUSHED){try{history.pushState({oh:1},'');NAVPUSHED=true}catch(e){}}
}
/* One step back, the way the app's own controls take it. */
function navStepBack(){
  if(SHEET){sheetSoftClose();return true}
  if(typeof plansFolderShut==='function'&&plansFolderShut())return true;   // an open folder over My programs shuts first
  if(typeof planEditLeave==='function'&&planEditLeave())return true;       // a program edited and not saved asks first (ui/plan-view.js)
  if(NAV.length){navBack();return true}
  return false;
}
if(typeof window!=='undefined')window.addEventListener('popstate',function(){
  NAVPUSHED=false;                     // the browser has just taken our entry
  navStepBack();
  navHistory();                        // still something open: the next back is ours again
});
