/* OVERHUMAN — the "Strength is dropping" card says the threshold its rule uses.

   What was seen (audit CMP-C8): the card read "3 exercises · down 5% or more" and its (i) "A 5% drop is
   roughly two reps fewer", while liftTrend (domain/training.js) calls a lift down from LIFT_STEP = 2.5 %
   (one rep in ten, Epley): lifts that fell 3 % were listed under a heading that said 5 %.

   Expected, from the rule and not from the strings: the one percentage each of these texts names is
   LIFT_STEP × 100, written the way each language writes it (2.5 in English, 2,5 in Ukrainian).

     node test/coach-strdown-percent.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};

const train=fs.readFileSync(path.join(ROOT,'domain','training.js'),'utf8');
const m=train.match(/\bLIFT_STEP=([0-9.]+)/);
let S=null;
const ctx={strings:(area,o)=>{if(area==='coach')S=o}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'data','strings','coach.js'),'utf8'),ctx);

t('the rule and the strings are where this test reads them',()=>{
  if(!m)throw new Error('LIFT_STEP not found in domain/training.js');
  if(!S||!S.strdownS||!S.strdownP||!S.strdownPCut)throw new Error('the strdown strings not found in strings/coach.js');
});
const pct=+m[1]*100, en=String(pct), uk=en.replace('.',',');
const texts=lang=>{
  const s=S.strdownS[lang]; const forms=typeof s==='string'?[s]:Object.values(s);
  const p=k=>Array.isArray(S[k])?S[k][lang==='en'?0:1]:S[k][lang];
  return forms.concat([p('strdownP'),p('strdownPCut')]);
};
for(const [lang,want] of [['en',en],['uk',uk]]){
  t(lang+': every "down" text names '+want+'%, the threshold liftTrend uses, and no other percentage',()=>{
    for(const x of texts(lang)){
      const all=[...x.matchAll(/(\d+(?:[.,]\d+)?)\s?%/g)].map(r=>r[1]);
      if(!all.length)throw new Error('no percentage in: '+x.slice(0,80));
      const bad=all.filter(v=>v!==want);
      if(bad.length)throw new Error('names '+bad.join(', ')+'% where the rule is '+want+'%: '+x.slice(0,80));
    }
  });
}
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
