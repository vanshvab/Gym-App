/* OVERHUMAN — the key swim of each week in a swimming program: the main set that changes week by week (Ivan, 30 Dec: the
   programs stand on what professional coaches do).

   A program names its set for every week; the swimmer's own swim of that day says how much of it fits. What grows first is
   the number of pieces at one pace, then their length; every fourth week is lighter and the last one ends with the test.
     swtSet(mode, w, M, thr, km)   the set of week w in a swim of M metres: {n, m, rest, a:[lo, hi]} in % of the critical swim
                                   speed, null when not even the least of it fits. km: the goal of the open-water program
     swtSlot(s, x, thr)            one swim of a plan with that set as its main part: the metres stay the same, the minutes are counted
     swtTest(s, thr)               the swim with the test: 400 m, an easy break, 200 m
     swtCss(t400, t200)            the critical swim speed in m/s from the two times in seconds, or null

   A slot's steps are written as in domain/prep.js. With no threshold the pieces carry no target: they are swum by feel.
   Pure: no DOM. */
/* What is swum near the threshold: HUNDRED at it, LONG this many seconds per 100 m slower, OPEN by the share a race in open
   water is swum at. PART: the set is at most this much of the swim; LEAST: the fewest metres worth it. @source S1130 */
const SWT={REST:{100:15,200:20,400:30,OPEN:30},HUNDRED:[98,102],LONG:[4,6],OPEN:[88,93],PART:.6,LEAST:{100:4,200:3,400:2},EASY:[80,88],
  FAST:[[8,100],[10,100],[6,200],[6,100],[12,100],[7,200],[4,400],null],OPENW:[[8,100],[10,100],[3,.2],[6,100],[3,.3],[2,.45],[3,.2],[1,1]]};
/* The test: metres, the break between, the warm-up and the least easy metres after. @source S1131 */
const SWT_TEST={A:400,B:200,BREAK:360,WARM:400,MORE:[4,50,15],COOL:100};
const SWT_MODES=['fast','open'];

/* Seconds per 100 m slower than the threshold, as a percent of its speed. */
const swtSlow=(thr,sec)=>Math.round(100*(100/thr)/(100/thr+sec));
const swtAim=(m,thr)=>m<=100||!thr?SWT.HUNDRED:[swtSlow(thr,SWT.LONG[1]),swtSlow(thr,SWT.LONG[0])];
function swtSet(mode,w,M,thr,km){
  const l=mode==='open'?SWT.OPENW:SWT.FAST, row=l[clamp(Math.round(w),1,l.length)-1]; if(!row||!(M>0))return null;
  /* a share of the open-water goal: in whole hundreds, as many as the swim holds; the whole goal at once is a swim of its own */
  if(row[1]<=1){
    const m=Math.max(100,Math.round(km*1000*row[1]/100)*100), top=row[0]===1?M:M*SWT.PART, n=Math.min(row[0],Math.floor(top/m+1e-6));
    if(n>=1)return{n:n,m:m,rest:n>1?SWT.REST.OPEN:0,a:SWT.OPEN};
    const one=Math.floor(top/100+1e-6)*100;return one>=SWT.LEAST[100]*100?{n:1,m:one,rest:0,a:SWT.OPEN}:null;
  }
  /* the pieces of the week, and when too few of them fit, shorter ones of the same metres */
  for(let m=row[1],want=row[0]*row[1];m>=100;m/=2){
    const n=Math.min(Math.floor(want/m),Math.floor(M*SWT.PART/m+1e-6));
    if(n>=SWT.LEAST[m])return{n:n,m:m,rest:SWT.REST[m],a:swtAim(m,thr)};
  }
  return null;
}
/* s: a plan's swim {km, min}. The easy metres go before and after, whole hundreds, more of them before. */
const swtLeg=(k,m,a,thr)=>thr?[k,m,a[0],a[1],'m']:[k,m,null,null,'m'];
const swtV=(s,a,thr)=>thr?thr*(a[0]+a[1])/200:s.km*1000/(s.min*60);
function swtSlot(s,x,thr){
  const M=Math.round(s.km*10)*100; if(!x||x.n*x.m>M)return s;
  const left=M-x.n*x.m, warm=left<=200?left:Math.round(left*.6/100)*100, cool=left-warm, work=swtLeg('work',x.m,x.a,thr);
  const st=(warm?[swtLeg('warm',warm,SWT.EASY,thr)]:[]).concat([x.n>1?[x.n,[work,['rest',x.rest]]]:work],cool?[swtLeg('cool',cool,SWT.EASY,thr)]:[]), hard=x.n*x.m/swtV(s,x.a,thr);
  return Object.assign({},s,{k:'tempo',zone:null,st:st,hard:Math.round(hard),min:Math.round((hard+(x.n>1?x.rest*x.n:0)+left/swtV(s,SWT.EASY,thr))/60)});
}
/* The test keeps its own metres: a swim shorter than it grows to it. Neither piece has a target. */
function swtTest(s,thr){
  const T=SWT_TEST, more=T.MORE, own=T.WARM+more[0]*more[1]+T.A+T.B, cool=Math.max(T.COOL,Math.round(s.km*10)*100-own), v=swtV(s,SWT.EASY,thr), fast=(T.A+T.B)/(thr||v);
  return Object.assign({},s,{k:'int',f:'test',zone:null,km:(own+cool)/1000,hard:Math.round(fast),
    st:[swtLeg('warm',T.WARM,SWT.EASY,thr),[more[0],[['work',more[1],null,null,'m'],['rest',more[2]]]],['work',T.A,null,null,'m'],['rest',T.BREAK],['work',T.B,null,null,'m'],swtLeg('cool',cool,SWT.EASY,thr)],
    min:Math.round((fast+T.BREAK+more[0]*more[2]+(T.WARM+more[0]*more[1]+cool)/v)/60)});
}
/* The 200 m have to be swum faster than the 400 m, and the second half of the 400 m cannot be: else the times say nothing. */
function swtCss(t400,t200){
  const d=t400-t200; if(!(t200>0&&d>=t200))return null;
  return (SWT_TEST.A-SWT_TEST.B)/d;
}
