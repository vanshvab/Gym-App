/* OVERHUMAN — first run: a week built from sessions per sport, with two or three a day where asked.
   Moved from the prototype (T43, design/redesign/prototype/onboarding/week.js) without changing what it decides. Pure: no DOM, no clock, no randomness — the same answers always
   give the same week.

   What it is given (`c`):
     goal    'muscle' | 'lose' | 'recomp' | 'keep' | 'strong' | 'perform' | 'health'
     level   {strength:'new'|'mid'|'adv', endur:'new'|'mid'|'adv'}
     n       sessions a week per sport: {strength, run, bike, swim}
     days    which days are free: seven booleans, Monday first (default: all)
     perDay  the most sessions the person will do in a day: 1 | 2 | 3
     order   the endurance sports in the order they were named (the first leads)

   What it gives back: {days:[[session…]…], notes:[{rule,…}], trimmed:[session…], cost}.

   The rules, and where each comes from:
   R1  a muscle is trained at least twice a week when the goal is to grow it — Schoenfeld, Ogborn & Krieger 2016
       (already the basis of the app's programme library).
   R2  the same muscles are not trained on two days running.
   R3  strength and endurance go on different days when there are days for it; on one day they are 6 hours apart —
       Robineau et al. 2016 (0 h between them cost strength gains, 6 h and 24 h did not).
   R4  leg strength is not put within a day after a hard or long run or ride — Sporer & Wenger 2003 (leg work was
       down 4 and 8 hours after aerobic work, back by 24; the bench press was not affected). So a run or ride pairs
       with an UPPER day, and a swim with a LEG day.
   R5  on a shared day the session that serves the goal goes first, fresh.
   R6  most endurance work is easy: about one session in five is hard — Seiler 2010; hard sessions a week are
       capped by level, across all sports together.
   R7  hard or long endurance days are not back to back; the long one goes on the weekend when that is free.
   R8  one day a week has nothing in it.
   R9  a day's sessions are counted against what the level can absorb; a person who is starting is given one a day.
   Combining the two does not cost muscle size or maximal strength — Schumann et al. 2022, 43 studies — so the week
   never refuses the mix; it only arranges it. */
const WEEK_SPORTS=['run','bike','swim'];
/* Advised most-a-day and hard-endurance-a-week by level. Parameters, to be agreed before they are code. */
const WEEK_PER_DAY={new:1,mid:2,adv:3};
const WEEK_HARD_CAP={new:1,mid:2,adv:3};
const WEEK_DAY_LOAD={new:3.5,mid:5,adv:6.5};
/* The most sessions a week the app itself proposes. A person may ask for more; the app does not start there. */
const WEEK_BUDGET={new:5,mid:8,adv:11};

/* ---------- the sessions of the week ---------- */
const WEEK_SPLIT={0:[],1:['full'],2:['full','full'],3:['full','full','full'],4:['upper','lower','upper','lower'],
  5:['upper','lower','upper','lower','upper'],6:['push','pull','legs','push','pull','legs']};
const WEEK_TAGS={full:['push','pull','legs'],upper:['push','pull'],lower:['legs'],push:['push'],pull:['pull'],legs:['legs']};
function weekStrengthSessions(n){
  return (WEEK_SPLIT[Math.max(0,Math.min(6,n|0))]||[]).map(function(k,i){
    const legs=k==='lower'||k==='legs'?2:k==='full'?1:0;
    return{id:'strength'+i,sport:'strength',kind:k,tags:WEEK_TAGS[k],legs:legs,load:legs===2?3:k==='full'?2.5:2};
  });
}
function weekEndurSessions(sport,n,perform){
  n=Math.max(0,Math.min(7,n|0));const out=[];
  for(let i=0;i<n;i++){
    let kind='easy';
    if(perform){if(i===0&&n>=2)kind='long';else if(i===1&&n>=3)kind='hard';else if(i===2&&n>=5)kind='hard'}
    else if(i===0&&n>=3)kind='long';
    out.push({id:sport+i,sport:sport,kind:kind});
  }
  return out;
}
function weekFinish(s){
  const key=s.kind==='hard'||s.kind==='long';
  s.key=key&&s.sport!=='swim';                     // a long swim does not load the legs or the system like a long run
  s.legs=s.sport==='swim'?0:(key?2:1);
  s.tags=s.sport==='swim'?['swimUpper']:[];
  s.load=s.sport==='swim'?(s.kind==='hard'?2:1):(key?3:1);
  return s;
}
function weekSessionsOf(c){
  const perform=c.goal==='perform', lvE=(c.level&&c.level.endur)||'mid', notes=[];
  const order=(c.order&&c.order.length?c.order:WEEK_SPORTS).filter(s=>(c.n[s]|0)>0);
  let E=[];order.forEach(function(sp){E=E.concat(weekEndurSessions(sp,c.n[sp],perform))});
  /* R6: the cap on hard sessions holds across sports; the sports named later give theirs up first. */
  const hard=E.filter(s=>s.kind==='hard');
  for(let i=hard.length-1;i>=WEEK_HARD_CAP[lvE];i--){hard[i].kind='easy';notes.push({rule:'R6',what:'hard→easy',sport:hard[i].sport,cap:WEEK_HARD_CAP[lvE]})}
  /* two long days at most: the third sport's long one becomes easy (a long swim is not counted) */
  const longs=E.filter(s=>s.kind==='long'&&s.sport!=='swim');
  for(let i=longs.length-1;i>=2;i--){longs[i].kind='easy';notes.push({rule:'R7',what:'long→easy',sport:longs[i].sport})}
  E.forEach(weekFinish);
  const S=weekStrengthSessions(c.n.strength);
  if(weekLifts(c.goal)&&(c.n.strength|0)===1)notes.push({rule:'R1',what:'one-strength'});
  return{list:S.concat(E),notes:notes};
}

/* How much a person can take in a week goes by the sport they are furthest in: someone who has run four times a week
   for years and is new to the gym is not a beginner at training. What is new to them is protected where it is new
   (a first-year runner does not run on days running; a first-year lifter starts at the least volume). */
function weekTopLevel(c){
  const L=[];if((c.n.strength|0)>0)L.push((c.level&&c.level.strength)||'mid');
  if(WEEK_SPORTS.some(k=>(c.n[k]|0)>0))L.push((c.level&&c.level.endur)||'mid');
  return L.indexOf('adv')>=0?'adv':L.indexOf('mid')>=0?'mid':'new';
}
/* ---------- what an arrangement costs ---------- */
const weekCyc=d=>(d+7)%7;
/* goals that are about lifting itself: muscle, recomposition, strength — strength work is never cut under two days */
const weekLifts=g=>g==='muscle'||g==='recomp'||g==='strong';
function weekCost(days,c,explain){
  const lvS=(c.level&&c.level.strength)||'mid', lvE=(c.level&&c.level.endur)||'mid';
  const lv=weekTopLevel(c);
  let t=0;const why=[];const add=(n,rule,d,x)=>{t+=n;if(explain&&n>0)why.push(Object.assign({rule:rule,day:d},x||{}))};
  const strOf=d=>days[d].filter(s=>s.sport==='strength')[0]||null;
  const keyOf=d=>days[d].filter(s=>s.key);
  let empty=0;
  for(let d=0;d<7;d++){
    const L=days[d]; if(!L.length){empty++;continue}
    if(L.length>1)add((L.length-1)*(lv==='new'?25:6),'R9',d,{what:'double'});
    const load=L.reduce((s,x)=>s+x.load,0); if(load>WEEK_DAY_LOAD[lv])add((load-WEEK_DAY_LOAD[lv])*10,'R9',d,{what:'load'});
    const st=strOf(d), keys=keyOf(d);
    if(keys.length>1)add(50*(keys.length-1),'R7',d,{what:'two-key'});
    if(st){
      /* R3 / R4 on a shared day */
      L.forEach(function(x){if(x.sport==='strength')return;
        if(x.sport==='swim')add(st.legs===0?6:0,'R4',d,{what:'swim+upper'});
        else if(x.key)add(st.legs===2?20:st.legs===1?8:3,'R4',d,{what:'key+strength'});
        else add(st.legs===2?6:st.legs===1?3:0,'R4',d,{what:'easy+legs'});
      });
      /* R2: the same muscles the next day */
      const nx=strOf(weekCyc(d+1));
      if(nx&&st.tags.some(k=>nx.tags.indexOf(k)>=0))add(40,'R2',d,{what:'same-muscles'});
      /* R4: leg strength the day before a hard or long run or ride, and the day after one */
      if(st.legs&&keyOf(weekCyc(d+1)).length)add(st.legs===2?30:10,'R4',d,{what:'legs-before-key'});
      if(st.legs===2&&keyOf(weekCyc(d-1)).length)add(10,'R4',d,{what:'legs-after-key'});
    }
    if(keys.length&&keyOf(weekCyc(d+1)).length)add(25,'R7',d,{what:'key-back-to-back'});
    if(L.some(s=>s.kind==='long'&&s.sport!=='swim')&&d<5&&(c.days[5]||c.days[6]))add(8,'R7',d,{what:'long-midweek'});
  }
  if(!empty)add(90,'R8',-1,{what:'no-rest-day'});
  /* the same sport spread through the week: not on days running where there is room, gaps even */
  ['strength'].concat(WEEK_SPORTS).forEach(function(sp){
    const ds=[];for(let d=0;d<7;d++)if(days[d].some(s=>s.sport===sp))ds.push(d);
    if(ds.length<2)return;
    let worst=0;for(let i=0;i<ds.length;i++){const g=weekCyc(ds[(i+1)%ds.length]-ds[i])||7;worst=Math.max(worst,g);
      if(g===1&&sp==='run'&&lvE==='new')add(10,'R9',ds[i],{what:'run-days-running'})}
    add(Math.max(0,worst-Math.ceil(7/ds.length))*3,'even',-1,{what:'gap',sport:sp});
  });
  return explain?{cost:t,why:why}:t;
}

/* ---------- arranging ---------- */
function weekAllowed(days,d,s,c){
  if(!c.days[d])return false;
  if(days[d].length>=c.perDay)return false;
  if(days[d].some(x=>x.sport===s.sport))return false;            // never two of one sport in a day
  return true;
}
function weekBuild(c){
  c=Object.assign({},c);c.days=c.days&&c.days.length===7?c.days.slice():[1,1,1,1,1,1,1];
  c.perDay=Math.max(1,Math.min(3,c.perDay|0||1));c.n=Object.assign({strength:0,run:0,bike:0,swim:0},c.n);
  const free=c.days.filter(Boolean).length, room=free*c.perDay, asked=Object.assign({},c.n), notes0=[];
  /* The week may not hold what was asked: one session of a sport a day, `perDay` sessions a day, `free` days.
     The counts are cut BEFORE the sessions are drawn, so strength gets the split that fits its days (five days get
     the five-day split, not a six-day one with a day torn out) and no chosen sport disappears: the sport with the
     most sessions gives one up first, and on a tie the one that matters least to the goal. */
  const keep=c.goal==='perform'?(c.order||[]).concat(['strength']):['strength'].concat(c.order||[]);   // most important first
  const sportsIn=['strength','run','bike','swim'].filter(k=>(c.n[k]|0)>0);
  sportsIn.forEach(k=>{c.n[k]=Math.min(c.n[k]|0,free)});
  const sum=()=>sportsIn.reduce((t,k)=>t+c.n[k],0);
  /* What each sport is not cut below while another can still give: two strength days when the goal is muscle (R1),
     otherwise one of everything chosen. Only when every sport is at its floor does the least important one go. */
  const floor=k=>k==='strength'&&weekLifts(c.goal)?Math.min(2,asked[k]|0):1;
  while(sum()>room){
    let pool=sportsIn.filter(k=>c.n[k]>floor(k));
    if(!pool.length)pool=sportsIn.filter(k=>c.n[k]>0&&!(k==='strength'&&floor(k)===2&&sportsIn.some(x=>x!=='strength'&&c.n[x]>0)));
    if(!pool.length)pool=sportsIn.filter(k=>c.n[k]>0);
    const top=Math.max.apply(null,pool.map(k=>c.n[k]));
    const cand=pool.filter(k=>c.n[k]===top).sort((x,y)=>keep.indexOf(y)-keep.indexOf(x));
    c.n[cand[0]]--;
  }
  const trimmed=sportsIn.filter(k=>c.n[k]<asked[k]).map(k=>({sport:k,asked:asked[k],kept:c.n[k]}));
  if(trimmed.length)notes0.push({rule:'room',what:'trimmed',free:free,perDay:c.perDay,cut:trimmed});
  const got=weekSessionsOf(c), notes=notes0.concat(got.notes), list=got.list;
  /* Two starts, both improved, the cheaper kept.
     A — by cost: the hardest to place first, each on the day where it costs least. Good weeks, but it can paint
         itself into a corner on a full week and leave a session with no day.
     B — by room: the sport with the most sessions first, each on the emptiest free days. Never fails when the week
         can hold everything (the days stay level, so the next sport always finds enough of them). */
  const rank=s=>(s.kind==='long'?0:s.key?1:s.sport==='strength'?(s.legs===2?2:3):4);
  const empty=()=>[[],[],[],[],[],[],[]];
  function startA(){
    const days=empty();
    for(const s of list.slice().sort((a,b)=>rank(a)-rank(b))){
      let best=-1,bc=Infinity;
      for(let d=0;d<7;d++){if(!weekAllowed(days,d,s,c))continue;days[d].push(s);const v=weekCost(days,c);days[d].pop();if(v<bc){bc=v;best=d}}
      if(best<0)return null;
      days[best].push(s);
    }
    return days;
  }
  function startB(){
    const days=empty(), by={};list.forEach(s=>(by[s.sport]=by[s.sport]||[]).push(s));
    Object.keys(by).sort((x,y)=>by[y].length-by[x].length||(x<y?-1:1)).forEach(function(sp){
      const order=[0,1,2,3,4,5,6].filter(d=>c.days[d]).sort((x,y)=>days[x].length-days[y].length||x-y);
      by[sp].forEach((s,i)=>days[order[i]].push(s));
    });
    return days;
  }
  function improve(days){
    let cur=weekCost(days,c),moved=true,guard=0;
    while(moved&&guard++<80){
      moved=false;
      for(let a=0;a<7&&!moved;a++)for(let i=0;i<days[a].length&&!moved;i++){
        const s=days[a][i];
        for(let b=0;b<7&&!moved;b++){if(b===a)continue;
          days[a].splice(i,1);
          if(weekAllowed(days,b,s,c)){days[b].push(s);const v=weekCost(days,c);if(v<cur-1e-9){cur=v;moved=true;break}days[b].pop()}
          days[a].splice(i,0,s);
          for(let j=0;j<days[b].length;j++){const o=days[b][j];
            days[a].splice(i,1);days[b].splice(j,1);
            if(weekAllowed(days,b,s,c)&&weekAllowed(days,a,o,c)){days[b].push(s);days[a].push(o);const v=weekCost(days,c);
              if(v<cur-1e-9){cur=v;moved=true;break}
              days[b].pop();days[a].pop()}
            days[b].splice(j,0,o);days[a].splice(i,0,s);
          }
        }
      }
    }
    return{days:days,cost:cur};
  }
  const tries=[startA(),startB()].filter(Boolean).map(improve);
  /* C — a day off on purpose. Emptying a day one session at a time makes the week worse before it makes it better,
     so the search above cannot find its way there. Each free day in turn is closed, the week built without it, and
     the result joins the others. */
  const open=c.days.slice(), maxN=Math.max.apply(null,[0].concat(sportsIn.map(k=>c.n[k])));
  if(free>1&&maxN<=free-1&&list.length<=(free-1)*c.perDay)for(let d=0;d<7;d++){
    if(!open[d])continue;
    c.days=open.slice();c.days[d]=0;
    const t=improve(startB());
    c.days=open;t.cost=weekCost(t.days,c);tries.push(t);
  }
  c.days=open;
  tries.sort((x,y)=>x.cost-y.cost);
  const days=tries[0].days;
  /* R5: the order inside a day, and the gap to keep */
  const first=function(L){
    const st=L.filter(s=>s.sport==='strength')[0], key=L.filter(s=>s.key)[0];
    if(c.goal==='perform'&&key)return key;           // the session the goal is about goes first
    return st||key||L[0];
  };
  days.forEach(function(L){if(L.length<2)return;const f=first(L);L.sort((a,b)=>(a===f?-1:b===f?1:(b.load-a.load)));
    L.forEach(function(s,i){s.gap=i===0?0:((s.sport==='strength')!==(L[i-1].sport==='strength')?6:4)})});
  const ex=weekCost(days,c,true);
  return{days:days,notes:notes.concat(ex.why),trimmed:trimmed,cost:ex.cost,cfg:c};
}

/* ---------- what the app proposes before the person touches anything ---------- */
function weekSuggest(a,freeDays){
  const lvS=(a.level&&a.level.strength)||'new', lvE=(a.level&&a.level.endur)||'new', i={new:0,mid:1,adv:2};
  const E=(a.sports||[]).filter(s=>WEEK_SPORTS.indexOf(s)>=0), n={strength:0,run:0,bike:0,swim:0};
  const wantS=(a.sports||[]).indexOf('strength')>=0||(a.sports||[])[0]==='none'||weekLifts(a.goal)||a.goal==='health';
  if(wantS)n.strength=weekLifts(a.goal)?[3,4,5][i[lvS]]:a.goal==='lose'?[3,3,4][i[lvS]]:2;
  if(a.goal==='perform'){
    if(E.length===1)n[E[0]]=[3,4,5][i[lvE]];
    else E.forEach(function(s,k){n[s]=[2,k===0?3:2,3][i[lvE]]});
    if(wantS)n.strength=E.length>=2&&lvE==='new'?1:2;
  }else E.forEach(function(s){n[s]=a.goal==='health'?2:(E.length>1?1:2)});
  if((a.sports||[])[0]==='none')n.strength=weekLifts(a.goal)?3:2;
  const lv=(a.sports||[])[0]==='none'?'new':weekTopLevel({n:{strength:wantS&&(a.sports||[]).indexOf('strength')>=0?1:0,run:E.length?1:0},level:{strength:lvS,endur:lvE}});
  /* the proposal stays inside the level's budget: the sport with the most gives one up first, the later-named on a
     tie; strength is not proposed under two days when it is in the plan at all and the goal is muscle or health */
  const keys=['strength'].concat(E), sum=()=>keys.reduce((t,k)=>t+n[k],0);
  const floor=k=>k==='strength'&&n.strength>=2&&(weekLifts(a.goal)||a.goal==='health')?2:1;
  while(sum()>WEEK_BUDGET[lv]){
    const pool=keys.filter(k=>n[k]>floor(k)); if(!pool.length)break;
    const top=Math.max.apply(null,pool.map(k=>n[k]));
    n[pool.filter(k=>n[k]===top).pop()]--;
  }
  const total=sum();
  /* one a day unless the week cannot hold it with a day off, and never more than the level's advised most */
  const f=Math.max(1,Math.min(7,freeDays||7));
  const perDay=Math.min(WEEK_PER_DAY[lv],Math.max(1,Math.ceil(total/(f===7?6:f))));
  return{n:n,perDay:perDay,advisedPerDay:WEEK_PER_DAY[lv]};
}
