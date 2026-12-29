/* OVERHUMAN — the first run's first two screens (29 Dec)

   The owner, 29 Dec (voice): on the first launch the person chooses what they start with — gym, bike, run, swim and the
   rest — by swiping, so it is plain at once that the app is far more than a gym; then «Звідки ти переходиш?» brings the
   whole training history over right there, so nobody who switches loses years of workouts. Easy to skip, easy to find
   later (Settings, Import and export), and the same workout from two sources is kept once.

     'sports'  what is trained: every sport as a card in one sideways strip (the catalogue of domain/sport-modes.js),
               one or several picked. Next writes the profile's sports and turns those Sport modes on.
     'main'    with several picked: which is the main sport, the app opening on it and Sport listing it first.
     'from'    where the history comes from: one row per app whose export the importer reads today (Hevy, Strong,
               Strava's archive, Garmin's, any watch's FIT/TCX/GPX, MacroFactor, any table). A row says where the file
               is and opens the picker; the import itself is the app's one importer (ui/screen-import.js), which asks
               before it saves and joins a workout that is already here (domain/act-merge.js). What came over is shown
               by sport. Nothing here connects to a service: Garmin's and Strava's own connections are not open to us.

   Then the gym's own first screen (ui/screen-onboard-start.js, 'welcome') when the gym was picked; without it the app
   opens on Sport, on the first sport picked.

   The picks are kept in the order they were made, each card showing its place. With several, 'main' asks which is the main
   sport (a large row per pick); then that order goes into Sport (smoOrder): the main sport first, the gym where it stands.

   The picks stand in a view value while the screen is open (start.sports) and become the person's choice only on Next. */

/* The order of the strip: the four the app plans for first, then the catalogue by group. Every one has its picture
   (public/img/sport-big, held by test/sport-pictures.test.js). */
const FSP_ORDER=['gym','run','bike','swim','snow','xcski','hike','walk','climb','row','kayak','canoe','sup','yoga','pilates','martial',
  'football','basketball','volleyball','tennis','padel','squash','badminton','tabletennis','pickleball','meditate'];
const FSP_ENDUR=['run','bike','swim'];
const fspPicks=()=>String(viewOf('start.sports','')||'').split(',').filter((k,i,l)=>FSP_ORDER.indexOf(k)>=0&&l.indexOf(k)===i);
const FSP_SUB={gym:'fsp.s_gym',run:'fsp.s_run',bike:'fsp.s_bike',swim:'fsp.s_swim'};
const fspSub=k=>FSP_SUB[k]?t(FSP_SUB[k]):t(SMO_GROUP_KEY[(smoDef(k)||{}).g]||'smode.g.base');

function fspCard(k,n){
  return'<button type="button" class="fsp-card" data-k="'+k+'" aria-label="'+esc(smoName(k))+'" aria-pressed="'+(n>0)+'" onclick="fspTap(\''+k+'\',this)"'+sportAttr(k)+'>'+
    '<img src="img/sport-big/'+k+'.webp" alt="" loading="lazy" decoding="async" draggable="false">'+
    '<span class="fsp-tk" aria-hidden="true">'+(n||'')+'</span>'+
    '<span class="fsp-nm"><b>'+esc(smoName(k))+'</b><small>'+esc(fspSub(k))+'</small></span></button>';
}
/* Under the strip, only where the gym and an endurance sport stand together: one plan holding them both is what Max is
   (the owner, 29 Dec: «Показувати перевагу Макс треба»). Said once, quietly, the badge first so it never hangs off the line.
   Before the launch nothing of Pro or Max is shown (pro-hidden), so neither is this line. */
function fspFoot(){
  const L=fspPicks(), max=proShown()&&L.indexOf('gym')>=0&&L.some(k=>FSP_ENDUR.indexOf(k)>=0);
  return max?'<p class="fsp-max">'+uiPro({in:true,max:true})+'<span>'+esc(t('fsp.spMax'))+'</span></p>':'';
}
function fspSports(){
  const L=fspPicks();
  return'<div class="obn fs fsp">'+
    '<div class="fs-top"><img src="icon-180.png" width="32" height="32" alt=""><b class="fs-mark">OVERHUMAN</b>'+
      (signedIn()?'':'<button type="button" class="k-btn ghost fs-sign" onclick="obnGo(\'auth\')">'+esc(t('start.signin'))+'</button>')+'</div>'+
    '<h1 class="fs-h1">'+esc(t('fsp.spT'))+'</h1><p class="fs-sub">'+esc(t('fsp.spS'))+'</p>'+
    '<div class="fsp-strip" role="group" aria-label="'+esc(t('fsp.spA'))+'">'+FSP_ORDER.map(k=>fspCard(k,L.indexOf(k)+1)).join('')+'</div>'+
    '<div id="fsp_foot" class="fsp-foot" role="status">'+fspFoot()+'</div>'+
    '<button type="button" class="k-btn fs-go" id="fsp_go" aria-disabled="'+!L.length+'" onclick="fspNext()"><span>'+esc(t('fsp.spGo'))+'</span></button>'+
    '<button type="button" class="fsp-look" onclick="obSkipPlan()">'+esc(t('start.look'))+'</button>'+
    '<div class="fs-legal"><span>'+esc(t('start.legal'))+'</span><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('start.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('start.priv'))+'</a></div>'+
    '</div>';
}
/* A tap changes the cards and the line under the strip in place: a redraw would throw the strip back to its start. Each
   picked card carries its place in the order, 1 first. */
function fspTap(k,el){
  const L=fspPicks(), i=L.indexOf(k); if(i>=0)L.splice(i,1);else L.push(k);
  viewSet('start.sports',L.join(','));haptic('tap');
  const cards=document.querySelectorAll('.fsp-card'), f=$('#fsp_foot'), g=$('#fsp_go');
  if(!cards.length||!f||!g){render();return}
  cards.forEach(c=>{const n=L.indexOf(c.dataset.k)+1;c.setAttribute('aria-pressed',String(n>0));const b=c.querySelector('.fsp-tk');if(b)b.textContent=n||''});
  f.innerHTML=fspFoot();g.setAttribute('aria-disabled',String(!L.length));
}
/* Next: with one sport it is the main one; with several the next step asks which (the owner, 29 Dec: «треба запитувати за
   primary sport або sports»). */
function fspNext(){
  const L=fspPicks(); if(!L.length){toast(t('fsp.spOff'));haptic('warn');return}
  haptic('tap');
  if(L.length>1){obnGo('main');return}
  fspKeep();
}
/* 'main': the picks as large rows, the main one first and marked, the others numbered in their order; a tap makes a sport
   the main one. Its order is what Sport shows (smoOrder) and the sport the app opens on. */
function fspMainPick(){
  const L=fspPicks();
  return lkPage('fsp-main',lkHead("obnGo('sports',-1)")+'<h1 class="fs-h1">'+esc(t('fsp.mainT'))+'</h1><p class="fs-sub">'+esc(t('fsp.mainS'))+'</p>'+
    '<div class="fsp-mains" role="radiogroup" aria-label="'+esc(t('fsp.mainT'))+'">'+L.map((k,i)=>
      '<button type="button" class="fsp-mrow" role="radio" data-k="'+k+'" aria-checked="'+(i===0)+'" onclick="fspMain(\''+k+'\')"'+sportAttr(k)+'>'+
        '<img src="img/sport-big/'+k+'.webp" alt="" decoding="async" draggable="false">'+
        '<span class="fsp-mt"><b>'+esc(smoName(k))+'</b><small>'+esc(i?fspSub(k):t('fsp.main'))+'</small></span>'+
        '<span class="fsp-mn" aria-hidden="true">'+(i?i+1:icon('check',18))+'</span></button>').join('')+'</div>'+
    '<button type="button" class="k-btn fs-go" id="fsp_keep" onclick="fspKeep()"><span>'+esc(t('fsp.spGo'))+'</span></button>');
}
/* A sport made the main one moves to the front; the others keep their order. */
function fspMain(k){
  const L=fspPicks(), i=L.indexOf(k); if(i<=0)return;
  L.splice(i,1);L.unshift(k);viewSet('start.sports',L.join(','));haptic('tap');render();
}
/* The picks become the person's choice: the profile's sports in their order, Sport's modes in that order (the main sport
   first, the gym where it stands) and Sport opening on the main sport. */
function fspKeep(){
  const L=fspPicks(); if(!L.length)return;
  const p=ST.profile;
  p.sports=L.map(k=>k==='gym'?'strength':FSP_ENDUR.indexOf(k)>=0?k:'other').filter((k,i,l)=>l.indexOf(k)===i);
  smoOrder(L);                                // domain/sport-modes.js
  viewSet('sport.scope',L[0]);
  onboard().picked=true;save();haptic('tap');
  obnGo('from');
}

/* ---------- where the history comes from ---------- */
/* [id, the app's name or a key, its line, the picture of the kind of thing the file comes from — never the app's own mark] */
const FSP_SRC=[['hevy','Hevy','fsp.r_hevy','list'],['strong','Strong','fsp.r_strong','list'],['strava','Strava','fsp.r_strava','phone'],
  ['garmin','Garmin','look.a_garmin','watch'],['watch','','fsp.r_watchS','watch'],['mf','MacroFactor','fsp.r_mf','chart'],['oth','','fsp.r_othS','sheet']];
const fspSrcName=x=>x[0]==='watch'?t('fsp.r_watch'):x[0]==='oth'?t('look.a_oth'):x[1];
function fspSrc(k){
  const x=FSP_SRC.find(y=>y[0]===k); if(!x)return;
  const T={hevy:[t('look.h_hevy')],strong:[t('fsp.h_strong')],strava:[t('fsp.h_strava'),t('fsp.h_strava2'),t('fsp.h_twice')],
    garmin:[t('look.h_garmin'),t('look.h_garmin2')],watch:[t('fsp.h_watch'),t('fsp.h_twice')]}[k];
  const body=T?T.map(s=>lkP(esc(s))).join(''):k==='mf'?lkP(importQuote(t('imp.bookHint'),{path:IMP_MF_MENU})):lkOther();
  sheet('<div class="k-stack fsp-help"><h3 class="k-title">'+esc(fspSrcName(x))+'</h3>'+body+uiBtn(t('look.pick'),'closeSheet();importPick()','primary')+'</div>');
}
/* What this person's imports brought, by sport: gym sessions and activities, each counted once, and how many arrived
   that were here already and were joined to the one here (import-rides' claim). Reads only. */
function fspHad(){
  const live=importsLive(), ids={}; live.forEach(b=>{ids[b.id]=1});
  const S=ST.sessions.filter(s=>s.imp||s.hevy), A=(ST.activities||[]).filter(a=>a&&a.imp&&ids[a.imp]);
  const by={}; if(S.length)by.gym=S.length;
  A.forEach(a=>{const k=smoOfAct(a);by[k]=(by[k]||0)+1});
  const D=S.map(s=>s.date).concat(A.map(a=>a.date)).filter(Boolean).sort();
  const apps=live.filter(b=>b.app&&(b.sessions.length||(b.acts||[]).length)).map(b=>b.app).filter((a,i,l)=>l.indexOf(a)===i);
  const same=live.reduce((n,b)=>n+((b.claim&&b.claim.acts)||[]).length,0);
  return{n:S.length+A.length,by:by,from:D[0]||null,to:D[D.length-1]||null,apps:apps,same:same};
}
function fspSum(h){
  const K=Object.keys(h.by).sort((a,b)=>h.by[b]-h.by[a]), top=h.by[K[0]]||1;
  return'<section class="lk-hero lk-low fsp-sum"><div class="lk-cap"><b class="lk-n">'+fmtNum(h.n)+'</b><small>'+esc(fsUnit('fsp.sumN',h.n))+'</small>'+
      (h.from?'<small>'+esc(fmtShort(h.from)+' – '+fmtShort(h.to))+'</small>':'')+'</div>'+
    '<div class="fsp-bars" role="list" aria-label="'+esc(t('fsp.sumA'))+'">'+K.map(k=>'<div class="fsp-bar" role="listitem"'+sportAttr(k)+'><span>'+esc(smoName(k))+'</span>'+
      '<i><b style="width:'+Math.max(4,Math.round(h.by[k]/top*100))+'%"></b></i><span class="n">'+fmtNum(h.by[k])+'</span></div>').join('')+'</div>'+
    (h.apps.length?'<small class="fsp-from">'+esc(t('fsp.sumFrom',{apps:h.apps.join(', ')}))+'</small>':'')+
    (h.same?'<p class="fsp-same">'+icon('check',18)+'<span>'+esc(t('fsp.sumSame',{n:h.same}))+'</span></p>':'')+'</section>';
}
function fspFrom(){
  const h=fspHad(), any=h.n>0||h.same>0;
  return lkPage('fsp-from',lkHead("obnGo(fspPicks().length>1?'main':'sports',-1)")+'<h1 class="fs-h1">'+esc(t('fsp.frT'))+'</h1><p class="fs-sub">'+esc(t('fsp.frS'))+'</p>'+
    (any?fspSum(h):'')+
    '<div id="imp_msg" class="fs-gap" role="status"></div>'+
    (any&&importsLive().length?'<div class="fs-list">'+lkRow('folder',t('look.cov'),'','coverageSheet()')+'</div>':'')+
    '<div class="fs-list">'+FSP_SRC.map(x=>'<button type="button" class="fs-row lk-row lk-src" onclick="fspSrc(\''+x[0]+'\')">'+lkImg(x[3])+
      '<span class="fs-wt"><b>'+esc(fspSrcName(x))+'</b><small>'+esc(t(x[2]))+'</small></span>'+icon('fwd',18)+'</button>').join('')+'</div>'+
    '<small class="lk-safe">'+esc(t('look.hiSafe'))+'</small>'+
    '<button type="button" class="k-btn fs-go'+(any?'':' ghost')+'" id="fsp_on" onclick="fspDone()"><span>'+esc(t(any?'look.hiGo':'fsp.frNew'))+'</span></button>'+
    '<small class="lk-safe">'+esc(t('fsp.frLater',{io:t('nd.io')}))+'</small>'+
    '<input type="file" multiple id="imp_f" hidden aria-label="'+esc(t('look.pick'))+'" onchange="importPicked(this)">');
}
/* On: the gym's own first screen when the gym was picked; else the first run ends and Sport opens on the first sport. */
function fspDone(){
  const L=fspPicks(); onboard().imp=true;
  if(!L.length||L.indexOf('gym')>=0){obnGo('welcome');return}
  onboard().done=true;save();NAV=[];RUN=null;setTab('train');window.scrollTo(0,0);
}
