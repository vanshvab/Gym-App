/* The crons themselves, against a fake D1, with one item due right now.
   Guards the bug where a local variable named L hid the L('uk','en') helper:
   measurement and supplement pushes threw on every run and nothing was sent. */
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
(async()=>{
  const P=await import('../worker/push.js');
  const n=new Date(), D=n.toISOString().slice(0,10), T=String(n.getUTCHours()).padStart(2,'0')+':'+String(n.getUTCMinutes()).padStart(2,'0');
  const writes=[];
  const rows={reminders:[{user_id:'u',kind:'measure',on_:1,due:D,hour:0,tz:'UTC',sends:0,last_sent:null}],
    supp_plans:[{user_id:'u',on_:1,tz:'UTC',items:JSON.stringify([{date:D,time:T,name:'Creatine',id:'c'}]),sent:'{}'}],
    plans:[{user_id:'u',kind:'water',on_:1,tz:'UTC',items:JSON.stringify([{date:D,time:T}]),sent:'{}'}]};
  const stmt=sql=>({bind(){return this},async run(){writes.push(sql);return{}},async first(){return null},async all(){
    if(/FROM reminders/.test(sql))return{results:rows.reminders};
    if(/FROM supp_plans/.test(sql))return{results:rows.supp_plans};
    if(/FROM plans/.test(sql))return{results:rows.plans};
    return{results:[]}}});
  const env={DB:{prepare:stmt,batch:async()=>[]}};
  const hr=n.getUTCHours();
  for(const [name,fn] of [['reminders',P.runReminders],['supplements',P.runSupps],['plans',P.runPlans],['invites',P.runInviteSoon]]){
    let err=null;try{await fn(env,'https://x')}catch(e){err=e}
    ok(!err,name+' cron runs without throwing'+(err?': '+err.message:''));
  }
  if(hr>=8&&hr<22)ok(writes.some(w=>/UPDATE reminders SET sends/.test(w)),'a due measurement reminder is counted as sent');
  ok(writes.some(w=>/UPDATE supp_plans SET sent/.test(w)),'a due supplement is marked sent');
  ok(writes.some(w=>/UPDATE plans SET sent/.test(w)),'a due water slot is marked sent');
  /* the supplement times have a cron of their own: both start at :00, and a dose must not be sent by both */
  const toml=require('fs').readFileSync(require('path').join(__dirname,'..','wrangler.toml'),'utf8'), lists=[...toml.matchAll(/^crons = (\[.*\])$/gm)].map(m=>JSON.parse(m[1]));
  const W=(await import('../worker/index.js')).default, src=W.scheduled.toString();
  ok(lists.length===2&&lists.every(l=>l.join()==='*/15 * * * *,*/5 * * * *'),'both crons are asked for, on both accounts');
  ok((src.match(/runSupps\(/g)||[]).length===1&&/SUPP_CRON[^\n]*runSupps\([^\n]*return/.test(src),'the 5-minute one sends supplements and nothing else, the other never does');
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
