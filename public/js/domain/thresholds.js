/* OVERHUMAN — thresholds: what a session's intensity is measured against
   Layer rule: files under domain/ and core/ never touch the DOM.

   Spec: docs/redesign/load-model.md 2.1 (heart-rate anchors) and 2.6.

   A threshold is a decision a person makes (typed in, a test, or a
   proposal they accepted), so it is kept, never estimated-and-stored:
     ST.thr[id] = {id, kind, sport, v, from, at, src, off}
       kind   'power' (W) · 'pace' (run, m/s) · 'css' (swim, m/s)
              'hr' (threshold heart rate) · 'max' · 'rest' (beats/min)
       sport  'bike' · 'run' · 'swim' · 'all'
       from   the date it counts from — history before it keeps the value
              it had then (L6), so yesterday's load never moves
       at     when the person decided it; the sync takes the newer whole
              (SYNC_DECISIONS has thr.*)
       off    true once switched off: a record is never removed, because a
              removal cannot travel between devices
   Speeds are stored as speeds, so "higher" means "stronger" for every kind
   and the rule "the app never proposes a lower value" reads the same way.

   Everything else here — the heart-rate anchors, zones, proposals — is an
   estimate, recomputed from history on every read and never written.     */

/* Zones, as the integer percent of the threshold at the TOP of zones 1–4
   (a practical convention of coaching tables, not a study; spec 2.6):
     power  < 56 · 56–75 · 76–90 · 91–105 · > 105
     hr     < 81 · 81–89 · 90–93 · 94–99 · ≥ 100
     pace   < 78 · 78–88 · 88–95 · 95–101 · > 101   (speed, run)        */
const ZONES={power:[55,75,90,105],hr:[80,89,93,99],pace:[77,87,94,101]};  // @source S42
function zoneOf(kind,pct){
  const b=ZONES[kind]; if(!b||!isFinite(pct))return null;
  const p=Math.round(pct*100);
  return 1+b.filter(x=>p>x).length;
}

/* ---------- the records ---------- */
/* What each zone 1–4 reaches, in the threshold's own unit: whole watts or beats as zoneOf would sort them (it rounds the
   percent, so 226 W of 250 is 90 % and still zone 3), the speed where the next zone begins for pace. */
function zoneEdges(kind,thr){
  return ZONES[kind].map(p=>{const e=(p+.5)*thr/100;return kind==='pace'?e:Math.ceil(e-1e-9)-1});
}
const THR_TEST20=0.95;   // the best 20 minutes to a threshold  @source S42
/* Critical swim speed, m/s, of 400 m and 200 m in seconds; null when 400 took no more than twice the 200. Wakayoshi 1992 */
const thrCss=(t400,t200)=>t400>2*t200*(1-1e-9)&&t200>0?200/(t400-t200):null;
const thrList=()=>{const o=ST.thr||{};return Object.keys(o).map(k=>o[k]).filter(r=>r&&typeof r==='object')};
/* The record in force for a kind and sport on a date: set from the latest
   date not after it; two from the same date — the later decision. A sport
   with none of its own falls back to one set for all sports. */
function thrRec(kind,sport,date){
  const pick=sp=>thrList().filter(r=>r.kind===kind&&r.sport===sp&&!r.off&&r.from<=date&&isFinite(r.v))
    .sort((a,b)=>a.from===b.from?(b.at||0)-(a.at||0):(a.from<b.from?1:-1))[0]||null;
  return pick(sport)||(sport!=='all'?pick('all'):null);
}
function thrAt(kind,sport,date){const r=thrRec(kind,sport||'all',date||today());return r?r.v:null}

function thrSet(kind,sport,v,from,src){
  if(!ST.thr||typeof ST.thr!=='object'||Array.isArray(ST.thr))ST.thr={};
  const r={id:uid(),kind:kind,sport:sport||'all',v:+v,from:from||today(),at:stampAt(),src:src||'typed',off:false};
  ST.thr[r.id]=r; save();
  return r;
}
/* The values a sport went through, oldest first: one for a date, the later decision. */
function thrHistory(kind,sport){
  const all=thrList().filter(r=>r.kind===kind&&!r.off&&isFinite(r.v)), own=all.filter(r=>r.sport===sport), l=own.length?own:all.filter(r=>r.sport==='all'), by={};
  l.forEach(r=>{if(!by[r.from]||(by[r.from].at||0)<=(r.at||0))by[r.from]=r});
  return Object.keys(by).sort().map(d=>by[d]);
}
/* "Not now" to a proposal is a decision too, kept beside the thresholds under one id for each kind and sport, so it
   travels like them. The same or a lower value is not offered again; a higher one is. A threshold heart rate with
   nothing to compare it with is not offered either: the average of an easy ride would pass for one (see hard above). */
function thrDecline(o){
  if(!ST.thr||typeof ST.thr!=='object'||Array.isArray(ST.thr))ST.thr={};
  const id='no:'+o.kind+':'+o.sport;
  ST.thr[id]={id:id,kind:'no-'+o.kind,sport:o.sport,v:o.v,from:today(),at:stampAt(),src:'declined',off:false}; save();
}
/* The value the way it is said: whole watts and beats, whole seconds of a pace. */
const thrSaid=(kind,v)=>Math.round(kind==='pace'?1000/v:kind==='css'?100/v:v);
const thrOffers=date=>thrPropose(date).filter(o=>{if(o.was==null?o.kind==='hr':thrSaid(o.kind,o.v)===thrSaid(o.kind,o.was))return false;const n=(ST.thr||{})['no:'+o.kind+':'+o.sport];return!(n&&!n.off&&o.v<=n.v*(1+1e-9))});
function thrOff(id){
  const r=ST.thr&&ST.thr[id]; if(!r)return null;
  ST.thr[id]=Object.assign({},r,{off:true,at:Math.max(Date.now(),(r.at||0)+1)}); save();
  return ST.thr[id];
}

/* ---------- heart-rate anchors (2.1) ---------- */
const thrActs=()=>Array.isArray(ST.activities)?ST.activities:[];
const thrDays=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
/* The third highest maximum heart rate of the 24 months up to the date:
   a single spike (a strap's crackle) is left out by taking the third. */
function hrMaxSeen(date){
  /* The history sorted once per state (stMemo), then the first three inside the
     24 months: it was filtered and sorted whole for every date asked. The sort
     is stable, so equal maxima keep their order, as before. */
  const all=stMemo('hrMaxSorted',[],function(){return thrActs().filter(a=>a&&a.hrMax>0).sort((a,b)=>b.hrMax-a.hrMax).map(a=>({a:a,day:thrDays('2000-01-01',a.date)}))});
  const l=[], D=thrDays('2000-01-01',date);
  for(let i=0;i<all.length&&l.length<3;i++){const k=D-all[i].day;if(k>=0&&k<730)l.push(all[i].a)}
  return l.length>=3?{v:l[2].hrMax,act:l[2].id}:null;
}
function ageOn(bday,date){
  if(!bday||!/^\d{4}-\d\d-\d\d/.test(bday))return null;
  let y=+date.slice(0,4)-+bday.slice(0,4);
  if(date.slice(5,10)<bday.slice(5,10))y--;
  return y>0?y:null;
}
/* The maximum when none is typed in. The highest beats of workouts are only as high as the person has gone: after three
   easy rides the third highest was 120, the threshold came out near 111 and every Load too high. So what was seen counts once it
   comes within one standard error of what the age says (a sign the heart has been near its limit), and from there it
   is a measurement and wins, higher or lower. Until then the age formula stands (Ivan, 23 Dec). With no birthday there
   is nothing to compare with and what was seen stands, as before. */
const HR_AGE_SEE=10.8;   // beats/min, Nes 2013  @source S277
function hrMaxFound(date){
  const s=hrMaxSeen(date), age=ageOn((ST.profile||{}).bday,date), f=age?208-0.7*age:null;     // Tanaka 2001
  if(s&&(f==null||s.v>=f-HR_AGE_SEE))return{v:s.v,src:'seen'};
  return f!=null?{v:f,src:'age'}:null;
}
/* hrOn is asked once per activity on every read of the load (loadDays), so
   the answer is kept per date and sport (stMemo, core/store.js): thrown away
   on every save() and whenever the state or a section of it is replaced. In
   memory only — a read does not write the state. */
function hrOn(date,sport){
  date=date||today(); sport=sport||'all';
  return Object.assign({},stMemo('hrOn',[date,sport],function(){return hrCalc(date,sport)}));
}
/* {rest, max, thr, sex, est}: est is true when the threshold is the
   formula's (rest + 0.85 × reserve), not a test or a typed value — and when
   the profile does not say the person's sex, so the curve is the men's by
   default (audit F22: for a woman at half her reserve that reads about 8 %
   low), and the Load from heart rate is an estimate and says so. */
function hrCalc(date,sport){
  const p=ST.profile||{};
  let max=thrAt('max',sport,date);
  if(max==null){const f=hrMaxFound(date);if(f)max=f.v}
  let rest=typeof dailyAvg==='function'?dailyAvg('rhr',30,date):null;
  if(rest==null)rest=thrAt('rest',sport,date);
  if(rest==null)rest=60;
  let thr=thrAt('hr',sport,date), est=false;
  if(thr==null){est=true;thr=max!=null?rest+0.85*(max-rest):null}
  return{rest:rest,max:max,thr:thr,sex:p.sex==='f'?'f':'m',est:est||(p.sex!=='f'&&p.sex!=='m')};
}

/* ---------- proposals (2.6, L7) ----------
   Read off the last 42 days, offered as "was → would be, from which
   session", applied only when the person agrees (thrSet). Never lower:
   only a test can lower a threshold.

   A summary carries a session's average, not its best stretch. The best
   20 minutes of a ride are never below the average of a ride of 20 minutes
   or more (and the same for 30 minutes of a run), so the average is a
   floor of the number the rule asks for: the proposal can come late, it
   cannot overshoot.                                                       */
const isEbike=a=>!!(a&&(a.ebike||/^e_bike/.test(a.gtype||'')));
const flatRun=a=>!(a.elev>0)||a.elev/a.dist<=15;
/* A ride read from a file knows its best 20 minutes (import-rides.js); any other gives its average, the floor of it. */
const pwr20=a=>+((a.best||{})[1200])||a.pw;
function thrPropose(date){
  date=date||today();
  const win=thrActs().filter(a=>a&&a.date<=date&&thrDays(a.date,date)<42);
  const best=(l,f)=>l.reduce((b,a)=>{const v=f(a);return v>0&&(!b||v>b.v)?{v:v,a:a}:b},null);
  const out=[], add=(kind,sport,was,v,a)=>out.push({kind:kind,sport:sport,was:was,v:v,act:a?a.id:null,date:a?a.date:null});

  /* A FIRST power or pace threshold (none in force) is read only off a session
     that was hard by heart rate: its average at least zone 4 of the threshold
     heart rate in force (≥ 94 %, ZONES.hr). The best average of an easy ride
     is not a test — an easy spin gives a power far under the real threshold, and a threshold set too low multiplies every Load by its square
     (A3 audit, D4). A session with no heart rate proves nothing. Against a
     threshold already in force the rule is unchanged: higher by the margin. */
  const hard=a=>{const thr=hrOn(a.date,'all').thr;return a.hr>0&&thr>0&&zoneOf('hr',a.hr/thr)>=4};
  const bp=best(win.filter(a=>(a.type==='bike'||a.type==='spin')&&!isEbike(a)&&a.dur>=20),a=>pwr20(a));
  if(bp){const v=Math.round(bp.v*THR_TEST20), cur=thrAt('power','bike',date);
    if(cur==null?hard(bp.a):v>=cur*1.03)add('power','bike',cur,v,bp.a)}

  const br=best(win.filter(a=>(a.type==='run'||a.type==='treadmill')&&a.dur>=30&&a.dist>0&&flatRun(a)),a=>a.dist*1000/(a.dur*60));
  if(br){const cur=thrAt('pace','run',date); if(cur==null?hard(br.a):br.v>cur)add('pace','run',cur,br.v,br.a)}

  /* the threshold heart rate from the same sessions that gave power or pace,
     only above the one in force — the app's estimate included: compared with
     a typed value alone, with none typed anything passed (122 under 172) */
  const bh=best([bp&&bp.a,br&&br.a].filter(Boolean),a=>a.hr);
  if(bh){const cur=hrOn(date,'all').thr; if(cur==null||bh.v>cur)add('hr','all',cur,bh.v,bh.a)}

  /* critical swim speed: (400 − 200) / (t400 − t200), Wakayoshi 1992. A 400 and a 200 count as a swim of their own, or as
     the fastest lap of that length inside an ordinary swim (a.fast, domain/import-rides.js): {a, sec}, the fewest seconds.
     A 400 no slower than two 200s is not a pair of efforts (two 200s cannot be held faster than one 400), so it says nothing. */
  const swim=d=>win.filter(a=>a.type==='swim').reduce(function(b,a){
    const w=a.dur>0&&Math.abs((a.dist||0)-d)<=0.02?a.dur*60:0, f=a.fast&&+a.fast[Math.round(d*1000)]>0?+a.fast[Math.round(d*1000)]:0;
    const sec=w&&f?Math.min(w,f):w||f; return sec>0&&(!b||sec<b.sec)?{a:a,sec:sec}:b},null);
  const s4=swim(0.4), s2=swim(0.2);
  if(s4&&s2&&s4.sec>s2.sec*2){
    const v=200/(s4.sec-s2.sec), cur=thrAt('css','swim',date);
    if(cur==null||v>cur)add('css','swim',cur,v,s4.a);
  }
  /* maximum: only against one that was typed in — without one, the third
     highest is already what is used */
  const mx=hrMaxSeen(date), curMax=thrAt('max','all',date);
  if(mx&&curMax!=null&&mx.v>curMax)add('max','all',curMax,mx.v,thrActs().find(a=>a.id===mx.act));
  return out;
}
