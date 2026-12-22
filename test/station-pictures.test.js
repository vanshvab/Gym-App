/* OVERHUMAN — every thing a gym or a home can have has its picture, in both themes (domain/stations.js, stationPic and
   eqFilterPic in ui/muscle-icon.js; 🏋 training zone).

   Ivan, 22 Dec, of the sheet of all 69: «Да, публікуємо всі». What a person sees: a picture before each name where the
   place to train is described, and in the equipment filter of the exercise list; dark cut-outs on the dark theme, the
   light ones on the light theme, never both and never a broken image.

     node test/station-pictures.test.js
*/
const fs=require('fs'), path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))};
const DIR=path.join(__dirname,'../public/img/eq/gym');

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const p=P.page;
  try{
    const ids=(await p.evaluate(()=>STATIONS.map(s=>s.id))).concat(['plate','bodyweight','mat','chair','towel','backpack']);
    await t('the folder holds a dark and a light picture of every station and of the six things beside them, and nothing else; each is 160 x 160, see-through, under 16 KB, and says it is AI-made',()=>{
      eq(fs.readdirSync(DIR).sort(),[].concat.apply([],ids.map(k=>[k+'.webp',k+'-l.webp'])).sort());
      fs.readdirSync(DIR).forEach(f=>{const b=fs.readFileSync(path.join(DIR,f));
        if(b.toString('latin1',8,16)!=='WEBPVP8X')throw new Error(f+' is not an extended WebP');
        if(b.readUIntLE(24,3)+1!==160||b.readUIntLE(27,3)+1!==160)throw new Error(f+' is not 160 x 160');
        if(!(b[20]&16))throw new Error(f+' is not see-through');
        if(b.length>=16384)throw new Error(f+' is '+b.length+' bytes');
        if(!b.includes('trainedAlgorithmicMedia'))throw new Error(f+' does not say what it is')});
    });
    /* the picture shown in each tile of `sel`: its address, whether it has arrived */
    const shown=sel=>p.evaluate(async s=>{const out=[];
      for(const x of document.querySelectorAll(s)){const v=[...x.querySelectorAll('img')].filter(m=>getComputedStyle(m).display!=='none');
        x.scrollIntoView();for(let i=0;i<150&&v[0]&&!(v[0].complete&&v[0].naturalWidth);i++)await new Promise(r=>setTimeout(r,20));
        out.push([v.length,v[0]&&v[0].getAttribute('src').split('/').pop(),!!(v[0]&&v[0].naturalWidth===160)])}
      return out},sel);
    for(const th of ['dark','light']){
      const end=th==='light'?'-l.webp':'.webp';
      await p.evaluate(h=>{ST.settings.theme=h;applyTheme();NAV=[{screen:'exList',params:{}}];render();fltOpen(Object.keys(FLT)[0],'eq')},th);
      await t(th+': the equipment filter shows the things themselves',async()=>{
        eq(await shown('.fltpane[data-p="0"] .stpic'),['rack','fixedbar','chestpress','bodyweight','bands','medball'].map(k=>[1,k+end,true]));
        eq(await p.evaluate(()=>document.querySelectorAll('.fltpane[data-p="0"] .fltfig>svg').length),0,'drawings left:');
      });
      await p.evaluate(()=>fltTile('machine'));
      await t(th+': the parts of Machines are three different pictures under All',async()=>{
        eq(await shown('.fltpane[data-p="1"] .stpic'),['chestpress','chestpress','cable','smith'].map(k=>[1,k+end,true]));
      });
      await p.evaluate(()=>fltTile('free'));
      await t(th+': the parts of Free weights, the loose plate too',async()=>{
        eq(await shown('.fltpane[data-p="1"] .stpic'),['fixedbar','barbell','dumbbell','kettlebell','plate'].map(k=>[1,k+end,true]));
      });
      await p.evaluate(()=>{closeSheet();ST.settings.obNew=true;ST.onboard={done:false,auth:false,imp:false,sports:['strength']};
        ST.profile.gym={place:'home',have:['bands']};viewSet('obn.fold','have-small');NAV=[];render();obnGo('place',1)});
      /* the small kit offered at home, in the order of STATIONS: the common ones and the three marked for home */
      await t(th+': at home every small thing has its picture beside its name',async()=>{
        eq(await shown('.obn-pick .stpic'),['bands','trx','rings','abwheel','ball','medball','foamroller','dipbelt','vest','parallettes'].map(k=>[1,k+end,true]));
      });
      await p.evaluate(()=>{ST.settings.obNew=false;ST.onboard={done:true,auth:true};NAV=[];render()});
    }
    await t('a picture that does not arrive takes its tile away, not the row',async()=>{
      const r=await p.evaluate(async()=>{const d=document.createElement('div');d.innerHTML=stationPic('no-such')+'<b>x</b>';document.getElementById('view').prepend(d);d.scrollIntoView();
        for(let i=0;i<150&&d.querySelector('.stpic');i++)await new Promise(r=>setTimeout(r,20));const o=[!!d.querySelector('.stpic'),d.textContent];d.remove();return o});
      eq(r,[false,'x']);
    });
    await t('no error on the page',()=>eq(P.errors.filter(e=>!/404|no-such/.test(e)),[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
