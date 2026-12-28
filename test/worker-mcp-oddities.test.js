/* OVERHUMAN — what looked odd in the connector's answers on 27 Dec 2026, each as a regression

   Ivan read his own account through Claude and listed what did not add up. The ones that were the connector's fault:
     1. get_recovery for two weeks was empty while the overview counted 936 days: every day of those weeks came through
        Garmin, which the connector may not pass on, and the answer did not say so — it read as a sync that had stopped.
     2. a glass of water undone in the app still read "done" in get_changes.
     3. the default "last 14 days" at 23:39 in Oslo ended tomorrow (UTC+14's date), so it held 13 of the person's days.
     4. four exercises of a program had no rest_seconds: they follow the rest in Settings, which was left out.
     7. the block gave only start and weeks; the week it is in is counted by workouts, so Claude counted it wrong.
    10. "warm up" read as a set of 0 kg × 0: a block done for time, which the app counts as no set.
    12. "Iso-Lateral Row" in the program, "iso lateral row" in the workouts: the workouts named a catalogue movement by
        its id.
    13. "Slow growth · 2 muscles" named no muscle: the rows of the note's sheet never left the phone.
   Expected values are worked by hand from the state below; the week of a block is checked against the app's own
   mesoWeek on the same state as well.

     node test/worker-mcp-oddities.test.js
*/
const crypto=require('crypto'),fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const O='https://overhuman.app', CB='https://claude.ai/api/mcp/auth_callback';
const b64u=b=>Buffer.from(b).toString('base64url');
const pkce=()=>{const v=b64u(crypto.randomBytes(32));return{v,c:b64u(crypto.createHash('sha256').update(v).digest())}};
const iso=ms=>new Date(ms).toISOString().slice(0,10);
const addD=(s,n)=>iso(Date.parse(s+'T00:00:00Z')+n*864e5);

/* Two days a week, 4 weeks and a deload. Week 1 trained whole, week 2 day A only: the block is in week 2, one of its two
   days done, three workouts in all. The 15 Dec session of another plan is not this block's. */
const BLOCK={id:'m1',name:'Upper / Lower',active:true,start:'2026-12-01',weeks:4,startRIR:3,endRIR:0,restOwn:true,
  days:[{name:'Upper Heavy',slots:[{exId:'s_iso_lateral_row',ws:[3,4,4,5],repLow:8,repHigh:12,rest:150},{exId:'s_zottman_curl',ws:[2,2,3,3],repLow:10,repHigh:12,rest:null}]},
        {name:'Lower',slots:[{exId:'s_neck_extension',ws:[2,2,2,2],repLow:20,repHigh:22,rest:150}]}]};
const ST0={v:2,profile:{name:'Ivan',bw:[{date:'2026-12-20',kg:84}],ms:[],lm:{}},settings:{unit:'kg',rest:150},customEx:[],
  mesos:[BLOCK],
  sessions:[
    {id:'s1',date:'2026-12-02',mesoId:'m1',week:1,dayIdx:0,dayName:'Upper Heavy',entries:[{exId:'s_iso_lateral_row',sets:[{w:60,reps:10,rir:2,done:true}]}]},
    {id:'s2',date:'2026-12-04',mesoId:'m1',week:1,dayIdx:1,dayName:'Lower',entries:[{exId:'s_neck_extension',sets:[{w:10,reps:20,rir:2,done:true}]}]},
    {id:'s3',date:'2026-12-09',mesoId:'m1',week:2,dayIdx:0,dayName:'Upper Heavy',entries:[
      {exId:'s_warm_up',sets:[{w:0,reps:0,sec:600,done:true}]},
      {exId:'s_iso_lateral_row',sets:[{w:60,reps:8,rir:3,done:true,warm:true},{w:60,reps:8,rir:3,done:true}]}]},
    {id:'s4',date:'2026-12-15',mesoId:'other',week:5,dayIdx:0,dayName:'Elsewhere',entries:[]}],
  food:{goals:null,log:[],days:{}},
  /* 13 Dec from a file of his own; 20–22 Dec pulled through Garmin (Starter or his personal key): not given. */
  daily:{'2026-12-13':{hrv:50,rhr:51,src:'Garmin',imp:'i1'},
         '2026-12-20':{hrv:55,sleep:{total:430},via:'garmin_starter',gk:['hrv','sleep']},
         '2026-12-21':{hrv:56,via:'garmin_personal'},
         '2026-12-22':{rhr:49,via:'garmin_starter',gk:['rhr']}},
  activities:[{id:'a1',date:'2026-12-12',type:'run',dur:30,dist:5,source:'file',ext:'file:1'},
    {id:'a2',date:'2026-12-21',type:'run',dur:40,dist:8,source:'garmin',via:'garmin_starter',ext:'garmin:2'},
    {id:'a3',date:'2026-12-22',type:'bike',dur:60,dist:20,source:'garmin',via:'garmin_personal',ext:'garmin:3'},
    {id:'a4',date:'2026-12-22',type:'walk',dur:20,source:'garmin',via:'garmin_starter',ext:'garmin:4'}],
  water:{on:true,goal:2500,log:{},ent:[]},
  gone:{'act:a4':1},extGone:[]};

/* The app's own mesoWeek, run on the same plan and sessions (public/index.html's domain files in one box). */
function appWeek(state){
  const X=require('./start-plan-boot.js')('blank,mesoWeek,dayDone');
  X.fresh('2026-12-27'); X.ST.mesos=JSON.parse(JSON.stringify(state.mesos)); X.ST.sessions=JSON.parse(JSON.stringify(state.sessions));
  const m=X.ST.mesos[0];
  return{week:X.mesoWeek(m),days:m.days.filter((d,i)=>X.dayDone(m,X.mesoWeek(m),i)).length};
}

(async()=>{
  const W=await H.boot({env:{}});
  const me=W.user('ivan');
  const raw=(p,init)=>W.fetchRaw(new Request(O+p,init));
  const rpc=async(tok,body)=>{const r=await raw('/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+tok},body:JSON.stringify(body)});return r.json()};
  const call=async(tok,name,args)=>(await rpc(tok,{jsonrpc:'2.0',id:9,method:'tools/call',params:{name,arguments:args||{}}})).result;
  const form=(p,o)=>raw(p,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(o).toString()}).then(r=>r.json());
  let base=0;
  const put=async s=>{const r=await W.call('POST','state',{base,enc:'json',data:JSON.stringify(s)},me);is(r.status,200,'state write');base++};
  await put(ST0);
  const reg=await raw('/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Claude',redirect_uris:[CB]})}).then(r=>r.json());
  const signIn=async write=>{
    const k=pkce();
    const a=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:reg.client_id,redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256',state:'s'}),{redirect:'manual'});
    const id=/\?claude=([0-9a-f]+)$/.exec(a.headers.get('location'))[1];
    const d=await W.call('POST','claude/decide',{id,allow:true,terms:2,write:!!write},me);
    const code=new URL(d.data.redirect).searchParams.get('code');
    return(await form('/oauth/token',{grant_type:'authorization_code',code,code_verifier:k.v,client_id:reg.client_id,redirect_uri:CB})).access_token;
  };
  const tk=await signIn(true);

  await t('1. two weeks of Garmin days read empty: the answer says how many were held back and why, and nothing of them',async()=>{
    const r=(await call(tk,'get_recovery',{from:'2026-12-14',to:'2026-12-27'})).structuredContent;
    is([r.days,r.activities],[[],[]],'nothing a connection brought');
    /* days 20, 21, 22 Dec; activities a2 and a3 (a4 is deleted) */
    is([r.held_back.days,r.held_back.activities,r.held_back.newest_day],[3,2,'2026-12-22']);
    ok(/nothing has stopped syncing/.test(r.held_back.why),r.held_back.why);
    ok(!/55|430|49/.test(JSON.stringify(r.held_back)),'a reading leaked into the note');
    const own=(await call(tk,'get_recovery',{from:'2026-12-01',to:'2026-12-13'})).structuredContent;
    is([own.days,own.held_back],[[{date:'2026-12-13',rhr:51,hrv:50}],undefined],'a range with nothing held back says nothing');
    const o=(await call(tk,'get_overview')).structuredContent;
    is([o.data.recovery_days,o.data.last_recovery_day,o.data.activities,o.data.last_activity,o.held_back.days,o.held_back.activities],[1,'2026-12-13',1,'2026-12-12',3,2],
      'the overview counts the days get_recovery gives, and says what it does not');
  });

  await t('2. water undone in the app reads "undone", not "done"; one not synced back yet still reads "done"',async()=>{
    const a=(await call(tk,'log_water',{date:'2026-12-20',ml:250})).structuredContent.change_id;
    const b=(await call(tk,'log_food',{date:'2026-12-20',name:'Apple',grams:150,kcal:80})).structuredContent.change_id;
    await W.call('POST','claude/changes',{done:[a,b]},me);
    const st=m=>[a,b].map(id=>m.structuredContent.changes.find(c=>c.change_id===id).status);
    is(st(await call(tk,'get_changes')),['done','done'],'before the app syncs');
    /* the app put both in (records cl<id>), then took the glass back: waterDrop leaves water:cl<id> (dropRec) */
    const s=JSON.parse(JSON.stringify(ST0)); s.water.ent=[]; s.gone['water:cl'+a]=Date.now();
    s.food.log=[{id:'cl'+b,date:'2026-12-20',name:'Apple',g:150,per:{kcal:53.33},cl:1}];
    await put(s);
    is(st(await call(tk,'get_changes')),['undone','done']);
    is((await call(tk,'get_water',{from:'2026-12-20',to:'2026-12-20'})).structuredContent.days,[],'and get_water agrees');
  });

  await t('3. "the last 14 days" holds the person\'s own 14 days in every time zone from UTC−12 to UTC+14',async()=>{
    const r=(await call(tk,'get_water',{})).structuredContent.range, now=Date.now();
    for(let off=-12;off<=14;off++){
      const today=iso(now+off*3600e3);
      ok(r.to>=today&&r.from<=addD(today,-13),'UTC'+(off<0?'':'+')+off+': '+JSON.stringify(r)+' misses one of '+addD(today,-13)+'…'+today);
    }
    const n=Math.round((Date.parse(r.to)-Date.parse(r.from))/864e5)+1; ok(n<=16,n+' days for 14');
    is((await call(tk,'get_water',{to:'2026-12-27'})).structuredContent.range,{from:'2026-12-14',to:'2026-12-27'},'a range ending on a given day is as before');
  });

  await t('4. every exercise of a program has its rest: one chosen for it, or the one in Settings',async()=>{
    const p=(await call(tk,'get_programs')).structuredContent.programs[0];
    is(p.days[0].exercises.map(e=>[e.exercise,e.rest_seconds,e.rest_from]),[['Iso-Lateral Row',150,'exercise'],['Zottman Curl',150,'settings']]);
    const s=JSON.parse(JSON.stringify(ST0)); s.settings.rest=90; await put(s);
    is((await call(tk,'get_programs')).structuredContent.programs[0].days[0].exercises[1].rest_seconds,90,'Settings at 90 s');
    s.settings={unit:'kg'}; await put(s);
    is((await call(tk,'get_programs')).structuredContent.programs[0].days[0].exercises[1].rest_seconds,150,'no setting: the app\'s 150 s (core/store.js)');
  });

  await t('7. the block says the week it is in and the workouts done, as the app counts them',async()=>{
    const want={week:2,of:5,deload_week:5,plain:false,finished:false,workouts_done:3,days_done_this_week:1,days_a_week:2};
    is(appWeek(ST0),{week:2,days:1},'the app itself');
    is((await call(tk,'get_overview')).structuredContent.training_block.block,want);
    is((await call(tk,'get_programs')).structuredContent.programs[0].block,want);
    /* a later week trained is the decision to leave the earlier ones; a week ended by hand is over */
    const s=JSON.parse(JSON.stringify(ST0)); s.sessions=s.sessions.filter(x=>x.id!=='s3').concat({id:'s5',date:'2026-12-20',mesoId:'m1',week:3,dayIdx:1,entries:[]});
    is(appWeek(s),{week:3,days:1}); await put(s);
    is((await call(tk,'get_programs')).structuredContent.programs[0].block.week,3);
    s.sessions.pop(); s.mesos[0].closed={1:1}; s.sessions=s.sessions.filter(x=>x.id!=='s2');
    is(appWeek(s),{week:2,days:0}); await put(s);
    is((await call(tk,'get_programs')).structuredContent.programs[0].block,Object.assign({},want,{workouts_done:1,days_done_this_week:0}));
    await put(ST0);
  });

  await t('10. "warm up" is a block of 10 minutes the app counts as no set, not a set of 0 kg × 0',async()=>{
    const w=(await call(tk,'get_workouts',{from:'2026-12-09',to:'2026-12-09'})).structuredContent.sessions[0].exercises;
    is(w[0],{exercise:'Warm Up',id:'s_warm_up',sets:[{kg:0,reps:0,seconds:600}],counted:false});
    is([w[1].counted,w[1].sets],[undefined,[{kg:60,reps:8,rir:3,warmup:true},{kg:60,reps:8,rir:3}]],'the row: a warm-up set and a work set, told apart');
  });

  await t('12. a movement has one name in the program, the workouts and its history',async()=>{
    const p=(await call(tk,'get_programs')).structuredContent.programs[0].days[0].exercises[0].exercise;
    const w=(await call(tk,'get_workouts',{from:'2026-12-01',to:'2026-12-27'})).structuredContent.sessions.flatMap(s=>s.exercises).filter(e=>e.id==='s_iso_lateral_row').map(e=>e.exercise);
    const h=(await call(tk,'get_exercise_history',{exercise:'iso-lateral'})).structuredContent.matched;
    is([p,[...new Set(w)],h],['Iso-Lateral Row',['Iso-Lateral Row'],['Iso-Lateral Row']]);
  });

  await t('13. "Slow growth · 2 muscles" names each muscle with its sets and its MEV',async()=>{
    /* what the phone sends: the app's own claudeAdvice over a note shaped as domain/coach.js says it */
    const ctx={coach:()=>[{k:'cool',code:'slowmev',t:'Slow growth',s:'2 groups · under MEV, 6+ counting assisting sets',unit:'MEV',p:'For full growth, add direct sets up to MEV.',
      items:[{k:'back',l:'Back',v:7.5,of:10},{k:'biceps',l:'Biceps',v:6,of:8}]},{k:'cool',t:'No direct sets',s:'Neck',items:[{k:'neck',l:'Neck',t:'3 assisting'}]}]};
    vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public/js/data/claude-changes.js'),'utf8')+';globalThis.__a=claudeAdvice();',ctx);
    is((await W.call('POST','claude/advice',{notes:ctx.__a},me)).data.ok,true);
    const a=(await call(tk,'get_advice')).structuredContent.advice;
    is(a[0].items,[{name:'Back',value:7.5,of:10,landmark:'MEV'},{name:'Biceps',value:6,of:8,landmark:'MEV'}]);
    is(a[1].items,[{name:'Neck',text:'3 assisting'}]);
    is((await W.call('POST','claude/advice',{notes:[{k:'ok',t:'x',i:[{l:'<b>Back</b>',v:'7',of:1e999}]}]},me)).data.ok,true);
    is((await call(tk,'get_advice')).structuredContent.advice[0].items,[{name:'Back'}],'what is not a number is not passed as one');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
