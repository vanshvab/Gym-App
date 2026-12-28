/* OVERHUMAN — each supplement's own reminder: when it comes, how often again, what a locked phone shows.

   Ivan, 28 Dec 2026: «Коли воно має прилітати, як воно має прилітати і так далі». Counted is what reaches the push
   service, on the phone and server of test/supp-phone.js, with the cron every 5 minutes. Every hour is worked out by hand:
   09:00, "again in 10 minutes, twice" is 09:00, 09:10, 09:20 and nothing after; a tick or a skip ends it.
     node test/supp-reminder-own.test.js */
const {Real,at,phone,start}=require('./supp-phone.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a).slice(0,400)+' want '+JSON.stringify(b).slice(0,400))}
const T0='2026-12-24T08:00:00+01:00', D='2026-12-24', daily={kind:'daily',start:D};
async function go(rec,rem,now){
  const s=await start(now||T0); s.W.step=5; s.id=await s.p.add(Object.assign({n:'Own',sched:daily,times:['09:00']},rec));
  s.rem=async(o,id)=>{s.p.run('suppRemPut("'+(id||s.id)+'",Object.assign(suppRem("'+(id||s.id)+'"),'+JSON.stringify(o)+'));save();suppSync()');await s.p.settle()};
  if(rem)await s.rem(rem); return s;
}
const hours=(W,d)=>W.got().filter(x=>x.startsWith(d)).map(x=>x.slice(11));
const T=h=>D+'T'+h+':00+01:00', END='2026-12-24T23:55:00+01:00';
(async()=>{
for(const [what,rem,want] of [
  ['nothing chosen: at its time and once more in an hour, as always',null,['09:00','10:00']],
  ['again in 10 minutes, twice',{rep:10,repN:2},['09:00','09:10','09:20']],
  ['again in 30 minutes, once',{rep:30,repN:1},['09:00','09:30']],
  ['again in 30 minutes, twice',{rep:30,repN:2},['09:00','09:30','10:00']],
  ['again in an hour, twice',{rep:60,repN:2},['09:00','10:00','11:00']],
  ['not again',{repN:0},['09:00']],
  ['switched off for this entry',{on:false},[]]
])await t(what,async()=>{const {W}=await go({},rem);await W.until(END);is(hours(W,D),want)});

await t('nobody can ask for more than twice, or for every minute: the phone and the server both keep to it',async()=>{
  const {W,me,p,id,rem}=await go({}); await rem({rep:1,repN:50}); is(p.run('JSON.stringify(suppRem("'+id+'"))'),JSON.stringify({on:true,show:'',rep:60,repN:1,until:''}));
  await W.call('POST','supps',{on:true,tz:'Europe/Oslo',items:[{date:D,time:'09:00',id:'x',taken:false,rep:[1,50]}]},me);
  await W.until(END); is(hours(W,D),['09:00','10:00']);
});
for(const [what,v] of [['a tick',true],['a skip',false]])await t(what+' stops the next one, made on another device too',async()=>{
  const {W,me,p,id}=await go({},{rep:10,repN:2}); await W.until(T('09:05')); is(hours(W,D),['09:00']);
  const q=await phone(W,me,Object.assign({},p.mem)).open(); q.run('suppMark("'+id+'",today(),'+v+');save();suppSync()'); await q.settle();
  await W.until(END); is(hours(W,D),['09:00']);
});
await t('three times a day: each dose has its own, and a tick ends only the one it is for',async()=>{
  const {W,p,id}=await go({times:['09:00','13:00','19:00']},{rep:30,repN:1});
  await W.until(T('09:10')); p.run('suppMark("'+id+'",today(),true);save();suppSync()'); await p.settle();
  await W.until(END); is(hours(W,D),['09:00','13:00','13:30','19:00','19:30']);
});
await t('late in the evening: it is said again after midnight, and the next evening begins anew',async()=>{
  const {W}=await go({times:['23:50']},{rep:30,repN:2}); await W.until('2026-12-26T12:00:00+01:00');
  is(W.got(),['2026-12-24 23:50','2026-12-25 00:20','2026-12-25 00:50','2026-12-25 23:50','2026-12-26 00:20','2026-12-26 00:50']);
});
await t('the clocks go forward: 02:30 with no second reminder is not lost, it comes at 03:00',async()=>{
  const {W}=await go({sched:{kind:'daily',start:'2027-03-28'},times:['02:30']},{repN:0},'2027-03-27T12:00:00+01:00');
  await W.until('2027-03-29T12:00:00+02:00'); is(W.got(),['2027-03-28 03:00','2027-03-29 02:30']);
});
await t('the clocks go back: 02:30 is said once',async()=>{
  const {W}=await go({sched:{kind:'daily',start:'2027-10-31'},times:['02:30']},{repN:0},'2027-10-30T12:00:00+02:00');
  await W.until('2027-10-31T12:00:00+01:00'); is(W.got(),['2027-10-31 02:30']);
});
await t('another time zone: 09:00 is 09:00 there, with its own repeat',async()=>{
  const {W,p}=await go({},{rep:10,repN:1}); process.env.TZ='America/New_York'; await p.fire('visibilitychange');
  await W.until('2026-12-24T23:00:00-05:00'); is(W.got('America/New_York'),['2026-12-24 09:00','2026-12-24 09:10']); process.env.TZ='Europe/Oslo';
});
await t('quiet until 27 December: nothing before, back by itself on the day, with the app closed',async()=>{
  const {W}=await go({},{until:'2026-12-27',repN:0}); await W.until('2026-12-28T12:00:00+01:00'); is(W.got(),['2026-12-27 09:00','2026-12-28 09:00']);
});
await t('quiet until a day further than the plan reaches: that day comes, for an own entry and for one of the ready list',async()=>{
  const {W,p,rem}=await go({},{until:'2027-02-20',repN:0});
  p.run('suppAdd("zma");suppSet("zma",{time:"12:00"});save()'); await rem({until:'2027-02-21',repN:0},'zma');
  await W.until('2027-02-22T00:00:00+01:00'); is(W.got(),['2027-02-20 09:00','2027-02-21 12:00']);
});
await t('a course of 1 week on, 1 off keeps its weeks through a pause',async()=>{
  const {W}=await go({sched:{kind:'cycle',on:1,off:1,start:D}},{until:'2026-12-29',repN:0}); await W.until('2027-01-09T00:00:00+01:00');
  is(W.got().map(x=>x.slice(0,10)),['2026-12-29','2026-12-30','2027-01-07','2027-01-08']);
});
await t('put off for 30 minutes at 09:05: 09:35 and its own repeat, nothing in between, and tomorrow at 09:00 again',async()=>{
  const {W,p,id}=await go({},{rep:10,repN:1}); await W.until(T('09:05'));
  is(p.run('suppSnooze("'+id+'",30,9*60+5)'),'09:35'); p.run('save();suppSync()'); await p.settle();
  await W.until('2026-12-25T09:05:00+01:00'); is(W.got(),['2026-12-24 09:00','2026-12-24 09:35','2026-12-24 09:45','2026-12-25 09:00']);
});
await t('put off past midnight; only a dose whose time has come, and not a ticked one',async()=>{
  const {W,p,id}=await go({times:['23:50']},{repN:0}); is(p.run('suppSnooze("'+id+'",30,23*60)'),null);
  await W.until('2026-12-24T23:55:00+01:00'); is(p.run('suppSnooze("'+id+'",30,23*60+55)'),'00:25'); p.run('save();suppSync()'); await p.settle();
  await W.until('2026-12-25T12:00:00+01:00'); is(W.got(),['2026-12-24 23:50','2026-12-25 00:25']);
  p.run('suppMark("'+id+'",today(),true)'); is(p.run('suppSnooze("'+id+'",30,23*60+55)'),null);
});

/* ---------- what a locked phone shows ---------- */
const stored=(W,me)=>JSON.parse(W.plan(me).items).map(x=>[x.name||null,x.show===true]);
await t('the name goes to the server only for the entry that asked; the other stays nameless there',async()=>{
  const {W,me,p,id,rem}=await go({note:'for the winter'}); const b=await p.add({n:'Second',note:'why',sched:daily,times:['09:00']});
  is(stored(W,me),[[null,false],[null,false]].slice(0,stored(W,me).length));
  await rem({show:'name'}); const s=W.plan(me).items;
  ok(/Own/.test(s)&&!/Second/.test(s),s); ok(b);
  await W.until(T('09:05')); is(hours(W,D),['09:00','09:00'],'one with the name, one without');
});
await t('the common switch, on or off, answers for every entry again',async()=>{
  const {W,me,p,id,rem}=await go({}); await rem({show:'name'}); ok(/Own/.test(W.plan(me).items));
  p.run('suppNamesSet("0")'); await p.settle(); ok(!/Own/.test(W.plan(me).items)); is(p.run('suppRem("'+id+'").show'),'');
  await rem({show:'none'}); ok(!/Own/.test(W.plan(me).items)); p.run('suppNamesSet("1")'); await p.settle(); ok(/Own/.test(W.plan(me).items));
});
await t('the note never leaves with the plan, whatever is chosen, and the server would not keep one',async()=>{
  const {W,me,p,rem}=await go({note:'SECRET WORDS'}); await rem({show:'note'}); p.run('suppNamesSet("1")'); await p.settle();
  ok(!/SECRET/.test(JSON.stringify(p.sent))); ok(/Own/.test(W.plan(me).items));
  p.sent.items.forEach(x=>{x.note='SECRET WORDS'}); await W.call('POST','supps',p.sent,me); ok(!/SECRET|note/.test(W.plan(me).items));
});
await t('without names the plan is days, times, ticks and the rule of a repeat: nothing that says which entry it is',async()=>{
  const {W,me,p,rem}=await go({}); p.run("suppAdd('creatine');suppAdd('iron');suppSet('creatine',{time:'09:00'});save();suppSync()"); await rem({rep:10,repN:2});
  is([...new Set([].concat(...p.sent.items.map(x=>Object.keys(x).filter(k=>x[k]!==''))))].sort(),['date','rep','taken','time']);
  ok(p.sent.items.length>100); is([...new Set([].concat(...JSON.parse(W.plan(me).items).map(Object.keys)))].sort(),['date','days','rep','taken','time']);
  p.sent.items.forEach(x=>{x.id='creatine';x.name='Creatine'}); await W.call('POST','supps',p.sent,me); ok(!/reatine/.test(W.plan(me).items),'an older app sends the id: it is not kept');
});
await t('two nameless doses of one minute, each with its own repeat: one push, then each repeat at its own time, none after its tick',async()=>{
  const {W,p,id,rem}=await go({}); await rem({rep:10}); const b=await p.add({n:'Second',sched:daily,times:['09:00']});
  await W.until(T('09:20')); is(hours(W,D),['09:00','09:10']); p.run('suppMark("'+id+'",today(),true);save();suppSync()'); await p.settle();
  await W.until(T('12:00')); is(hours(W,D),['09:00','09:10','10:00']); ok(b);
});
await t('the plan of an earlier app, with an id and no name, then the new one: 09:00 rang once, and only its second word comes at 10:00',async()=>{
  const {W,me,p,id}=await go({}); await p.settle();
  const old=JSON.parse(JSON.stringify(p.sent)); old.items.forEach(x=>{x.id='creatine';x.name=''});
  W.DB.db.prepare('UPDATE supp_plans SET items = ? WHERE user_id = ?').run(JSON.stringify(old.items),me.id);
  await W.until(T('09:05')); is(hours(W,D),['09:00']);
  p.run('suppSync()'); await p.settle(); ok(!/creatine/.test(W.plan(me).items));
  await W.until(T('12:00')); is(hours(W,D),['09:00','10:00']); ok(id);
});
await t('names switched on, then off, five minutes after a reminder: it is not said again under the other key',async()=>{
  const {W,p}=await go({}); await W.until(T('09:05')); is(hours(W,D),['09:00']);
  p.run('suppNamesSet("1")'); await p.settle(); await W.until(T('09:12')); p.run('suppNamesSet("0")'); await p.settle();
  await W.until(T('12:00')); is(hours(W,D),['09:00','10:00']);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
