/* OVERHUMAN — cycling programs with no start, a start in the mountains, a plan's weeks in hours (Ivan, 30 Dec, of the
   picture velo-programy: «Так, будуй усі»)

     bkfLead(sc), bkfTiles()   the programs among those with no start
     bkfBody(D)                a program on one page: its weeks or the week, the hours, where, the days; {body, bar}
     bkfWeeks(l, o)            weeks as rows: the key ride in words, easy and firm time, hours
     bkfMountBody(D)           a start in the mountains on one page
     bkfGround(cur, put)       where the person has climbs
     viewBkf0(p)               the plan from nothing

   What is counted is domain/bike-free.js. Surfaces are neutral; the sport's hue marks the firm part, a slider and the choice. */

Object.assign(STM_NAME,{lift:'bkfree.lift',climb:'bkfree.climb',time:'bkfree.time',form:'bkfree.form'});
/* Hours and minutes the way a clock has them: 4:30. */
const bkfHM=m=>{m=Math.round(m);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
const bkfMin=w=>stpSum((w.slots||[]).map(s=>s.min||0)), bkfHard=w=>stpSum((w.slots||[]).map(s=>s.hard||0))/60;

/* ---------- a week in words ---------- */
const BKF_K={ss:'bkfree.kSs',thr:'bkfree.kThr',ou:'bkfree.kOu',vo2:'bkfree.kVo2',force:'bkfree.kForce',open:'bkfree.kOpen'};
/* The firm part of a ride: 3 × 10 min at the threshold. */
function bkfRide(s){
  if(s.f==='test')return t('bkfree.kTest');
  if(!bkpIs(s)){const q=spdParts(s);return q&&q.work?t('bkfree.kFirm',{set:q.n>1?t('splan.lenN',{n:q.n,len:splLen(q.work)}):splLen(q.work)}):splName(s.k,'bike')}
  const m=bkpMain(s);
  return s.f==='micro'?t('bkfree.kMicro',{n:m.n,m:fmtNum(Math.round(m.sec/6)/10)}):t(BKF_K[s.f],{set:bkpLen(s)});
}
function bkfKey(w){
  const l=(w.slots||[]).slice().sort((a,b)=>a.d-b.d), h=l.find(s=>s.hard&&s.k!=='long'), far=l.some(s=>s.k==='long'&&s.hard);
  if(w.light)return t(h&&h.f==='test'?'bkfree.kLightTest':'bkfree.kLight');
  return h?far?t('bkfree.inLong',{what:bkfRide(h)}):bkfRide(h):t(far?'bkfree.kLong':'bkfree.kEasy');
}
const bkfLg=()=>'<div class="stm-k"><span><i class="u"></i>'+esc(t('bkfree.easy'))+'</span><span><i></i>'+esc(t('bkfree.firm'))+'</span></div>';
/* o: {now: the week in force, go: i => what a tap does, km: a second line with the days and kilometres} */
function bkfWeeks(l,o){
  o=o||{}; const top=Math.max(1,...l.map(bkfMin)), tag=o.go?'button type="button"':'div';
  return bkfLg()+l.map((w,i)=>{const m=bkfMin(w), h=bkfHard(w), what=bkfKey(w);
    return'<'+tag+' class="bkf-w'+(i===o.now?' now':'')+'"'+(i===o.now&&o.go?' aria-current="true"':'')+(o.go?'':' role="img"')+' aria-label="'+esc(t('bkfree.rowAria',{w:w.w,what,time:splHM(m),hard:splHM(h)}))+'"'+(o.go?' onclick="'+uiAttr(o.go(i))+'"':'')+'><span class="n">'+esc(t('spown.wk',{n:w.w}))+'</span><span class="q"><span>'+esc(what)+'</span><span class="b"><i class="u" style="width:'+((m-h)/top*100).toFixed(1)+'%"></i>'+(h>0?'<i style="width:'+(h/top*100).toFixed(1)+'%"></i>':'')+'</span>'+
      (o.km?'<small>'+esc(t('bkfree.rowKm',{a:calDate(w.from),b:calDate(addDays(w.from,6)),km:splKm(o.km(i))}))+'</small>':'')+'</span><b>'+bkfHM(m)+'</b></'+(o.go?'button':'div')+'>'}).join('');
}
/* The whole plan: its weeks (viewSplanWeeks, ui/screen-start.js). */
const bkfPlanWeeks=p=>'<div class="card">'+bkfWeeks(p.weeks,{now:today()>=p.from?splNow(p):-1,go:i=>'splShow('+i+')',km:i=>stpKm(p.weeks[i])})+'</div>';

/* ---------- the programs ---------- */
const bkfFew=()=>!!stpStop('bike');
/* Three days or more, or the person's own. */
const bkfDaysFor=()=>{const l=splUsual('bike');return l.length>2?l:bkfDays(3)};
const bkfLook=mode=>stMemo('bkfLook:'+mode,[today()],()=>stmBuild({sport:'bike',mode:mode,days:bkfDaysFor(),pain:false}));
function bkfLead(){
  const few=bkfFew(), top=(id,go,tag,h,s,more)=>'<button type="button" class="card spw-top" id="'+id+'" onclick="'+uiAttr(go)+'"><img src="'+sportBigSrc('bike')+'" alt="" decoding="async">'+(tag?'<span class="spw-tag">'+esc(tag)+'</span>':'')+'<h3>'+esc(h)+'</h3><p>'+s+'</p>'+(more||'')+'</button>';
  if(few)return top('stfc25k',"stfGo('bike','c25k')",t('bkfree.zeroTag'),t('bkfree.zero'),esc(t('bkfree.zeroSub'))+'<br>'+esc(t('bkfree.zeroSub2')));
  const S=bkfLook('lift'), l=S.b?S.b.weeks:[], m=l.map(bkfMin), n=l.length?Math.max(...l.map(w=>w.slots.length)):0;
  return top('bkflift',"stfGo('bike','lift')",t('spown.fits'),stmName('lift'),l.length?esc(t('bkfree.liftLine',{days:t('spown.daysWk',{n})}))+'<br>'+esc(t('bkfree.hours',{a:bkfHM(m[0]),b:bkfHM(Math.max(...m))})):esc(t('bkfree.liftSub')),l.length?splRoute(m,{w:200,h:54,id:'lift'}):'');
}
function bkfTiles(){
  const few=bkfFew(), tile=(id,k,s,pic,tag,go)=>'<button type="button" class="spw-p stm-p" id="'+id+'" onclick="stfGo(\'bike\',\''+(go||k.slice(7))+'\')"><b>'+esc(t(k))+'</b><small>'+esc(t(s))+'</small><span class="spw-tag">'+esc(tag||t(few?'sfree.baseFew':'spown.ready'))+'</span>'+pic+'</button>';
  return(few?tile('bkflift','bkfree.lift','bkfree.liftSub',splDraw([[1,.5],[1,.6],[1,.7],[1,.45],[1,.75],[1,.85],[1,1],[1,.6]])):'')+tile('bkftime','bkfree.time','bkfree.timeSub',splDraw([[2,.3],[1,1],[.5,.2],[1,1],[.5,.2],[1,1],[1,.3]]))+tile('bkfclimb','bkfree.climb','bkfree.climbSub',splDrawP(STM_HILL))+
    tile('bkfform','bkfree.form','bkfree.formSub',splDraw([[1,.6],[1,.6],[1,.6],[1,.42],[1,.6],[1,.6],[1,.6],[1,.42]]))+(few?'':tile('stfc25k','bkfree.zero','bkfree.zeroSub',splDraw([[1,.3],[1,.4],[1,.5],[1,.6],[1,.72],[1,.85],[1,1]]),t('bkfree.zeroTag'),'c25k'));
}

/* ---------- a program on one page ---------- */
const bkfAmt=D=>bkfHr(D.amt)||clamp(Math.round(bkfUsual())||BKF_LIM.H[0],BKF_LIM.H[0],BKF_LIM.H[1]);
const bkfQ=D=>({sport:'bike',mode:D.mode,amt:bkfTimed(D.mode)?bkfAmt(D):'',days:D.days,pain:D.pain==='yes',longOn:D.longOn,where:bkfWhere(D.where),fast:null,kinds:null});
const bkfDaysRow=D=>{const ld=D.longOn!=null?D.longOn:stpLongDay(D.days,stpGym().legs);return uiRow({raw:true,cls:'wk-wrap',pic:uiPic('calendar'),label:esc(t('bkfree.days')),sub:esc(t('bkfree.daysLong',{days:splDaysTx(D.days),day:splWdN(ld)})),chev:true,onclick:"splStep('bike','days')"})};
const bkfPain=D=>splGroup(t('bkfree.pain'),uiSeg({id:'bkfpain',label:t('bkfree.pain'),cur:D.pain,fit:true,act:"stmPut('bike',{pain:{v}})",items:[['no',t('bkfree.painNo')],['yes',t('bkfree.painWas')],['now',t('bkfree.painNow')]]}))+(D.pain==='now'?splCard(t('splan.hurts'),t('splan.hurtsP')):'');
function bkfPlace(D){
  const cur=bkfWhere(D.where), T=(v,b,s,pic)=>splTile({radio:1,on:cur===v,b:t(b),s:t(s),pic,go:"stmPut('bike',{where:'"+v+"'})"});
  return splGroup(t('bkfree.where'),splTiles3(t('bkfree.where'),[T('out','bkfree.out','bkfree.outS',splDrawP('M0 30C30 26 60 32 100 24V36H0Z')),T('trainer','bkfree.trainer','bkfree.trainerS',splDraw([[1,.6],[1,1],[1,.6],[1,1],[1,.6]])),T('mix','bkfree.mix','bkfree.mixS',splDrawP(STM_HILL))]));
}
function bkfBody(D){
  const q=bkfQ(D), S=stmBuild(q); if(S.stop)return{body:splStopCard('bike',S.stop),bar:''};
  const W=S.b.weeks, timed=bkfTimed(D.mode), p=s=>'<p class="spl-p">'+esc(s)+'</p>', hd=(a,b)=>'<div class="spw-hd"><b>'+esc(a)+'</b><span>'+esc(b)+'</span></div>', watt=stpBy('bike',today())==='watt';
  let body='';
  if(timed){
    /* a full week near the end: what the plan comes to */
    const w=W.filter(x=>!x.light).pop()||W[0], h=bkfAmt(D), now=bkfUsual(), top=Math.max(...W.map(bkfMin)), firm=w.slots.filter(s=>s.hard>0).length;
    body='<div class="card" id="bkfweek">'+hd(t('bkfree.yourWeek'),splHM(bkfMin(w)))+w.slots.map(s=>'<div class="bkf-d"><b>'+esc(splWdN(s.d))+'</b>'+splBars(splProf(s),'var(--sport)')+'<span>'+esc(splSlotName(s,'bike'))+'</span><small>'+esc(splHM(s.min))+'</small></div>').join('')+'</div>'+
      splSlider({id:'bkfh',label:t('bkfree.hoursQ'),unit:t('bkfree.h'),lo:BKF_LIM.H[0],hi:BKF_LIM.H[1],step:1,v:h,sub:t('bkfree.hoursSub'),put:"stmPut('bike',{amt:this.value})"})+
      splSlider({id:'bkfn',label:t('bkfree.timesQ'),unit:'',lo:BKF_LIM.N[0],hi:BKF_LIM.N[1],step:1,v:clamp(D.days.length,BKF_LIM.N[0],BKF_LIM.N[1]),sub:t('bkfree.timesSub'),put:"stmPut('bike',{days:bkfDays(+this.value).join(',')})"})+bkfPlace(D)+
      '<div class="card">'+p(D.mode==='form'?t('bkfree.formWhy'):t(firm>1?'bkfree.timeWhy2':'bkfree.timeWhy1')+(h<5?' '+t('bkfree.timeLow',{h}):''))+(h*60>Math.max(now*60,1)*1.15?p(t('bkfree.grow',{a:splHM(now*60)})):'')+'</div>'+uiList([bkfDaysRow(D)]);
  }else body='<div class="card">'+hd(t('bkfree.weeksT'),t('spown.daysWk',{n:Math.max(...W.map(w=>w.slots.length))}))+bkfWeeks(W)+'</div><div class="card">'+hd(t('bkfree.whyT'),'')+p(t(D.mode==='climb'?'bkfree.climbWhy':watt?'bkfree.liftWhy':'bkfree.liftWhyNo'))+'</div>'+uiList([bkfDaysRow(D)])+bkfPlace(D);
  body+=bkfPain(D)+(D.pain==='yes'?p(t('bkfree.painSoft')):'')+(stpOn('bike')&&stpOn('bike').to>=today()?p(t('splan.replaces')):'');
  return{body:'<div class="spw">'+body+'</div>',bar:D.pain==='now'?'':uiBtn(timed?t('splan.make'):t('bkfree.begin'),'bkfGo()','primary grow')};
}
/* Whether anything hurts is asked before a plan is made: nothing is taken for granted. */
function bkfPainAsk(D){
  if(D.pain)return true;
  toast(t('bkfree.painAsk'),{kind:'warn'});const e=document.getElementById('seg-bkfpain');if(e)e.scrollIntoView({block:'center'});
  return false;
}
function bkfGo(){
  const D=splDraft('bike'); if(!bkfPainAsk(D))return;
  if(D.where!=='mix')viewSet('bike.place',D.where==='trainer'?'trainer':'out');
  splMake('bike','mid');
}
/* A plan ridden in both places: the firm rides on the trainer, the rest outside; what was chosen for today stands (spdPlace). */
function bkfTodayPlace(){
  const p=stpOn('bike'); if(!p||p.where!=='mix'||p.to<today()||viewOf('bike.placeDay','')===today())return'';
  return calAll().some(x=>!x.off&&!x.skip&&x.date===today()&&x.prep&&x.prep.id===p.id&&staFast(x))?'trainer':'out';
}
/* The hours of a plan in force, where it is set up. */
const bkfTune=(p,c)=>bkfTimed(stmMode(p))?splSlider({id:'bkfh',label:t('bkfree.hoursQ'),unit:t('bkfree.h'),lo:BKF_LIM.H[0],hi:BKF_LIM.H[1],step:1,v:bkfHr(c.amt)||bkfHours(p),tick:bkfHours(p),sub:t('bkfree.hoursSub'),put:"splTunePut('bike',{st_amt:this.value})"}):'';

/* ---------- a start in the mountains ---------- */
const BKF_STEEP=2.4;       // the drawing alone: a road climbs less in a kilometre than a trail
const BKF_SL={KM:[30,250,5],UP:[0,5000,50]};
const bkfMount=D=>String((D.f||{}).sp_up||'')!=='';
const bkfMountTile=()=>'<button type="button" class="spw-p stm-p" id="bkfmount" onclick="bkfMountGo()"><b>'+esc(t('bkfree.mount'))+'</b><small>'+esc(t('bkfree.mountSub'))+'</small>'+splDrawP(STM_HILL)+'</button>';
function bkfMountGo(){const D=splDraft('bike'), keep=bkfMount(D);splPut('bike',Object.assign({free:'',mode:'',race:'',size:''},keep?{}:{km:100,up:1500,date:''}));haptic('tap');splStep('bike','trail')}
function bkfGround(cur,put){
  const T=(v,b,s,pic)=>splTile({radio:1,on:cur===v,b:t(b),s:t(s),pic,go:put.replace('{v}',"'"+v+"'")});
  return splGroup(t('bkfree.ground'),splTiles3(t('bkfree.ground'),[T('hills','bkfree.gHills','bkfree.gHillsS',splDrawP(STM_HILL)),T('hill','bkfree.gHill','bkfree.gHillS',SPL_DRAW.hill()),T('flat','bkfree.gFlat','bkfree.gFlatS',splDrawP('M0 36L100 10V36Z'))]))+'<p class="spl-p">'+esc(t({hills:'bkfree.pHills',hill:'bkfree.pHill',flat:'bkfree.pFlat'}[cur]))+'</p>';
}
const bkfTime=eff=>{const v=stpBase('bike').kmh;return eff>0&&v>0?'≈ '+bkfHM(Math.round(eff/v*12)*5):'—'};
const bkfMountS=D=>D.date?stpSizes(Object.assign({sport:'bike'},splQ(D),{pain:D.pain==='yes'})):null;
const bkfOpen=(S,k)=>S.list.some(r=>r.size===k&&!r.shut);
const bkfMountSize=(S,D)=>bkfOpen(S,D.size)?D.size:S.pick||(S.list.find(r=>!r.shut)||{}).size||'';
function bkfMountBody(D){
  const km=clamp(D.km||100,BKF_SL.KM[0],BKF_SL.KM[1]), up=clamp(D.up||0,BKF_SL.UP[0],BKF_SL.UP[1]), eff=stfEff(km,up,'bike'), S=bkfMountS(Object.assign({},D,{km,up})), fig=(v,s,id)=>'<div><b id="'+id+'">'+esc(v)+'</b><small>'+esc(s)+'</small></div>', sl=(k,id,label,unit,v,sub,key)=>splSlider({id,label,unit,lo:BKF_SL[k][0],hi:BKF_SL[k][1],step:BKF_SL[k][2],v,sub,put:"stmPut('bike',{"+key+":this.value})"}).replace('oninput="','oninput="bkfLive();');
  let body='<div class="card" id="bkfcourse"><div class="spw-hd"><b id="bkf_t">'+esc(t('bkfree.mountHd',{km:splKm(km),up:fmtNum(up)}))+'</b></div>'+stmCourseSvg(km,up*BKF_STEEP)+'<div class="spw-f">'+fig(fmtNum(km),t('bkfree.km'),'bkf_k')+fig(fmtNum(up),t('bkfree.mUp'),'bkf_u')+fig(bkfTime(eff),t('bkfree.atYour'),'bkf_m')+'</div></div>'+
    sl('KM','bkfkm',t('bkfree.dist'),t('bkfree.km'),km,t('bkfree.distSub',{km:splN(Math.round(eff))}),'km')+sl('UP','bkfup',t('bkfree.up'),t('bkfree.m'),up,t('bkfree.upSub'),'up')+bkfGround(D.ground,"stmPut('bike',{ground:{v}})")+
    uiList([uiRow({raw:true,cls:'wk-wrap',pic:uiPic('target'),label:esc(t('bkfree.date')),sub:esc(D.date?t('bkfree.dateIn',{date:splDay(D.date),n:Math.max(1,Math.round(dayGap(today(),D.date)/7))}):t('bkfree.dateNo')),chev:true,onclick:"splStep('bike','date')"}),bkfDaysRow(D)]);
  let bar=D.pain==='now'?'':uiBtn(t('splan.make'),'bkfMountMake()','primary grow');
  if(S&&S.stop){body+=splStopCard('bike',S.stop,S.nearer&&S.nearer<km?0:0);bar=''}
  else if(S&&!S.list.some(r=>!r.shut)){const e=S.list[0].shut;body+=splCard(t('splan.xAllT'),(e.code==='days'?t('splan.sDays',{n:e.n}):t('splan.xAll'))+(e.code==='time'&&e.date?' '+t('splan.xAllDate',{date:splDay(e.date)}):''),e.code==='time'&&e.date?uiBtn(t('splan.takeDate',{date:splDay(e.date)}),"splTake('bike','date','"+e.date+"')",'primary'):uiBtn(t('splan.daysT'),"splStep('bike','days')",'primary'));bar=''}
  else if(S){const cur=bkfMountSize(S,D);body+=splGroup(t('bkfree.mountSize'),uiSeg({id:'bkfsize',label:t('bkfree.mountSize'),cur,fit:true,act:"bkfSizePut({v})",items:STP_SIZES.map(k=>[k,t({easy:'spown.less',mid:'spown.middle',hard:'spown.moreV'}[k])])}))}
  body+=bkfPain(D)+(stpOn('bike')&&stpOn('bike').to>=today()?'<p class="spl-p">'+esc(t('splan.replaces'))+'</p>':'');
  return{body:'<div class="spw">'+body+'</div>',bar};
}
/* The figures follow the slider under the finger; the plan is counted when it is let go. */
function bkfLive(){
  const v=id=>+(document.getElementById(id)||{}).value||0, km=v('bkfkm'), up=v('bkfup'), put=(id,s)=>{const e=document.getElementById(id);if(e)e.textContent=s}, d=stmCourse(km,up*BKF_STEEP), l=document.querySelectorAll('#bkfcourse .stm-c path');
  put('bkf_t',t('bkfree.mountHd',{km:splKm(km),up:fmtNum(up)}));put('bkf_k',fmtNum(km));put('bkf_u',fmtNum(up));put('bkf_m',bkfTime(stfEff(km,up,'bike')));
  if(l.length){l[0].setAttribute('d',d+'V108H0Z');l[1].setAttribute('d',d)}
}
function bkfSizePut(k){
  const S=bkfMountS(splDraft('bike')), r=S&&S.list&&S.list.find(x=>x.size===k), s=r&&r.shut; if(!r)return;
  if(s){toast(s.code==='level'?t('splan.sLevel'):s.code==='half'?t('splan.sHalf',{a:splN(s.week),b:splN(s.hasW)}):s.code==='young'?t('splan.sYoung'):s.code==='days'?t('splan.sDays',{n:s.n}):s.date?t('splan.sTime',{date:splDay(s.date)}):t('splan.sTimeNo'),{kind:'warn'});return}
  stmPut('bike',{size:k});
}
function bkfMountMake(){
  const D=splDraft('bike'); if(!D.date){splStep('bike','date');return}
  if(!bkfPainAsk(D))return;
  const S=bkfMountS(D), k=S&&!S.stop&&bkfMountSize(S,D); if(!k){render();return}
  splMake('bike',k);
}
/* The third figure of a mountain plan: the most it climbs in a week. */
const bkfUpTile=p=>['bkfree.upWeek',t('sfree.upM',{n:fmtNum(Math.max(0,...p.weeks.map(stmUpOf)))}),t('bkfree.upWeekSub')];

/* ---------- from nothing ---------- */
function bkf0Card(l,now){
  const m=l.map(bkfMin), top=Math.max(...m);
  return'<div class="card" id="bkfzero"><div class="spw-hd"><b>'+esc(t('bkfree.zeroBars'))+'</b><span>'+esc(t('bkfree.weeksT'))+'</span></div><div class="bkf-0" role="img" aria-label="'+esc(t('bkfree.zeroAria',{a:m[0],b:m[m.length-1]}))+'">'+m.map((v,i)=>'<span'+(i===now?' class="now"':'')+'><b>'+v+'</b><i style="height:'+Math.round(v/top*72)+'px"></i>'+l[i].w+'</span>').join('')+'</div></div>';
}
const bkf0How=()=>'<div class="card spl-md"><h3>'+esc(t('sfree.howT'))+'</h3>'+['bkfree.zeroHow1','bkfree.zeroHow2','bkfree.zeroHow3'].map(k=>'<p class="spl-p">'+esc(t(k))+'</p>').join('')+'</div>';
const bkf0Set=d=>bkf0Card(stfC25k(stpFrom(),d,1,'bike'),-1)+bkf0How();
function viewBkf0(p){
  const over=p.to<today(), left=Math.max(0,Math.ceil((dayGap(today(),p.to)+1)/7)), i=splCur(p), w=p.weeks[i], cur=p.weeks[splNow(p)], last=p.weeks[p.weeks.length-1], min=v=>t('splan.minN',{n:v});
  const hero='<div class="spl-hero"><img src="'+sportBigSrc('bike')+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(t('bkfree.zero'))+'</h2><p>'+esc(t('sfree.heroSub',{days:t('spown.daysWk',{n:p.days.length})}))+'</p>'+(over?'<p class="spl-big">'+esc(t('bkfree.zeroDone'))+'</p>':'<b>'+left+'</b><p>'+esc(stmHero(p,left))+'</p>')+'</div>';
  const f=(k,v,s)=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>';
  const tiles='<div class="card spl-k3">'+f(t('sfree.nowT'),min(bkfMin(cur)),t('bkfree.zeroNow'))+f(t('bkfree.zeroLong'),min(stfTop(cur)),t('bkfree.zeroNow'))+f(t('sfree.wkT',{n:last.w}),min(bkfMin(last)),t('bkfree.zeroEnd'))+'</div>';
  const rows=stpWeek(p,w).map(r=>{const s=r.slot, x=r.x, st=x?calStatus(x):'';
    return{date:r.date,html:splRow({date:r.date,pic:splBars([[1,s.k==='long'?20:14]],'var(--sport)'),name:splName(s.k,'bike'),sub:st==='skipped'?t('splan.skipped'):t('bkfree.zeroRide'),v:splHM(s.min),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})}}).concat(splGym(w)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  const week='<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(t(w.again?'sfree.weekAgain':'sfree.week',{n:w.again?w.w-1:w.w}))+'</h3><span>'+esc(splHM(bkfMin(w)))+'</span></div>'+(rows.map(r=>r.html).join('')||'<p class="spl-p">'+esc(t('splan.noDays'))+'</p>')+'</div>';
  const done=over?splCard(t('bkfree.zeroDone'),t('bkfree.zeroDoneP'),'<div class="k-stack">'+uiBtn(t('bkfree.form'),"splNew('bike');stfGo('bike','form')",'primary')+uiBtn(t('sfree.base_bike'),"splNew('bike');stfGo('bike','base')")+'</div>'):'';
  return splWrap('bike',{title:t('splan.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('splan.more'))+'" onclick="splMore(\'bike\')">'+icon('more',20)+'</button>',body:hero+done+tiles+bkf0Card(p.weeks,over?-1:splNow(p))+week+bkf0How()});
}
