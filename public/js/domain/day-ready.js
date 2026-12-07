/* OVERHUMAN — today's load hint from last night's sleep and HRV
   Layer rule: files under domain/ never touch the DOM.

   The logger already has a target for each set (meso.js, suggestLoad:
   {w, reps, rir}). On a day the watch shows the body clearly under its own
   usual, the hint is: the same weight, one rep fewer — one more rep in
   reserve. The load stays because strength does not leave in a night; the
   reserve grows because a short or stressed night lowers how hard a set
   can be pushed and recovered from, and RP's answer to a bad day is to
   ease effort, not to rebuild the plan.

   WHAT COUNTS AS "CLEARLY UNDER", with no threshold made up here:
     HRV    last night's value against the lifter's own previous seven days,
            on its logarithm (ln), the way HRV-guided training reads it: a
            day below the 7-day mean minus one standard deviation is a low
            day (Kiviniemi et al. 2007, Eur J Appl Physiol, the decision
            rule; Plews et al. 2012/2013, the rolling 7-day ln baseline).
     sleep  last night under 7 hours — the adult minimum of the AASM/SRS
            consensus (Watson et al. 2015, Sleep) — AND below the lifter's
            own 7-day mean minus one standard deviation. Both: someone who
            always sleeps 6.5 h is not having a bad night at 6.5 h, and a
            9 h sleeper at 7.5 h is not short of anything.
   Each needs last night's reading and at least four of the previous seven
   (READY_MIN): fewer is too few to call anything usual, and then nothing is
   said. With learning switched off nothing is said either.

   The numbers behind every hint come back with it, so the logger can say
   why in figures ("HRV 41 ms, your week 55 ms") instead of asserting it. */

const READY_DAYS=7, READY_MIN=4, READY_SLEEP_MIN=420;

function readyStats(vals){
  const n=vals.length, m=sum(vals)/n;
  const sd=n>1?Math.sqrt(sum(vals.map(v=>(v-m)*(v-m)))/(n-1)):0;
  return{n,m,sd};
}
/* Last night against the previous seven, for one date (the wake-up day,
   which is the date Garmin files a night under). */
function dayReady(date){
  date=date||today();
  const D=ST.daily||{}, d=D[date]||{};
  const prev=[];for(let i=1;i<=READY_DAYS;i++){const x=D[addDays(date,-i)];if(x)prev.push(x)}
  const out={date,bad:false,hrv:null,sleep:null};
  if(!learnOn())return out;
  const hv=prev.map(x=>+x.hrv).filter(v=>v>0);
  if(+d.hrv>0&&hv.length>=READY_MIN){
    const S=readyStats(hv.map(Math.log)), lv=Math.log(+d.hrv);
    out.hrv={v:+d.hrv,n:S.n,mean:Math.round(Math.exp(S.m)),low:lv<S.m-S.sd,
      floor:Math.round(Math.exp(S.m-S.sd))};
  }
  const sl=prev.map(x=>x.sleep&&+x.sleep.total).filter(v=>v>0), tn=d.sleep&&+d.sleep.total;
  if(tn>0&&sl.length>=READY_MIN){
    const S=readyStats(sl);
    out.sleep={v:tn,n:S.n,mean:Math.round(S.m),low:tn<READY_SLEEP_MIN&&tn<S.m-S.sd,floor:Math.round(S.m-S.sd)};
  }
  out.bad=!!((out.hrv&&out.hrv.low)||(out.sleep&&out.sleep.low));
  return out;
}
/* A set's target on such a day: same weight, one rep fewer, one more in
   reserve. Anything that is not a bad day comes back untouched. */
function readyAdjust(target,r){
  if(!target||!r||!r.bad)return target;
  const reps=+target.reps;
  if(!(reps>1))return target;                    // a single cannot lose a rep
  return Object.assign({},target,{reps:reps-1,rir:(+target.rir||0)+1,ready:r});
}
