/* OVERHUMAN — commands by voice: a set said in the gym is in the logger, «пауза» said on a ride pauses it
   (domain/voice-cmd.js, ui/voice-cmd.js, worker/voice.js kind).
   Ivan, 29 Dec 2026: «Роби все одночасно» — of the gaps left, among them logging a set and commanding a recording by voice.

   Part one reads sentences the way Whisper writes them back (digits or words, «82,5», «100x8», punctuation): what each
   one means is worked out by hand from how lifters say a set — weight «на» reps, «у запасі» is RIR, RPE 8 = RIR 2 on the
   RIR-based RPE scale (Zourdos et al. 2016, RPE = 10 − RIR).
   Part two is the running app with its own microphone chain over a real audio stream (test/mic-mock.js), the real Worker
   behind it and env.AI in place of Whisper: what it "writes" is net.said.
     node test/voice-cmd.test.js   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const C={console};vm.createContext(C);
['data/voice-words.js','domain/voice-cmd.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),C,{filename:f}));
const gym=(s,l,x)=>JSON.parse(JSON.stringify(vm.runInContext('vcmdGym',C)(s,l,x)));
const sport=(s,l)=>JSON.parse(JSON.stringify(vm.runInContext('vcmdSport',C)(s,l)));
const sorted=o=>o&&Object.keys(o).sort().reduce((a,k)=>(a[k]=o[k],a),{});

(async()=>{
  await t('a set in Ukrainian, in words and in digits, the way Whisper writes it',async()=>{
    for(const [s,w] of [
      ['Сто на вісім.',{w:100,reps:8}],
      ["Сто двадцять п'ять кілограм на шість повторів",{w:125,reps:6}],
      ['Вісімдесят два з половиною на вісім, два в запасі.',{w:82.5,reps:8,rir:2}],
      ['82,5 кг 8 разів',{w:82.5,reps:8}],
      ['100x8',{w:100,reps:8}],
      ['100 на 8 RIR 2',{w:100,reps:8,rir:2}],
      ['Десять повторів.',{reps:10}],
      ['Два в запасі.',{rir:2}],
      ['RPE 8',{rir:2}],
      ['Шість, до відмови.',{reps:6,rir:0}],
      ['Готово.',{cmd:'done'}],
      ['Скасуй.',{cmd:'undo'}],
      ['Додай ще один підхід.',{cmd:'addSet'}],
    ])is(sorted(gym(s,'uk')),sorted(w),s);
  });
  await t('«вісім по сто» and «дванадцять по десять»: the set before tells weight from reps',async()=>{
    is(sorted(gym('Вісім по сто','uk',{ref:{w:95,reps:8}})),{reps:8,w:100});
    is(sorted(gym('Дванадцять по десять','uk',{ref:{w:12,reps:10}})),{reps:10,w:12});
    is(sorted(gym('Дванадцять по десять','uk',{ref:{w:10,reps:12}})),{reps:12,w:10});
    /* one number: the closer of the two; an exercise of reps alone takes reps */
    is(gym('Дев\'ять','uk',{ref:{w:60,reps:10}}),{reps:9});is(gym('Шістдесят','uk',{ref:{w:60,reps:10}}),{w:60});
    is(gym('15','uk',{track:'reps'}),{reps:15});
  });
  await t('English and Norwegian',async()=>{
    is(sorted(gym('A hundred and twenty five for eight.','en')),{reps:8,w:125});
    is(sorted(gym('Eight reps at 100.','en')),{reps:8,w:100});
    is(sorted(gym('Twenty two and a half kilos for ten, two in reserve.','en')),{reps:10,rir:2,w:22.5});
    is(sorted(gym('60 kilos, 12 reps','en')),{reps:12,w:60});
    is(sorted(gym('Hundre på åtte.','no')),{reps:8,w:100});
  });
  await t('what is no set is nothing, and a number out of reach is not taken',async()=>{
    is(gym('Привіт, як справи','uk'),null);is(gym('','uk'),null);
    is(gym('Тисяча п\'ятсот повторів','uk'),null);
    is(gym('500 на 8','uk'),{w:500,reps:8});
  });
  await t('while recording: the command, «стоп» only pauses, and talk is nothing',async()=>{
    for(const [s,c] of [['Пауза.','pause'],['Стоп!','pause'],['Поїхали.','go'],['Продовжуй','go'],['Коло.','lap'],['Наступний крок','next'],['Назад','prev'],
      ['Фініш.','finish'],['Скільки я проїхав?','status'],['Lap.','lap'],['Resume','go'],['Pause the ride','pause'],['Neste','next'],['Runde','lap']])
      is(sport(s,/[a-z]/i.test(s)&&!/^(Neste|Runde)$/.test(s)?'en':/^(Neste|Runde)$/.test(s)?'no':'uk'),{cmd:c},s);
    is(sport('Гарна погода сьогодні','uk'),null);
  });

  /* ---------- the running app ---------- */
  const {boot}=require('./probe.js'), H=require('./worker-harness.js'), MOCK=require('./mic-mock.js');
  const net={said:''}, heard=[], bodies=[];
  const W=await H.boot({net:async()=>{throw new Error('network unavailable in tests')},env:{VOICE_ON:'1',VOICE_DAY:'99',AI:{run:async(m,a)=>{heard.push(a);return{text:net.said}}}}});
  const a=W.user('anna','Anna'); await W.call('POST','consents',{kind:'ai.voice',granted:true,v:'2'},a);
  const SIGNIN=`CL().token=${JSON.stringify(a.token)};CL().user={id:${JSON.stringify(a.id)},handle:'anna',name:'anna'};`;
  const P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-29T09:00:00',state:SIGNIN,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},
    wire:async page=>{await page.addInitScript(MOCK);
      await page.route('**/api/**',async route=>{
        const q=route.request(),u=new URL(q.url()),init={method:q.method(),headers:q.headers()},b=q.postData();
        if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
        if(/\/ai\/voice/.test(u.pathname))bodies.push(JSON.parse(b));
        const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)),hdr={};res.headers.forEach((v,k)=>{hdr[k]=v});
        await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
      })}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
  const p=P.page, E=(f,x)=>p.evaluate(f,x); p.setDefaultTimeout(20000);
  await E(()=>{seenSet('voice',1);aiFeatSet('voice',true)});
  const say=async(sel,text)=>{net.said=text;await E(()=>{window.__mic={quiet:.2,talk:.8}});await p.tap(sel);
    await p.waitForFunction(()=>{const s=document.querySelector('#vc_sheet');return s&&/done|err/.test(s.dataset.on)});
    return E(()=>[document.querySelector('#vc_sheet').dataset.on,(document.querySelector('.vcsay b')||{}).textContent||'']);};

  await t('the switch off on the server: no microphone in the logger',async()=>{
    await E(()=>{seenSet('voice',null);ST.draft={id:'v1',date:today(),started:Date.now()-600000,mesoId:null,week:0,entries:[
      {exId:'s_bench_press',sets:[{w:80,reps:8,done:true},{w:'',reps:'',done:false},{w:'',reps:'',done:false}]},{exId:'s_pull_up',sets:[{w:'',reps:'',done:false}]}]};save();openLog()});
    await p.waitForSelector('.logbar');ok(!(await p.$('#vc_mic_gym')),'a microphone with voice off');
    await E(()=>{seenSet('voice',1);render()});await p.waitForSelector('#vc_mic_gym');
  });
  await t('«сто на вісім, два в запасі»: the next set of the bench holds 100 × 8, RIR 2, ticked, and the rest runs',async()=>{
    const r=await say('#vc_mic_gym','Сто на вісім, два в запасі.');
    is(r[0],'done');ok(/100/.test(r[1])&&/8/.test(r[1]),r[1]);
    is(await E(()=>{const s=ST.draft.entries[0].sets[1];return[s.w,s.reps,s.rir,s.done,!!ST.draft.rest]}),[100,8,2,true,true]);
    is(bodies.at(-1).kind,'gym');ok(/повторів/.test(heard.at(-1).initial_prompt),'the gym words as the hint');
  });
  await t('«скасуй» takes that set back, and nothing else',async()=>{
    is((await say('#vc_mic_gym','Скасуй.'))[0],'done');
    is(await E(()=>ST.draft.entries[0].sets.map(s=>s.done)),[true,false,false]);
  });
  await t('talk that is no set changes nothing and says how to say one',async()=>{
    const before=await E(()=>JSON.stringify(ST.draft.entries));
    const r=await say('#vc_mic_gym','Привіт, як справи');is(r[0],'err');is(r[1],await E(()=>t('vcmd.notGym')));
    is(await E(()=>JSON.stringify(ST.draft.entries)),before);ok(await p.$('#vc_again'));
  });
  await t('the bike records: «пауза» pauses it, «поїхали» goes on, «коло» marks a lap',async()=>{
    await E(()=>{closeSheet();ST.draft=null;save();cardioStart('bike',{});NAV=[];go('srun')});
    await p.waitForSelector('#vc_mic_sport');
    is((await say('#vc_mic_sport','Пауза.'))[0],'done');ok(await E(()=>!!smoRun().tp),'not paused');
    is(bodies.at(-1).kind,'sport');
    await p.waitForSelector('#vc_sheet',{state:'detached'});
    is((await say('#vc_mic_sport','Поїхали!'))[0],'done');ok(await E(()=>!smoRun().tp),'still paused');
    await p.waitForSelector('#vc_sheet',{state:'detached'});
    const n=await E(()=>(smoRun().c.laps||[]).length);await p.waitForTimeout(1100);
    is((await say('#vc_mic_sport','Коло.'))[0],'done');is(await E(()=>(smoRun().c.laps||[]).length),n+1,'laps');
  });
  await t('«фініш» never ends it by itself: it pauses and asks; «Продовжити запис» goes on',async()=>{
    await p.waitForSelector('#vc_sheet',{state:'detached'});
    const fin=async()=>{net.said='Фініш.';await E(()=>{window.__mic={quiet:.2,talk:.8}});await p.tap('#vc_mic_sport');await p.waitForSelector('#vc_fin')};
    await fin();ok(await E(()=>!!smoRun().tp&&!smoRun().t1),'paused, not finished');
    await p.tap('#vc_finno');ok(await E(()=>!smoRun().tp&&!smoRun().t1),'it did not go on');
    await fin();await p.tap('#vc_finyes');
    ok(await E(()=>!!smoRun().t1),'not finished after the yes');
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
