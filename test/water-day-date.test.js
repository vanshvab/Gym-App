/* OVERHUMAN — the Water card on another day: the date does not lie over the amount

   What the person saw (review of 28 Dec 2026): on yesterday's diary «Нд, 27 груд. · 2,50 л лишилось» was drawn over
   the goal of «0,45 з 2,95 л». The two halves of that row do not wrap, so what did not fit was painted over the other.

   Measured: the drawn text of the amount (a Range over it, not its box, which shrinks) must end before the status
   begins, and in the head the title before the date. Three iPhones, both languages, both themes, ml and fl oz; what
   is left, the goal reached and far over it. By hand: 2 950 − 450 = 2 500 ml. The date must still be on the card,
   and today carries none.

     node test/water-day-date.test.js                                                                               */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async()=>{
  for(const lang of ['uk','en'])for(const th of ['dark','light']){
    const p=await boot({lang,seed:'lifter',clock:'2026-12-28T15:30:00',page:{colorScheme:th},
      state:"setWaterOn(true);setWaterGoal(2950);ST.settings.theme='"+th+"';"});
    if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const over=[], days=[];let base=null;
    for(const [w,h] of [[375,667],[390,844],[430,932]]){
      await p.page.setViewportSize({width:w,height:h});
      for(const unit of ['ml','floz'])for(const back of [0,1])for(const ml of [450,2950,9900]){
        const r=await p.page.evaluate(([u,b,m])=>{
          const d=addDays(today(),-b);setWaterUnit(u);waterEntries(d).slice().forEach(e=>waterDrop(e.id));waterAdd(m,d);
          TAB='food';NAV=[];FDAY=b?d:null;render();
          const box=s=>{const e=document.querySelector(s);if(!e)return null;const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect()};
          const amt=box('#wcard .wnum'), st=box('#wcard .wfig .wpill'), ttl=box('#wcard .wttl'), day=box('#wcard .whead .wpill'), card=document.querySelector('#wcard').getBoundingClientRect();
          return{gap:st.left-amt.right,head:day?day.left-ttl.right:99,right:card.right-Math.max(st.right,day?day.right:0),height:card.height,
            text:document.querySelector('#wcard').textContent,said:document.querySelector('#wcard .wfig').getAttribute('aria-label')};
        },[unit,back,ml]);
        const at=[w,unit,back,ml].join(' ');
        if(r.gap<4||r.head<4||r.right<0)over.push(at+': gap '+r.gap.toFixed(1)+', head '+r.head.toFixed(1)+' «'+r.text+'»');
        if(back===1&&w===375&&unit==='ml'&&ml===450)base=r;
        const named=(lang==='uk'?/27 груд/:/27 Dec/);
        days.push([back===1,named.test(r.text),named.test(r.said)]);
        if(ml===450)days.push([r.height,r.height,r.height]);
      }
    }
    t(lang+' '+th+': the amount, what is left and the date never lie over each other',()=>ok(!over.length,over.length+' of 36: '+over.slice(0,3).join(' | ')));
    t(lang+' '+th+': yesterday names its date, on screen and for VoiceOver; today does not',()=>
      days.filter(x=>typeof x[0]==='boolean').forEach(x=>is([x[1],x[2]],[x[0],x[0]])));
    t(lang+' '+th+': the card is as tall on yesterday as today',()=>is(new Set(days.filter(x=>typeof x[0]==='number').map(x=>x[0])).size,1));
    t(lang+' '+th+': 450 ml of 2 950 leave 2.50 L',()=>ok((lang==='uk'?/2,50 л лишилось/:/2\.50 L left/).test(base.text),base.text));
    /* the card hidden and in edit mode, where its head carries "hidden", Set up and the eye */
    await p.page.setViewportSize({width:375,height:667});
    const ed=await p.page.evaluate(()=>{cedFlip('water');cedStart('food');document.documentElement.scrollLeft=0;FDAY=addDays(today(),-1);render();
      const h=document.querySelector('#wcard .whead'), g=document.createRange();g.selectNodeContents(h.querySelector('.wttl'));
      const o={wide:h.scrollWidth-h.clientWidth,room:h.querySelector('.wttl').getBoundingClientRect().width-g.getBoundingClientRect().width,tools:h.querySelectorAll('button').length};cedDone();return o});
    t(lang+' '+th+': yesterday in edit mode the title and the tools fit the head',()=>{is(ed.tools,2,'precondition: Set up and the eye');ok(ed.wide<=0&&ed.room>=-1,JSON.stringify(ed))});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
