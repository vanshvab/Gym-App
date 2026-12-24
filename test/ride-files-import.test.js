/* OVERHUMAN — workout files picked in the app: More › Import

   Ivan, 22 Dec: «все має синхронізуватись … з більшістю найпопулярніших програм та годинників». Through the
   running app and its own file picker, on files real devices wrote (test/fixtures/rides): several at once, a
   zip like the one Strava gives of one's own data (.fit.gz inside, and tables that are not asked about), the
   card before writing, the record after a real reload, one undo for all of it, a ride Garmin had
   brought already, and one deleted by hand that must not come back.

     node test/ride-files-import.test.js                                   */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot,must}=require('./probe.js');
const FX=path.join(__dirname,'fixtures','rides'), E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'));
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const file=(n,as)=>({name:as||n.replace(/\.gz$/,''),mimeType:'application/octet-stream',buffer:/\.gz$/.test(as||'')?fs.readFileSync(path.join(FX,n)):zlib.gunzipSync(fs.readFileSync(path.join(FX,n)))});
/* A stored (uncompressed) zip: enough for data/zip.js, and no tool to install. */
function zip(list){
  const T=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}
  const crc=b=>{let c=0xffffffff;for(const x of b)c=T[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0};
  const body=[],dir=[];let at=0;
  list.forEach(([name,b])=>{
    const n=Buffer.from(name),h=Buffer.alloc(30),d=Buffer.alloc(46),c=crc(b);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt32LE(c,14);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);
    d.writeUInt32LE(0x02014b50,0);d.writeUInt16LE(20,4);d.writeUInt16LE(20,6);d.writeUInt32LE(c,16);d.writeUInt32LE(b.length,20);d.writeUInt32LE(b.length,24);d.writeUInt16LE(n.length,28);d.writeUInt32LE(at,42);
    body.push(h,n,b);dir.push(d,n);at+=30+n.length+b.length;
  });
  const D=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(list.length,8);e.writeUInt16LE(list.length,10);e.writeUInt32LE(D.length,12);e.writeUInt32LE(at,16);
  return Buffer.concat(body.concat(D,e));
}
const LIST="acts().filter(a=>a.source==='file').map(a=>[a.type,a.dev||'',a.dist||0]).sort()";

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,seed:'none',state:"ST.profile.bday='1990-01-01';"}); if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    const pick=async files=>{
      await p.evaluate(()=>importFilesSheet());
      await p.setInputFiles('#imp_f',files);
      await p.waitForFunction(()=>IMP&&IMP.plan,null,{timeout:20000});
    };
    const go=async()=>{await p.evaluate(()=>importGo());await p.waitForSelector('#imp_rides_done')};
    const card=()=>p.evaluate(()=>document.querySelector('#imp_rides').innerText);

    await pick([file('garmin-edge810-power.fit.gz'),file('run.tcx.gz'),file('zwift.fit.gz'),file('other.tcx.gz'),file('planned-workout.fit.gz')]);
    is(await a.value("document.querySelectorAll('#imp_rides').length"),1,lang+': five files are one card');
    is(await a.value("acts().length"),0,lang+': nothing is written before the yes');
    const c=await card();
    must(c.length>40,'the card should say something');
    if(lang==='en')is([/4 workouts will be added/.test(c),/do not say the sport: 1/.test(c),/only cycling, running and swimming/.test(await p.evaluate(()=>document.querySelector('#imp_plans').innerText))],[true,true,true],'the card says how many, asks the sport of one; the planned workout of a sport that cannot be planned says why');
    is(/[А-Яа-яЇїІіЄєҐґ]/.test(c),lang==='uk',lang+': the card is in one language');
    await p.click('#imp_rides .k-chip:nth-child(3)');                      // Swim
    is(await a.value("IMP.plan.files[0].acts.filter(x=>x.type==='swim').length"),1,lang+': the sport is answered with one tap');
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-'+lang+'.png'});
    await go();
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-done-'+lang+'.png'});
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    const want=[['bike','Garmin',41.34],['run','',4.69],['spin','Zwift',13.4],['swim','',1.16]];
    is(await a.value(LIST),want,lang+': four workouts, still there after the app is reopened');
    is(await a.value("(function(){const r=acts().find(a=>a.dev==='Garmin');return[r.np,r.best['3600'],r.laps.length,r.zones.reduce((s,x)=>s+x,0)]})()"),[301,Math.round(E['garmin-edge810-power.fit.gz'].best['3600']),8,E['garmin-edge810-power.fit.gz'].hrSecs],lang+': power, the best hour, laps and zones are kept');
    /* used by the rest of the app: with a threshold, the ride's Load is power's */
    is(await a.value("(function(){thrSet('power','bike',300,'2010-01-01');const L=loadOfAct(acts().find(a=>a.dev==='Garmin'));return[Math.round(L.load),L.src]})()"),
      [Math.round(78.3/60*Math.pow(301/300,2)*100),'power'],lang+': its Load is counted like any ride\'s');
    is(await a.value("(function(){actAllSheet();const x=document.querySelector('#scrim').innerText;closeSheet();return[x.includes('Zwift'),/· file\\b/.test(x),x.includes(actFileSrc({}))]})()"),[true,false,true],lang+': the history says where each came from');

    await pick([file('garmin-edge810-power.fit.gz')]);
    is(await a.value("[IMP.plan.files[0].n.acts,IMP.plan.files[0].n.same]"),[0,1],lang+': the same file again adds nothing');
    await p.evaluate(()=>{importCancel();undoImport(importsLive()[0].id);save()});
    is(await a.value(LIST),[],lang+': one undo takes all of it back');

    if(lang==='en'){
      /* a triathlon: its legs stay one event */
      const TRI="(function(){const l=acts().filter(a=>a.date==='2015-08-29').sort((x,y)=>x.t<y.t?-1:1);return[l.length,new Set(l.map(a=>a.multi||'')).size,l.map(a=>a.leg||0),l.map(a=>a.tr||0)]})()", WANT=[4,1,[1,2,3,4],[0,336,5,270]];
      await pick([file('garmin-triathlon.fit.gz')]);await go();
      await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
      is(await a.value(TRI),WANT,'a triathlon: four workouts of one event with their transitions, after a restart too');
      await p.evaluate(()=>{acts().forEach(x=>{delete x.multi;delete x.leg;delete x.tr});save()});      // as it was imported before
      await pick([file('garmin-triathlon.fit.gz')]);
      is(await a.value("[IMP.plan.files[0].n.acts,IMP.plan.files[0].n.filled,IMP.plan.files[0].n.same]"),[0,4,0],'imported before the link was kept: the same file offers to fill it in');
      await go();
      is(await a.value(TRI),WANT,'and it does, adding no workout');
      await p.evaluate(()=>{undoImport(importsLive()[0].id);save()});
      is(await a.value(TRI),[4,1,[0,0,0,0],[0,0,0,0]],'undone: the four workouts stay, only the link goes');
      await p.evaluate(()=>{undoImport(importsLive()[0].id);save()});
      is(await a.value(LIST),[],'and the first import is undone whole');
      /* Strava's archive of one's own data */
      const z=zip([['activities.csv',Buffer.from('Activity ID,Activity Date\n1,x\n')],['clubs.csv',Buffer.from('a,b\n1,2\n')],['media/x.jpg',Buffer.from([255,216,255,224,0,0,0,0,0,0,0,0])],
        ['activities/1.fit.gz',fs.readFileSync(path.join(FX,'zwift.fit.gz'))],['activities/2.tcx.gz',fs.readFileSync(path.join(FX,'run.tcx.gz'))],['activities/3.gpx',zlib.gunzipSync(fs.readFileSync(path.join(FX,'route.gpx.gz')))]]);
      await pick([{name:'export.zip',mimeType:'application/zip',buffer:z}]);
      is(await a.value("[IMP.files.length,IMP.plan.files[0].n.acts,IMP.files[0].parcel.no.date>0]"),[1,2,true],'an archive of another app: its workouts, compressed ones too, and no question about its tables');
      await go();
      /* one deleted by hand stays deleted */
      await p.evaluate(()=>{rmAct(acts().find(x=>x.dev==='Zwift').id)});
      await pick([file('zwift.fit.gz')]);
      is(await a.value("[IMP.plan.files[0].n.acts,IMP.plan.files[0].n.gone]"),[0,1],'a workout deleted by hand is not brought back by its file');
      await p.evaluate(()=>importCancel());

      /* Garmin's API had brought the ride; the file joins it, and undo takes only its part */
      const s=E['garmin-edge810-power.fit.gz'].sessions[0];
      const when=await a.value("rideWhen("+s.start_time+",null)");
      const rec={kind:'activity',source:'garmin_starter',device:'Edge 810',data:{type:'bike',date:when.date,t:when.t,ext:'garmin:5',dur:78.3,dist:41.34,hr:154}};
      await p.evaluate(r=>garminApply([r]),rec);
      await pick([file('garmin-edge810-power.fit.gz')]);await go();
      const both="(function(){const l=acts().filter(a=>a.date==='"+when.date+"');return[l.length,l[0].np||0,(l[0].laps||[]).length,(l[0].srcs||[]).length,l[0].source]})()";
      is(await a.value(both),[1,301,8,1,'garmin'],'a ride Garmin brought and its file: one record, with the power and laps of the file');
      await p.evaluate(()=>{undoImport(importsLive()[0].id);save()});
      is(await a.value(both),[1,0,0,0,'garmin'],'undone: the ride stays, what the file added goes');
      /* the other order */
      await p.evaluate(()=>{rmAct(acts().find(x=>x.ext==='garmin:5').id);ST.extGone=[]});
      await pick([file('garmin-edge810-power.fit.gz')]);await go();
      await p.evaluate(r=>{garminApply([r]);garminApply([r])},rec);
      is(await a.value(both),[1,301,8,1,'file'],'the file first, then Garmin twice: still one ride');
      await p.evaluate(()=>{garminPurge({activity:Date.now()})});
      is(await a.value(both),[1,301,8,1,'file'],'Garmin disconnected: the person\'s own file stays');
    }
    is(a.clean(),true,lang+': no page errors'+(a.clean()?'':' — '+a.errors.join(' ; ')));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
