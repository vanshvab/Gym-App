/* OVERHUMAN — a planned workout read from a file: .ZWO, .ERG, .MRC, .FIT
   What domain/workout-file.js writes, the other way (Ivan, 24 Dec: a bridge from TrainingPeaks through the files a person
   exports there). Out: a builder workout {name, sport, steps} (domain/workout-build.js) with every target as a percent of
   the threshold, or {err} saying why not. A step that cannot be said in it stops the file: nothing is guessed.

     .ZWO       percent of threshold already. Cycling only: a running one counts from a race pace we do not know.
     .MRC .ERG  points "minute, value": two points at one minute are a jump, a line between two is a step or a ramp.
                .MRC is in percent; .ERG in watts, for the FTP written in it, or else for the person's own.
     .FIT       watts, beats or speed for a threshold the file does not name: the person's own of today is used.

   A ramp stays a ramp, up or down (Ivan, 25 Dec); one up at the start is a warm-up and one down at the end a cool-down.
   Pure: text or bytes in, a plain object out. */

const WRD_FEET=120;       /* @source S356 — a run's cadence under this counts one foot, as the format says; above it an app wrote both */
const WRD_SAME=1;         /* percent (S293): two points closer than this are a level step */
const wrdR=p=>Math.max(1,Math.round(p*10)/10);                  // the builder's smallest target is 1 %
const wrdLeaf=(k,sec,lo,hi,cad)=>({k:k,dur:{t:'time',v:Math.round(sec)},tgt:lo==null?null:{m:'power',lo:wrdR(Math.min(lo,hi)),hi:wrdR(Math.max(lo,hi))},cad:cad||null});
const wrdKind=p=>p<=ZONES.power[0]?'rest':'work';
const wrdLevel=(sec,p,cad)=>wrdLeaf(wrdKind(p),sec,p,p,cad);
/* From a to b in `sec`. at: 'first' | 'last' | '' — where in the workout it stands. */
function wrdRamp(sec,a,b,at,cad){
  if(Math.abs(a-b)<WRD_SAME)return[wrdLevel(sec,(a+b)/2,cad)];
  const x=wrdLeaf(at==='first'&&b>a?'warm':at==='last'&&b<a?'cool':wrdKind((a+b)/2),sec,a,b,cad);
  x.tgt.ramp=b>a?'up':'down'; return[x];
}
/* The same steps again and again become one repeat. Files of points have no other way to say "4 times". */
function wrdFold(list){
  const key=list.map(x=>JSON.stringify(x)), out=[];
  for(let i=0;i<list.length;){
    let best=null;
    for(let p=2;p<=8&&i+2*p<=list.length;p++){                      // @source S293 — the longest round looked for, in steps
      let n=1; while(n<STW_MAX.rounds&&i+(n+1)*p<=list.length&&key.slice(i,i+p).every((x,j)=>x===key[i+n*p+j]))n++;
      if(n>1&&(!best||n*p>best.n*best.p))best={n:n,p:p};
    }
    if(best&&list[i].k!=='warm'){out.push({k:'rep',n:best.n,steps:list.slice(i,i+best.p)});i+=best.n*best.p}
    else out.push(list[i++]);
  }
  return out;
}
/* Easy steps at the two ends are the warm-up and the cool-down. */
function wrdEnds(nodes){
  const a=nodes[0], z=nodes[nodes.length-1];
  if(nodes.length>1&&a.k==='rest')a.k='warm';
  if(nodes.length>1&&z.k==='rest')z.k='cool';
  return nodes;
}
function wrdDone(name,sport,nodes,more){
  if(!nodes.length)return{err:'unread'};
  const w={name:String(name||'').replace(/\s+/g,' ').trim().slice(0,80),sport:sport,tpl:'',steps:stwIds(wrdEnds(nodes))}, bad=stwCheck(w);
  return bad.length?{err:bad[0]==='long'?'long':'unread'}:Object.assign({w:w},more||{});
}

/* ---------- .ZWO ---------- */
const zwoIs=text=>/<workout_file[\s>]/.test(String(text||'').slice(0,4000));
function wrdZwo(text){
  const f=trackKid(trackXml(text),'workout_file'), box=trackKid(f,'workout'); if(!box)return{err:'unread'};
  if(/run/i.test(trackText(trackKid(f,'sportType'))))return{err:'run'};
  const steps=box.c.filter(e=>e.n!=='textevent'&&e.n!=='TextEvent'), out=[]; let bad=false;
  const num=(e,k)=>{const s=trackAttr(e,k);return s===''||!isFinite(+s)?null:+s}, pct=(e,k)=>{const v=num(e,k);return v==null?null:v*100};
  const cadOf=(e,k)=>{const one=num(e,k), lo=num(e,k+'Low'), hi=num(e,k+'High');
    return one>0?{lo:Math.round(one),hi:Math.round(one)}:lo>0&&hi>=lo?{lo:Math.round(lo),hi:Math.round(hi)}:null};
  steps.forEach(function(e,i){
    const at=i===0?'first':i===steps.length-1?'last':'', sec=num(e,'Duration'), cad=cadOf(e,'Cadence');
    if(e.n==='IntervalsT'){
      const n=num(e,'Repeat'), on=num(e,'OnDuration'), off=num(e,'OffDuration');
      const leg=(s,k,c)=>{const p=pct(e,k+'Power'), lo=pct(e,'Power'+k+'Low'), hi=pct(e,'Power'+k+'High');
        return p!=null?wrdLeaf(k==='On'?'work':'rest',s,p,p,c):lo!=null&&hi!=null?wrdLeaf(k==='On'?'work':'rest',s,lo,hi,c):null};
      const a=on>0?leg(on,'On',cad):null, b=off>0?leg(off,'Off',cadOf(e,'CadenceResting')):null;
      if(!(n>=1)||!a||(off>0&&!b)){bad=true;return}
      out.push({k:'rep',n:n,steps:b?[a,b]:[a]});return;
    }
    if(!(sec>0)){if(sec!=null||/^(Warmup|Cooldown|Ramp|SteadyState|FreeRide|Freeride|MaxEffort)$/.test(e.n))bad=true;return}
    if(/^freeride$|^maxeffort$/i.test(e.n)){out.push(wrdLeaf('work',sec,null,null,cad));return}
    const p=pct(e,'Power'); let lo=pct(e,'PowerLow'), hi=pct(e,'PowerHigh');
    if(p!=null&&lo==null&&hi==null)lo=hi=p;
    if(lo==null||hi==null||['Warmup','Cooldown','Ramp','SteadyState'].indexOf(e.n)<0){bad=true;return}
    if(e.n==='SteadyState'){out.push(lo===hi?wrdLevel(sec,lo,cad):wrdLeaf(wrdKind((lo+hi)/2),sec,lo,hi,cad));return}
    /* A cool-down goes down whichever way round its two numbers were written: apps write both. */
    if(e.n==='Cooldown'&&hi>lo){const x=lo;lo=hi;hi=x}
    out.push(...wrdRamp(sec,lo,hi,e.n==='Warmup'?'first':e.n==='Cooldown'?'last':at,cad));
  });
  return bad?{err:'unread'}:wrdDone(trackText(trackKid(f,'name')),'bike',wrdFold(out));
}

/* ---------- .ERG, .MRC ---------- */
const ergIs=text=>/^\s*\[COURSE HEADER\]/i.test(String(text||'').replace(/^\uFEFF/,''));
/* ftp: the person's own threshold power, or null. `ftp` in the answer: the one it was counted for, `own` when it is theirs. */
function wrdErg(text,ftp){
  const lines=String(text).replace(/^\uFEFF/,'').split(/\r\n|\r|\n/).map(s=>s.trim()), head={}, pts=[]; let unit='', part='';
  lines.forEach(function(s){
    const tag=/^\[(END )?([A-Z ]+)\]$/i.exec(s); if(tag){part=tag[1]?'':tag[2].trim().toUpperCase();return}
    if(part==='COURSE HEADER'){
      const kv=/^([^=]+?)\s*=\s*(.*)$/.exec(s), u=/^MINUTES\s+(\S+)/i.exec(s);
      if(kv)head[kv[1].toUpperCase()]=kv[2]; else if(u)unit=u[1].toUpperCase();
    }else if(part==='COURSE DATA'){
      const x=s.split(/[\s,;]+/), t=+x[0], v=+x[1];
      if(x.length>1&&x[0]!==''&&isFinite(t)&&isFinite(v))pts.push([t*60,v]);          // "18.00 LAP" marks a lap and has no value
    }
  });
  const own=+head.FTP>0?null:ftp, by=unit==='PERCENT'?100:unit==='WATTS'?(+head.FTP||own):null;
  if(unit==='WATTS'&&!(by>0))return{err:'thr',need:'power'};
  if(!by||pts.length<2)return{err:'unread'};
  const seg=[];
  for(let i=1;i<pts.length;i++){
    const s=pts[i][0]-pts[i-1][0], a=pts[i-1][1]/by*100, b=pts[i][1]/by*100, last=seg[seg.length-1];
    if(s<0||a<0||b<0)return{err:'unread'};
    if(!(s>0))continue;
    if(last&&last.a===last.b&&a===b&&a===last.a&&pts[i-1][1]===pts[i-2][1]&&last.end===pts[i-1][0]){last.s+=s;last.end+=s}      // one level, written point by point
    else seg.push({s:s,a:a,b:b,end:pts[i][0]});
  }
  const out=[]; seg.forEach((g,i)=>out.push(...wrdRamp(g.s,g.a,g.b,i===0?'first':i===seg.length-1?'last':'',null)));
  const name=head.DESCRIPTION||String(head['FILE NAME']||'').replace(/\.(erg|mrc)$/i,'');
  return wrdDone(name,'bike',wrdFold(out),unit==='WATTS'?{ftp:by,own:!!own}:null);
}

/* ---------- .FIT ---------- */
/* The workout's own messages; numbers of the public FIT SDK profile, as WOF_STEP writes them. @source S294 */
const WRD_FIT={0:{0:1},26:{4:1,8:'s'},27:{254:1,1:1,2:1,3:1,4:1,5:1,6:1,7:1,19:1,20:1,21:1,22:1}};
const WRD_SPORT={1:'run',2:'bike',5:'swim'};                   /* @source S294 */
const WRD_KIND={1:'rest',2:'warm',3:'cool',4:'rest'};          /* @source S294 — intensity; any other is work */
/* thrOf(sport) -> {power, hr, hrMax, speed} of the person today; what is missing is said by name. null: not a FIT workout. */
function wrdFit(u8,thrOf){
  let type=null, head=null; const list=[];
  const w=fitWalk(u8,WRD_FIT,function(g,m){
    if(g===0){if(type==null)type=m[0]} else if(g===26){if(!head)head=m} else list.push(m);
  });
  if(!w||type!==WOF_TYPE_WORKOUT)return null;
  if(w.cut||!head||!list.length)return{err:'unread'};
  const sport=WRD_SPORT[head[4]]; if(!sport)return{err:'sport'};
  const thr=thrOf(sport), nodes=[]; let err=null, need='';
  const stop=(e,n)=>{if(!err){err=e;need=n||''}};
  const share=function(kind,v){                                     // one number of the file -> percent of the threshold
    if(kind==='power'){if(v<GW_OFFSET.power)return v;if(!(thr.power>0)){stop('thr','power');return null}return(v-GW_OFFSET.power)/thr.power*100}
    if(kind==='hr'){
      if(!(thr.hr>0)){stop('thr','hr');return null}
      if(v>=GW_OFFSET.hr)return(v-GW_OFFSET.hr)/thr.hr*100;
      if(!(thr.hrMax>0)){stop('thr','hr');return null}return v/100*thr.hrMax/thr.hr*100;
    }
    if(!(thr.speed>0)){stop('thr','pace');return null}return v/1000/thr.speed*100;
  };
  list.sort((a,b)=>(a[254]||0)-(b[254]||0)).forEach(function(m,i){
    if(err)return;
    const at=m[254]==null?i:m[254], turn=gwCad(sport)>1&&Math.max(m[20]||0,m[22]||0,m[3]===GW_T_CAD?Math.max(m[4]||0,m[6]||0):0)<WRD_FEET?2:1, cadOf=(one,lo,hi)=>lo>0&&hi>=lo?{lo:lo*turn,hi:hi*turn}:one>0?{lo:one*turn,hi:one*turn}:null;
    if(m[1]===GW_REPEAT){
      const from=nodes.findIndex(x=>x.at>=m[2]); if(from<0||!(m[4]>=1)){stop('unread');return}
      const inside=nodes.splice(from);
      nodes.push({at:inside[0].at,x:{k:'rep',n:m[4],steps:inside.map(y=>y.x)}});return;
    }
    const lap=m[1]===GW_OPEN;                                       // until the Lap button
    if(!lap&&((m[1]!==GW_TIME&&m[1]!==GW_DIST)||!(m[2]>0))){stop('open');return}     // "until the pulse is below 120": no such step here
    const x={k:WRD_KIND[m[7]]||'work',dur:lap?{t:'lap',v:0}:m[1]===GW_TIME?{t:'time',v:Math.round(m[2]/1000)}:{t:'dist',v:m[2]/100},tgt:null,cad:null};
    const kind=m[3]===GW_T_HR?'hr':m[3]===GW_T_SPEED?'speed':m[3]===GW_T_POWER||(m[3]>=7&&m[3]<=10)?'power':null;   // 7–10: power averaged over 3, 10, 30 s, a lap
    if(m[3]===GW_T_CAD)x.cad=cadOf(m[4],m[5],m[6]);
    else if(kind){
      if(!(m[5]>0)&&!(m[6]>0)){stop('zone');return}                   // "zone 3" of a watch: its borders are not in the file
      const lo=share(kind,m[5]>0?m[5]:m[6]), hi=share(kind,m[6]>0?m[6]:m[5]); if(lo==null||hi==null)return;
      const metric=kind==='speed'?(sport==='run'?'pace':sport==='swim'?'css':null):kind;
      if(!metric||STW_METRICS[sport].indexOf(metric)<0){stop('unread');return}
      x.tgt={m:metric,lo:wrdR(Math.min(lo,hi)),hi:wrdR(Math.max(lo,hi))};
    }
    if(m[19]===GW_T_CAD&&!x.cad)x.cad=cadOf(m[20],m[21],m[22]);
    nodes.push({at:at,x:x});
  });
  if(err)return need?{err:err,need:need}:{err:err};
  return wrdDone(head[8],sport,nodes.map(y=>y.x));
}
/* The same steps, whatever ids they got: a file picked twice is one workout. A warm-up with a range has always been written
   into a .ZWO as one that rises, and a cool-down as one that falls, so read back they are still the same workout. */
const wrdRise=x=>x.tgt.ramp&&!(x.k==='warm'&&x.tgt.ramp==='up')&&!(x.k==='cool'&&x.tgt.ramp==='down')?[x.tgt.ramp]:[];
const wrdKey=w=>w.sport+JSON.stringify((function bare(l){return l.map(x=>x.k==='rep'?[x.n,bare(x.steps)]:[x.k,x.dur.t,x.dur.v,x.tgt?[x.tgt.m,x.tgt.lo,x.tgt.hi].concat(x.tgt.of||[],wrdRise(x)):0,x.cad?[x.cad.lo,x.cad.hi]:0])})(w.steps));
