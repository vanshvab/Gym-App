/* OVERHUMAN — swimming programs with no start, and the key swim that changes from week to week in every swim plan (Ivan, 30 Dec,
   of the picture plavannia: «Так, будуй усе»; the numbers by research and coaches' practice)

   They stand on the running ones (domain/start-more.js): the same p.free 'base', p.mode and limits. Only what a swimmer needs
   of their own is here.
     p.mode    'sfast'  swim faster: eight weeks that grow, the sets of domain/swim-sets.js, the test at the end
               'stech'  cleaner technique: six weeks, one thing a week, no hard swims, strokes counted once a week
               'sopen'  from the pool to open water: eight weeks towards p.amt kilometres without stopping
               'sform'  so many minutes a swim to keep the form, one hard swim a week
               'stime'  the same few minutes, two hard swims when there are four days
     p.amt     minutes of the longest swim ('sform', 'stime') or the kilometres of 'sopen'
     p.tech    how much of an easy swim is drills, %
     p.sty     the stroke of the cool-down: 'free', 'back' or 'breast'
     p.where   'pool' or 'open'; for 'sopen' whether open water is near: 'now', 'summer', 'race'
   A slot's f: 'key' a set of the week, 'test' the test, 'steady' a long swim in long pieces.

     swfHold(H, m, amt, n)  the biggest week and the longest swim of a program on n days
     swfWeeks(weeks, o)     the weeks of any swim plan with their sets and drills put in (stpBuild)
     swfMain(s)             the main set among the steps of a swim, null when it has none
     swfCount(p)            [{w, n}] strokes a length said after the swims of the plan

   Layer rule: domain/ never touches the DOM. */

/* Weeks at a time; UP: how much bigger the biggest week is than the usual; TECH: the share of an easy swim for drills where the
   program sets it; PULL: a hard swim ends with this many metres of pull at most, when its cool-down has room. @source S1132 */
const SWF={sfast:{WEEKS:8,UP:1.25},stech:{WEEKS:6,TECH:25},sopen:{WEEKS:8,UP:1.25},sform:{WEEKS:8},stime:{WEEKS:8}};
/* Drills where the person did not say, the pull and what is left after it, the most of a week one set takes. @source S1132 */
const SWF_SET={TECH:20,PULL:300,COOL:200,CAP:.2,LEAST:400,DRILLS:8};
/* What the sliders offer: minutes in the water, swims a week, the share of drills, the open-water distance. @source S1132 */
const SWF_LIM={MIN:[20,120],N:[2,6],TECH:[0,60],KM:[.5,10],DEF:{MIN:40,KM:2}};
/* One thing a week, in the order coaches teach it (S595). */
const SWF_TECH=[['bbb'],['side'],['s616'],['catchup','finger'],['fist','scull'],['catchup','onearm']];
/* The long swim of the last weeks before a start or open water: pieces of the distance, at the effort of a long swim in open
   water. @source S1133 */
const SWF_LONG={AIM:[85,90],REST:30,OPEN:{5:[3,.3],6:[2,.45]},RACE:[[3,.3],[2,.45]],EASY:200};
const SWF_MODES=Object.keys(SWF), SWF_STY=['free','back','breast'];
Object.assign(STM_MODE,SWF);STM_MODES.push(...SWF_MODES);

const swfIs=m=>SWF_MODES.indexOf(m)>=0, swfTimed=m=>m==='sform'||m==='stime';
const swfAmt=(m,v)=>{const L=m==='sopen'?SWF_LIM.KM:SWF_LIM.MIN, x=+v;return x>0?clamp(m==='sopen'?Math.round(x*2)/2:Math.round(x/5)*5,L[0],L[1]):m==='sopen'?SWF_LIM.DEF.KM:SWF_LIM.DEF.MIN};
const swfSty=v=>SWF_STY.indexOf(v)>=0?v:'free';
const swfTechPc=v=>v===''||v==null||!(+v>=0)?SWF_SET.TECH:clamp(Math.round(+v/5)*5,SWF_LIM.TECH[0],SWF_LIM.TECH[1]);
const swfWhere=(m,v)=>m==='sopen'?['now','summer','race'].indexOf(v)>=0?v:'summer':v==='open'?'open':'pool';
const swfFast=(mode,level,pain,days)=>mode==='stech'?0:mode==='sfast'?stpFastMax(level,pain,days):mode==='stime'&&days.length>3?stpFastMax(level,pain,days):1;
/* What a plan of these holds beside the common fields (stmMake). */
const swfKeep=q=>!swfIs(q.mode)?{}:Object.assign({where:swfWhere(q.mode,q.where),sty:swfSty(q.sty)},q.mode==='sopen'||swfTimed(q.mode)?{amt:swfAmt(q.mode,q.amt)}:{},swfTimed(q.mode)?{tech:swfTechPc(q.tech)}:{});
function swfHold(H,mode,amt,n){
  const M=SWF[mode], a=swfAmt(mode,amt);
  if(swfTimed(mode)){const long=stpBase('swim').kmh*a/60;return{week:stpR(long*(1+STP_DAY.PART*(n-1))),long:stpR(long),runs:n}}
  if(mode==='sopen')return{week:stpR(Math.max(H.week,Math.min(H.week*M.UP,a*2.5))),long:stpR(Math.max(H.long*.6,a)),runs:n};
  const up=M.UP||1;return{week:stpR(H.week*up),long:stpR(H.long*up),runs:n};
}
/* n days as far apart as a week lets them be. */
const swfDays=n=>({2:[1,5],3:[1,3,5],4:[0,2,4,5],5:[0,1,3,4,5],6:[0,1,2,3,4,5]})[clamp(n,SWF_LIM.N[0],SWF_LIM.N[1])];

/* ---------- the parts of a swim ---------- */
const swfDrill=x=>Array.isArray(x[1])&&!!(x[1][0][5]||{}).dr;
/* In a slot of this file's the set stands before a pull and the cool-down, so it is found, not counted from the end. */
const swfMain=s=>s&&s.sp==='swim'&&(s.f==='key'||s.f==='steady')&&s.st?s.st.find(x=>Array.isArray(x[1])&&!swfDrill(x))||s.st.find(x=>x[0]==='work')||null:null;
const stpMain=s=>swfMain(s)||s.st[s.st.length-2];
/* A pull after the hundreds, out of a long cool-down: the arms go on while the legs rest. */
function swfPull(s){
  const st=s.st, c=st[st.length-1], m=Math.min(SWF_SET.PULL,Math.floor((c[1]-SWF_SET.COOL)/100)*100); if(c[0]!=='cool'||m<100)return s;
  const n=m/100, r=SWD_SET.PULL.rest;
  s.st=st.slice(0,-1).concat([swdPieces('pull',n,100,r,0),[c[0],c[1]-m].concat(c.slice(2))]);s.min=Math.round(s.min+n*r/60);
  return s;
}
function swfStyle(s,sty){
  const c=s.st&&s.st[s.st.length-1]; if(sty==='free'||!c||c[0]!=='cool'||c[5])return s;
  s.st=s.st.slice(0,-1).concat([[c[0],c[1],c[2]==null?null:c[2],c[3]==null?null:c[3],c[4]||null,{sty:sty}]]);return s;
}
/* The long swim in pieces of the goal, with an easy start and end; as it was when two of them do not fit. */
function swfSteady(s,row,goal,thr){
  const M=Math.round(s.km*10)*100, m=Math.round(goal*1000*row[1]/100)*100, n=Math.min(row[0],Math.floor((M-SWF_LONG.EASY)/m+1e-6)); if(n<2||m<200)return s;
  const x=swtSlot(s,{n:n,m:m,rest:SWF_LONG.REST,a:SWF_LONG.AIM},thr);
  return Object.assign(x,{k:'long',f:'steady',hard:0});
}

/* ---------- the weeks ---------- */
/* o: {mode, goal, level, pain, own, by, amt, tech, sty, where, races}. The weeks as stpBuild counted them: days and metres stay
   (the test alone may add some to a short swim), what is swum in them is put in here. After pain, for a beginner and where
   the person chose the kinds of hard swims themselves the sets are the plain ones of stpSwimSlot. */
function swfWeeks(weeks,o){
  const own=swfIs(o.mode), thr=o.by==='pace'?stpThr('swim'):0, soft=o.level==='new'||o.pain||(o.kinds||[]).length>0, turn=o.level==='new'?SWD_TURN.filter(k=>SWD[k].first):SWD_TURN, last=weeks.length;
  weeks.forEach(function(w,wi){
    const race=!own&&wi===last-1, tap=!own&&w.phase==='taper', sw=w.slots.filter(s=>s.sp==='swim'), hard=sw.filter(s=>s.k==='tempo'||s.k==='int'), total=stpSum(sw.map(s=>s.km))*1000;
    /* full weeks before this one, the lighter every fourth left out */
    const full=w.w-1-Math.floor((w.w-1)/STP_LIGHT.EACH), eight=(w.w-1)%8+1, open=o.mode==='sopen', near=open&&o.where==='now';
    const focus=o.mode==='stech'?SWF_TECH[(w.w-1)%SWF_TECH.length]:null, share=o.mode==='stech'?SWF.stech.TECH:swfTimed(o.mode)?swfTechPc(o.tech):null;
    /* one pull a week at most (S595): after the set only where no easy swim has it */
    const easy=sw.filter(s=>s.k==='easy').length, pulled=focus||easy>1||easy===1&&w.w%2===1;
    let e=0;
    w.slots=w.slots.map(function(s,i){
      if(s.sp!=='swim')return s;
      let dr=focus?focus[i%focus.length]:turn[(w.w*3+i)%turn.length], h=hard.indexOf(s);
      if(open&&eight<=4&&h>=0)dr=eight<=2?'sight':'nowall';
      if(s.k==='easy'){
        const extra=e<2?['kick','pull'][(w.w+e)%2]:null, count=focus&&e===0;e++;
        return swfStyle(swdEasy(s,dr,focus?null:extra,share==null?null:{share:share/100,also:focus&&focus[1]&&!count?focus[(i+1)%2]:'',count:count}),swfSty(o.sty));
      }
      if(s.k==='long'){
        const goal=open?swfAmt('sopen',o.amt):o.goal, row=open?SWF_LONG.OPEN[eight]:!own&&!soft&&w.phase==='peak'?SWF_LONG.RACE[w.w%2]:null, x=row&&goal?swfSteady(s,row,goal,thr):s;
        if(near)x.ow=1;
        return x;
      }
      if(h<0)return s;
      if(!soft&&!race&&!tap){
        const M=Math.round(s.km*10)*100, cap=Math.max(SWF_SET.LEAST,total*SWF_SET.CAP/hard.length);
        /* the second hard swim of a week takes the other length of pieces */
        const x=swtSet(swfTimed(o.mode)?'hold':'fast',full+(h?1:0),M,thr,w.light,cap);
        if(x){const leg=s.leg;s=Object.assign(swtSlot(s,x,thr),{f:'key'});if(!pulled&&h===0)s=swfPull(s);if(leg)s.leg=true}
      }
      if(!own&&last-wi<=SWD_SET.SIGHT&&h%2===0)dr='sight';
      return swfStyle(swdHard(s,dr),swfSty(o.sty));
    });
    /* the test: at the end of the eight weeks, and in every second lighter week on the way to a start */
    if(w.light&&w.w%8===0&&!soft&&(o.mode==='sfast'||!own)){
      const s=w.slots.find(s=>s.sp==='swim'&&s.k!=='long'&&(s.k!=='easy'))||w.slots.find(s=>s.sp==='swim'&&s.k==='easy');
      if(s)w.slots[w.slots.indexOf(s)]=swtTest(s,thr);
    }
  });
  return weeks;
}
/* Strokes a length, said after the swims in which they are counted: the last word of every week. */
function swfCount(p){
  const by={};calAll().filter(x=>x.prep&&x.prep.id===p.id&&x.strokes>0).sort((a,b)=>a.date<b.date?-1:1).forEach(x=>{by[x.prep.w]=x.strokes});
  return Object.keys(by).map(w=>({w:+w,n:by[w]})).sort((a,b)=>a.w-b.w);
}
/* @source S1132 */
const SWF_STROKES=[8,45];
const swfCountSet=(id,n)=>calSet(id,{strokes:n>0?clamp(Math.round(n),SWF_STROKES[0],SWF_STROKES[1]):0});
/* Is a slot the swim in which strokes are counted? */
const swfCounts=s=>!!(s&&s.st)&&s.st.some(x=>swfDrill(x)&&x[1][0][5].dr==='count');
