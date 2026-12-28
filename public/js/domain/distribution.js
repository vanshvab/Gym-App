/* OVERHUMAN — how the work was spread, as a position rather than a count.

   Hevy draws this as a radar of raw set counts. That shape says which muscle
   got the most sets, which is almost never the question. Ten sets of calves
   and ten sets of back are the same spoke there, and they mean opposite
   things: one is already past what calves need, the other is short of what a
   back needs to grow.

   So the radius here is not sets. It is where the muscle sits on ITS OWN
   scale — the landmarks lm() gives, with whatever the lifter has set by hand
   or the app has learned:

       0   nothing at all
       1   at MEV, the least that grows anything
       2   at MAV, where most of the growth is
       3   at MRV, the most that can be recovered from
      >3   past MRV, which is not more growth

   A shape that reaches the second ring all round is a good period. A spoke
   short of the first ring is a muscle that is not being trained, whatever its
   set count looks like beside the others.

   Three rules this file keeps, each written down elsewhere in the repo:

   1. Only DIRECT sets are held against a landmark. Indirect sets are half a
      set each and are shown beside the count, never added into the comparison
      — adding them moves RP's scale (volumeOf, domain/training.js). So the
      radius is direct sets; `ind` travels alongside for the list to show.
   2. A landmark is NEVER summed across a group. RP publishes them per muscle
      and a group has none (the note above MUS_GROUPS). A group's radius is
      therefore the mean of its own muscles' positions, each against its own
      landmarks. This is the second reader of MUS_GROUPS and it stays inside
      that rule: it uses the grouping, not an invented group landmark.
   3. A group is reported by its WORST muscle. Four deltoid heads averaging
      "in the zone" can still hide a rear delt getting nothing, and that is
      the one worth doing something about.

   Where a muscle sits is `volStatus` (domain/training.js) — one predicate for
   that question in the whole app, so the radar, the volume screen and the
   advice cannot disagree.

   Layer rule: files under domain/ never touch the DOM. */

/* Past MRV the spoke keeps growing, slowly, and stops: a week at double MRV
   should look wrong, not fill the screen. */
const DIST_MAX=3.6;

/* Where one muscle's direct sets sit on its own scale. null when the muscle
   has no landmark to be measured against. */
function distPos(n,L){
  if(!L||!(L.mev>0))return null;
  n=Math.max(0,+n||0);
  const mev=L.mev, mav=L.mav>mev?L.mav:mev+1, mrv=L.mrv>mav?L.mrv:mav+1;
  if(n<=0)return 0;
  if(n<mev)return n/mev;
  if(n<mav)return 1+(n-mev)/(mav-mev);
  if(n<mrv)return 2+(n-mav)/(mrv-mav);
  return Math.min(DIST_MAX,3+(n-mrv)/mrv);
}

/* The sets of a period, per muscle, as a WEEKLY figure — every landmark is a
   weekly number, so a month's total against a weekly MRV would say everything
   was over the ceiling. `weeks` is how many weeks the period covers; 1 for a
   week. Rounded to one decimal, because a month of four and a half sessions
   does not divide into whole sets. */
function distSets(sessions,weeks){
  const v=volumeOf(sessions||[]), w=Math.max(1,+weeks||1), r=x=>Math.round(x/w*10)/10;
  const dir={},ind={};
  Object.keys(MUS).forEach(function(k){
    if(v.dir[k]>0)dir[k]=r(v.dir[k]);
    if(v.ind[k]>0)ind[k]=r(v.ind[k]);
  });
  /* The sets done, each as 1, where easy ones counted for less (S230): the
     rows then say so. */
  const raw=volumeOf(sessions||[],true).dir, all={};
  Object.keys(dir).forEach(function(k){if(raw[k]>v.dir[k])all[k]=r(raw[k])});
  const easy=Object.keys(all).length?{all:all}:{};
  /* Whether the period held a squat, a leg press or a deadlift: the glutes'
     MEV depends on it (mevFor, training.js). */
  return Object.assign({dir:dir,ind:ind,hip:hipDriveIn(sessions||[])},easy);
}

/* The axes. 'group' is the seven that fit across a phone; 'muscle' is every
   muscle with a landmark that got direct work this period, or in the one it
   is compared with (`also`): trained then and not now is worth seeing. */
function distAxes(mode,dir,also){
  dir=dir||{};also=also||{};
  if(mode==='muscle'){
    return Object.keys(MUS).filter(function(k){
      const L=lm(k);
      return L&&L.mev>0&&((dir[k]||0)>0||(also[k]||0)>0);
    }).map(function(k){return{k:k,mus:[k]}});
  }
  return MUS_GROUPS.map(function(g){
    /* A muscle with no MEV — the provisional ones — has nothing to be
       measured against and would drag a group's mean towards nothing. */
    return{k:g.k,mus:g.mus.filter(function(k){const L=lm(k);return L&&L.mev>0})};
  }).filter(function(g){return g.mus.length});
}

/* One period's shape: an entry per axis, ready to draw and to list. */
function distShape(dir,ind,mode,hip,all,also){
  dir=dir||{};ind=ind||{};
  return distAxes(mode,dir,also).map(function(a){
    const parts=a.mus.map(function(k){
      const L=lm(k), n=dir[k]||0;
      return Object.assign({k:k,n:n,ind:ind[k]||0,mev:L.mev,mav:L.mav,mrv:L.mrv,hip:hip,
        pos:distPos(n,L),state:volZone(k,n,ind[k]||0,hip)},all&&all[k]>n?{all:all[k]}:{});
    }).filter(function(x){return x.pos!=null});
    if(!parts.length)return null;
    const pos=parts.reduce(function(s,x){return s+x.pos},0)/parts.length;
    const worst=parts.slice().sort(function(x,y){return x.pos-y.pos})[0];
    const sum=f=>Math.round(parts.reduce(function(s,x){return s+f(x)},0)*10)/10;
    return{k:a.k,mus:parts.map(function(x){return x.k}),
      n:sum(function(x){return x.n}),ind:sum(function(x){return x.ind}),
      pos:pos,state:worst.state,worst:worst.k,
      parts:parts.slice().sort(function(x,y){return x.pos-y.pos})};
  }).filter(Boolean);
}

/* ---------- balance ----------
   Said only where there is a real difference. Each pair is one lifters
   actually use, counted in direct sets, and the threshold is the point past
   which it is worth changing something rather than a rounding difference.
   Nothing here is held against a landmark, so summing inside a side is fine:
   it is one count against another count. */
const DIST_BAL=[
  {k:'pushpull',a:['chest','fdelt','triceps'],b:['back','traps','biceps','rdelt']},
  {k:'updown',  a:['chest','back','sdelt','biceps','triceps'],b:['quads','hams','glutes','calves']},
  {k:'delts',   a:['fdelt'],b:['rdelt']}
];
const DIST_BAL_EDGE=1.5;          // half as much again, or more

function distBalance(dir){
  dir=dir||{};
  const sum=list=>list.reduce(function(s,k){return s+(dir[k]||0)},0);
  const out=[];
  DIST_BAL.forEach(function(b){
    const a=sum(b.a), c=sum(b.b);
    if(a<2&&c<2)return;                        // nothing worth comparing yet
    const hi=Math.max(a,c), lo=Math.min(a,c);
    if(lo>0&&hi/lo<DIST_BAL_EDGE)return;       // close enough to leave alone
    if(lo===0&&hi<4)return;                    // too little either way to call
    out.push({k:b.k,a:Math.round(a*10)/10,b:Math.round(c*10)/10,
      lead:a>=c?'a':'b',ratio:lo>0?Math.round(hi/lo*10)/10:null});
  });
  return out;
}
