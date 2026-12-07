/* OVERHUMAN — a label read by a model is checked before it is believed

   domain/food-label.js on the values of Ivan's 19 real packets
   (test/fixtures/labels/expected.json, read off the photos by a person).

   What this file does NOT claim: that a model reads these photos right. That
   needs a golden test on the models' own recorded replies (not recorded yet). Here the
   question is the checker's: does it pass every label exactly as printed, and
   does it catch the ways a reading goes wrong on these same packets — a row
   shift (Änglamark Råris, TINE Yoghurt Skogsbær), the per-portion column taken
   for per 100 g (King Oscar), a decimal comma lost, a value the photo hides
   (Ekorod) — without ever inventing a number.

     node test/food-label.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const E=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','labels','expected.json'),'utf8'));
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const X={}; vm.createContext(X);
vm.runInContext(fs.readFileSync(path.join(ROOT,'domain','food-label.js'),'utf8').replace(/^(const|let) /gm,'var '),X);

/* The expected values in the model's answer shape, as a model that read the
   photo right would give them. Field names map 1:1; a value the photo does
   not show is null. */
const KEY={kj:'kj',kcal:'kcal',fat:'fat',sat:'satfat',carbs:'carbs',sugar:'sugars',fiber:'fibre',protein:'protein',salt:'salt'};
function answer(prod,over){
  const src=prod.per100||prod.per100ml, per={};
  Object.keys(KEY).forEach(k=>{per[k]=src[KEY[k]]===undefined?null:src[KEY[k]]});
  const a={basis:prod.per100ml?'ml':'g',per100:per,portion:null,name:prod.name,pack:null,confidence:{}};
  Object.keys(KEY).forEach(k=>{a.confidence[k]=per[k]==null?0:0.95});
  if(prod.serving&&prod.serving.g&&prod.serving.kcal!=null){
    const v={};Object.keys(KEY).forEach(k=>{v[k]=prod.serving[KEY[k]]===undefined?null:prod.serving[KEY[k]]});
    a.portion={size:prod.serving.g,unit:'g',values:v};
  }
  return Object.assign(a,over||{});
}

t('every one of the 19 packets, read exactly as printed, passes the check — except the one whose photo hides two values',()=>{
  const bad=[];
  Object.entries(E.products).forEach(([id,p])=>{
    const r=X.labelRead(JSON.stringify(answer(p)));
    if(!r)return bad.push(id+': not read');
    if(id==='ecorod-organic'){if(r.ok)bad.push(id+': passed with protein unknown');return}
    if(!r.ok)bad.push(id+': '+r.problems.map(x=>x.code+'('+x.fields+')').join(' '));
    if(r.shifted)bad.push(id+': shifted a label that was right');
  });
  eq(bad,[]);
});
t('Ekorod: protein and saturates hidden by a fold stay unknown, and the form is told to ask for them',()=>{
  const r=X.labelRead(answer(E.products['ecorod-organic']));
  eq([r.per.protein,r.per.sat],[null,null],'never guessed');
  eq(r.problems.filter(p=>p.code==='missing').map(p=>p.fields[0]),['protein']);
  eq(X.labelFood(r).per.p,null,'stored as unknown, not 0');
});
/* Batch 3 notes: read naively, Änglamark gives "Energi=2,5, Protein=0,03,
   Salt empty" — every gram figure one row above its name, fat's 2,5 on the
   Energi line. */
t('Änglamark Råris read naively (every figure one row up) is put back by order; the fat it lost stays unknown',()=>{
  const naive={basis:'g',per100:{kj:1477,kcal:349,fat:0.6,sat:72,carbs:0.6,sugar:3.0,fiber:8.0,protein:0.03,salt:null},confidence:{}};
  const r=X.labelRead(naive), p=E.products['anglamark-raris'].per100;
  eq(r.shifted,1);
  eq([r.per.sat,r.per.carbs,r.per.sugar,r.per.fiber,r.per.protein,r.per.salt],[p.satfat,p.carbs,p.sugars,p.fibre,p.protein,p.salt],'as printed');
  eq(r.per.fat,null,'2.5 is not invented');
  eq(r.ok,false); ok(r.fields.includes('fat'),'fat marked for the person');
});
/* TINE Skogsbær: the numbers one line above their names (345 kJ on the
   heading line). Read naively by line: fat gets saturates' 1.9 and so on down,
   protein the salt's 0.11, salt the B12's line (µg, not a gram figure → null). */
t('TINE Yoghurt Skogsbær read naively is put back by order too; fat stays unknown, salt is not taken from the B12 line',()=>{
  const naive={basis:'g',per100:{kj:345,kcal:82,fat:1.9,sat:9.4,carbs:9.3,sugar:3.8,fiber:null,protein:0.11,salt:null},confidence:{}};
  const r=X.labelRead(naive), p=E.products['tine-yoghurt-skogsbaer-7038010055690'].per100;
  eq([r.per.sat,r.per.carbs,r.per.sugar,r.per.protein],[p.satfat,p.carbs,p.sugars,p.protein]);
  eq([r.per.fat,r.per.salt],[null,null]);
  eq(r.ok,false);
});
t('a right label is never shifted, and a shift that would not make every check hold is not taken',()=>{
  const r=X.labelRead(answer(E.products['axa-4korn']));
  eq([r.shifted,r.ok],[null,true]);
  /* A reading that is just wrong (protein ×10) must stay flagged, not be
     "repaired" into something else. */
  const p=answer(E.products['tine-norvegia-lett']); p.per100.protein=310;
  const w=X.labelRead(p); eq([w.ok,w.shifted],[false,null]); ok(w.fields.includes('protein'));
});
/* A single misread figure is not a row shift. King Oscar's protein read as
   16.2 instead of 27: the energy no longer adds up (4·16.2 + 9·4 = 101 kcal
   against 144 printed), but nothing else is out of order, so the reading is
   not shifted — shifting it gave protein 0 and salt 16.2 g. */
t('King Oscar with one misread protein is flagged, not "repaired" by moving rows',()=>{
  const k=E.products['king-oscar-tuna-7027110111870'], a=answer(k);
  a.per100.protein=16.2;
  const r=X.labelRead(a);
  eq(r.shifted,null,'shifted');
  eq([r.per.protein,r.per.fat,r.per.salt],[16.2,k.per100.fat,k.per100.salt],'as read');
  eq(r.ok,false); ok(r.fields.includes('protein'),'protein marked');
});
/* Ivan's photo, 7 Dec: Norfersk Karbonadedeig (7020097009833), declaration
   on one line in Norwegian — "Næringsinnhold pr 100g: Energi 525kJ/125kcal,
   fett 5,0g hvorav mettede 2,3g, karbohydrat 0,0g hvorav sukkerarter 0,0g,
   protein 20,0g, salt 0,1g". By hand: 4·20 + 4·0 + 9·5 = 125 kcal, exactly
   as printed; 125 kcal × 4.184 = 523 kJ against 525 printed. It must pass. */
t('Norfersk Karbonadedeig, read as printed, passes the check',()=>{
  const r=X.labelRead(JSON.stringify({basis:'g',per100:{kj:525,kcal:125,fat:5.0,sat:2.3,carbs:0.0,sugar:0.0,fiber:null,protein:20.0,salt:0.1},
    portion:null,name:'Norfersk Karbonadedeig',pack:null,confidence:{kj:.95,kcal:.95,fat:.95,sat:.95,carbs:.95,sugar:.95,fiber:0,protein:.95,salt:.95}}));
  eq(r.ok,true,'ok'); eq(r.fields,[],'nothing marked'); eq(r.shifted,null);
  eq([r.per.kcal,r.per.protein,r.per.fat,r.per.carbs],[125,20,5,0]);
});
t('the same answer wrapped in a sentence by the model is still read',()=>{
  const r=X.labelRead('Here is the JSON:\n{"basis":"g","per100":{"kj":525,"kcal":125,"fat":5,"sat":2.3,"carbs":0,"sugar":0,"fiber":null,"protein":20,"salt":0.1},"portion":null,"name":null,"pack":null,"confidence":{}}\nDone.');
  eq(!!r,true); eq(r.per.kcal,125);
});
t('King Oscar: the "per boks 60 g" column taken for per 100 g adds up by energy, and is still caught',()=>{
  const k=E.products['king-oscar-tuna-7027110111870'], wrong=answer(k);
  wrong.per100=Object.assign({},wrong.portion.values);              // the model copied the 60 g column into per100
  const r=X.labelRead(wrong);
  ok(X.labelEnergyOk(r.per),'86 kcal against 16 g protein + 2.4 g fat does add up');
  eq(r.ok,false); ok(r.problems.some(p=>p.code==='portion'),'the portion ratio sees it');
  eq(X.labelRead(answer(k)).ok,true,'and the right reading of the same tin passes');
});
t('a decimal comma lost (4,0 → 40) fails the energy check',()=>{
  const p=answer(E.products['king-oscar-tuna-7027110111870']); p.per100.fat=40;
  const r=X.labelRead(p); eq(r.ok,false); ok(r.fields.includes('fat'));
});
t('the checks one by one, on Philadelphia\'s real values',()=>{
  const base=()=>answer(E.products['philadelphia-5700419083360']);
  const codes=a=>X.labelRead(a).problems.map(p=>p.code);
  let a=base(); a.per100.sat=11; ok(codes(a).includes('sat'),'saturates over fat');
  a=base(); a.per100.sugar=6; ok(codes(a).includes('sugar'),'sugars over carbohydrate');
  a=base(); a.per100.kj=1200; ok(codes(a).includes('kj'),'kJ that is not kcal × 4.184');
  a=base(); a.per100.carbs=105; ok(codes(a).includes('range'),'more than 100 g in 100 g');
  a=base(); a.per100.protein=60;a.per100.carbs=45; ok(codes(a).includes('sum'),'the grams add to more than 100');
  a=base(); a.confidence.protein=0.4; ok(codes(a).includes('sure'),'a value the model itself doubted');
  a=base(); a.per100.kcal=null; const r=X.labelRead(a); eq([r.per.kcal,r.derived],[Math.round(604/4.184),'kcal'],'kcal from kJ when only kJ is printed');
});
t('replies that are not the asked-for shape give nothing, never zeros',()=>{
  [null,'','not json','{}','{"per100":null}','[1,2]','```json\n{"name":"x"}\n```'].forEach(x=>eq(X.labelRead(x),null,String(x)));
  const r=X.labelRead('```json\n'+JSON.stringify({basis:'g',per100:{kcal:'145',fat:'10,0',carbs:'5,1',protein:'7,2',sat:-3}})+'\n```');
  eq([r.per.kcal,r.per.fat,r.per.carbs,r.per.protein,r.per.sat],[145,10,5.1,7.2,null],'a fence and decimal commas read; a negative is not a number');
});
t('into the food: macros, fibre / sugars / saturates, sodium from salt, the portion and the pack as units',()=>{
  const k=E.products['king-oscar-tuna-7027110111870'];
  const a=answer(k,{pack:{amount:85,unit:'g'}}), f=X.labelFood(X.labelRead(a));
  eq(f.per,{kcal:144,p:27,c:0,f:4});
  eq(f.nut,{sugars:0,sat:1,sodium:400},'salt 1.0 g = 400 mg sodium; fibre not printed, so absent');
  eq(f.units,[{n:'порція',g:60},{n:'упаковка',g:85}]);
  const j=X.labelFood(X.labelRead(answer(E.products['godmorgon-appelsinjuice'])));
  eq([j.units[0],j.liquid,j.per.kcal],[{n:'мл',g:1},true,41],'juice: per 100 ml, measured in ml');
  eq(X.labelFood(X.labelRead(answer(E.products['tine-lettmelk-d']))).liquid,undefined,'milk labelled per 100 g stays in grams');
});
/* Property-based: thousands of labels built by the EU formula itself, each
   checked against that independent formula, then one figure broken. */
t('2000 generated labels: every honest one passes, every one with a figure ×10 or ÷10 is caught',()=>{
  let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const r1=v=>Math.round(v*10)/10;
  let missed=[],refused=[];
  for(let i=0;i<2000;i++){
    const fat=r1(rnd()*35), carbs=r1(rnd()*(95-fat)), protein=r1(rnd()*Math.max(0,95-fat-carbs)), fiber=r1(rnd()*Math.max(0,99-fat-carbs-protein)*0.3);
    const est=4*protein+4*carbs+9*fat+2*fiber; if(est<20)continue;
    const kcal=Math.round(est*(0.95+rnd()*0.1));
    const per={kj:Math.round(kcal*4.184),kcal,fat,sat:r1(fat*rnd()),carbs,sugar:r1(carbs*rnd()),fiber,protein,salt:r1(rnd()*2)};
    const honest=X.labelRead({basis:'g',per100:per});
    if(!honest.ok)refused.push(JSON.stringify(per));
    const k=['fat','carbs','protein'][i%3], bad=Object.assign({},per);
    if(per[k]<2)continue;                         // ×10 of a tiny figure is within rounding of the energy
    bad[k]=i%2?r1(per[k]*10):r1(per[k]/10);
    const e=4*bad.protein+4*bad.carbs+9*bad.fat+2*bad.fiber;
    if(Math.abs(kcal-e)<=Math.max(kcal*0.1,5))continue;   // the break happens to keep the energy: not a case this check can see
    if(X.labelRead({basis:'g',per100:bad}).ok)missed.push(k+' '+JSON.stringify(bad));
  }
  eq(refused.slice(0,3),[],'honest labels refused');
  eq(missed.slice(0,3),[],'broken labels let through');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
