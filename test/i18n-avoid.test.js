/* OVERHUMAN — what the training steers around, in the reader's language (domain/avoid.js)

   Regression: the hamstring area read «Задня стегна» in Ukrainian on the gym
   sheet and the pain check-in — not Ukrainian («задня» does not agree with
   «стегна»). It is «Задня поверхня стегна» now.
   And the move off the phrase dictionary: every area, limb, how-bad answer,
   equipment class and life event reads its words through a key, English in
   English and Ukrainian in Ukrainian, with no key left showing.

     node test/i18n-avoid.test.js                                            */
const fs=require('fs'),path=require('path');
const JS=path.join(__dirname,'..','public','js');
const STR={};
new Function('strings',fs.readFileSync(path.join(JS,'data','strings','avoid.js'),'utf8'))(
  (area,o)=>Object.keys(o).forEach(k=>{STR[area+'.'+k]=o[k]}));
const tIn=lang=>k=>{const e=STR[k];return Array.isArray(e)?e[lang==='uk'?1:0]:k};
const src=fs.readFileSync(path.join(JS,'domain','avoid.js'),'utf8');
/* the muscles' own names (data/strings/mus.js), which «what it does» now lists; read as mnIn does (domain/muscles.js) */
new Function('strings',fs.readFileSync(path.join(JS,'data','strings','mus.js'),'utf8'))(
  (area,o)=>Object.keys(o).forEach(k=>{STR[area+'.'+k]=o[k]}));
const load=lang=>new Function('t','mnIn','return (function(){'+src+';return{INJURY_AREAS,LIMB_OUT,INJURY_HOW,EQ_CLASSES,EVENT_KINDS}})()')(tIn(lang),k=>tIn(lang)('mus.name.'+k));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CYR=/[Ѐ-ӿ]/;
const words=A=>[].concat(
  Object.keys(A.INJURY_AREAS).map(k=>['area '+k,A.INJURY_AREAS[k].n]),
  Object.keys(A.LIMB_OUT).map(k=>['limb '+k,A.LIMB_OUT[k].n]),
  Object.keys(A.INJURY_HOW).map(k=>['how '+k,A.INJURY_HOW[k].n]),
  Object.keys(A.INJURY_HOW).map(k=>['how '+k+' (what it does)',A.INJURY_HOW[k].d('shoulder')]),
  A.EQ_CLASSES.map(x=>['equipment '+x[0],x[1]]),
  Object.keys(A.EVENT_KINDS).map(k=>['event '+k,A.EVENT_KINDS[k]]));

t('the hamstring area read «Задня стегна»: it is «Задня поверхня стегна»',function(){
  is(load('uk').INJURY_AREAS.ham.n,'Задня поверхня стегна');
  is(load('en').INJURY_AREAS.ham.n,'Hamstring');
});
t('every name is English in English and Ukrainian in Ukrainian, none shows its key',function(){
  ['en','uk'].forEach(function(lang){
    words(load(lang)).forEach(function(w){
      if(typeof w[1]!=='string'||!w[1]||/^avoid\./.test(w[1]))throw new Error(lang+' '+w[0]+': no words ('+w[1]+')');
      if(lang==='en'&&CYR.test(w[1]))throw new Error(w[0]+': Cyrillic in the English: '+w[1]);
      if(lang==='uk'&&!CYR.test(w[1])&&w[0]!=='equipment smith')throw new Error(w[0]+': no Ukrainian: '+w[1]);
    });
  });
});
t('the lists keep their shape: nine equipment pairs, keys before names',function(){
  const A=load('en');
  is(A.EQ_CLASSES.map(x=>x.length),[2,2,2,2,2,2,2,2,2]);
  is(A.EQ_CLASSES.map(x=>x[0]),['barbell','dumbbell','machine','cable','smith','plate','kettlebell','band','bodyweight']);
  is(Object.keys(A.EVENT_KINDS),['move','trip','ill','work','other']);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
