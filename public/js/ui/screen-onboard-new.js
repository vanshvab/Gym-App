/* OVERHUMAN — the new first run (redesign T37, stage 1: the concept).

   Behind a flag: ST.settings.obNew === true. With the flag off — the default,
   and nothing in the app turns it on — the first run is exactly the one in
   ui/screen-onboard.js. Ivan says yes, then 🧩 makes it the first run.

   Which questions are asked and in what order is domain/onboard-flow.js (T36):
   obPath, obNext, obPrev, obGoalGroups, obWeekOf, obProgram, obPlan. The week is
   domain/week-build.js (T43), the stations domain/stations.js (T44). This file
   only draws them; it decides nothing.

   Every answer is written the moment it is tapped, through save(), into the
   field docs/redesign/onboarding.md § 8 gives it, so closing the app on any
   screen and opening it again lands on the same screen with the same answers.
   The body screen's typed fields are a form draft (uiFormDraft), written to the
   profile on "Show my plan". The assembled week is never stored: it is counted
   from the answers each time, the same way.

   Built from the kit (ui/kit.js): uiScreen, uiList/uiRow, uiChips, uiTiles,
   uiBtn, uiInfo. Four pieces the kit does not have yet are drawn here as small
   helpers with their own class names — obnPick (a row that is chosen), obnFold
   (a group that opens), obnStep (− n +) and obnDays (seven day toggles) — and
   are proposed to the Design Director for kit.js; nothing else is one-off.
   Texts: data/strings/onboard.js, keys through t(). */

/* The keys this file builds from an id ('obn.sp_'+id), written out once so the
   string test can see each one used (test/strings.test.js). obnT() reads them. */
const OBN_DYN=['obn.d0','obn.d1','obn.d2','obn.d3','obn.d4','obn.d5','obn.d6','obn.df0','obn.df1','obn.df2','obn.df3','obn.df4','obn.df5','obn.df6','obn.ev_10k','obn.ev_5k','obn.ev_703','obn.ev_fondo','obn.ev_full','obn.ev_half','obn.ev_im','obn.ev_oly','obn.ev_ow','obn.ev_pool','obn.ev_race','obn.ev_sprint','obn.ev_trail','obn.ev_tt','obn.fz_arms','obn.fz_back','obn.fz_chest','obn.fz_delts','obn.fz_glutes','obn.fz_legs','obn.fz_necktraps','obn.gHow','obn.gPlan','obn.gWhat','obn.g_health','obn.g_healthHow','obn.g_healthPlan','obn.g_healthSub','obn.g_healthWhat','obn.g_keep','obn.g_keepHow','obn.g_keepPlan','obn.g_keepSub','obn.g_keepWhat','obn.g_lose','obn.g_loseHow','obn.g_losePlan','obn.g_loseSub','obn.g_loseWhat','obn.g_muscle','obn.g_muscleHow','obn.g_musclePlan','obn.g_muscleSub','obn.g_muscleWhat','obn.g_perform','obn.g_performHow','obn.g_performPlan','obn.g_performSub','obn.g_performWhat','obn.g_recomp','obn.g_recompHow','obn.g_recompPlan','obn.g_recompSub','obn.g_recompWhat','obn.g_strong','obn.g_strongHow','obn.g_strongPlan','obn.g_strongSub','obn.g_strongWhat','obn.grp_body','obn.grp_health','obn.grp_perform','obn.k_easy','obn.k_full','obn.k_hard','obn.k_legs','obn.k_long','obn.k_lower','obn.k_pull','obn.k_push','obn.k_upper','obn.lvE_adv','obn.lvE_mid','obn.lvE_new','obn.lvS_adv','obn.lvS_mid','obn.lvS_new','obn.lv_adv','obn.lv_mid','obn.lv_new','obn.mz_ankles','obn.mz_hams','obn.mz_hips','obn.mz_shoulders','obn.mz_tspine','obn.nd_bday','obn.nd_height','obn.nd_sex','obn.nd_weight','obn.pr_bw3','obn.pr_db4','obn.pr_fb3','obn.pr_ppl6','obn.pr_ul4','obn.pr_yard3','obn.pr_yard4','obn.r20','obn.r30','obn.r45','obn.r60','obn.r90','obn.sn_bike','obn.sn_run','obn.sn_strength','obn.sn_swim','obn.sp_bike','obn.sp_bikeSub','obn.sp_none','obn.sp_noneSub','obn.sp_other','obn.sp_otherSub','obn.sp_run','obn.sp_runSub','obn.sp_strength','obn.sp_strengthSub','obn.sp_swim','obn.sp_swimSub','obn.sx_f','obn.sx_fSub','obn.sx_m','obn.sx_mSub','obn.sx_x','obn.sx_xSub','obn.wk_bike','obn.wk_run','obn.wk_strength','obn.wk_swim'];
function obnT(k,p){return t(k,p)}

function obnOn(){return!!(ST.settings&&ST.settings.obNew===true)}

/* ---------- reading the answers (a read never writes) ---------- */
function obnA(){
  const p=ST.profile||{}, g=p.gym||{}, w=p.week||{}, o=ST.onboard||{};
  return{sports:p.sports,goal:p.aim,level:p.level,event:p.event,place:g.place,have:g.have,
    n:w.n,mins:w.mins,free:w.free,perDay:w.perDay,focus:p.focus,mobility:p.mobility,
    sex:o.sexAns?p.sex:null,bday:p.bday||null,height:p.height||null,
    weight:p.bw&&p.bw[0]?p.bw[0].kg:null};
}
const obnAt=()=>(ST.onboard&&ST.onboard.at)||'welcome';
const obnToday=()=>typeof today==='function'?today():new Date().toISOString().slice(0,10);

/* ---------- writing them: one place, through save() ---------- */
function obnProf(k){const p=ST.profile;if(!p[k]||typeof p[k]!=='object')p[k]={};return p[k]}
function obnSet(fn){fn(ST.profile);save();render()}
function obnGo(id,dir){
  const was=obnSnap();
  onboard().at=id;save();render();window.scrollTo(0,0);
  obnMorph(was,dir||1);
  if(id==='body')setTimeout(obnBodyDraft,0);
}
function obnNext(){obnGo(obNext(obnA(),obnAt()),1)}
function obnBack(){const at=obnAt(), p=at==='auth'||at==='import'?null:obPrev(obnA(),at);obnGo(p||'welcome',-1)}

/* ---------- moving from one question to the next (Ivan, 11 Dec: "the button moves, the new one appears") ----------
   The main button is one element on every step: it never vanishes and redraws. Between steps it travels and changes
   shape — the wide "Start" shrinks into the round arrow, the arrow grows back into "Show my plan" — FLIP: where it
   was is measured before the redraw, where it is after, and the difference is played back with transform, width and
   corner radius (the bar's height and everything around it stay put, rule 9). Its label fades in once the shape has
   mostly arrived. The new step's content comes in from the side it is reached from; anything new in the bar rises in.
   One implementation, here; with reduce-motion nothing moves at all. */
const OBN_EASE='cubic-bezier(.2,.8,.2,1)', OBN_MS=420;
function obnStill(){return typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate}
function obnSnap(){
  const b=document.querySelector('.obn .obn-cta');if(!b)return null;
  const r=b.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,br:getComputedStyle(b).borderRadius};
}
function obnMorph(s,dir){
  if(obnStill())return;
  const b=document.querySelector('.obn .obn-cta');
  if(b&&s){
    const r=b.getBoundingClientRect(), br=getComputedStyle(b).borderRadius;
    if(Math.abs(r.left-s.x)>.5||Math.abs(r.width-s.w)>.5){
      /* The bar holds the button at its right edge (justify-content:flex-end), so while the width plays back the
         layout itself moves the left edge: only the right edges' difference is a move. */
      const dx=(s.x+s.w)-(r.left+r.width);
      b.animate([{transform:'translate('+dx+'px,'+(s.y-r.top)+'px)',width:s.w+'px',borderRadius:s.br,flexGrow:0},
                 {transform:'none',width:r.width+'px',borderRadius:br,flexGrow:0}],{duration:OBN_MS,easing:OBN_EASE});
      const l=b.querySelector('.obn-ctal');
      if(l)l.animate([{opacity:0},{opacity:0,offset:.4},{opacity:1}],{duration:OBN_MS,easing:'ease-out'});
    }
  }else if(b)b.animate([{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'none'}],{duration:OBN_MS,easing:OBN_EASE});
  const body=document.querySelector('.obn .k-body');
  if(body)body.animate([{opacity:0,transform:'translateX('+(dir<0?-24:24)+'px)'},{opacity:1,transform:'none'}],{duration:320,easing:OBN_EASE});
  document.querySelectorAll('.obn .k-bar>.k-btn:not(.obn-cta)').forEach(x=>
    x.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:280,delay:140,easing:OBN_EASE,fill:'backwards'}));
}
/* The main button: round with an arrow on a question, wide with its words where the words matter (start, show the
   plan). The round one is named for VoiceOver by the same words. */
function obnCta(o){
  return'<button type="button" class="k-btn primary obn-cta'+(o.wide?' wide':'')+'" aria-label="'+esc(o.label)+'" onclick="'+uiAttr(o.onclick)+'"'+(o.off?' disabled':'')+'>'+
    '<span class="obn-ctal">'+(o.wide?esc(o.label):icon('fwd',22))+'</span></button>';
}
/* "Skip" keeps a value, never a missing field: the question is marked as passed. */
function obnSkip(){const o=onboard();if(!o.skip||typeof o.skip!=='object')o.skip={};o.skip[obnAt()]=true;obnNext()}
function obnSkipAll(){const o=onboard();o.skipAll=true;o.done=true;save();render()}
/* "Start" on the plan screen makes the plan that screen shows the person's own. It decides nothing: every value is
   the one obPlan() handed the screen, through the functions the rest of the app starts things with.
     · the week: the weekdays that hold a session become the training days of My day (dayEdit, stamped);
     · the program: obProgram's id, focus and days a week, adapted to the place (fixPlan, avoid.js) and fitted to the
       minutes the card's "per session" was counted from (pr.mins, programFit) — the library's own start (progSeed) — and run as a block (startPlan, the run
       screen's "Мезоцикл"). Every zone on the card is in the plan (obnBuild), or the card did not take it;
     · the diet phase: the one on the food card (startPhase), journalled as onboarding's (phaseNote). A goal that
       was skipped decided nothing, so no phase is started for it. */
function obnStart(){
  const a=obnA(), pl=obPlan(a,obnToday()), pr=pl.program;
  if(pl.week)dayEdit().train.days=pl.week.days.map((L,d)=>L.length?d:-1).filter(d=>d>=0);
  if(pr){
    const b=obnBuild(pr.id,pr.focus,pr.per,pr.mins);
    startPlan(Object.assign({name:b.name,days:b.days,kind:'library',tpl:pr.id,focus:b.focus},b.prio?{prio:Object.assign({},b.prio,{at:stampAt()})}:{}));
  }
  if(a.goal){const r=startPhase({kind:pl.food.phase,start:obnToday()});phaseNote('onboard',r.phase,{note:'goal '+a.goal})}
  onboard().done=true;onboard().at='done';save();NAV=[];render();window.scrollTo(0,0);
}

/* ---------- the four pieces proposed for the kit ---------- */
const OBN_CK='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
const OBN_X='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
/* A row that is one of a choice: label, a line under it, and the mark at the end.
   o.on chosen · o.sq a square (pick several) · o.x the mark is a cross (struck out) */
function obnPick(o){
  return'<button type="button" class="k-row obn-pick'+(o.x?' obn-x':'')+'" aria-pressed="'+!!o.on+'" onclick="'+uiAttr(o.onclick)+'">'+
    (o.pic||'')+
    '<span class="k-main"><span class="k-label">'+esc(o.label)+'</span>'+(o.sub?'<span class="k-sub">'+esc(o.sub)+'</span>':'')+'</span>'+
    (o.end||'')+'<span class="obn-ck'+(o.sq?' sq':'')+'">'+(o.x?OBN_X:OBN_CK)+'</span></button>';
}
/* A group that opens: its name, a short count at the end, a chevron. Which one is open is a view choice
   (core/view.js, 'obn.fold'), so it survives iOS stopping the app; only the open one is drawn inside. */
function obnFold(o){
  const open=viewOf('obn.fold','')===o.id;
  return'<button type="button" class="k-row obn-fold'+(open?' open':'')+'" aria-expanded="'+open+'" onclick="obnFoldTap(\''+o.id+'\')">'+
    '<span class="k-main"><span class="k-label">'+esc(o.label)+'</span></span>'+
    (o.value?'<span class="k-value'+(o.warn?' obn-warn':'')+'">'+esc(o.value)+'</span>':'')+icon('fwd',14)+'</button>'+
    (open?'<div class="obn-foldin">'+o.html+'</div>':'');
}
function obnFoldTap(id){viewSet('obn.fold',viewOf('obn.fold','')===id?'':id);render()}
/* − n + : two 44 px buttons and the number between them. */
function obnStep(o){
  return'<span class="obn-step" role="group" aria-label="'+esc(o.label)+'">'+
    '<button type="button" class="obn-sb" aria-label="'+esc(t('obn.less'))+'" onclick="'+uiAttr(o.dec)+'"'+(o.n<=o.min?' disabled':'')+'>−</button>'+
    '<b class="obn-sn" aria-live="polite">'+fmtNum(o.n)+'</b>'+
    '<button type="button" class="obn-sb" aria-label="'+esc(t('obn.more'))+'" onclick="'+uiAttr(o.inc)+'"'+(o.n>=o.max?' disabled':'')+'>+</button></span>';
}
/* Seven days, Monday first. Free: a tick and a ring; busy: a cross and the name struck through —
   never colour alone (onboarding.md § 2). */
function obnDays(free,fn){
  return'<div class="obn-days">'+free.map(function(on,d){const nm=obnT('obn.d'+d);
    return'<button type="button" class="obn-day'+(on?' on':'')+'" aria-pressed="'+!!on+'" aria-label="'+esc(t(on?'obn.dayOn':'obn.dayOff',{d:obnT('obn.df'+d)}))+'" onclick="'+fn+'('+d+')">'+
      '<span class="obn-dm">'+(on?OBN_CK:OBN_X)+'</span><span class="obn-dn">'+esc(nm)+'</span></button>'}).join('')+'</div>';
}
/* An (i) that opens a short sheet: title, paragraphs, one button. No field: a popup takes no typing. */
function obnInfo(label,key){return uiInfo({label:t('obn.why')+': '+label,onclick:"obnNote('"+key+"')"})}
function obnNote(k){
  const N={bday:['obn.bBday','obn.bdayWhy'],height:['obn.bHeight','obn.heightWhy'],weight:['obn.bWeight','obn.weightWhy'],
    sex:['obn.bRef','obn.sexWhy'],focus:['obn.focus','obn.focusWhy'],mob:['obn.mob','obn.mobWhy']}[k];
  if(!N)return;
  sheet('<div class="k-stack obn-sheet"><h3 class="k-title">'+esc(t(N[0]))+'</h3><p>'+esc(t(N[1]))+'</p>'+
    uiBtn(t('obn.gotIt'),'closeSheet()','primary')+'</div>');
}

/* ---------- the frame every question has ---------- */
function obnFrame(o){
  const a=obnA(), path=obPath(a), i=path.indexOf(obnAt());
  const bar='<span class="obn-prog" role="img" aria-label="'+esc(t('obn.stepOf',{n:i+1,m:path.length}))+'">'+
    path.map((_,k)=>'<i'+(k<=i?' class="on"':'')+'></i>').join('')+'</span>';
  const head=i<0?'':bar+'<button type="button" class="k-btn ghost obn-skip" onclick="obnSkip()">'+esc(t('obn.skip'))+'</button>';
  return'<div class="obn">'+uiScreen({back:'obnBack()',right:head,
    title:null,body:uiTitle(esc(t(o.title)),{sub:o.sub?esc(t(o.sub)):''})+o.body,
    bar:obnCta({label:t(o.nextLabel||'obn.next'),onclick:o.nextJs||'obnNext()',wide:!!o.nextLabel,off:o.ok===false})})+'</div>';
}

/* ---------- the screens ---------- */
function viewObNew(){
  const at=obnAt();
  if(at==='auth')return'<div class="obn">'+uiBack('obnBack()')+obAuth()+'</div>';
  if(at==='import')return'<div class="obn">'+uiBack('obnBack()')+obImport()+'</div>';
  const V={welcome:obnWelcome,sports:obnSports,goal:obnGoal,level:obnLevel,event:obnEvent,place:obnPlace,week:obnWeek,body:obnBody,plan:obnPlan};
  return(V[at]||obnWelcome)();
}

function obnWelcome(){
  return'<div class="obn obn-welcome">'+uiScreen({back:false,body:
    '<div class="obn-brand">'+brandBlock()+'</div>'+uiTitle(esc(t('obn.wTitle')),{sub:esc(t('obn.wSub'))})+
    uiList([uiRow({raw:true,label:esc(t('obn.wAuth')),sub:esc(t('obn.wAuthSub')),onclick:"obnGo('auth')",chev:true}),
            uiRow({raw:true,label:esc(t('obn.wImport')),sub:esc(t('obn.wImportSub')),onclick:"obnGo('import')",chev:true})]),
    bar:uiBtn(t('obn.skipAll'),'obnSkipAll()','ghost')+obnCta({label:t('obn.start'),onclick:"obnGo('sports')",wide:true})})+'</div>';
}

const OBN_SPORTS=['strength','run','bike','swim','other'];
function obnSport(k){obnSet(function(p){
  let s=Array.isArray(p.sports)?p.sports.slice():[];
  if(k==='none')s=s[0]==='none'?[]:['none'];
  else{s=s.filter(x=>x!=='none');const i=s.indexOf(k);if(i>=0)s.splice(i,1);else s.push(k)}
  p.sports=s;
})}
function obnSports(){
  const s=obnA().sports||[];
  const rows=OBN_SPORTS.concat(['none']).map(k=>obnPick({label:obnT('obn.sp_'+k),sub:obnT('obn.sp_'+k+'Sub'),on:k==='none'?s[0]==='none':s.indexOf(k)>=0,sq:k!=='none',onclick:"obnSport('"+k+"')"}));
  return obnFrame({title:'obn.sTitle',sub:'obn.sSub',body:uiList(rows.slice(0,5))+uiList(rows.slice(5)),ok:s.length>0});
}

/* One choice leads on by itself (T37): the goal and the level of one kind. */
function obnGoalSet(g){ST.profile.aim=g;const w=ST.profile.week;if(w&&w.n)w.n=null;save();closeSheet();obnNext()}
function obnGoalInfo(g){
  sheet('<div class="k-stack obn-sheet"><h3 class="k-title">'+esc(obnT('obn.g_'+g))+'</h3>'+
    ['What','How','Plan'].map(x=>'<div class="k-stack"><span class="k-sec">'+esc(obnT('obn.g'+x))+'</span><p>'+esc(obnT('obn.g_'+g+x))+'</p></div>').join('')+
    uiBtn(t('obn.choose'),"obnGoalSet('"+g+"')",'primary')+'</div>');
}
function obnGoal(){
  const a=obnA();
  const body=obGoalGroups(a).map(g=>'<div class="k-stack">'+uiList(g.goals.map(k=>obnPick({label:obnT('obn.g_'+k),sub:obnT('obn.g_'+k+'Sub'),on:a.goal===k,
    end:uiInfo({label:obnT('obn.g_'+k),onclick:"event.stopPropagation();obnGoalInfo('"+k+"')"}),onclick:"obnGoalSet('"+k+"')"})),obnT('obn.grp_'+g.id))+'</div>').join('');
  return obnFrame({title:'obn.gTitle',sub:'obn.gSub',body:body,ok:!!a.goal});
}

function obnLevelSet(kind,v){
  const l=obnProf('level');l[kind]=v;save();
  const a=obnA(), needS=obHasS(a), needE=obEndur(a).length>0;
  if((!needS||l.strength)&&(!needE||l.endur))obnNext();else render();
}
function obnLevel(){
  const a=obnA(), l=a.level||{}, e=obEndur(a), parts=[];
  const rows=(kind,pre)=>['new','mid','adv'].map(v=>obnPick({label:obnT('obn.lv_'+v),sub:obnT('obn.'+pre+'_'+v),on:l[kind]===v,onclick:"obnLevelSet('"+kind+"','"+v+"')"}));
  if(obHasS(a))parts.push(uiList(rows('strength','lvS'),t('obn.lStrength')));
  if(e.length)parts.push(uiList(rows('endur','lvE'),t('obn.lEndur',{what:e.map(s=>obnT('obn.wk_'+s).toLowerCase()).join(', ')})));
  return obnFrame({title:'obn.lTitle',sub:'obn.lSub',body:parts.map(x=>'<div class="k-stack">'+x+'</div>').join(''),
    ok:(!obHasS(a)||!!l.strength)&&(!e.length||!!l.endur)});
}

const OBN_EV={run:['5k','10k','half','full','trail'],bike:['fondo','race','tt'],swim:['ow','pool'],tri:['sprint','oly','703','im']};
function obnEvYes(y){obnSet(p=>{p.event=y?{kind:'',date:'',at:stampAt()}:null})}
function obnEvKind(k){obnSet(p=>{p.event=Object.assign({},p.event||{},{kind:k,at:stampAt()})})}
function obnEvDate(v){ST.profile.event=Object.assign({},ST.profile.event||{},{date:v||'',at:stampAt()});save();render()}
function obnEvent(){
  const a=obnA(), e=obEndur(a), kinds=e.length>=3?OBN_EV.tri:OBN_EV[e[0]]||[], ev=a.event;
  let body=uiList([obnPick({label:t('obn.eNo'),on:ev===null,onclick:'obnEvYes(false)'}),obnPick({label:t('obn.eYes'),on:!!ev,onclick:'obnEvYes(true)'})]);
  if(ev){
    body+='<div class="k-stack"><span class="k-sec">'+esc(t('obn.eWhich'))+'</span>'+uiChips(kinds.map(k=>[k,obnT('obn.ev_'+k)]),ev.kind,'obnEvKind')+'</div>'+
      uiList(['<div class="k-row">'+dtField('obn_evd',{kind:'date',value:ev.date||'',min:obnToday(),label:t('obn.eDate'),onpick:obnEvDate})+'</div>']);
  }
  return obnFrame({title:'obn.eTitle',sub:'obn.eSub',body:body,ok:ev===null||!!(ev&&ev.kind)});
}

/* ---------- where strength is done, and what is (not) there ---------- */
function obnHave(a){return Array.isArray(a.have)?a.have:STATION_PRESET[a.place||'big']}
function obnPlaceSet(v){const g=obnProf('gym');g.place=v;g.have=STATION_PRESET[v].slice();gymFromHave(g);save();render()}
function obnSt(id){const g=obnProf('gym'),h=(Array.isArray(g.have)?g.have:STATION_PRESET[g.place||'big']).slice(),i=h.indexOf(id);
  if(i>=0)h.splice(i,1);else h.push(id);g.have=h;gymFromHave(g);save();render()}
let OBN_CAN=null;                    // available exercises, counted once per list of stations (the catalogue does not change)
function obnCan(have){
  const k=have.slice().sort().join(',');
  if(!OBN_CAN||OBN_CAN.k!==k)OBN_CAN={k:k,n:CAT.filter(ex=>stationsAvailable(ex,have)).length};
  return OBN_CAN.n;
}
function obnStation(s){const en=LANGUAGE()==='en';return{id:s.id,group:s.group,name:en?s.en:s.uk,rare:s.rare,home:s.home,
  homeOnly:s.homeOnly,hint:en?(STATION_HINT_EN[s.id]||''):s.hint}}
function obnPlace(){
  const a=obnA(), p=a.place, en=LANGUAGE()==='en';
  let body=uiList(STATION_PLACE.map(x=>obnPick({label:en?x[3]:x[1],sub:en?x[4]:x[2],on:p===x[0],onclick:"obnPlaceSet('"+x[0]+"')"})));
  if(p){
    const hv=obnHave(a), pre=STATION_PRESET[p], all=STATIONS.map(obnStation), gym=pre.length>2;
    const grp=function(items,mode){return STATION_GROUPS.map(function(g){
      const it=items.filter(s=>s.group===g[0]);if(!it.length)return'';
      const n=mode==='gone'?it.filter(s=>hv.indexOf(s.id)<0).length:it.filter(s=>hv.indexOf(s.id)>=0).length;
      return obnFold({id:mode+'-'+g[0],label:en?g[2]:g[1],value:mode==='gone'?(n?t('obn.pGone',{n:n}):t('obn.pAll')):(n?t('obn.pHasN',{n:n}):t('obn.pNone')),warn:mode==='gone'&&n>0,
        html:it.map(s=>{const off=hv.indexOf(s.id)<0;
          return obnPick({pic:stationPic(s.id),label:s.name,sub:s.hint,sq:true,x:mode==='gone',on:mode==='gone'?off:!off,onclick:"obnSt('"+s.id+"')"})}).join('')});
    }).join('')};
    const count='<span class="k-value">'+esc(t('obn.pCount',{n:obnCan(hv),m:CAT.length}))+'</span>';
    if(gym){
      body+='<div class="k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.pMissing'))+'</span>'+count+'</div><div class="k-list">'+grp(all.filter(s=>pre.indexOf(s.id)>=0),'gone')+'</div></div>';
      const rest=all.filter(s=>pre.indexOf(s.id)<0&&!s.homeOnly);
      if(rest.length)body+='<div class="k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.pExtra'))+'</span><span class="k-value">'+esc(t('obn.pOptional'))+'</span></div><div class="k-list">'+grp(rest,'have')+'</div></div>';
    }else{
      body+='<div class="k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.pHave'))+'</span>'+count+'</div><div class="k-list">'+
        grp(all.filter(s=>s.group!=='legs'&&s.group!=='upper'&&s.group!=='cardio'&&s.group!=='smith'&&(!s.rare||s.home)),'have')+'</div></div>';
    }
  }
  return obnFrame({title:'obn.pTitle',body:body,ok:!!p});
}

/* ---------- the week ---------- */
const OBN_RANGES=[20,30,45,60,90];
function obnWk(){const w=obnProf('week');if(!w.n||typeof w.n!=='object'){const c=obWeekOf(obnA());w.n=Object.assign({},c.n)}
  if(!w.mins||typeof w.mins!=='object')w.mins={};return w}
function obnN(k,d){const w=obnWk();w.n[k]=Math.max(0,Math.min(7,(w.n[k]|0)+d));save();render()}
function obnMins(k,v){const w=obnWk();w.mins[k]=+v;save();render()}
function obnFree(d){const w=obnWk(),f=Array.isArray(w.free)&&w.free.length===7?w.free.slice():[true,true,true,true,true,true,true];f[d]=!f[d];w.free=f;save();render()}
function obnPerDay(v){const w=obnWk();w.perDay=+v;save();render()}
function obnWeek(){
  const a=obnA(), c=obWeekOf(a), keys=['strength'].concat(obEndur(a)).filter(k=>k!=='strength'||obStrengthIn(a));
  const free=(Array.isArray(a.free)&&a.free.length===7?a.free:[1,1,1,1,1,1,1]).map(Boolean), nfree=free.filter(Boolean).length;
  const cards=keys.map(k=>'<div class="k-list obn-sport"><div class="k-row"><span class="k-main"><span class="k-label">'+esc(obnT('obn.wk_'+k))+'</span>'+
      '<span class="k-sub">'+esc(t('obn.perWeek'))+'</span></span>'+
      obnStep({label:obnT('obn.wk_'+k),n:c.n[k]|0,min:0,max:7,dec:"obnN('"+k+"',-1)",inc:"obnN('"+k+"',1)"})+'</div>'+
      '<div class="obn-pad">'+uiChips(OBN_RANGES.map(r=>[String(r),obnT('obn.r'+r)]),String(c.mins[k]||''),"(function(v){obnMins('"+k+"',v)})")+'</div></div>').join('');
  const total=keys.reduce((s,k)=>s+(c.n[k]|0),0);
  const body=cards+
    '<div class="k-stack"><span class="k-sec">'+esc(t('obn.kDays'))+'</span>'+obnDays(free,'obnFree')+'<span class="k-tsub">'+esc(t('obn.kFree',{n:nfree}))+'</span></div>'+
    '<div class="k-stack"><span class="k-sec">'+esc(t('obn.kPerDay'))+'</span>'+uiChips([['1','1'],['2','2'],['3','3']],String(c.perDay),'obnPerDay')+'</div>'+
    uiTiles([{label:t('obn.plWeek'),value:t('obn.plSessions',{n:total})}]);
  return obnFrame({title:'obn.kTitle',sub:'obn.kSub',body:body,ok:total>0});
}

/* ---------- the body: three typed fields, one form draft ---------- */
function obnSex(v){ST.profile.sex=v==='f'||v==='m'?v:'';onboard().sexAns=true;save();render()}
function obnBday(v){if(!v)return;
  /* A date under 16 closes the app, so it is read back first (ui/screen-age.js). */
  const keep=d=>{ST.profile.born=+d.slice(0,4);ST.profile.bday=d;phaseAgeCheck();save();if(typeof ageSync==='function')ageSync();render()};
  if(typeof ageBdayCheck==='function')ageBdayCheck(v,keep);else keep(v)}
function obnBodyDraft(){if(obnAt()==='body'&&document.getElementById('obn_h'))uiFormDraft('onboard:body','.obn')}
function obnBodyDone(then){
  const val=id=>String((document.getElementById(id)||{}).value||'').replace(',','.');
  const h=Math.round(+val('obn_h')), kg=+val('obn_w');
  if(h>=120&&h<=230)ST.profile.height=h;
  if(kg>=30&&kg<=300)addBW(Math.round(kg*10)/10);
  save();uiFormDone('onboard:body');if(then)then();else obnGo('plan');
}
/* frame: the first run's food step draws the same questions in its own frame, and does not ask again the sex its
   first screen has (ui/screen-onboard-start.js). */
function obnBody(frame){
  const a=obnA(), sx=ST.onboard&&ST.onboard.sexAns?(ST.profile.sex||'x'):null;
  const sexRows=['f','m','x'].map(v=>obnPick({label:obnT('obn.sx_'+v),sub:obnT('obn.sx_'+v+'Sub'),on:sx===v,onclick:"obnSex('"+v+"')"}));
  const lab=(k,key)=>'<span class="obn-fl"><span>'+esc(t(k))+'</span>'+obnInfo(t(k),key)+'</span>';
  const fld=(id,k,key,val,mode)=>'<label class="k-row obn-num">'+lab(k,key)+'<input id="'+id+'" type="text" inputmode="'+mode+'" autocomplete="off" aria-label="'+esc(t(k))+'" placeholder="—" value="'+esc(val==null?'':String(val))+'"></label>';
  const body=(frame&&SEX()?'':'<div class="k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.bRef'))+obnInfo(t('obn.bRef'),'sex')+'</span></div>'+uiList(sexRows)+'</div>')+
    uiList(['<div class="k-row obn-num">'+lab('obn.bBday','bday')+dtField('obn_bd',{kind:'date',value:a.bday||'',max:obnToday(),onpick:obnBday,empty:'—'})+'</div>',
            fld('obn_h','obn.bHeight','height',a.height,'numeric'),fld('obn_w','obn.bWeight','weight',a.weight,'decimal')]);
  return(frame||obnFrame)({title:'obn.bTitle',sub:'obn.bSub',body:body,nextLabel:'obn.showPlan',nextJs:'obnBodyDone()'});
}

/* ---------- the plan ---------- */
/* The plan that would start with these zones, and whether they fit it (domain/plan-prio.js prioProgram). The same
   build answers the chips, the title and Start, so none of them can say something the others do not. */
let OBN_BUILT={};
function obnBuild(id,zones,per,mins){
  const key=JSON.stringify([id,zones,per,mins||0,Object.assign({},ST.profile,{focus:0}),ST.injuries||0,ST.learn&&ST.learn.dec||0,(ST.sessions||[]).length]);
  if(!OBN_BUILT[key]){if(Object.keys(OBN_BUILT).length>80)OBN_BUILT={};OBN_BUILT[key]=prioProgram(id,zones,per,mins||0)}
  return OBN_BUILT[key];
}
/* The program this person is on with no zone picked: what a zone is laid over. */
const obnBare=per=>obProgram(Object.assign({},obnA(),{focus:[]}),per);
function obnFits(zones,per){
  const p=obnBare(per);
  return !p||!p.focusable||!zones.length?{ok:true,why:''}:obnBuild(p.id,zones,p.per,p.mins);
}
obUseFits((zones,per)=>obnFits(zones,per).ok);
/* The shortest longer session the week screen offers that holds these zones, with the plan worked out again for it; 0 when none does. */
function obnFitsAt(zones){
  const a=obnA(), c=obWeekOf(a), now=+c.mins.strength||0;
  return OBN_RANGES.filter(r=>r>now).find(r=>{
    const p=obPlan(Object.assign({},a,{focus:[],mins:Object.assign({},c.mins,{strength:r})}),obnToday()).program;
    return p&&p.focusable&&obnBuild(p.id,zones,p.per,p.mins).ok})||0;
}
/* Why these zones were not taken, in the person's own days and minutes, and what does fit, each as a tap. */
function obnNoFit(zones,per){
  const p=obnBare(per), one=zones.length<2, at=obnFitsAt(zones), top=OBN_RANGES[OBN_RANGES.indexOf(at)+1];
  if(!at)return'<p class="obn-note" role="status">'+esc(t(one?'obn.focusFitOne':'obn.focusFit'))+'</p>';
  return'<p class="obn-note" role="status">'+esc(t(one?'obn.focusMinsOne':'obn.focusMins',{n:p.per,m:p.mins}))+'</p>'+
    uiBtn(top?t(one?'obn.focusUpToOne':'obn.focusUpTo',{n:top}):t(one?'obn.focusOverOne':'obn.focusOver',{n:at}),"obnFitLonger("+at+",'"+zones.join()+"')")+
    (one?'':uiBtn(t('obn.focusKeep'),"obnFitKeep('"+zones[0]+"')"));
}
function obnFitLonger(r,zones){ST.profile.focus=zones.split(',');OBN_FWHY=null;obnMins('strength',r)}
function obnFitKeep(z){ST.profile.focus=[z];OBN_FWHY=null;save();render()}
function obnFocusTap(k){
  const pl=obPlan(obnA(),obnToday()), per=pl.program?pl.program.per:3;
  if(!k){ST.profile.focus=[];OBN_FWHY=null;save();render();return}
  const r=obFocusTap(obnA().focus,k,per);
  OBN_FWHY=r.why==='fit'?{fit:r.list.concat([k])}:r.why;ST.profile.focus=r.list;save();render();
}
let OBN_FWHY=null;                   // why the last tap on a zone did nothing: shown once, under the chips
function obnMobTap(k){ST.profile.mobility=obMobTap(obnA().mobility,k||'');save();render()}
function obnWhy(pl){
  const wk=pl.week, c=pl.cfg, out=[];
  const mixed=wk.days.some(L=>L.length>1&&L.some(s=>s.sport==='strength')&&L.some(s=>s.sport!=='strength'));
  if(mixed){out.push(t('obn.whyMixed'));out.push(t(c.goal==='perform'?'obn.whyFirstK':'obn.whyFirstS'))}
  const rest=wk.days.map((L,d)=>L.length?-1:d).filter(d=>d>=0);
  if(rest.length===1)out.push(t('obn.whyRest1',{d:obnT('obn.df'+rest[0]).replace(/^./,m=>m.toUpperCase())}));
  else if(rest.length)out.push(t('obn.whyRestN',{d:rest.map(d=>obnT('obn.df'+d)).join(', ')}));
  if(wk.days.some(L=>L.some(s=>s.sport==='strength'))&&(c.n.run||c.n.bike||c.n.swim))out.push(t('obn.whyMix'));
  return out;
}
function obnAdvice(pl){
  const wk=pl.week, c=pl.cfg, out=[], total=c.n.strength+c.n.run+c.n.bike+c.n.swim;
  if(wk.notes.some(x=>x.rule==='room'&&x.what==='trimmed'))out.push(t('obn.advTrim'));
  if(wk.notes.some(x=>x.rule==='R1'))out.push(t('obn.advOne'));
  if(wk.notes.some(x=>x.rule==='R8'))out.push(t('obn.advNoRest'));
  const lv=obStarter(obnA())?'new':weekTopLevel(c);
  if(total>WEEK_BUDGET[lv])out.push(t('obn.advBudget',{n:WEEK_BUDGET[lv]}));
  return out;
}
function obnCard(title,end,html){
  return'<div class="k-list obn-card"><div class="obn-ch"><h3>'+esc(title)+'</h3>'+(end?'<span class="k-value">'+esc(end)+'</span>':'')+'</div>'+html+'</div>';
}
function obnPlan(){
  const a=obnA(), pl=obPlan(a,obnToday()), wk=pl.week, c=pl.cfg, parts=[];
  if(wk){
    const n=[].concat.apply([],wk.days).length;
    const cal=wk.days.map(function(L,d){
      const ss=L.length?L.map(function(s,i){const r=c.mins[s.sport];
        return(i&&s.gap?'<span class="k-sub">'+esc(t('obn.plGap',{n:s.gap}))+'</span>':'')+
          '<span class="obn-sess"><b>'+esc(obnT('obn.sn_'+s.sport))+'</b><span class="k-sub">'+esc(obnT('obn.k_'+s.kind)+(r?' · '+obnT('obn.r'+r):''))+'</span>'+
          (s.key?'<em class="obn-key">'+esc(t('obn.plKey'))+'</em>':'')+'</span>'}).join('')
        :'<span class="k-sub">'+esc(t('obn.plRest'))+'</span>';
      return'<div class="k-row obn-cal"><span class="obn-cd">'+esc(obnT('obn.d'+d))+'</span><span class="obn-cs">'+ss+'</span></div>'}).join('');
    parts.push(obnCard(t('obn.plWeek'),t('obn.plSessions',{n:n}),cal+uiRow({raw:true,label:esc(t('obn.plChangeWk')),onclick:"obnGo('week')",chev:true})));
    const adv=obnAdvice(pl);
    if(adv.length)parts.push('<div class="k-stack obn-adv" role="note">'+adv.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>');
    const why=obnWhy(pl);
    if(why.length)parts.push('<div class="k-list">'+obnFold({id:'why',label:t('obn.plWhy'),value:'',html:'<div class="obn-pad k-stack">'+why.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>'})+'</div>');
  }
  const pr=pl.program;
  if(pr){
    const st=obStyleOf(pr.style,pr.level), strong=pr.style==='strength', hv=obnHave(a);
    const mn=x=>fmtNum(x/60), rng=L=>L[0]===L[1]?fmtNum(L[0]):fmtNum(L[0])+'–'+fmtNum(L[1]);
    const restT=st.rest[0]===st.rest[1]?mn(st.rest[0]):mn(st.rest[0])+'–'+mn(st.rest[1]);
    const tiles='<div class="obn-3">'+uiTiles([{label:t('obn.stReps'),value:rng(st.reps)},{label:t('obn.stRir'),value:!strong&&pr.start==='mev'?'3':rng(st.rir)},
      {label:t('obn.stRestT'),value:restT}])+'</div>';
    const kv=(strong?(st.load?[['obn.kvLoad',t('obn.vLoad',{n:Math.round(st.load*100)})]]:[]).concat([['obn.kvProg',t('obn.vWeightFirst')],['obn.kvRest',t('obn.vAsMuscle')]])
        :[['obn.kvStart',t(pr.start==='mev'?'obn.vMev':pr.start==='history'?'obn.vProg':'obn.vMid')],['obn.kvVolume',t(pr.hold?'obn.vHold':'obn.vGrow')]]
          .concat(pr.cap?[['obn.kvPerSess',t('obn.vSets',{n:pr.cap})]]:[]))
      .concat([['obn.kvEx',t('obn.vOf',{n:obnCan(hv),m:CAT.length})]]);
    let h='<div class="obn-pad k-stack"><span class="k-sec">'+esc(t(strong?'obn.stStr':'obn.stHyp'))+(strong?' · '+esc(t('obn.stMain')):'')+'</span>'+tiles+'</div>'+
      kv.map(x=>uiRow({raw:true,label:esc(t(x[0])),value:x[1]})).join('');
    if(pr.why==='nothing')h+='<p class="obn-pad obn-note">'+esc(t('obn.nothingBack'))+'</p>';
    if(pr.focusable){
      const L=pr.focus, off=k=>L.indexOf(k)<0&&(L.length>=OB_FOCUS_MAX||!!obFocusTap(L,k,pr.per).why);
      /* zones picked before, that the days or minutes chosen since cannot hold */
      const lost=(Array.isArray(a.focus)?a.focus:[]).filter(z=>OB_FOCUS.indexOf(z)>=0&&L.indexOf(z)<0), no=OBN_FWHY&&OBN_FWHY.fit||(!OBN_FWHY&&lost.length?L.concat([lost[0]]):null);
      h+='<div class="obn-pad k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.focus'))+obnInfo(t('obn.focus'),'focus')+'</span><span class="k-value">'+esc(t('obn.focusHint'))+'</span></div>'+
        '<div class="k-chips" role="group" aria-label="'+esc(t('obn.focus'))+'">'+
        '<button type="button" class="k-chip'+(L.length?'':' on')+'" aria-pressed="'+!L.length+'" onclick="obnFocusTap(\'\')">'+esc(t('obn.focusNone'))+'</button>'+
        OB_FOCUS.map(z=>'<button type="button" class="k-chip'+(L.indexOf(z)>=0?' on':'')+(off(z)?' obn-dim':'')+'" aria-pressed="'+(L.indexOf(z)>=0)+'" onclick="obnFocusTap(\''+z+'\')">'+esc(obnT('obn.fz_'+z))+'</button>').join('')+'</div>'+
        (OBN_FWHY==='max'?'<p class="obn-note" role="status">'+esc(t('obn.focusMax'))+'</p>':no&&!obnFits(no,pr.per).ok?obnNoFit(no,pr.per):'')+'</div>';
    }
    const mob=obMobList(a.mobility);
    h+='<div class="obn-pad k-stack"><div class="obn-sechead"><span class="k-sec">'+esc(t('obn.mob'))+obnInfo(t('obn.mob'),'mob')+'</span>'+
        (pl.mobility?'<span class="k-value">'+esc(t('obn.mobAfter',{n:pl.mobility.mins}))+'</span>':'')+'</div>'+
      '<div class="k-chips" role="group" aria-label="'+esc(t('obn.mob'))+'"><button type="button" class="k-chip'+(mob.length?'':' on')+'" aria-pressed="'+!mob.length+'" onclick="obnMobTap(\'\')">'+esc(t('obn.mobNone'))+'</button>'+
      OB_MOBILITY.zones.map(z=>'<button type="button" class="k-chip'+(mob.indexOf(z)>=0?' on':'')+(mob.length>=OB_MOBILITY.max&&mob.indexOf(z)<0?' obn-dim':'')+'" aria-pressed="'+(mob.indexOf(z)>=0)+'" onclick="obnMobTap(\''+z+'\')">'+esc(obnT('obn.mz_'+z))+'</button>').join('')+'</div>'+
      (pr.mobSuggest&&!mob.length?'<p class="obn-note">'+esc(t('obn.mobSuggest'))+'</p>':'')+'</div>';
    h+=uiRow({raw:true,label:esc(t('obn.progOther')),onclick:"go('lib')",chev:true})+
       uiRow({raw:true,label:esc(t('obn.progOwn')),onclick:"go('mesoNew')",chev:true})+
       uiRow({raw:true,label:esc(t('obn.progImport')),onclick:"obnGo('import')",chev:true});
    parts.push(obnCard(obnT('obn.pr_'+pr.id)+(pr.focus.length?' · '+pr.focus.map(z=>obnT('obn.fz_'+z)).join(' + '):''),t('obn.plDays',{n:pr.per}),h));
  }
  const f=pl.food, need=f.need.map(k=>obnT('obn.nd_'+k)).join(', ');
  parts.push(obnCard(t('obn.food'),DIET_KIND_N[f.phase],
    '<div class="obn-pad k-stack">'+(f.swapped?'<p>'+esc(t(f.why==='unknown'?'obn.foodMinorAsk':'obn.foodMinor'))+'</p>':f.recomp?'<p>'+esc(t('obn.foodRecomp'))+'</p>':'')+
    '<p>'+esc(f.targets?t('obn.foodReady'):t('obn.foodNeed',{what:need}))+'</p></div>'+
    (f.targets?'':uiRow({raw:true,label:esc(t('obn.foodAdd',{what:need})),onclick:"obnGo('body')",chev:true}))));
  parts.push(obnCard(t('obn.health'),'','<div class="obn-pad"><p>'+esc(t(pl.health.who?'obn.healthWho':'obn.healthDay'))+'</p></div>'));
  parts.push(uiList([uiRow({raw:true,label:esc(t('obn.injuries')),value:injuries().length||(ST.profile.limb||[]).length?t('bodyplace.count',{n:injuries().length+(ST.profile.limb||[]).length}):t('obn.injNone'),onclick:"go('myBody')",chev:true})]
    .concat(pr?[uiRow({raw:true,label:esc(t('obn.howRun')),value:t('obn.howMeso'),onclick:"go('run')",chev:true})]:[])));
  if(!wk)parts.push('<p class="obn-note">'+esc(t('obn.noPlan'))+'</p>');
  return obnFrame({title:'obn.plTitle',body:'<div class="k-stack obn-plan">'+parts.join('')+'</div>',nextLabel:'obn.start',nextJs:'obnStart()'});
}
