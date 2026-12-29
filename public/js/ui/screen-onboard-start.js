/* OVERHUMAN — the first run (Ivan, 22 Dec, variant A2: «треба ставити це все в застосунок»).

   One screen: a program as a card to swipe, its days with − / +, the minutes, and Start; an empty workout beside it.
   Then two short steps, each of which can be passed with one tap: how the plan is run (a mesocycle, myo-reps) and the
   food goal. The first workout opens after that. Nothing is asked before it that the plan does not need:

     sex             the figure on the first screen (it is also the calculation's own field), or Settings
     date of birth   the food step's second screen, and Food itself before a deficit (ui/screen-age.js)
     height, weight  the same screen, and Food
     place, days, minutes, goal   here; the goal once, wherever it was asked (fsPath)
     history, a program of one's own   "I have a program": the import screen itself (ui/screen-progimport.js)
     account         "Sign in" at the top, and once the first workout is saved (viewFsDone)

   The plan is the app's own engine (domain/onboard-flow.js, obRun). Who sees this: onboardStep(), which is null for
   anyone who has a plan or a workout. onboard().at is the screen the person is on, so closing the app loses nothing;
   what is chosen on the first screen is a view choice (viewOf) until Start writes the plan. Texts: strings/start.js. */
/* Keys built from an id (obnT): written out, so the strings test sees each one used. */
const FS_DYN=['start.pl_gym','start.pl_home','start.pl_yard','start.pls_gym','start.pls_home','start.pls_yard','start.n_fb3','start.n_ul4','start.n_ppl6','start.n_bro5','start.n_db4','start.n_bw3','start.n_yard3','start.n_yard4','start.sp3','start.sp4','start.sp5','start.sp6','start.g_strong','start.g_health','start.p_big','start.p_small','start.p_garage','start.p_home','start.p_street','start.gs_recomp','start.gs_muscle','start.gs_lose','start.gs_strong','start.gs_health'];
/* The words of a counted string, for a number that is drawn on its own, large. */
const fsUnit=(k,n)=>t(k,{n}).replace(String(n),'').trim();
const FS_ASKS=['goal','days','place'], FS_PLAN=FS_ASKS.concat('exact');   // 'exact' is the last step, which can be passed (ui/screen-plan-look.js)
const fsPlace=()=>OB_RUN[viewOf('start.place','gym')]?viewOf('start.place','gym'):'gym';
const fsList=()=>OB_RUN[fsPlace()];
const fsCur=()=>{const L=fsList(),c=viewOf('start.prog',L[0]);return L.indexOf(c)>=0?c:L[0]};
const fsPer=id=>obRunPer(viewOf('start.per_'+id,progById(id).per));
const fsMin=()=>{const n=+viewOf('start.min',OB_RUN_MIN);return OB_RUN_MINS.indexOf(n)>=0?n:OB_RUN_MIN};
const fsNow=()=>(new Date().getDay()+6)%7;
/* One build per answer: the cards, the note under them and Start all read the same one. */
let FS_FIT={};
function fsRun(id,per,min){
  per=per||fsPer(id);min=min||fsMin();
  const key=JSON.stringify([id,per,min,ST.profile.gym||0,ST.injuries||0]);
  if(!FS_FIT[key]){if(Object.keys(FS_FIT).length>200)FS_FIT={};FS_FIT[key]=obRun(id,per,min)}
  return FS_FIT[key];
}

/* ---------- the figure ---------- */
/* muscle -> 2 trained, 1 assisting */
function fsMus(slots){const w={};(slots||[]).forEach(s=>{const e=exById(s.exId);if(!e)return;(e.sec||[]).forEach(k=>{w[k]=w[k]||1});(e.pri||[]).forEach(k=>{w[k]=2})});return w}
function fsSide(w){const n=L=>L.filter(k=>w[k]===2).length;return n(['back','hams','glutes','traps','rdelt'])>n(['chest','quads','fdelt','biceps','abs'])?'b':'f'}
/* The person's own figure, the one the rest of the app shows (ui/body-figure.js); with no sex answered both stand there,
   so nothing is assumed. `how`: 'lite' (to below the hips, a light file: this is the first screen a phone loads) where
   the legs fade out or are cut, 'small' where the whole body stands. */
function fsFig(w,side,sx,how,near){
  const s=sx||SEX(), v={}; Object.keys(w||{}).forEach(k=>v[k]=w[k]===2?1:.1);   /* the target, and what assists (bplLay) */
  const one=x=>bplBody(side,v,x,'fs-fig',how||'lite',near);
  return s?one(s):'<span class="fs-pair">'+one('f')+one('m')+'</span>';
}

/* ---------- which screen ---------- */
function viewStart(){
  let at=(ST.onboard&&ST.onboard.at)||'sports';   // a first run begins with the sports (ui/screen-onboard-sports.js)
  /* signed in from here, or an account that arrived: back to the first screen, not to the form */
  if(at==='auth'&&signedIn())at='welcome';
  if(at==='auth')return fsWrap(uiBackRow("obnGo('welcome',-1)")+obAuth(true));
  if(at==='sports')return fspSports();
  if(at==='main')return fspMainPick();
  if(at==='from')return fspFrom();
  if(at==='import')return lkHist();
  if(at==='tune')return fsTune();
  if(at==='exact')return lkExact();
  if(at==='food')return fsFood();
  if(at==='foodbody')return fsFoodBody();
  if(FS_ASKS.indexOf(at)>=0)return fsAsk(at);
  return'<div class="obn fs fs-home">'+fsHome()+'</div>';
}
const fsWrap=h=>'<div class="obn fs">'+h+'</div>';

/* ---------- the first screen ---------- */
function fsHome(){
  const id=fsCur();
  setTimeout(fsSnap,0);
  const sign=signedIn()?'':'<button type="button" class="k-btn ghost fs-sign" onclick="obnGo(\'auth\')">'+esc(t('start.signin'))+'</button>';
  /* reached from the sports and the history (ui/screen-onboard-sports.js): Back goes there; the wordmark stood on the first screen */
  return(onboard().picked?lkHead("obnGo('from',-1)",sign):'<div class="fs-top"><img src="icon-180.png" width="32" height="32" alt=""><b class="fs-mark">OVERHUMAN</b>'+sign+'</div>')+
    '<div class="fs-h"><h1 class="fs-h1">'+esc(t('start.title'))+'</h1><div class="fs-sex" role="group" aria-label="'+esc(t('start.fig'))+'">'+
      [['f','start.fig_f'],['m','start.fig_m']].map(x=>'<button type="button" aria-label="'+esc(obnT(x[1]))+'" aria-pressed="'+(SEX()===x[0])+'" onclick="fsSex(\''+x[0]+'\')">'+fsFig({},'f',x[0])+'</button>').join('')+'</div></div>'+
    '<div class="fs-set"><button type="button" class="fs-place" id="fsplace" onclick="fsPlaceAsk()" aria-label="'+esc(t('start.placeA',{p:obnT('start.pl_'+fsPlace())}))+'">'+esc(obnT('start.pl_'+fsPlace()))+icon('down',16)+'</button>'+
      '<div class="fs-time" role="group" aria-label="'+esc(t('start.time'))+'">'+OB_RUN_MINS.map(m=>'<button type="button" aria-pressed="'+(m===fsMin())+'" aria-label="'+esc(t('start.mx',{n:m}))+'" onclick="fsTime('+m+')">'+m+'</button>').join('')+'<span>'+esc(t('start.min'))+'</span></div></div>'+
    '<div class="fs-cards" role="group" aria-label="'+esc(t('start.progs'))+'">'+fsList().map(k=>fsCard(k,k===id)).join('')+
      '<button type="button" class="fs-card all" onclick="go(\'lib\')"><b class="fs-t">'+esc(t('start.all'))+'</b><small>'+esc(t('start.allS'))+'</small></button></div>'+
    '<button type="button" class="k-btn fs-go" id="fsgo" onclick="fsStart()">'+icon('play',20)+'<span>'+esc(t('start.goP',{p:obnT('start.n_'+id)}))+'</span></button>'+
    '<button type="button" class="fs-empty" id="fsempty" onclick="fsEmpty()"><span class="fs-ei">'+icon('plus',24)+'</span><span class="fs-wt"><b>'+esc(t('start.eT'))+'</b><small>'+esc(t('start.eS'))+'</small></span>'+icon('fwd',18)+'</button>'+
    '<div class="fs-quiet">'+[['clipboardPlus',t('start.plan'),"LK_LIB=null;obnGo('goal')"],['upload',t('start.own'),"go('progImport')"],['fwd',t('start.look'),'obSkipPlan()']].map(x=>'<button type="button" onclick="'+x[2]+'">'+icon(x[0],16)+esc(x[1])+'</button>').join('')+'</div>'+
    '<div class="fs-legal"><span>'+esc(t('start.legal'))+'</span><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('start.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('start.priv'))+'</a></div>';
}
function fsCard(k,on){
  const P=fsRun(k), d=P.days[0], w=fsMus(d.slots);
  const pm=by=>{const n=P.per+by;return'<button type="button" aria-label="'+esc(by<0?t('start.less'):t('start.more'))+'"'+(n!==obRunPer(n)?' disabled':'')+' onclick="fsStep(\''+k+'\','+n+')">'+icon(by<0?'minus':'plus',20)+'</button>'};
  return'<div class="fs-card" data-p="'+k+'" data-on="'+on+'"><button type="button" class="fs-hit" aria-label="'+esc(obnT('start.n_'+k))+'" aria-pressed="'+on+'" onclick="fsTo(\''+k+'\')"></button><span class="fs-body" aria-hidden="true">'+fsFig(w,fsSide(w))+'</span>'+
    '<span class="fs-days"><span class="fs-pm">'+pm(-1)+'<b class="fs-n">'+P.per+'</b>'+pm(1)+'</span><small>'+esc(fsUnit('start.perWk',P.per))+'</small></span>'+
    '<span class="fs-cap"><b class="fs-t">'+esc(obnT('start.n_'+k))+'</b>'+
      (P.split?'<small class="fs-spl">'+esc(obnT('start.sp'+P.split))+'</small>':'<small>'+esc(t('start.day1',{d:tr(dayBare(d.name))}))+'</small>')+
      '<small>'+esc(t('start.mv',{n:d.slots.length})+' · '+t('start.sets',{n:d.sets})+' · '+t('start.mins',{n:Math.round(d.min)}))+'</small>'+
      fsLow(P)+fsWeek(P)+'</span></div>';
}
/* a week that leaves a muscle behind says which one, and offers the smallest step out of it */
function fsLow(P){
  if(!P.low.length)return'';
  const b=obRunBetter(P.id,P.per,P.min,fsRun), m=P.low.slice(0,3).map(k=>tr(MUS[k].n).toLowerCase()).join(', ')+(P.low.length>3?' +'+(P.low.length-3):'');
  return'<span class="fs-say"><span>'+esc(t('start.low',{m}))+'</span>'+
    (b?'<button type="button" onclick="fsFix(\''+P.id+'\','+b.n+','+b.m+')">'+esc(b.n>P.per?t('start.nd',{n:b.n}):t('start.mx',{n:b.m}))+'</button>':'')+'</span>';
}
function fsWeek(P){
  const now=fsNow(), wd=obRunWeek(P.per,now);
  return'<span class="fs-week">'+[0,1,2,3,4,5,6].map(i=>{const d=(now+i)%7, n=wd.indexOf(d);
    return'<i class="'+(n>=0?'on':'')+'"><b>'+(n>=0?n+1:'')+'</b><small>'+esc(obnT('obn.d'+d))+'</small></i>'}).join('')+'</span>';
}
function fsSex(x){ST.profile.sex=SEX()===x?'':x;onboard().sexAns=true;haptic('tap');save();render()}   // the profile's own two fields, as obnSex writes them; the chosen one tapped again is "not stated"
function fsStep(id,n){viewSet('start.prog',id);viewSet('start.per_'+id,obRunPer(n));haptic('tap');render()}
function fsTime(m){viewSet('start.min',m);haptic('tap');render()}
function fsFix(id,n,m){viewSet('start.min',m);fsStep(id,n)}
function fsPlaceAsk(){sheet('<h3>'+esc(t('start.qPlace'))+'</h3>'+uiList(['gym','home','yard'].map(k=>uiRow({raw:true,label:esc(obnT('start.pl_'+k)),sub:esc(obnT('start.pls_'+k)),end:k===fsPlace()?icon('check',18):'',onclick:"fsPlaceSet('"+k+"')"}))))}
function fsPlaceSet(k){viewSet('start.place',k);closeSheet();render()}
/* The strip opens on the chosen card; a swipe that comes to rest chooses the card under the middle. */
function fsSnap(){
  const c=document.querySelector('.fs-cards'); if(!c)return;
  const x=c.querySelector('[data-p="'+fsCur()+'"]'); if(x)c.scrollLeft=x.offsetLeft-c.offsetLeft-18;
  let T=0;
  c.onscroll=()=>{clearTimeout(T);T=setTimeout(()=>{
    if(!c.isConnected)return;
    const mid=c.getBoundingClientRect().left+c.clientWidth/2; let best=null,m=1e9;
    c.querySelectorAll('[data-p]').forEach(x=>{const r=x.getBoundingClientRect(),q=Math.abs(r.left+r.width/2-mid);if(q<m){m=q;best=x}});
    if(!best||best.dataset.p===fsCur())return;
    viewSet('start.prog',best.dataset.p);haptic('tap');
    c.querySelectorAll('[data-p]').forEach(x=>{x.setAttribute('data-on',x===best);x.querySelector('.fs-hit').setAttribute('aria-pressed',x===best)});
    const g=document.querySelector('#fsgo span');if(g)g.textContent=t('start.goP',{p:obnT('start.n_'+best.dataset.p)});
  },90)};
}
function fsTo(k){
  const c=document.querySelector('.fs-cards'),x=c&&c.querySelector('[data-p="'+k+'"]'); if(!x||k===fsCur())return;
  c.scrollTo({left:x.offsetLeft-c.offsetLeft-18,behavior:obnStill()?'auto':'smooth'});
}

/* ---------- "I have a program" ----------
   The import screen, with nothing in between (Ivan, 23 Dec: «нічого зайвого бути не має. Дублікатів також»). What the
   screen between them held besides it stands there on a first run: a plan of one's own, a plan half built, the history. */
function fsHist(){NAV=[];obnGo('import')}
function fsHistBack(){onboard().at='welcome';save();go('progImport')}

/* ---------- "Build me a plan": three questions, then the same card, chosen ---------- */
const FS_PLACES=[['big','gym'],['small','hotelgym'],['garage','rack'],['home','armchair'],['street','street']];   // the scenes of "My gyms" (public/img/places)
const fsA=()=>{const a=obnA();if(!a.sports||!a.sports.length)a.sports=['strength'];return a};
const fsAdv=()=>Math.max(OB_RUN_DAYS[0],weekSuggest(Object.assign(fsA(),{level:{strength:'new'}}),7).n.strength||3);
const fsProgOf=n=>obProgram(Object.assign(fsA(),{place:null,have:null,mins:null}),n).id;
/* The screens of the way the person is on. onboard().ask is the way: '' from the first screen's program, 'yes' when
   "Build me a plan" has its goal, 'no' when the goal was passed there; only then does the food step ask it. */
function fsPath(){
  const k=onboard().ask, plan=k==='yes'||k==='no'||FS_PLAN.indexOf(obnAt())>=0;
  return(plan?FS_PLAN:[]).concat('tune',plan&&k!=='no'?[]:'food','foodbody');
}
const fsAfterTune=()=>obnGo(fsPath()[fsPath().indexOf('tune')+1]);
function fsStart(){onboard().ask='';obnGo('tune')}
function fsBar(at){
  const P=fsPath(), on=P.indexOf(at)+1, of=P.length, back=P[on-2]?"obnGo('"+P[on-2]+"',-1)":at==='goal'?'fsPlanBack()':"obnGo('welcome',-1)";
  return uiBackPin('<button type="button" class="fs-back k-glass" aria-label="'+esc(t('crew.back'))+'" onclick="'+back+'">'+icon('back',22)+'</button>')+'<div class="fs-qh">'+uiBackRoom()+
    '<span class="fs-prog" role="img" aria-label="'+esc(t('start.stepOf',{n:on,m:of}))+'">'+Array.from({length:of},(_,k)=>'<i'+(k<on?' class="on"':'')+'></i>').join('')+'</span></div>';
}
/* the goal asked from "All programs" goes back to it, at the place it was left */
function fsPlanBack(){const y=LK_LIB;LK_LIB=null;obnGo('welcome',-1);if(y!=null){go('lib',{y});window.scrollTo(0,y)}}
const fsDayRows=(adv,cur,name,on)=>'<div class="fs-list">'+[2,3,4,5,6].map(n=>'<button type="button" class="fs-row'+(n===adv?' adv':'')+'" aria-pressed="'+(cur===n)+'" onclick="'+on(n)+'"><b class="fs-num">'+n+'</b><span class="fs-rt"><span>'+esc(name(n))+(n===adv?'<em>'+esc(t('start.advised'))+'</em>':'')+'</span>'+
  '<span class="fs-dots">'+[0,1,2,3,4,5,6].map(d=>'<i'+(OB_RUN_WD[n].indexOf(d)>=0?' class="on"':'')+'></i>').join('')+'</span></span></button>').join('')+'</div>';
function fsAsk(at){
  const a=fsA(); let title,sub,body;
  if(at==='goal'){
    title=t('start.fT');sub=t('start.qGoalSub');
    body=fsGoals(FS_FOOD.map(g=>g[0]).concat(FS_MORE),g=>"fsAns('goal','"+g+"')");
  }else if(at==='days'){
    const adv=fsAdv();title=t('start.qDays');sub=t('start.qDaysSub');
    body=fsDayRows(adv,a.n&&a.n.strength,n=>obnT('start.n_'+fsProgOf(n)),n=>"fsAns('days',"+n+')');
  }else{
    title=t('start.qPlace');sub=t('start.qPlaceSub');
    body='<div class="fs-list pl">'+FS_PLACES.map(p=>'<button type="button" class="fs-row" aria-pressed="'+(a.place===p[0])+'" onclick="fsAns(\'place\',\''+p[0]+'\')"><img class="fs-pl" src="/img/places/'+p[1]+'-s.webp" width="480" height="480" alt="" decoding="async"><span class="fs-rt"><span>'+esc(obnT('start.p_'+p[0]))+'</span><small>'+esc(STATION_PLACE.find(x=>x[0]===p[0])[LANGUAGE()==='en'?4:2])+'</small></span></button>').join('')+'</div>';
  }
  return'<div class="obn fs fs-q">'+fsBar(at)+'<h1 class="fs-h1">'+esc(title)+'</h1><p class="fs-sub">'+esc(sub)+'</p>'+body+
    '<div class="fs-foot"><button type="button" class="k-btn ghost" onclick="fsAsked(\''+at+'\',true)">'+esc(t('start.skip'))+'</button></div></div>';
}
function fsAns(at,v){
  if(at==='goal'){ST.profile.aim=v;onboard().ask='yes'}
  if(at==='days')obnProf('week').n={strength:+v};
  if(at==='place'){const g=obnProf('gym');g.place=v;g.have=STATION_PRESET[v].slice()}
  save();fsAsked(at);
}
/* The last answer chooses the program, its place and its days on the first screen, and goes on to the same next step. */
function fsAsked(at,skip){
  if(skip&&at==='goal')onboard().ask='no';
  const L=FS_ASKS, i=L.indexOf(at); if(i<L.length-1){obnGo(L[i+1],1);return}
  const a=fsA(), n=(a.n&&a.n.strength)||fsAdv(), id=obProgram(a,n).id;
  viewSet('start.place',Object.keys(OB_RUN).find(k=>OB_RUN[k].indexOf(id)>=0));viewSet('start.prog',id);viewSet('start.per_'+id,obRunPer(n));
  lkSeed();obnGo('exact',1);
}

/* ---------- step 1: how the plan is run ---------- */
const fsMeso=()=>viewOf('start.meso','on')==='on', fsMyo=()=>viewOf('start.myo','off')==='on';
/* Three cards, two stored answers (Ivan, 22 Dec: a third one for nothing): the regular training is neither of the two,
   so choosing it clears both, and with both cleared it is what stands chosen. */
function fsFlip(k){
  if(k==='reg'){viewSet('start.meso','off');viewSet('start.myo','off')}
  else viewSet('start.'+k,(k==='meso'?fsMeso():fsMyo())?'off':'on');
  haptic('tap');render();
}
/* the three cards of "How do you want to train?": here and for every other plan (lkRun) */
function fsWays(o){
  const meso=o.meso, myo=o.myo, n=o.n;
  const bars=h=>'<span class="fs-bars" aria-hidden="true">'+Array.from({length:n+1},(_,i)=>'<i style="height:'+h(i)+'%"'+(h(i)===34?' class="lt"':'')+'></i>').join('')+'</span>';
  const mini='<span class="fs-minis" aria-hidden="true"><i></i><em>'+esc(t('start.secs',{n:MINI_REST.myo}))+'</em><i></i><em></em><i></i><em></em><i></i></span>';
  const row=(k,on,title,sub,art)=>'<div class="fs-sw'+(on?' on':'')+'"><button type="button" role="switch" aria-checked="'+on+'" aria-label="'+esc(title)+'" onclick="'+o.flip+'(\''+k+'\')">'+art+'<span class="fs-st"><span class="fs-tk">'+(on?icon('check',18):'')+'</span><b>'+esc(title)+'</b></span><small>'+esc(sub)+'</small></button>'+uiInfo({label:title,onclick:o.info+"('"+k+"')"})+'</div>';
  return row('meso',meso,t('start.meso'),t('start.mesoOn',{n:n,m:n+1}),bars(i=>i<n?46+Math.round(54*i/(n-1||1)):34))+(o.tune||'')+
    (o.myoOff?'':row('myo',myo,t('mini.myo'),t('start.myoS',{n:MINI_REST.myo}),mini))+
    row('reg',!meso&&!myo,t('start.reg'),t('start.regS'),bars(()=>62));
}
function fsTune(){
  const P=fsRun(fsCur()), d=P.days[0], w=fsMus(d.slots), meso=fsMeso(), myo=fsMyo(), n=P.weeks;
  return'<div class="obn fs fs-q fs-tune">'+fsBar('tune')+
    '<div class="fs-mini"><span aria-hidden="true">'+fsFig(w,fsSide(w))+'</span><div><h1 class="fs-h1">'+esc(obnT('start.n_'+P.id))+'</h1><p>'+esc(t('start.perWk',{n:P.per}))+'</p><p>'+esc(t('start.day1',{d:tr(dayBare(d.name))}))+'</p></div></div>'+
    '<h2 class="fs-h2">'+esc(t('start.how'))+'</h2>'+
    fsWays({meso,myo,n,flip:'fsFlip',info:'fsInfo'})+
    '<div class="fs-foot fs-stick"><button type="button" class="k-btn fs-go" id="fsnext" onclick="fsAfterTune()">'+esc(t('start.go2'))+'</button><p class="fs-note">'+esc(t('start.chg'))+'</p></div></div>';
}
function fsInfo(k,w){const n=w||fsRun(fsCur()).weeks;
  sheet('<h3>'+esc(k==='myo'?t('mini.myo'):t('start.'+k))+'</h3><p class="sm">'+esc(k==='meso'?t('start.mesoI',{n:n,m:n+1}):k==='myo'?t('start.myoI',{s:MINI_REST.myo}):t('start.regI'))+'</p>')}

/* ---------- the goal: the food step's three, or all five where a plan is being built ---------- */
/* The goals and the phase each starts. Three tiles: one mannequin, his or hers, grown (his flexing, hers under a barbell, Ivan's word), leaner with a yellow
   tape, the same size and stronger (Ivan, 22 Dec: «той самий манекен»); drawn from our own plates,
   img/goal/. Recomposition and maintenance are one goal here (Ivan, 22 Dec: «Рекомпозиція / Підтримка»): the same
   calories, and it picks the recomposition. The separate "keep" goal stays where it is asked today. No sex stated: his. */
const FS_FOOD=[['muscle','bulk'],['lose','cut'],['recomp','maintain']];
/* The two that are no food phase: with them the calculation starts maintenance (obPlan). */
const FS_MORE=['strong','health'];
/* A goal that is a food phase carries the phase's own name (DIET_KIND_N), so Strategy says the same words. */
const fsGoalName=g=>{const f=FS_FOOD.find(x=>x[0]===g);return f?DIET_KIND_N[f[1]]:obnT('start.g_'+g)};
const fsGoalPic=g=>'<img class="fs-gi'+(g==='muscle'&&SEX()==='f'?' side':'')+'" src="img/goal/'+g+'-'+(SEX()==='f'?'f':'m')+'.webp" alt="" height="705">';
const fsGoals=(L,on,cur)=>'<div class="fs-goals'+(L.length>3?' five':'')+'">'+L.map(g=>'<button type="button" class="fs-goal g-'+g+'" aria-pressed="'+((cur||ST.profile.aim)===g)+'" onclick="'+on(g)+'">'+fsGoalPic(g)+
  '<span class="fs-wt"><b>'+esc(fsGoalName(g))+'</b><small>'+esc(obnT('start.gs_'+g))+'</small></span></button>').join('')+'</div>';
function fsFood(){
  return'<div class="obn fs fs-q">'+fsBar('food')+'<h1 class="fs-h1">'+esc(t('start.fT'))+'</h1><p class="fs-sub">'+esc(t('start.fS'))+'</p>'+
    fsGoals(FS_FOOD.map(g=>g[0]),g=>"fsGoal('"+g+"')")+
    '<div class="fs-foot"><button type="button" class="k-btn ghost" id="fslater" onclick="fsBegin()">'+esc(t('start.fLater'))+'</button></div></div>';
}
function fsGoal(g){ST.profile.aim=g;save();obnGo('foodbody')}
/* The four things the calorie calculation reads, on the body screen that already asks them (obnBody). */
let FS_GAP=false;
function fsFoodBody(){
  setTimeout(()=>{if(document.getElementById('obn_h'))uiFormDraft('onboard:body','.obn')},0);
  return obnBody(o=>'<div class="obn fs fs-q">'+fsBar('foodbody')+'<h1 class="fs-h1">'+esc(t('start.fbT'))+'</h1><p class="fs-sub">'+esc(t('start.fbS'))+'</p>'+o.body+
    '<p class="fs-gap" role="status">'+(FS_GAP?esc(t('start.fbGap')):'')+'</p>'+
    '<div class="fs-foot fs-stick k-bar"><button type="button" class="k-btn fs-go" id="fscount" onclick="obnBodyDone(fsCount)">'+esc(t('start.fbGo'))+'</button><button type="button" class="k-btn ghost" id="fsbodylater" onclick="obnBodyDone(fsBegin)">'+esc(t('start.fbLater'))+'</button></div></div>');
}
/* The phase starts only with everything its number needs; what it may be at this age is the engine's to say
   (obPlan: no deficit under 18, startPhase the same). Without that nothing is started, and Food asks. */
function fsCount(){
  const f=obPlan(obnA(),obnToday()).food;
  FS_GAP=f.need.length>0; if(FS_GAP){render();return}
  const r=startPhase({kind:f.phase,start:obnToday()});phaseNote('onboard',r.phase,{note:'goal '+ST.profile.aim});
  fsBegin();
}

/* ---------- into the workout ---------- */
function fsEnd(){const o=onboard();o.auth=true;o.you=true;o.imp=true;o.done=true;o.at='done';TAB='train';NAV=[]}
/* Whether this person has yet to log a workout, or (n = 1) has just logged the first: by the state's own count, so an
   account that arrives with a history ends it too. */
const fsFirst=n=>onboard().first===true&&ST.sessions.filter(s=>!s.imp&&!s.hevy).length===(n||0);
function fsBegin(){
  if(safetyFirst(fsBegin))return;                          // before the programme is made: Not now leaves this step as it is
  const P=fsRun(fsCur());
  dayEdit().train.days=obRunWeek(P.per,fsNow()).slice().sort((a,b)=>a-b);
  const r=startPlan({name:programName(P.id,null),days:obRunDays(P,fsMyo()),run:fsMeso()?'meso':'plain',weeks:P.weeks,startRIR:3,endRIR:0,kind:'library',tpl:P.id});
  fsEnd();save();
  beginDay(r.meso,0,1);
}
function fsEmpty(){if(safetyFirst(fsEmpty))return;fsEnd();save();beginEmpty()}

/* ---------- an empty workout before its first exercise, for a person with nothing logged yet ---------- */
const FS_COMMON={gym:['s_bench_press','s_back_squat','s_lat_pulldown','s_leg_press'],home:['s_push_up','s_goblet_squat','s_dumbbell_curl','s_dumbbell_romanian_deadlift'],
  yard:['s_pull_up','s_dip','s_push_up','s_inverted_row']};
const fsBlankOn=d=>fsFirst()&&!d.entries.length&&!d.mesoId&&!d.off;
function fsBlank(){
  const seen=[];ST.sessions.slice().sort((a,b)=>a.date<b.date?1:-1).forEach(x=>(x.entries||[]).forEach(e=>{if(seen.indexOf(e.exId)<0&&exById(e.exId))seen.push(e.exId)}));
  const ids=(seen.length?seen:FS_COMMON[fsPlace()].filter(exById)).filter(id=>!bodyBlocked(id)).slice(0,4);
  return'<div class="fs fs-blank"><p class="fs-sub">'+esc(t('start.bS'))+'</p>'+
    '<button type="button" class="k-btn fs-go" id="fsadd" onclick="pickExercise(function(id){addEntry(id)})">'+icon('plus',22)+'<span>'+esc(t('start.bAdd'))+'</span></button>'+
    '<h2 class="fs-qt">'+esc(seen.length?t('start.bLast'):t('start.bCommon'))+'</h2>'+
    '<div class="fs-picks">'+ids.map(id=>'<button type="button" onclick="addEntry(\''+id+'\')">'+exPic(exById(id),48,{fig:1})+'<span>'+esc(exTitle(id))+'</span>'+icon('plus',18)+'</button>').join('')+'</div>'+
    '<button type="button" class="k-btn ghost" id="fscancel" onclick="cancelDraft()">'+esc(t('start.bCancel'))+'</button></div>';
}

/* ---------- after the first saved workout: what was done, and where to keep it ---------- */
function fsFirstDone(id){
  if(!fsFirst(1))return false;
  onboard().first=false;save();NAV=[{screen:'fsdone',params:{id:id}}];render();window.scrollTo(0,0);return true;
}
/* its name and the day; a name the app made already ends with the day */
function fsWhat(s){const n=s.title&&s.title.name||tr(s.dayName||''),d=fmtD(s.date);return !n?d:n.indexOf(d)>=0?n:n+' · '+d}
function viewFsDone(id){
  const s=ST.sessions.find(x=>x.id===id); if(!s)return'';
  const w=fsMus(s.entries.filter(e=>e.sets.some(x=>x.done)).map(e=>({exId:e.exId})));
  const W=[].concat(...s.entries.map(e=>e.sets.filter(x=>x.done&&!x.warm).map(x=>({r:+x.reps||0,kg:setTon(e.exId,x)}))));
  const st=(n,l)=>'<div><b>'+fmtNum(n)+'</b><span>'+esc(l)+'</span></div>', reps=sum(W.map(x=>x.r)), kg=Math.round(sum(W.map(x=>x.kg)));
  const out='<button type="button" class="k-btn'+(signedIn()?' fs-go':'')+'" id="fsnot" onclick="NAV=[];setTab(\'train\')">'+esc(signedIn()?t('start.doneGo'):t('start.keepNo'))+'</button>';
  return'<div class="obn fs fs-done"><div class="fs-dfigs" aria-hidden="true">'+fsFig(w,'f',null,'small')+(SEX()?fsFig(w,'b',null,'small'):'')+'</div>'+
    '<h1 class="fs-big">'+esc(t('start.doneTitle'))+'</h1><p class="fs-sub">'+esc(fsWhat(s))+'</p>'+
    '<div class="fs-stats">'+st(W.length,fsUnit('start.sets',W.length))+st(reps,fsUnit('start.st_reps',reps))+(kg?st(kg,t('start.st_kg')):'')+'</div>'+
    (signedIn()?'':'<section class="fs-keep h-stats"><span class="fs-wic">'+icon('lock',22)+'</span><div><b>'+esc(t('start.keepT'))+'</b><p>'+esc(t('start.keepB'))+'</p></div></section>')+
    '<div class="fs-foot fs-acts">'+(signedIn()?'':'<button type="button" class="k-btn fs-go" id="fskeep" onclick="go(\'fsauth\',{id:\''+s.id+'\'})">'+esc(t('start.keepGo'))+'</button>')+out+'</div></div>';
}
/* the sign-in form reached from there; once signed in it is that screen again, with nothing left to ask */
const viewFsAuth=id=>signedIn()?viewFsDone(id):'<div class="obn fs fs-in">'+uiBackRow('navBack()')+obAuth(true)+'</div>';
