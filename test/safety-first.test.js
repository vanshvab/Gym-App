/* The safety screen before the first workout, with its version and date recorded (Ivan, 24 Dec 2026; docs/ground-rules.md 2.4).

   Expected, from the decision:
     - every way to begin a workout waits for it, and nothing at all is begun or written until the answer;
     - "Not now" begins nothing; the answer goes on with exactly what was tapped;
     - the version and the time are kept on the phone, travel to the account, and another phone of the account does not ask;
     - asked once: not at the next workout, not after a reload; asked again when the version is newer;
     - never inside a workout that is running; breathing is not a workout;
     - the words: severe pain, chest pain, dizziness, breathlessness, a doctor; none of the words the app may not use.
   The first test reads the sources: a new place that begins a workout without the guard is red.
   Through the running app and the real Worker.   node test/safety-first.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js'), H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const eq=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)};
const JS=path.join(__dirname,'..','public','js'), UI=path.join(JS,'ui');
const {FILL,ZERO,BIKE,BIKEDAY}=require('./start-plan-seed.js');

async function wire(page,W){
  await page.route('**/api/**',async route=>{
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    /* the copy is out of reach here: a sync in the background would bring back the answer each case takes away, as it should */
    if(/\/api\/state$/.test(u.pathname))return route.abort();
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), h={}; res.headers.forEach((v,k)=>{h[k]=v});
    await route.fulfill({status:res.status,headers:h,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:'anna',name:'Anna'};`;
const SHEET='#scrim [data-safety]';

(async()=>{
  await t('every place in the screens that begins a workout stands behind the one guard',()=>{
    const seen=[], bare=[];
    for(const n of fs.readdirSync(UI).filter(n=>/\.js$/.test(n)&&n!=='breath.js')){
      const src=fs.readFileSync(path.join(UI,n),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|\s)\/\/.*$/gm,'');
      for(const b of src.split(/\n(?=[A-Za-z$_])/)){
        const m=/\bST\.draft=(?!null|=)|\bsmoStart\(|\bcardio(?:Start|After)\b/.exec(b); if(!m)continue;
        const f=(/^(?:async )?function (\w+)|^const (\w+)/.exec(b)||[]).slice(1).filter(Boolean)[0]||b.slice(0,40); seen.push(f);
        const g=b.indexOf('safetyFirst('); if(g<0||g>m.index)bare.push(n+': '+f);
      }
    }
    eq(bare,[],'begins a workout with no safety screen:'); eq(seen.sort(),['beginDay','beginEmpty','cardioBegin','peakBegin','smoGo'],'the scan reads other places than it knows:');
  });

  await t('a workout begins only through those: nothing else in the app writes a draft or a running clock',()=>{
    /* domain/ holds the writers the screens call; breath.js is not a workout, app.js puts the stored draft in order at boot. */
    const KNOWN=/^(function (smoStart|smoStop|smoRunClear|breathStart|breathPause|breathGo|cardioWrite|beginDay|beginEmpty|peakBegin)\b)/, odd=[], seen=[];
    (function walk(d){for(const n of fs.readdirSync(d)){const p=path.join(d,n);if(fs.statSync(p).isDirectory()){if(!/^(strings|vendor)$/.test(n))walk(p);continue}if(!/\.js$/.test(n))continue;
      const src=fs.readFileSync(p,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|\s)\/\/.*$/gm,'');
      for(const b of src.split(/\n(?=[A-Za-z$_])/))if(/\bST\.draft\s*=(?!=|\s*null|normalizeDraft\()|\bsportRun\s*=(?!=|'')/.test(b)){const f=b.split('\n')[0].slice(0,60);seen.push(f);if(!KNOWN.test(f)||/^function (breath|smo|cardio)/.test(f)&&!/[\\/]domain[\\/]/.test(p))odd.push(n+': '+f)}
    }})(JS);
    ok(seen.length>=6,'the scan read nothing: '+seen); eq(odd,[],'begins a workout past the known functions:');
  });

  const W=await H.boot(), a=W.user('anna','Anna');
  const P=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},state:SIGNIN(a)+"ST.settings.safety=null;"});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, E=(f,x)=>pg.evaluate(f,x), here=()=>E(()=>!!document.querySelector('#scrim [data-safety]'));
  await E(()=>consentRead());
  /* Everything a start could have written, but for the answer itself and the view choices. */
  const state=()=>E(()=>JSON.stringify([ST.draft,ST.settings.sportRun||'',ST.sessions.length,ST.activities,ST.cal,ST.mesos.length,ST.onboard,ST.settings.safety]));
  const reset=()=>E(()=>{ST.draft=null;ST.settings.sportRun='';ST.settings.safety=null;if(CL().consent)CL().consent.safety=null;closeSheet();NAV=[];TAB='train';save();render()});
  const told=()=>pg.waitForFunction(()=>{const c=consentOf('safety');return!!(c&&c.granted)},null,{timeout:8000});
  const begun=()=>E(()=>[!!ST.draft,(smoRun()||{}).k||'',!!(smoRun()||{}).t1,ST.draft?ST.draft.entries.length:0]);
  const day="{const m=ST.mesos.find(x=>x.active);startDay(m.id,0,mesoWeek(m))}";
  const WAYS=[
    ['a day of the plan',day,b=>b[0]&&b[3]>0],
    ['a workout off the plan',"{const m=ST.mesos.find(x=>x.active);planOffOf(m).begin(1)}",b=>b[0]&&b[3]>0],
    ['an empty workout','planEmptyStart()',b=>b[0]&&b[3]===0],
    ['a past workout done again',"freeAgain(ST.sessions[0].id)",b=>b[0]&&b[3]>0],
    ['a treadmill, its clock',"cardioOpen({k:'treadmill'})",b=>b[1]==='run'&&!b[2],'#cd_start'],
    ['a run outdoors',"cardioOpen({k:'run'})",b=>b[1]==='run'&&!b[2],'#cd_start'],
    ['a photo of the machine at the end',"cardioOpen({k:'bike'})",b=>b[1]==='bike'&&b[2],'#cd_after'],
    ['an interval workout of the library',"cardioOpen({k:'run',put:'tpl|threshold|run|1'})",b=>!!b[1]&&!b[2],'#cd_start'],
    /* the ways that came with main on 28 Dec: one tap in today's card, the kind changed there, a workout of the library now, a cycling program's ride */
    ['the Start of Sport › Run, one tap to the start screen',"NAV=[];viewSet('sport.scope','run');setTab('train');document.getElementById('cd_entry').click()",b=>b[1]==='run'&&!b[2],'#cd_start'],
    ['the same with the kind changed on the start screen',"NAV=[];viewSet('sport.scope','run');setTab('train');document.getElementById('cd_entry').click();document.getElementById('cd_kind').click();document.querySelector('.cd-tile[data-k=\"treadmill\"]').click()",b=>b[1]==='run'&&!b[2],'#cd_start'],
    ["Start in today's card, a planned swim","if(!calList().some(x=>x.sport==='swim'&&x.date===today()))calPut({date:today()},stwFromTpl('endurance','swim'));NAV=[];viewSet('sport.scope','swim');setTab('train');document.getElementById('cd_entry').click()",b=>b[1]==='swim'&&!b[2],'#cd_start'],
    ['Start now on a workout of the library',"calWDo('tpl','endurance','now')",b=>!!b[1]&&!b[2],'#cd_start'],
    ["the ride of a cycling program in today's card","if(!stpOn('bike')){"+FILL+';'+ZERO+BIKE+BIKEDAY+"}NAV=[];viewSet('sport.scope','bike');setTab('train');document.getElementById('spdstart').click()",b=>b[1]==='bike'&&!b[2],'#cd_start'],
    ['another sport, Start',"smoGo('padel')",b=>b[1]==='padel'],
    ['a peak test',"{const m=ST.mesos.find(x=>x.active);m.peak={lifts:['s_bench_press'],weeks:4,start:addDays(today(),-25),test:today(),base:{s_bench_press:120},put:{s_bench_press:peakSlot(m,'s_bench_press',[])},reps:1,at:1};peakAnyway(today());save();go('peakTest');peakBegin()}",b=>b[0]&&b[3]>0],
    ['the first workout of a new person',"fsBegin()",b=>b[0]&&b[3]>0],
    ['the empty workout of a new person',"fsEmpty()",b=>b[0]&&b[3]===0]];
  for(const [name,js,good,btn] of WAYS){
    await t(name+' waits for the answer; "Not now" begins nothing; the answer goes on with it',async()=>{
      await reset(); const run=code=>E(code=>{eval(code)},code);
      if(btn)await run(js); const was=await state();
      if(btn)await pg.click(btn);else await run(js);
      await pg.waitForSelector(SHEET,{timeout:4000});
      if(name!=='a peak test')eq(await state(),was,'written before the answer'); eq((await begun()).slice(0,2),[false,''],'begun before the answer');
      await pg.click(SHEET+' [data-no]'); eq([await here(),...(await begun()).slice(0,2)],[false,false,''],'after "Not now"'); eq(await E(()=>ST.settings.safety),null);
      if(btn)await pg.click(btn);else await run(js);
      await pg.waitForSelector(SHEET,{timeout:4000}); await pg.click(SHEET+' [data-yes]');
      /* the account's record is waited for: arriving after the next reset, it is an answer, and the next way rightly asks nothing */
      await told(); eq(await here(),false); const b=await begun(); ok(good(b),'not what was tapped: '+JSON.stringify(b));
    });
  }
  const REC="SELECT granted,v,at FROM consents WHERE user_id=? AND kind='safety'";
  await t('the version and the time are kept on the phone and in the account; the next workout and a reload do not ask',async()=>{
    await reset(); W.DB.db.prepare("DELETE FROM consents WHERE kind='safety'").run(); const t0=Date.now();
    await E(()=>beginEmpty()); await pg.click(SHEET+' [data-yes]'); await told();
    const s=await E(()=>[ST.settings.safety,SAFETY_V]); eq(s[0].v,s[1]); ok(/^\d{4}-\d\d-\d\d$/.test(s[1])&&s[0].at>=t0&&s[0].at<=Date.now()+1000,JSON.stringify(s));
    const r=W.DB.db.prepare(REC).get(a.id); ok(r&&r.granted===1&&r.v===s[1]&&r.at>=t0,JSON.stringify(r));
    await pg.reload({waitUntil:'load'}); await pg.waitForTimeout(700);
    await E(()=>{ST.draft=null;save();NAV=[];render();beginEmpty()}); eq([await here(),(await begun())[0]],[false,true]);
  });
  await t('another phone of the same account does not ask',async()=>{
    await E(()=>{ST.draft=null;ST.settings.safety=null;CL().consent=null;save();return consentRead()});
    await E(()=>beginEmpty()); eq([await here(),(await begun())[0]],[false,true]);
  });
  await t('who keeps everything only on this phone keeps this record there too: the account is not told',async()=>{
    await reset(); W.DB.db.prepare("DELETE FROM consents WHERE kind='safety'").run();
    await E(()=>{CL().consent.sync={granted:false,at:1,v:'3'};save();beginEmpty()}); await pg.click(SHEET+' [data-yes]'); await pg.waitForTimeout(600);
    eq([await E(()=>ST.settings.safety.v===SAFETY_V),W.DB.db.prepare(REC).get(a.id)||null],[true,null]);
    await E(()=>{CL().consent.sync={granted:true,at:1,v:'3'};save();return consentRead()});
    /* with the copy on again the account is told of the answer after all: waited for, or it arrives in the next case as an answer to the new words */
    await told();
  });
  await t('new words ask again: an answer to an older version does not count',async()=>{
    await reset(); await E(()=>{ST.settings.safety={v:'2026-12-01',at:1};save();beginEmpty()}); eq([await here(),(await begun())[0]],[true,false]);
  });
  await t('never inside a workout: cardio from an open gym workout, and a second start while a clock runs',async()=>{
    await reset(); await E(()=>{ST.draft={id:'d1',date:today(),started:Date.now(),mesoId:null,week:0,entries:[{exId:'s_treadmill',sets:[{km:'',sec:'',done:false}]}]};save();cardioFromLog(0)});
    await pg.click('#cd_start'); eq([await here(),(await begun())[1]],[false,'run']);
    await E(()=>{closeSheet();ST.draft=null;save();cardioBegin('treadmill')}); eq(await here(),false);
  });
  await t('a workout already running is opened from every new Start with no question',async()=>{
    await reset(); await E(()=>{smoStart('padel');NAV=[];cardioOpen({mode:'run'})}); eq([await here(),await E(()=>NAV[NAV.length-1].screen)],[false,'srun']);
    await E(()=>{smoRunClear();ST.draft={id:'d2',date:today(),started:Date.now(),mesoId:null,week:0,entries:[]};save();NAV=[];render();beginEmpty()}); eq(await here(),false);
    await E(()=>{const m=ST.mesos.find(x=>x.active);closeSheet();startDay(m.id,0,mesoWeek(m))}); eq(await here(),false);
  });
  await t('breathing is not a workout and does not ask',async()=>{
    await reset(); await E(()=>{go('breath');brStart()}); eq([await here(),await E(()=>!!smoRun())],[false,true]);
  });
  await t('drawing the screens writes no answer',async()=>{await reset();await E(()=>{['train','food','more','stats'].forEach(x=>{TAB=x;NAV=[];render()})});eq(await E(()=>ST.settings.safety),null)});
  await t('its words, both languages: when to stop and who to ask; no promise, no cure; both answers 44 px tall',async()=>{
    const src=await E(()=>['uk','en'].map(l=>{ST.settings.lang=l;closeSheet();ST.draft=null;ST.settings.sportRun='';beginEmpty();const c=document.querySelector('#scrim [data-safety]');
      return{x:c.innerText,h:[...c.querySelectorAll('button')].map(b=>Math.round(b.getBoundingClientRect().height))}}));
    [/Сильний біль/,/біль у грудях/,/запаморочення/,/задишка/,/лікар/].forEach(r=>ok(r.test(src[0].x),'missing '+r));
    [/Severe pain/,/chest pain/,/dizziness/,/breathlessness/,/doctor/].forEach(r=>ok(r.test(src[1].x),'missing '+r));
    ok(!/безпечн|лікує|запобіга|дефіцит|реабілітац/i.test(src[0].x),src[0].x); ok(!/safe for you|treats|cures?\b|prevent|deficien|rehab|lawyer/i.test(src[1].x)&&!/[А-Яа-яІіЇїЄє]/.test(src[1].x),src[1].x);
    src.forEach(s=>ok(s.h.length===2&&s.h.every(h=>h>=44),'buttons '+s.h));
  });
  await t('no page errors',()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
