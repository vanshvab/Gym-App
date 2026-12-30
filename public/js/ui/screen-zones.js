/* OVERHUMAN — thresholds and zones: the value, where it came from, its zones; a test; typing it in; a proposal
   Mockups Ivan said yes to on 23 Dec. The rules are domain/thresholds.js; this file draws and asks.
   Spec: docs/team/specs/bike.md 4 (2), docs/redesign/load-model.md 2.6. */

const THR_MAIN={bike:'power',run:'pace',swim:'css'};
const THR_NAME={power:'zones.power',pace:'zones.pace',css:'zones.css',hr:'zones.hr',max:'zones.max'};
const THR_LIM={power:[30,600],hr:[80,230],max:[100,240],pace:[120,900],css:[45,300]};   // what a person can mean: W, beats, seconds
const thrIsPace=k=>k==='pace'||k==='css';
const thrSport=(kind,sc)=>kind==='hr'||kind==='max'?'all':sc;
const thrMS=s=>{s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
/* a speed in m/s as time per km or per 100 m, and back */
const thrSec=(kind,v)=>(kind==='css'?100:1000)/v;
/* A value the way it is said: 250 W · 168 bpm · 4:12 min/km. bare: the number alone. */
function thrSay(kind,v,bare){
  const n=thrIsPace(kind)?thrMS(thrSec(kind,v)):fmtNum(Math.round(v));
  return bare?n:t(kind==='power'?'zones.w':kind==='pace'?'zones.paceKm':kind==='css'?'zones.pace100':'zones.bpm',{v:n});
}
const thrUnit=k=>t(k==='power'?'zones.wU':k==='pace'?'zones.kmU':k==='css'?'zones.m100U':'zones.bpmU');
/* A day of another year says the year: "20 Dec" would read as three days ago. */
const dateY=d=>d.slice(0,4)===today().slice(0,4)?calDate(d):fmtDate(d,{day:'numeric',month:'short',year:'numeric'}).replace(/\.? (\d{4}).*$/,' $1');
function thrSrc(r){return t(r.src==='test'?'zones.srcTest':r.src==='offer'?'zones.srcOffer':'zones.srcTyped',{date:dateY(r.from)})}
const thrKg=()=>((ST.profile||{}).bw||[])[0]||null;
const thrWkg=v=>fmtNum(Math.round(v/thrKg().kg*100)/100);
/* {v, sub, est} of a row: what is in force today, or what the app reads off the history */
function thrNow(kind,sc){
  const sp=thrSport(kind,sc), r=thrRec(kind,kind==='hr'||kind==='max'?sc:sp,today()); if(r)return{v:r.v,sub:thrSrc(r),rec:r};
  if(kind==='hr'){const h=hrOn(today(),sc);return h.thr?{v:h.thr,sub:t('zones.estAge'),est:true}:{v:null,sub:t(sc==='swim'?'zones.needM':'zones.needV')}}
  if(kind==='max'){const h=hrOn(today(),sc);return h.max?{v:h.max,sub:t((hrMaxFound(today())||{}).src==='seen'?'zones.seen':'zones.estAge'),est:true}:{v:null,sub:t('zones.needM')}}
  return{v:null,sub:t(kind==='power'?'zones.needP':'zones.needV')};
}
function thrRow(kind,sc,go){
  const n=thrNow(kind,sc);
  return uiRow({pic:uiPic(kind==='hr'||kind==='max'?'heart':SCOPE_ICON[sc]),raw:true,label:esc(t(THR_NAME[kind])),sub:esc((kind==='power'&&n.v&&thrKg()?t('zones.wkg',{v:thrWkg(n.v)})+' · ':'')+n.sub),
    value:n.v?(n.est?'≈ ':'')+thrSay(kind,n.v):t('zones.none'),chev:true,cls:'zn-row',onclick:go||"go('thrEdit',{kind:'"+kind+"',sc:'"+sc+"'})"});
}

/* ---------- zones ---------- */
const ZN_NAME=['zones.z1','zones.z2','zones.z3','zones.z4','zones.z5'], ZN_WHY=['zones.y1','zones.y2','zones.y3','zones.y4','zones.y5'];
function thrZones(kind,v){
  const b=zoneEdges(STW_ZKIND[kind],v), say=x=>thrSay(kind,x,1);
  const val=k=>thrIsPace(kind)?(k===0?t('zones.slower',{v:say(b[0])}):k===4?t('zones.faster',{v:say(b[3])}):say(b[k])+'–'+say(b[k-1])):
    k===0?t('zones.upTo',{v:fmtNum(b[0])}):k===4?t('zones.over',{v:fmtNum(b[3])}):fmtNum(b[k-1]+1)+'–'+fmtNum(b[k]);
  return'<div class="k-group"><div class="sectitle">'+esc(t(kind==='power'?'zones.zPower':kind==='hr'?'zones.zHr':'zones.zPace'))+'</div>'+
    uiList(ZN_NAME.map((n,k)=>uiRow({raw:true,cls:'zn-row',pic:'<i class="cal-zc" style="opacity:'+CAL_ZOP[k]+'"></i>',label:(k+1)+' · '+esc(t(n)),sub:esc(t(ZN_WHY[k])),value:val(k)+(thrIsPace(kind)?'':' '+thrUnit(kind))})))+'</div>';
}
/* The value over time as steps: it holds until the next one. */
function thrChart(l){
  if(l.length<2)return'';
  const W=formW(),H=92,T=today(),a=l[0].from,span=Math.max(1,loadDiff(a,T)),lo=Math.min.apply(null,l.map(r=>r.v)),hi=Math.max.apply(null,l.map(r=>r.v)),X=d=>4+loadDiff(a,d)/span*(W-50),Y=v=>H-26-(hi===lo?.5:(v-lo)/(hi-lo))*(H-50);
  let d='M'+X(a)+' '+Y(l[0].v), txt='', at=-99; const gap=l[0].from.slice(0,4)===T.slice(0,4)?48:76;
  l.forEach(function(r,k){const x=X(r.from);if(k)d+='H'+x.toFixed(1)+'V'+Y(r.v).toFixed(1);
    if(k===l.length-1||x-at>gap&&X(l[l.length-1].from)-x>gap){at=x;txt+='<text class="hi" x="'+(x+5).toFixed(1)+'" y="'+(Y(r.v)-7).toFixed(1)+'">'+esc(thrSay(r.kind,r.v,1))+'</text><text x="'+x.toFixed(1)+'" y="'+(H-3)+'">'+esc(dateY(r.from))+'</text>'}});
  return'<svg class="fm-ch" style="touch-action:auto" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(l.map(r=>dateY(r.from)+': '+thrSay(r.kind,r.v)).join(', '))+'"><path d="'+d+'H'+(W-14)+'" fill="none" stroke="var(--sport,var(--acc))" stroke-width="2.4"/>'+txt+'</svg>';
}
function viewZones(p){
  const sc=p&&THR_MAIN[p.sc]?p.sc:'bike', kind=THR_MAIN[sc], n=thrNow(kind,sc), hr=thrNow('hr',sc), kg=thrKg(), out=[];
  out.push(thrOfferCard(sc));
  out.push('<div class="card fm-card"><div class="fm-head"><b>'+esc(t(THR_NAME[kind]))+'</b>'+uiInfo({label:t('zones.infoT'),onclick:'thrInfo()'})+'</div>'+
    (n.v?'<div class="zn-big"><b>'+esc(thrSay(kind,n.v,1))+'</b> <span>'+esc(thrUnit(kind)+(kind==='power'&&kg?' · '+t('zones.wkgAt',{v:thrWkg(n.v),kg:fmtNum(kg.kg,{maximumFractionDigits:1})}):''))+'</span></div><p class="sm muted">'+esc(n.sub)+'</p>'+thrChart(thrHistory(kind,sc))+'<p class="sm muted">'+esc(t('zones.since'))+'</p>'
      :'<p class="sm muted">'+esc(n.sub)+'</p>')+
    '<div class="zn-two">'+uiBtn(t('zones.test'),"go('thrTest',{kind:'"+kind+"',sc:'"+sc+"'})",'')+uiBtn(t('zones.type'),"go('thrEdit',{kind:'"+kind+"',sc:'"+sc+"'})",'')+'</div></div>');
  if(n.v)out.push(thrZones(kind,n.v));
  if(hr.v)out.push(thrZones('hr',hr.v));
  out.push(uiList([thrRow('hr',sc),thrRow('max',sc),kind==='power'&&kg?uiRow({pic:uiPic('weight'),raw:true,label:esc(t('zones.weight')),sub:esc(t('zones.weightSub',{date:calDate(kg.date)})),value:t('zones.kg',{v:fmtNum(kg.kg,{maximumFractionDigits:1})})}):''].filter(Boolean)));
  return uiScreen({title:t('zones.title'),body:sportIn(sc,uiBlocks(out.filter(Boolean)))});
}
function thrInfo(){sheet('<h3>'+esc(t('zones.infoT'))+'</h3>'+['zones.info1','zones.info2','zones.info3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}

/* ---------- a proposal: was → would be, from which workout; one at a time ---------- */
const thrOffersFor=sc=>thrOffers(today()).filter(o=>o.sport===sc||o.sport==='all');
/* kind: only a proposal of that kind (the power curve shows the one for power); without it, the first of the sport. */
function thrOfferCard(sc,kind){
  const o=thrOffersFor(sc).find(x=>!kind||x.kind===kind); if(!o)return'';
  const est=o.kind==='hr'&&o.was!=null&&!thrRec('hr',o.sport,today());   // compared with the app's own estimate
  const a=o.act&&(ST.activities||[]).find(x=>x.id===o.act), v=thrSay(o.kind,o.v), d=o.date?calDate(o.date):'';
  const why=o.kind==='power'?t(a&&(a.best||{})[1200]>0?'zones.whyP20':'zones.whyPower',{date:d,v:thrSay('power',a?pwr20(a):o.v/THR_TEST20),n:v}):t(o.kind==='pace'?'zones.whyPace':o.kind==='css'?'zones.whyCss':o.kind==='hr'?'zones.whyHr':'zones.whyMax',{date:d,n:v});
  return'<div class="card fm-card zn-offer"><b>'+esc(t(o.kind==='max'?'zones.offerMax':est?'zones.offerEst':o.was==null?'zones.offerNew':'zones.offerT'))+'</b><div class="zn-was">'+(o.was==null?'':'<span><small>'+esc(t('zones.now'))+'</small><b>'+(est?'≈ ':'')+esc(thrSay(o.kind,o.was,1))+'</b></span>'+icon('fwd',18))+
    '<span><small>'+esc(t(o.was==null?THR_NAME[o.kind]:'zones.willBe'))+'</small><b>'+esc(v)+'</b></span></div><p class="sm muted">'+esc(why+' '+t('zones.offerEnd'))+'</p>'+
    '<div class="zn-two">'+uiBtn(t('zones.yes',{v:v}),"thrOfferYes('"+o.kind+"','"+sc+"')",'primary')+uiBtn(t('zones.no'),"thrOfferNo('"+o.kind+"','"+sc+"')",'')+'</div></div>';
}
function thrOfferYes(kind,sc){const o=thrOffersFor(sc).find(x=>x.kind===kind);if(!o)return;const r=thrSet(o.kind,o.sport,o.kind==='power'||o.kind==='hr'||o.kind==='max'?Math.round(o.v):o.v,today(),'offer');render();thrSaved(r)}
function thrOfferNo(kind,sc){const o=thrOffersFor(sc).find(x=>x.kind===kind);if(!o)return;thrDecline(o);render()}
function thrSaved(r){toast(t('zones.saved',{v:thrSay(r.kind,r.v)}),{kind:'ok',action:{label:t('zones.undo'),fn(){thrOff(r.id);render()}}})}

/* ---------- typing it in, and the test: screens of their own ---------- */
const thrDraftId=(p,test)=>(test?'thrT:':'thr:')+p.kind+':'+p.sc;
function thrForm(p,test){
  /* what is typed survives the app being stopped (ui/form-draft.js) */
  setTimeout(function(){const c=NAV[NAV.length-1];if(c&&c.screen===(test?'thrTest':'thrEdit')&&document.getElementById('th_d')){uiFormDraft(thrDraftId(p,test),'.k-screen');const d=$('#th_d');if(($('#th_dt')||{}).value!=='1')d.value=today();if(test)thrTestSay()}},0);
}
const thrF=(id,l,v,mode,aria)=>uiField({id:id,label:l,aria:aria,value:v,mode:mode||'numeric',oninput:'thrTyped(this)'});
const thrTime=(id,l,v)=>'<div class="k-group"><div class="k-sec">'+esc(l)+'</div><div class="zn-two">'+thrF(id+'m',t('zones.minutes'),v?Math.floor(v/60):'','',l+', '+t('zones.minutes').toLowerCase())+thrF(id+'s',t('zones.seconds'),v?String(Math.round(v)%60).padStart(2,'0'):'','',l+', '+t('zones.seconds').toLowerCase())+'</div></div>';
function thrParams(p){p=p||{};const sc=THR_MAIN[p.sc]?p.sc:'bike';return{sc:sc,kind:p.kind==='hr'||p.kind==='max'?p.kind:THR_MAIN[sc]}}
/* The day is today until the person moves it: a draft picked up on Wednesday must not keep Friday's date. */
function thrDateField(){return uiField({id:'th_d',type:'date',label:t('zones.from'),value:today(),oninput:"$('#th_dt').value='1';thrTyped(this)"})+uiHidden('th_dt','')}
function viewThrEdit(p){
  p=thrParams(p); const k=p.kind, n=thrNow(k,p.sc), v=n.rec?n.v:null, l=thrHistory(k,p.sc).reverse(); thrForm(p);
  const sec=v&&thrIsPace(k)?Math.round(thrSec(k,v)):0;
  const body=[uiStack(thrIsPace(k)?thrTime('th_v',thrUnit(k),sec):thrF('th_v',t(THR_NAME[k])+', '+thrUnit(k),v?Math.round(v):''),thrDateField(),
    '<p class="sm muted">'+esc(t('zones.since'))+'</p><p class="sm bad" id="th_err" role="alert"></p>',k==='hr'&&p.sc!=='swim'?uiBtn(t('zones.test'),"go('thrTest',{kind:'hr',sc:'"+p.sc+"'})",''):'')];
  if(l.length)body.push('<div class="k-group"><div class="k-sec">'+esc(t('zones.history'))+'</div>'+uiList(l.map(r=>uiRow({raw:true,cls:'zn-hist',label:esc(thrSay(k,r.v)),sub:esc(thrSrc(r)),
    end:'<button type="button" class="iconbtn" aria-label="'+esc(t('zones.del')+': '+thrSay(k,r.v))+'" onclick="thrDel(\''+safeId(r.id)+'\')">'+icon('trash',18)+'</button>'})))+'</div>');
  return uiScreen({title:t(THR_NAME[k]),body:sportIn(p.sc,uiBlocks(body)),bar:uiBtn(t('zones.save'),'thrSave()','primary k-idle grow',' data-save')});
}
function thrTyped(f){uiDirty(f);const e=$('#th_err');if(e)e.textContent='';if($('#th_res'))thrTestSay()}
const thrNum=id=>decNum(($('#'+id)||{}).value), thrTimeOf=id=>{const c=/^\s*(\d{1,2}):(\d{1,2})\s*$/.exec(($('#'+id+'m')||{}).value||'');   // 5:00 written whole into the first box is five minutes
  const m=c?+c[1]:thrNum(id+'m'), s=c?+c[2]:thrNum(id+'s');return m==null&&s==null?null:s>=60||s<0||m<0?NaN:(m||0)*60+(s||0)};
/* {v} in the domain's unit, or {err} in words */
function thrRead(kind,x){
  const L=THR_LIM[kind], f=thrIsPace(kind)?thrMS:fmtNum; if(x!==x)return{err:t('zones.badSec')};
  if(x!=null&&!thrIsPace(kind))x=Math.round(x);
  return x!=null&&x>=L[0]&&x<=L[1]?{v:thrIsPace(kind)?thrSec(kind,x):x}:{err:t('zones.bad',{a:f(L[0]),b:f(L[1])})};
}
/* The threshold heart rate is below the highest one: a slip in either is said, not stored. */
function thrClash(p,v,d){
  if(p.kind!=='hr'&&p.kind!=='max')return'';
  const o=thrRec(p.kind==='hr'?'max':'hr',p.sc,d); if(!o||(p.kind==='hr'?v<o.v:v>o.v))return'';
  return t(p.kind==='hr'?'zones.badHr':'zones.badMax',{v:thrSay(o.kind,o.v)});
}
function thrStore(p,got,src,test){
  const d=($('#th_d')||{}).value, err=got.err||(!calDay(d)||d>today()?t('zones.badDate'):thrClash(p,got.v,d));
  if(err){const e=$('#th_err');if(e)e.textContent=err;return}
  const r=thrSet(p.kind,thrSport(p.kind,p.sc),got.v,d,src);uiFormDone(thrDraftId(p,test));navBack();thrSaved(r);
}
function thrSave(){const p=thrParams(calNav());thrStore(p,thrRead(p.kind,thrIsPace(p.kind)?thrTimeOf('th_v'):thrNum('th_v')),'typed')}
function thrDel(id){const r=(ST.thr||{})[id];if(!r)return;confirmSheet(t('zones.delQ',{v:thrSay(r.kind,r.v)}),t('zones.delB'),t('zones.delOk'),function(){thrOff(id);closeSheet();render()})}

const THR_STEPS={power:['zones.tP1','zones.tP2','zones.tP3'],pace:['zones.tR1','zones.tR2','zones.tR3'],css:['zones.tS1','zones.tS2','zones.tS3'],hr:['zones.tH1','zones.tH2','zones.tH3']};
/* There is no heart-rate test in the water: 30 minutes at full effort is not something to ask of a swimmer. */
function thrTestOf(p){p=thrParams(p);if(p.kind==='max')p.kind='hr';if(p.kind==='hr'&&p.sc==='swim')p.kind='css';return p}
function viewThrTest(p){
  p=thrTestOf(p); const k=p.kind; thrForm(p,1);
  const f=k==='css'?thrTime('th_a',t('zones.f400'))+thrTime('th_b',t('zones.f200')):k==='pace'?thrTime('th_a',thrUnit(k)):thrF('th_a',k==='power'?t('zones.fP'):t(THR_NAME.hr)+', '+thrUnit(k),'');
  return uiScreen({title:t('zones.testT'),body:sportIn(p.sc,uiBlocks(['<div class="card fm-card"><ol class="zn-steps">'+THR_STEPS[k].map(s=>'<li>'+esc(t(s))+'</li>').join('')+'</ol><p class="sm muted">'+esc(t('zones.tSafe')+(p.sc==='swim'?' '+t('zones.tSwim'):''))+'</p></div>',
    uiStack(f,thrDateField(),'<p class="sm" id="th_res" role="status"></p><p class="sm bad" id="th_err" role="alert"></p>')])),bar:uiBtn(t('zones.save'),'thrTestSave()','primary k-idle grow',' data-save')});
}
/* What the fields come to: {v, say} or {err}; null while they are empty. */
function thrTestRead(p){
  if(p.kind==='css'){
    const a=thrTimeOf('th_a'), b=thrTimeOf('th_b'); if(a==null&&b==null)return null;if(a==null||b==null)return{err:t('zones.need2')};if(a!==a||b!==b)return{err:t('zones.badSec')};
    const v=thrCss(a,b); if(!v)return{err:t('zones.bad42')};
    const r=thrRead('css',thrSec('css',v)); return r.err?r:{v:v,say:t('zones.resV',{n:thrSay('css',v)})};
  }
  const x=p.kind==='pace'?thrTimeOf('th_a'):thrNum('th_a'); if(x==null)return null;
  const r=thrRead(p.kind,x); if(r.err)return r;
  if(p.kind==='power'){const v=Math.round(r.v*THR_TEST20);return{v:v,say:t('zones.resP',{v:thrSay('power',r.v),n:thrSay('power',v)})}}
  return{v:r.v,say:t('zones.resV',{n:thrSay(p.kind,r.v)})};
}
const thrTestP=()=>thrTestOf(calNav());
function thrTestSay(){const r=thrTestRead(thrTestP()),e=$('#th_res');if(e)e.textContent=r&&r.say||''}
function thrTestSave(){const p=thrTestP();thrStore(p,thrTestRead(p)||(p.kind==='css'?{err:t('zones.need2')}:thrRead(p.kind,null)),'test',1)}
[['thr','thrEdit'],['thrT','thrTest']].forEach(x=>uiFormDef(x[0],{get title(){return t(x[1]==='thrTest'?'zones.testT':'zones.title')},open:function(f,id){const k=String(id||'').split(':');go('zones',{sc:k[2]});go(x[1],{kind:k[1],sc:k[2]})}}));

/* ---------- on a sport's page ---------- */
function thrProfile(sc){
  if(!THR_MAIN[sc])return'';
  const go="go('zones',{sc:'"+sc+"'})", R=calList().filter(x=>x.kind==='race'&&x.sport===sc&&!x.skip&&x.date>=today())[0], d=R?loadDiff(today(),R.date):0;
  return'<div class="k-group"><div class="sectitle">'+esc(t(sc==='bike'?'zones.secBike':sc==='run'?'zones.secRun':'zones.secSwim'))+'</div>'+thrOfferCard(sc)+
    uiList([thrRow(THR_MAIN[sc],sc,go),thrRow('hr',sc,go),sc==='bike'?curveRow():'',typeof rtcRow==='function'?rtcRow(sc):'',R?uiRow({pic:uiPic('calendar'),raw:true,label:esc(calName(R)+' · '+calDate(R.date)),sub:esc(d?t('zones.raceIn',{n:d}):t('cal.today')),chev:true,onclick:"go('calItem',{id:"+calArg(R.id)+"})"}):''].filter(Boolean))+'</div>';
}
