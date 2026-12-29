/* OVERHUMAN — a runner's and a swimmer's fastest times: each distance, its time and pace, a span of days, and the seasons
   (Ivan, 29 Dec: «У нас повинно це бути теж, це обов'язково» — the best results with records and past seasons for bike,
   run and swim; the bike has its power curve, ui/screen-curve.js). The times are domain/endur-records.js; this file draws
   them. Nothing here is estimated: a distance nobody covered stays empty. */

const FAST_NAME={1000:'fast.km1',1609:'fast.mile',5000:'fast.km5',10000:'fast.km10',21097:'fast.half',42195:'fast.full',100:'fast.m100',200:'fast.m200',400:'fast.m400',800:'fast.m800',1500:'fast.m1500'};
const FAST_SEASON={run:[5000,10000,1000,21097,1609,42195],swim:[100,400,200,1500,800]};   // which three a season shows first
const fastSc=p=>(p||{}).sc==='swim'?'swim':'run';
const fastPer=()=>{const v=viewOf('fast.per','all');return CURVE_PER.indexOf(v)>=0?v:'all'};
function fastPerSet(v){viewSet('fast.per',v);render()}
const fastLen=m=>t(FAST_NAME[m]||'fast.m',{n:fmtNum(m)});
/* 4:05, 23:48, 1:41:07 */
const fastTime=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+r:m+':'+r};
/* a runner's pace per km, a swimmer's per 100 m */
const fastPace=(sp,x)=>t(sp==='swim'?'zones.pace100':'zones.paceKm',{v:thrMS(x.sec/(x.m/(sp==='swim'?100:1000)))});
const fastPaceN=(sp,x)=>thrMS(x.sec/(x.m/(sp==='swim'?100:1000)));
const fastRead=(sp,x)=>t('fast.read',{len:fastLen(x.m),time:fastTime(x.sec),pace:fastPace(sp,x),date:dateY(x.date)});

function fastTable(sp,now,top,per){
  return'<div class="card fm-card"><table class="cv-t bt-t" aria-label="'+uiAttr(esc(t('fast.best')))+'"><thead><tr>'+['fast.len','fast.time',sp==='swim'?'fast.pace100':'fast.paceKm','fast.date'].map(k=>'<th>'+esc(t(k))+'</th>').join('')+'</tr></thead><tbody>'+
    now.map(function(x){const b=per==='all'?null:top.find(o=>o.m===x.m&&o.sec<x.sec);
      return'<tr><td>'+esc(fastLen(x.m))+'</td><td><b>'+esc(fastTime(x.sec))+'</b>'+(b?'<small class="tiny muted">'+esc(t('fast.ever',{time:fastTime(b.sec)}))+'</small>':'')+'</td><td>'+esc(fastPaceN(sp,x))+'</td><td><button type="button" class="bt-go" aria-label="'+uiAttr(esc(fastRead(sp,x)))+'" onclick="go(\'act\',{id:'+calArg(x.id)+'})">'+esc(dateY(x.date))+'</button></td></tr>'}).join('')+
    '</tbody></table>'+(now.some(x=>x.how==='whole')?'<p class="tiny muted">'+esc(t('fast.whole'))+'</p>':'')+'</div>';
}
/* One row a year, the three distances most worth comparing that have a time; the fastest season of each is bold. */
function fastSeasonsCard(sp){
  const ys=fastSeasons(sp); if(ys.length<2)return'';
  const cols=FAST_SEASON[sp].filter(m=>ys.some(y=>y.best.some(x=>x.m===m))).slice(0,3); if(!cols.length)return'';
  const top={}; cols.forEach(m=>{ys.forEach(y=>{const x=y.best.find(o=>o.m===m);if(x&&(!top[m]||x.sec<top[m]))top[m]=x.sec})});
  return actSec('fast.seasons','<div class="card fm-card"><table class="cv-t"><thead><tr><th>'+esc(t('fast.year'))+'</th>'+cols.map(m=>'<th>'+esc(fastLen(m))+'</th>').join('')+'</tr></thead><tbody>'+
    ys.map(y=>'<tr><td>'+esc(y.y)+'</td>'+cols.map(function(m){const x=y.best.find(o=>o.m===m);return'<td>'+(!x?'—':x.sec===top[m]?'<b>'+esc(fastTime(x.sec))+'</b>':esc(fastTime(x.sec)))+'</td>'}).join('')+'</tr>').join('')+
    '</tbody></table><p class="tiny muted">'+esc(t('fast.seasonsSub'))+'</p></div>');
}
function viewFast(p){
  const sp=fastSc(p), per=fastPer(), T=today(), from=curveFrom(per), top=fastBest(sp,CURVE_ALL,T), now=fastBest(sp,from,T), out=[];
  if(!top.length)out.push('<div class="card fm-card"><b>'+esc(t('fast.emptyT'))+'</b><p class="sm muted">'+esc(t(sp==='swim'?'fast.emptySwim':'fast.emptyRun'))+'</p></div>');
  else{
    out.push(uiSeg({items:CURVE_PER.map(x=>[x,t(CURVE_NAME[x])]),cur:per,act:'fastPerSet({v})',id:'fast',label:t('curve.period')}));
    out.push(now.length?'<div class="k-group"><div class="fm-head"><div class="sectitle">'+esc(t('fast.best'))+'</div>'+uiInfo({label:t('fast.infoT'),onclick:"fastInfo('"+sp+"')"})+'</div>'+fastTable(sp,now,top,per)+'</div>'
      :'<div class="card fm-card"><b>'+esc(t('fast.noneT'))+'</b><p class="sm muted">'+esc(t('fast.none'))+'</p></div>');
    out.push(fastSeasonsCard(sp));
  }
  return uiScreen({title:t(sp==='swim'?'fast.titleSwim':'fast.titleRun'),body:sportIn(sp,uiBlocks(out.filter(Boolean)))});
}
function fastInfo(sp){sheet('<h3>'+esc(t('fast.infoT'))+'</h3>'+[sp==='swim'?'fast.info1s':'fast.info1','fast.info2','fast.info3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}
/* The row on the run and swim profile; none before the first time worth keeping. */
function fastRow(sp){
  if(sp!=='run'&&sp!=='swim')return'';
  const l=fastBest(sp,CURVE_ALL,today()); if(!l.length)return'';
  const x=l.find(o=>o.m===FAST_SEASON[sp][0])||l[0];
  return uiRow({pic:uiPic('trendDown'),raw:true,label:esc(t(sp==='swim'?'fast.titleSwim':'fast.titleRun')),sub:esc(t('fast.rowSub',{len:fastLen(x.m),time:fastTime(x.sec)})),chev:true,cls:'zn-row',onclick:"go('fast',{sc:'"+sp+"'})"});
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
