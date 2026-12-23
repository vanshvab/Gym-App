/* OVERHUMAN — «Export as tables» (Ivan, 22 Dec: «все так», «переконайся що все гарно працює
   без збоїв та лагів»). Run in the page, on the owner's real Hevy history and tape
   (test/fixtures/real): what goes out comes back on an empty phone set for set; the same
   phone doubles nothing; an original that arrives later with the sync leaves one workout.
   The file is read here by a reader of this test's own, not by the app's.
     node test/export-tables.test.js */
const fs=require('fs'),path=require('path'),{boot}=require('./probe.js');
const FX=n=>fs.readFileSync(path.join(__dirname,'fixtures','real',n),'utf8');
let pass=0,fail=0;
const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+JSON.stringify(m).slice(0,600))}};
/* RFC 4180, written for this test */
function read(text,sep){
  const out=[];let row=[],c='',q=false;text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){const x=text[i];
    if(q){if(x==='"'&&text[i+1]==='"'){c+='"';i++}else if(x==='"')q=false;else c+=x}
    else if(x==='"')q=true;else if(x===sep){row.push(c);c=''}else if(x==='\n'){row.push(c);out.push(row);row=[];c=''}else if(x!=='\r')c+=x}
  return out;
}
(async()=>{
  const A=await boot({lang:'uk',seed:'none',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}),p=A.page;
  const get=(k,comma)=>p.evaluate(([k,c])=>extCsv(EXT_TABLES.find(x=>x[0]===k)[2](),c),[k,comma]);
  await p.evaluate(([w,m])=>{
    window.__in=(name,text)=>{const f=importInspect(name,text);if(f.status!=='ready')throw new Error(name+' '+f.status+' '+f.err);
      const plan=importPlan([f],{}), r=importCommit([f],{});return{id:f.adapter.id,app:f.app,n:plan.files[0].n,ok:!!r}};
    window.__shape=()=>ST.sessions.slice().sort((a,b)=>a.started-b.started).map(s=>[s.started,s.dayName,s.durationMin,s.entries.map(e=>[exById(e.exId).name,e.v||'',e.ss?1:0,e.note||'',
      e.sets.map(x=>[+x.w||0,+x.reps||0,x.rir===''||x.rir==null?'':+x.rir,!!x.warm,!!x.drop,!!x.fail,+x.km||0,+x.sec||0,(x.mini||[]).map(m=>m.reps).join('+')])])]);
    __in('w.csv',w);__in('m.csv',m);
  },[FX('hevy-ivan-full-anon.csv'),FX('hevy-measures-anon.csv')]);
  /* things the Hevy file does not have: a hostile name, a mini-set, food, a comma, a quote and a line break */
  await p.evaluate(()=>{
    const s=ST.sessions[0];s.note='важко; "добре", ні\nдругий рядок';s.entries[0].note='- сидіння 4';s.entries[0].sets[0].mini=[{w:s.entries[0].sets[0].w,reps:5},{w:s.entries[0].sets[0].w,reps:4}];
    addFood({name:'=HYPERLINK("http://x","тисни")',g:150,per:{kcal:80,p:10,f:2,c:5},nut:{fiber:2},t:485,date:'2026-05-04'});
    addFood({name:'Борщ, з часником',g:333.3,per:{kcal:45.5,p:1.1,f:2.2,c:5.3},t:790,date:'2026-05-04'});
    addAct({type:'run',date:'2026-05-05',t:'07:10',dur:31.5,dist:5.25,hr:148,source:'manual'});save();
  });
  const was=await p.evaluate(()=>({shape:__shape(),sets:ST.sessions.reduce((n,s)=>n+s.entries.reduce((m,e)=>m+e.sets.length,0),0),ses:ST.sessions.length,acts:ST.activities.length,
    bw:ST.profile.bw.map(b=>[b.date,b.kg]).sort(),ms:msRows().map(r=>[r.date,r.waist||0,r.calfR||0,r.fat||0]),n:extCounts(),state:JSON.stringify(ST)}));

  const sets=read(await get('sets',true),';'), food=read(await get('food',true),';'), work=read(await get('workouts',true),';'), body=read(await get('body',false),',');
  ok('one row per set, every row as wide as the header',sets.length-1===was.sets&&sets.every(r=>r.length===sets[0].length),[sets.length,was.sets]);
  {
    const o=await p.evaluate(()=>{const was=ST.activities;ST.activities=[{date:'2026-01-05',type:'bike',source:'garmin',dev:'Edge 840'},{date:'2026-01-04',type:'run',source:'garmin',dev:'Garmin Fenix 7'},
      {date:'2026-01-03',type:'run',source:'garmin'},{date:'2026-01-02',type:'bike',source:'file',dev:'Wahoo ELEMNT'},{date:'2026-01-01',type:'walk',source:'manual'}];
      const x=extWorkouts(),i=x.head.indexOf('source');ST.activities=was;return x.rows.filter(r=>/^2026-01-0[1-5]$/.test(r[0])&&r[3]!=='strength').map(r=>r[i])});
    ok('a workout from a watch names it: Garmin asks for its name beside its data in a file too',JSON.stringify(o)===JSON.stringify(['','Wahoo ELEMNT','Garmin','Garmin Fenix 7','Garmin Edge 840']),o);
  }
  ok('the number on the sheet is the number of rows',was.n.sets===sets.length-1&&was.n.food===food.length-1&&was.n.workouts===work.length-1&&was.n.body===body.length-1,[was.n,sets.length,food.length,work.length,body.length]);
  ok('a workout and a run each have their row',work.length-1===was.ses+was.acts&&work.some(r=>r[3]==='run'&&r[4]==='31,5'&&r[8]==='5,25'),work[work.length-1]);
  /* 150 g at 80 kcal is 120; 2 g of fibre in 100 g is 3 */
  const f1=food[1];ok('food is the amount eaten, not per 100 g',f1[0]==='2026-05-04'&&f1[1]==='08:05'&&f1[4]==='150'&&f1[5]==='120'&&f1[6]==='15'&&f1[9]==='3',f1);
  ok('a food named like a formula does not run in Excel',f1[3]==="'=HYPERLINK(\"http://x\",\"тисни\")",f1[3]);
  ok('cycle, wellbeing and photos are in no table',![sets,food,work,body].some(t=>t[0].some(h=>/cycle|photo|mood|pain|sore|energy/.test(h))),0);
  ok('making the files changes nothing',await p.evaluate(s=>JSON.stringify(ST)===s,was.state),0);

  const files={sets:await get('sets',true),setsDot:await get('sets',false),food:await get('food',true),body:await get('body',true),work:await get('workouts',true)};
  const again=await p.evaluate(f=>{const r=[__in('s.csv',f.sets),__in('f.csv',f.food),__in('b.csv',f.body)];return{r:r,ses:ST.sessions.length,food:ST.food.log.length,bw:ST.profile.bw.length}},files);
  ok('imported back on the same phone nothing doubles',again.ses===was.ses&&again.food===2&&again.bw===was.bw.length&&again.r[0].n.sess===0&&again.r[1].n.food===0&&again.r[2].n.bw===0,again);
  ok('the file is known as this app\'s own',again.r.map(x=>x.id+x.app).join()==='own-setsOVERHUMAN,own-foodOVERHUMAN,own-bodyOVERHUMAN',again.r.map(x=>x.id));
  const old=await p.evaluate(f=>{ST.food.log[0].g=200;const n=ST.food.log.length;__in('f.csv',f.food);return[ST.food.log.length===n,ST.food.log.some(e=>e.g===200)]},files);
  ok('an old file does not take back what was corrected since',old[0]&&old[1],old);
  const sum=await p.evaluate(f=>{const x=importInspect('w.csv',f.work);return[x.status,x.err]},files);
  ok('the summary table says which file to choose',sum[0]==='error'&&/підходами/.test(sum[1]),sum);

  for(const k of ['sets','setsDot']){
    const back=await p.evaluate(([f,k])=>{const keep=ST;ST=blank();const r=__in('s.csv',f[k]);const twice=__in('s.csv',f[k]);__in('f.csv',f.food);__in('b.csv',f.body);
      const o={shape:__shape(),r:r.n,twice:twice.n.sess,custom:ST.customEx.length,note:ST.sessions.map(s=>s.note).filter(Boolean),food:ST.food.log.map(e=>[e.date,e.t,e.name,e.g,Math.round(e.per.kcal*e.g/100)]),
        bw:ST.profile.bw.map(b=>[b.date,b.kg]).sort(),ms:msRows().map(r=>[r.date,r.waist||0,r.calfR||0,r.fat||0])};
      /* the sync then brings the originals */
      ST.sessions=ST.sessions.concat(JSON.parse(JSON.stringify(keep.sessions)));normalizeSessions();
      o.after=ST.sessions.length;o.orig=keep.sessions.every(s=>ST.sessions.some(x=>x.id===s.id)&&!isGone('sess',s.id));ST=keep;return o},[files,k]);
    const diff=was.shape.findIndex((s,i)=>JSON.stringify(s)!==JSON.stringify(back.shape[i]));
    ok(k+': an empty phone gets every workout back, set for set',diff<0&&back.shape.length===was.shape.length,diff<0?[back.shape.length,was.shape.length]:[was.shape[diff],back.shape[diff]]);
    ok(k+': the same file twice adds nothing',back.twice===0,back.twice);
    ok(k+': the note with a comma, quotes and two lines is whole',back.note[0]==='важко; "добре", ні\nдругий рядок',back.note);
    ok(k+': food, weight and tape come back',back.food[0][2].startsWith('=HYPERLINK')&&back.food[0][4]===120&&back.food[1][4]===152&&JSON.stringify(back.bw)===JSON.stringify(was.bw)&&JSON.stringify(back.ms)===JSON.stringify(was.ms),[back.food,back.bw.slice(0,3),was.bw.slice(0,3)]);
    ok(k+': the originals arriving with the sync leave one of each',back.after===was.ses&&back.orig,[back.after,was.ses,back.orig]);
  }

  /* the screen */
  await p.evaluate(()=>{TAB='me';NAV=[{screen:'dataio'}];render()});
  await p.locator('.k-row',{hasText:'Експорт таблицями'}).click();await p.waitForTimeout(500);
  const[dl]=await Promise.all([p.waitForEvent('download'),p.locator('#scrim .k-row').first().click()]);
  const txt=fs.readFileSync(await dl.path(),'utf8');
  ok('a tap saves the file, Excel reads its letters (BOM)',/^overhuman-sets-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename())&&txt.charCodeAt(0)===0xFEFF&&read(txt,';').length===sets.length,dl.suggestedFilename());
  const ios=await p.evaluate(async()=>{
    const got=[];Object.defineProperty(navigator,'userAgent',{value:'iPhone',configurable:true});
    Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:async d=>{got.push(d.files[0].name+'|'+d.files[0].type);const e=new Error('x');e.name='AbortError';throw e},configurable:true});
    const b=document.querySelector('#scrim .k-row');await exportTable('food',b);delete navigator.userAgent;return{got,off:b.disabled}});
  ok('on an iPhone the file goes to the share sheet, and closing it leaves the row alive',ios.got.length===1&&/overhuman-food-.*csv\|text\/csv/.test(ios.got[0])&&ios.off===false,ios);
  await p.evaluate(()=>{const k=ST;closeSheet();ST=blank();exportTablesSheet();ST=k});await p.waitForTimeout(600);
  ok('an empty table cannot be tapped',await p.evaluate(()=>[...document.querySelectorAll('#scrim .k-row')].map(b=>b.disabled+b.textContent)).then(r=>r.length===4&&r.every(x=>/^true.*(Поки порожньо|Nothing here yet)/.test(x))||console.log(r)),0);
  ok('the page is clean',!A.clean||A.clean(),0);
  await A.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL '+e.stack);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
