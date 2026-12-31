/* OVERHUMAN — swimming programs with no start and the weeks of a swim plan (Ivan, 30 Dec, of the picture plavannia:
   «Так, будуй усе»)

     swfLead(), swfTiles(few)   the programs among those with no start
     swfBody(D)                 a program on one page: its weeks or the week, how much, where, the days; {body, bar}
     swfRows(l, o)              weeks as rows: the key swim in words, easy and fast metres, kilometres
     swfTune(p, c)              the same choices for a plan in force
     swfName(s), swfAimOf(s,d)  a key swim, the test or a long one in pieces: its name and what it is aimed at
     swfStrokes(p)              strokes a length by weeks, and the one thing of each week

   What is counted is domain/swim-free.js. Surfaces are neutral; the sport's hue marks the fast part, a slider and the choice. */

Object.assign(STM_NAME,{sfast:'swfree.fast',stech:'swfree.tech',sopen:'swfree.open',sform:'swfree.form',stime:'swfree.time'});
const SWF_WAVE='M0 24C10 14 20 14 30 22S50 30 60 20S82 12 100 22V36H0Z';
const swfMet=m=>t('splan.m',{n:fmtNum(Math.round(m))});

/* ---------- a swim in words ---------- */
/* 10 × 100 m, or 1 900 m in one go. */
const swfSetTx=s=>{const w=stpMain(s), rep=Array.isArray(w[1]);return rep?t('swfree.set',{n:w[0],m:swfMet(w[1][0][1])}):swfMet(w[1])};
/* What a swim of these programs is called; '' for any other. */
function swfName(s){
  if(!s||s.sp!=='swim')return'';
  if(s.f==='test')return t('swfree.kTest'); if(s.f==='steady')return t('swfree.kSteady',{set:swfSetTx(s)}); if(s.f!=='key')return'';
  const w=stpMain(s), x=Array.isArray(w[1])?w[1][0]:w;
  return t(x[2]==null?'swfree.kFeel':x[1]>100?'swfree.kFar':'swfree.kCss',{set:swfSetTx(s)});
}
/* {each, m, v, send, rest}: a piece in seconds on that day's own pace; v '' when there is no pace yet. */
function swfAimOf(s,date){
  const w=stpMain(s), rep=Array.isArray(w[1]), x=rep?w[1][0]:w, rest=rep?w[1][1][1]:0, r=thrRec('css','swim',date||today()), thr=r&&r.v, o={m:x[1],n:rep?w[0]:1,rest:rest,v:'',send:''};
  if(!thr||x[2]==null)return o;
  const sec=p=>x[1]/(thr*p/100), mid=sec((x[2]+x[3])/2), one=x[1]<=100;
  o.v=one?fmtDur(Math.round(mid)):fmtDur(Math.round(sec(x[3])))+'–'+fmtDur(Math.round(sec(x[2])));
  if(rest){const g=Math.ceil((Math.round(mid)+rest)/5)*5;o.send=fmtDur(g);o.rest=g-Math.round(mid)}
  return o;
}
/* The line under its name. */
function swfSub(s,date){
  if(s.f==='test')return t('swday.allOut');
  const a=swfAimOf(s,date), rest=a.n>1?t('swday.rest',{s:a.rest}):'';
  return !a.v?t('swday.feel')+(rest?', '+rest:''):a.n>1?t('swday.aimSend',{v:a.v,s:a.send}):a.v;
}
/* The first letter small, for the middle of a line. */
const swfLow=s=>s.charAt(0).toLowerCase()+s.slice(1);
/* {what, note} of today's card. */
function swfOf(s,date){
  if(s.f==='test')return{what:swfLow(t('swday.allOut')),note:''};
  const a=swfAimOf(s,date);
  return a.v?{what:t('swday.goalEach',{m:swfMet(a.m),v:a.v}),note:a.n>1?t('swday.goalSend',{s:a.send,r:a.rest}):''}:{what:swfLow(t('swday.feel')),note:a.n>1?t('swday.rest',{s:a.rest}):''};
}

/* ---------- a week in words ---------- */
/* Metres swum fast in a week, kilometres. */
const swfHard=w=>stpSum((w.slots||[]).filter(s=>s.sp==='swim'&&s.hard>0&&s.st).map(s=>{if(s.f==='test')return SWT_TEST.A+SWT_TEST.B;const m=stpMain(s), x=Array.isArray(m[1])?m[1][0]:m;return x[4]==='m'?(m===x?1:m[0])*x[1]:0}))/1000;
/* own: a program with no start, its mode */
function swfKey(w,own){
  const l=(w.slots||[]).filter(s=>s.sp==='swim').sort((a,b)=>a.d-b.d), test=l.some(s=>s.f==='test'), st=l.find(s=>s.f==='steady'), key=l.find(s=>s.f==='key'), far=l.find(s=>s.k==='long');
  if(w.light)return t(test?'swfree.kLightTest':'swfree.kLight');
  if(!own&&w.phase==='taper')return t('swfree.kTaper');
  if(st)return t(own?'swfree.kSteady':'swfree.kStart',{set:swfSetTx(st)});
  if(own==='sopen'&&w.w%8===7&&far)return t('swfree.kWhole',{m:spdKmOf(far.km,'swim')});
  if(key)return swfName(key);
  const h=l.find(s=>s.hard>0&&s.st&&s.k!=='long');return h?t('swfree.kFeel',{set:splFastPart(h)}):t('swfree.kEasy');
}
const swfLg=()=>'<div class="stm-k"><span><i class="u"></i>'+esc(t('swfree.easy'))+'</span><span><i></i>'+esc(t('swfree.firm'))+'</span></div>';
/* o: {own, now: the week in force, go: i => what a tap does, sub: i => a second line, km: i => kilometres} */
function swfRows(l,o){
  const K=l.map((w,i)=>o.km?o.km(i):stpKm(w)), top=Math.max(.1,...K), tag=o.go?'button type="button"':'div';
  return swfLg()+l.map((w,i)=>{const h=Math.min(K[i],swfHard(w)), what=swfKey(w,o.own);
    return'<'+tag+' class="bkf-w swf-w'+(i===o.now?' now':'')+'"'+(i===o.now&&o.go?' aria-current="true"':'')+(o.go?'':' role="img"')+' aria-label="'+esc(t('swfree.rowAria',{w:w.w,what,km:splKm(K[i]),hard:splKm(Math.round(h*10)/10)})+(o.sub?'. '+o.sub(i):''))+'"'+(o.go?' onclick="'+uiAttr(o.go(i))+'"':'')+'><span class="n">'+esc(t('spown.wk',{n:w.w}))+'</span><span class="q"><span>'+esc(what)+'</span><span class="b"><i class="u" style="width:'+((K[i]-h)/top*100).toFixed(1)+'%"></i>'+(h>0?'<i style="width:'+(h/top*100).toFixed(1)+'%"></i>':'')+'</span>'+
      (o.sub?'<small>'+esc(o.sub(i))+'</small>':'')+'</span><b>'+esc(splKm(K[i]))+'</b></'+(o.go?'button':'div')+'>'}).join('');
}
/* The whole plan: its weeks (viewSplanWeeks, ui/screen-start.js). A week behind says what was swum in it. */
const swfPlanWeeks=p=>'<div class="card">'+swfRows(p.weeks,{own:stmMode(p)||(stfRaced(p)?'':'base'),now:today()>=p.from?splNow(p):-1,go:i=>'splShow('+i+')',km:i=>splWkKm(p,i),
  sub:i=>{const w=p.weeks[i], end=addDays(w.from,6);return splPhase(w)+' · '+t('splan.dates',{a:calDate(w.from),b:calDate(end)})+(end<today()?' · '+t('splan.allDone',{done:splN(stpDone('swim',w.from,end)),km:splN(stpKm(w))}):'')}})+'</div>';

/* ---------- the programs ---------- */
const swfLook=mode=>stMemo('swfLook:'+mode,[today()],()=>stmBuild({sport:'swim',mode:mode,days:splUsual('swim'),pain:false}));
const swfLead=()=>{
  const S=swfLook('sfast'), l=S.b?S.b.weeks:[], K=l.map(stpKm);
  return'<button type="button" class="card spw-top" id="swfsfast" onclick="stfGo(\'swim\',\'sfast\')"><img src="'+sportBigSrc('swim')+'" alt="" decoding="async"><span class="spw-tag">'+esc(t('spown.fits'))+'</span><h3>'+esc(stmName('sfast'))+'</h3><p>'+(l.length?esc(t('swfree.weeksDays',{weeks:t('spown.weeksN',{n:l.length}),days:t('spown.daysWk',{n:stmRunsOf(l)})}))+'<br>'+esc(t('swfree.fromTo',{a:splN(K[0]),b:splN(Math.max(...K))})):esc(t('swfree.fastSub')))+'</p>'+(l.length?splRoute(K,{w:200,h:54,id:'sfast'}):'')+'</button>';
};
const SWF_PIC={sfast:()=>splDraw([[1,.5],[1,.6],[1,.7],[1,.45],[1,.75],[1,.85],[1,1],[1,.6]]),stech:()=>splDraw([[1,1],[1,.88],[1,.78],[1,.7],[1,.64],[1,.6]]),sopen:()=>splDrawP(SWF_WAVE),
  sform:()=>splDraw([[1,.6],[1,.6],[1,.6],[1,.42],[1,.6],[1,.6],[1,.6],[1,.42]]),stime:()=>splDraw([[1.4,.3],[.6,1],[.3,.2],[.6,1],[.3,.2],[.6,1],[.3,.2],[.6,1],[1,.3]])};
const SWF_SUB={sfast:'swfree.fastSub',stech:'swfree.techSub',sopen:'swfree.openSub',sform:'swfree.formSub',stime:'swfree.timeSub'};
const swfTiles=few=>SWF_MODES.filter(m=>few||m!=='sfast').map(m=>'<button type="button" class="spw-p stm-p" id="swf'+m+'" onclick="stfGo(\'swim\',\''+m+'\')"><b>'+esc(stmName(m))+'</b><small>'+esc(t(SWF_SUB[m]))+'</small><span class="spw-tag">'+esc(t(few?'sfree.baseFew':'spown.ready'))+'</span>'+SWF_PIC[m]()+'</button>').join('');

/* ---------- a program on one page ---------- */
const swfQ=D=>({sport:'swim',mode:D.mode,amt:D.amt,days:D.days,pain:D.pain==='yes',longOn:D.longOn,where:swfWhere(D.mode,D.where),tech:D.tech,sty:swfSty(D.sty),fast:null,kinds:null});
const swfHd=(a,b)=>'<div class="spw-hd"><b>'+esc(a)+'</b>'+(b?'<span>'+esc(b)+'</span>':'')+'</div>', swfP=s=>'<p class="spl-p">'+esc(s)+'</p>';
const swfT=(on,b,s,pic,go)=>splTile({radio:1,on,b:t(b),s,pic,go});
/* Where: a pool of 25 or 50 m, or open water. put: what a choice calls, {v} for the place. */
function swfPlace(cur,put){
  const n=swimPool(), at=cur==='open'?'open':n===50?'p50':n===25?'p25':'', tap=v=>"swfPool('"+v+"');"+put.replace('{v}',v==='open'?"'open'":"'pool'");
  return splGroup(t('swfree.where'),splTiles3(t('swfree.where'),[swfT(at==='p25','swfree.p25',t('swfree.pSub',{n:40}),splDraw([[1,.5],[1,.5],[1,.5],[1,.5]]),tap('25')),swfT(at==='p50','swfree.p50',t('swfree.pSub',{n:20}),splDraw([[1,.5],[1,.5]]),tap('50')),swfT(at==='open','swfree.lake',t('swfree.lakeSub'),splDrawP(SWF_WAVE),tap('open'))]));
}
const swfPool=v=>{if(v!=='open')viewSet('swim.pool',+v)};
const swfWater=(cur,put)=>splGroup(t('swfree.water'),splTiles3(t('swfree.water'),[['now','swfree.wNow','swfree.wNowS',splDrawP(SWF_WAVE)],['summer','swfree.wSummer','swfree.wSummerS',splDraw([[1,.5],[1,.5],[1,.5]])],['race','swfree.wRace','swfree.wRaceS',SPL_DRAW.hill()]].map(([v,k,s,pic])=>swfT(cur===v,k,t(s),pic,put.replace('{v}',"'"+v+"'")))));
const SWF_STYN={free:'swfree.sFree',back:'swfree.sBack',breast:'swfree.sBreast'};
/* act: the name of what keeps the choice, called with the stroke */
const swfStyRow=(cur,act)=>uiRow({raw:true,cls:'wk-wrap',pic:uiPic('swim'),label:esc(t('swfree.style')),sub:esc(t(SWF_STYN[swfSty(cur)])),chev:true,onclick:"swfStySheet('"+swfSty(cur)+"','"+act+"')"});
function swfStySheet(cur,act){
  sheet('<h3>'+esc(t('swfree.style'))+'</h3><p class="anp">'+esc(t('swfree.styleP'))+'</p><div role="radiogroup" aria-label="'+esc(t('swfree.style'))+'">'+uiList(SWF_STY.map(v=>uiRow({raw:true,label:esc(t(SWF_STYN[v])),attr:'role="radio" aria-checked="'+(v===cur)+'"',end:v===cur?icon('check',18):'',onclick:act+"('"+v+"')"})))+'</div>');
}
const swfStyPut=v=>{closeSheet();stmPut('swim',{sty:v})}, swfStyTune=v=>splTunePut('swim',{st_sty:v});
const swfDaysRow=D=>{const ld=D.longOn!=null?D.longOn:stpLongDay(D.days,stpGym().legs);return uiRow({raw:true,cls:'wk-wrap',pic:uiPic('calendar'),label:esc(t('swfree.days')),sub:esc(t('swfree.daysLong',{days:splDaysTx(D.days),day:splWdN(ld)})),chev:true,onclick:"splStep('swim','days')"})};
const swfMinSl=(v,tick,put)=>splSlider({id:'swfmin',label:t('swfree.minQ'),unit:t('swfree.min'),lo:SWF_LIM.MIN[0],hi:SWF_LIM.MIN[1],step:5,v,tick,sub:t('swfree.minSub'),put});
const swfTechSl=(v,tick,put)=>splSlider({id:'swftech',label:t('swfree.techQ'),unit:'%',lo:SWF_LIM.TECH[0],hi:SWF_LIM.TECH[1],step:5,v,tick,sub:t('swfree.techQSub'),put});
const swfKmSl=(v,tick,put)=>splSlider({id:'swfkm',label:t('swfree.dist'),unit:t('swfree.km'),lo:SWF_LIM.KM[0],hi:SWF_LIM.KM[1],step:.5,v,tick,sub:'',put});
const swfThr=()=>{const r=thrRec('css','swim',today());return r?r.v:0};
const swfThrCard=()=>{const v=swfThr();return'<div class="card">'+swfHd(t('swfree.thrT'),v?t('swfree.thrV',{v:fmtDur(Math.round(100/v))}):'')+swfP(t(v?'swfree.thrP':'swfree.thrNo'))+(v?'':'<div class="bkd-b">'+uiBtn(t('swfree.thrGo'),"go('thrTest',{kind:'css',sc:'swim'})")+'</div>')+'</div>'};
/* One line of a list of weeks: when, what, how. */
const swfTx=(w,a,b,now)=>'<div class="swf-t'+(now?' now':'')+'"'+(now?' aria-current="true"':'')+'><span>'+esc(w)+'</span><div><b>'+esc(a)+'</b>'+(b?'<small>'+esc(b)+'</small>':'')+'</div></div>';
const SWF_TT=['swfree.t1','swfree.t2','swfree.t3','swfree.t4','swfree.t5','swfree.t6'];
const swfTechList=(now)=>'<div class="card">'+swfHd(t('swfree.techList'),'')+SWF_TECH.map((l,i)=>swfTx(t('spown.wk',{n:i+1}),t(SWF_TT[i]),l.map((k,j)=>j?swfLow(t(SWD_TX[k][0])):t(SWD_TX[k][0])).join(', '),i+1===now)).join('')+'</div>';
function swfOpenCards(W,amt,own){
  const long=n=>{const w=W.find(x=>x.w%8===n), s=w&&w.slots.find(x=>x.k==='long');return s}, a=long(5), b=long(6), far=long(7), wk=x=>t('spown.wk',{n:x}), km=far?far.km:0;
  const time=far?Math.round(far.min/5)*5:0, fig=(v,s)=>'<div><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>', set=a&&a.f==='steady'&&b&&b.f==='steady';
  const pic='<svg class="spw-rt" viewBox="0 0 322 104" aria-hidden="true"><path d="M0 78C40 66 60 66 100 76S170 88 210 74S290 62 322 72V104H0Z" fill="var(--sport)" opacity=".18"/><path d="M0 78C40 66 60 66 100 76S170 88 210 74S290 62 322 72" fill="none" stroke="var(--sport)" stroke-width="3" stroke-linecap="round"/>'+[[66,64],[176,80],[284,62]].map(x=>'<path d="M'+(x[0]-13)+' '+(x[1]+6)+'L'+x[0]+' '+(x[1]-30)+'L'+(x[0]+13)+' '+(x[1]+6)+'Z" fill="var(--fg-2)"/>').join('')+'</svg>';
  return'<div class="card">'+swfHd(t('swfree.owT'),t('spown.weeksN',{n:W.length}))+pic+'<div class="spw-f">'+fig(splN(km),t('swfree.owKm'))+fig(String(stmRunsOf(W)),t('swfree.owTimes'))+fig('≈ '+time,t('swfree.owMin'))+'</div></div>'+
    '<div class="card">'+swfHd(t('swfree.teach'),'')+swfTx(wk('1–2'),t('swfree.o1'),t('swfree.o1s'))+swfTx(wk('3–4'),t('swfree.o2'),t('swfree.o2s'))+swfTx(wk('5–6'),t('swfree.o3'),set?t('swfree.o3s',{a:swfSetTx(a),b:swfSetTx(b)}):t('swfree.o3n'))+
      swfTx(wk('7'),t('swfree.o4'),t(km>=amt-.05?'swfree.o4s':'swfree.o4n',{km:splKm(km)}))+'</div>';
}
function swfBody(D){
  const q=swfQ(D), S=stmBuild(q); if(S.stop)return{body:splStopCard('swim',S.stop),bar:''};
  const W=S.b.weeks, m=D.mode, timed=swfTimed(m), amt=swfAmt(m,D.amt), P="stmPut('swim',{", was=S.Q.H.week, kit=swdKitRow(), days=swfDaysRow(D);
  let body='';
  if(timed){
    /* a full week near the end: what the plan comes to */
    const w=W.filter(x=>!x.light).pop()||W[0], n=stmRunsOf(W), two=w.slots.filter(s=>s.hard>0).length>1;
    body='<div class="card" id="swfweek">'+swfHd(t('swfree.yourWeek'),splKm(stpKm(w)))+w.slots.map(s=>'<div class="bkf-d"><b>'+esc(splWdN(s.d))+'</b>'+splBars(splProf(s),'var(--sport)')+'<span>'+esc(splSlotName(s,'swim'))+'</span><small>'+esc(splKm(s.km))+'</small></div>').join('')+'</div>'+
      splSlider({id:'swfn',label:t('swfree.timesQ'),unit:'',lo:SWF_LIM.N[0],hi:SWF_LIM.N[1],step:1,v:clamp(D.days.length,SWF_LIM.N[0],SWF_LIM.N[1]),sub:'',put:P+"days:swfDays(+this.value).join(',')})"})+
      swfMinSl(amt,null,P+'amt:this.value})')+swfTechSl(swfTechPc(D.tech),null,P+'tech:this.value})')+swfPlace(q.where,P+'where:{v}})')+uiList([days,swfStyRow(D.sty,'swfStyPut'),kit])+
      '<div class="card">'+swfP(t(m==='sform'?'swfree.formWhy':two?'swfree.timeWhy2':'swfree.timeWhy'))+(stpKm(w)>was*1.15?swfP(t('swfree.grow',{a:splKm(was)})):'')+'</div>';
  }else if(m==='sopen')body=swfOpenCards(W,amt)+swfKmSl(amt,null,P+'amt:this.value})')+swfWater(q.where,P+'where:{v}})')+'<div class="card">'+swfP(t('swfree.owSafe'))+'</div>'+uiList([days]);
  else if(m==='stech')body=swfTechList(0)+'<div class="card">'+swfHd(t('swfree.whyT'),'')+swfP(t('swfree.techWhy'))+'</div>'+uiList([days,kit]);
  else body='<div class="card">'+swfHd(t('spown.weeksN',{n:W.length}),t('spown.daysWk',{n:stmRunsOf(W)}))+swfRows(W,{own:m})+'</div>'+swfThrCard()+uiList([days])+swfPlace(q.where,P+'where:{v}})');
  body+=splGroup(t('swfree.pain'),uiSeg({id:'swfpain',label:t('swfree.pain'),cur:D.pain,fit:true,act:P+'pain:{v}})',items:[['no',t('bkfree.painNo')],['yes',t('bkfree.painWas')],['now',t('bkfree.painNow')]]}))+(D.pain==='now'?splCard(t('splan.hurts'),t('splan.hurtsP')):D.pain==='yes'?swfP(t('swfree.painSoft')):'')+(stpOn('swim')&&stpOn('swim').to>=today()?swfP(t('splan.replaces')):'');
  return{body:'<div class="spw">'+body+'</div>',bar:D.pain==='now'?'':uiBtn(m==='sfast'||m==='stech'?t('swfree.begin'):t('splan.make'),'swfGo()','primary grow')};
}
/* Whether anything hurts is asked before a plan is made: nothing is taken for granted. */
function swfGo(){
  const D=splDraft('swim'); if(!D.pain){toast(t('swfree.painAsk'),{kind:'warn'});const e=document.getElementById('seg-swfpain');if(e)e.scrollIntoView({block:'center'});return}
  if(D.mode!=='sopen'&&D.mode!=='stech')swfPlaceSet(swfWhere(D.mode,D.where)==='open'?'open':'pool');
  splMake('swim','mid');
}
const swfPlaceSet=v=>{viewSet('swim.place',v);viewSet(cardioPickKey('swim'),SPD_PL.swim.k[v])};
/* The long swim of a plan with open water nearby is there; what was chosen for today stands (spdPlace). */
function swfTodayPlace(){
  const p=stpOn('swim'); if(!p||stmMode(p)!=='sopen'||p.to<today()||viewOf('swim.placeDay','')===today())return'';
  return calAll().some(x=>!x.off&&!x.skip&&x.date===today()&&x.prep&&x.prep.id===p.id&&(spdSlot(p,x)||{}).ow)?'open':'';
}
/* The same choices for a plan in force, where it is set up. */
function swfTune(p,c){
  const m=stmMode(p), T="splTunePut('swim',{"; if(m==='sopen')return swfKmSl(swfAmt(m,c.amt),swfAmt(m,p.amt),T+'st_amt:this.value})')+swfWater(swfWhere(m,c.where),T+'st_where:{v}})');
  return !swfTimed(m)?'':swfMinSl(swfAmt(m,c.amt),swfAmt(m,p.amt),T+'st_amt:this.value})')+swfTechSl(swfTechPc(c.tech),swfTechPc(p.tech),T+'st_tech:this.value})')+uiList([swfStyRow(c.sty,'swfStyTune')]);
}

/* ---------- strokes a length ---------- */
function swfStrokes(p){
  if(stmMode(p)!=='stech')return'';
  const l=swfCount(p), w=p.weeks[splNow(p)].w, a=l[0], b=l[l.length-1], fig=(v,s)=>'<div><b>'+v+'</b><small>'+esc(s)+'</small></div>'; let in_=swfP(t('swfree.cNone'));
  if(l.length){
    const hi=Math.max(...l.map(x=>x.n)), lo=Math.min(...l.map(x=>x.n)), X=i=>l.length<2?161:10+i*302/(l.length-1), Y=n=>hi===lo?48:20+(hi-n)/(hi-lo)*52, d=l.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(x.n).toFixed(1)).join('');
    in_='<div class="spw-f bkd-2">'+fig(a.n,t('swfree.cFirst'))+(l.length>1?fig(b.n,t('swfree.cNow')):'')+'</div><svg class="spw-rt" viewBox="0 0 322 96" role="img" aria-label="'+esc(t('swfree.cAria',{l:l.map(x=>x.n).join(', ')}))+'"><path d="'+d+'" fill="none" stroke="var(--sport)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+l.map((x,i)=>'<rect x="'+(X(i)-5).toFixed(1)+'" y="'+(Y(x.n)-5).toFixed(1)+'" width="10" height="10" rx="3" fill="var(--sport)"/>').join('')+'</svg>'+(l.length>1?swfP(t(b.n<a.n?'swfree.cLess':b.n>a.n+1?'swfree.cMore':'swfree.cSame')):'');
  }
  return'<div class="spw"><div class="card" id="swfstrokes">'+swfHd(t(swimPool()===50?'swfree.cT50':'swfree.cT'),t('swfree.cWeek',{n:w,all:p.weeks.length}))+in_+'</div>'+swfTechList(p.to<today()?0:(w-1)%SWF_TECH.length+1)+'</div>';
}
/* Said after the swim they are counted in, on today's card. */
const swfAskCount=x=>{const v=x.strokes>0?x.strokes:0, d=v||(swimPool()===50?40:20);
  return'<div id="swfask">'+splSlider({id:'swfstr',label:t('swfree.cAsk'),unit:'',lo:SWF_STROKES[0],hi:SWF_STROKES[1],step:1,v:d,sub:v?t('swfree.cSaved',{n:v}):t('swfree.cNone'),put:'swfCountPut('+calArg(x.id)+',+this.value)'})+'</div>'};
function swfCountPut(id,n){if(!calGet(id))return render();swfCountSet(id,n);haptic('ok');render()}
