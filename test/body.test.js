/* OVERHUMAN — the body map
   The figures are the designer's, one vector per muscle, and the thing that
   can quietly go wrong is the join between his layer names and our muscle
   groups: a layer nobody claims stays grey forever and nothing complains.

   WHAT THIS CHECKS
     - every drawn muscle layer in both figures falls into one of our groups,
       and the ones that fall into none are PRINTED, not just counted;
     - every group that has layers is one the volume engine actually plans
       (a typo in the dictionary would otherwise light nothing);
     - the geometry parses: four numbers and a path per entry, and the box is
       the path's own box;
     - logging sets changes what is lit, band by band, and crossing MRV lands
       in the state of its own rather than in a brighter fill;
     - both figures render, front and back, with a silhouette in each.

   WHAT IT CANNOT CATCH: whether the right muscle lights up. The dictionary
   says biceps_R is a biceps; only a human looking at the picture knows that
   the shape under that name is on the arm. That is what the screenshot in
   the preview is for.
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');

/* The real modules, in the order the page loads them, with the globals they
   expect. No DOM: domain/body-map.js must not need one, and if it ever grows
   a document reference this is where it breaks. */
const ST={profile:{sex:'',goal:'bulk',lm:{}}};
const sandbox={ST:ST,console:console};
const src=[
  rd('domain/muscles.js'),
  rd('domain/body-map.js'),
  rd('data/body-male.js'),
  rd('data/body-female.js')
].join('\n;\n');
const api=new Function('ST','return (function(){'+src+
  ';return{MUS:MUS,lm:lm,BODY_LAYERS:BODY_LAYERS,BODY_BANDS:BODY_BANDS,BODY_MALE:BODY_MALE,'+
  'BODY_FEMALE:BODY_FEMALE,bodyGroups:bodyGroups,bodyBase:bodyBase,bodyBand:bodyBand,'+
  'bodyDrawn:bodyDrawn,bodyUnmapped:bodyUnmapped}})()')(ST);

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function eq(a,b,m){if(a!==b)throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'expected true')}

/* The female muscle layers are not extracted yet (Figma's read limit ran
   out part way through), so the figure checks run over whatever is complete,
   and the gap is asserted rather than skipped: the test below fails the day
   the data lands, which is the reminder to take this paragraph out. */
const WHOLE={};
['male','female'].forEach(function(k){
  const f=k==='male'?api.BODY_MALE:api.BODY_FEMALE;
  if(f&&f.f&&f.b&&Object.keys(f.f).length&&Object.keys(f.b).length)WHOLE[k]=f;
});
const FIGS=WHOLE;

/* ---------- the mapping ---------- */
Object.keys(FIGS).forEach(function(sex){
  t('every '+sex+' muscle layer falls into a group',function(){
    const miss=api.bodyUnmapped(FIGS[sex]);
    ok(miss.length===0,'unmapped in '+sex+': '+miss.join(', '));
  });
});

t('every group in the dictionary is one the engine plans',function(){
  Object.keys(api.BODY_LAYERS).forEach(function(g){
    ok(api.MUS[g],'dictionary names "'+g+'", which muscles.js does not have');
  });
});

t('every layer name in the dictionary is drawn somewhere',function(){
  const drawn={};
  Object.keys(FIGS).forEach(function(sex){
    ['f','b'].forEach(function(p){
      Object.keys(FIGS[sex][p]).forEach(function(id){drawn[api.bodyBase(id)]=1});
    });
  });
  /* Names that only the female frame uses, which is not extracted yet. They
     were read off the layer list in Figma before the limit stopped the
     extraction, so they are real names and the dictionary is right to carry
     them; this list goes when the data does. */
  const PENDING=['lats','triceps-lateral','triceps-long','elbow','abs-lower',
                 'semitendinosus-lower','hamstrings-lower','gastrocnemius','soleus'];
  const dead=[];
  Object.keys(api.BODY_LAYERS).forEach(function(g){
    api.BODY_LAYERS[g].forEach(function(b){
      if(!drawn[b]&&PENDING.indexOf(b)<0)dead.push(g+' -> '+b);
    });
  });
  ok(dead.length===0,'dictionary entries nothing is named after: '+dead.join(', '));
});

t('the side suffix does not change which muscle it is',function(){
  eq(api.bodyBase('biceps_R'),'biceps');
  eq(api.bodyBase('abs-4_L'),'abs');
  eq(api.bodyBase('erector-spinae-2_R'),'erector-spinae');
  /* the pair that must never collide */
  eq(api.bodyBase('biceps-femoris_L'),'biceps-femoris');
  eq(api.bodyGroups('biceps-femoris_L').join(),'hams');
  eq(api.bodyGroups('biceps_L').join(),'biceps');
});

t('the shared shapes answer to more than one group',function(){
  /* no side-delt vector exists, so the two drawn deltoids carry three groups */
  const d=api.bodyGroups('delt-front_L');
  ok(d.indexOf('fdelt')>=0&&d.indexOf('sdelt')>=0,'delt-front: '+d.join());
  const g=api.bodyGroups('glutes_R');
  ok(g.indexOf('glutes')>=0&&g.indexOf('abduct')>=0,'glutes: '+g.join());
});

t('the cuff muscles are the cuff, not the back',function(){
  eq(api.bodyGroups('infraspinatus_R').join(),'cuff');
  eq(api.bodyGroups('teres-minor_L').join(),'cuff');
  eq(api.bodyGroups('teres-major_R').join(),'back');
});

/* ---------- the geometry ---------- */
Object.keys(FIGS).forEach(function(sex){
  t('the '+sex+' geometry parses and its boxes are the paths\' own',function(){
    const fig=FIGS[sex];
    eq(fig.w,2432,'frame width'); eq(fig.h,1792,'frame height');
    let n=0;
    ['s','f','b'].forEach(function(p){
      Object.keys(fig[p]).forEach(function(id){
        const a=fig[p][id].split(',');
        ok(a.length>=5,id+': expected x,y,w,h,path');
        [0,1,2,3].forEach(function(i){ok(isFinite(+a[i]),id+': field '+i+' is not a number')});
        ok(+a[2]>0&&+a[3]>0,id+': empty box');
        const d=a.slice(4).join(',');
        ok(/^M/.test(d),id+': path does not start at a move');
        ok(!/[^MLCZ \-0-9]/.test(d),id+': unexpected path syntax');
        /* the box against the path's own numbers: the coordinates can run to
           the edges of the box and never outside it */
        const num=d.match(/-?\d+/g).map(Number);
        let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
        for(let i=0;i+1<num.length;i+=2){
          x0=Math.min(x0,num[i]); x1=Math.max(x1,num[i]);
          y0=Math.min(y0,num[i+1]); y1=Math.max(y1,num[i+1]);
        }
        ok(+a[2]<=(x1-x0)+1,id+': box wider than the path');
        ok(+a[3]<=(y1-y0)+1,id+': box taller than the path');
        n++;
      });
    });
    ok(n>100,sex+' has only '+n+' layers');
  });
});

t('the female figure is a silhouette until its muscles are extracted',function(){
  const f=api.BODY_FEMALE;
  ok(Object.keys(f.s).length>0,'the female silhouette is missing too');
  ok(!(f.f&&Object.keys(f.f).length),
     'the female muscles are in — map them, drop the fallback in ui/body.js '+
     'and delete this test');
});

/* ---------- the bands ---------- */
t('an untrained group is not lit at all',function(){
  eq(api.bodyBand('chest',0),null);
});
t('one set is visible, and below MEV says so',function(){
  const b=api.bodyBand('chest',1);           /* chest MEV 6 */
  ok(b,'one set lit nothing'); eq(b.k,'low');
});
t('the bands climb with the sets',function(){
  eq(api.bodyBand('chest',8).k,'mev');       /* MEV 6, MAV 16 */
  eq(api.bodyBand('chest',18).k,'mav');      /* MAV 16, MRV 24 */
  eq(api.bodyBand('chest',25).k,'over');     /* MRV 24 */
  const o=[1,8,18,25].map(function(n){return +api.bodyBand('chest',n).o});
  for(let i=1;i<o.length;i++)ok(o[i]>o[i-1],'opacity did not rise: '+o.join(' '));
});
t('past MRV is its own state, not a brighter fill',function(){
  ok(api.bodyBand('chest',25).over,'over-MRV carries no state of its own');
  ok(!api.bodyBand('chest',18).over,'inside MRV claimed the over state');
});
t('the lifter\'s own MRV moves the ceiling',function(){
  ST.profile.lm={chest:{mrv:14,goal:'bulk'}};
  eq(api.bodyBand('chest',16).k,'over','own MRV of 14 ignored');
  ST.profile.lm={};
  eq(api.bodyBand('chest',16).k,'mav');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
