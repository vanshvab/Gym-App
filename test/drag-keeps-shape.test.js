/* OVERHUMAN — what is held and dragged keeps its shape

   Ivan, 28 Dec, of a photo from his iPhone: a programme lifted in "My programs" became narrower, its name and its second
   line wrapped and stuck out of the card, the card was tilted and hung over the right edge, and a pale copy of it stayed
   in the list. «Воно нічого не повинно вилазити і деформуватися, все повинно працювати адекватно»; «І все має бути плавно».

   Every list that can be dragged is opened in the running app (test/probe.js) and dragged with a real finger (CDP touch).
   A frame at a time, from the touch to the end of the glide:
     FINGER    no transition of its own holds it back while it is held;
     SIZE      the width and height it had before it was touched, to half a pixel; no rotation, no scale;
     WORDS     every line of text at the same place inside it, so no other wrapping and nothing outside the box;
     SCREEN    inside the screen, by the side margin where it had one;
     ONE       one of it on the screen: its place is empty;
     STILL     until it is carried off, nothing else on the page moves;
     DROP      let go, it is in its new place before the page is drawn again: the redraw moves nothing by more than 1.5 px.
   The new order is counted by hand: let go four fifths into the row below, it is one place lower (the last one: higher).
   Then the edges (the finger far past the top, the bottom and both sides), a touch the phone takes away, a folder, out of
   a folder, reduce-motion, and on three iPhones in both languages and both themes for the programmes (drag-keeps-shape-dark, -light).
   What is checked is where things are in the frames there were, not how many there were: that is test/drag-smooth.test.js.

     node test/drag-keeps-shape.test.js            all
     ONLY=sheet node test/drag-keeps-shape.test.js the cases whose name has "sheet"                                      */
const {boot,must}=require('./probe.js');
const S=require('./start-plan-seed.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
const ok=(c,what,more)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+(more?' — '+more:''))}};
const is=(got,want,what)=>ok(JSON.stringify(got)===JSON.stringify(want),what,'got '+JSON.stringify(got)+', want '+JSON.stringify(want));
const ONLY=process.env.ONLY||'';

/* Programmes with names of one, two and three lines, a picture and a colour; three folders. */
const NAMES={uk:['Верх і низ · 4 дні','Сила: база на п’ять разів','Літо 2027: повільне повернення після відпустки, шість тижнів','Дім і гантелі','Ноги двічі'],
  en:['Upper and lower · 4 days','Strength: the base in fives','Summer 2027: a slow way back after the holidays, six weeks','Home and dumbbells','Legs twice']};
const SEED=lang=>`(function(){${JSON.stringify(NAMES[lang])}.forEach(function(n,i){const m=programMeso(['fb3','ul4'][i%2],null,3+i%2);m.active=false;m.name=n;ST.mesos.push(m);planLookSet(m,{color:['pink','blue','green'][i%3],icon:'crown'})});
  ['A','B','C'].forEach(function(n){planFolderAdd(n)});planSortSet('manual');viewSet('plans.dragged',true);const l=ST.mesos.filter(m=>!m.active);planMove(l[3],planFolders()[0].id);planMove(l[4],planFolders()[0].id);
  ['Red','Green','Blue'].forEach(function(n){planLabelAdd(n,'red')});save()})()`;
const PLANS="TAB='train';NAV=[{screen:'plans',params:{}}]", OPEN=PLANS.replace('params:{}',"params:{open:planFolders()[0].id}");
const FOOD=v=>"(function(){const p="+JSON.stringify(OFF['5700419083360'])+",per=offFood(p).per;ST.food.log=[];ST.food.meals=[];ST.food.view='"+v+"';"+
  "[[485,'Philadelphia Light'],[490,'Egg, boiled'],[495,'Egg white'],[790,'Lunch egg']].forEach(x=>addFood({date:today(),t:x[0],name:x[1],g:30,per:per}));save();NAV=[];setTab('food');render()})()";

/* js: how it opens. row: what is held (nth of them: at). list: the others beside it. held: what is lifted. x: goes sideways.
   tall: a day is as tall as what stands on it, so only its place is compared after the drop. free: the order is not a plain "one lower". */
const CASES=[
  {n:'My programs: a programme',js:PLANS,row:'#plloose .plrow',held:'.plfly'},
  {n:'My programs: a long name',js:PLANS,row:'#plloose .plrow',pick:'2027',held:'.plfly'},
  {n:'My programs: a programme in an open folder',js:OPEN,row:'#plfo .plrow',held:'.plfly',wait:500},
  {n:'My programs: a folder',js:PLANS,row:'#plfolders .plft',held:'.plfly',x:1},
  {n:'My programs: the programme that is on',js:PLANS,row:'.plnow .plnowb',held:'.plfly',free:1},
  {n:'sheet: the order of programmes',js:PLANS+";render();planOrderSheet('')",row:'#scrim .rorow',held:'.dslift'},
  {n:'sheet: the order of folders',js:PLANS+';render();planFolderOrderSheet()',row:'#scrim .rorow',held:'.dslift'},
  {n:'the labels of programmes',js:"TAB='train';NAV=[{screen:'planTags',params:{}}]",row:'[data-sort="planTagMove"]>*',held:'.dslift'},
  {n:'plan editor: exercises',js:"TAB='train';NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]",row:'#peday0 .peslot',held:'.dslift'},
  {n:'sheet: the days of a plan',js:"TAB='train';NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];render();peDayOrderSheet()",row:'#scrim .rorow',held:'.dslift',free:1},
  {n:'sheet: the exercises of a workout',js:"TAB='train';NAV=[];if(!ST.draft)tscToday();render();reorderSheet()",row:'#scrim .rorow',held:'.dslift'},
  {n:'two periods: its areas',js:"TAB='prog';NAV=[{screen:'periodTune',params:{}}]",row:'[data-sort="periodsAreaMove"]>*',held:'.dslift'},
  {n:'two periods: its lifts',js:"TAB='prog';NAV=[{screen:'periodArea',params:{k:'gym'}}];periodsSetEdit(s=>Object.assign({},s,{l:[...new Set(ST.sessions.flatMap(x=>x.entries.map(e=>e.exId)))].filter(duoLiftOk).slice(0,4)}))",row:'[data-sort="periodsLiftMove"]>*',held:'.dslift'},
  {n:'Sport: its modes',js:"viewSet('sport.scope','gym');NAV=[];TAB='train';viewSet('cards.edit','');render();document.querySelector('.ced-foot button').click()",after:"viewSet('cards.edit','')",row:'#smo_list>*',held:'.dslift'},
  {n:'a workout of one\'s own: its steps',build:1,row:'.sb-list:not(.in)>.sb-node',held:'.dslift'},
  {n:'a workout of one\'s own: inside a repeat',build:2,row:'.sb-list.in>.sb-node',held:'.dslift'},
  {n:'the week of a plan to a start',js:S.SCREENS.find(x=>x.id==='splanWeek').go,after:S.SPS_UNDO,row:'.spw-w .spw-b',at:1,held:'.dslift .spw-b',free:1,tall:1},
  {n:'sheet: the groups of basic foods',js:"NAV=[];TAB='food';render();bzOrderSheet()",row:'#bzord .rorow',held:'.dslift'},
  {n:'basic foods: the strip',js:"TAB='food';NAV=[];render();addAt(8,null)",need:'#bzg',row:'#bzg .bzg',held:'.ht-lift',x:1},
  {n:'Health: the tiles of Today',js:"NAV=[];TAB='health'",row:'#hdaystrip .ht-tile',held:'.ht-lift',x:1},
  {n:'food by the hour: one food',js:FOOD('hours'),row:'.tl .tlitem',held:'.dragging',free:1},
  {n:'food by meal: one food',js:FOOD('meals'),row:'.fmeal .tlitem',held:'.dragging',free:1}
];

/* In the page: what a box is, and the diary of frames. */
const EYES=function(){
  window.__words=function(e){
    const b=e.getBoundingClientRect(), o=[], w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT), g=document.createRange();
    for(let n=w.nextNode();n;n=w.nextNode()){if(!n.data.trim()||!n.parentElement.offsetParent&&getComputedStyle(n.parentElement).position!=='fixed')continue;g.selectNodeContents(n);
      [].forEach.call(g.getClientRects(),r=>{if(r.width>1)o.push([n.data.trim().slice(0,14),r.left-b.left,r.top-b.top,r.right-b.left,r.bottom-b.top])})}
    return o};
  window.__box=function(e){const r=e.getBoundingClientRect(),c=getComputedStyle(e),m=new DOMMatrix(c.transform);
    return{x:r.left,y:r.top,w:r.width,h:r.height,b:Math.abs(m.b)+Math.abs(m.c),a:m.a,rot:c.rotate,sc:c.scale,lag:c.transitionProperty.split(', ').some((x,i)=>/all|transform/.test(x)&&parseFloat(c.transitionDuration.split(', ')[i]||c.transitionDuration)>0),op:+c.opacity}};
  const seen=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement)if(+getComputedStyle(x).opacity<.02)return false;return getComputedStyle(e).visibility!=='hidden'};
  /* o.held: the lifted one; o.rest: what stands around; o.txt: the words of the held one */
  window.__film=function(o){const F=window.__F=[];window.__ON=1;window.__MOVED=0;addEventListener('pointermove',()=>{window.__MOVED=1},{capture:true,once:true});
    const rest=()=>[].slice.call(document.querySelectorAll(o.rest)).filter(e=>!e.closest('.plfly,.plout')).map(e=>{const r=e.getBoundingClientRect();return[[].filter.call(e.classList,c=>!/^(ds|pd|ht-lift|ht-drag|drag|drop|land)/.test(c))[0]||'',Math.round(r.top*2)/2,Math.round(r.left*2)/2,Math.round(r.height*2)/2]});
    const same=()=>[].slice.call(document.querySelectorAll(o.row+','+o.held)).filter((e,i,l)=>l.indexOf(e)===i&&(e.innerText||e.textContent).trim()&&e.textContent.trim()===o.txt&&[].some.call(e.querySelectorAll('*'),x=>x.childElementCount===0&&x.textContent.trim()&&seen(x)));
    const f=function(t){if(!window.__ON)return;const h=document.querySelector(o.held);
      F.push({t:t,m:!!window.__MOVED,h:h?window.__box(h):null,land:!!(h&&h.closest('.land,.dsland')||h&&h.matches('.land,.in')),into:!!(h&&h.classList.contains('in')),words:h?window.__words(h):null,n:same().length,at:h?null:same().map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top]})[0],rest:rest(),y:scrollY});requestAnimationFrame(f)};
    requestAnimationFrame(f)};
};
const REST='.plrow,.plft,.k-row,.rorow,.peslot,.pp-ar,.sb-node,.spw-w>div,.ht-tile,.bzg,.tlitem,.fmeal,.tlr,.k-sec,.plsec';

async function open(a,c){
  await a.value("(closeSheet(),1)");
  const p=a.page;
  if(c.build){await a.value("(TAB='train',NAV=[],go('cal'),go('calAdd',{sport:'bike',date:addDays(today(),1)}),1)");await p.waitForTimeout(250);
    await a.value("([...document.querySelectorAll('.k-row')].find(x=>/Build your own|Скласти своє/.test(x.textContent)).click(),1)");await p.waitForTimeout(350);await a.value(BUILD(c.build))}
  else await a.value('(function(){'+c.js+';if(!SHEET)render();return 1})()');
  await p.waitForTimeout(c.wait||350);await a.settled();
  must(await p.$(c.need||c.row),'nothing to drag at '+c.row+' ('+c.n+')');
}
const BUILD=k=>"(sbSet(stwIds("+(k===1?"[stwS('warm',10,'power',50),stwS('work',20,'power',90),stwS('rest',5,'power',40),stwS('cool',5,'power',50)]":"[stwR(3,[stwS('work',2,'power',100),stwS('rest',3,'power',40),stwS('warm',4,'power',55)]),stwS('cool',5,'power',50)]")+")),1)";

/* What is wrong with the frames of the held one, in words. */
function faults(F,base,W,o){
  const bad=[], add=(i,s)=>{if(bad.length<4)bad.push('frame '+i+': '+s)}; let n=0;
  F.forEach((f,i)=>{
    if(!f.h)return; n++;
    const h=f.h;
    if(f.into)return;                                       // going into a folder it shrinks into it
    if(Math.abs(h.w-base.w)>.5||Math.abs(h.h-base.h)>.5)add(i,'size '+h.w.toFixed(1)+'×'+h.h.toFixed(1)+', was '+base.w.toFixed(1)+'×'+base.h.toFixed(1));
    if(h.b>.001||Math.abs(h.a-1)>.001||!/^(none|0deg)$/.test(h.rot)||!/^(none|1)$/.test(h.sc))add(i,'turned or scaled '+[h.a,h.b,h.rot,h.sc]);
    if(h.lag&&!f.land)add(i,'a transition holds it back from the finger');
    if(f.words.length!==base.words.length)add(i,'lines '+f.words.length+', were '+base.words.length);
    else f.words.forEach((q,k)=>{const p=base.words[k];if(q[0]!==p[0]||q.slice(1).some((v,z)=>Math.abs(v-p[z+1])>.75))add(i,'"'+q[0]+'" at '+q.slice(1).map(v=>v.toFixed(1))+', was '+p.slice(1).map(v=>v.toFixed(1)))});
    if(f.n!==1)add(i,f.n+' of it on the screen');
    if(o.edge!==0){const m=o.x?Math.min(18,base.x):0, l=Math.min(base.x,m), r=Math.max(base.x+base.w,W.w-m);if(!f.land&&(h.x<l-.6||h.x+h.w>r+.6||h.y<Math.min(base.y,0)-.6||h.y+h.h>Math.max(W.h,base.y+base.h)+.6))add(i,'off the screen: '+[h.x,h.y,h.x+h.w,h.y+h.h].map(Math.round))}
  });
  if(!n)bad.push('nothing was lifted');
  return bad;
}
/* The biggest move between two frames, place by place: the same places taken by the same kinds of things. */
const moved=(a,b)=>{const by=l=>l.map(r=>r.slice()).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:x[1]-y[1]||x[2]-y[2]), p=by(a), q=by(b);
  if(p.length!==q.length)return[999,p.length+' things, then '+q.length];
  let m=[0,''];p.forEach((r,i)=>[1,2,3].forEach(k=>{if(k>=r.length)return;const d=Math.abs(r[k]-q[i][k]);if(d>m[0])m=[d,r+' -> '+q[i]]}));return m};

/* Most of a drag is waiting for a finger and a glide, so three phones work side by side. */
const side=async(l,fn)=>{const q=l.slice();await Promise.all([0,1,2].map(async()=>{while(q.length)await fn(q.shift())}))};

async function main(part){
  const WALL=[];
  for(const [w,h] of [[375,667],[390,844],[430,932]])for(const lang of ['uk','en'])for(const theme of ['dark','light'])WALL.push({w,h,lang,theme});
  const start=async(d)=>{
    const a=await boot({lang:d.lang,seed:'lifter',clockRun:'2026-12-07T09:00:00',state:SEED(d.lang),page:{viewport:{width:d.w,height:d.h},hasTouch:true,isMobile:true,reducedMotion:d.calm?'reduce':'no-preference'}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    if(d.theme==='light')await a.value("(setTheme('light'),closeSheet(),1)");
    await a.page.evaluate(EYES);
    const cdp=await a.page.context().newCDPSession(a.page);
    a.touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:/End|Cancel/.test(type)?[]:[{x,y}]});
    a.wait=ms=>a.page.waitForTimeout(ms);
    /* moves in steps of about 12 px, a frame each */
    a.go=async(p,q)=>{const n=Math.max(4,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/12));for(let i=1;i<=n;i++){await a.touch('touchMove',p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n);await a.wait(12)}return q};
    return a;
  };
  /* Open, put the row where a finger can take it, and say how it is before it is touched. */
  const ready=async(a,c)=>{
    await open(a,c);
    c.at=c.pick?await a.page.evaluate(([r,t])=>[...document.querySelectorAll(r)].findIndex(e=>e.textContent.includes(t)),[c.row,c.pick]):c.at||0;
    await a.page.evaluate(([row,at])=>{const e=document.querySelectorAll(row)[at];if(e.closest('#scrim,#plfo'))return;const r=e.getBoundingClientRect(),y=innerHeight*.45;scrollBy(0,r.top+r.height/2-y);const s=e.closest('.hstrip,.plstrip');if(s)s.scrollLeft=0},[c.row,c.at||0]);
    await a.wait(200);
    const b=await a.page.evaluate(([row,at])=>{const l=[...document.querySelectorAll(row)],e=l[at],b=__box(e),n=l[at+1]&&__box(l[at+1]);return{b:Object.assign(b,{words:__words(e)}),next:n,txt:e.textContent.trim(),last:at===l.length-1,prev:l[at-1]&&__box(l[at-1]),order:l.map(x=>x.textContent.trim().slice(0,40))}},[c.row,c.at||0]);
    /* the finger stands on the words, not on a button inside */
    b.p=[c.x?b.b.x+b.b.w/2:Math.min(b.b.x+110,b.b.x+b.b.w/2),b.b.y+Math.min(b.b.h/2,26)];return b};
  const film=(a,c,b)=>a.page.evaluate(o=>__film(o),{held:c.held,row:c.row,rest:/#scrim|#bzord/.test(c.row)?REST.split(',').map(x=>'#scrim '+x).join():REST,txt:b.txt});
  /* The film ends once the row is down: after a frame that held it, two that do not. The landing runs on the page's own clock, which a
     loaded machine runs late, and the waits below ended before it («it never landed», CI 30 Dec). A row that stays held is still caught. */
  const cut=async a=>{await a.page.waitForFunction(()=>{const F=window.__F,i=F.map(f=>!!f.h).lastIndexOf(true);return i>=0&&F.length>i+2},null,{timeout:6000,polling:50}).catch(()=>{});
    return a.page.evaluate(()=>{window.__ON=0;return window.__F})};

  const run=async(a,d,c,tag)=>{
    const W={w:d.w,h:d.h};
    try{
      const b=await ready(a,c), s=b.p;
      /* past the middle of the one beside it, short of the one after that: that one's gap and four fifths of it */
      const up=b.last&&!c.free, z=up?b.prev:b.next, by=!z||c.free?100:c.x?z.x-b.b.x-b.b.w+z.w*.8:up?-(b.b.y-z.y-z.h+z.h*.8):z.y-b.b.y-b.b.h+z.h*.8, to=c.x?[s[0]+by,s[1]]:[s[0],s[1]+by];
      await film(a,c,b);
      await a.touch('touchStart',...s);await a.wait(700);
      let q=await a.go(s,to);await a.wait(260);
      const at=await a.page.evaluate(h=>{const e=document.querySelector(h);return e?__box(e):null},c.held);
      const lifted=(await a.page.evaluate(()=>__F.length));
      await a.touch('touchEnd');await a.wait(700);
      const F=await cut(a), order=await a.page.evaluate(r=>[...document.querySelectorAll(r)].map(x=>x.textContent.trim().slice(0,40)),c.row);
      const bad=faults(F,b.b,W,c);
      ok(!bad.length,tag+c.n+': the same size and words in every frame, one of it, inside the screen',bad.join('; '));
      /* still until it is carried off: the frames before the finger moved */
      const i0=F.findIndex(f=>f.h), before=F[Math.max(0,i0-1)], still=F.slice(i0).filter(f=>!f.m).reduce((m,f)=>{const q=moved(f.rest,before.rest);return q[0]>m[0]?q:m},[0,'']);
      ok(i0>0&&still[0]<=1,tag+c.n+': lifting it moves nothing else','moved '+still);
      const want=c.x?b.b.x+by:b.b.y+by, got=at&&(c.x?at.x:at.y);
      if(!c.free)ok(at&&Math.abs(got-want)<=1,tag+c.n+': it is exactly where the finger took it','at '+got+', the finger went to '+want);
      const e0=F.map(f=>!!f.h).lastIndexOf(true), last=F[e0], after=F[e0+1];
      const low=l=>c.tall?l.map(x=>x.slice(0,3)):l, jump=after?moved(low(last.rest),low(after.rest)):[999,'it never landed'];
      if(!c.fold)ok(jump[0]<=1.5,tag+c.n+': the redraw after it landed moves nothing','moved '+jump);
      const hop=after&&after.at?Math.max(Math.abs(after.at[0]-last.h.x),Math.abs(after.at[1]-last.h.y)):999;
      /* a day is renamed by its new place, a food glides on after the redraw: there is nothing to compare */
      if(!/^food/.test(c.n)&&!(c.free&&after&&!after.at))ok(hop<=1.5,tag+c.n+': it had landed in its place before that','it jumped '+hop);
      if(!c.free){const i=c.at||0, l=b.order.slice();l.splice(i+(up?-1:1),0,l.splice(i,1)[0]);is(order,l,tag+c.n+': it stands '+(up?'one place higher':'one place lower'))}
      /* past every edge, then the phone takes the touch away: back where it was */
      const b2=await ready(a,c), p=b2.p;
      await film(a,c,b2);await a.touch('touchStart',...p);await a.wait(600);
      q=p;for(const z of c.x?[[2,p[1]],[W.w-2,p[1]],[p[0],p[1]]]:[[p[0],W.h-3],[W.w-3,W.h/2],[3,W.h/2],[p[0],4],p]){q=await a.go(q,z);await a.wait(160)}
      await a.touch('touchCancel');await a.wait(500);
      const F2=await cut(a), bad2=faults(F2,b2.b,W,c), order2=await a.page.evaluate(r=>[...document.querySelectorAll(r)].map(x=>x.textContent.trim().slice(0,40)),c.row);
      ok(!bad2.length,tag+c.n+': the same with the finger past every edge',bad2.join('; '));
      is([order2,await a.page.evaluate(()=>document.querySelectorAll('.plfly,.plout,.pdlift,.pdinto,.pdslot,.pdbefore,.pdafter,.dslift,.dsing,.ht-lift,.ht-drag,.dragging,.dragfrom,.drop,.dropb').length)],[b2.order,0],tag+c.n+': a touch taken away puts it back, nothing left over');
    }catch(e){ok(false,tag+c.n,e.message)}
    await a.value("(function(){"+(c.after||'')+";return 1})()");
  };

  const lists=CASES.filter(c=>c.n.includes(ONLY)), third=Math.ceil(lists.length/3), d0={w:390,h:844,lang:'uk'};
  if(part==='lists')await side([0,1,2].map(i=>lists.slice(i*third,(i+1)*third)).filter(l=>l.length),async l=>{
    const a=await start(d0);
    for(const c of l)await run(a,d0,c,'');
    ok(a.clean(),'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  });
  /* The programmes on three iPhones, both languages, both themes; into a folder and out of one. */
  if(part!=='lists')await side(WALL.filter(d=>d.theme===part),async d=>{
    const CASE=CASES.map(c=>Object.assign({},c));      // the phones side by side: each keeps its own place in the list
    const a=await start(d), tag=d.w+' '+d.lang+' '+d.theme+' ', W={w:d.w,h:d.h};
    for(const c of [CASE[1],CASE[2]])await run(a,d,c,tag);
    try{
      const c=CASE[0], b=await ready(a,c);
      await film(a,c,b);await a.touch('touchStart',...b.p);await a.wait(600);
      const g=await a.page.evaluate(()=>{const r=document.querySelectorAll('#plfolders .plft')[1].getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.bottom]});
      await a.go(b.p,g);await a.wait(250);
      const see=await a.page.evaluate(()=>{const f=document.querySelectorAll('#plfolders .plft')[1],h=document.querySelector('.plfly').getBoundingClientRect(),n=f.querySelector('b').getBoundingClientRect(),q=f.querySelector('.d').getBoundingClientRect();
        return[f.classList.contains('pdinto'),q.height>0,h.bottom<=n.top||h.top>=q.bottom]});
      is(see,[true,true,true],tag+'over a folder: it is outlined, says "Drop here", and the card covers neither its name nor that');
      await a.touch('touchEnd');await a.wait(800);const F=await cut(a), bad=faults(F,b.b,W,c);
      ok(!bad.length,tag+'on the way to a folder: the same size and words',bad.join('; '));
      is(await a.value("planGroups().find(g=>g.folder&&g.folder.name==='B').plans.map(m=>m.name)"),[NAMES[d.lang].find(x=>b.txt.startsWith(x))],tag+'dropped there, it is in the folder');
      const o=CASE[2], b2=await ready(a,o);
      await film(a,o,b2);await a.touch('touchStart',...b2.p);await a.wait(600);await a.go(b2.p,[d.w/2,40]);await a.wait(250);
      const out=await a.page.evaluate(()=>{const e=document.querySelector('.plout'),h=document.querySelector('.plfly').getBoundingClientRect();return[e.classList.contains('pdinto'),h.top>=e.getBoundingClientRect().bottom]});
      is(out,[true,true],tag+'from an open folder up to "No folder": it is outlined and the card stands under it');
      await a.touch('touchEnd');await a.wait(800);const F3=await cut(a), bad3=faults(F3,b2.b,W,o);
      ok(!bad3.length,tag+'on the way out of a folder: the same size and words',bad3.join('; '));
      ok(await a.value("planGroups().pop().plans.some(m=>m.name==="+JSON.stringify(b2.txt.startsWith(NAMES[d.lang][3])?NAMES[d.lang][3]:NAMES[d.lang][4])+")"),tag+'and it is out of the folder');
    }catch(e){ok(false,tag+'folders',e.message)}
    ok(a.clean(),tag+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  });
  /* A phone that stutters (main red, 29 Dec: the row jumped its last 11.6 px): the glide runs late, three times as long as its
     clock says, and the page is drawn again only once the row was seen in its place. */
  if(part==='dark'){
    const d={w:390,h:844,lang:'uk'}, a=await start(d), c=CASES.find(x=>x.n==='sheet: the exercises of a workout'), b=await ready(a,c), by=b.next.y-b.b.y-b.b.h+b.next.h*.8;
    const cdp=await a.page.context().newCDPSession(a.page);await cdp.send('Animation.enable');
    await film(a,c,b);
    await a.touch('touchStart',...b.p);await a.wait(600);await a.go(b.p,[b.p[0],b.p[1]+by]);await a.wait(260);
    await cdp.send('Animation.setPlaybackRate',{playbackRate:.3});
    await a.touch('touchEnd');await a.wait(1200);
    const F=await cut(a), e0=F.map(f=>!!f.h).lastIndexOf(true), last=F[e0], next=F[e0+1], hop=next&&next.at?Math.max(Math.abs(next.at[0]-last.h.x),Math.abs(next.at[1]-last.h.y)):999;
    ok(hop<=.6,'a phone that stutters: the row is in its place before the page is drawn again','it jumped '+hop);
    await a.close();
  }
  /* Reduce-motion: it works, and nothing glides. */
  if(part==='dark'){
    const d={w:390,h:844,lang:'en',calm:true}, a=await start(d);
    for(const c of [CASES[0],CASES[5]]){
      const b=await ready(a,c), h=b.next.y-b.b.y-b.b.h+b.next.h*.8;
      await a.touch('touchStart',...b.p);await a.wait(600);await a.go(b.p,[b.p[0],b.p[1]+h]);await a.wait(60);
      const run=await a.page.evaluate(()=>document.getAnimations().filter(x=>x.playState==='running'&&x.effect.target&&x.effect.target.closest('.plrow,.plfly,.rorow')).length);
      await a.touch('touchEnd');await a.wait(80);
      const order=await a.page.evaluate(r=>[...document.querySelectorAll(r)].map(x=>x.textContent.trim().slice(0,40)),c.row), l=b.order.slice();l.splice(1,0,l.splice(0,1)[0]);
      is([run,order],[0,l],'reduce-motion, '+c.n+': nothing glides, and it is one place lower at once');
    }
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
}
const go=part=>main(part).catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
module.exports={go};
if(require.main===module)go('lists');
