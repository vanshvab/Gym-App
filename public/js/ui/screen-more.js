/* OVERHUMAN — running plans that hold the usual week, and a trail climbed step by step (Ivan, 30 Dec, of the picture
   bez-startu-i-treil: «Гарно. Подобається», «Кльово виглядає біг, публікуй»)

     stmTiles(sc, few)     the programs to keep the form, run faster and run hills among those with no start
     stmLead(sc)           "Keep your form" on top, for someone who already runs
     stmBody(sc, D)        the last question of such a plan: its weeks, how much, which fast run; {body, bar}
     stmTrailExtra(D)      under a trail's two numbers: where the person has climbs
     stmTimeUp(p)          a trail's weeks by time and climb
     stmC25k()             the nine weeks from nothing, a strip each

   What is counted is domain/start-more.js; the steps are ui/screen-start.js. Surfaces are neutral, the sport's hue marks the
   line, the slider and the choice. */

const STM_HILL='M0 36V28C8 26 12 14 20 13S28 21 36 20S48 3 58 3S70 19 78 18S92 26 100 27V36Z';
const STM_DOWNS='M0 36V30H10L18 6L38 30L46 6L66 30L74 6L94 30H100V36Z';
const STM_NAME={keep:'smore.keep',fast:'smore.fast',hills:'smore.hills'}, stmName=m=>t(STM_NAME[m]);
/* The weeks of a mode for this person, once a day per state. */
const stmLook=(sc,mode)=>stMemo('stmLook:'+sc+mode,[today()],()=>stmBuild({sport:sc,mode:mode,days:splUsual(sc),pain:false}));
const stmRunsOf=weeks=>Math.max(0,...weeks.map(w=>(w.slots||[]).length));

/* ---------- the programs ---------- */
function stmTiles(sc,few){
  if(sc==='bike')return bkfTiles();        // the ride's own programs (ui/bike-free.js)
  if(sc==='swim')return swfTiles(few);     // the swim's (ui/swim-free.js)
  if(sc!=='run')return'';
  const tile=(m,s,pic)=>'<button type="button" class="spw-p stm-p" id="stm'+m+'" onclick="stfGo(\''+sc+"','"+m+'\')"><b>'+esc(stmName(m))+'</b><small>'+esc(s)+'</small><span class="spw-tag">'+esc(t(few?'sfree.baseFew':'spown.ready'))+'</span>'+pic+'</button>';
  return(stmLeads(sc,few)?'':tile('keep',t('smore.keepSub'),splDraw([[1,.6],[1,.6],[1,.6],[1,.42],[1,.6],[1,.6],[1,.6],[1,.42]])))+tile('fast',t('smore.fastSub'),SPL_DRAW.int())+tile('hills',t('smore.hillsSub'),splDrawP(STM_HILL));
}
const stmLeads=(sc,few)=>sc==='run'&&!few&&stpBase(sc).level!=='new';
function stmLead(sc){
  const S=stmLook(sc,'keep'), l=S.b?S.b.weeks:[], full=l.find(w=>!w.light);
  return'<button type="button" class="card spw-top" id="stmkeep" onclick="stfGo(\''+sc+'\',\'keep\')"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async"><span class="spw-tag">'+esc(t('spown.fits'))+'</span><h3>'+esc(stmName('keep'))+'</h3><p>'+esc(t('smore.keepSub'))+
    (full?'<br>'+esc(t('smore.keepLine',{n:full.slots.length,km:splKm(S.b.top.week)})):'')+'</p>'+(l.length?splRoute(l.map(stpKm),{w:200,h:54,id:'keep'}):'')+'</button>';
}

/* ---------- the last question ---------- */
/* A ride's and a swim's programs have questions of their own, where among them (ui/bike-free.js, ui/swim-free.js). */
const stmQOf=(sc,D)=>sc==='bike'&&bkfIs(D.mode)?bkfQ(D):sc==='swim'&&swfIs(D.mode)?swfQ(D):({sport:sc,mode:D.mode,amt:D.amt,days:D.days,pain:D.pain==='yes',longOn:D.longOn,fast:D.mode==='keep'?(D.fk==='none'?0:1):D.mode==='fast'?(D.fk==='1'||D.fk==='2'?+D.fk:stpFastMax(stpBase(sc).level,D.pain==='yes',D.days)):1,kinds:D.mode==='keep'&&(D.fk==='tempo'||D.fk==='int')?[D.fk]:null});
const stmPut=(sc,o)=>{splPut(sc,o);haptic('tap');render()};
function stmBody(sc,D){
  if(sc==='bike')return bkfBody(D);if(sc==='swim')return swfBody(D);
  const q=stmQOf(sc,D), S=stmBuild(q); if(S.stop)return{body:splStopCard(sc,S.stop),bar:''};
  const W=S.b.weeks, l=W.map(stpKm), was=S.Q.H.week, less=S.b.top.week<was*.95, time=Math.max(...W.map(w=>w.slots.reduce((a,s)=>a+s.min,0))), fig=(v,s)=>'<div><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>', runs=stmRunsOf(W), rec=stpFastMax(S.o.base.level,q.pain,q.days);
  let body='<div class="card"><div class="spw-hd"><b>'+esc(stmName(D.mode))+'</b><span'+(less?' class="ok"':'')+'>'+esc(t(less?'smore.lighter':'smore.same'))+'</span></div>'+splRoute([was].concat(l),{h:104,id:'stm',label:splRtAria(l)})+
    '<div class="spw-ax"><span>'+esc(t('smore.now',{km:splKm(was)}))+'</span><span>'+esc(D.mode==='keep'?t('smore.then'):t('smore.weeks',{n:W.length}))+'</span></div><div class="spw-f">'+fig(splKm(S.b.top.week),t('smore.km'))+fig(String(runs),t('smore.runs',{n:runs}).replace(/^\d+\s*/,''))+fig(splHM(time),t('smore.time'))+'</div></div>';
  if(S.none)body+='<div class="card spl-ask" id="stmthin"><h3>'+esc(t('smore.thinT'))+'</h3><p>'+esc(t('smore.thin',{km:splKm(was)}))+'</p></div>';
  if(D.mode==='keep'){
    const kind=D.fk==='none'||D.fk==='int'?D.fk:'tempo', T=(v,b,s,pic)=>splTile({radio:1,on:kind===v,b:t(b),s:t(s),pic,go:"stmPut('"+sc+"',{fk:'"+v+"'})"});
    body+=splGroup(t('smore.amount'),uiSeg({id:'stmamt',label:t('smore.amount'),cur:stmAmt(D.amt),fit:true,act:"stmPut('"+sc+"',{amt:{v}})",items:[['min',t('smore.aMin')],['need',t('smore.aNeed')],['now',t('smore.aNow')]]}))+
      splGroup(t('smore.oneFast'),splTiles3(t('smore.oneFast'),[T('tempo','spown.kTempo','smore.tempoS',SPL_DRAW.tempo()),T('int','spown.kInt','smore.intS',SPL_DRAW.int()),T('none','smore.none','smore.noneS',splDraw([[10,.4]]))]))+
      '<p class="spl-p">'+esc(t('smore.keepWhy'))+'</p>';
  }else if(D.mode==='fast'){
    const cur=Math.min(q.fast,stmFastMax('fast',S.o.base.level,q.pain,q.days));
    body+=splGroup(t('smore.nFast'),uiSeg({id:'stmfast',label:t('smore.nFast'),cur:String(cur),fit:true,act:"stmFast('"+sc+"',{v})",items:[['1','1'],['2','2']]}))+'<p class="spl-p">'+esc(cur>rec?t(S.o.base.level==='new'?'smore.twoNew':'smore.twoDays'):t('smore.fastWhy'))+'</p>';
  }else{
    const up=[].concat(...W.map(w=>w.slots.filter(s=>s.f==='hill').map(s=>s.st[s.st.length-2][0])));
    if(q.pain||up.length)body+='<p class="spl-p">'+esc(q.pain?t('smore.painNote'):t('smore.hillsWhy',{a:up[0],b:up[up.length-1]}))+'</p>';
  }
  if(stpOn(sc)&&stpOn(sc).to>=today())body+='<p class="spl-p">'+esc(t('splan.replaces'))+'</p>';
  return{body:'<div class="spw">'+body+'</div>',bar:uiBtn(t('splan.make'),"splMake('"+sc+"','mid')",'primary grow')};
}
function stmFast(sc,v){
  const D=splDraft(sc); if(+v>stmFastMax(D.mode,stpBase(sc).level,D.pain==='yes',D.days)){toast(t('splan.fastPain'),{kind:'warn'});return}
  stmPut(sc,{fk:String(v)});
}

/* ---------- a plan in force ---------- */
const stmHero=(p,k)=>t('smore.hero',{n:k}).replace(/^\d+\s*/,'');
const stmSix=p=>(STM_MODE[stmMode(p)]||{}).WEEKS===6;
const stmMoreT=p=>t(stmSix(p)?'smore.more6':'sfree.more'), stmMoreDone=p=>t(stmSix(p)?'smore.more6Done':'sfree.moreDone');
/* How much, on the screen the plan is set up on: a held week has shares of itself, not sizes. */
function stmTune(sc,p,c){
  if(sc==='bike')return bkfTune(p,c);if(sc==='swim')return swfTune(p,c);
  return stmMode(p)!=='keep'?'':splGroup(t('smore.amount'),uiSeg({id:'stmamt',label:t('smore.amount'),cur:stmAmt(c.amt),fit:true,act:"splTunePut('"+sc+"',{st_amt:{v}})",items:[['min',t('smore.aMin')],['need',t('smore.aNeed')],['now',t('smore.aNow')]]}));
}

/* ---------- a trail ---------- */
/* The three places as tiles; put: what a choice calls, with {v} for the place. */
function stmGroundTiles(cur,put){
  const T=(v,b,s,pic)=>splTile({radio:1,on:cur===v,b:t(b),s:t(s),pic,go:put.replace('{v}',"'"+v+"'")});
  return splGroup(t('smore.ground'),splTiles3(t('smore.ground'),[T('hills','smore.gHills','smore.gHillsS',splDrawP(STM_HILL)),T('hill','smore.gHill','smore.gHillS',SPL_DRAW.hill()),T('flat','smore.gFlat','smore.gFlatS',splDrawP('M0 36L100 10V36Z'))]))+
    '<p class="spl-p">'+esc(t({hills:'smore.pHills',hill:'smore.pHill',flat:'smore.pFlat'}[cur]))+'</p>';
}
/* The course as a line of hills, higher the more it climbs in a kilometre. */
function stmCourse(km,up){
  const h=Math.max(.12,Math.min(1,(km>0?up/km:0)/60)), y=v=>(104-v*h).toFixed(1);
  return'M0 '+y(18)+'C30 '+y(22)+' 44 '+y(56)+' 74 '+y(60)+'S110 '+y(32)+' 134 '+y(38)+'S178 '+y(92)+' 204 '+y(90)+'S240 '+y(48)+' 262 '+y(52)+'S300 '+y(24)+' 322 '+y(20);
}
function stmCourseSvg(km,up){
  const d=stmCourse(km,up);
  return'<svg class="stm-c" viewBox="0 0 322 108" aria-hidden="true"><path d="'+d+'V108H0Z" fill="var(--sport)" opacity=".16"/><path d="'+d+'" fill="none" stroke="var(--sport)" stroke-width="3" stroke-linecap="round"/></svg>';
}
const STM_SL={km:[5,60,1],up:[100,4000,50]};
/* A number typed or slid: the field is the answer, the scale beside it follows and leads it. */
function stmScale(k,id,name,v){
  const [lo,hi,step]=STM_SL[k], x=clamp(+v||lo,lo,hi);
  return'<div class="spw-tr"><input type="range" class="spw-r" id="'+id+'_r" data-nodraft data-for="'+id+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+x+'" style="--at:'+((x-lo)/(hi-lo)*100).toFixed(1)+'%" aria-label="'+esc(t(name))+'" oninput="stmSlid(this)"></div>';
}
function stmSlid(r){const f=document.getElementById(r.dataset.for);f.value=r.value;f.dispatchEvent(new Event('input',{bubbles:true}))}
function stmTimeOf(eff){const v=stpBase('run').kmh;return eff>0&&v>0?t('smore.timeAbout',{time:splHM(eff/v*60)}):''}
/* What follows the two numbers as they change (stfEffLive, ui/screen-free.js). */
function stmLive(km,up){
  [['sp_km',km],['sp_up',up]].forEach(([id,v])=>{const r=document.getElementById(id+'_r');if(!r)return;if(document.activeElement!==r)r.value=v;r.style.setProperty('--at',(r.value-r.min)/(r.max-r.min)*100+'%')});
  const l=document.querySelectorAll('.stm-c path'), d=stmCourse(km,up);if(l.length){l[0].setAttribute('d',d+'V108H0Z');l[1].setAttribute('d',d)}
  const x=document.getElementById('stmtime');if(x)x.textContent=stmTimeOf(stfEff(km,up));
}
/* The weeks of a trail by what they ask of the legs: how long and how high. */
function stmTimeUp(p){
  if(!(p.goal.up>0)||p.sports[0]==='bike')return'';
  const l=p.weeks.map(w=>({w:w.w,min:(w.slots||[]).reduce((a,s)=>a+s.min,0),up:stmUpOf(w)})), mt=Math.max(1,...l.map(x=>x.min)), mu=Math.max(1,...l.map(x=>x.up)), now=today()>=p.from?splNow(p):-1;
  return'<div class="card" id="stmtw"><div class="spw-hd"><b>'+esc(t('smore.twT'))+'</b></div><div class="stm-k"><span><i></i>'+esc(t('smore.twTime'))+'</span><span><i class="u"></i>'+esc(t('smore.twUp'))+'</span></div>'+
    l.map((x,i)=>'<div class="stm-w'+(i===now?' now':'')+'" role="img" aria-label="'+esc(t('smore.twRow',{w:x.w,time:splHM(x.min),up:fmtNum(x.up)}))+'"><span>'+esc(t('spown.wk',{n:x.w}))+'</span><span class="q"><i style="width:'+Math.round(x.min/mt*100)+'%"></i><i class="u" style="width:'+Math.round(x.up/mu*100)+'%"></i></span><b>'+Math.floor(x.min/60)+':'+String(Math.round(x.min%60)).padStart(2,'0')+'</b><span class="r">'+esc(t('sfree.upM',{n:fmtNum(x.up)}))+'</span></div>').join('')+
    '<p class="spl-note">'+esc(t('smore.twNote'))+'</p></div>';
}

/* ---------- from nothing ---------- */
function stmC25k(){
  const W=stfC25k(stpFrom(),[1,3,5]);
  return'<div class="card" id="stmc25k"><div class="spw-hd"><b>'+esc(t('smore.c25kT'))+'</b><span>'+esc(t('smore.c25kS'))+'</span></div><div class="stm-k"><span><i></i>'+esc(t('smore.run'))+'</span><span><i class="u"></i>'+esc(t('smore.walk'))+'</span></div>'+
    W.map(w=>{const s=w.slots[2], l=[];(s.st||[]).slice(1,-1).forEach(x=>{if(Array.isArray(x[1]))for(let i=0;i<x[0];i++)x[1].forEach(y=>l.push(y));else l.push(x)});
      return'<div class="stm-n"><span>'+esc(t('spown.wk',{n:w.w}))+'</span><span class="b" aria-hidden="true">'+l.map(x=>'<i class="'+(x[0]==='work'?'':'u')+'" style="width:'+(x[1]/60/30*100).toFixed(1)+'%"></i>').join('')+'</span><span class="r">'+esc(t('sfree.runMin',{n:fmtNum(s.run)}))+'</span></div>'}).join('')+
    '<p class="spl-note">'+esc(t('smore.c25kLast'))+'</p></div>';
}
