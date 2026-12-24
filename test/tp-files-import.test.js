/* OVERHUMAN — what a person takes out of TrainingPeaks, brought in through More › Import

   Ivan, 24 Dec: «історія тренувань (.FIT, .TCX, .GPX, архіви, CSV підсумків) і плани (.ZWO, .FIT, .ERG, .MRC)… Повтори з
   Garmin не мають подвоюватись». Through the running app and its own file picker: a zip with a table and a ride file in it, planned
   workouts of four formats at once, a real reload, the calendar that offers them, and the undo.

     node test/tp-files-import.test.js            SHOT=/path/prefix also saves the screens */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot,must}=require('./probe.js');
const FX=path.join(__dirname,'fixtures'), plan=f=>fs.readFileSync(path.join(FX,'plans',f)), ride=f=>zlib.gunzipSync(fs.readFileSync(path.join(FX,'rides',f)));
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+'\n  got  '+JSON.stringify(got)+'\n  want '+JSON.stringify(want))}};
const file=(n,b)=>({name:n,mimeType:'application/octet-stream',buffer:b});
const plans=['long.zwo','criterium.erg','criterium.mrc','base.mrc','sst.fit','race-warmup.zwo'].map(n=>file(n,plan(n)));

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,seed:'none',state:"ST.profile.bday='1990-01-01';"}); if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, shot=async n=>{if(!process.env.SHOT)return;await p.waitForTimeout(900);await p.screenshot({path:process.env.SHOT+'-'+n+'-'+lang+'.png'})};
    const pick=async files=>{await p.evaluate(()=>importFilesSheet());await p.setInputFiles('#imp_f',files);await p.waitForFunction(()=>IMP&&IMP.plan,null,{timeout:20000})};
    const go=async sel=>{await p.evaluate(()=>importGo());await p.waitForSelector(sel)};
    const text=sel=>p.evaluate(s=>document.querySelector(s).innerText,sel), cyr=s=>/[А-Яа-яЇїІіЄєҐґ]/.test(s);

    /* ---------- planned workouts ---------- */
    await pick(plans.concat(file('run.zwo',Buffer.from(plan('long.zwo').toString().replace('>bike<','>run<')))));
    is(await a.value("[document.querySelectorAll('#imp_plans').length,IMP.plan.files[0].n]"),[1,{plans:5,same:1,bad:1}],lang+': six files are one card; the .ERG and the .MRC of one workout are one; a running .ZWO is refused');
    is(await a.value("stwList().length"),0,lang+': nothing is written before the yes');
    const c=await text('#imp_plans'); must(c.length>80,'the card should say something');
    is([/60km SST \+ VO2/.test(c),/run\.zwo/.test(c)],[true,true],lang+': the card names the workouts and the file it does not take');
    is(cyr(c),lang==='uk',lang+': the card is in one language');
    await shot('plans');
    await go('#imp_plans_done'); await shot('plans-done');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    const names=['60km SST + VO2','Criterium - ergdb','Race Warmup','Sample'];
    is(await a.value("stwList().map(w=>w.name).filter(n=>"+JSON.stringify(names)+".includes(n)).sort()"),names,lang+': saved among the person\'s own workouts, still there after the app is reopened');
    is(await a.value("stwList().length"),5,lang+': five of them');
    is(await a.value("(function(){go('calAdd',{date:today()});calAddSport('bike');render();const x=document.querySelector('.cal-tpls')&&document.querySelector('main').innerText;back();return!!x&&x.includes('60km SST + VO2')})()"),true,lang+': the calendar offers them when a workout is planned');
    is(await a.value("(function(){const w=stwList().find(x=>x.name==='Sample'),r=wofZwo(w);return[/<IntervalsT Repeat=\"3\"/.test(r.text),wrdKey(wrdZwo(r.text).w)===wrdKey(w)]})()"),[true,true],lang+': and it goes out again as a .ZWO, the same workout');
    /* ground rules 2.1: a new way to start a workout heeds a marked injury */
    is(await a.value("(function(){injuriesEdit().push({area:'knee',how:'tweak',since:today(),off:[]});go('calAdd',{date:today()});calAddSport('bike');calPutStw(stwList().find(x=>x.name==='Sample').id);const c=calList().find(x=>x.name==='Sample');go('calItem',{id:c.id});render();const said=document.querySelector('main').innerText.includes(t('avoid.sport',{area:tr(sportMarked('bike'))}));calOff(c.id);injuriesEdit().pop();save();NAV.length=0;render();return[said,sportMarked('bike')]})()"),[true,''],lang+': a planned ride from a file says that the knee is marked');
    await pick(plans);
    is(await a.value("IMP.plan.files[0].n"),{plans:0,same:6,bad:0},lang+': the same files again add nothing');
    await p.evaluate(()=>{importCancel();undoImport(importsLive()[0].id);save()});
    is(await a.value("[stwList().length,importsLive().length]"),[0,0],lang+': one undo takes them back');
    await pick([file('run.zwo',Buffer.from(plan('long.zwo').toString().replace('>bike<','>run<'))),file('run.tcx',ride('run.tcx.gz'))]);
    await go('#imp_rides_done');
    is(await a.value("[acts().length,importsLive().length]"),[1,1],lang+': a refused plan beside a workout leaves no empty line in the ledger');
    await p.evaluate(()=>{undoImport(importsLive()[0].id);save()});

    /* ---------- the table of done workouts ---------- */
    const csv=plan('trainingpeaks-summary.csv');
    /* Garmin had brought the ride */
    const rec=(ext,o)=>({kind:'activity',source:'garmin_starter',device:'Edge 810',data:Object.assign({type:'bike',date:'2013-08-16',t:'21:05',ext:ext,dur:78.3,dist:41.34,hr:154},o)});
    const when=await a.value('rideWhen(1376676310,null)');            // the file says UTC only: the hour is this machine's
    await p.evaluate(r=>garminApply([r]),rec('garmin:5',{date:when.date,t:when.t}));
    await pick([file('WorkoutSummary.csv',csv),file('garmin-edge810-power.fit',ride('garmin-edge810-power.fit.gz'))]);
    is(await a.value("[document.querySelectorAll('#imp_rides').length,IMP.plan.files.length,IMP.plan.files[0].n.acts,IMP.plan.files[0].n.maybe]"),[1,1,2,0],lang+': the table and a ride file are one card: two new workouts, not four, and nothing to ask');
    const r=await text('#imp_rides'); is(cyr(r),lang==='uk',lang+': the card is in one language, whatever the titles of the workouts are');
    await shot('table');
    await go('#imp_rides_done');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value("acts().map(x=>[x.type,x.dist,x.source,x.rpe||0]).sort()"),[['bike',41.34,'garmin',7],['run',10.25,'file',0],['swim',1.7,'file',0]],lang+': one ride from Garmin, the file and the table together, with the effort only the table knew');
    /* and Garmin after the table */
    await p.evaluate(x=>{garminApply(x);garminApply(x)},[rec('garmin:9',{type:'run',date:'2012-02-13',t:'11:16',dur:62.9,dist:10.25,hr:170})]);
    is(await a.value("(function(){const l=acts().filter(x=>x.type==='run');return[l.length,l[0].t||null,l[0].srcs.map(s=>s.ext)]})()"),[1,null,['garmin:9']],lang+': Garmin brings the run after the table did: still one, and nothing of Garmin\'s goes into the person\'s own record');
    is(await a.value("(function(){actAllSheet();const x=document.querySelector('#scrim').innerText;closeSheet();return!/undefined|NaN|null/.test(x)})()"),true,lang+': a workout with no hour is listed without a hole');
    await p.evaluate(()=>{undoImport(importsLive()[0].id);save()});
    is(await a.value("acts().filter(x=>x.type!=='run').map(x=>[x.type,x.source,x.rpe||0])"),[['bike','garmin',0]],lang+': undone: Garmin\'s ride stays, what the table added goes');
    is(await p.evaluate(()=>{lkSrc('oth');const x=document.querySelector('#scrim').innerText;return/Settings → Export Data/.test(x)&&/ZWO, ERG, MRC/.test(x)&&document.querySelectorAll('#scrim .k-group .k-sec').length===6}),true,lang+': the import says where TrainingPeaks keeps its export, each kind of file under its own heading');
    await shot('hint');
    is(a.clean(),true,lang+': no page errors'+(a.clean()?'':' — '+a.errors.join(' ; ')));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
