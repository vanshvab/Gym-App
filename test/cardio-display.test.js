/* The photo of a cardio machine's display (Ivan, 27 Dec): «зробити фотографію екрану з усією статистикою і все необхідне
   додати туди. Все, що воно дає», «Калорії не брати», «Не бачу можливості сфотографувати і відправити екран, якщо немає
   прямого конекту».

   1. The check of a reading (domain/cardio-display.js): units worked out by hand, nothing invented.
   2. The real Worker: a picture alone, the display's own prompt, an answer checked before it is returned.
   3. The running app: photo → figures in the form → saved, kept over a reload, never the machine's calories.
   No photo of a real display is recorded yet, so what the model itself reads is not tested here: its answers are written
   in the shape the prompt asks for.

     node test/cardio-display.test.js                                                         */
const path=require('path'), fs=require('fs');
const {checkDisplay}=require('../public/js/domain/cardio-display.js');
const {boot:worker}=require('./worker-harness.js'), {boot}=require('./probe.js');
const JPGF=path.join(__dirname,'fixtures','avatar-32.jpg'), JPG='data:image/jpeg;base64,'+fs.readFileSync(JPGF).toString('base64');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
/* A treadmill in miles: 3.1 mi = 4.989 km, 6.0 mph = 9.7 km/h, 120 ft = 37 m, a mile in 9:40 = 580 s → 360 s a km. */
const MI={kind:'display',sec:1930,dist:3.1,distUnit:'mi',kcal:434,hr:151,hrAvg:142,hrMax:163,speed:6,speedAvg:5.8,speedMax:null,speedUnit:'mph',
  pace:580,paceUnit:'mi',incline:1.5,level:null,cad:null,watts:null,wattsAvg:null,steps:4210,floors:null,elev:120,elevUnit:'ft',mets:9.8,laps:12,
  other:[{label:'Remaining',value:'0:00'},{label:'Fat <b>',value:'31 g'}]};

(async()=>{
await t('every figure is kept, in kilometres, km/h, metres and seconds',()=>{
  is(checkDisplay(MI).value,{kind:'display',sec:1930,dist:4.989,speed:9.7,speedAvg:9.3,pace:360,incline:1.5,hr:151,hrAvg:142,hrMax:163,steps:4210,elev:37,mets:9.8,laps:12,kcal:434,
    other:[{label:'Remaining',value:'0:00'},{label:'Fat b',value:'31 g'}]});
});
await t('a rower: metres and a 500 m split; what cannot be is dropped, not corrected; an unknown unit too',()=>{
  is(checkDisplay({kind:'display',sec:1200,dist:5000,distUnit:'m',pace:120,paceUnit:'500m',cad:24,wattsAvg:'203',hr:900}),
    {ok:true,value:{kind:'display',sec:1200,dist:5,pace:240,wattsAvg:203,cad:24},flags:{},dropped:['hr']});
  is(checkDisplay({kind:'display',sec:60,dist:3,distUnit:'furlong'}).value,{kind:'display',sec:60});
});
await t('a picture with no display is empty, prose is no answer',()=>{
  is(checkDisplay({kind:'display',sec:null,dist:null,other:[]}).reason,'empty'); is(checkDisplay('Sorry, too blurry').reason,'not-json'); is(checkDisplay({kind:'program'}).reason,'kind');
});

let SAY='',ASKED=[];
const W=await worker({env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'},net:async(url,init)=>{
  ASKED.push(JSON.parse(init.body));
  return new Response(JSON.stringify({content:[{type:'text',text:SAY}],stop_reason:'end_turn',usage:{input_tokens:1500,output_tokens:300}}),{status:200,headers:{'content-type':'application/json'}})}});
const me=W.user('ivan'), send=b=>W.call('POST','import/structure',b,me);
await t('the server reads the picture with the display\'s own prompt and returns the checked figures',async()=>{
  SAY='```json\n'+JSON.stringify(MI)+'\n```'; ASKED=[];
  const r=await send({kind:'display',images:[JPG]});
  is([r.status,r.data.ok,r.data.value.dist,r.data.value.sec],[200,true,4.989,1930]);
  const p=ASKED[0].messages[0].content;
  is([p[0].type,/display of a cardio machine/.test(p[1].text),/exercise catalogue|training PROGRAM/.test(p[1].text),ASKED[0].max_tokens],['image',true,false,1000]);
});
await t('only a picture is a display: with text, or without a picture, nothing is asked; no session is 401',async()=>{
  ASKED=[]; is([(await send({kind:'display',text:'32:10'})).status,(await send({kind:'display',text:'x',images:[JPG]})).status,(await W.call('POST','import/structure',{kind:'display',images:[JPG]})).status,ASKED.length],[400,400,401,0]);
});
await t('a picture of something else comes back as empty, prose as no shape',async()=>{
  SAY='{"kind":"display","sec":null}'; is((await send({kind:'display',images:[JPG+'AA==']})).data.reason,'empty');
  SAY='I cannot read this.'; is((await send({kind:'display',images:[JPG+'AAA=']})).data.reason,'shape');
});

const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-27T18:42:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
const pg=P.page, E=(f,a)=>pg.evaluate(f,a), tap=s=>pg.click(s), val=s=>pg.inputValue(s);
  const fin=async()=>{if(!await E(()=>document.getElementById('sr_stop')))await tap('#cd_pause');await tap('#sr_stop')};   // Finish stands beside a paused clock (the look of 28 Dec)
/* the network's place only: the request the app makes is recorded, the answer is what the server test above returned */
const stub=v=>E(v=>{window.__sent=[];if(!window.__api){window.__api=api}window.api=function(p,o){if(p!=='import/structure')return window.__api(p,o);window.__sent.push(o.body);
  return v.wait?new Promise(k=>{window.__go=()=>k(v.r)}):Promise.resolve(v.r)}},v);
const good={r:{ok:true,value:checkDisplay(MI).value}};
const clean=()=>E(()=>{ST.settings.sportRun='';ST.draft=null;ST.activities=[];ST.sessions=[];ST.settings.aiImport={v:true,at:1};ST.profile.sex='m';ST.profile.born=1990;delete ST.profile.bday;
  ST.profile.bw=[{date:today(),kg:84}];save();NAV=[];setTab('food')});
const later=min=>E(m=>{const r=smoRun(),d=m*60000;r.t0-=d;r.c.s0-=d;cardioWrite(r);render()},min);
const shoot=async sel=>{const [c]=await Promise.all([pg.waitForEvent('filechooser'),tap(sel||'#cd_photo')]);await c.setFiles(JPGF);await pg.waitForTimeout(400)};

await t('after the treadmill: the photo fills time, distance and average pulse, shows every figure, and the machine\'s 434 kcal are not counted',async()=>{
  await clean(); await stub(good); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_start'); await later(33); await fin(); await shoot();
  is(await E(()=>window.__sent.map(b=>[b.kind,b.images.length,/^data:image\/jpeg/.test(b.images[0]),Object.keys(b).length])),[['display',1,true,2]],'only the picture is sent');
  is([await val('#sr_min'),await val('#sr_dist'),await val('#sr_hr')],['32.2','4.989','142']);
  const txt=(await pg.textContent('#cd_disp'))+''; if(/32:10/.test(txt))throw new Error('the time stands in its field and is said again'); for(const w of ['1.5 %','163 bpm','4,210','Not counted','Read by AI'])if(txt.indexOf(w)<0)throw new Error('no '+w+' in '+txt);
  await tap('#sr_save');
  is(await E(()=>acts().map(a=>[a.type,a.dur,a.dist,a.hr,a.hrMax,a.kcal,a.disp.kcal,a.disp.incline])),[['treadmill',32.2,4.989,142,163,null,434,1.5]]);
  await E(()=>actDetail(safeId(acts()[0].id))); if(!/From the display/.test(await pg.textContent('#view')))throw new Error('the page of the run does not show the display');
});
await t('what the person typed stays; a pulse that is not an average is shown, not taken as one',async()=>{
  await clean(); await stub({r:{ok:true,value:{kind:'display',sec:1200,dist:3,hr:151}}}); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_start'); await later(21); await fin();
  await pg.fill('#sr_dist','3.3'); await shoot(); is([await val('#sr_min'),await val('#sr_dist'),await val('#sr_hr')],['20','3.3','']);
});
await t('nothing was started here: the photo alone makes the workout, and it began 32 minutes ago',async()=>{
  await clean(); await stub(good); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_after');
  await tap('#sr_save'); is(await E(()=>acts().length),0,'saved with no time'); await shoot(); await tap('#sr_save');
  is(await E(()=>{const a=acts()[0],n=new Date();const s=new Date(a.date+'T'+a.t+':00');return[a.dur,Math.abs((n-s)/60000-32)<=2]}),[32.2,true]);
});
await t('the page is reloaded with the form open: the figures of the photo are still there',async()=>{
  await clean(); await stub(good); await E(()=>cardioOpen({k:'row'})); await tap('#cd_after'); await shoot(); await pg.waitForTimeout(400);
  await pg.reload({waitUntil:'load'}); await pg.waitForTimeout(700);
  /* the offer to go on names the machine: it used to print the code of a function («function(){return t('smode.timer')}») */
  await E(()=>{NAV=[];setTab('food');uiFormResumeAsk()}); const ask=await E(()=>SHEET?document.querySelector('#scrim').textContent:''), name=await E(()=>cardioName('row'));
  if(ask.indexOf(name)<0||/function|=>/.test(ask))throw new Error('the offer to go on says: '+ask);
  is(await E(()=>Object.keys(FORM_DEFS).filter(k=>typeof FORM_DEFS[k].title!=='string')),[],'a form has no name in words');
  await E(()=>{if(SHEET)closeSheet();NAV=[];openRun()}); await pg.waitForTimeout(300);
  is([await val('#sr_min'),await val('#sr_dist'),await E(()=>cardioDisp()&&cardioDisp().steps)],['32.2','4.989',4210]);
});
await t('the photo is still being read when the person looks at Food: the figures wait in the form',async()=>{
  await clean(); await stub({wait:1,r:good.r}); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_after'); await shoot();
  if(!/Reading the display/.test(await pg.textContent('#cd_disp')))throw new Error('no wait is shown');
  await E(()=>{NAV=[];setTab('food');window.__go()}); await pg.waitForTimeout(200); await E(()=>openRun()); await pg.waitForTimeout(200); is(await val('#sr_min'),'32.2');
});
await t('in the gym workout the figures go into the treadmill\'s own set',async()=>{
  await clean(); await stub(good); await E(()=>{ST.draft={id:'d1',date:today(),started:Date.now()-3000000,mesoId:null,week:0,entries:[{exId:'s_treadmill',sets:[{km:'',sec:'',done:false}]}]};save();openLog()});
  await tap('#cd_log_0'); await tap('#cd_after'); await shoot(); await tap('#sr_save');
  is(await E(()=>{const s=ST.draft.entries[0].sets[0];return[s.km,s.sec,s.hr,s.disp.incline,s.done,acts().length]}),[4.989,1930,142,1.5,true,0]);
});
await t('a photo that could not be read says why, and the figures can be typed',async()=>{
  await clean(); await stub({r:{off:true,reason:'empty'}}); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_after'); await shoot();
  if(!/No figures found/.test(await pg.textContent('#cd_disp')))throw new Error(await pg.textContent('#cd_disp'));
  await pg.fill('#sr_min','12'); await tap('#sr_save'); is(await E(()=>acts().map(a=>[a.dur,a.disp])),[[12,null]]);
});
await t('without the person\'s yes nothing is sent: the question comes first',async()=>{
  await clean(); await stub(good); await E(()=>{ST.settings.aiImport={v:false,at:2};save();cardioOpen({k:'treadmill'})}); await tap('#cd_after'); await tap('#cd_photo');
  is(await E(()=>[/AI/.test(document.querySelector('#scrim').textContent),window.__sent.length]),[true,0]); await E(()=>closeSheet());
});
await t('no photo where there is no display: outdoors, the pool, a rope',async()=>{
  const seen=[]; for(const k of ['run','ride','pool','openwater','jumprope','treadmill']){await clean(); await E(k=>cardioOpen({k:k}),k); const a=await E(()=>!!document.getElementById('cd_after')); await tap('#cd_start'); await later(5); if(!await E(()=>!!document.getElementById('sr_stop')))await tap('#cd_pause'); await fin();   // with laps on the screen Finish comes once it stands still
        seen.push([k,a,await E(()=>!!document.getElementById('cd_photo'))])}
  is(seen,[['run',false,false],['ride',false,false],['pool',false,false],['openwater',false,false],['jumprope',false,false],['treadmill',true,true]]);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
