/* What the server hands one person about others, and what a weekly report
   may cost — run against the real Worker and the real schema
   (test/worker-harness.js). Each block is named after what a person saw.

     node test/worker-social-preview.test.js                                 */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const friends=async(W,a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};

/* ---------- the unread-message preview ----------
   The count of unread messages left out people who were no longer friends,
   but the preview line under it showed the newest unread message from
   anyone — a blocked person's included. */
t('the message preview never shows a message from someone you blocked',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await friends(W,a,b); await friends(W,a,c);
  await W.call('POST','messages',{to:'anna',body:'hei fra carl'},c);
  await W.call('POST','messages',{to:'anna',body:'stygg melding'},b);
  let p=(await W.call('GET','pulse',undefined,a)).data;
  is([p.unread,p.last&&p.last.handle],[2,'bjorn'],'before: the newest is shown');
  is((await W.call('POST','blocks',{handle:'bjorn'},a)).data,{status:'blocked'});
  p=(await W.call('GET','pulse',undefined,a)).data;
  is(p.unread,1,'the count leaves him out');
  is([p.last&&p.last.handle,p.last&&p.last.body],['carl','hei fra carl'],'and so does the preview');
});

t('the message preview never shows a message from someone who is no longer a friend',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await friends(W,a,b);
  await W.call('POST','messages',{to:'anna',body:'hei'},b);
  ok((await W.call('GET','pulse',undefined,a)).data.last,'before: shown');
  await W.call('DELETE','friends',{handle:'bjorn'},a);
  const p=(await W.call('GET','pulse',undefined,a)).data;
  is([p.unread,p.last],[0,null]);
});

/* ---------- the weekly report ----------
   "One generation a week" was keyed by the week the phone sent, so another
   date was another free report. The server now also counts by its own
   clock: no more than 2 new reports in any 7 days. */
const week=d=>({week:d,lang:'en',facts:{week:d,sessions:{done:3,plan:4},weight:null,food:null,volume:[],lifts:[],recovery:null,photos:null,decisions:[]}});
const AI={AI_IMPORT_KEY:'sk-claude',AI_IMPORT_MODEL:'claude-haiku-4-5',AI_PROVIDERS:'claude'};
t('another week\'s date does not buy a third weekly report in 7 days',async()=>{
  let calls=0;
  const net=async url=>{
    if(String(url)!=='https://api.anthropic.com/v1/messages')throw new Error('network unavailable in tests');
    calls++;
    return new Response(JSON.stringify({content:[{type:'text',text:JSON.stringify({good:['A full week.'],bad:[],focus:['Keep going.']})}],usage:{input_tokens:900,output_tokens:60}}),{status:200,headers:{'content-type':'application/json'}});
  };
  const W=await boot({env:AI,net}), a=W.user('anna');
  const r1=await W.call('POST','ai/weekly',week('2026-12-01'),a);
  ok(r1.data.focus,'this week\'s report: '+JSON.stringify(r1.data));
  ok((await W.call('POST','ai/weekly',week('2026-12-01'),a)).data.stored,'asked again: the stored one, free');
  ok((await W.call('POST','ai/weekly',week('2026-12-03'),a)).data.focus,'a report day moved: one more');
  is((await W.call('POST','ai/weekly',week('2026-11-24'),a)).data,{off:true,reason:'week'},'a third date in 7 days');
  is(calls,2,'calls to the provider');
  W.DB.db.prepare('UPDATE ai_weekly SET created_at=created_at-? WHERE user_id=?').run(7*864e5+1000,a.id);
  ok((await W.call('POST','ai/weekly',week('2026-12-08'),a)).data.focus,'next week works');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
