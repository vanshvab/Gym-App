/* OVERHUMAN — the "Strength is dropping" card names no threshold its rule does not use.

   What was seen (audit CMP-C8): the card read "3 exercises · down 5% or more" and its (i) "A 5% drop is
   roughly two reps fewer", while the rule called a lift down from 2.5 %: lifts that fell 3 % were listed
   under a heading that said 5 %.

   Since 25 Dec (one system: liftTrend, domain/strength.js) a fall is a line whose slope is over twice its
   error, so no one percentage is the threshold: these texts name none, and they say what the two numbers
   are — a month ago and now, or the last three sessions and the three before.

     node test/coach-strdown-percent.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};

let S=null;
const ctx={strings:(area,o)=>{if(area==='coach')S=o}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'data','strings','coach.js'),'utf8'),ctx);

t('the strings are where this test reads them',()=>{
  if(!S||!S.strdownS||!S.strdownP||!S.strdownPCut)throw new Error('the strdown strings not found in strings/coach.js');
});
const texts=lang=>{
  const s=S.strdownS[lang]; const forms=typeof s==='string'?[s]:Object.values(s);
  const p=k=>Array.isArray(S[k])?S[k][lang==='en'?0:1]:S[k][lang];
  return forms.concat([p('strdownP'),p('strdownPCut')]);
};
for(const [lang,month,three] of [['en',/a month ago/,/last three sessions against the three before/],['uk',/місяць тому/,/трьох останніх тренувань проти трьох попередніх/]]){
  t(lang+': no "down" text names a percentage, and both long ones say what the two numbers are',()=>{
    const all=texts(lang);
    all.forEach(x=>{if(/\d\s?%/.test(x))throw new Error('names a percentage: '+x.slice(0,80))});
    all.slice(-2).forEach(x=>{if(!month.test(x)||!three.test(x))throw new Error('does not say what the numbers are: '+x.slice(0,120))});
  });
}
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
