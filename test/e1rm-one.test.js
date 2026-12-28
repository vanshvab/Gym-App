/* OVERHUMAN — one estimated 1RM: the app and its Claude connector give the same number
   (integration audit A5, "one function per number": e1RM in worker/mcp.js).

   What was wrong: the connector (worker/mcp.js get_exercise_history) had its
   own Epley — reps only, RIR ignored, sets over 15 reps dropped, a set not
   marked done counted, and the lifter's own weight left out of a pull-up or a
   dip. Claude was told a different 1RM from the one on the progress screen
   (domain/meso.js topSet: Epley with reps in reserve, on the load the set put
   on the body). Now the connector imports the app's rules (domain/stimulus.js
   isWork/setRIR/e1rm, domain/load.js loadFrom/bwNearest, catalog.js BWF).

   On the owner's real data — the Hevy export (test/fixtures/real/
   hevy-ivan-full-anon.csv, 145 workouts) and his real weigh-ins
   (hevy-bodyweight-anon.json) — synced to the real Worker over the real
   schema and read back through Claude's own path (OAuth, tools/call):
     · every session of every exercise: the connector's e1rm_kg and work-set
       count equal the app's topSet(entry, date).e1rm and workSets(entry);
     · a bodyweight movement worked by hand from the files, independently of
       either: the weigh-in nearest the day plus the belt, Epley with RIR.

     node test/e1rm-one.test.js                                               */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const H=require('./worker-harness.js');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
function bootApp(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  const X=ctx.__x; try{X.normalizeFood()}catch(e){}
  return X;
}

let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const r1=v=>Math.round(v*10)/10;

/* The owner's real history and weigh-ins, in the app. */
const A=bootApp();
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const WI=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8')).weighins;
A.ST.profile.bw=[];WI.forEach(w=>A.addBW(w.kg,A.addDays(A.today(),-w.daysAgo)));
const STATE=JSON.parse(JSON.stringify(A.ST));

/* What the app shows, per session row of each exercise. */
/* The connector names a movement by the catalogue's own name (oddity 12, 27 Dec: «bench press» read as a lift of its own beside
   «Bench Press (Barbell)»); an id the catalogue lacks falls back to the id written out. */
const CATN={}; require('../public/js/domain/catalog.js').CAT.forEach(e=>{if(e&&e.id&&e.name)CATN[e.id]=e.name});
const nm=id=>CATN[id]||String(id).replace(/^s_/,'').replace(/_/g,' ');
const APP={};
A.ST.sessions.forEach(s=>(s.entries||[]).forEach(en=>{
  const ws=A.workSets(en).filter(x=>x.reps>0); if(!ws.length)return;
  const top=A.topSet({exId:en.exId,sets:ws},s.date);
  (APP[en.exId]=APP[en.exId]||[]).push({date:s.date,sets:ws.length,e1rm:top&&top.e1rm>0?r1(top.e1rm):null});   // no load, no estimate
}));

(async()=>{
  const W=await H.boot({env:{}});
  const ivan=W.user('ivan');
  const O='https://overhuman.app', CB='https://claude.ai/api/mcp/auth_callback';
  const raw=(p,init)=>W.fetchRaw(new Request(O+p,init));
  const b64u=b=>Buffer.from(b).toString('base64url');
  ok((await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify(STATE)},ivan)).status===200,'state write');
  /* Claude's own path: register, authorize with PKCE, the person allows, the code is traded. */
  const reg=await (await raw('/oauth/register',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({client_name:'Claude',redirect_uris:[CB],token_endpoint_auth_method:'none'})})).json();
  const v=b64u(crypto.randomBytes(32)), c=b64u(crypto.createHash('sha256').update(v).digest());
  const a=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:reg.client_id,redirect_uri:CB,code_challenge:c,code_challenge_method:'S256'}),{redirect:'manual'});
  const id=/claude=(\w+)/.exec(a.headers.get('location'))[1];
  const code=new URL((await W.call('POST','claude/decide',{id,allow:true},ivan)).data.redirect).searchParams.get('code');
  const tok=await (await raw('/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code,code_verifier:v,client_id:reg.client_id,redirect_uri:CB}).toString()})).json();
  const call=async(name,args)=>{const r=await raw('/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+tok.access_token},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})});return (await r.json()).result.structuredContent};

  const MCP={};
  for(const ex of Object.keys(APP)){
    const r=await call('get_exercise_history',{exercise:ex,limit:200});
    MCP[ex]=r.history.filter(h=>h.exercise===nm(ex));
  }

  await t('the real data is what the files hold: 145 workouts, 9 weigh-ins',async()=>{
    ok(A.ST.sessions.length===145&&A.ST.profile.bw.length===9,A.ST.sessions.length+' workouts, '+A.ST.profile.bw.length+' weigh-ins');
  });

  await t('every session of every exercise: the connector\'s 1RM and set count are the app\'s',async()=>{
    const bad=[]; let rows=0;
    Object.keys(APP).forEach(ex=>{
      const want=APP[ex].slice().sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:0), got=MCP[ex];
      if(got.length!==want.length){bad.push(ex+': '+got.length+' rows, app '+want.length);return}
      want.forEach((w,i)=>{rows++;const g=got[i];
        if(g.date!==w.date||g.sets!==w.sets||g.e1rm_kg!==w.e1rm)bad.push(ex+' '+w.date+': connector '+g.sets+' sets '+g.e1rm_kg+' kg, app '+w.sets+' sets '+w.e1rm+' kg')});
    });
    ok(rows>500,'precondition: many real rows ('+rows+')');
    ok(!bad.length,bad.length+' of '+rows+' rows disagree, e.g.\n   '+bad.slice(0,4).join('\n   '));
  });

  await t('a bodyweight movement, worked by hand from the files: the weigh-in nearest the day + the belt, Epley with RIR',async()=>{
    /* The catalogue's whole-bodyweight movements (catalog.js BWF = 1), written here by hand. */
    const WHOLE={s_pull_up:1,s_chin_up:1,s_dip:1,s_weighted_pull_up:1,s_weighted_chin_up:1,s_weighted_dip:1,s_triceps_dip:1,s_neutral_grip_pull_up:1,s_wide_grip_pull_up:1};
    const bwIds=Object.keys(APP).filter(ex=>WHOLE[ex]&&MCP[ex].some(h=>h.load_kg!=null));
    ok(bwIds.length>0,'precondition: the real history has a pull-up or a dip ('+Object.keys(APP).filter(x=>/pull|chin|dip/.test(x)).join(', ')+')');
    const ex=bwIds[0], h=MCP[ex][0];
    const s=A.ST.sessions.find(x=>x.date===h.date&&x.entries.some(e=>e.exId===ex));
    /* Independent: the nearest weigh-in by whole days, from the fixture itself. */
    const day=d=>Math.round(new Date(d+'T00:00:00').getTime()/864e5);
    const near=WI.map(w=>({kg:w.kg,d:Math.abs(day(A.addDays(A.today(),-w.daysAgo))-day(h.date)),ago:w.daysAgo}))
      .sort((x,y)=>x.d-y.d||x.ago-y.ago)[0];
    const best=s.entries.find(e=>e.exId===ex).sets.filter(x=>x.done&&!x.warm&&!x.odd&&x.reps>0)
      .map(x=>{const L=near.kg+(x.w||0), rir=x.fail?0:(typeof x.rir==='number'?x.rir:0);return{L,e:L*(1+(x.reps+rir)/30)}})
      .sort((x,y)=>y.e-x.e)[0];
    ok(h.load_kg===r1(best.L)&&h.e1rm_kg===r1(best.e),ex+' '+h.date+': connector load '+h.load_kg+' 1RM '+h.e1rm_kg+', by hand '+r1(best.L)+' / '+r1(best.e));
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
