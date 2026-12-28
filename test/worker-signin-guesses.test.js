/* A code sent by email (sign-in, deleting the account) allows only so many
   guesses, however the guesses arrive — run against the real Worker and the
   real schema (test/worker-harness.js).

   Guesses sent at the same moment used to each read the count before any of
   them added to it, so a burst of parallel answers got far more tries than
   the 5 per code and 15 a day. And the network limit counted each IPv6
   address on its own, though one connection is handed a whole /64.

     node test/worker-signin-guesses.test.js                                 */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The letter as Resend receives it, with Resend's documented reply. */
function mailbox(){
  const box=[];
  const net=async(url,init)=>{
    if(String(url)==='https://api.resend.com/emails'){box.push(JSON.parse(init.body));
      return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}
    throw new Error('network unavailable in tests');
  };
  const code=()=>{const m=box[box.length-1];return(m.subject.match(/\b(\d{6})\b/)||(m.html.match(/>(\d{6})</)||[]))[1]};
  return{box,net,code};
}
const MAILENV={RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'};
const wrongFor=c=>c==='000000'?'111111':'000000';
/* Each from its own address, so the per-network limit (40 in 15 minutes)
   is not what stops them: only the per-code and per-day counts are. */
const from=i=>({'cf-connecting-ip':'198.51.100.'+(i+1)});

t('twenty wrong sign-in codes sent at once get no more than 5 tries',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  await W.call('POST','auth/request',{email:e});
  const wrong=wrongFor(M.code());
  const rs=await Promise.all(Array.from({length:20},(_,i)=>W.call('POST','auth/verify',{email:e,code:wrong},null,from(i))));
  const compared=rs.filter(r=>r.status===401).length;
  is(compared,5,'answers judged as a wrong code');
  is(rs.filter(r=>r.status===429).length,15,'the rest are refused');
  is(W.DB.db.prepare('SELECT attempts FROM login_codes WHERE email=?').get(e).attempts,5,'the count');
});

t('parallel wrong codes across new codes stop at 15 a day',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  let compared=0;
  for(let k=0;k<4;k++){
    await W.call('POST','auth/request',{email:e});
    const wrong=wrongFor(M.code());
    const rs=await Promise.all(Array.from({length:12},(_,i)=>W.call('POST','auth/verify',{email:e,code:wrong},null,from(i))));
    compared+=rs.filter(r=>r.status===401).length;
  }
  is(compared,15,'wrong codes judged in the day');
  await W.call('POST','auth/request',{email:e});
  is((await W.call('POST','auth/verify',{email:e,code:M.code()})).status,429,'even the right one is refused after that');
});

t('the right code still signs in, and its try is not counted as a wrong one',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  await W.call('POST','auth/request',{email:e});
  const good=M.code();
  for(let i=0;i<4;i++)is((await W.call('POST','auth/verify',{email:e,code:wrongFor(good)})).status,401);
  const r=await W.join(W.call('POST','auth/verify',{email:e,code:good,date:1}));
  is(r.status,200,'the 5th try, the right code'); ok(r.data.token);
  is(W.DB.db.prepare('SELECT attempts FROM login_codes WHERE email=?').get(e).attempts,4,'four wrong ones on record');
  is((await W.call('POST','auth/verify',{email:e,code:good})).status,401,'and it is used once');
});

t('twenty wrong account-deletion codes sent at once get no more than 5 tries',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), a=W.user('anna');
  await W.call('POST','account/erase/request',{},a);
  const good=M.code(), wrong=wrongFor(good);
  ok(/^\d{6}$/.test(good),'the letter carries the code');
  const rs=await Promise.all(Array.from({length:20},()=>W.call('POST','account/erase',{code:wrong},a)));
  is(rs.filter(r=>r.data&&r.data.error==='erase.code').length,4,'judged wrong with tries left');
  is(rs.filter(r=>r.status===429).length,16,'locked');
  is((await W.call('POST','account/erase',{code:good},a)).data.error,'erase.locked','the right code no longer works');
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM users WHERE id=?').get(a.id).c,1,'the account is still there');
});

t('addresses in one IPv6 /64 share the network limit',async()=>{
  const W=await boot();
  for(let i=0;i<40;i++){
    const r=await W.call('POST','auth/verify',{email:'a'+i+'@example.no',code:'123456'},null,{'cf-connecting-ip':'2001:db8:7:9:'+(i+1).toString(16)+'::1'});
    is(r.status,401,'call '+(i+1));
  }
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,{'cf-connecting-ip':'2001:0db8:0007:0009:ffff:ffff:ffff:fffe'})).status,429,'the 41st from the same /64');
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,{'cf-connecting-ip':'2001:db8:7:a::1'})).status,401,'the next /64 is another network');
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,{'cf-connecting-ip':'203.0.113.7'})).status,401,'an IPv4 address is its own');
});

t('an IPv4 address is still counted on its own',async()=>{
  const W=await boot();
  for(let i=0;i<40;i++)is((await W.call('POST','auth/verify',{email:'a'+i+'@example.no',code:'123456'},null,{'cf-connecting-ip':'203.0.113.'+(i%2?7:8)})).status,401);
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,{'cf-connecting-ip':'203.0.113.9'})).status,401,'a neighbour address is not limited');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
