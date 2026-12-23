/* OVERHUMAN — an imported program keeps the technique its author wrote. The file was read, the check screen had the
   technique, and the plan made from it had none, so the logger never offered the myo-reps or the drop set.

   Through the running app and the real Worker, from a PDF to the logger. The PDF is WRITTEN FOR THIS TEST
   (test/pdf-make.js), as in test/pdf-table-import.test.js: no bought guide goes into the repository, and no recorded
   program here carries a technique. It is not a recorded file. Its table has the "Last-Set Intensity Technique" column
   the reader looks for (domain/import-tables.js) with plain words in it, five working weeks and a sixth for a deload.

   Expected, read off the page as written below: myo-reps on the curl, a drop set on the raise, nothing on the bench,
   and on the squat, a multi-joint lift, no myo-reps from the app (S214) but the author's words in its note. The light
   week offers neither. The plan that came in goes out in the app's own export with the same techniques.

     node test/import-technique.test.js                                       */
const fs=require('fs');
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
const {makePdf}=require('./pdf-make.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const W_=(s,x,y,up)=>({s,x,y,up});
const ROWS=[['Barbell Bench Press','N/A','3','6-8','~8'],['Barbell Back Squat','Myo-reps','3','8-10','~8'],
  ['EZ Bar Curl','Myo-reps','3','10-12','~9'],['Cable Lateral Raise','Dropset','3','12-15','~9']];
function page(week){
  const y=700,w=[W_('WEEK '+week,40,y),W_('Exercise',80,y),W_('Last-Set Intensity Technique',190,y),W_('Working',330,y),W_('Reps',385,y),W_('Early Set',430,y),
    W_('Sets',332,y-10),W_('RPE',432,y-10)];
  ROWS.forEach((r,i)=>{const at=670-i*22;w.push(W_(r[0],80,at),W_(r[1],190,at),W_(week===6?'2':r[2],338,at),W_(r[3],387,at),W_(r[4],432,at))});
  w.push(W_('Full Body #1',30,615,1));
  return{words:w};
}
const guide=()=>makePdf([['BLOCK 1: FOUNDATION','Read the notes on each table before you start.']].concat([1,2,3,4,5,6].map(page)));

(async()=>{
  const CALLS=[];
  const W=await H.boot({net:u=>{CALLS.push(u);return Promise.reject(new Error('unexpected host '+u))},env:{AI_IMPORT_KEY:'sk-ant-test',AI_IMPORT_MODEL:'claude-haiku-5-5'}});
  const u=W.user('ivan','Ivan');
  const wire=async pg=>{
    await pg.route('**/api/**',async function(route){
      const q=route.request(), x=new URL(q.url()), init={method:q.method(),headers:q.headers()}, body=q.postData();
      if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
      const res=await W.fetchRaw(new Request('https://overhuman.app'+x.pathname+x.search,init)), hdr={};
      res.headers.forEach((v,k)=>{hdr[k]=v});
      await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
    });
  };
  const P=await boot({lang:'en',seed:'none',page:{acceptDownloads:true},state:`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.aiImport=true;`,wire}), p=P.page;
  await p.evaluate("PIMP=null;NAV=[];go('progImport')");
  await p.waitForSelector('#pi_file',{state:'attached'});
  await p.setInputFiles('#pi_file',{name:'guide.pdf',mimeType:'application/pdf',buffer:guide()});
  await p.waitForFunction(()=>NAV.length&&NAV[NAV.length-1].screen==='progReview'||!!document.querySelector('.pistate.bad'),null,{timeout:60000});
  const read=await p.evaluate(()=>{const bad=document.querySelector('.pistate.bad');if(bad)return{bad:bad.innerText};
    return{days:piDraftNow().days.map(d=>[d.week,d.items.map(i=>[i.exId,i.on,i.technique])]),said:document.body.innerText.match(/Myo-reps become a note on: ([^.]*)\./g)}});
  t('the page is read by rule: six weeks, four movements each, the technique as written',()=>{ok(!read.bad,read.bad);is(CALLS,[]);
    is(read.days.map(d=>d[0]),[1,2,3,4,5,6]);is(read.days[0][1].map(x=>x[2]),['','Myo-reps','Myo-reps','Dropset']);
    ok(read.days[0][1].every(x=>x[0]&&x[1]),'a movement was not settled: '+JSON.stringify(read.days[0][1]))});
  t('the check screen says it once, with the lift it is about and no other',()=>is(read.said,['Myo-reps become a note on: Back Squat.']));
  const plan=await p.evaluate(()=>{piBuild();RUN=MB;runStartNow();const m=ST.mesos.find(x=>x.active);
    window.OFFER=w=>{ST.draft=null;beginDay(m,0,w);const o=ST.draft.entries.filter(e=>e.src!=null).map(e=>e.mini||null);
      const e=ST.draft.entries.findIndex(e=>e.src===2);ST.draft.entries[e].sets.forEach(s=>{s.w=20;s.reps=12;s.done=true});
      NAV=[{screen:'log',params:{}}];render();const n=document.querySelectorAll('[data-mini^="'+e+'_"]').length;ST.draft=null;NAV=[];return[o,n]};
    ST.draft=null;beginDay(m,0,1);NAV=[{screen:'log',params:{}}];render();const seen=[...document.querySelectorAll('.exnote.has')].map(x=>x.textContent.trim());
    return{seen,weeks:m.weeks,slots:m.days[0].slots.map(s=>[s.tech?s.tech.kind:null,s.tech?s.tech.scope:null,s.note||'']),one:OFFER(1),light:OFFER(m.weeks+1)}});
  t('the plan keeps the technique: myo-reps on the curl, a drop set on the raise',()=>is(plan.slots.map(s=>s.slice(0,2)),[[null,null],[null,null],['myo','last'],['drop','last']]));
  t('myo-reps written on the squat are not run by the app, and the author\'s words stand in its note, seen in the logger',()=>{is(plan.slots[1][2],'Myo-reps');is(plan.seen,['Myo-reps'])});
  t('the logger offers them in week 1, and the block stands under the last set of the curl',()=>is(plan.one,[[null,null,'myo','drop'],1]));
  t('the light week offers neither',()=>is(plan.light,[[null,null,null,null],0]));
  const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>exportData())]);
  const file=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  t('the app\'s own export carries the techniques out again',()=>is(file.mesos.find(m=>m.active).days[0].slots.map(s=>s.tech?s.tech.kind:null),[null,null,'myo','drop']));
  t('no page error',()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
