/* OVERHUMAN — one ride of a cycling plan: why it is there, the same ride made shorter, and a threshold that has moved
   (Ivan, 30 Dec, of the picture velo-programy: «Так, будуй усі»; «апка може давати поради, але вона не може обмежувати»)

     bkdWhy(p, s, w)      {k, last, more}: the reason's name (strings bkday), the firm ride before this one, and whether this one
                          is more of the same kind
     bkdShort(p, x, s)    {slot, was, min}: the ride of today in BKD.MIN minutes, a long one in BKD.LONG; null when it is short
                          enough, a test, or was made shorter already
     bkdShortDo(p, x, s)  makes it so; what it returns staUndo takes back (domain/start-adapt.js)
     bkdAdvice(p)         {was, v, p20, date, act, src}: a threshold the last test, or a ride with 20 minutes on record, says has
                          moved; null when there is nothing to say or it was answered
     bkdTake(a), bkdKeep(a)   the answers. The plan's targets are percents, so its watts follow by themselves

   Nothing here is done without a tap. Layer rule: domain/ never touches the DOM. */

/* Minutes a ride can be cut to, an ordinary one and the longest; how much longer it must be to be worth it; the easy ends that
   stay, and the least of the last one. @source S806 */
const BKD={MIN:40,LONG:90,OVER:10,WARM:10,COOL:2};
/* Days a test speaks for, and how far off the threshold must be, as a share of it. @source S806 */
const BKD_TEST={DAYS:21,OFF:.01};

/* ---------- why ---------- */
const bkdKind=s=>s.f==='start'?'start':s.k==='long'?s.hard?'longFirm':'long':bkpIs(s)?s.f:s.hard?'thr':'easy';
/* Every firm ride but the long one, in order, up to this one. */
function bkdBefore(p,s,w){
  let last=null;
  for(const y of p.weeks){for(const z of (y.slots||[]).slice().sort((a,b)=>a.d-b.d)){if(y.w===w.w&&z.s===s.s)return last;if(bkpIs(z)&&!z.soft&&!z.calm)last=z}}
  return last;
}
function bkdWhy(p,s,w){
  const k=bkdKind(s), last=bkpIs(s)?bkdBefore(p,s,w):null;
  return{k:w.light&&k!=='test'?'light':k,last:last,more:!!last&&last.f===s.f&&s.hard>last.hard};
}

/* ---------- shorter ---------- */
function bkdShort(p,x,s){
  if(!s||s.sp!=='bike'||s.short||s.f==='test'||s.f==='start'||s.calm)return null;
  const min=s.k==='long'?BKD.LONG:BKD.MIN; if(s.min<min+BKD.OVER||s.hard&&s.k!=='long'&&!bkpIs(s))return null;
  const f=min/s.min, by=(p.by||{}).bike, A=BKP_AIM[by]||{}, E=A.easy, end=(k,m)=>E?[k,m*60,E[0],E[1]]:[k,m*60,null,null], r=v=>stpR(v*f);
  const o=Object.assign({},s,{min:min,km:Math.max(1,Math.round(s.km*f)),short:true,hard:0,st:s.st?[end('work',min)]:null},s.up>0?{up:Math.round(s.up*f/10)*10,eff:r(s.eff)}:{});
  if(!bkpIs(s)){if(s.k==='long')delete o.f;return{slot:o,was:s,min:min}}
  const g=bkpRung(s.f,BKP_RUNG[s.f].length-1,s.hard/60,min-BKD.WARM-BKD.COOL); if(!g)return null;
  o.st=[end('warm',BKD.WARM),bkpSteps(s.f,g.r,A),end('cool',min-BKD.WARM-bkpPart(s.f,g.r))];o.hard=Math.round(bkpHard(s.f,g.r)*60);
  return{slot:o,was:s,min:min};
}
const bkdShortDo=(p,x,s)=>{const c=bkdShort(p,x,s);return c?staDo(p,{[x.id]:{slot:c.slot}}):null};

/* ---------- a threshold that has moved ---------- */
const bkdKey=act=>'thrtest:'+act;
function bkdAdvice(p){
  const T=today(), rec=thrRec('power','bike',T), was=rec&&rec.v; if(!was||!p)return null;
  for(const x of prepEntries(p).filter(x=>!x.off&&x.prep.f==='test'&&x.date<=T&&dayGap(x.date,T)<=BKD_TEST.DAYS).sort((a,b)=>a.date<b.date?1:-1)){
    const l=calLink(x.date).by[x.id], a=l&&l.fact.k==='act'&&l.fact.rec, w=a&&!isEbike(a)&&+(a.best||{})[1200]; if(!w)continue;
    const d=learnRead().dec[bkdKey(a.id)], v=Math.round(w*THR_TEST20); if(d&&d.choice==='plan'||rec.from>=x.date)break;
    return Math.abs(v-was)/was<BKD_TEST.OFF?null:{was:was,v:v,p20:w,date:x.date,act:a.id,src:'test'};
  }
  const o=thrOffers(T).find(o=>o.kind==='power'&&o.sport==='bike'), a=o&&thrActs().find(a=>a.id===o.act);
  return o&&o.was!=null&&a&&(a.best||{})[1200]>0?{was:was,v:Math.round(o.v),p20:+a.best[1200],date:o.date,act:o.act,src:'ride'}:null;
}
const bkdTake=a=>thrSet('power','bike',a.v,today(),a.src==='test'?'test':'offer');
function bkdKeep(a){if(a.src==='test')staSay(bkdKey(a.act));if(a.v>a.was)thrDecline({kind:'power',sport:'bike',v:a.v})}
