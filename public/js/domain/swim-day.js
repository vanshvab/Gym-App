/* OVERHUMAN — one swim of a plan: why it is there, the same swim made shorter, its steps in lengths, and a threshold pace that
   has moved (Ivan, 30 Dec, of the picture plavannia: «Так, будуй усе»; «апка може давати поради, але вона не може обмежувати»)

     swyWhy(p, s, w)       {k, last, more}: the reason's name (strings swday), the set of the hard swim before this one, and
                           whether this one has more of the same pieces
     swyShort(p, x, s)     {slot, was, min}: today's swim in about SWY.MIN minutes, a long one in SWY.LONG; null when it is
                           short enough, the test, or was made shorter already
     swyShortDo(p, x, s)   makes it so; what it returns staUndo takes back (domain/start-adapt.js)
     swySteps(s, pool)     [{k, n, m, rest, dr, sty, a, len}]: the steps of a swim; len: lengths of the pool, 0 where they do not divide
     swyTest(p)            the test of the plan that was swum lately and gave no times yet: its calendar entry, or null
     swyAdvice(p)          {was, v, t4, t2, date, act}: the threshold the test gives; null when there is nothing to say or
                           it was answered
     swyTake(a), swyKeep(a)   the answers. The plan's targets are percents, so its paces follow by themselves

   Nothing here is done without a tap. Layer rule: domain/ never touches the DOM. */

/* Minutes a swim can be cut to, an ordinary one and the longest; how much longer it must be to be worth it; the easy metres
   that stay before and after the set. @source S1134 */
const SWY={MIN:30,LONG:45,OVER:6,WARM:300,COOL:200};
/* Days a test speaks for, and how far off the pace must be, as a share of it. @source S1134 */
const SWY_TEST={DAYS:21,OFF:.007};

/* ---------- why ---------- */
const swyKind=s=>s.f==='test'?'test':s.f==='steady'?'steady':s.f==='learn'?'learn':s.k==='long'?s.ow?'open':'long':s.f==='key'?((stpMain(s)[1][0]||[])[1]>100?'far':'css'):s.hard?'css':swfCounts(s)?'count':swfOnly(s)?'tech':'easy';
/* Is an easy swim there for its drills: a program of technique has them in a quarter of it or more. */
const swfOnly=s=>stpSum((s.st||[]).filter(swfDrill).filter(x=>!SWD[x[1][0][5].dr].set).map(x=>x[0]*x[1][0][1]))>=s.km*200;
function swyBefore(p,s,w){
  let last=null;
  for(const y of p.weeks)for(const z of (y.slots||[]).slice().sort((a,b)=>a.d-b.d)){if(y.w===w.w&&z.s===s.s)return last;if(z.f==='key'&&!z.soft&&!z.calm&&!z.short)last=z}
  return last;
}
function swyWhy(p,s,w){
  const k=swyKind(s), last=s.f==='key'?swyBefore(p,s,w):null, a=last&&stpMain(last), b=last&&stpMain(s);
  return{k:w.light&&k!=='test'?'light':k,last:last,more:!!last&&a[1][0][1]===b[1][0][1]&&b[0]>a[0]};
}

/* ---------- shorter ---------- */
/* The set keeps its pace and rest and loses pieces; an easy or a long swim loses metres. Metres are whole hundreds. */
function swyShort(p,x,s){
  if(!s||s.sp!=='swim'||s.short||s.f==='test'||s.f==='learn'||s.calm)return null;
  const min=s.k==='long'?SWY.LONG:SWY.MIN; if(s.min<min+SWY.OVER)return null;
  const thr=(p.by||{}).swim==='pace'?stpThr('swim'):0, v=swtV(s,SWT.EASY,thr);
  if(s.f==='key'){
    const w=stpMain(s), m=w[1][0][1], rest=w[1][1][1], a=[w[1][0][2],w[1][0][3]], one=m/swtV(s,a[0]==null?SWT.HUNDRED:a,thr)+rest;
    const n=Math.min(w[0]-1,Math.floor((min*60-(SWY.WARM+SWY.COOL)/v)/one)); if(n<2)return null;
    const y=swtSlot(Object.assign({},s,{km:(n*m+SWY.WARM+SWY.COOL)/1000}),{n:n,m:m,rest:rest,a:a[0]==null?SWT.HUNDRED:a},thr);
    return y.km<s.km?{slot:Object.assign(y,{f:'key',short:true}),was:s,min:y.min}:null;
  }
  if(s.hard&&s.k!=='long')return null;
  const km=Math.floor(min*60*v/100)/10; if(!(km>=.4&&km<s.km))return null;
  const y=Object.assign({},s,{km:km,min:min,hard:0,short:true,zone:thr?null:2,st:thr?[['work',Math.round(km*1000),SWT.EASY[0],SWT.EASY[1],'m']]:null});delete y.f;
  return{slot:y,was:s,min:min};
}
const swyShortDo=(p,x,s)=>{const c=swyShort(p,x,s);return c?staDo(p,{[x.id]:{slot:c.slot}}):null};

/* ---------- step by step ---------- */
function swySteps(s,pool){
  const len=m=>pool>0&&m>0&&m%pool===0?m/pool:0;
  return(s.st||[]).filter(x=>x[0]!=='rest').map(function(x){
    const rep=Array.isArray(x[1]), y=rep?x[1][0]:x, n=rep?x[0]:1, m=y[4]==='m'?y[1]:0, o=y[5]||{};
    return{k:o.dr?'drill':x===stpMain(s)||s.f==='test'&&x[0]==='work'?'main':rep?'main':y[0],n:n,m:m,rest:rep?x[1][1][1]:0,dr:o.dr||'',half:!!o.half,sty:o.sty||'',a:y[2]==null?null:[y[2],y[3]],len:len(m)*n};
  });
}

/* ---------- a threshold that has moved ---------- */
const swyKey=id=>'csstest:'+id;
const swyTests=p=>prepEntries(p).filter(x=>!x.off&&!x.skip&&x.prep.f==='test'&&x.date<=today()&&dayGap(x.date,today())<=SWY_TEST.DAYS).sort((a,b)=>a.date<b.date?1:-1);
/* The two times of a test, seconds: the 400 m with the 200 m next to it, as they were tapped at the wall (domain/swim-play.js);
   the warm-up is 400 m too, and pieces of 50 m follow it. */
function swyTimes(x){
  const l=calLink(x.date).by[x.id], a=l&&l.fact&&l.fact.k==='act'&&l.fact.rec, s=((a&&a.laps)||[]).filter(y=>y.s>0&&y.km>0), is=(y,m)=>!!y&&Math.abs(y.km*1000-m)<1, i=s.findIndex((y,k)=>is(y,SWT_TEST.A)&&is(s[k+1],SWT_TEST.B)), f=s[i], t=s[i+1];
  return f&&t?{t4:f.s,t2:t.s,act:a.id}:null;
}
function swyAdvice(p){
  const T=today(), rec=thrRec('css','swim',T), was=rec&&rec.v;
  for(const x of p?swyTests(p):[]){
    const r=swyTimes(x), v=r&&thrCss(r.t4,r.t2), d=learnRead().dec[swyKey(x.id)]; if(!v)continue;
    if(d&&d.choice==='plan'||rec&&rec.from>=x.date)return null;
    return was&&Math.abs(v-was)/was<SWY_TEST.OFF?null:{was:was||null,v:v,t4:r.t4,t2:r.t2,date:x.date,act:r.act,id:x.id};
  }
  return null;
}
function swyTest(p){
  const x=p&&swyTests(p)[0], rec=thrRec('css','swim',today()), d=x&&learnRead().dec[swyKey(x.id)];
  return x&&['done','more','partial'].indexOf(calStatus(x))>=0&&!swyTimes(x)&&!(d&&d.choice==='plan')&&!(rec&&rec.from>=x.date)?x:null;
}
const swyTake=a=>thrSet('css','swim',a.v,today(),'test');
const swyKeep=a=>staSay(swyKey(a.id));
