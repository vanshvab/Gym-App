/* OVERHUMAN — the plan screens in the first run's look.
   Import, history, all programs, a program and the plan editor, in the family of ui/screen-onboard-start.js. */
const lkHead=(back,right)=>'<div class="fs-qh"><button type="button" class="fs-back" aria-label="'+esc(t('crew.back'))+'" onclick="'+back+'">'+icon('back',22)+'</button><span class="lk-r">'+(right||'')+'</span></div>';
const lkRow=(ic,label,sub,js)=>'<button type="button" class="fs-row lk-row" onclick="'+js+'"><span class="fs-wic'+({gym:' ic-gym',food:' ic-food'}[ic]||'')+'">'+(ic==='body'?bplPart('all'):icon(ic,20))+'</span><span class="fs-wt"><b>'+esc(label)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+icon('fwd',18)+'</button>';
/* in the first run the page is the whole screen; elsewhere the app's own bars stand around it */
const lkPage=(cls,h)=>'<div class="'+(onboardStep()?'obn ':'')+'fs lk '+cls+'">'+h+'</div>';
/* The mannequin stands only where it answers "which muscle": the zone tiles and the exercise rows (Ivan, 23 Dec: it was on
   every changed screen). Elsewhere a block shows what the screen does: files, a week, a day's number. */
const LK_UP='<svg class="ln" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.25V4M7.25 8.75 12 4l4.75 4.75M4 14.5v2.25A3.25 3.25 0 0 0 7.25 20h9.5A3.25 3.25 0 0 0 20 16.75V14.5"/></svg>';
const lkPick=js=>'<button type="button" class="k-btn fs-go" onclick="'+js+'">'+LK_UP+'<span>'+esc(t('look.pick'))+'</span></button>';
const lkImg=n=>'<img src="img/import/'+n+'.webp" alt="" draggable="false">';
const lkFan=()=>'<div class="lk-fan" aria-hidden="true">'+['phone','table','doc'].map(n=>'<img class="'+n+'" src="img/import/'+n+'.webp" alt="" draggable="false">').join('')+'</div>';
const lkChips=L=>'<div class="lk-chips">'+L.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
/* legs are looked at from the hips down: a day of legs, or a leg muscle, shows the lower half of the figure */
const LK_LEGS=['quads','hams','glutes','calves','adductors'];
const lkBody=(w,side,low,how)=>'<span class="lk-fig'+(low?' low':'')+'" aria-hidden="true">'+fsFig(w,side,SEX()||'m',low?'small':how)+'</span>';
/* A muscle is looked at from near: the part of the body its picture shows, [left, top, width] in the figure's units, square.
   Of a pair on the arms, one. (Ivan, 23 Dec, of whole small figures: «Можна ж масштабувати виділені зони») */
const LK_NEAR={neck:[352,96,320],neckflex:[352,96,320],traps:[347,100,330],chest:[347,120,330],back:[347,120,330],erectors:[347,150,330],cuff:[347,110,330],
  fdelt:[347,110,330],sdelt:[347,110,330],rdelt:[347,110,330],biceps:[337,130,350],triceps:[337,130,350],forearm:[332,160,360],
  abs:[347,140,330],obliques:[347,140,330],glutes:[402,366,220],abduct:[402,356,220],quads:[393,500,238],adduct:[393,492,238],hams:[393,532,238],calves:[393,694,238],tibialis:[393,694,238]};
const LK_BACK=['triceps','calves','erectors','cuff','abduct','glutes','hams'];   /* seen from behind */
const lkMusFig=mus=>{const w={},z=LK_NEAR[mus[0]];mus.forEach(k=>w[k]=2);
  /* the light sheet ends below the hips, so a leg comes from the full one */
  return'<span class="lk-fig near" aria-hidden="true">'+fsFig(w,LK_BACK.indexOf(mus[0])>=0?'b':fsSide(w),SEX()||'m',z[1]>=450?'full':'lite',z)+'</span>'};

/* a plan left half built, where a plan is started; it is deleted in the editor, which asks first */
function lkUnfin(){
  const mb=(ST.planDraft||{}).mb;if(!mb)return'';
  const D=mb.days||[];return lkRow('clipboardPlus',mb.name||t('look.my'),t('look.unfin',{d:t('start.nd',{n:D.length}),e:t('start.mv',{n:sum(D.map(d=>(d.slots||[]).length))})}),"mbResume()&&go('mesoNew')");
}
function lkImport(){
  const first=!!onboardStep();
  return lkPage('',lkHead('navBack()')+'<h1 class="fs-h1">'+esc(t('look.imT'))+'</h1><p class="fs-sub">'+esc(t('look.imS'))+'</p>'+
    (PIMP&&PIMP.read?piReadHtml():'<section class="lk-hero lk-im">'+lkFan()+
      '<div class="lk-cap"><b class="fs-t">'+esc(t('look.imH'))+'</b><small>'+esc(t('look.imP'))+'</small></div>'+lkPick('piPickFile()')+
      lkChips([t('look.imShot'),'PDF','Excel, CSV'])+'</section>'+
      '<div class="lk-paste"><textarea id="pi_in" rows="1" aria-label="'+esc(t('look.paste'))+'" placeholder="'+esc(t('look.paste'))+'" oninput="piSense(this.value)"></textarea><button type="button" class="pipbtn" id="pi_go" onclick="piPasteOrRead()">'+esc(t('look.pasteGo'))+'</button></div><span id="pi_kind" class="pikind" aria-live="polite"></span>')+
    '<div class="fs-list">'+(first?lkUnfin()+lkRow('edit',t('start.scratch'),t('start.scratchS'),'mbQuick()'):'')+
      lkRow('clock',t('look.hiT'),'Hevy, Strong, Garmin',first?'fsHist()':'importFilesSheet()')+lkRow('download',t('look.bak'),t('look.bakS'),'importSheet()')+'</div>'+
    '<input type="file" id="pi_file" hidden aria-label="'+esc(t('look.pick'))+'" accept="image/*,.pdf,.xlsx,.xls,.xlsm,.ods,.numbers,.csv,.tsv,.txt,.md,text/plain,text/csv,application/pdf" multiple onchange="piFile(this)">');
}

/* One screen for the history (it was a screen and a sheet over it): the files are chosen on it, and how an app exports
   them is one tap away. In the first run it is a step (onboard().at 'import'); elsewhere a route of its own, histImport. */
/* keys read by a name put together (obnT), written out so the strings test sees them used */
const LK_DYN=['look.hiK1','look.hiK2','look.hiK3','look.hiK4','look.a_hevy','look.a_garmin','look.a_mf','look.a_othS','look.go_bulk','look.go_cut','look.go_maintain'];
const LK_SRC=[['Hevy','a_hevy','hevy','list'],['Garmin','a_garmin','garmin','watch'],['MacroFactor','a_mf','mf','chart'],['','a_othS','oth','sheet']]   // the last: a picture of the kind of thing the file comes from, never the app's own mark;
function lkHist(){
  const first=!!onboardStep(), S=ST.sessions.filter(s=>s.imp||s.hevy), n=S.length, last=lastImport('workouts'), maps=ST.importMaps||[];
  const pick=lkPick('importPick()');
  const D=S.map(s=>s.date).sort();
  const hero=n?'<section class="lk-hero lk-low"><div class="lk-cap"><b class="lk-n">'+fmtNum(n)+'</b><small>'+esc(fsUnit('look.hiN',n))+'</small><small>'+esc(fmtShort(D[0])+' – '+fmtShort(D[n-1]))+'</small></div>'+
      (first?'<button type="button" class="k-btn fs-go" onclick="obSet(\'imp\')"><span>'+esc(t('look.hiGo'))+'</span></button>':pick)+'</section>'
    :'<section class="lk-hero lk-low"><div class="lk-kinds">'+[['dumbbell','hiK1'],['scale','hiK2'],['tape','hiK3'],['food','hiK4']].map(x=>'<span>'+lkImg(x[0])+esc(obnT('look.'+x[1]))+'</span>').join('')+'</div>'+pick+
      '<small class="lk-safe">'+esc(t('look.hiSafe'))+'</small></section>';
  const rows=(n&&first?lkRow('plus',t('look.hiMore'),t('look.hiMoreS'),'importPick()'):'')+
    (last?lkRow('repeat',t('look.hiRe'),t('look.hiReS'),'obRedoImport()')+lkRow('undo',t('look.hiUn'),t('look.hiUnS'),'obUndoImport()'):'')+
    (importsLive().length?lkRow('folder',t('look.cov'),'','coverageSheet()'):'');
  return lkPage('',lkHead(first?'fsHistBack()':'navBack()')+'<h1 class="fs-h1">'+esc(t('look.hiT'))+'</h1><p class="fs-sub">'+esc(t('look.hiS'))+'</p>'+hero+
    '<div id="imp_msg" class="fs-gap" role="status"></div>'+
    (rows?'<div class="fs-list">'+rows+'</div>':'')+
    '<h2 class="fs-h2">'+esc(t('look.hiW'))+'</h2><div class="fs-list">'+LK_SRC.map(x=>'<button type="button" class="fs-row lk-row lk-src" onclick="lkSrc(\''+x[2]+'\')">'+lkImg(x[3])+'<span class="fs-wt"><b>'+esc(x[0]||t('look.a_oth'))+'</b><small>'+esc(obnT('look.'+x[1]))+'</small></span>'+icon('fwd',18)+'</button>').join('')+'</div>'+
    (maps.length?'<h2 class="fs-h2">'+esc(t('look.known'))+'</h2><div class="fs-list">'+maps.map((m,i)=>'<div class="fs-row lk-row"><span class="fs-wt"><b>'+esc(m.app)+'</b></span><button type="button" class="btn sm ghost" onclick="importForget('+i+')">'+esc(t('look.forget'))+'</button></div>').join('')+'</div>':'')+
    '<input type="file" multiple id="imp_f" hidden aria-label="'+esc(t('look.pick'))+'" onchange="importPicked(this)">');
}
const lkP=h=>'<p class="sm">'+h+'</p>';
/* Another app: a heading for each kind of file, a short line for each thing to know (Ivan's reviewer, 24 Dec: one long text was hard to read). */
const lkSec=(title,lines)=>'<section class="k-group"><h4 class="k-sec">'+esc(title)+'</h4><ul class="lk-pts">'+lines.map(x=>'<li>'+x+'</li>').join('')+'</ul></section>';
const lkOther=()=>uiStack(
  lkSec('TrainingPeaks',[importQuote(t('imp.tpWhere'),{path:IMP_TP_MENU}),esc(t('imp.tpBoth')),esc(t('imp.tpTwice')),esc(t('imp.tpYear'))]),
  lkSec('Strava',[esc(t('look.h_strava'))]),
  lkSec(t('imp.hDone'),[esc(t('imp.hDoneF')),esc(t('imp.hDoneN'))]),
  lkSec(t('imp.hPlan'),[esc(t('imp.hPlanF')),esc(t('imp.hPlanW'))]),
  lkSec(t('imp.hTable'),[esc(t('look.h_csv'))]),
  lkSec(t('imp.hRest'),[esc(t('imp.anyHint'))]));
function lkSrc(k){
  const T={hevy:lkP(esc(t('look.h_hevy'))),garmin:lkP(esc(t('look.h_garmin')))+lkP(esc(t('look.h_garmin2'))),mf:lkP(importQuote(t('imp.bookHint'),{path:IMP_MF_MENU})),
    oth:lkOther()};
  sheet('<h3>'+esc((LK_SRC.find(x=>x[2]===k)||[])[0]||t('look.a_oth'))+'</h3>'+T[k]);
}

const lkDays=(cur,fn,any)=>'<div class="lk-days" role="group" aria-label="'+esc(t('look.liDays'))+'">'+(any?'<button type="button" class="any" aria-pressed="'+!cur+'" onclick="LIBDAYS=0;render()">'+esc(t('look.any'))+'</button>':'')+
  [2,3,4,5,6].map(n=>'<button type="button" aria-pressed="'+(cur===n)+'" onclick="'+fn+'('+n+')">'+n+'</button>').join('')+'</div>';
const lkFreq=r=>{const f=['chest','back','quads','hams','sdelt','biceps','triceps','calves'].map(k=>r.freq[k]&&r.freq[k][1]).filter(Boolean),lo=Math.min(...f),hi=Math.max(...f);
  return t(r.dropped&&r.dropped.length?'look.fqRest':'look.fqAll',{n:lo===hi?lo:lo+'–'+hi})};
const lkFreqS=r=>{const f=['chest','back','quads','hams','sdelt','biceps','triceps','calves'].map(k=>r.freq[k]&&r.freq[k][1]).filter(Boolean),lo=Math.min(...f),hi=Math.max(...f);
  return t(r.dropped&&r.dropped.length?'look.fqRestS':'look.fqAllS',{n:lo===hi?lo:lo+'–'+hi})};
/* a focus, in the first run's own name for a program where it has one */
const lkName=id=>FS_DYN.indexOf('start.n_'+id)>=0?obnT('start.n_'+id):programName(id,null);
const lkI=(label,js)=>uiInfo({label,onclick:js});
/* A program is a row of the app's own list (Ivan, 28 Dec: the big cards with big violet squares stood out of the app and
   their names said nothing). The name, one plain line of what the days hold, the days, minutes and how often each muscle
   comes, and the week as a small strip: violet marks the training days, nothing else is coloured. */
const lkMiniWeek=n=>{const now=fsNow(),wd=obRunWeek(n,now);
  return'<span class="lk-mw" aria-hidden="true">'+[0,1,2,3,4,5,6].map(i=>'<i'+(wd.indexOf((now+i)%7)>=0?' class="on"':'')+'></i>').join('')+'</span>'};
/* What each kind of day trains, drawn on our own mannequin: front and back, the day's target muscles lit, the helpers pale.
   A beginner reads "push / pull / legs" off three small figures without knowing the words (Ivan, 28 Dec). Days of one
   kind (Upper A, Upper B) are one figure, in the order the week first meets them. */
function lkDayKinds(p,days){
  const seen=[],kinds=[];
  days.forEach(d=>{const k=dayBare(d.name).replace(/\s+[A-Z]$/,'');let i=seen.indexOf(k);if(i<0){seen.push(k);kinds.push({w:{}});i=kinds.length-1}
    d.slots.forEach(s=>{const e=exById(s.exId)||{};(e.sec||[]).forEach(m=>{if(!kinds[i].w[m])kinds[i].w[m]=1});(e.pri||[]).forEach(m=>kinds[i].w[m]=2)})});
  const names=t('look.dk_'+p.id).split('|');
  return'<span class="lk-dks" role="list">'+kinds.map((k,i)=>'<span class="lk-dk" role="listitem"><span class="lk-dkf" aria-hidden="true">'+bplBody('f',lkW(k.w),SEX()||'m','fs-fig','small')+bplBody('b',lkW(k.w),SEX()||'m','fs-fig','small')+'</span><small>'+esc(names[i]||'')+'</small></span>').join('')+'</span>';
}
const lkW=w=>{const v={};Object.keys(w).forEach(k=>v[k]=w[k]===2?1:.12);return v};
function lkCard(p){
  const r=programPlan(p.id,null,progPer(p));
  return'<button type="button" class="k-row lk-pr" onclick="libPick(\''+p.id+'\')"><span class="k-main"><span class="k-label">'+esc(lkName(p.id))+'</span>'+
    '<span class="k-sub lk-what">'+esc(t('look.in_'+p.id))+'</span>'+lkDayKinds(p,r.days)+
    '<span class="lk-meta"><span class="k-sub">'+esc(t('start.nd',{n:r.n})+' · '+t('time.min',{n:timeRange(r.days)})+' · '+lkFreqS(r))+'</span>'+lkMiniWeek(r.n)+'</span></span>'+icon('fwd',14)+'</button>';
}
/* The focus programs, one tile a zone, in a strip near the top: a filter to swipe (Ivan's list of zones). */
const lkFocus=(tile)=>'<div class="lk-foc" id="libfocus" role="group" aria-label="'+esc(t('look.liFoc'))+'">'+Object.keys(FOCUS).map(tile).join('')+'</div>';
function lkLib(){
  const n=LIBDAYS, S=PROGRAMS.find(x=>x.spec), srt=(a,b)=>n?((b.per===n)-(a.per===n)):0, L=h=>PROGRAMS.filter(x=>!x.spec&&!!x.home===h).sort(srt), fper=progPer(S), first=!!onboardStep();
  return lkPage('',lkHead('navBack()')+'<h1 class="fs-h1">'+esc(t('look.liT'))+'</h1>'+
    '<button type="button" class="fs-row adv lk-row" id="libplan" onclick="lkPlan()"><span class="fs-wic">'+icon('clipboardPlus',22)+'</span><span class="fs-wt"><b>'+esc(t('look.meT'))+'</b><small>'+esc(t('look.meS'))+'</small></span>'+icon('fwd',18)+'</button>'+
    '<div class="lk-dayl"><span>'+esc(t('look.liDays'))+'</span>'+lkDays(n,'libDays',true)+'</div>'+
    '<div class="k-sec">'+esc(t('look.liFoc'))+'</div>'+lkFocus(k=>{const f=focusFreq(k,programPlan(S.id,k,fper).days);
      return'<button type="button" onclick="libPick(\''+S.id+'\',\''+k+'\')">'+lkMusFig(FOCUS[k].mus)+'<span class="fs-wt"><b>'+esc(tr(FOCUS[k].n))+'</b><small>'+esc(t('look.foc',{n:f.lo}))+'</small></span></button>'})+
    uiList(L(false).map(lkCard),t('look.liGym'))+uiList(L(true).map(lkCard),t('look.liHome'))+
    /* in the first run a plan from nothing stands on the import screen, once */
    (first?'':'<div class="fs-list">'+lkRow('edit',t('look.scr'),t('look.scrS'),'mbQuick()')+'</div>'));
}

let LK_OPEN=0;
function lkProgram(P){
  const focus=P.spec?PFOCUS:null, per=progPer(P), TM=viewOf('libMin',0), plan=programPlan(P.id,focus,per), fit=programFit(plan.days,TM), days=fit.days, ff=focus?focusFreq(focus,days):null;
  const sets=d=>sum(d.slots.map(s=>s.sets));
  const pm=by=>'<button type="button" aria-label="'+esc(by<0?t('start.less'):t('start.more'))+'"'+(plan.n+by<2||plan.n+by>6?' disabled':'')+' onclick="progDays('+(plan.n+by)+')">'+icon(by<0?'minus':'plus',20)+'</button>';
  return lkPage('fs-q',lkHead('libBack()')+
    '<section class="lk-hero lk-top"><span class="fs-days"><span class="fs-pm">'+pm(-1)+'<b class="fs-n">'+plan.n+'</b>'+pm(1)+'</span><small>'+esc(fsUnit('start.perWk',plan.n))+'</small></span>'+
      '<div class="lk-cap"><h1 class="fs-t">'+esc(focus?tr(FOCUS[focus].n):lkName(P.id))+'</h1><span class="lk-fq"><small>'+(focus?ff.text:esc(lkFreq(plan)))+'</small>'+lkI(t('look.why'),"lkWhy('"+P.id+"')")+'</span></div>'+fsWeek({per:plan.n})+'</section>'+
    (focus?lkFocus(k=>'<button type="button" aria-pressed="'+(k===PFOCUS)+'" onclick="PFOCUS=\''+k+'\';render()">'+lkMusFig(FOCUS[k].mus)+'<span class="fs-wt"><b>'+esc(tr(FOCUS[k].n))+'</b></span></button>')+progFocusNote(focus,ff):'')+
    '<section class="lk-tm"><div class="lk-tmh"><h2 class="fs-qt">'+esc(t('look.minH'))+'</h2>'+lkI(t('look.minT'),"sheet('<h3>'+esc(t('look.minT'))+'</h3>'+lkP(esc(lkMinText())))")+'</div>'+
      '<div class="lk-time" id="lkmin" role="group" aria-label="'+esc(t('time.title'))+'">'+[0].concat(TIME_CHOICES).map(m=>'<button type="button" aria-label="'+esc(m?t('time.min',{n:m}):t('time.none'))+'" aria-pressed="'+(m===TM)+'" onclick="progMin('+m+')">'+'<b>'+(m||'∞')+'</b><small>'+esc(m?t('start.min'):t('look.free'))+'</small>'+'</button>').join('')+'</div></section>'+
    rebuildNote(plan)+timeFitNote(fit,TM)+(P.cover?'<p class="fs-gap">'+P.cover+'</p>':'')+
    '<div class="lk-week">'+days.map((d,i)=>{const on=LK_OPEN===i;
      return'<section class="lk-day'+(on?' on':'')+'"><button type="button" class="lk-dh" aria-expanded="'+on+'" onclick="LK_OPEN='+(on?-1:i)+';render()"><span class="fs-wt"><b>'+esc(tr(dayBare(d.name)))+'</b><small>'+esc(t('start.sets',{n:sets(d)})+' · '+t('time.dayLine',{n:Math.round(fit.minutes[i])}))+'</small></span>'+icon(on?'up':'down',18)+'</button>'+
        (on?d.slots.map((s,i)=>'<button type="button" class="lk-ex" onclick="go(\'ex\',{id:\''+s.exId+'\'})">'+exPic(exById(s.exId),60,{fig:1})+'<span class="lk-exb"><b class="lk-ext">'+esc(exTitle(s.exId))+'</b><span class="lk-exv"><span><b>'+s.sets+'</b>'+esc(fsUnit('start.sets',s.sets))+'</span><span><b>'+s.repLow+'–'+s.repHigh+'</b>'+esc(t('look.repR',{a:s.repLow,n:s.repHigh}).replace(s.repLow+'–'+s.repHigh,'').trim())+'</span></span></span>'+'</button>').join(''):'')+'</section>'}).join('')+'</div>'+
    '<div class="lk-vol">'+progVolume(days,focus)+'</div>'+
    '<div class="fs-foot fs-stick lk-foot k-bar"><button type="button" class="k-btn fs-go" onclick="startProgram(\''+P.id+'\')">'+esc(t('look.prGo'))+'</button><button type="button" class="k-btn ghost" onclick="editProgram(\''+P.id+'\')">'+esc(t('look.prEd'))+'</button></div>');
}
/* The minutes strip shows the chosen length: a screen opened again with 90 chosen opened on "No limit", 90 past the edge. */
function lkMinIn(){
  const s=document.getElementById('lkmin'),on=s&&s.querySelector('[aria-pressed="true"]');if(!on)return;
  const l=on.offsetLeft-s.offsetLeft;if(l<s.scrollLeft||l+on.offsetWidth>s.scrollLeft+s.clientWidth)s.scrollLeft=l-(s.clientWidth-on.offsetWidth)/2;
}
function lkMinText(){const P=progById((NAV[NAV.length-1].params||{}).id);if(!P)return t('time.hint');
  const sc=programFit(programPlan(P.id,P.spec?PFOCUS:null,progPer(P)).days,viewOf('libMin',0)).scale;return(sc.ok?t('time.tuned',{n:sc.n,x:fmtFix(sc.scale,2)})+' ':'')+t('time.hint')}
function lkWhy(id){const P=progById(id);sheet('<h3>'+esc(t('look.why'))+'</h3>'+lkP(P.who)+lkP(progWhy(P,programPlan(P.id,P.spec?PFOCUS:null,progPer(P)))))}

function lkEditor(){
  if(!MB&&!mbResume())newBuilder();
  mbKeep();
  const all=[].concat(...MB.days.map(d=>d.slots)), pv=prioOf(MB), own=!MB.tpl&&!MB.src;   // a plan from nothing: its goal was not asked on the way
  return lkPage('fs-q',lkHead('mbLater()','<button type="button" class="fs-back lk-del" aria-label="'+esc(t('look.del'))+'" onclick="mbDiscardSheet()">'+icon('trash',20)+'</button>')+
    '<section class="lk-hero lk-ed"><div class="lk-cap"><input type="text" id="mb_name" class="fs-t" aria-label="'+esc(t('look.name'))+'" value="'+esc(MB.name)+'" placeholder="'+esc(t('look.my'))+'" oninput="MB.name=this.value"><small>'+esc(lkSum(MB.days))+'</small>'+(MB.src?'<small>'+esc(t('look.src',{n:tr(MB.src)}))+'</small>':'')+'</div></section>'+
    '<div class="lk-dayl"><span>'+esc(t('look.liDays'))+'</span>'+lkDays(MB.days.length,'mbDays')+'</div>'+
    fixesNote(MB.fixes)+(MB.rb?rebuildNote(MB.rb):'')+
    (own||all.length?'<div class="fs-list">'+(all.length?lkRow('target',t('prio.title'),pv.length?prioNames(pv):t('prio.none'),"go('planPrio',{id:''})"):'')+
      (own?lkRow('food',t('look.goT'),ST.profile.goal?DIET_KIND_N[dietKind(ST.profile.goal)]:t('look.goNo'),'mbGoalSheet()'):'')+'</div>':'')+
    MB.days.map((d,di)=>'<section class="lk-day on"><div class="lk-dh"><input type="text" aria-label="'+esc(t('a11y.dayName'))+'" value="'+esc(d.name)+'" oninput="MB.days['+di+'].name=this.value">'+delBtn(t('look.dDay'),t('look.dDayS'),()=>{MB.days.splice(di,1);render()})+'</div>'+
      d.slots.map((s,si)=>lkSlot(s,di,si)).join('')+
      '<button type="button" class="lk-add" onclick="pickExercise(function(id){mbAdd('+di+',id)})">'+icon('plus',20)+esc(t('look.add'))+'</button></section>').join('')+
    '<button type="button" class="lk-add out" onclick="mbDayAdd()">'+icon('plus',20)+esc(t('look.addDay'))+'</button>'+
    '<div id="mb_derived" class="lk-vol">'+mbDerivedHtml()+'</div>'+
    /* with nothing in the plan yet the button waits at the end of the page, off the rows that fill it */
    '<div class="fs-foot'+(all.length?' fs-stick':'')+'"><button type="button" class="k-btn fs-go" onclick="mbNext()">'+esc(t('look.next'))+'</button></div>');
}
const lkSum=days=>{const D=days.filter(d=>d.slots.length), e=sum(D.map(d=>d.slots.length)), s=sum(D.map(d=>sum(d.slots.map(x=>+x.sets||0))));return t('look.sum',{d:t('start.nd',{n:days.length}),e:t('start.mv',{n:e}),s:t('start.sets',{n:s})})};
/* a hold is planned in seconds and cardio in minutes, not in reps */
function lkSlot(s,di,si){
  const at='MB.days['+di+'].slots['+si+']', e=exById(s.exId), rr=repRange(e), tk=exTrack(e), ts=trackSlot(tk), min=tk==='dist';
  if(ts&&!s.sec)s.sec=ts.sec;
  const box=(lab,k,v,lo,hi,set)=>'<input class="lk-nb" type="number" inputmode="numeric" aria-label="'+esc(lab+': '+exTitle(s.exId))+'" min="'+lo+'" max="'+hi+'" value="'+v+'" oninput="'+at+'.'+k+'='+(set||'clamp(+this.value||1,'+lo+','+hi+')')+'"'+(k==='sets'?' onchange="this.value='+at+'.sets;mbDerived()"':' onchange="mbKeep()"')+'>';
  return'<div class="lk-edx"><button type="button" class="lk-edn" onclick="go(\'ex\',{id:\''+s.exId+'\'})">'+exPic(e,60,{fig:1})+'<span class="lk-ext">'+esc(exTitle(s.exId))+'</span>'+'</button><div class="lk-nums"><span class="lk-f"><small>'+esc(t('look.sets'))+'</small><span>'+box(t('look.sets'),'sets',s.sets,1,8)+'</span></span><span class="lk-f"><small>'+esc(t(min?'look.mins':tk==='time'?'look.sec':'look.reps'))+'</small><span>'+
    (min||tk==='time'?box(t(min?'look.mins':'look.sec'),'sec',min?Math.round((s.sec||0)/60):s.sec||0,1,min?300:600,'clamp(+this.value||1,1,'+(min?300:600)+')*'+(min?60:1))
      :box(t('look.lo'),'repLow',s.repLow||rr[0],1,30)+'<i>–</i>'+box(t('look.hi'),'repHigh',s.repHigh||rr[1],1,50))+'</span></span>'+
    '<span class="grow"></span><button type="button" class="lk-x" aria-label="'+esc(t('look.swap'))+'" onclick="mbSwap('+di+','+si+')">'+icon('repeat',18)+'</button>'+delBtn(t('look.dEx'),t('look.dExS'),()=>{MB.days[di].slots.splice(si,1);render()})+'</div></div>';
}
function mbDayAdd(){MB.days.push({name:t('look.addDay')+' '+(MB.days.length+1),slots:[]});render()}

/* ---------- "How do you want to train?" for every plan: the first run's own three cards, the name, the weeks ---------- */
function lkRun(){
  const P=RUN, meso=P.run!=='plain', myo=P.myo===true, n=planWeeks(P), first=!!onboardStep(), all=[].concat(...P.days.map(d=>d.slots)), can=all.some(s=>!s.tech&&obMyoSlot(s));
  /* own weeks and RIR belong to the mesocycle: right under its card */
  const tune=(meso?'<div class="fs-list">'+'<button type="button" class="fs-row lk-row" id="runtune" aria-expanded="'+!!P.tune+'" onclick="RUN.tune=!RUN.tune;runKeep();render()"><span class="fs-wic">'+icon('sliders',20)+'</span><span class="fs-wt"><b>'+esc(t('look.weeks'))+'</b><small id="run_msub">'+esc(lkWeeks())+'</small></span>'+icon(P.tune?'up':'down',18)+'</button></div>'+(P.tune?'<div class="lk-vol">'+runTuneHtml()+'</div>':''):'');
  return lkPage('fs-q fs-tune',lkHead('runBack()')+
    '<section class="lk-hero lk-ed lk-run"><div class="lk-cap"><input type="text" id="run_name" class="fs-t" aria-label="'+esc(t('look.name'))+'" value="'+esc(P.name)+'" placeholder="'+esc(t('look.my'))+'" oninput="RUN.name=this.value" onchange="runKeep()"><small>'+esc(lkSum(P.days))+'</small></div></section>'+
    '<h1 class="fs-h2">'+esc(t('start.how'))+'</h1>'+fsWays({meso,myo,n,flip:'lkFlip',info:'lkInfo',myoOff:!can,tune})+
    '<div class="fs-foot fs-stick lk-foot k-bar"><button type="button" class="k-btn fs-go" id="rungo" onclick="runStart()">'+esc(t('look.start'))+'</button>'+
      (first?'<button type="button" class="k-btn ghost" onclick="obSkipPlan()">'+esc(t('start.look'))+'</button>':P.onto?'':'<button type="button" class="k-btn ghost" id="runlater" onclick="runStartNow(true)">'+esc(t('look.later'))+'</button>')+'</div>');
}
const lkWeeks=()=>t('look.weeksV',{n:planWeeks(RUN),a:RUN.startRIR,b:RUN.endRIR});
function lkFlip(k){
  if(k==='reg'){RUN.run='plain';RUN.myo=false}else if(k==='meso')RUN.run=RUN.run==='plain'?'meso':'plain';else RUN.myo=!RUN.myo;
  haptic('tap');runKeep();render();
}
const lkInfo=k=>k==='myo'?fsInfo(k,planWeeks(RUN)):sheet('<h3>'+esc(t('start.'+k))+'</h3>'+runWhat(k==='meso'));

/* ---------- "Build me a plan" outside the first run: the same questions, then the exact step ----------
   Two of the three: the place there is the equipment of the profile, which the exact step opens; asking it here would
   write a place's list over the one the person has set. The answers are the draft's own (ST.draftIn), as they were. */
let LK_LIB=null;
function lkPlan(){
  if(!onboardStep()){go('planAsk',{at:'goal'});window.scrollTo(0,0);return}
  LK_LIB=window.scrollY;NAV=[];obnGo('goal');
}
function lkPlanSet(k,v){if(draftState()[k]===v)return;const s=draftEdit();s[k]=v;s.res=null;s.at=stampAt();save()}
const LK_DRAFT={muscle:'bulk',lose:'cut'};
/* what the first run was already told, handed to the exact step */
function lkSeed(){
  const a=fsA();
  if(ST.profile.aim)lkPlanSet('goal',LK_DRAFT[ST.profile.aim]||'maintain');
  lkPlanSet('days',(a.n&&a.n.strength)||fsAdv());
  if(!ST.draftIn||!ST.draftIn.at)lkPlanSet('min',fsMin());
}
const lkBar=(on,of)=>'<div class="fs-qh"><button type="button" class="fs-back" aria-label="'+esc(t('crew.back'))+'" onclick="navBack()">'+icon('back',22)+'</button><span class="fs-prog" role="img" aria-label="'+esc(t('start.stepOf',{n:on,m:of}))+'">'+Array.from({length:of},(_,k)=>'<i'+(k<on?' class="on"':'')+'></i>').join('')+'</span></div>';
function viewPlanAsk(p){
  const s=draftState(), goal=p.at!=='days';
  const cur={bulk:'muscle',cut:'lose',maintain:'recomp'}[s.goal];
  return lkPage('fs-q',lkBar(goal?1:2,3)+'<h1 class="fs-h1">'+esc(t(goal?'start.fT':'start.qDays'))+'</h1><p class="fs-sub">'+esc(t(goal?'start.qGoalSub':'start.qDaysSub'))+'</p>'+
    (goal?fsGoals(FS_FOOD.map(g=>g[0]),g=>"lkAns('goal','"+g+"')",cur)
      :fsDayRows(0,s.days,n=>lkName(focusBase(n)),n=>"lkAns('days',"+n+')')));
}
function lkAns(k,v){lkPlanSet(k,k==='goal'?(LK_DRAFT[v]||'maintain'):v);if(k==='goal')go('planAsk',{at:'days'});else go('mesoDraft');window.scrollTo(0,0)}

/* the last step, which can be passed: what the separate form asked and nothing else did */
function lkExact(){
  const s=draftState(), first=!!onboardStep()&&!NAV.length, busy=DRAFT_UI.busy?' disabled aria-busy="true"':'';
  const seg=(L,cur,fn,lab)=>'<div class="fs-time lk-seg" role="group" aria-label="'+esc(lab)+'">'+L.map(x=>'<button type="button" aria-pressed="'+(String(x[0])===String(cur))+'" onclick="'+fn+'(\''+x[0]+'\')">'+esc(x[1])+'</button>').join('')+'</div>';
  const btn=(js,label,main)=>'<button type="button" class="k-btn '+(main?'fs-go':'ghost')+'"'+(js==='draftMake()'?busy:'')+' onclick="'+js+'">'+esc(label)+'</button>';
  return lkPage('fs-q',(first?fsBar('exact'):lkBar(3,3))+'<h1 class="fs-h1">'+esc(t('look.exT'))+'</h1>'+(first?'<p class="fs-sub">'+esc(t('look.exS'))+'</p>':'')+
    '<h2 class="fs-qt">'+esc(t('start.time'))+'</h2>'+seg(DRAFT_MIN.map(n=>[n,n]),s.min,'draftMin',t('start.time'))+
    '<h2 class="fs-qt">'+esc(t('look.exLv'))+'</h2>'+seg([['new',t('draft.lvNew')],['mid',t('draft.lvMid')],['adv',t('draft.lvAdv')]],s.level,'draftLevel',t('look.exLv'))+
    '<h2 class="fs-qt">'+esc(t('look.exPr'))+'</h2><div class="lk-mus">'+Object.keys(MUS).filter(k=>!MUS[k].opt&&draftFocus(k)).map(k=>'<button type="button" aria-pressed="'+(s.prio.indexOf(k)>=0)+'" onclick="draftPrio(\''+k+'\')">'+lkMusFig([k])+'<span>'+esc(tr(mn(k)))+'</span></button>').join('')+'</div>'+
    '<div class="fs-list">'+lkRow('gym',t('gyms.mine'),t('draft.gym'), "go('gyms')")+lkRow('body',t('bodyplace.title'),'', "go('myBody')")+'</div>'+
    '<div id="dres" class="wk-flat">'+draftResultHTML(true)+'</div>'+
    /* before there is a plan the step fits whole and the button stands after it, on nothing (Ivan, 23 Dec: it lay on the row above) */
    '<div class="fs-foot lk-foot'+(s.res?' fs-stick k-bar':' lk-end')+'">'+(s.res?btn('draftOpen()',t('draft.open'),true)+btn('draftMake()',t('draft.again')):btn('draftMake()',t('look.exGo'),true)+(first?btn("obnGo('tune')",t('start.skip')):''))+'</div>');
}
