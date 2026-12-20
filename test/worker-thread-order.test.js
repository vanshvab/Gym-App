/* OVERHUMAN — two messages sent in the same millisecond read back in the order they were sent.

   CI, 20 Dec (PR #202, worker-chat-gate.test.js): «hello» then «hi back», sent
   one after the other, came back as ["hi back","hello"]. The thread is read
   ORDER BY created_at DESC and reversed; two messages with the same
   created_at had no second key, so SQLite was free to give them in either
   order and a reply could be drawn above the message it answers. The order
   they were written in (rowid) now settles a tie.

   Through the real Worker over the real schema (test/worker-harness.js). The
   rows are written with one shared created_at, as two sends in one
   millisecond are, in the order a person sent them. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bohdan=W.user('bohdan','Bohdan');
  await W.call('POST','friends/request',{handle:'bohdan'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bohdan);
  const at=Date.now()-60000;
  /* ids that sort the other way round from the order of sending, so neither the id nor luck can stand in for it */
  const sent=[['z1',anna,bohdan,'hello'],['y2',bohdan,anna,'hi back'],['x3',anna,bohdan,'gym at 6?'],['w4',bohdan,anna,'yes']];
  sent.forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],at));
  const want=sent.map(r=>r[3]);
  await t('two messages sent in the same millisecond read back in the order they were sent (both sides)',async()=>{
    is((await W.call('GET','messages?with=bohdan',undefined,anna)).data.messages.map(m=>m.body),want,'Anna');
    is((await W.call('GET','messages?with=anna',undefined,bohdan)).data.messages.map(m=>m.body),want,'Bohdan');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
