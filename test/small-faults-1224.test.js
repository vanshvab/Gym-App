/* OVERHUMAN — small things nine walks through the app found on 24 December: one workout with two volumes, English names
   in the Ukrainian list of changes, a product typed in and lost at a restart, a notice lying over the keypad's last row,
   a heading that ended in a dot, «1 сетів» and «енергію».

     node test/small-faults-1224.test.js                                     */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e&&e.message));fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'uk',seed:'none',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const p=P.page;
  await t('one workout had two volumes: the first-workout screen counted a pair of dumbbells twice, the summary once',async()=>{
    /* 10 × 20 kg on the dumbbells and 5 × 100 kg on the bar: 200 + 500 = 700, a pair kept as the weight of one */
    const r=await p.evaluate(()=>{const db=allEx().find(e=>e.name==='Dumbbell Bench Press'),bb=allEx().find(e=>e.name==='Bench Press');
      const s={id:'v1',date:today(),dayName:'A',entries:[{exId:db.id,sets:[{w:20,reps:10,done:true,rir:2}]},{exId:bb.id,sets:[{w:100,reps:5,done:true,rir:2}]}]};
      ST.sessions=[s];const d=document.createElement('div');d.innerHTML=viewFsDone('v1');return{done:[...d.querySelectorAll('.fs-stats b')].map(x=>x.textContent.replace(/\s/g,'')),sum:sessionStats(s).vol}});
    is(r.done[2],'700');is(r.sum,700)});
  await t('the list of changes named movements in English inside Ukrainian',async()=>{
    is(await p.evaluate(()=>{const e=allEx().find(x=>x.name==='Hack Squat');return changeText({t:'sets',exId:e.id,from:2,to:1})===EXN[e.id][0]+' — сетів: 2 → 1'&&/[а-яіїє]/i.test(EXN[e.id][0])}),true)});
  await t('«Розминка ·» with nothing after the dot',async()=>{
    const r=await p.evaluate(()=>{ST.draft={id:'d',date:today(),dayName:'',entries:[]};const o=[];wadvSheet();o.push(document.querySelector('#scrim h3').textContent);ST.draft.name='Верх';wadvSheet();o.push(document.querySelector('#scrim h3').textContent);closeSheet();ST.draft=null;return o});
    is(/·\s*$/.test(r[0]),false,r[0]);is(/ · Верх$/.test(r[1]),true,r[1])});
  await t('«1 сетів» and «2000 МО · енергію»',async()=>{
    is(await p.evaluate(()=>[1,3,5].map(n=>t('train.unrated',{n})).concat(suppOnName('energy'))),['без RIR: 1 сет','без RIR: 3 сети','без RIR: 5 сетів','енергія'])});
  await t('a notice lay over the keypad’s last row',async()=>{
    const r=await p.evaluate(()=>{const k=document.createElement('div');k.id='kpad';k.style.cssText='position:fixed;left:0;right:0;bottom:0;height:260px';document.body.appendChild(k);
      toast('x',{kind:'event'});const i=document.getElementById('island');i.style.animation='none';const g=k.getBoundingClientRect().top-i.getBoundingClientRect().bottom;k.remove();i.remove();return g});
    is(r>=0&&r<=20,true,'gap '+r)});
  await t('a product typed in was lost when the phone restarted the app',async()=>{
    await p.evaluate(()=>newFoodSheet());await p.fill('#nf_n','Сир домашній');await p.evaluate(()=>{const k=document.getElementById('nf_k');k.value='120';k.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(400);
    await p.reload({waitUntil:'load'});await p.waitForTimeout(900);
    const back=()=>p.evaluate(()=>{newFoodSheet();return[document.getElementById('nf_n').value,document.getElementById('nf_k').value]});
    is(await back(),['Сир домашній','120'],'opened again:');
    /* a form filled from a label keeps the label's numbers */
    is(await p.evaluate(()=>{newFoodSheet({name:'З етикетки',src:'label',per:{kcal:50,p:1,c:2,f:3}});return[document.getElementById('nf_n').value,document.getElementById('nf_k').value]}),['З етикетки','50'],'read off a label:');
    await back();await p.evaluate(()=>saveNewFood());await p.waitForTimeout(300);
    is(await p.evaluate(()=>(ST.food.custom||[]).map(f=>f.name+':'+f.per.kcal)),['Сир домашній:120'],'saved:');
    is(await back(),['',''],'after it is saved the form is empty:')});
  await t('no errors',()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
