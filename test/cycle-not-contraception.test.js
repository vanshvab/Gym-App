/* OVERHUMAN — fertile days and ovulation never stand without "Not for contraception"

   Ivan, 24 Dec 2026: «примітка «Не для контрацепції» має стояти біля кожного такого показу. Ніде не писати
   «безпечні дні», «шанс завагітніти» чи діагнози».
   A person with predicted fertile days opens every place the cycle stands, in both languages: each block that names or
   marks a fertile day or ovulation holds the note and the word estimate. Then the words are scanned.
   First days 5 Jan … 25 May 2026, window 1–12 Jun by hand in test/cycle-screen.test.js: 4 Jun is inside it, 16 Jun
   after it. Two first days fewer make cycles that are not steady: approximate days.

     node test/cycle-not-contraception.test.js                                         */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const PUB=path.join(__dirname,'..','public'),ROOT=path.join(PUB,'js');
let pass=0,fail=0;
async function test(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+(e&&e.message||e));fail++}}
function ok(c,m){if(!c)throw new Error(m||'assertion failed')}
const read=f=>fs.readFileSync(f,'utf8');
const STEADY=['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'];
const seed=(ds,more)=>"ST.profile.sex='f';save();setCycle(true);"+JSON.stringify(ds)+".forEach(function(d){addPeriod(d);PRIV.ends[d]=addDays(d,4)});"+(more||'')+'psave();';
const SCREENS=[['Cycle screen',"NAV=[{screen:'cycle'}]",'.cycal'],['Health',"NAV=[];TAB='health'",'.ht-tile[data-k="cycle"]'],
  ['Strategy',"NAV=[];TAB='food';viewSet('food.scope','strategy')",'.stsct .cyb'],
  ['More',"NAV=[];TAB='me'",".metile[onclick=\"go('cycle')\"]"],['Settings',"NAV=[];TAB='me';go('setHealth')",'[data-cycle="settings"]']];
const SHEETS=['cycleMarksSheet()','cycleHiddenSheet()','cycleHowSheet()','cycleAllSheet()','cycleLog(today())'];
function blocks(){
  const WORD=/fertil|ovulat|фертильн|овуляц/i,NOTE=/Not for contraception|Не для контрацепції/,EST=/estimate|approximate|оцін|приблизн/i;
  const root=document.querySelector(SHEET?'#scrim':'#view'),hit=new Map();
  const add=(e,w)=>{const b=e.closest('.dashcard,.card,.cygrp,.cymrs,.cymhow,.cytext,.ht-tile,.metile,.stsct,.k-group')||root;if(!hit.has(b))hit.set(b,w)};
  root.querySelectorAll('.cyph-w,.cyc.w,.cyc.o,.cyc.wa').forEach(e=>add(e,e.className));
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(w.nextNode())if(WORD.test(w.currentNode.textContent))add(w.currentNode.parentElement,w.currentNode.textContent.trim());
  return[...hit].map(([b,what])=>({b:String(b.className||b.id),what,
    note:[...b.querySelectorAll('p,.cybk')].some(p=>NOTE.test(p.textContent)&&p.getBoundingClientRect().height>8),est:EST.test(b.textContent)}));
}
(async()=>{
  for(const lang of ['en','uk'])for(const [name,clock,st] of [['inside the window','2026-06-04T13:00:00',seed(STEADY)],['after the window','2026-06-16T13:00:00',seed(STEADY)],
      ['her own positive test','2026-06-10T13:00:00',seed(STEADY,"setPrivDay('2026-06-09',{lh:'pos'});")],['too few cycles, approximate days','2026-06-04T13:00:00',seed(STEADY.slice(2))]]){
    const pr=await boot({lang,seed:'lifter',clock,state:st});
    if(!pr){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    await test('fertile days are never shown without "Not for contraception": '+name+', '+lang,async()=>{
      ok(await pr.value('!!(cycleNow().p.fertile||cycleNow().p.approx)'),'no predicted fertile days: the walk proves nothing');
      const bad=[],n={};
      const look=async w=>{const r=await pr.page.evaluate(blocks);n[w]=r.length;r.forEach(x=>{if(!x.note||!x.est)bad.push(w+' › .'+x.b+' shows "'+x.what+'" without the '+(x.note?'word estimate':'note'))})};
      for(const [w,go,sel] of SCREENS){await pr.screen(go,sel);await look(w)}
      await pr.screen("NAV=[{screen:'cycle'}]",'.cycal');
      /* the "why approximate" sheet only where its link is on the screen: nobody else can open it */
      const why=!!(await pr.page.$('[onclick="cycleHiddenSheet()"]'));
      for(const f of SHEETS){if(f==='cycleHiddenSheet()'&&!why)continue;await pr.page.evaluate(js=>{(0,eval)(js)},f);await pr.page.waitForTimeout(200);ok(await pr.value('!!SHEET'),f+' did not open');await look(f)}
      ok(n['Cycle screen']===2&&n.Strategy===1&&n['cycleMarksSheet()']===2&&n['cycleLog(today())']===1,'the walk saw too little: '+JSON.stringify(n));
      ok(!bad.length,bad.join('\n  '));
    });
    await pr.close();
  }
  const walk=(d,out)=>{fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const f=path.join(d,e.name);if(e.isDirectory()){if(e.name!=='vendor')walk(f,out)}else if(/\.(js|html)$/.test(e.name))out.push(f)});return out};
  const files=walk(ROOT,[]).concat(walk(path.join(__dirname,'..','worker'),[]),path.join(PUB,'sw.js'),fs.readdirSync(PUB).filter(f=>/\.html$/.test(f)).map(f=>path.join(PUB,f)));
  const code=f=>read(f).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g,'').replace(/^\s*\/\/.*$/gm,'');
  await test('no notification, widget, share picture or AI text names the fertile days: only the Cycle screen does',()=>{
    const may=/(domain\/cycle|ui\/screen-cycle|strings\/cycle|data\/cycle-import)\.js$/;
    const bad=files.filter(f=>!may.test(f)&&/fertil|фертильн|cycPredict|cycCalendar|cycPhaseOn/i.test(code(f).replace(/--cy-fertile/g,'')));
    ok(files.length>150&&!bad.length,files.length+' files; also in '+bad);
  });
  const FORBID=/safe (days?|period|window)\b|безпечн\S* (дн|день|період|вікн)|(chances?|odds|probability|risk) of (getting |being |a )?(pregnan|concei)|get(ting)? pregnant|conceiv|завагітн|зачатт|endometrio|\bPCOS\b|infertil|amenorrh|ендометріо|полікістоз|безплід|аменоре/i;
  await test('nowhere "safe days", a chance of pregnancy or a diagnosis: strings, dictionary, screens, server and pages, both languages',()=>{
    ['your safe days','Безпечні дні','chance of getting pregnant','Шанс завагітніти','PCOS','безпліддя'].forEach(s=>ok(FORBID.test(s),'the scan misses '+s));
    const bad=[];files.forEach(f=>code(f).split('\n').forEach(l=>{const m=l.match(FORBID);if(m)bad.push(path.relative(PUB,f)+': '+m[0])}));
    ok(!bad.length,bad.join('\n  '));
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
