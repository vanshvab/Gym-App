/* OVERHUMAN — the calmer limits for anyone under 18, the net under the 18+ door (Ivan, 28 Dec 2026: the app is for 18 and
   over; test/adults-only.test.js holds the door). Written when the app opened at 16 (15 Dec), and nothing of it is taken
   away: the server here runs with the door's check out ({gate:false}), so each limit answers by itself.

   Expected, from docs/legal/age-16-research.md section C and Anthropic's
   "Guidelines for Organizations Serving Minors" (read 15 Dec 2026):
     15  refused: the app is its age screen, the server keeps no copy and no AI
         call is made;
     16  the app and AI work, and every Claude call carries the child-safety
         brief as its system prompt;
     17  as 16, and: no body-photo AI (the server says no even when the phone
         claims an adult's year), no calorie deficit (a cut becomes maintenance),
         no coach role, no paid features, no local offers, no Claude connector;
     18  unchanged: no brief, a cut is a cut.
   At every age AI requests go only to Anthropic: nothing is sent to any other
   host, even with another provider's key and model in the settings.
   The ages are worked out here from today's date, by hand: a person born N
   years and one day ago is N.

   The phone half runs the real domain files in a VM; the server half is the
   real Worker over the real schema (test/worker-harness.js), with Anthropic's
   answers stood in and every request to any host recorded.

     node test/age-16.test.js                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('./worker-harness.js');
const ROOT=path.join(__dirname,'..');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The date of birth of someone who turned `n` yesterday, on the phone's own
   calendar: ageNow() counts birthdays by the local date, so between local
   midnight and UTC midnight a UTC date here was a day off (red 20 Dec, 23:05 UTC). */
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const DAY0=Date.now();   // read once, so a run over midnight keeps one birthday
function bdayOf(n){const d=new Date(DAY0);d.setHours(12,0,0,0);d.setFullYear(d.getFullYear()-n);d.setDate(d.getDate()-1);return ymd(d)}
/* ... and of someone who turns `n` tomorrow: still n-1. */
function bdayBefore(n){const d=new Date();d.setHours(12,0,0,0);d.setFullYear(d.getFullYear()-n);d.setDate(d.getDate()+1);return ymd(d)}

/* ---------- the phone: the real domain files ---------- */
const DOMAIN=['core/dates.js','core/store.js','core/drafts.js','core/private.js',
  'domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js',
  'domain/age-policy.js','domain/photofat.js','domain/geo.js',
  'domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'data/api.js'];
function phone(bday,cl){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Map,Set,Intl,
    setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB'};
  vm.createContext(ctx);
  const src=DOMAIN.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},save,CL,curPhase,startPhase,planPhase,ageNow,ageClass,ageClassNow,ageBlocked,'+
    'ageMinorNow,ageAllows,ageAllowsNow,pfAllowed,localOffersOn,normalizeFood,AGE_MIN,AGE_ADULT,addDays,today};',ctx);
  const X=ctx.__x;
  if(bday){X.ST.profile.born=+bday.slice(0,4);X.ST.profile.bday=bday}
  X.ST.profile.sex='m';
  if(cl)Object.assign(X.CL(),cl);
  X.normalizeFood();X.save();
  return X;
}

/* ---------- the server: Anthropic stood in; any other host is recorded ---------- */
const SENT=[]; let DOWN={};
async function net(url,init){
  const who=/^https:\/\/api\.anthropic\.com\//.test(url)?'claude':'other';
  const body=JSON.parse(init.body); SENT.push({who,body});
  if(who!=='claude')throw new Error('unexpected host '+url);
  if(DOWN[who])return new Response(JSON.stringify({type:'error',error:{type:'overloaded_error',message:'x'}}),{status:529});
  const text=REPLY;
  if(who==='claude')return new Response(JSON.stringify({id:'msg_1',type:'message',role:'assistant',model:body.model,
    content:[{type:'text',text}],stop_reason:'end_turn',usage:{input_tokens:900,output_tokens:40}}),{status:200});
}
let REPLY='Add one set a week and keep the rest as it is.';
const BRIEF=n=>({brief:{code:'vol_low_'+n,k:'info',title:'Chest',line:'Chest got 4 sets this week',nums:[{l:'sets',v:4}]},lang:'en'});
const BRIEF_SYSTEM_MARK='may be 16 or 17 years old';

(async function(){
  const W=await H.boot({gate:false,net,env:{AI_IMPORT_KEY:'sk-c',AI_IMPORT_MODEL:'claude-haiku-5-5',OTHER_API_KEY:'sk-o',OTHER_MODEL:'other-model',
    AI_PROVIDERS:'claude,other',AI_STRONG_DAY:'1000',AI_BURST_MIN:'1000',AI_BURST_HOUR:'1000'}});
  const u15=W.user('fifteen','F',{bday:bdayOf(15)}), u16=W.user('sixteen','S',{bday:bdayOf(16)}),
    u17=W.user('seventeen','T',{bday:bdayOf(17)}), u18=W.user('eighteen','E',{bday:bdayOf(18)}),
    nobody=W.user('noanswer','N',{age:false}), under=W.user('underdecl','U',{decl:0,born:null});
  /* {decl:0, born:null}: the harness writes born 1990 when none is given; an "under 16" answer with no date has none. */
  W.DB.db.prepare('UPDATE account_age SET born=NULL WHERE user_id=?').run(under.id);
  const explain=async(u,n)=>{const k=SENT.length;const r=await W.call('POST','ai/explain',BRIEF(n),u);return{r,sent:SENT.slice(k)}};

  /* ===== 15: refused ===== */
  await t('15 on the phone: the app is the age screen (blocked), and a day before the 16th birthday is still 15',async()=>{
    is(phone(bdayOf(15)).ageBlocked(),true);
    const X=phone(bdayBefore(16)); is(X.ageNow(),15); is(X.ageBlocked(),true);
  });
  await t('"I am under 16" with no date blocks the phone too',async()=>{
    is(phone(null,{age:{decl:false,born:null,bday:null,at:1}}).ageBlocked(),true);
  });
  await t('15 on the server: no AI call is made, the reason is "age"',async()=>{
    const {r,sent}=await explain(u15,1); is(r.data.off,true); is(r.data.reason,'age'); is(sent.length,0);
    const d=await explain(under,2); is(d.r.data.reason,'age'); is(d.sent.length,0);
  });
  await t('15 on the server: the account keeps no copy (POST /api/state → 403 age.under18)',async()=>{
    const r=await W.call('POST','state',{base:0,enc:'json',data:'{"profile":{}}'},u15);
    is([r.status,r.data.error],[403,'age.under18']);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM user_state WHERE user_id=?').get(u15.id).n,0);
  });

  /* ===== 16: open, with the brief ===== */
  await t('16 on the phone: the app opens on the 16th birthday',async()=>{
    const X=phone(bdayOf(16)); is(X.ageNow(),16); is(X.ageBlocked(),false); is(X.ageClassNow(),'minor');
  });
  await t('16 on the server: AI answers, through Claude, with the child-safety brief as the system prompt',async()=>{
    const {r,sent}=await explain(u16,3);
    is(r.data.text,REPLY); is(sent.length,1); is(sent[0].who,'claude');
    ok(String(sent[0].body.system||'').indexOf(BRIEF_SYSTEM_MARK)>=0,'no brief in '+JSON.stringify(sent[0].body.system));
  });
  await t('16: no other host even when Claude is down (the answer is "down", not a call elsewhere)',async()=>{
    DOWN={claude:true}; const {r,sent}=await explain(u16,4); DOWN={};
    is(r.data.off,true); ok(sent.every(s=>s.who==='claude'),'went to '+sent.map(s=>s.who));
  });
  await t('16: a food label is read by Claude, with the brief',async()=>{
    const k=SENT.length;
    const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')).toString('base64');
    await W.call('POST','food/label',{step:1,image:'data:image/jpeg;base64,'+JPG},u16);
    const s=SENT.slice(k); ok(s.length>=1,'nothing sent'); ok(s.every(x=>x.who==='claude'),'went to '+s.map(x=>x.who));
    ok(String(s[0].body.system||'').indexOf(BRIEF_SYSTEM_MARK)>=0,'no brief on the label read');
  });
  await t('16: a reply about losing weight is not shown, and the log holds codes, never the text',async()=>{
    REPLY='To lose weight, eat 300 fewer calories.'; const {r}=await explain(u16,5); REPLY='Add one set a week and keep the rest as it is.';
    is(r.data.off,true); is(r.data.reason,'screened');
    const rows=W.DB.db.prepare('SELECT * FROM ai_minor_log WHERE user_id=?').all(u16.id);
    ok(rows.some(x=>x.code==='screened'&&x.kind==='explain'),'no screened row');
    is(Object.keys(rows[0]).sort(),['at','code','kind','user_id']);
    ok(!JSON.stringify(rows).includes('lose weight'),'the reply reached the log');
  });

  /* ===== 17: what stays 18+ ===== */
  await t('17 on the server: the brief is present (the worker test of the addition, 17)',async()=>{
    const {sent}=await explain(u17,6); is(sent.length,1);
    ok(String(sent[0].body.system||'').indexOf(BRIEF_SYSTEM_MARK)>=0,'no brief for 17');
  });
  await t('17: no body-photo AI — the server refuses even when the phone claims an adult\'s year',async()=>{
    const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')).toString('base64');
    const k=SENT.length;
    const r=await W.call('POST','ai/bodyfat-photo',{consent:true,sex:'m',born:1990,height:181,pose:'front',now:JPG},u17);
    is([r.status,r.data.error],[403,'bodyai.minor']); is(SENT.length,k);
    is(phone(bdayOf(17)).pfAllowed('m',17),'minor');
  });
  await t('17: no calorie deficit — a cut asked for becomes maintenance, on the phase screen and planned for later',async()=>{
    const X=phone(bdayOf(17));
    const r=X.startPhase({kind:'cut'}); is(r.phase.kind,'maintain'); is(r.swapped,true);
    X.planPhase({kind:'cut',start:X.addDays(X.today(),7)}); is(X.curPhase().next.kind,'maintain');
  });
  await t('17: no coach role, no paid features, no coach photos, no Claude connector',async()=>{
    const X=phone(bdayOf(17));
    for(const w of ['coach','paid','coachPhotos','claude','bodyPhotoAI','deficit','offers'])is(X.ageAllowsNow(w),false,w);
    is(X.ageAllowsNow('aiChat'),true,'aiChat'); is(X.ageAllowsNow('app'),true,'app');
  });
  await t('17: local offers off, whatever the switch said',async()=>{
    const X=phone(bdayOf(17)); X.ST.profile.locOffers={on:true,at:1}; is(X.localOffersOn(),false);
  });
  await t('17: connecting one\'s own Claude account is refused on the server (claude.age)',async()=>{
    const r=await W.call('POST','claude/decide',{id:'nope',allow:true},u17); is([r.status,r.data.error],[403,'claude.age']);
  });
  await t('17: the account cannot make itself older — a later adult date is refused and the record stays',async()=>{
    const r=await W.call('POST','age',{decl:true,bday:'1990-01-01'},u17);
    is(r.data.locked,true); is(r.data.bday,bdayOf(17)); is(r.data.cls,'minor');
    const after=await explain(u17,7); ok(String(after.sent[0].body.system||'').indexOf(BRIEF_SYSTEM_MARK)>=0,'brief gone after the lie');
  });
  await t('an "under 16" answer cannot be taken back by the client without a date',async()=>{
    const r=await W.call('POST','age',{decl:true},under); is(r.data.locked,true); is(r.data.cls,'under');
  });

  /* ===== 18: unchanged ===== */
  await t('18 on the server: no brief (the worker test of the addition, 18)',async()=>{
    const {r,sent}=await explain(u18,8); is(r.data.text,REPLY); is(sent.length,1);
    is(sent[0].body.system,undefined);
  });
  await t('AI fallback sent the request to a host other than Anthropic: at 18, Claude down is "down", and nothing goes elsewhere',async()=>{
    DOWN={claude:true}; const {r,sent}=await explain(u18,9); DOWN={};
    /* the backup model is Anthropic's too (Haiku → Sonnet, worker/index.js AI_FALLBACK) */
    is(r.data.off,true); is(sent.map(s=>s.who),['claude','claude']);
  });
  await t('18: the same answer is served from the cache, the minor\'s is never',async()=>{
    const a=await explain(u18,10), b=await explain(u18,10); is(a.sent.length,1); is(b.sent.length,0); is(b.r.data.cached,true);
    const c=await explain(u17,10); is(c.sent.length,1,'a minor was served an adult\'s cached answer');
  });
  await t('18 on the phone: everything open, a cut is a cut, offers follow the switch',async()=>{
    const X=phone(bdayOf(18));
    is(X.ageBlocked(),false); is(X.pfAllowed('m',18),null);
    for(const w of ['coach','paid','bodyPhotoAI','deficit','offers'])is(X.ageAllowsNow(w),true,w);
    is(X.startPhase({kind:'cut'}).phase.kind,'cut'); is(X.localOffersOn(),true);
  });
  await t('18: the body-photo route is not refused for age',async()=>{
    const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')).toString('base64');
    REPLY=JSON.stringify({refuse:null,range_low:14,range_high:18,confidence:'medium',comparable:null,trend:null,notes:[]});
    const r=await W.call('POST','ai/bodyfat-photo',{consent:true,sex:'m',born:+bdayOf(18).slice(0,4)-1,height:181,pose:'front',now:JPG},u18);
    REPLY='Add one set a week and keep the rest as it is.';
    ok(r.data.error!=='bodyai.minor','refused as a minor: '+JSON.stringify(r.data));
  });

  /* ===== no answer yet ===== */
  await t('an account with no age answer is not taken for 18: the brief goes',async()=>{
    const {sent}=await explain(nobody,11); is(sent[0].who,'claude');
    ok(String(sent[0].body.system||'').indexOf(BRIEF_SYSTEM_MARK)>=0,'no brief for an unknown age');
  });
  await t('the stored profile is read when the record has no date: a synced 2009 makes the account a minor',async()=>{
    const p=W.user('synced','Y',{age:false});
    await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify({profile:{born:+bdayOf(16).slice(0,4),bday:bdayOf(16)}})},p);
    const r=await W.call('POST','age',{decl:true,bday:'1990-01-01'},p);
    is(r.data.bday,bdayOf(16),'the younger date did not win'); is(r.data.cls,'minor');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
