/* OVERHUMAN — the race time forecast (domain/race-time.js): how fast the person would finish a distance today, as a range,
   and how that has moved week by week.
     raceTime {id}       a race on the calendar: its sport, distance and course
     raceTime {sport}    any distance of a sport, chosen on the screen (reached from the sport's thresholds) */

const RTC_DIST={run:[5,10,21.0975,42.195],bike:[20,40,90,180],swim:[.4,.75,1.5,1.9,3.8]};
const rtcX=q=>{const x=calGet(String((q||{}).id||''));return x&&x.kind==='race'&&['run','bike','swim'].indexOf(x.sport)>=0&&x.dist>0?x:null};
const rtcSport=q=>{const v=(q&&q.sport)||viewOf('rtime.sport','run');return RTC_DIST[v]?v:'run'};
const rtcKm=sp=>{const v=+viewOf('rtime.km.'+sp,'');return RTC_DIST[sp].indexOf(v)>=0?v:RTC_DIST[sp][sp==='swim'?2:1]};
const rtcOpen=()=>viewOf('rtime.open','pool')==='open';
const rtcClock=s=>{s=Math.round(s);const h=Math.floor(s/3600), m=Math.floor(s%3600/60), r=s%60;return h?h+':'+String(m).padStart(2,'0')+':'+String(r).padStart(2,'0'):m+':'+String(r).padStart(2,'0')};
/* A range reads in hours and minutes past an hour (3:41 – 3:58), in minutes and seconds under it. */
const rtcShort=s=>{if(s<3600)return rtcClock(s);const m=Math.round(s/60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
const rtcDist=(sp,km)=>sp==='swim'?t('rtime.m',{n:fmtNum(Math.round(km*1000))}):Math.abs(km-21.0975)<.01?t('rtime.half'):Math.abs(km-42.195)<.01?t('rtime.mar'):t('rtime.km',{n:fmtNum(Math.round(km*10)/10)});
const rtcSub=sp=>t(sp==='bike'?'rtime.rowSub_bike':sp==='swim'?'rtime.rowSub_swim':'rtime.rowSub');

/* The row on the race's page (ui/screen-cal.js) and on a sport's thresholds (ui/screen-zones.js). */
function rtcRow(x){
  if(typeof x==='string'){if(!RTC_DIST[x])return'';return uiRow({raw:true,pic:uiPic('target'),label:esc(t('rtime.row')),sub:esc(rtcSub(x)),chev:true,onclick:"go('raceTime',{sport:'"+x+"'})"})}
  if(!rtcX({id:x&&x.id}))return'';
  const r=rtRace(x);
  return uiList([uiRow({raw:true,pic:uiPic('target'),label:esc(t('rtime.row')),sub:esc(r&&r.mid?t('rtime.range',{a:rtcShort(r.lo),b:rtcShort(r.hi)}):rtcSub(x.sport)),chev:true,onclick:"go('raceTime',{id:"+calArg(x.id)+"})"})]);
}

/* The forecast week by week: the band in the sport's colour, faint, and the most likely time through it. Faster is up. */
function rtcTrend(L){
  if(L.length<3)return'';
  const W=340,H=96,top=6, lo=Math.min(...L.map(p=>p.lo)), hi=Math.max(...L.map(p=>p.hi)), span=Math.max(hi-lo,60), n=L.length-1;
  const X=i=>(i/n*W).toFixed(1), Y=v=>(top+(H-top)*((v-lo)/span)).toFixed(1);
  const band=L.map((p,i)=>(i?'L':'M')+X(i)+' '+Y(p.lo)).join('')+L.slice().reverse().map((p,i)=>'L'+X(n-i)+' '+Y(p.hi)).join('')+'Z';
  const line=L.map((p,i)=>(i?'L':'M')+X(i)+' '+Y(p.mid)).join('');
  /* the ends are named in the page's own text under the drawing: svg text is scaled with it and reads as spilling */
  return'<svg class="spl-svg" viewBox="0 0 '+W+' '+(H+4)+'" role="img" aria-label="'+esc(t('rtime.aria',{a:rtcClock(L[0].mid),b:rtcClock(L[n].mid)}))+'">'+
    '<path d="'+band+'" fill="var(--sport)" opacity=".18"/><path d="'+line+'" fill="none" stroke="var(--sport)" stroke-width="2" stroke-linejoin="round"/></svg>'+
    '<div class="spl-hd"><span>'+esc(calDate(L[0].at))+'</span><span>'+esc(t('rtime.now'))+'</span></div>';
}
function rtcTrendSay(L){
  if(L.length<3)return'';
  const a=L[0], b=L[L.length-1], n=Math.max(1,Math.round(dayGap(a.at,b.at)/7)), d=b.mid-a.mid;
  if(Math.abs(d)<Math.max(5,b.mid*.005))return t('rtime.trendSame',{n:n});
  const v=Math.abs(d)>=60?t('splan.minN',{n:Math.round(Math.abs(d)/60)}):t('rtime.sec',{n:Math.abs(Math.round(d))});
  return t(d<0?'rtime.trendUp':'rtime.trendDown',{n:n,t:v});
}
function rtcSrc(sp,r){
  if(r.how==='curve')return t('rtime.srcCurve',{w:fmtNum(r.w)});
  if(r.how==='ftp')return t('rtime.srcFtp',{ftp:fmtNum(r.ftp),w:fmtNum(r.w)});
  if(r.how==='css')return t('rtime.srcCss',{p:fmtDur(Math.round(100/r.css))});
  const s=r.src; if(!s)return'';
  return sp==='swim'?t('rtime.srcSwim',{m:fmtNum(Math.round(s.km*1000)),date:calDate(s.date),t:rtcClock(s.sec)}):t('rtime.srcRun',{km:fmtNum(Math.round(s.km*10)/10),date:calDate(s.date),t:rtcClock(s.sec)});
}
const rtcNone=(sp,r)=>r.none==='few'?t('rtime.few',{n:r.runs,need:r.need}):r.none==='short'?(sp==='swim'?t('rtime.shortSwim',{m:fmtNum(Math.round(r.km*1000))}):t('rtime.short',{km:fmtNum(r.km)})):
  r.none==='far'?t('rtime.far'):r.none==='css'?t('rtime.css'):r.none==='weight'?t('rtime.weight'):t('rtime.data');

function viewRaceTime(q){
  const x=q&&q.id?rtcX(q):null;
  if(q&&q.id&&!x)return uiScreen({title:t('rtime.title'),body:'<div class="card"><p class="sm muted">'+esc(t('cal.gone'))+'</p></div>'});
  const sp=x?x.sport:rtcSport(q), km=x?+x.dist:rtcKm(sp), open=sp==='swim'&&(x?!!x.open:rtcOpen());
  const o={course:x&&typeof rpCourseOf==='function'?rpCourseOf(x):null,open:open}, r=rtFor(sp,km,o), blocks=[];
  if(!x){
    if(!q||!q.sport)blocks.push(uiChips([['run',t('rtime.run')],['bike',t('rtime.bike')],['swim',t('rtime.swim')]],sp,'rtcSportSet'));
    blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('rtime.distT'))+'</div>'+uiChips(RTC_DIST[sp].map(k=>[String(k),rtcDist(sp,k)]),String(km),"rtcKmFor('"+sp+"')")+'</div>');
    if(sp==='swim')blocks.push(uiChips([['pool',t('rtime.pool')],['open',t('rtime.open')]],open?'open':'pool','rtcOpenSet'));
  }
  if(x)blocks.push('<div class="card"><div class="spl-hd"><h3 translate="no">'+esc(calName(x))+'</h3><span>'+esc(calDate(x.date,1))+'</span></div><p class="sm muted">'+esc(rtcDist(sp,km))+'</p></div>');
  if(r.none){
    blocks.push('<div class="card"><h3>'+esc(t('rtime.noneT'))+'</h3><p class="sm muted">'+esc(rtcNone(sp,r))+'</p></div>');
  }else{
    const note=sp==='swim'?t(open?'rtime.openNote':'rtime.poolNote'):t(r.on==='course'?'rtime.course':'rtime.flat');
    blocks.push(uiTiles([{label:t('rtime.likelyT'),value:rtcClock(r.mid),sub:''},{label:t('rtime.rangeT'),value:t('rtime.range',{a:rtcShort(r.lo),b:rtcShort(r.hi)}),sub:''}]));
    blocks.push('<div class="card"><p class="sm">'+esc(note)+'</p><p class="sm muted">'+esc(rtcSrc(sp,r))+(r.how==='vv'?'<br>'+esc(t('rtime.week',{n:fmtNum(r.wk)})):'')+'</p></div>');
    const L=rtTrend(sp,km,o);
    if(L.length>=3)blocks.push('<div class="card"><h3>'+esc(t('rtime.trendT'))+'</h3>'+rtcTrend(L)+'<p class="sm muted">'+esc(rtcTrendSay(L))+'</p></div>');
  }
  blocks.push(uiList([uiRow({raw:true,pic:uiPic('note'),label:esc(t('rtime.how')),chev:true,onclick:"rtcHow('"+sp+"')"})]));
  return uiScreen({title:t('rtime.title'),body:sportIn(sp,uiBlocks(blocks))});
}
function rtcSportSet(v){viewSet('rtime.sport',v);render()}
const rtcKmFor=sp=>v=>{viewSet('rtime.km.'+sp,v);render()};
function rtcOpenSet(v){viewSet('rtime.open',v);render()}
function rtcHow(sp){
  const k=['rtime.howBand'].concat(sp==='bike'?['rtime.howBike']:sp==='swim'?['rtime.howSwim']:['rtime.howRun','rtime.howMar'],['rtime.howHeat','rtime.howWeek']);
  sheet('<h3>'+esc(t('rtime.how'))+'</h3>'+k.map(x=>'<p class="sm">'+esc(t(x))+'</p>').join(''));
}
