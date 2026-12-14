/* OVERHUMAN — the body-fat estimate from the tape (domain/bodyfat.js)

   The expected values are not read off the code:
     - two worked examples computed by hand from the published centimetre
       equations (Hodgdon & Beckett 1984, Siri 1961), the working shown;
     - the first one is also calculator.net's own sample for its Navy-method
       calculator: a man of 178 cm, neck 50, waist 96 → 15.7 %;
     - thousands of generated bodies checked against the OTHER published form
       of the model, the DoD equations in inches (DoDI 1308.3; Hodgdon &
       Friedl, NHRC TD 99-2B). The two forms were fitted separately and agree
       to within about a point; the method's own error is three and a half.
   Then the cases where there must be no number at all.

     node test/bodyfat.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','bodyfat.js'),'utf8');
const ctx={Math,Number,isFinite};vm.createContext(ctx);
vm.runInContext(src+';globalThis.B={navyBf,bfSites,bfSeries,bfSummary,BF_ERR,bfCarry,bfCombine,bfLines};',ctx);
const B=ctx.B;

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,tol,m){if(!(typeof a==='number'&&Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)}

t('a man, 178 cm, neck 50, waist 96: 15.7 % (by hand, and calculator.net\'s sample)',function(){
  /* log10(96−50)=log10(46)=1.66276 → ×0.19077 = 0.31721
     log10(178)=2.25042 → ×0.15456 = 0.34783
     D = 1.0324 − 0.31721 + 0.34783 = 1.06302;  495/1.06302 − 450 = 15.65 */
  near(B.navyBf('m',178,96,50),15.7,0.05);
});
t('a woman, 165 cm, neck 32, waist 70, hips 95: 24.9 % (by hand)',function(){
  /* log10(70+95−32)=log10(133)=2.12385 → ×0.35004 = 0.74343
     log10(165)=2.21748 → ×0.22100 = 0.49006
     D = 1.29579 − 0.74343 + 0.49006 = 1.04242;  495/1.04242 − 450 = 24.86 */
  near(B.navyBf('f',165,70,32,95),24.9,0.05);
});

/* The DoD form, in inches, written out here from the publication. */
const L=Math.log10, IN=2.54;
const dodM=(h,w,n)=>86.010*L((w-n)/IN)-70.041*L(h/IN)+36.76;
const dodF=(h,w,n,p)=>163.205*L((w+p-n)/IN)-97.684*L(h/IN)-78.387;
t('5 000 generated men and 5 000 women agree with the DoD inch equations within 1.2 points (fat 4–50 % men, 10–45 % women)',function(){
  let seed=7; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const bad=[];
  for(let i=0;i<5000;i++){
    const h=150+rnd()*50, n=32+rnd()*14, w=n+22+rnd()*60;
    const a=B.navyBf('m',h,w,n), b=dodM(h,w,n);
    if(b>4&&b<50&&(a==null||Math.abs(a-b)>1.2))bad.push('m '+[h,w,n].map(x=>x.toFixed(1))+': '+a+' vs '+b.toFixed(2));
    const nf=28+rnd()*8, wf=58+rnd()*50, p=84+rnd()*40;
    const c=B.navyBf('f',h-10,wf,nf,p), d=dodF(h-10,wf,nf,p);
    if(d>10&&d<45&&(c==null||Math.abs(c-d)>1.2))bad.push('f '+[h-10,wf,nf,p].map(x=>x.toFixed(1))+': '+c+' vs '+d.toFixed(2));
  }
  ok(!bad.length,bad.length+' disagree, e.g. '+bad.slice(0,4).join('; '));
});
t('more abdomen, more fat; more height at the same tape, less',function(){
  ok(B.navyBf('m',180,90,40)<B.navyBf('m',180,95,40));
  ok(B.navyBf('m',190,90,40)<B.navyBf('m',180,90,40));
  ok(B.navyBf('f',165,75,32,100)<B.navyBf('f',165,75,32,104));
});

t('no number without what the method needs',function(){
  is(B.navyBf('',178,96,50),null,'no sex');
  is(B.navyBf('m',null,96,50),null,'no height');
  is(B.navyBf('m',178,96,null),null,'no neck');
  is(B.navyBf('f',165,70,32,null),null,'a woman without hips');
  is(B.navyBf('m',178,'96',50),null,'a string is not a measurement');
  is(B.navyBf('m',178,NaN,50),null,'NaN');
});
t('no number from impossible tape: abdomen not past the neck, values outside a body, a result past the model',function(){
  is(B.navyBf('m',178,50,50),null,'abdomen = neck');
  is(B.navyBf('m',178,45,50),null,'abdomen < neck');
  is(B.navyBf('m',300,96,50),null,'height 300');
  is(B.navyBf('m',178,96,5),null,'neck 5');
  is(B.navyBf('m',178,60,40),null,'far too lean to be the model: under 2 %');
});

t('the sites: a man uses the abdomen, the waist only when the abdomen was not taken; a woman needs waist and hips',function(){
  is(B.bfSites('m',{neck:40,abdomen:92,waist:86}),{waist:92,neck:40,hip:null});
  is(B.bfSites('m',{neck:40,waist:86}),{waist:86,neck:40,hip:null});
  is(B.bfSites('m',{waist:86}),null);
  is(B.bfSites('f',{neck:32,waist:70,hips:95,abdomen:80}),{waist:70,neck:32,hip:95});
  is(B.bfSites('f',{neck:32,waist:70}),null);
});

t('the series: only days that give an estimate, newest first; the summary\'s change runs from the first',function(){
  const ms=[{date:'2026-11-01',neck:40,abdomen:94},{date:'2026-11-15',waist:88},{date:'2026-11-29',neck:40,abdomen:91}];
  const s=B.bfSeries('m',181,ms);
  is(s.map(x=>x.date),['2026-11-29','2026-11-01']);
  const sum=B.bfSummary('m',181,ms);
  is(sum.now,s[0].bf); is(sum.err,3.5); is(sum.since,'2026-11-01');
  near(sum.delta,s[0].bf-s[1].bf,0.051);
  ok(sum.delta<0,'a smaller abdomen at the same neck must read as less fat');
});
t('the summary names the one thing missing',function(){
  is(B.bfSummary('',181,[]).need,'sex');
  is(B.bfSummary('m',null,[]).need,'height');
  is(B.bfSummary('m',181,[{date:'2026-11-01',waist:90}]).need,'tape');
  is(B.bfSummary('m',181,[{date:'2026-11-01',neck:40,waist:90}]).delta,null,'one day has no change');
});

/* ---------- the combined estimate ---------- */
t('carried along the weight (Forbes): 20 % at 100 kg, 2 kg lost → 19.07 %',function(){
  /* FM 20 kg; fat share of the change 20/(20+10.4) = 0.6579; −2 kg → −1.316 kg fat;
     18.684 / 98 = 19.065 % */
  near(B.bfCarry(20,100,98),19.065,0.005);
  near(B.bfCarry(20,100,100),20,1e-9,'no weight change, no change');
});
t('tape 21.0 % on 1 Dec (trend 86 kg) and a photo 13–17 % on 5 Dec (trend 85 kg), asked on 6 Dec (trend 85 kg): 18.1 ± 3.7 %, 5.5 apart',function(){
  /* tape at 86 kg: FM 18.06, share 18.06/28.46 = 0.6346, −1 kg → FM 17.426 → 20.50 %;
     se = √(3.5² + (0.25·1/85·100)²) = √(12.25+0.0865) = 3.512
     photo mid 15 at 85 kg (5 Dec, the trend already 85) → 15.0, se 4 (medium)
     weights 1/3.512² = 0.08107, 1/16 = 0.0625 → (20.50·0.08107+15·0.0625)/0.14357 = 18.11
     the photo (5 Dec) was asked with the 1 Dec tape beside it → not independent: the ± of the
     weighted average with correlation 1 is w₁se₁ + w₂se₂ = 0.5647·3.512 + 0.4353·4 = 1.983 + 1.741 = 3.725
     (were they independent it would be √(1/0.14357) = 2.639 — the 14 Dec complaint: too optimistic) */
  const c=B.bfCombine({sex:'m',height:181,ms:[{date:'2026-12-01',neck:40,abdomen:94}],
    photos:[{date:'2026-12-05',lo:13,hi:17,conf:'medium'}],wt:d=>({'2026-12-01':86,'2026-12-05':85,'2026-12-06':85})[d]||null,asOf:'2026-12-06'});
  is([c.bf,c.se,c.dep,c.gap,c.apart],[18.1,3.7,true,5.5,true]);
  is(c.parts.map(p=>[p.kind,p.at]),[['tape',20.5],['photo',15]]);
});
t('independent readings narrow the ±, a photo read against the tape does not; one source alone keeps its own error; older than six weeks is left out',function(){
  const base={sex:'m',height:181,wt:()=>null,asOf:'2026-12-06'};
  const tape=B.bfCombine(Object.assign({},base,{ms:[{date:'2026-12-01',neck:40,abdomen:94}],photos:[]}));
  is([tape.parts.length,tape.se],[1,3.5]);
  /* photo 2 Dec, after the 1 Dec tape: it was asked with that tape beside it. Tape 3.5, photo high 3.5:
     equal weights, 0.5·3.5 + 0.5·3.5 = 3.5 — no better than either alone (independent: 3.5/√2 = 2.47) */
  const dep=B.bfCombine(Object.assign({},base,{ms:[{date:'2026-12-01',neck:40,abdomen:94}],photos:[{date:'2026-12-02',lo:18,hi:22,conf:'high'}]}));
  is([dep.dep,dep.se],[true,3.5],'a photo read against this tape');
  /* tape 3 Dec, newer than the 2 Dec photo: not in its context, independent → √(1/(2/12.25)) = 2.475 */
  const ind=B.bfCombine(Object.assign({},base,{ms:[{date:'2026-12-03',neck:40,abdomen:94}],photos:[{date:'2026-12-02',lo:18,hi:22,conf:'high'}]}));
  is([ind.dep,ind.se],[false,2.5],'a tape the photo never saw');
  is(B.bfCombine(Object.assign({},base,{ms:[{date:'2026-10-01',neck:40,abdomen:94}],photos:[]})),null,'a 66-day-old reading');
  is(B.bfCombine(Object.assign({},base,{ms:[],photos:[]})),null);
});
t('the photo\'s error follows its confidence: low 5, medium 4, high 3.5',function(){
  ['low','medium','high'].forEach((c,i)=>is(B.bfCombine({sex:'m',height:181,ms:[],photos:[{date:'2026-12-06',lo:14,hi:18,conf:c}],wt:()=>null,asOf:'2026-12-06'}).se,[5,4,3.5][i]));
});
t('the chart lines: each source on its own days, the combined on every day either was taken',function(){
  const L=B.bfLines({sex:'m',height:181,ms:[{date:'2026-11-01',neck:40,abdomen:94},{date:'2026-11-29',neck:40.5,abdomen:91.5}],
    photos:[{date:'2026-11-20',lo:16,hi:20,conf:'medium'}],wt:()=>null});
  is([L.tape.map(x=>x.date),L.photo.map(x=>x.date),L.comb.map(x=>x.date)],[['2026-11-01','2026-11-29'],['2026-11-20'],['2026-11-01','2026-11-20','2026-11-29']]);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
