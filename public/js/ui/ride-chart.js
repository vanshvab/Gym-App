/* OVERHUMAN — the chart of one workout: power and pulse over its time, the plan's targets behind them, minutes in power zones
   Mockup Ivan said yes to on 23 Dec. The numbers are domain/ride-trace.js, kept on this phone (data/ride-traces.js).
   A hole in the line is a pause or a lost sensor, and the words under the chart say which. */

let RIDETR={id:null,tr:null,done:false}, RIDENOW=null;
/* The trace of the workout on the screen: null while it is read or when this phone has none (`done` tells the two apart). */
function rideTraceOf(a){
  if(RIDETR.id!==a.id){
    const now=RIDETR={id:a.id,tr:null,done:!traceExts(a).length};
    if(!now.done)traceGet(a).then(tr=>{now.tr=tr;now.done=true;if(RIDETR===now)renderBg()});
  }
  return RIDETR.tr;
}
const RIDE_TICK=[60,120,300,600,900,1200,1800,3600,7200,10800,14400,21600,43200], RIDE_HOLE=60;     // a hole shorter than a minute is not worth a sentence
const rideAt=s=>s?curveLen(s):'0';
/* aims: [{from, to, lo, hi}] in the unit of this chart. */
function rideLines(tr,k,aims,color,H){
  const pts=traceLine(tr,k), W=formW(), L=38, span=traceSpan(tr), vals=pts.filter(p=>p.v!=null).map(p=>p.v); if(!vals.length)return'';
  const all=vals.concat(...aims.map(a=>[a.lo,a.hi])), hi=Math.max.apply(null,all), lo=k==='pw'?0:Math.floor(Math.min.apply(null,all)/20)*20;
  const step=k==='pw'?curveStep(hi):[10,20,40].find(s=>(hi-lo)/s<=4)||50, top=Math.max(lo+step,Math.ceil(hi/step)*step), X=s=>L+s/span*(W-L-8), Y=v=>H-22-(v-lo)/(top-lo)*(H-32);
  let g='';
  for(let v=lo;v<=top;v+=step)g+='<line x1="'+L+'" x2="'+(W-8)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--fg)" stroke-opacity=".12"/><text x="'+(L-6)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end">'+fmtNum(v)+'</text>';
  const tick=RIDE_TICK.find(s=>span/s<=4.6)||86400;
  for(let s=0;s<=span;s+=tick){const x=X(s);g+='<text x="'+x.toFixed(1)+'" y="'+(H-4)+'" text-anchor="'+(x>W-30?'end':s?'middle':'start')+'">'+esc(rideAt(s))+'</text>'}
  g+=aims.map(a=>{const y=Y(a.hi),h=Math.max(3,Y(a.lo)-y);return'<rect class="rd-aim" x="'+X(a.from).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+Math.max(1,X(Math.min(span,a.to))-X(a.from)).toFixed(1)+'" height="'+h.toFixed(1)+'" fill="var(--fg)" fill-opacity=".22"/>'}).join('');
  let d='', open=false;
  pts.forEach((p,i)=>{if(p.v==null){open=false;return}const alone=!open&&(!pts[i+1]||pts[i+1].v==null), x=X(p.t+tracePoint(tr)/2).toFixed(1);d+=(open?'L':'M')+x+' '+Y(p.v).toFixed(1)+(alone?'h1.5':'');open=true});
  g+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><line class="fm-cur" x1="0" x2="0" y1="4" y2="'+(H-22)+'" stroke="var(--fg)" stroke-opacity=".5" visibility="hidden"/>';
  return'<svg class="fm-ch rd-ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t(k==='pw'?'act.chPw':'act.chHr')+'. '+t('act.chAria',{lo:fmtNum(Math.round(Math.min.apply(null,vals))),hi:fmtNum(Math.round(Math.max.apply(null,vals)))}))+'">'+g+'</svg>';
}
/* The targets of the plan's steps, when the laps are those steps (actLapSteps) and each lap's start is known. */
function rideAims(a,x,tr,unit){
  const st=actLapSteps(a,x); if(!st||!tr.at||tr.at.length!==st.length)return[];
  return st.map((s,k)=>{const g=stwAbs(s.tgt,x.sport,x.date);return g&&g.unit===unit?{from:tr.at[k],to:tr.at[k]+a.laps[k].s,lo:g.lo,hi:g.hi}:null}).filter(Boolean);
}
function rideHoles(tr){
  const len=s=>actTime(Math.round(s/60)), out=[];
  if(tr.stop>=RIDE_HOLE)out.push(t('act.chStop',{len:len(tr.stop)}));
  if(tr.noPw>=RIDE_HOLE)out.push(t('act.chNoPw',{len:len(tr.noPw)}));
  if(tr.noHr>=RIDE_HOLE)out.push(t('act.chNoHr',{len:len(tr.noHr)}));
  return out;
}
function rideChart(a,x){
  const tr=rideTraceOf(a); RIDENOW=null;      // best watts, zones and hrCov are counted from a trace: its file has one to bring back
  if(!tr)return RIDETR.done&&(a.best||a.zones&&a.source==='file'||a.hrCov)?'<div class="card fm-card" id="ride_ch"><b class="sm">'+esc(t('act.chNoneT'))+'</b><p class="sm muted">'+esc(t('act.chNone'))+'</p></div>':'';
  const bike=actSport(a.type)==='bike', pw=tr.pw&&bike, aw=pw?rideAims(a,x,tr,'W'):[], ah=tr.hr?rideAims(a,x,tr,'bpm'):[], per=tracePoint(tr), holes=rideHoles(pw?tr:Object.assign({},tr,{noPw:0}));
  if(!pw&&!tr.hr)return'';
  RIDENOW={tr:tr,pw:pw};
  const head=(k,aim)=>'<div class="fm-head"><b>'+esc(t(k))+'</b>'+(aim?'<span class="fm-lg"><span><i class="rd-lg"></i>'+esc(t('act.target'))+'</span></span>':'')+'</div>';
  return'<div class="card fm-card" id="ride_ch" onpointerdown="rideTouch(event)" onpointermove="rideTouch(event)">'+
    (pw?head('act.chPw',aw.length)+rideLines(tr,'pw',aw,'var(--sport,var(--acc))',190):'')+(tr.hr?head('act.chHr',ah.length)+rideLines(tr,'hr',ah,'var(--fg-2)',150):'')+
    '<p class="tiny muted fm-read" role="status" aria-live="polite">'+esc(t('act.chPick'))+'</p>'+
    (per>1?'<p class="tiny muted">'+esc(t('act.chPer',{len:curveSpan(per)}))+'</p>':'')+holes.map(s=>'<p class="tiny muted">'+esc(s)+'</p>').join('')+'</div>';
}
const curveSpan=s=>s<120?t('curve.sec',{n:s}):actTime(Math.round(s/60));
function rideTouch(e){
  const svg=e.target.closest&&e.target.closest('.rd-ch'), R=RIDENOW; if(!svg||!R||(e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons))return;
  const r=svg.getBoundingClientRect(), W=svg.viewBox.baseVal.width, tr=R.tr, span=traceSpan(tr), per=tracePoint(tr), m=per/tr.step, k=Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*W-38)/(W-46)));
  const i=Math.min(Math.ceil(span/per)-1,Math.floor(k*span/per)), v=c=>{const a=tr[c];if(!a)return null;const l=Array.from(a.subarray(i*m,i*m+m)).filter(z=>z>=0);return l.length?Math.round(l.reduce((s,z)=>s+z,0)/l.length):null}, p=R.pw?v('pw'):null, h=v('hr'), x=38+(i+.5)*per/span*(W-46), card=svg.closest('.fm-card');
  card.querySelectorAll('.fm-cur').forEach(l=>{l.setAttribute('x1',x);l.setAttribute('x2',x);l.setAttribute('visibility','visible')});
  card.querySelector('.fm-read').textContent=[actSecs(i*per)].concat(p==null&&h==null?t('act.chHole'):[p==null?'':t('act.w',{v:fmtNum(p)}),h==null?'':t('acts.bpm',{v:h})]).filter(Boolean).join(' · ');
}
/* Minutes in the zones of the threshold that was in force that day; the trace knows every second's watts. */
function ridePowerZones(a){
  if(!PWR_SPORT(a)||RIDETR.id!==a.id||!RIDETR.tr)return'';
  const thr=thrAt('power','bike',a.date), z=tracePowerZones(RIDETR.tr,thr); if(!z)return'';
  const b=zoneEdges('power',thr), top=Math.max.apply(null,z), w=v=>t('act.w',{v:v});
  const say=k=>k===0?t('zones.upTo',{v:w(fmtNum(b[0]))}):k===4?t('zones.over',{v:w(fmtNum(b[3]))}):w(fmtNum(b[k-1]+1)+'–'+fmtNum(b[k]));
  return actSec('act.pzones','<div class="card fm-card">'+z.map((s,k)=>'<div class="ac-z pz"><span>'+(k+1)+' · '+esc(t(ZN_NAME[k]))+'<small>'+esc(say(k))+'</small></span><span class="ac-b" aria-hidden="true"><i style="width:'+(s>0?Math.max(2,s/top*100):0).toFixed(1)+'%;opacity:'+CAL_ZOP[k]+'"></i></span><b>'+esc(s>0&&s<60?t('curve.sec',{n:s}):actTime(Math.round(s/60)))+'</b></div>').join('')+
    '<p class="tiny muted">'+esc(t('act.pzBy',{v:fmtNum(Math.round(thr))}))+'</p></div>');
}
/* What a missing sensor leaves out, once and quietly; nothing for a workout typed by hand. */
function rideMissing(a){
  if(actSport(a.type)!=='bike'||a.source!=='file'&&a.source!=='garmin')return'';
  const s=!(a.pw>0)&&!(a.np>0)?t(a.hr>0?'act.noPower':'act.noBoth'):!(a.hr>0)?t('act.noPulse'):'';
  return s?'<p class="sm muted" id="ride_miss">'+esc(s)+'</p>':'';
}
