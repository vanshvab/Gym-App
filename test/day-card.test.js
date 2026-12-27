/* OVERHUMAN — the day card: one block, one day, one Start (Ivan, 22 Dec)

   What was seen: the name of the day ran over the mannequin's head; the gym
   could not be edited from the card; "Triceps still sore" could not be
   answered; a plan knew no rest days.

     A. planToday, worked out by hand. Three workouts a week stand on days 1, 3
        and 5, five on 1, 2, 4, 5, 6 (his example: two, a rest, then the rest).
     B. No name touches the figure: the drawn letters (Range rects) against the
        pixels of the figure's own column, short and long names, three widths,
        legs and upper body.
     C. The gym opens and leads to its own settings; the muscles' line opens the
        check, and the answer comes back on the card and turns the muscle red.
     D. A rest day names what comes next and still lets the person train.

     E. After the workout the card keeps the mannequin with what was trained;
        the armchair is for a day of rest only (Ivan, 26 Dec: «Тут фото не
        відповідає тренуванню»: an armchair and slippers over "Workout done").

     node test/day-card.test.js                                            */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-16T09:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=ms=>p.waitForTimeout(ms);
  /* n workouts a week, k of them done in this one, the last of them `ago` days back. */
  const at=(n,k,ago)=>ev(([n,k,ago])=>{const S=ST.sessions;
    const m={id:'t',days:Array.from({length:n},(_,i)=>({name:'x'+i,slots:[]}))}, last=addDays(today(),-ago);
    ST.sessions=ago<0?[]:k?Array.from({length:k},(_,i)=>({mesoId:'t',week:2,dayIdx:i,date:i===k-1?last:addDays(last,-9),entries:[]})):[{mesoId:'t',week:1,dayIdx:0,date:last,entries:[]}];
    const r=planToday(m,2);ST.sessions=S;return[r.day,r.rest?'rest':'work',r.left]},[n,k,ago]);
  is(await at(3,0,-1),[1,'work',0],'a plan never trained starts with day 1');
  is(await at(3,1,0),[1,'rest',2],'3 a week, day 1 trained today: done, the next in 2 days');
  is(await at(3,1,1),[2,'rest',1],'the day after: day 2 is a rest day, the next tomorrow');
  is(await at(3,1,2),[3,'work',0],'then day 3 is a workout');
  is(await at(3,1,6),[3,'work',0],'late by four days it is still day 3, nothing has drifted');
  is(await at(5,2,1),[3,'rest',1],'5 a week, two done: day 3 is rest');
  is(await at(5,3,1),[5,'work',0],'5 a week, day 4 done yesterday: day 5 is a workout');
  is(await at(3,0,1),[6,'rest',2],'3 a week, the last of the old week yesterday (day 5): day 6 is rest, 2 days to go');
  is(await at(3,0,3),[1,'work',0],'and three days after it the new week begins');
  is(await at(7,3,1),[4,'work',0],'7 a week has no rest day between');

  /* the lifter's plan with this week still open and nothing trained for nine days */
  await ev(()=>{const m=ST.mesos.find(x=>x.active),w=mesoWeek(m);
    ST.sessions=ST.sessions.filter(s=>!(s.mesoId===m.id&&s.week===w)).filter(s=>s.date<addDays(today(),-8));ST.soreLog=[];ST.activities=[];NAV=[];TAB='train';VW=null;render()});
  must(await ev(()=>!!document.querySelector('.hero.dy .dy-pic')&&!document.querySelector('.hero.rest')),'the card should show a workout');

  /* The cards of Sport stand 12 px apart, across and down (the calendar is between the day and the figures since 24 Dec), and no button's words touch its edge (Ivan, 22 Dec: «Фікси відступи»). */
  is(await ev(()=>{const R=q=>document.querySelector(q).getBoundingClientRect(), T=[...document.querySelectorAll('.bento.even>.tile')].map(x=>x.getBoundingClientRect());
    return[R('#overduecard').top-R('#plansentry').bottom,R('.hero.dy').top-R('#overduecard').bottom,T[1].left-T[0].right].map(Math.round)}),[12,12,12],'every card is 12 px from the next');
  /* The row «I'm ill» stands between the day and the calendar (Ivan, 26 Dec), 12 px under the card like every other. */
  is(await ev(()=>Math.round(document.querySelector('#illrow').getBoundingClientRect().top-document.querySelector('.hero.dy').getBoundingClientRect().bottom)),12,'the row «I’m ill» is 12 px under the day card');
  /* The open calendar between the day and the tiles has a heading and no surface of its own: the eye sees the heading's letters and
     the last line under the days, and those two stand as far from the cards above and below. */
  const cal=await ev(()=>{const r=document.createRange(), h=document.querySelector('.calb .sectitle');r.selectNodeContents(h);
    return[r.getBoundingClientRect().top-document.querySelector('.traincal').previousElementSibling.getBoundingClientRect().bottom,document.querySelector('.bento.even>.tile').getBoundingClientRect().top-document.querySelector('.calb').getBoundingClientRect().bottom].map(Math.round)});
  is(cal[0]>=24&&cal[0]<=40&&Math.abs(cal[0]-cal[1])<=4,true,'the calendar stands evenly between the day and the tiles: '+cal);
  is(await ev(()=>[...document.querySelectorAll('#overduecard .btn')].filter(b=>{const r=document.createRange();r.selectNodeContents(b);const t=r.getBoundingClientRect(),c=b.getBoundingClientRect();return t.left-c.left<12||c.right-t.right<12}).length),0,'the words of the late week\'s buttons keep 12 px from the edge');

  /* B. The figure's outline, row by row, from its own silhouette path; the letters from their Range rects. */
  const touch=()=>ev(()=>{const svg=document.querySelector('.dy-pic svg'), low=!!document.querySelector('.dy.low');
    const path=new Path2D(BPL_PATH[bplSex()+'-front'].body), c=document.createElement('canvas').getContext('2d'), M=svg.getScreenCTM().inverse();
    const bad=[];document.querySelectorAll('.dc-name,.gy-at b,.dc-fig div').forEach(el=>{const r=document.createRange();r.selectNodeContents(el);
      const box=el.getBoundingClientRect();
      [...r.getClientRects()].forEach(q=>{if(q.top>=box.bottom-1)return;const R=Math.min(q.right,box.right);for(let y=q.top+4;y<q.bottom-4;y+=3)for(let x=q.left;x<R;x+=3){
        const u=new DOMPoint(x,y).matrixTransform(M);if(c.isPointInPath(path,u.x*2,u.y*2)){bad.push(el.className||el.tagName);return}}})});
    /* where the drawn body ends, in the figure's own units: the soles are at 918 and lower, the hips at about 600 */
    const b=svg.querySelector('svg[data-k$=" base"]'), end=b?+b.getAttribute('y')+ +b.getAttribute('height'):0;
    return{bad:[...new Set(bad)],low,end}});
  for(const [W,H] of [[320,568],[375,667],[430,932]]){
    await p.setViewportSize({width:W,height:H});await P.settled();
    for(const [name,legs] of [['Upper Heavy',0],['Верх тіла з акцентом на плечі',0],['Гіпертрофія',0],['Lower Heavy',1],['Ноги та сідниці важко',1]]){
      await ev(([n,legs])=>{const m=ST.mesos.find(x=>x.active);window.__k=window.__k||m.days.map(d=>d.name);
        const i=legs?1:0;window.weekRecDay=()=>({day:i,tired:[],passed:-1,because:[],sore:false});m.days[i].name=n;gymSet('main',{name:'Спортивний центр біля роботи'});render()},[name,legs]);
      await wait(120);await p.waitForFunction(()=>document.querySelector('.dy-pic svg[data-k$=" base"]'),null,{timeout:15000});   // the pictures are here, not the silhouette before them
      const r=await touch();
      /* Ivan, 23 Dec, «Ноги 2» on his iPhone: «Обрізало ноги і купа вільного місця» */
      if(legs)is(r.end>=918,true,W+' px, «'+name+'»: the legs are drawn to the soles, not cut under the hips (the body ends at '+r.end+')');
      is([r.bad,r.low],[[],!!legs],W+' px, «'+name+'»: nothing written touches the figure');
    }
  }
  /* Ivan, 22 Dec, on the English card: «ламається upper, переноситься R… локація переноситься»: every word stands whole. */
  const broken=()=>ev(()=>{const bad=[];document.querySelectorAll('.dc-name,.gy-at b,.dc-fig div').forEach(el=>{
    const box=el.getBoundingClientRect();
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())for(const m of n.data.matchAll(/\S+/g)){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
      const q=r.getBoundingClientRect();if((q.top+q.bottom)/2>box.bottom||q.right>box.right+1)bad.push('cut: '+m[0]);
      if(new Set([...r.getClientRects()].map(q=>Math.round(q.top))).size>1)bad.push('broken: '+m[0])}});return bad});
  for(const lang of ['en','uk'])for(const W of [320,375,390,430]){
    await p.setViewportSize({width:W,height:844});await P.settled();
    for(const [name,legs,gym] of lang==='en'?[['Upper Heavy',0,'Gym near work'],['Lower Heavy',1,'Gym near work'],['Upper Light',0,'Home'],['Push',0,'Main gym']]:[['Lower Light',1,'Зал біля роботи'],['Верх важкий',0,'Зал біля роботи'],['Upper Heavy',0,'Дім']]){
      await ev(([l,n,i,g])=>{ST.settings.lang=l;const m=ST.mesos.find(x=>x.active);window.weekRecDay=()=>({day:i,tired:[],passed:-1,because:[],sore:false});m.days[i].name=n;gymSet('main',{name:g});render()},[lang,name,legs,gym]);
      const bad=await broken(), over=(await touch()).bad;
      if(bad.length||over.length)is([bad,over],[[],[]],lang+' '+W+' px, «'+name+'», '+gym);
    }
    is(true,true,lang+' '+W+' px: every name, gym and figure on the card is whole and clear of the figure');
  }
  await ev(()=>{ST.settings.lang='uk';gymSet('main',{name:'Спортивний центр біля роботи'});render()});
  await p.setViewportSize({width:390,height:844});await P.settled();

  /* C. */
  await p.click('.gy-hit');await wait(250);await p.click('#gy_edit');await wait(250);
  is(await ev(()=>[NAV[NAV.length-1].screen,NAV[NAV.length-1].params.id]),['gymSet','main'],'the gym on the card opens, and Edit leads to its name, place and picture');
  await ev(()=>{NAV=[];TAB='train';window.weekRecDay=()=>({day:0,tired:[],passed:-1,because:[],sore:false});render()});
  const line=()=>ev(()=>[...document.querySelectorAll('#sorechk b,#sorechk small')].map(x=>x.textContent));
  is(await line(),['Мʼязи відновились','Можна починати'],'nothing trained for days: ready');
  await p.click('#sorechk');await wait(250);{const b=await p.locator('#sorelist [data-m="triceps"] .k-steptrack').boundingBox();await p.mouse.click(b.x+b.width-3,b.y+b.height/2)}await wait(120);await p.click('#sore_done');await wait(300);
  is(await line(),['Трицепс: ще болить','Решта мʼязів готова'],'answered "strongly" in the check: the card says it');
  is(await ev(()=>dyLook(ST.mesos.find(x=>x.active),0).w.triceps),'hurt','and the muscle is red on the figure');
  await p.click('#sorechk');await wait(250);await p.click('#sore_ok');await wait(300);
  is(await line(),['Мʼязи відновились','Можна починати'],'"All good" takes it back');

  /* D. */
  await ev(()=>{const m=ST.mesos.find(x=>x.active),w=mesoWeek(m);const s=JSON.parse(JSON.stringify(ST.sessions.find(x=>x.mesoId===m.id)));
    Object.assign(s,{id:'yy',week:w,dayIdx:0,date:addDays(today(),-1)});ST.sessions.push(s);window.weekRecDay=()=>({day:1,tired:[],passed:-1,because:[],sore:false});m.days[1].name='Lower Heavy';render()});
  is(await ev(()=>['.dy-n','.dc-name','.dy-next span','.dy-next b'].map(q=>document.querySelector('.hero.rest '+q).textContent)),['День 2','Відпочинок','Завтра','Lower Heavy'],'a rest day says so, and what is tomorrow');
  await p.click('#otherday');await wait(250);await p.click('#scrim [data-day="1"]');await wait(300);
  is(await ev(()=>ST.draft&&ST.draft.dayIdx),1,'whoever wants to train on it still can');

  /* E. Chest and arms by hand from the movements logged, then a leg session: bench press is chest; squat is legs. */
  await ev(()=>{ST.draft=null;NAV=[];TAB='train';closeSheet();window.weekRecDay=()=>({day:2,tired:[],passed:-1,because:[],sore:false})});
  const did=async(W,ids)=>{await p.setViewportSize({width:W,height:844});
    await ev(ids=>{const s=ST.sessions.find(x=>x.id==='yy');s.date=today();delete s.ended;s.entries=ids.map(id=>({exId:id,sets:[{w:60,reps:8,rir:2,done:true}]}));render()},ids);
    await p.waitForFunction(()=>document.querySelector('.hero.dy .dy-pic svg[data-k$=" base"]'),null,{timeout:15000});await wait(120);
    return ev(()=>({name:document.querySelector('.hero.dy .dc-name').textContent,chair:!!document.querySelector('.hero.dy img[src*="armchair"]'),low:!!document.querySelector('.hero.dy.low'),lit:Object.keys(dyDid(ST.mesos.find(x=>x.active)).w).sort()}))};
  for(const W of [320,390]){
    let r=await did(W,['s_bench_press']);
    is([r.name,r.chair,r.low,r.lit],['Тренування зроблено',false,false,['chest']],W+': chest trained today: the mannequin with the chest lit, no armchair');
    is((await touch()).bad,[],W+': its words stand clear of the figure');
    r=await did(W,['s_back_squat','s_standing_calf_raise']);
    is([r.name,r.chair,r.low,r.lit.indexOf('quads')>=0&&r.lit.indexOf('chest')<0],['Тренування зроблено',false,true,true],W+': legs trained in place of the planned upper day: the legs are shown');
    is((await touch()).bad,[],W+': and the words stand clear of them');
    await ev(()=>{const m=ST.mesos.find(x=>x.active);m.days[2].name='Верх тіла з акцентом на плечі';render()});await wait(120);
    is(await ev(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.hero.dy .dy-next b'));return r.getClientRects().length}),1,W+': a long name of the next workout keeps one line under the figure');
  }
  await ev(()=>{ST.sessions.find(x=>x.id==='yy').date=addDays(today(),-1);render()});
  is(await ev(()=>!!document.querySelector('.hero.rest img[src*="armchair"]')),true,'the day after is a rest day, and the armchair is there');
  is(P.errors,[],'no error on the page');
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
