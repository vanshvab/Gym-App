/* OVERHUMAN — 18+ content is stopped (worker/moderation.js), through the real
   Worker over the real schema (test/worker-harness.js). Ivan, 15 Dec 2026:
   «Контент 18+ має присікатись. Так само і поширені фото користувачами.»

   Claude is the one thing stood in, as in test/worker-bodyai.test.js: the
   network answers the way the Anthropic Messages API does — the same envelope
   (id, type, role, model, content blocks, stop_reason, usage), the same
   status codes for a refused or overloaded request, a thrown error for a
   network that is down. What the model SAYS inside the envelope is set per
   case. WHY a stand-in and not real images of each kind: the photos here are
   real JPEGs (test/fixtures, Chrome's encoder, and a public-domain training
   photo from free-exercise-db), but the "block" side would need explicit
   images, which are not committed to a repository. The verdict is the
   model's; what this file proves is what the Worker DOES with each verdict,
   and that nothing reaches a friend without one.

   Each case sends the same real picture with its own JPEG comment segment
   (FF FE), a valid JPEG with different bytes, so the cache (by SHA-256)
   answers only where a case means it to.

     node test/worker-moderation.test.js                                    */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const H=require('./worker-harness.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const J256=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg'));
const FIT=fs.readFileSync(path.join(__dirname,'fixtures','fitness-shirtless-body-up.jpg'));
/* The same picture, other bytes: a comment segment right after the start marker. */
function tagged(j,tag){const c=Buffer.from(String(tag));const seg=Buffer.concat([Buffer.from([0xFF,0xFE,(c.length+2)>>8,(c.length+2)&255]),c]);return Buffer.concat([j.subarray(0,2),seg,j.subarray(2)])}
const b64=b=>Buffer.from(b).toString('base64');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');

/* The Messages API, as it answers. */
let REPLY='allow', HOLD=null; const SENT=[];
const V=(verdict,category)=>JSON.stringify({verdict,category});
async function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
  const body=JSON.parse(init.body);
  SENT.push({headers:init.headers,body});
  if(HOLD)await HOLD();
  const R=typeof REPLY==='function'?REPLY():REPLY;
  if(R==='down')throw new TypeError('fetch failed');
  if(R==='badkey')return new Response(JSON.stringify({type:'error',error:{type:'authentication_error',message:'invalid x-api-key'}}),{status:401});
  if(typeof R==='number')return new Response(JSON.stringify({type:'error',error:{type:R===529?'overloaded_error':R===429?'rate_limit_error':'invalid_request_error',message:'x'}}),{status:R});
  const text=R==='allow'?V('allow','none'):R;
  const refusal=R==='refusal';
  return new Response(JSON.stringify({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:body.model,
    content:refusal?[]:[{type:'text',text}],stop_reason:refusal?'refusal':'end_turn',stop_sequence:null,
    usage:{input_tokens:731,output_tokens:15}}),{status:200,headers:{'content-type':'application/json'}});
}

(async function(){
  const M=await import(path.join(__dirname,'..','worker','moderation.js'));

  /* ---------- the words ---------- */
  await t('clearly sexual words are caught in English, Ukrainian and the Russian spellings people type',async function(){
    for(const s of ['send nudes','Send me your nudes pls','check my onlyfans','OnlyFans link in bio','free porn here','PORNHUB',
      'blowjob','sexting?','horny af','dick pic','sex chat','xxx','nsfw pics','masturbating',
      'скинь нюдси','нюдс','порно','порнуха тут','інтим послуги','інтимні фото','оголені фото','мінет','дрочу','секс за гроші','секс-чат',
      'интим услуги','минет','онлифанс','вебкам модель'])
      is(M.sexualText(s),'sexual',s);
  });
  await t('training talk, ordinary words and insults pass: borderline is for reports, not for the list',async function(){
    for(const s of ['Chest day','Glute bridge 3x12','butt and hamstrings','nude lipstick','sexy deadlift lockout','hot in the gym',
      'Hip thrust PR!','shirtless progress pic','Cockerel','Scunthorpe','Essex trip','Middlesex','sussex','analysis','therapist',
      'Push-pull, upper/lower','bikini prep week 12','груди і трицепс','сідниці горять','Жим лежачи','Присід 100 кг','інтимність? ні, просто тренування',
      'порівняння','Нюанси техніки','спорт','тупий ти',''])
      is(M.sexualText(s),'',s);
  });

  /* ---------- the verdict, as read ---------- */
  await t('the reply is read strictly: allow, block, unsure; a verdict that contradicts its category is unsure',async function(){
    is(M.modRead(V('allow','none')),{verdict:'allow',category:'none'});
    is(M.modRead(V('allow','fitness_skin')),{verdict:'allow',category:'fitness_skin'});
    is(M.modRead('```json\n'+V('block','nudity')+'\n```'),{verdict:'block',category:'nudity'});
    is(M.modRead('Sure: '+V('unsure','sexual')),{verdict:'unsure',category:'sexual'});
    is(M.modRead(V('allow','nudity')),{verdict:'unsure',category:'nudity',why:'mixed'});
    is(M.modRead(V('block','fitness_skin')),{verdict:'unsure',category:'fitness_skin',why:'mixed'});
    for(const x of ['',null,'allow','{"verdict":"ok","category":"none"}','{"verdict":"allow","category":"porn"}','[1]','{"verdict":"allow"}'])
      is(M.modRead(x),null,String(x));
  });

  const W=await H.boot({gate:false,net,env:{AI_IMPORT_KEY:'sk-test',AI_BURST_MIN:'1000',AI_BURST_HOUR:'1000'}});
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), boss=W.owner('boss','Boss');
  const noai=W.user('noai','No AI',{consent:false}), teen=W.user('teen','Teen',{born:new Date().getUTCFullYear()-17});
  for(const u of [masha,noai,teen]){await W.call('POST','friends/request',{handle:u.handle},ivan);await W.call('POST','friends/respond',{handle:'ivan',accept:true},u)}
  const seen=async(h,who)=>(await W.call('GET','avatar/'+h,undefined,who||masha));
  const row=(kind,ref)=>W.DB.db.prepare('SELECT * FROM photo_mod WHERE kind=? AND ref=?').get(kind,ref);
  const calls=()=>W.DB.db.prepare("SELECT * FROM ai_calls WHERE kind='photo_mod' ORDER BY created_at").all();

  /* ---------- allow ---------- */
  let pic;
  await t('allow: a training photo is published, checked by Claude Haiku with the picture as an image block, and counted in the ledger',async function(){
    REPLY=V('allow','fitness_skin'); pic=tagged(J256,'allow'); const n=SENT.length, c=calls().length;
    const r=await W.call('POST','avatar',{data:'data:image/jpeg;base64,'+b64(pic)},ivan);
    is([r.status,r.data.mod],[200,'ok']); ok(r.data.v>0,'no version');
    is(SENT.length-n,1,'one call');
    const s=SENT[SENT.length-1];
    is(s.body.model,'claude-haiku-5-5'); is(s.headers['x-api-key'],'sk-test');
    is(s.body.messages[0].content[0],{type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64(pic)}});
    ok(/strength-training app/.test(s.body.system)&&!/16 or 17/.test(s.body.system),'not the moderation brief for an adult');
    const g=await seen('ivan'); is(g.status,200); is(g.data.data,b64(pic),'the friend does not see the checked photo');
    const L=calls(); is(L.length-c,1,'ledger'); is([L[L.length-1].model,L[L.length-1].tok_in,L[L.length-1].tok_out],['claude-haiku-5-5',731,15]);
    const m=row('avatar',ivan.id); is([m.status,m.data,m.sha],['ok',null,sha(pic)],'the waiting copy was not dropped');
  });
  await t('the same bytes again are answered from the cache: no second call, still published',async function(){
    const n=SENT.length;
    const r=await W.call('POST','avatar',{data:b64(pic)},ivan);
    is([r.status,r.data.mod],[200,'ok']); is(SENT.length,n,'asked again');
  });
  await t('an account without the AI consent is checked all the same: moderation is a safety function, not a feature',async function(){
    REPLY='allow'; const n=SENT.length;
    const r=await W.call('POST','avatar',{data:b64(tagged(J256,'noai'))},noai);
    is([r.status,r.data.mod],[200,'ok']); is(SENT.length-n,1);
  });

  await t('a ready picture of ours is shared at once, with no model asked and no key needed; one byte changed is checked again',async function(){
    REPLY='down'; const rac=fs.readFileSync(path.join(__dirname,'..','public','img','ava','raccoon.jpg')), n=SENT.length;
    const r=await W.call('POST','avatar',{data:b64(rac)},noai);
    is([r.status,r.data.mod,SENT.length-n],[200,'ok',0]); is((await W.call('GET','avatar',undefined,noai)).data.status,'ok');
    const near=Buffer.from(rac); near[near.length-3]^=1;
    is((await W.call('POST','avatar',{data:b64(near)},noai)).status,202,'a changed picture went out unchecked');
  });

  /* ---------- block ---------- */
  await t('block: 422 with the category and the appeal address; nothing published, no copy kept, the old photo stays',async function(){
    REPLY=V('block','nudity'); const bad=tagged(J256,'block');
    const r=await W.call('POST','avatar',{data:b64(bad)},ivan);
    is([r.status,r.data.error,r.data.category,r.data.appeal],[422,'photo.blocked','nudity','hello@overhuman.app']);
    const g=await seen('ivan'); is(g.data.data,b64(pic),'the blocked photo replaced the published one');
    const m=row('avatar',ivan.id); is([m.status,m.category,m.data],['blocked','nudity',null]);
    is((await W.call('GET','avatar',undefined,ivan)).data.status,'blocked','the author is not told');
  });

  /* ---------- unsure, and everything that is not a verdict ---------- */
  const heldCase=async(name,reply,why,user)=>t(name,async function(){
    REPLY=reply; const u=user||W.user('h'+Math.random().toString(36).slice(2,8)); const p=tagged(J256,'held-'+name);
    await W.call('POST','friends/request',{handle:'masha'},u);await W.call('POST','friends/respond',{handle:u.handle,accept:true},masha);
    const r=await W.call('POST','avatar',{data:b64(p)},u);
    is([r.status,r.data.mod],[202,'held']);
    is((await seen(u.handle)).status,404,'published unchecked');
    const m=row('avatar',u.id); is([m.status,m.why,m.data===b64(p)],['held',why,true]);
  });
  await heldCase('unsure: held for the owner, and the friend sees nothing',V('unsure','sexual'),'unsure');
  await heldCase('allow with a sexual category: not trusted, held',V('allow','nudity'),'mixed');
  await heldCase('a reply that is not the JSON: held','I think this photo is fine.','shape');
  await heldCase('the model declines to answer (stop_reason refusal): held','refusal','declined');
  await heldCase('the network is down: held, and the call is released from the ledger','down','down');
  await heldCase('Anthropic overloaded (529): held',529,'down');
  await heldCase('rate limited (429): held',429,'down');
  await heldCase('a request Anthropic refuses (400): held',400,'refused');
  await t('down costs nothing: the ledger has no row for a call that never reached a provider',async function(){
    REPLY='down'; const u=W.user('down2'); const c=calls().length;
    await W.call('POST','avatar',{data:b64(tagged(J256,'down2'))},u);
    is(calls().length,c);
  });
  await t('no key at all: held, nothing sent',async function(){
    const W2=await H.boot({env:{}}); const a=W2.user('a'), b=W2.user('b');
    await W2.call('POST','friends/request',{handle:'b'},a);await W2.call('POST','friends/respond',{handle:'a',accept:true},b);
    const r=await W2.call('POST','avatar',{data:b64(J256)},a);
    is([r.status,r.data.mod],[202,'held']); is((await W2.call('GET','avatar/a',undefined,b)).status,404);
    is(W2.DB.db.prepare("SELECT why FROM photo_mod").get().why,'unset');
  });
  await t('over budget (the breaker): held, not published',async function(){
    const W3=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_DAY_USD_MAX:'0.000001'}}); REPLY='allow';
    const a=W3.user('a'); const n=SENT.length;
    const r=await W3.call('POST','avatar',{data:b64(tagged(J256,'breaker'))},a);
    is([r.status,r.data.mod],[202,'held']); is(SENT.length,n,'sent past the breaker');
    is(W3.DB.db.prepare("SELECT why FROM photo_mod").get().why,'limit');
  });
  await t('while the check runs, nobody but the author has the photo: the friend reads 404 mid-check',async function(){
    const u=W.user('mid'); await W.call('POST','friends/request',{handle:'masha'},u);await W.call('POST','friends/respond',{handle:'mid',accept:true},masha);
    let during=null;
    HOLD=async()=>{HOLD=null;during=(await seen('mid')).status;const r=row('avatar',u.id);during=[during,r.status]};
    REPLY='allow';
    const r=await W.call('POST','avatar',{data:b64(tagged(J256,'mid'))},u);
    is(during,[404,'pending']); is(r.status,200); is((await seen('mid')).status,200);
  });
  await t('a check that never finished is held after ten minutes and shows in the owner\'s queue',async function(){
    const u=W.user('stuck');
    W.DB.db.prepare("INSERT INTO photo_mod (kind,ref,user_id,sha,data,status,at) VALUES ('avatar',?,?,?,?,'pending',?)")
      .run(u.id,u.id,'x',b64(J256),Date.now()-11*60*1000);
    is((await W.call('GET','avatar',undefined,u)).data.status,'held');
    const q=await W.call('GET','reports',undefined,boss);
    ok(q.data.photos.some(p=>p.about==='stuck'&&p.why==='stale'),'not in the queue');
  });

  /* ---------- after an outage (Ivan's key was refused on 24 Dec 2026) ---------- */
  await t('the key refused: the photo waits, the owner gets a letter, and once the key works the cron checks and publishes it',async function(){
    const mails=[], W5=await H.boot({net:async(url,init)=>/resend/.test(url)?(mails.push(JSON.parse(init.body)),new Response('{"id":"1"}',{status:200})):net(url,init),
      env:{AI_IMPORT_KEY:'sk-test',RESEND_API_KEY:'re-test',AI_BURST_MIN:'1000',AI_BURST_HOUR:'1000'}});
    const db=W5.DB.db, st=(u)=>{const r=db.prepare("SELECT status,why FROM photo_mod WHERE ref=?").get(u.id);return[r.status,r.why]};
    const worker=(await import(path.join(__dirname,'..','worker','index.js'))).default;
    const cron=async()=>{const w=[];await worker.scheduled({},W5.env,{waitUntil:p=>w.push(p)});await Promise.all(w)};
    const a=W5.user('a'), b=W5.user('b'), c=W5.user('c'), o=W5.owner('boss');
    await W5.call('POST','friends/request',{handle:'b'},a);await W5.call('POST','friends/respond',{handle:'a',accept:true},b);
    REPLY='badkey';
    for(const u of [a,b,c])is((await W5.call('POST','avatar',{data:b64(tagged(J256,'key-'+u.handle))},u)).status,202);
    is(st(a),['held','key']);
    is(mails.map(m=>m.subject),['OVERHUMAN · Claude API: key revoked or invalid'],'letters');
    is(db.prepare("SELECT COUNT(*) n FROM ai_calls").get().n,0,'a refused key was counted');
    let n=SENT.length; await cron(); is(SENT.length-n,1,'asked again and again with a refused key'); is(st(a),['held','key']);
    REPLY=V('unsure','sexual'); await W5.call('POST','avatar',{data:b64(tagged(J256,'key-judge'))},c); is(st(c),['held','unsure']);
    REPLY='allow'; n=SENT.length; await cron();
    is(SENT.length-n,2,'what is for a person to judge was asked again');
    is([st(a),st(b),st(c)],[['ok',null],['ok',null],['held','unsure']]);
    is((await W5.call('GET','avatar/a',undefined,b)).status,200,'allowed but not published');
  });
  await t('checked again: a block is a block, and what the owner removed while the check ran stays removed',async function(){
    const W6=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test'}}), db=W6.DB.db;
    const worker=(await import(path.join(__dirname,'..','worker','index.js'))).default;
    const cron=async()=>{const w=[];await worker.scheduled({},W6.env,{waitUntil:p=>w.push(p)});await Promise.all(w)};
    const a=W6.user('a'), b=W6.user('b'), o=W6.owner('boss');
    REPLY='down'; await W6.call('POST','avatar',{data:b64(tagged(J256,'re-a'))},a);
    REPLY=V('block','nudity'); await cron();
    is(Object.values(db.prepare('SELECT status,data FROM photo_mod WHERE ref=?').get(a.id)),['blocked',null]);
    REPLY='down'; await W6.call('POST','avatar',{data:b64(tagged(J256,'re-b'))},b);
    REPLY='allow'; HOLD=async()=>{HOLD=null;await W6.call('POST','reports/photo',{kind:'avatar',ref:b.id,action:'remove'},o)};
    await cron();
    is(db.prepare('SELECT status FROM photo_mod WHERE ref=?').get(b.id).status,'blocked');
    is(db.prepare('SELECT COUNT(*) n FROM avatars').get().n,0,'published after the owner removed it');
  });

  /* ---------- the owner ---------- */
  await t('the owner sees held photos with the picture; allow publishes, remove does not; nobody else may',async function(){
    const q=await W.call('GET','reports',undefined,boss);
    is(q.status,200); ok(q.data.photos.length>=8,'held photos: '+q.data.photos.length);
    const p=q.data.photos.find(x=>x.why==='unsure'); ok(p&&p.data&&p.about,'no picture or author');
    is((await W.call('GET','reports',undefined,ivan)).status,403);
    is((await W.call('POST','reports/photo',{kind:'avatar',ref:p.ref,action:'allow'},ivan)).status,403);
    is((await W.call('POST','reports/photo',{kind:'avatar',ref:p.ref,action:'allow'},boss)).status,200);
    is((await seen(p.about)).status,200,'allowed but not published');
    const p2=q.data.photos.find(x=>x.why==='mixed');
    is((await W.call('POST','reports/photo',{kind:'avatar',ref:p2.ref,action:'remove'},boss)).status,200);
    is((await seen(p2.about)).status,404);
    const m=row('avatar',p2.ref); is([m.status,m.data],['blocked',null]);
    is((await W.call('POST','reports/photo',{kind:'avatar',ref:p2.ref,action:'allow'},boss)).status,404,'a decided photo decided again');
    const f=await W.call('GET','friends',undefined,boss); ok(f.data.reports>=6,'the count does not include held photos: '+f.data.reports);
  });
  await t('the owner\'s queue: reports for sexual content first, then the oldest; photos that may involve a minor first',async function(){
    const W4=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test'}});
    const a=W4.user('a'), b=W4.user('b'), c=W4.user('c'), o=W4.owner('boss');
    await W4.call('POST','reports',{kind:'user',id:'c',reason:'spam'},a);
    await W4.call('POST','reports',{kind:'user',id:'a',reason:'abuse'},b);
    await W4.call('POST','reports',{kind:'user',id:'b',reason:'sexual'},c);
    W4.DB.db.prepare("UPDATE reports SET created_at = CASE reason WHEN 'spam' THEN 1 WHEN 'abuse' THEN 2 ELSE 3 END").run();
    const ins=(ref,cat,at)=>W4.DB.db.prepare("INSERT INTO photo_mod (kind,ref,user_id,sha,data,status,category,why,at) VALUES ('workout',?,?,?,?,'held',?,'unsure',?)").run(ref,a.id,ref,b64(J256),cat,at);
    ins('w-old',null,1); ins('w-sex','sexual',3); ins('w-minor','sexual_minor',4); ins('w-none','none',2);
    const q=await W4.call('GET','reports',undefined,o);
    is(q.data.reports.map(r=>r.reason),['sexual','spam','abuse']);
    is(q.data.photos.map(p=>p.ref),['w-minor','w-sex','w-old','w-none']);
  });

  /* ---------- minors ---------- */
  await t('a 17-year-old\'s photo is still checked: the child-safety brief goes first, the log has codes only',async function(){
    REPLY='allow'; const n=SENT.length;
    const r=await W.call('POST','avatar',{data:b64(pic)},teen);
    is([r.status,r.data.mod],[200,'ok']);
    is(SENT.length-n,1,'the adult cache answered a minor');
    ok(/^The person using this fitness app may be 16 or 17/.test(SENT[SENT.length-1].body.system),'no child-safety brief first');
    const log=W.DB.db.prepare('SELECT kind,code FROM ai_minor_log WHERE user_id=? ORDER BY rowid').all(teen.id).map(x=>x.kind+':'+x.code);
    is(log,['photo_mod:call','photo_mod:allow']);
  });
  await t('a sexual photo from an account marked under 18 is blocked and the owner is alerted at once, by hash',async function(){
    REPLY=V('block','sexual'); const p=tagged(J256,'teen-block');
    const r=await W.call('POST','avatar',{data:b64(p)},teen);
    is([r.status,r.data.error],[422,'photo.blocked']);
    ok(W.DB.db.prepare('SELECT 1 FROM owner_alerts WHERE k LIKE ?').get('csam:'+sha(p)+':%'),'no urgent alert');
    is(W.DB.db.prepare('SELECT code FROM ai_minor_log WHERE user_id=? ORDER BY rowid DESC').get(teen.id).code,'block');
  });
  await t('an adult\'s photo the model says sexualises a minor: blocked and alerted; an adult\'s nudity is blocked without the alert',async function(){
    REPLY=V('block','sexual_minor'); const p=tagged(J256,'adult-minor');
    is((await W.call('POST','avatar',{data:b64(p)},masha)).status,422);
    ok(W.DB.db.prepare('SELECT 1 FROM owner_alerts WHERE k LIKE ?').get('csam:'+sha(p)+':%'),'no urgent alert');
    REPLY=V('block','nudity'); const q=tagged(J256,'adult-nude');
    is((await W.call('POST','avatar',{data:b64(q)},masha)).status,422);
    ok(!W.DB.db.prepare('SELECT 1 FROM owner_alerts WHERE k LIKE ?').get('csam:'+sha(q)+':%'),'an adult\'s nudity is not a child-safety alert');
  });

  /* ---------- a workout's photo ---------- */
  await t('a workout photo: only under one\'s own workout, checked, published to workout_photos on allow',async function(){
    await W.call('POST','workouts',{workouts:[{id:'wk1',date:'2026-12-01',title:'Push',sets:10}]},ivan);
    REPLY=V('allow','fitness_skin');
    is((await W.call('POST','photo',{kind:'workout',ref:'wk1',data:b64(FIT)},masha)).status,404,'someone else\'s workout');
    const r=await W.call('POST','photo',{kind:'workout',ref:'wk1',data:b64(FIT)},ivan);
    is([r.status,r.data.mod],[200,'ok']);
    const w=W.DB.db.prepare('SELECT data,user_id FROM workout_photos WHERE workout_id=?').get('wk1');
    is([w.user_id,w.data],[ivan.id,'data:image/jpeg;base64,'+b64(FIT)]);
    REPLY=V('block','sexual');
    await W.call('POST','workouts',{workouts:[{id:'wk2',date:'2026-12-02',title:'Pull',sets:10}]},ivan);
    const b=await W.call('POST','photo',{kind:'workout',ref:'wk2',data:b64(tagged(FIT,'wk2'))},ivan);
    is([b.status,b.data.error],[422,'photo.blocked']);
    ok(!W.DB.db.prepare('SELECT 1 FROM workout_photos WHERE workout_id=?').get('wk2'),'a blocked photo was published');
    is((await W.call('GET','photo?kind=workout&ref=wk2',undefined,ivan)).data.status,'blocked');
    is((await W.call('POST','photo',{kind:'workout',ref:'wk1',data:'data:image/png;base64,AAAA'},ivan)).data.error,'photo.type');
  });

  /* ---------- words ---------- */
  await t('a sexual comment, message, name or nickname is refused with text.sexual; an ordinary one goes',async function(){
    is((await W.call('POST','comments',{workout_id:'wk1',body:'send nudes'},masha)).data.error,'text.sexual');
    is((await W.call('POST','comments',{workout_id:'wk1',body:'Strong chest day 💪'},masha)).status,200);
    is((await W.call('POST','messages',{to:'ivan',body:'скинь нюдси'},masha)).data.error,'text.sexual');
    is((await W.call('POST','messages',{to:'ivan',body:'Йдемо на присід завтра?'},masha)).status,200);
    is((await W.call('POST','me',{name:'OnlyFans Queen'},masha)).data.error,'text.sexual');
    is((await W.call('POST','me',{name:'Masha',handle:'porn_star'},masha)).data.error,'text.sexual');
    is((await W.call('POST','me',{name:'Masha Lifts'},masha)).status,200);
  });
  await t('a sexual workout title is not shared: the workout is, without its title, and the answer names it',async function(){
    const r=await W.call('POST','workouts',{workouts:[{id:'wk3',date:'2026-12-03',title:'Pornhub legs',sets:5},{id:'wk4',date:'2026-12-04',title:'Legs',sets:5}]},ivan);
    is(r.data,{saved:2,refused:[],untitled:['wk3']});
    is(W.DB.db.prepare('SELECT title FROM workouts WHERE id=?').get('wk3').title,'');
    is(W.DB.db.prepare('SELECT title FROM workouts WHERE id=?').get('wk4').title,'Legs');
  });

  /* ---------- erasing ---------- */
  await t('erasing an account takes its photos waiting for review with it (GDPR Art. 17)',async function(){
    const A=await import(path.join(__dirname,'..','worker','account.js'));
    const names=A.ERASE.map(x=>x[0]); ok(names.indexOf('photo_mod')>=0,'photo_mod is not erased');
    const sql=A.ERASE.find(x=>x[0]==='photo_mod')[1];
    const u=W.user('gone'); W.DB.db.prepare("INSERT INTO photo_mod (kind,ref,user_id,sha,data,status,at) VALUES ('avatar',?,?,?,?,'held',1)").run(u.id,u.id,'s',b64(J256));
    W.DB.db.prepare(sql.replace(/\?1/g,'?')).run(u.id,u.id);
    ok(!row('avatar',u.id),'still there');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
