/* The catalogue read whole, every movement, no sampling.

   A card is built from a family's shared steps plus whatever the movement
   adds of its own. Two movements in one family that add nothing therefore
   show a lifter exactly the same words — right when they are one lift done
   with different kit (a barbell and a dumbbell shrug), wrong when the names
   say opposite things. That is how a reverse wrist curl came to be told to
   let the weight roll to the fingertips and curl the wrists up: palms down,
   the fingers cannot open, and the joint action is the other way about.

   The family texts here are deliberately written to cover several cases at
   once ("palms up (curl) or palms down (reverse)", "hang from a bar ... or
   lie on your back"), which is why this cannot simply forbid the pattern. It
   names the pairs that need that care, and fails when a new one appears
   without it.                                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Date,Intl,Error,Map,Set,
  navigator:{languages:['en-US']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.createContext(ctx);
/* exercise-search.js comes along for exTrack/trackVolume: what a movement
   records is the catalogue's business, so the audit reads it the same way
   the app does rather than restating the rule. */
/* core/lang.js, the catalogue strings and exercise-text.js: a movement whose whole card is keyed (the T-GX 2
   batch) has its technique there, put onto EXD the way the app puts it. */
['../core/lang.js','../data/strings/exd-names.js','muscles.js','catalog.js','exercise-detail.js','exercise-text.js','exercise-search.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx));
vm.runInContext('globalThis.__o={CAT,EXD,EXF,MUS,exTrack,trackVolume};',ctx);
const {CAT,EXD,EXF,MUS,exTrack,trackVolume}=ctx.__o;

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const byId={};CAT.forEach(e=>byId[e.id]=e);

t('every movement is named once and only once',()=>{
  const seen={},dup=[];
  CAT.forEach(e=>{if(seen[e.id])dup.push(e.id);seen[e.id]=1});
  is(dup,[],'repeated ids:');
  const n={},dupN=[];
  CAT.forEach(e=>{const k=e.name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    if(n[k])dupN.push(e.name);n[k]=1});
  is(dupN,[],'two movements with the same name:');
});

t('every movement carries technique, in both languages',()=>{
  const missing=CAT.filter(e=>!EXD[e.id]).map(e=>e.name);
  is(missing,[],'no technique for:');
  const orphan=Object.keys(EXD).filter(id=>!byId[id]);
  is(orphan,[],'technique for a movement that is not in the catalogue:');
  const thin=[];
  Object.keys(EXD).forEach(id=>{
    const [fam,den,duk,sen,suk,men,muk]=EXD[id];
    if(!den||!duk)thin.push(id+' description');
    if(fam!=='none'&&!EXF[fam])thin.push(id+' unknown family '+fam);
    if(sen&&suk&&sen.length!==suk.length)thin.push(id+' setup '+sen.length+'/'+suk.length);
    if(fam==='none'){
      if(!(sen||[]).length)thin.push(id+' has no steps and no family to borrow them from');
      if(!(men||[]).length)thin.push(id+' has no mistakes of its own');
      if(men&&muk&&men.length!==muk.length)thin.push(id+' mistakes '+men.length+'/'+muk.length);
    }
  });
  is(thin,[],'incomplete:');
});

/* Movements that share a family and say nothing of their own, grouped. */
function silentGroups(){
  const g={};
  CAT.forEach(e=>{
    const d=EXD[e.id];if(!d||d[0]==='none')return;
    if((d[3]||[]).length)return;
    (g[d[0]]=g[d[0]]||[]).push(e.name);
  });
  return g;
}

t('where two movements show identical words, the shared text covers both',()=>{
  /* Opposites found inside one such group. Each is allowed only because the
     family's own steps name both cases; the test reads the steps and insists
     on it, so adding a movement to one of these families without widening
     the text fails here. */
  /* [word in the name, its opposite, the stem the steps must contain] — a
     stem because the steps are prose: a movement called "Hanging Leg Raise"
     is covered by a step that says "Hang from a bar". */
  const OPP=[['reverse','curl','palms down'],['incline','decline','decline'],
             ['prone','supine','supine'],['hanging','lying','hang'],
             ['forward','backward','backward'],['bench','parallel','bench']];
  const g=silentGroups();
  const unexplained=[];
  Object.keys(g).forEach(fam=>{
    const names=g[fam];
    if(names.length<2)return;
    const steps=(EXF[fam].en.t||[]).join(' ').toLowerCase();
    for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
      const a=names[i].toLowerCase(),b=names[j].toLowerCase();
      OPP.forEach(([x,y,stem])=>{
        if(a.includes(x)===b.includes(x))return;
        /* The steps must mention the odd one out, or a lifter doing it is
           being read instructions for the other movement. */
        if(steps.indexOf(stem)<0)
          unexplained.push(fam+': '+names[i]+' vs '+names[j]+' — the steps never mention "'+stem+'"');
      });
    }
  });
  is(unexplained,[],'two movements, one set of words, and the words fit only one of them:');
});

t('the reverse wrist curl is told the reverse movement',()=>{
  /* The case this file was written for, pinned by name so a rewrite of the
     family cannot quietly drop it again. */
  const fam=EXD['s_barbell_reverse_wrist_curl'][0];
  const en=EXF[fam].en.t.join(' ').toLowerCase();
  const uk=EXF[fam].uk.t.join(' ').toLowerCase();
  ok(/palms down/.test(en),'the English steps say what to do palms down');
  ok(/долонями вниз/.test(uk),'and the Ukrainian steps do too');
  ok(/cannot open|backs of the hands/.test(en),
     'and they say the fingers do not open, which is the part that was wrong');
});

t('a variation trains what its base trains',()=>{
  const drift=[];
  CAT.filter(e=>e.varOf).forEach(e=>{
    const b=byId[e.varOf];
    if(!b){drift.push(e.name+' is a variation of nothing');return}
    if(e.pri.slice().sort().join()!==b.pri.slice().sort().join())
      drift.push(e.name+' '+e.pri+' vs '+b.name+' '+b.pri);
  });
  is(drift,[],'a variation that is really another exercise:');
});

t('every muscle a movement claims exists',()=>{
  const bad=[];
  CAT.forEach(e=>{
    /* What is in a session but is not a lift — a warm-up, a cool-down,
       stretching, the cardio machines — has no primary muscle on purpose:
       none of it is hypertrophy work and none of it enters the week's sets
       against MEV and MRV. Its kind says so, and that is checked below. */
    if(!e.pri.length){
      if(!trackVolume(exTrack(e)))return;
      bad.push(e.name+': no primary muscle');
    }
    e.pri.concat(e.sec||[]).forEach(k=>{if(!MUS[k])bad.push(e.name+' -> '+k)});
  });
  is(bad,[],'unknown muscles:');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
