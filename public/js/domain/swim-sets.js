/* OVERHUMAN — the key swim of each week in a swimming program: the main set that changes week by week (Ivan, 30 Dec: the
   programs stand on what professional coaches do).

   A program names its set for every week; the swimmer's own swim of that day says how much of it fits. What grows first is
   the number of pieces at one pace, then their length; a lighter week has six of a hundred.
     swtSet(mode, i, M, thr, light, cap)   the set of the i-th full week (from 0) in a swim of M metres, `cap` metres at most:
                                   {n, m, rest, a:[lo, hi]} in % of the critical swim speed, null when not even the least fits
     swtSlot(s, x, thr)            one swim of a plan with that set as its main part: the metres stay the same, the minutes are counted
     swtTest(s, thr)               the swim with the test: 400 m, an easy break, 200 m
   The speed itself comes from the two times by thrCss (domain/thresholds.js).

   A slot's steps are written as in domain/prep.js. With no threshold the pieces carry no target: they are swum by feel.
   Pure: no DOM. */
/* What is swum near the threshold: HUNDRED at it, LONG this many seconds per 100 m slower. PART: the set is at most this much of
   the swim; LEAST: the fewest pieces worth it. GROW: the sets of the full weeks in a program that grows, the last three again
   from then on; HOLD: in turn where nothing grows. @source S1130 */
const SWT={REST:{100:15,200:20,400:30},HUNDRED:[98,102],LONG:[4,6],PART:.6,LEAST:{100:4,200:3,400:2},EASY:[80,88],
  GROW:[[8,100],[10,100],[6,200],[12,100],[7,200],[4,400]],HOLD:[[10,100],[6,200]],LIGHT:[6,100]};
/* The test: metres, the break between, the warm-up and the least easy metres after. @source S1131 */
const SWT_TEST={A:400,B:200,BREAK:360,WARM:400,MORE:[4,50,15],COOL:100};

/* Seconds per 100 m slower than the threshold, as a percent of its speed. */
const swtSlow=(thr,sec)=>Math.round(100*(100/thr)/(100/thr+sec));
const swtAim=(m,thr)=>m<=100||!thr?SWT.HUNDRED:[swtSlow(thr,SWT.LONG[1]),swtSlow(thr,SWT.LONG[0])];
const swtRow=(mode,i)=>{const l=mode==='hold'?SWT.HOLD:SWT.GROW, n=l.length;return l[mode==='hold'?i%n:i<n?i:n-3+i%3]};
function swtSet(mode,i,M,thr,light,cap){
  const row=light?SWT.LIGHT:swtRow(mode,Math.max(0,i)), most=Math.min(M*SWT.PART,cap||Infinity); if(!(M>0))return null;
  /* the pieces of the week, and when too few of them fit, shorter ones of the same metres */
  for(let m=row[1],want=row[0]*row[1];m>=100;m/=2){
    const n=Math.min(Math.floor(want/m),Math.floor(most/m+1e-6));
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
