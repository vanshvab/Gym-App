/* OVERHUMAN — the power curve: the best average watts at every length, over 90 days, a year, all time
   Mockup Ivan said yes to on 23 Dec. The bests are domain/endur-records.js; this file draws them.
   Spec: docs/team/specs/bike.md 4 (10). */

const CURVE_PER=['90','y','all'], CURVE_NAME={90:'curve.d90',y:'curve.y',all:'curve.all'}, CURVE_ALL='1900-01-01';
const CURVE_TICK=[5,60,300,3600], CURVE_ROWS=[5,60,300,1200,3600];
const curvePer=()=>{const v=viewOf('curve.per','90');return CURVE_PER.indexOf(v)>=0?v:'90'};
function curveSet(v){viewSet('curve.per',v);render()}
const curveFrom=p=>p==='90'?addDays(today(),-89):p==='y'?addDays(today(),-364):CURVE_ALL;
const curveLen=s=>s<60?t('curve.sec',{n:s}):s%3600===0?t('curve.hour',{n:s/3600}):t('curve.min',{n:fmtNum(Math.round(s/60))});
const curveStep=v=>[25,50,100,200,250,500].find(s=>v/s<=4.5)||1000;

let CURVENOW={now:[],top:[]};
function curveChart(now,top,per){
  const W=formW(), H=230, L=38, both=per!=='all', list=both?now.concat(top):now, smax=Math.max.apply(null,list.map(x=>x.s)), smin=Math.min.apply(null,list.map(x=>x.s)), thr=thrAt('power','bike',today());
  const hiW=Math.max.apply(null,list.map(x=>x.w)), step=curveStep(hiW), one=smin===smax, l0=Math.log(one?smin/4:smin), l1=Math.log(one?smin*4:smax), X=s=>L+(Math.log(s)-l0)/(l1-l0)*(W-L-10), Y=v=>H-24-v/(hiW*1.08)*(H-40);
  CURVENOW={now:now,top:both?top:now,l0:l0,l1:l1,L:L,W:W};
  let g='';
  for(let v=0;v<=hiW*1.06;v+=step)g+='<line x1="'+L+'" x2="'+(W-8)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--fg)" stroke-opacity=".12"/><text x="'+(L-6)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end">'+fmtNum(v)+'</text>';
  let at=-99; CURVE_TICK.filter(s=>s>=smin&&s<=smax).forEach(function(s){const x=X(s);if(x-at<44)return;at=x;g+='<text x="'+x.toFixed(1)+'" y="'+(H-5)+'" text-anchor="'+(x>W-34?'end':x<L+14?'start':'middle')+'">'+esc(curveLen(s))+'</text>'});
  if(thr&&thr<hiW*1.06)g+='<line x1="'+L+'" x2="'+(W-8)+'" y1="'+Y(thr).toFixed(1)+'" y2="'+Y(thr).toFixed(1)+'" stroke="var(--fg)" stroke-dasharray="3 4" stroke-opacity=".7"/><text x="'+(L+4)+'" y="'+(Y(thr)-6).toFixed(1)+'" class="hi">'+esc(t('curve.thr',{v:fmtNum(Math.round(thr))}))+'</text>';
  const dot=(x,c)=>'<rect x="'+(X(x.s)-4).toFixed(1)+'" y="'+(Y(x.w)-4).toFixed(1)+'" width="8" height="8" rx="2" fill="'+c+'" stroke="var(--tile)" stroke-width="2"/>';
  const line=(l,at2,c)=>l.length>1?'<polyline points="'+l.map(x=>X(x.s).toFixed(1)+','+Y(x.w).toFixed(1)).join(' ')+'" fill="none" '+at2+' stroke-linejoin="round" stroke-linecap="round"/>':l.length?dot(l[0],c):'';
  if(both)g+=line(top,'stroke="var(--fg-3)" stroke-width="1.6" stroke-dasharray="5 4"','var(--fg-3)');
  g+=line(now,'stroke="var(--sport,var(--acc))" stroke-width="2.4"','var(--sport,var(--acc))')+'<line class="fm-cur" x1="0" x2="0" y1="4" y2="'+(H-24)+'" stroke="var(--fg)" stroke-opacity=".5" visibility="hidden"/>';
  const m=now.find(x=>x.s===1200);
  if(m){
    /* The name of the 20 minutes stands over its point, or under it where the curve or the top is in the way. */
    const y=Y(m.w), x=X(m.s), s=t('curve.point',{len:curveLen(m.s),w:fmtNum(m.w)}), w=s.length*8.2, x1=Math.min(W-8,x+w/2), x0=x1-w, at=px=>{for(let i=1;i<now.length;i++){const a=now[i-1],b=now[i];if(px>=X(a.s)&&px<=X(b.s))return Y(a.w)+(Y(b.w)-Y(a.w))*(px-X(a.s))/(X(b.s)-X(a.s))}return null};
    const free=ty=>ty>14&&ty<H-28&&[0,.2,.4,.6,.8,1].every(k=>{const c=at(x0+(x1-x0)*k);return c==null||c<ty-18||c>ty+8}), ty=[y-52,y-24,y+34,y+58].find(free)||(y>70?y-52:y+34), up=ty<y;
    g+='<line x1="'+x.toFixed(1)+'" x2="'+x.toFixed(1)+'" y1="'+(up?ty+6:y+6).toFixed(1)+'" y2="'+(up?y-6:ty-14).toFixed(1)+'" stroke="var(--fg-2)"/>'+dot(m,'var(--sport,var(--acc))')+'<text class="hi cv-big" x="'+x1.toFixed(1)+'" y="'+ty.toFixed(1)+'" text-anchor="end">'+esc(s)+'</text>'}
  return'<svg class="fm-ch cv-ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('curve.best')+'. '+now.map(x=>curveRead(x)).join('. '))+'">'+g+'</svg>'+
    (both?'<div class="fm-lg"><span><i class="fit"></i>'+esc(t(CURVE_NAME[per]))+'</span><span><i class="pl"></i>'+esc(t('curve.all'))+'</span></div>':'');
}
function curveRead(x){
  const b=CURVENOW.top.find(o=>o.s===x.s), q={len:curveLen(x.s),w:fmtNum(x.w),date:dateY(x.date)};
  return b&&b.w>x.w?t('curve.readTop',Object.assign(q,{b:fmtNum(b.w)})):t('curve.read',q);
}
/* A finger over the chart reads the nearest measured length; the page still scrolls up and down. */
function curveTouch(e){
  const svg=e.target.closest&&e.target.closest('.cv-ch'), C=CURVENOW; if(!svg||!C.now.length||(e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons))return;
  const r=svg.getBoundingClientRect(), k=(e.clientX-r.left)/r.width*C.W, X=s=>C.L+(Math.log(s)-C.l0)/(C.l1-C.l0)*(C.W-C.L-10);
  const x=C.now.reduce((b,o)=>Math.abs(X(o.s)-k)<Math.abs(X(b.s)-k)?o:b), l=svg.querySelector('.fm-cur');
  l.setAttribute('x1',X(x.s));l.setAttribute('x2',X(x.s));l.setAttribute('visibility','visible');svg.closest('.fm-card').querySelector('.fm-read').textContent=curveRead(x);
}
/* The two things worth saying: the longest length at its best ever, and the length furthest below its best.
   With nothing older to compare with, every length is "the best ever" and says nothing: the newest best is told instead. */
function curveSays(now,top,rides,older){
  if(rides<2)return[t('curve.few')];
  if(!older){const x=now.reduce((b,o)=>o.date>=b.date?o:b);return[t('curve.last',{len:curveLen(x.s),w:fmtNum(x.w),date:dateY(x.date)})]}
  const c=pwrCompare(now,top).filter(x=>x.a&&x.b), best=c.filter(x=>x.a.id===x.b.id).pop(), low=c.filter(x=>x.d<=-.01).sort((a,b)=>a.d-b.d)[0], out=[];
  if(best)out.push(t('curve.top',{len:curveLen(best.s),w:fmtNum(best.a.w)}));
  if(low)out.push(t('curve.under',{len:curveLen(low.s),p:fmtNum(Math.round(-low.d*100)),date:dateY(low.b.date),w:fmtNum(low.a.w),b:fmtNum(low.b.w)}));
  return out;
}
function curveTable(now,top){
  const rows=now.filter(x=>CURVE_ROWS.indexOf(x.s)>=0), kg=rows.some(x=>x.wkg!=null); if(!rows.length)return'';
  return'<div class="card"><table class="cv-t"><thead><tr><th>'+esc(t('curve.len'))+'</th><th>'+esc(t('curve.w'))+'</th>'+(kg?'<th>'+esc(t('curve.wkg'))+'</th>':'')+'<th>'+esc(t('curve.date'))+'</th><th>'+esc(t('curve.to'))+'</th></tr></thead><tbody>'+
    rows.map(function(x){const b=top.find(o=>o.s===x.s), d=b?b.w-x.w:0;
      return'<tr><td>'+esc(curveLen(x.s))+'</td><td><b>'+fmtNum(x.w)+'</b></td>'+(kg?'<td>'+(x.wkg==null?'—':fmtNum(x.wkg,{minimumFractionDigits:1,maximumFractionDigits:1}))+'</td>':'')+'<td>'+esc(x.date.slice(0,4)===today().slice(0,4)?calDate(x.date):fmtDate(x.date,{day:'2-digit',month:'2-digit',year:'2-digit'}))+'</td><td>'+esc(d>0?t('curve.gap',{n:fmtNum(d)}):t('curve.isTop'))+'</td></tr>'}).join('')+'</tbody></table></div>';
}
/* Which threshold the dashed line is, where it came from, and what the best 20 minutes say of it (Ivan, 24 Dec).
   A proposal is the zones' own card with its own rule (domain/thresholds.js thrPropose: 42 days, 3 % up, never down);
   nothing here changes a threshold without a tap. */
function curveThr(){
  const T=today(), cur=thrAt('power','bike',T), m=pwrCurve(curveFrom('90'),T).find(x=>x.s===1200), v=m?Math.round(m.w*THR_TEST20):null;
  if(cur==null&&v==null)return[];
  const offer=thrOfferCard('bike','power'), n=(ST.thr||{})['no:power:bike'], kept=n&&!n.off&&v<=n.v;
  const say=[v==null?t('curve.thrNo20'):t('curve.thrFrom',{w:fmtNum(m.w),date:dateY(m.date),v:fmtNum(v)})];
  if(!offer&&v!=null)say.push(t(cur==null?'curve.thrNone':v<cur*.97?'curve.thrLow':v<cur*1.03?'curve.thrClose':kept?'curve.thrKept':'curve.thrOld'));   // 3 %: the step thrPropose offers from
  return[uiList([thrRow('power','bike')]),offer||'<div class="card fm-card"><p class="sm muted">'+esc(say.join(' '))+'</p></div>'];
}
function viewCurve(){
  const per=curvePer(), T=today(), from=curveFrom(per), top=pwrCurve(CURVE_ALL,T), now=pwrCurve(from,T), rides=pwrRides().filter(a=>a.date>=from&&a.date<=T).length, out=[];
  if(!top.length)out.push('<div class="card fm-card"><b>'+esc(t('curve.emptyT'))+'</b><p class="sm muted">'+esc(t('curve.empty'))+'</p></div>');
  else{
    out.push(uiSeg({items:CURVE_PER.map(p=>[p,t(CURVE_NAME[p])]),cur:per,act:'curveSet({v})',id:'curve',label:t('curve.period')}));
    if(!now.length)out.push('<div class="card fm-card"><b>'+esc(t('curve.noneT'))+'</b><p class="sm muted">'+esc(t('curve.none'))+'</p></div>');
    else{
      out.push('<div class="card fm-card" onpointerdown="curveTouch(event)" onpointermove="curveTouch(event)"><div class="fm-head"><b>'+esc(t('curve.best'))+'</b>'+uiInfo({label:t('curve.infoT'),onclick:'curveInfo()'})+'</div><p class="tiny muted fm-read" role="status" aria-live="polite">'+esc(t('curve.pick'))+'</p>'+
        curveChart(now,top,per)+'<p class="tiny muted">'+esc(t('curve.from',{n:rides}))+'</p></div>');
      curveThr().forEach(x=>out.push(x));
      const s=curveSays(now,top,pwrRides().length,pwrRides().some(a=>a.date<from));
      if(s.length)out.push('<div class="card fm-card"><b class="sm">'+esc(t('curve.says'))+'</b>'+s.map(x=>'<p class="sm muted">'+esc(x)+'</p>').join('')+'</div>');
      out.push(curveTable(now,top),curveSeasons());
    }
  }
  return uiScreen({title:t('curve.title'),body:sportIn('bike',uiBlocks(out.filter(Boolean)))});
}
/* The seasons: one row a calendar year, the best watts at 5, 20 and 60 min; the strongest year of each is bold (Ivan,
   29 Dec: the best results compared with past seasons, for bike, run and swim). */
function curveSeasons(){
  const ys=fastSeasons('bike'); if(ys.length<2)return'';
  const cols=[300,1200,3600].filter(s=>ys.some(y=>y.best.some(x=>x.s===s))), top={}; if(!cols.length)return'';
  cols.forEach(s=>ys.forEach(y=>{const x=y.best.find(o=>o.s===s);if(x&&(!top[s]||x.w>top[s]))top[s]=x.w}));
  return'<div class="k-group"><div class="sectitle">'+esc(t('fast.seasons'))+'</div><div class="card fm-card"><table class="cv-t"><thead><tr><th>'+esc(t('fast.year'))+'</th>'+cols.map(s=>'<th>'+esc(curveLen(s))+'</th>').join('')+'</tr></thead><tbody>'+
    ys.map(y=>'<tr><td>'+esc(y.y)+'</td>'+cols.map(function(s){const x=y.best.find(o=>o.s===s);return'<td>'+(!x?'—':x.w===top[s]?'<b>'+esc(t('act.w',{v:fmtNum(x.w)}))+'</b>':esc(t('act.w',{v:fmtNum(x.w)})))+'</td>'}).join('')+'</tr>').join('')+
    '</tbody></table><p class="tiny muted">'+esc(t('fast.seasonsSubW'))+'</p></div></div>';
}
function curveInfo(){sheet('<h3>'+esc(t('curve.infoT'))+'</h3>'+['curve.info1','curve.info2','curve.info3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}
/* The row in the bike profile; none for a person who has never ridden with power. */
function curveRow(){
  if(!pwrRides().length)return'';
  const now=pwrCurve(curveFrom('90'),today()), m=now.find(x=>x.s===1200)||now[now.length-1];
  return uiRow({pic:uiPic('trendDown'),raw:true,label:esc(t('curve.row')),sub:esc(m?t('curve.rowSub',{len:curveLen(m.s),w:fmtNum(m.w)}):t('curve.rowOld')),chev:true,cls:'zn-row',onclick:"go('curve')"});
}
