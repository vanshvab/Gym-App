/* OVERHUMAN — a short night, and the lighter-day OFFER it may earn
   Layer rule: files under domain/ never touch the DOM.
   Spec: project doc claude/tasks/poor-night-readiness-spec.md (Ivan, 14 Dec:
   "do it professionally, with all the inaccuracies in mind"). Every number: S17.

   WHAT A SHORT NIGHT IS — from the watch's synced night, never a guess:
     sleep   under 6 h, or 90 min or more under the lifter's own 30-day median
             (Craven et al. 2022: the performance cost is seen at ≤ 6 h);
     AND the body says so too — last night's HRV under the 30-day baseline by
             one SD (on ln, as HRV-guided training reads it: Plews 2012), or the
             resting heart rate over its 30-day baseline by one SD.
     Not the vendor's sleep score and not the stages: consumer wearables get
     total sleep time roughly right against polysomnography and the stages
     and scores not (de Zambotti 2019; Chinoy 2021).
   NOTHING IS SAID when: no night synced for today; the night is under 3 h
   (watch off, or a nap); fewer than 14 nights of baseline; the time zone moved
   in the last 48 h (a night across a move is read against the wrong clock).

   WHETHER IT IS SAID TO THIS PERSON: one night of short sleep barely moves
   strength on average (Knowles 2018), and the average hides a very wide spread
   (Craven 2022: I² 98 %). So the offer is shown only once the lifter's own
   history proves it: at least 8 sessions after such a night, whose best sets ran
   lower than their usual by more than chance would explain (2 standard errors
   of their normal session-to-session spread). Then the offer quotes that number.

   WHAT THE OFFER CHANGES, if taken: main compound lifts only, one rep fewer at
   the same load and one more in reserve. Sets stay as planned (volume is for
   MEV/MRV), never on a deload week, and what is logged always wins. */

const NIGHT_SHORT=360, NIGHT_UNDER=90, NIGHT_FULL=180;                 // @source S17
const NIGHT_BASE=30, NIGHT_BASE_MIN=14, NIGHT_SD=1, NIGHT_TZ_H=48;      // @source S17
const NIGHT_PROOF_MIN=8, NIGHT_PROOF_Z=2, NIGHT_REF_DAYS=42, NIGHT_SOFT_H=3;  // @source S17

const nightMean=a=>sum(a)/a.length;
const nightSD=a=>{const m=nightMean(a);return a.length>1?Math.sqrt(sum(a.map(v=>(v-m)*(v-m)))/(a.length-1)):0};
const nightMid=a=>{const s=a.slice().sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const nightLen=x=>{const t=x&&x.sleep&&+x.sleep.total;return t>0?t:0};

/* The night filed under `date` (Garmin files a night under the day it ends),
   read against the 30 nights before it. {ok:false, why} when nothing may be said. */
function nightOf(date,noRun){
  const D=(typeof ST!=='undefined'&&ST.daily)||{}, x=D[date];
  if(!x||!nightLen(x))return{date,ok:false,why:'nosync'};
  const v=nightLen(x);
  if(v<NIGHT_FULL)return{date,ok:false,why:'nonight'};
  const prev=[];for(let i=1;i<=NIGHT_BASE;i++){const p=D[addDays(date,-i)];if(p)prev.push(p)}
  const base=prev.filter(p=>nightLen(p)>=NIGHT_FULL);
  if(base.length<NIGHT_BASE_MIN)return{date,ok:false,why:'base',n:base.length};
  /* A time-zone move: the offsets the watch stamped on the nights of the last
     48 h against the one most of the baseline carries. Nights recorded before
     the offset was kept carry none, and then there is nothing to compare. */
  const off=p=>p&&p.sleep&&p.sleep.o!=null&&isFinite(+p.sleep.o)?+p.sleep.o:null;
  const offs=base.map(off).filter(o=>o!=null);
  if(offs.length){
    const cnt={};offs.forEach(o=>cnt[o]=(cnt[o]||0)+1);
    const usual=+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];
    const recent=[x].concat([1,2].map(i=>D[addDays(date,-i)]).filter(Boolean)).slice(0,Math.ceil(NIGHT_TZ_H/24)+1);
    if(recent.some(p=>off(p)!=null&&off(p)!==usual))return{date,ok:false,why:'tz'};
  }
  const mid=nightMid(base.map(nightLen));
  const out={date,ok:true,sleep:{v,median:Math.round(mid),n:base.length,s:x.sleep.s||null,e:x.sleep.e||null},hrv:null,rhr:null};
  out.short=v<NIGHT_SHORT||v<=mid-NIGHT_UNDER;
  const hv=base.concat(prev.filter(p=>!nightLen(p)||nightLen(p)<NIGHT_FULL)).map(p=>+p.hrv).filter(h=>h>0);
  if(+x.hrv>0&&hv.length>=NIGHT_BASE_MIN){
    const L=hv.map(Math.log), m=nightMean(L), sd=nightSD(L);
    out.hrv={v:+x.hrv,n:hv.length,mean:Math.round(Math.exp(m)),floor:Math.round(Math.exp(m-NIGHT_SD*sd)),
      low:Math.log(+x.hrv)<m-NIGHT_SD*sd,pct:Math.round((1-(+x.hrv)/Math.exp(m))*100)};
  }
  const rv=prev.map(p=>+p.rhr).filter(h=>h>0);
  if(+x.rhr>0&&rv.length>=NIGHT_BASE_MIN){
    const m=nightMean(rv), sd=nightSD(rv);
    out.rhr={v:+x.rhr,n:rv.length,mean:Math.round(m),ceil:Math.round(m+NIGHT_SD*sd),high:+x.rhr>m+NIGHT_SD*sd};
  }
  out.body=!!((out.hrv&&out.hrv.low)||(out.rhr&&out.rhr.high));
  out.flag=!!(out.short&&out.body);
  if(out.flag&&!noRun){let k=1;while(k<7&&nightOf(addDays(date,-k),true).flag)k++;out.run=k}
  return out;
}

/* How a session went against the lifter's usual: for each main compound lift,
   its best set's estimated max over the median of the same lift's best sets in
   the 6 weeks before (at least two of them), less one; the session's figure is
   the mean of its lifts. null when no lift has a usual to compare with. */
function nightResidual(s,byEx){
  const r=[];
  (s.entries||[]).forEach(en=>{
    const ex=exById(en.exId);if(!ex||ex.t!=='compound'||en.rec||!workSets(en).length)return;
    const top=topSet(en,s.date);if(!top||!(top.e1rm>0))return;
    const from=addDays(s.date,-NIGHT_REF_DAYS);
    const ref=(byEx[en.exId]||[]).filter(o=>o.date<s.date&&o.date>=from).map(o=>o.e1rm);
    if(ref.length<2)return;
    r.push(top.e1rm/nightMid(ref)-1);
  });
  return r.length?nightMean(r):null;
}
/* The lifter's own proof, over every session before `asOf`: sessions after a
   flagged night against sessions after a usual one. */
function nightProof(asOf){
  const day=asOf||today(), ss=((typeof ST!=='undefined'&&ST.sessions)||[]).filter(s=>s&&s.date&&s.date<day);
  const byEx={};
  ss.forEach(s=>(s.entries||[]).forEach(en=>{
    if(en.rec||!workSets(en).length)return;const top=topSet(en,s.date);
    if(top&&top.e1rm>0)(byEx[en.exId]=byEx[en.exId]||[]).push({date:s.date,e1rm:top.e1rm});
  }));
  const F=[],N=[];
  ss.forEach(s=>{
    const n=nightOf(s.date,true);if(!n.ok)return;
    const r=nightResidual(s,byEx);if(r==null)return;
    (n.flag?F:N).push(r);
  });
  const out={n:F.length,need:NIGHT_PROOF_MIN,usual:N.length,ok:false,drop:null,noise:null};
  if(F.length<NIGHT_PROOF_MIN||N.length<2)return out;
  out.drop=nightMean(N)-nightMean(F);
  out.noise=NIGHT_PROOF_Z*nightSD(N)/Math.sqrt(F.length);
  out.ok=out.drop>out.noise;
  return out;
}

/* The offer for today's session, or null. `deload` is the plan's own answer for
   the week; `nowMs` the moment the logger opens. */
function nightOffer(date,nowMs,deload){
  if(deload)return null;
  const n=nightOf(date||today());
  if(!n.ok||!n.flag)return null;
  const proof=nightProof(n.date);
  if(!proof.ok)return null;
  const soft=!!(n.sleep.e&&(nowMs||Date.now())/1000-n.sleep.e<NIGHT_SOFT_H*3600);
  return{night:n,proof,soft,run:n.run||1};
}
/* The lighter target for one exercise: main compound lifts only, one rep fewer
   at the same load, one more in reserve. Anything else comes back as it was. */
function nightLighter(exId,tgt){
  const ex=exById(exId);
  if(!tgt||!ex||ex.t!=='compound'||!(+tgt.reps>1))return tgt;
  return Object.assign({},tgt,{reps:+tgt.reps-1,rir:(+tgt.rir||0)+1});
}
