/* OVERHUMAN — the logger as Ivan saw it on his iPhone (table row 83), Barbell Row

   What he saw:
     1. the header read "D1 · D1 - Upper Heavy · W…" — the plan's day was
        named "D1 - Upper Heavy" (as a routine is named in Hevy) and the app put
        its own D1 in front, so the line doubled and ran off an SE;
     2. a warm-up the app made itself — 27.5 kg × 8 before 70 kg — carried the
        yellow "27.5 kg does not fit the 5 kg steps you have loaded this
        movement in so far / It is correct";
     3. an empty grey square left of the exercise's name, where the photo
        should be.

   Expected values, worked out by hand:
     · dayBare: a leading day number (D1, Д1, Day 1, День 1, Dag 1) with its
       dash, dot, colon, slash or space is dropped; a name that is only the
       number stays. Ivan's real Hevy titles (fixtures/real/hevy-ivan-anon.csv)
       begin "D1 / CUT MESO1 W1 / …" — that prefix goes too.
     · the header for day 1 "D1 - Upper Heavy", week 4: "Д1 · Upper Heavy · Т4" /
       "D1 · Upper Heavy · W4", and it fits its line on an iPhone SE (375 pt).
     · a barbell warm-up is a load the gym's bar and plates make. Bar 20, the
       usual plates down to 1.25: 40 % of 70 = 28 → 27.5 (20 + 2 × 3.75).
       The same gym without 1.25 kg plates loads in 5 kg steps: 28 → 30.
       60 % of 70 = 42 → 42.5 / 40; 80 % = 56 → 55 / 55. (The 70 kg is from
       Ivan's real log: his Bent Over Row working sets are 70 kg.)
     · Ivan's real Bench Press (Barbell) working sets are 80/90/100/110 kg, so
       his step there is 10 kg (gcd). A warm-up before 80 kg is 32.5 / 47.5 /
       65 — none on a 10 kg step — and the check stays silent on all of them.
       A working set of 85 kg typed by hand is still questioned (the check
       itself is not switched off), and a hand-typed 32.3 kg warm-up is
       questioned too (no plates make it).
     · warm-ups never feed the profile the step is learned from.
     · the picture beside the name is never an empty square: with the photo
       host unreachable (as offline) and with it served, the mannequin (or the
       equipment drawing) is what shows — since 15 Dec no photo is asked for. The service worker is blocked here
       so the page's own requests for the photo can be answered by the test
       (a worker's fetches go past page.route).

     node test/logger-row83.test.js                                       */
const fs=require('fs'), path=require('path');
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* Ivan's real log: sessions of one movement's working sets, as profileOf reads them. */
function realRows(title){
  const lines=fs.readFileSync(path.join(__dirname,'fixtures/real/hevy-ivan-anon.csv'),'utf8').trim().split('\n');
  const split=l=>{const o=[];let cur='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(cur);cur=''}else cur+=ch}o.push(cur);return o};
  const head=split(lines[0]), ix=k=>head.indexOf(k), by={};
  lines.slice(1).map(split).forEach(r=>{
    if(r[ix('exercise_title')]!==title||r[ix('set_type')]!=='normal')return;
    const k=r[ix('start_time')];(by[k]=by[k]||{date:k,easy:false,sets:[]}).sets.push({w:+r[ix('weight_kg')],reps:+r[ix('reps')],rir:''});
  });
  return Object.values(by);
}

(async()=>{
  const bench=realRows('Bench Press (Barbell)');
  must(bench.length>=3&&new Set([].concat(...bench.map(r=>r.sets.map(s=>s.w)))).size>=3,'Ivan\'s real bench log should hold 3+ sessions and 3+ loads, got '+JSON.stringify(bench));
  const titles=[...new Set(fs.readFileSync(path.join(__dirname,'fixtures/real/hevy-ivan-anon.csv'),'utf8').split('\n').slice(1).map(l=>l.split(',')[0]))].filter(Boolean);
  must(titles.indexOf('D1 / CUT MESO1 W1 / Upper Heavy / RIR 3')>=0,'the real titles changed: '+titles.join(' | '));

  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:667},serviceWorkers:'block'}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;

    /* ---- 1. the day's number once ---- */
    if(lang==='uk'){
      const cases=[['D1 - Upper Heavy','Upper Heavy'],['D1 / CUT MESO1 W1 / Upper Heavy / RIR 3','CUT MESO1 W1 / Upper Heavy / RIR 3'],
        ['Д2 · Низ','Низ'],['Day 3 – Push','Push'],['День 4: Ноги','Ноги'],['d5 Arms','Arms'],
        ['D1','D1'],['Day 2','Day 2'],['Deadlift day','Deadlift day'],['Upper Heavy','Upper Heavy'],['D2D','D2D']];
      is(await a.value("("+JSON.stringify(cases)+").map(c=>dayBare(c[0]))"),cases.map(c=>c[1]),'dayBare drops a leading day number and nothing else');
    }
    must(await a.value("mesoWeek(ST.mesos.find(x=>x.active))")===4,'the lifter fixture should be in week 4');
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.days[0].name='D1 - Upper Heavy';save();return 1})()");
    await a.screen("NAV=[];ST.draft=null;beginDay(ST.mesos.find(x=>x.active),0,4)",'.logbar');
    const sub=await a.value("document.getElementById('barSub').textContent");
    is(sub,lang==='uk'?'Д1 · Upper Heavy · Т4':'D1 · Upper Heavy · W4',lang+': the header says the day once, for a day stored as "D1 - Upper Heavy"');
    is(await a.value("(function(){const e=document.getElementById('barSub');return e.scrollWidth<=e.clientWidth})()"),true,lang+': the header line fits on an iPhone SE');
    is(await a.value("ST.draft.dayName"),'D1 · Upper Heavy · W4',lang+': the stored dayName has the number once too');
    is(await a.value("draftTitle({title:{n:1,name:'D1 - Upper Heavy',w:4}})"),lang==='uk'?'Д1 · Upper Heavy · Т4':'D1 · Upper Heavy · W4',lang+': a workout started before the fix reads clean as well');
    is(await a.value("(function(){const m=newMeso({name:'x',plain:true,days:[{name:'D2 - Lower Heavy',slots:[{exId:'s_squat',sets:3}]}]});const n=m.days[0].name;ST.mesos=ST.mesos.filter(x=>x.id!==m.id);return n})()"),'Lower Heavy',lang+': a new plan stores the day without the number');

    /* ---- 2. warm-ups on the gym's plates, never questioned ---- */
    const ramp=await a.value("(function(){const e=exById('s_barbell_row');const A=warmupRamp(70,e).map(r=>r.w);const g=gymEdit();const keep=g.plates;g.plates=[25,20,15,10,5,2.5];const B=warmupRamp(70,e).map(r=>r.w);g.plates=keep;return[e.eq,A,B]})()");
    is(ramp,['barbell',[27.5,42.5,55],[30,40,55]],lang+': the Barbell Row warm-ups before 70 kg are loads this gym makes (with and without 1.25 kg plates)');
    const row=await a.value("(function(){const en=ST.draft.entries.find(e=>e.exId==='s_barbell_row');return en.sets.filter(s=>s.warm).map(s=>[s.w,s.gw])})()");
    is(row.length>0&&row.every(x=>x[0]===x[1]),true,lang+': each warm-up of the workout carries the weight the app chose ('+JSON.stringify(row)+')');
    const J="(function(rows){const P=profileOf(rows,null);const j=s=>{const v=judgeSet(Object.assign({rir:'',fail:false},s),{p:P,eq:'barbell',tgt:{w:80},i:3,others:[{i:4,w:80,reps:8,done:true}]});return v?v.flags.map(f=>f.code):[]};"+
      "return{step:P.step,ramp:warmupRamp(80,exById('s_bench_press')).map(r=>r.w),gen:warmupRamp(80,exById('s_bench_press')).map(r=>j({w:r.w,reps:8,warm:true,gw:r.w})),"+
      "hand:j({w:32.5,reps:8,warm:true}),work85:j({w:85,reps:8}),odd:j({w:32.3,reps:8,warm:true})}})";
    const v=await a.page.evaluate(new Function('rows','return '+J+'(rows)'),bench);
    is(v.step,10,lang+': Ivan\'s real bench log moves in 10 kg steps');
    is(v.ramp,[32.5,47.5,65],lang+': the bench warm-ups before 80 kg');
    is(v.gen,[[],[],[]],lang+': no warning on a warm-up the app chose, off the 10 kg step');
    is(v.hand,[],lang+': nor on the same warm-up typed by hand (a warm-up is not held to the working step)');
    is(v.work85,['step'],lang+': a working set off the step is still questioned');
    is(v.odd,['step'],lang+': a warm-up no plates can make is still questioned');
    const learn=await a.value("(function(){const id='s_barbell_row',before=exProfile(id).step;const en=ST.draft.entries.find(e=>e.exId===id);en.sets.forEach(s=>{if(s.warm){s.w=s.w+1.25;s.reps=8}else{s.w=s.w||70;s.reps=s.reps||8}s.done=true;s.rir=s.warm?'':2});const d=JSON.parse(JSON.stringify(ST.draft));ST.sessions.unshift(Object.assign({},d,{id:'probe83'}));const after=exProfile(id).step;ST.sessions=ST.sessions.filter(s=>s.id!=='probe83');return[before,after]})()");
    is(learn[0],learn[1],lang+': warm-ups do not move the learned step ('+JSON.stringify(learn)+')');

    /* ---- 3. the picture beside the name ---- */
    await p.route('https://cdn.jsdelivr.net/**',r=>r.abort());
    await a.screen("NAV=[];ST.draft=null;beginDay(ST.mesos.find(x=>x.active),0,4)",'.exhead .exthumb');
    await p.waitForTimeout(400);
    const off=await a.value("(function(){const b=document.querySelector('.exhead[data-ei=\"1\"] .exthumb');const i=b&&b.querySelector('i');const r=i&&i.getBoundingClientRect();return{ph:b.classList.contains('ph'),img:!!b.querySelector('img'),icon:!!(r&&r.width>8&&r.height>8&&getComputedStyle(i).visibility!=='hidden')}})()");
    /* Since 15 Dec (Ivan: «Всюди поки має бути манекен») the thumbnail asks for no photo at all: the mannequin is
       what shows, with the host down and with it up. Before, the box was a photo box ("ph") with the photo gone. */
    is(off,{ph:false,img:false,icon:true},lang+': photo host unreachable — the Barbell Row shows its picture, not an empty square');
    await p.unroute('https://cdn.jsdelivr.net/**');
    const jpg=fs.readFileSync(path.join(__dirname,'fixtures/avatar-256.jpg'));
    await p.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'image/jpeg',body:jpg,headers:{'access-control-allow-origin':'*'}}));
    await a.screen("render()",'.exhead .exthumb');
    await p.waitForTimeout(600);
    const on=await a.value("(function(){const b=document.querySelector('.exhead[data-ei=\"1\"] .exthumb');const i=b.querySelector('i.exart'),B=b.getBoundingClientRect(),R=i&&i.getBoundingClientRect();return{img:!!b.querySelector('img'),fills:!!R&&R.width>=B.width*0.85&&R.height>=B.height*0.85&&getComputedStyle(i).visibility!=='hidden'}})()");
    is(on,{img:false,fills:true},lang+': with the photo served, the mannequin still fills the box and no photo is asked for');

    await a.value("(ST.draft=null,save(),1)");
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
