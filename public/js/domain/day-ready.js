/* OVERHUMAN — today's load hint from last night's sleep and HRV
   Layer rule: files under domain/ never touch the DOM.

   The logger already has a target for each set (meso.js, suggestLoad:
   {w, reps, rir}). On a day the watch shows the body clearly under its own
   usual, the hint is: the same weight, one rep fewer — one more rep in
   reserve. The load stays because strength does not leave in a night; the
   reserve grows because a short or stressed night lowers how hard a set
   can be pushed and recovered from, and RP's answer to a bad day is to
   ease effort, not to rebuild the plan.

   WHAT COUNTS AS "CLEARLY UNDER" is the one rule every screen uses for a
   night (domain/activities.js, hrvState / sleepState; audit F6, 15 Dec):
     HRV    last night's ln HRV under the mean − 1 SD of the 30 nights before
            (Kiviniemi 2007, Plews 2012; S02);
     sleep  a short night (under 6 h, or 90 min under the person's own
            median; S40), or under 7 h AND under their own mean − 1 SD (S02).
   Each needs at least 14 of the 30 nights before (READ_BASE_MIN): fewer is
   too few to call anything usual, and then nothing is said. (Learning has
   had no off switch since 7 Dec 2026, so nothing here reads one.)

   The numbers behind every hint come back with it, so the logger can say
   why in figures ("HRV 41 ms, your usual 55 ms") instead of asserting it. */

/* Last night against the 30 before it, for one date (the wake-up day,
   which is the date Garmin files a night under). */
function dayReady(date){
  date=date||today();
  const out={date,bad:false,hrv:null,sleep:null};
  const H=hrvState(date), S=sleepState(date);
  if(H&&H.lvl!=='none')out.hrv={v:H.v,n:H.n,mean:Math.round(H.mean),low:H.low,floor:Math.round(H.floor)};
  if(S&&S.lvl!=='none'&&S.mean!=null)out.sleep={v:S.v,n:S.n,mean:Math.round(S.mean),low:S.lvl!=='ok',floor:Math.round(S.floor)};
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
