/* OVERHUMAN — a guide printed as tables is read by rule, with no model and no
   page limit; the model reads only the pages that look like a program but
   hold no table (T52, docs/redesign/tasks.md).

   Through the real app in Chrome and the real Worker (worker-harness.js, the
   real schema and ai_calls ledger), en and uk, on PDFs written here
   (test/pdf-make.js, words placed the way a guide prints its tables — no
   bought guide goes into the repository):
     - 64 pages: a block title and 21 weeks × 3 days, one day a page, each a
       table of 3 rows under a two-line header, the day printed sideways, a
       rest day across the table after the second day → no call to the model;
       21 weeks, 63 trainings, 189 rows on the check screen; "How it was read"
       says 189 rows from tables on 63 pages and 0 cells not read. Before T52
       this PDF was refused (over 60 pages) and, under 60, sent page by page
       to the model;
     - 3 pages: a table, a day written as lines, a page of prose → ONE call,
       and only the second page's text in it; the days in page order;
     - the same with the model down → the table's day still comes in and page
       2 is named as not read.
   Expected numbers are counted from the pages as written below.

     node test/pdf-table-import.test.js                                       */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
const {makePdf}=require('./pdf-make.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const W_=(s,x,y,up)=>({s,x,y,up});
function headWords(y,week){return[W_(week,40,y),W_('Exercise',80,y),W_('Warm-up',220,y),W_('Working',270,y),W_('Reps',320,y),
  W_('Early Set',360,y),W_('Last Set',410,y),W_('Rest',460,y),W_('Notes',500,y),
  W_('Sets',222,y-10),W_('Sets',272,y-10),W_('RPE',362,y-10),W_('RPE',412,y-10)]}
function rowWords(y,name,c){return[W_(name,80,y),W_(c[0],225,y),W_(c[1],278,y),W_(c[2],322,y),W_(c[3],362,y),W_(c[4],415,y),W_(c[5],460,y)]}
const DAYS=[['Upper #1',[['Barbell Bench Press',['2-3','3','6-8','~8','9','~3-4 min']],['Lat Pulldown',['1-2','3','10-12','~8-9','9','~2-3 min']],['Cable Lateral Raise',['1','2','12-15','~9','10','~1-2 min']]]],
  ['Lower #1',[['Hack Squat',['2-3','3','8-10','~8','9','~3-4 min']],['Seated Leg Curl',['1','3','10-12','~8-9','10','~1-2 min']],['Standing Calf Raise',['1','4','10-12','~8','10','~1-2 min']]]],
  ['Arms #1',[['EZ Bar Curl',['1','3','8-10','~8','9','~1-2 min']],['Rope Pushdown',['1','3','10-12','~8','9','~1-2 min']],['Hammer Curl',['1','2','12-15','~9','10','~1-2 min']]]]];
function dayPage(week,di,restAfter){
  const [name,rows]=DAYS[di], w=headWords(700,'WEEK '+week);
  rows.forEach((r,i)=>w.push(...rowWords(670-i*22,r[0],r[1])));
  w.push(W_(name,30,615,1));
  if(restAfter)w.push(W_('Suggested rest day (optional): take a full day off before the next session.',80,590));
  return{words:w};
}
function guide(weeks){
  const pages=[['BLOCK 1: FOUNDATION','Read the notes on each table before you start.']];
  for(let wk=1;wk<=weeks;wk++)for(let d=0;d<3;d++)pages.push(dayPage(wk,d,d===1));
  return makePdf(pages);
}
const ARMS_LINES=['Day 2 Arms','Cable Curl 3 x 12','Overhead Extension 3 x 10-12 reps','Wrist Curl 2 x 15, RPE 9'];
const PROSE=['Sleep is when you grow. Aim for seven to nine hours a night, and keep the times the same.'];
const mixed=()=>makePdf([dayPage(1,0,false),ARMS_LINES,PROSE]);

/* the model's answer for page 2 — the reader's shape, what those four lines say */
const it=(raw,name,sets,lo,hi,rpe)=>({raw,name,sets,repLow:lo,repHigh:hi,rir:null,rpe,rpeLast:null,rest:null,superset:null,technique:'',minutes:null,km:null,note:'',conf:0.9});
const ARMS={kind:'program',name:'',days:[{name:'Arms',order:0,weekday:null,block:'',week:null,deload:null,restAfter:null,items:[
  it('Cable Curl 3 x 12','Cable Curl',3,12,12,null),it('Overhead Extension 3 x 10-12 reps','Overhead Extension',3,10,12,null),
  it('Wrist Curl 2 x 15, RPE 9','Wrist Curl',2,15,15,9)]}],unknownText:[]};
let CALLS=[], DOWN=false;
function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\//.test(url))return Promise.reject(new Error('unexpected host '+url));
  const msgs=JSON.parse(init.body).messages;
  CALLS.push(msgs.map(m=>typeof m.content==='string'?m.content:'').join('\n'));
  if(DOWN)return Promise.resolve(new Response('{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}',{status:529,headers:{'content-type':'application/json'}}));
  const env={content:[{type:'text',text:JSON.stringify(ARMS)}],usage:{input_tokens:900,output_tokens:300}};
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
const KEYS={AI_IMPORT_KEY:'sk-ant-test',AI_IMPORT_MODEL:'claude-haiku-5-5'};
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.aiImport=true;`;
const DONE=()=>NAV.length&&NAV[NAV.length-1].screen==='progReview'||!!document.querySelector('.pistate.bad');
async function put(p,pdf){
  await p.page.evaluate("PIMP=null;NAV=NAV.filter(x=>x.screen!=='progReview');go('progImport')");
  await p.page.waitForSelector('#pi_file',{state:'attached',timeout:8000});
  await p.page.setInputFiles('#pi_file',{name:'guide.pdf',mimeType:'application/pdf',buffer:pdf});
  await p.page.waitForFunction(DONE,null,{timeout:120000});
  return p.page.evaluate(()=>{const bad=document.querySelector('.pistate.bad'),dr=!bad&&piDraftNow();
    return{bad:bad?bad.innerText:null,cover:dr?dr.cover:null,shape:dr&&dr.days.some(d=>d.week!=null)?draftShape(dr):null,
      days:dr?dr.days.map(d=>[d.name,d.week,d.restAfter,d.items.map(i=>i.name)]):null,page:document.body.innerText}});
}

(async()=>{
for(const lang of ['en','uk']){
  const L=lang+': ';
  const W=await H.boot({net,env:KEYS});
  const u=W.user('ivan','Ivan');
  const p=await boot({lang,seed:'lifter',state:SIGNIN(u)});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
  try{
    await wire(p.page,W);
    CALLS=[]; DOWN=false;
    const a=await put(p,guide(21));
    t(L+'64 pages of tables: read with no call to the model, nothing refused as too long',()=>{ok(!a.bad,'failed: '+a.bad);is(CALLS.length,0)});
    t(L+'21 weeks, 63 trainings, 189 rows, every cell read',()=>{
      is([a.shape.weeks,a.shape.trainings,a.shape.rows],[21,63,189]);
      is(a.cover,{rows:189,cells:0,rule:63,ai:0,pages:64});
    });
    t(L+'days named from the sideways labels, the week from the header, the rest day after Lower #1',()=>{
      is(a.days.slice(0,3).map(d=>d.slice(0,3)),[['Upper #1',1,null],['Lower #1',1,'optional'],['Arms #1',1,null]]);
      is(a.days[62].slice(0,2),['Arms #1',21]);
      is(a.days[0][3],['Barbell Bench Press','Lat Pulldown','Cable Lateral Raise']);
    });
    t(L+'"How it was read" is on the check screen',()=>ok(/(How it was read|Як прочитано)/.test(a.page)&&/(Rows from tables|Рядків із таблиць)/.test(a.page),'card missing'));

    CALLS=[];
    const b=await put(p,mixed());
    t(L+'a page written as lines goes to the model, alone: one call, page 2\'s text, not the table or the prose',()=>{
      ok(!b.bad,'failed: '+b.bad); is(CALLS.length,1);
      ok(/Overhead Extension 3 x 10-12/.test(CALLS[0]),'page 2 not sent');
      ok(!/Barbell Bench Press|Sleep is when you grow/.test(CALLS[0]),'sent more than page 2');
    });
    t(L+'the days in page order: the table\'s day, then the model\'s',()=>{
      is(b.days.map(d=>[d[0],d[3].length]),[['Upper #1',3],['Arms',3]]);
      is([b.cover.rule,b.cover.ai,b.cover.aiRead],[1,1,1]);
    });

    DOWN=true; CALLS=[];
    const c=await put(p,makePdf([dayPage(1,0,false),ARMS_LINES.concat(['Reverse Curl 2 x 20']),PROSE]));
    t(L+'the model down: the table still comes in, page 2 is named as not read',()=>{
      ok(!c.bad,'the whole import failed: '+c.bad); ok(CALLS.length>0,'the model was not asked');
      is(c.days.map(d=>d[0]),['Upper #1']);
      ok(/(Page 2: the reader could not make it out|Сторінка 2: не вдалося розібрати)/.test(c.page),'page 2 not named');
    });
  }finally{await p.close()}
}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1)});
