/* OVERHUMAN — the "why" brief and templates in the reader's language (domain/explain.js)

   Regression: in English the brief the model is asked to explain read
   {"title":"More sets than MRV", … "u":"сетів"} — an English verdict with a
   Ukrainian unit word, sent with the English prompt. The unit words are keys
   now, like the rest of the rule's text: "sets" / "weeks" in English,
   "сетів" / "тижнів" in Ukrainian. Every template key also has words in both
   languages, and the English carries no Cyrillic.

     node test/i18n-explain-brief.test.js                                    */
const fs=require('fs'),path=require('path');
const JS=path.join(__dirname,'..','public','js');
const STR={};
new Function('strings',fs.readFileSync(path.join(JS,'data','strings','coach.js'),'utf8'))(
  (area,o)=>Object.keys(o).forEach(k=>{STR[area+'.'+k]=o[k]}));
const tIn=lang=>k=>{const e=STR[k];return Array.isArray(e)?e[lang==='uk'?1:0]:k};
const src=fs.readFileSync(path.join(JS,'domain','explain.js'),'utf8');
const load=lang=>new Function('t','return (function(){'+src+';return{explainBrief,explainTemplate,EXPLAIN_RULES}})()')(tIn(lang));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CYR=/[Ѐ-ӿ]/;

/* the seeded lifter's verdict, as coach() gives it (biceps 5 sets against an MRV of 4), plus a span in weeks */
const NOTE={k:'bad',code:'overmrv',t:'More sets than MRV',s:'1 muscle · done + this week’s plan',unit:'MRV',
  items:[{k:'biceps',l:'Biceps',v:5,of:4}],weeks:3};

t('the English brief said "сетів" beside an English verdict: its unit words are English',function(){
  const b=load('en').explainBrief(NOTE);
  is([b.nums[0].u,b.nums[1].l],['sets','weeks']);
});
t('the Ukrainian brief keeps its unit words',function(){
  const b=load('uk').explainBrief(NOTE);
  is([b.nums[0].u,b.nums[1].l],['сетів','тижнів']);
});
t('every template reads words in both languages, and the English has no Cyrillic',function(){
  ['en','uk'].forEach(function(lang){
    const A=load(lang);
    Object.keys(A.EXPLAIN_RULES).forEach(function(c){
      const r=A.explainTemplate({code:c,k:'warn'});
      [r.why].concat(r.do).forEach(function(s){
        if(/^coach\.\w+$/.test(s))throw new Error(lang+' '+c+': the key '+s+' has no words');
        if(lang==='en'&&CYR.test(s))throw new Error(c+': Cyrillic in the English: '+s);
        if(lang==='uk'&&!CYR.test(s))throw new Error(c+': no Ukrainian: '+s);
      });
    });
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
