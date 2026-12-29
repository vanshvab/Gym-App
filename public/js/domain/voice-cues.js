/* OVERHUMAN — the voice coach on runs and rides: what is due to be said, and when (docs/team/specs/voice-coach.md).
   Ivan, 29 Dec 2026: «Ой, давай зробимо. Постав його як план, і щоб не забулося і не загубилося.»

   No DOM and no words here. The recording screen hands in one snapshot per beat; the answer is the cues due since the last
   beat, each {k, prio, key, p} — a string key and its numbers — which ui/voice-say.js turns into words with t() and speaks.

     voiceStep(mem, snap, o)   → {mem, cues}   mem is what was said so far (start with null); never written anywhere
     voiceSplitOf(a, b, every) → the split passed between two snapshots, or null
     voicePaceParts(sec)       → {m, s}  a pace in seconds per km as whole minutes and seconds, rounded to the second

   snap = {t: seconds moving, m: metres, kmh?, hr?, w?, state: 'go'|'pause'|'auto'|'done', at: ms clock,
           step?: {id, i, n, left: s, work: bool, kind?: 'warm'|'work'|'rest'|'cool', lo?, hi?, unit?: 'pace'|'w'|'hr'|'kmh', len?: {s|m}, last: bool},
           next?: {work: bool, len: {s|m}, lo?, hi?, unit?}, now?: {pace?: s/km, w?, hr?, kmh?}}
   o    = {mode: 'run'|'ride', every: {m}|{s}, say: {pace, time, avg, hr, power}, steps, alerts, events}

   A cue carries its priority (1 highest): a turn of the route is 1 (ui/ride-route.js), a workout step 2, a target alert 3,
   a split 4, start/pause/finish 5. ui/voice-say.js plays them in that order and drops one that waited too long.            */

/* Target alerts: outside the range for ALERT_AFTER s in a row; again no sooner than ALERT_GAP s; never in the first
   ALERT_QUIET s of a step (the pace settles after a change). The next step is announced NEXT_AT s before the end.
   A split is counted only when the distance moved forward by less than JUMP_M in one beat (a GPS jump is not a km). */
const VOICE={ALERT_AFTER:15,ALERT_GAP:60,ALERT_QUIET:30,NEXT_AT:10,JUMP_M:500};      // @source S720

function voicePaceParts(sec){
  const x=Math.round(Number(sec)); if(!(x>0))return null;
  return{m:Math.floor(x/60),s:x%60};
}

/* The split passed between a (earlier) and b (now), by distance or by moving time. Its time is found where the line from a to
   b crosses the boundary, so a split does not take the length of a beat with it. */
function voiceSplitOf(a,b,every){
  if(!a||!b||!every)return null;
  if(every.m>0){
    const k0=Math.floor(a.m/every.m), k1=Math.floor(b.m/every.m);
    if(k1<=k0||b.m-a.m>VOICE.JUMP_M)return null;
    const at=k1*every.m, f=b.m>a.m?(at-a.m)/(b.m-a.m):1;
    return{n:k1,m:at,t:a.t+f*(b.t-a.t)};
  }
  if(every.s>0){
    const k0=Math.floor(a.t/every.s), k1=Math.floor(b.t/every.s);
    if(k1<=k0)return null;
    const at=k1*every.s, f=b.t>a.t?(at-a.t)/(b.t-a.t):1;
    return{n:k1,t:at,m:a.m+f*(b.m-a.m)};
  }
  return null;
}

/* Where the figure stands against the step's range: -1 under, 1 over, 0 inside or no range. For a pace "over" means too
   fast, which is a SMALLER number of seconds per km. */
function voiceSide(step,now){
  if(!step||!now||!step.unit||!(step.lo>0)||!(step.hi>0))return 0;
  const v=now[step.unit]; if(!(v>0))return 0;
  if(step.unit==='pace')return v<step.lo?1:v>step.hi?-1:0;
  return v>step.hi?1:v<step.lo?-1:0;
}

function voiceStep(mem,snap,o){
  const M=Object.assign({last:null,split:{t:0,m:0},step:null,stepT:0,next:null,out:null,said:-1e9,state:''},mem||{}), cues=[];
  if(!snap)return{mem:M,cues:cues};
  const say=(o&&o.say)||{}, ride=o&&o.mode==='ride', at=snap.t;

  /* start, pause, auto-pause, resume, finish */
  if(snap.state!==M.state){
    const was=M.state; M.state=snap.state;
    if(o&&o.events){
      const key=!was&&snap.state==='go'?'voice.start':snap.state==='pause'?'voice.pause':snap.state==='auto'?'voice.autoPause':
        snap.state==='done'?'voice.done':snap.state==='go'&&(was==='pause'||was==='auto')?'voice.resume':'';
      if(key)cues.push({k:'event',prio:5,key:key,p:key==='voice.done'?{km:Math.round(snap.m/100)/10,min:Math.round(snap.t/60)}:{}});
    }
  }

  /* the split */
  const sp=M.last&&snap.state==='go'?voiceSplitOf(M.last,snap,o&&o.every):null;
  if(sp){
    const dt=sp.t-M.split.t, dm=sp.m-M.split.m, p={n:sp.n,km:Math.round(sp.m/100)/10};
    if(dt>0&&dm>0){
      if(ride){p.kmh=Math.round(dm/dt*3.6)}else{const x=voicePaceParts(dt/(dm/1000));if(x){p.pm=x.m;p.ps=x.s}}
    }
    const parts=[];
    if(say.pace!==false)parts.push(ride?'splitRide':'split'); else parts.push(ride?'splitRideOnly':'splitOnly');
    if(say.time!==false)parts.push('time');
    if(say.avg&&sp.m>0&&sp.t>0){if(ride)p.avgKmh=Math.round(sp.m/sp.t*3.6);else{const a=voicePaceParts(sp.t/(sp.m/1000));if(a){p.am=a.m;p.as=a.s}}parts.push(ride?'avgRide':'avg')}
    if(say.hr!==false&&snap.hr>0){p.hr=Math.round(snap.hr);parts.push('hr')}
    if(ride&&say.power!==false&&snap.w>0){p.w=Math.round(snap.w);parts.push('power')}
    p.h=Math.floor(sp.t/3600); p.min=Math.floor(sp.t%3600/60); p.sec=Math.floor(sp.t%60);
    cues.push({k:'split',prio:4,key:'voice.split',parts:parts,p:p});
    M.split={t:sp.t,m:sp.m};
  }

  /* the steps of a planned workout */
  const st=snap.step;
  if(o&&o.steps&&st&&snap.state==='go'){
    if(M.step!==st.id){
      M.step=st.id; M.stepT=at; M.next=null; M.out=null;
      cues.push({k:'step',prio:2,key:st.last?'voice.stepLast':'voice.stepNow',p:{i:st.i,n:st.n,work:!!st.work,kind:st.kind||'',len:st.len||null,lo:st.lo,hi:st.hi,unit:st.unit||''}});
    }else if(snap.next&&st.left<=VOICE.NEXT_AT&&st.left>0&&M.next!==st.id){
      M.next=st.id;
      cues.push({k:'step',prio:2,key:'voice.stepNext',p:{left:Math.round(st.left),work:!!snap.next.work,len:snap.next.len||null,lo:snap.next.lo,hi:snap.next.hi,unit:snap.next.unit||''}});
    }
    /* the target */
    const side=o.alerts&&st.work&&at-M.stepT>=VOICE.ALERT_QUIET?voiceSide(st,snap.now):0;
    if(!side)M.out=null;
    else{
      if(!M.out||M.out.side!==side)M.out={side:side,t:at};
      const since=at-M.out.t;
      if(since>=VOICE.ALERT_AFTER&&at-M.said>=VOICE.ALERT_GAP){
        M.said=at;
        cues.push({k:'alert',prio:3,key:st.unit==='pace'||st.unit==='kmh'?(side>0?'voice.fast':'voice.slow'):st.unit==='w'?(side>0?'voice.powerHi':'voice.powerLo'):(side>0?'voice.hrHi':'voice.hrLo'),p:{lo:st.lo,hi:st.hi,unit:st.unit}});
      }
    }
  }

  M.last={t:snap.t,m:snap.m};
  return{mem:M,cues:cues.sort((a,b)=>a.prio-b.prio)};
}
