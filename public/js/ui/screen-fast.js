/* OVERHUMAN — a runner's and a swimmer's fastest times: each distance, its time and pace, a span of days, and the seasons
   (Ivan, 29 Dec: «У нас повинно це бути теж, це обов'язково» — the best results with records and past seasons for bike,
   run and swim; the bike has its power curve, ui/screen-curve.js). The times are domain/endur-records.js; this file draws
   them. Nothing here is estimated: a distance nobody covered stays empty. */

const FAST_NAME={1000:'fast.km1',1609:'fast.mile',5000:'fast.km5',10000:'fast.km10',21097:'fast.half',42195:'fast.full',100:'fast.m100',200:'fast.m200',400:'fast.m400',800:'fast.m800',1500:'fast.m1500'};
const FAST_SEASON={run:[5000,10000,1000,21097,1609,42195],swim:[100,400,200,1500,800]};   // which three a season shows first
const fastSp=p=>{const v=(p||{}).sc;return v==='swim'||v==='bike'?v:'run'};
const fastPer=()=>{const v=viewOf('fast.per','all');return CURVE_PER.indexOf(v)>=0?v:'all'};
function fastPerSet(v){viewSet('fast.per',v);render()}
const fastLen=m=>t(FAST_NAME[m]||'fast.m',{n:fmtNum(m)});
/* 4:05, 23:48, 1:41:07 */
const fastTime=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+r:m+':'+r};
/* a runner's pace per km, a swimmer's per 100 m */
const fastPace=(sp,x)=>t(sp==='swim'?'zones.pace100':'zones.paceKm',{v:thrMS(x.sec/(x.m/(sp==='swim'?100:1000)))});

/* ---------- one record page for the three sports ----------
   A run or a swim has its fastest times (domain/endur-records.js fastBest), a ride its best watts (pwrCurve) at the lengths
   the power curve's table shows. One shape for the page: {k, len, big, sub, date, id, v, how} — v is what "better"
   compares: seconds for a run or a swim (fewer is better), watts for a ride (more is better). */
const FAST_BIKE=[5,60,300,1200,3600];
function fastRecs(sp,from,to){
  if(sp==='bike')return pwrCurve(from,to).filter(x=>FAST_BIKE.indexOf(x.s)>=0).map(x=>({k:x.s,len:curveLen(x.s),big:t('act.w',{v:fmtNum(x.w)}),sub:x.wkg==null?'':t('fast.wkg',{v:fmtNum(x.wkg,{minimumFractionDigits:1,maximumFractionDigits:1})}),date:x.date,id:x.id,v:x.w,how:''}));
  return fastBest(sp,from,to).map(x=>({k:x.m,len:fastLen(x.m),big:fastTime(x.sec),sub:fastPace(sp,x),date:x.date,id:x.id,v:x.sec,how:x.how}));
}
const fastBetter=(sp,a,b)=>sp==='bike'?a>b:a<b;
const fastGap=(sp,now,was)=>sp==='bike'?t('act.w',{v:fmtNum(Math.round(now-was))}):(was-now<60?t('fast.sec',{n:fmtNum(Math.round(was-now))}):fastTime(was-now));
/* The record most worth saying first: the newest one that beat an older best (its longest distance), else the newest best. */
function fastHero(sp,recs){
  const l=(sp==='bike'?pwrRides():fastActs(sp)).slice(-40).reverse();
  for(const a of l){
    const nw=sp==='bike'?pwrNew(a.id).filter(x=>FAST_BIKE.indexOf(x.s)>=0).map(x=>({k:x.s,was:x.was,wd:x.date})):fastNew(a.id).map(x=>({k:x.m,was:x.was,wd:x.date}));
    for(let i=nw.length-1;i>=0;i--){const x=nw[i], r=recs.find(o=>o.k===x.k&&o.id===a.id);if(r)return Object.assign({},r,{was:x.was,wd:x.wd})}
  }
  return recs.reduce((b,o)=>!b||o.date>b.date?o:b,null);
}
function fastHeroCard(sp,h){
  if(!h)return'';
  const k=h.was!=null?'fast.heroNew':'fast.heroBest';
  return'<button type="button" class="card bt-hero" aria-label="'+uiAttr(esc(t(k)+': '+h.len+', '+h.big+'. '+t('fast.open')))+'" onclick="go(\'act\',{id:'+calArg(h.id)+'})">'+
    '<span class="bt-kick">'+icon('star',16)+'<span>'+esc(t(k)+' · '+dateY(h.date))+'</span></span>'+
    '<b class="bt-big">'+esc(h.big)+'</b><span class="bt-what">'+esc([h.len,h.sub].filter(Boolean).join(' · '))+'</span>'+
    (h.was!=null?'<span class="bt-gain">'+esc(t(sp==='bike'?'fast.gainW':'fast.gainT',{d:fastGap(sp,h.v,h.was),date:dateY(h.wd)}))+'</span>':'')+'</button>';
}
/* Every record as a tile: the distance, the result, its pace or W/kg, the day. A tap opens
   that workout. Over a shorter period a tile under the all-time best says that best instead of its day. */
function fastTiles(sp,recs,top,per){
  return'<div class="bt-grid">'+recs.map(function(x){
    const b=per==='all'?null:top.find(o=>o.k===x.k&&fastBetter(sp,o.v,x.v));
    return'<button type="button" class="bt-tile" aria-label="'+uiAttr(esc(x.len+': '+x.big+(x.sub?', '+x.sub:'')+', '+dateY(x.date)+'. '+t('fast.open')))+'" onclick="go(\'act\',{id:'+calArg(x.id)+'})">'+
      '<span class="bt-len"><span>'+esc(x.len)+'</span>'+'</span><b>'+esc(x.big)+'</b><small>'+esc(x.sub||'\u00a0')+'</small><small class="bt-d">'+esc(b?t('fast.ever',{time:b.big}):dateY(x.date))+'</small></button>'}).join('')+'</div>';
}
/* Progress by year at one distance: a bar a year, longer is faster (or stronger), the best year in the sport's colour.
   Years a few per cent apart would draw the same bar from zero, so the slowest year is half the width and the
   fastest the whole of it; the figure beside each bar is the measure. */
function fastProg(sp){
  const ys=fastSeasons(sp).slice().reverse(); if(ys.length<2)return'';
  const of=y=>sp==='bike'?y.best.map(x=>({k:x.s,v:x.w})):y.best.map(x=>({k:x.m,v:x.sec}));
  const ks=(sp==='bike'?[1200,300,3600]:FAST_SEASON[sp]).filter(k=>ys.filter(y=>of(y).some(x=>x.k===k)).length>=2); if(!ks.length)return'';
  const k0=+viewOf('fast.d.'+sp,0), k=ks.indexOf(k0)>=0?k0:ks[0], name=m=>sp==='bike'?curveLen(m):fastLen(m);
  const row=ys.map(y=>({y:y.y,x:of(y).find(o=>o.k===k)})).filter(r=>r.x), sc=r=>sp==='bike'?r.x.v:1/r.x.v, hi=Math.max.apply(null,row.map(sc)), lo=Math.min.apply(null,row.map(sc)), wid=r=>hi>lo?50+50*(sc(r)-lo)/(hi-lo):100;
  const best=row.reduce((b,r)=>!b||fastBetter(sp,r.x.v,b.x.v)?r:b,null), first=row[0], say=v=>sp==='bike'?t('act.w',{v:fmtNum(v)}):fastTime(v);
  return'<div class="k-group"><div class="sectitle">'+esc(t('fast.prog'))+'</div><div class="card fm-card bt-prog">'+
    uiChips(ks.map(m=>[String(m),name(m)]),String(k),'fastProgSet')+
    '<div class="bt-yrs">'+row.map(r=>'<div class="bt-yr'+(r===best?' on':'')+'"><span>'+esc(r.y)+'</span><i aria-hidden="true"><u style="width:'+wid(r).toFixed(1)+'%"></u></i><b>'+esc(say(r.x.v))+'</b></div>').join('')+'</div>'+
    (best!==first?'<p class="sm muted">'+esc(t(sp==='bike'?'fast.progW':'fast.progT',{y:best.y,len:name(k),d:fastGap(sp,best.x.v,first.x.v),y0:first.y}))+'</p>':'')+'</div></div>';
}
function fastProgSet(v){const sp=fastSp((NAV[NAV.length-1]||{}).params);viewSet('fast.d.'+sp,v);render()}
function viewFast(p){
  const sp=fastSp(p), per=fastPer(), T=today(), from=curveFrom(per), top=fastRecs(sp,CURVE_ALL,T), now=fastRecs(sp,from,T), out=[];
  if(!top.length)out.push('<div class="card fm-card"><b>'+esc(t('fast.emptyT'))+'</b><p class="sm muted">'+esc(t(sp==='swim'?'fast.emptySwim':sp==='bike'?'fast.emptyBike':'fast.emptyRun'))+'</p></div>');
  else{
    out.push('<p class="sm muted bt-why">'+esc(t(sp==='swim'?'fast.whySwim':sp==='bike'?'fast.whyBike':'fast.whyRun'))+'</p>');
    out.push(fastHeroCard(sp,fastHero(sp,top)));
    out.push('<div class="k-group"><div class="fm-head"><div class="sectitle">'+esc(t('fast.best'))+'</div>'+uiInfo({label:t('fast.infoT'),onclick:"fastInfo('"+sp+"')"})+'</div>'+
      uiSeg({items:CURVE_PER.map(x=>[x,t(CURVE_NAME[x])]),cur:per,act:'fastPerSet({v})',id:'fast',label:t('curve.period')})+
      (now.length?fastTiles(sp,now,top,per)+(now.some(x=>x.how==='whole')?'<p class="tiny muted">'+esc(t('fast.whole'))+'</p>':'')
        :'<div class="card fm-card"><b>'+esc(t('fast.noneT'))+'</b><p class="sm muted">'+esc(t('fast.none'))+'</p></div>')+'</div>');
    out.push(fastProg(sp));
    if(sp==='bike')out.push(uiList([curveRow()]));
  }
  return uiScreen({title:t(sp==='bike'?'fast.titleBike':'fast.titleRun'),body:sportIn(sp,uiBlocks(out.filter(Boolean)))});
}
function fastInfo(sp){sheet('<h3>'+esc(t('fast.infoT'))+'</h3>'+(sp==='bike'?['curve.info1','curve.info2','curve.info3']:[sp==='swim'?'fast.info1s':'fast.info1','fast.info2','fast.info3']).map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}
/* The row on a run, ride and swim profile; none before the first record worth keeping. */
function fastRow(sp){
  if(sp!=='run'&&sp!=='swim'&&sp!=='bike')return'';
  const l=fastRecs(sp,CURVE_ALL,today()); if(!l.length)return'';
  const x=l.find(o=>o.k===(sp==='bike'?1200:FAST_SEASON[sp][0]))||l[0];
  return uiRow({pic:uiPic('star'),raw:true,label:esc(t(sp==='bike'?'fast.titleBike':'fast.titleRun')),sub:esc(t('fast.rowSub',{len:x.len,time:x.big})),chev:true,cls:'zn-row',onclick:"go('fast',{sc:'"+sp+"'})"});
}
/* On a run's or a swim's own page: what it beat. A first session beats nothing and says nothing. */
function actFast(a){
  const nw=typeof fastNew==='function'?fastNew(a.id):[]; if(!nw.length)return'';
  const sp=a.type==='swim'?'swim':'run';
  return actSec(nw.length>1?'fast.newTs':'fast.newT','<div class="card fm-card">'+nw.map(x=>'<p class="sm"><b>'+esc(fastLen(x.m)+' · '+fastTime(x.sec))+'</b> <span class="muted">'+esc(t('fast.was',{time:fastTime(x.was),date:dateY(x.date)}))+'</span></p>').join('')+
    uiBtn(t(sp==='swim'?'fast.titleSwim':'fast.titleRun'),"go('fast',{sc:'"+sp+"'})",'')+'</div>');
}
/* On the page of the workout a threshold proposal was read from, the proposal itself: the zones' own card with its own
   yes and no (ui/screen-zones.js), so it is seen where it was earned and not only on the Zones screen. */
function actThrOffer(a){
  const sc=actSport(a.type); if(!THR_MAIN[sc])return'';
  const o=thrOffersFor(sc).find(x=>x.act===a.id); if(!o)return'';
  const card=thrOfferCard(sc,o.kind); return card?actSec('fast.thrT',card):'';
}
