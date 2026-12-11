/* OVERHUMAN — "Couldn't read it right now · The reader didn't answer" on a
   bought PDF guide (Ivan, 11 Dec, P0).

   What happened: the guide was 26 pages of prose, photos and tables. The
   phone took its text layer (~38 000 characters), sent all of it in one
   request, and the Worker refuses text past IMP.text (20 000) with a 400.
   api() threw, and piStructure turned EVERY thrown error into 'down' — so
   a document that could never fit was told "try again in a minute".
   Three more holes on the same road: the phone gave up after api()'s 30 s
   while the server may take two models x 60 s; a switched-off AI consent and
   a refusal also read as 'down'; a PDF with no text layer sent an empty body.

   What must hold now, through the real app in Chrome and the real Worker
   (test/worker-harness.js) over the real schema:
     - the long guide is read in parts, every request under the server's
       limit, the progress says "n of N", and the check screen opens with
       every day the PDF holds (counted from the document, not the code);
     - pages with only pictures are named on the check screen;
     - each failure says its own truth: too many pages (with the numbers), a
       scan, AI switched off, the day's limit — never "the reader didn't answer";
     - piParts never cuts a page unless the page alone is too long, never
       loses or reorders a character, and every part fits.

   The PDF is built here, by hand (no copyrighted guide in the repository):
   US-letter pages with a JPEG on each, prose chapters, then weeks of tables.
   DeepSeek is stood in at the network in its own envelope and transcribes
   what it is sent, line by line — it sees only what the phone sent.

     node test/pdf-long-import.test.js                                        */
const fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- a PDF, by hand ---------- */
const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-32.jpg'));
function jpgSize(b){for(let i=2;i<b.length;){const m=b[i+1],len=b.readUInt16BE(i+2);if(m>=0xC0&&m<=0xC3)return{h:b.readUInt16BE(i+5),w:b.readUInt16BE(i+7)};i+=2+len}return{w:32,h:32}}
/* pages: [[line, line, …], …] — each line one text run on its own baseline;
   every page also carries the photo, as a bought guide does. */
function makePdf(pages){
  const objs=[], add=s=>{objs.push(s);return objs.length};
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const {w,h}=jpgSize(JPG);
  const img=add({head:'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+JPG.length+' >>',bin:JPG});
  const kids=[], pagesId=objs.length+1+pages.length*2;
  pages.forEach(lines=>{
    const esc=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
    let c='q 300 0 0 200 156 560 cm /Im1 Do Q\nBT /F1 10 Tf 14 TL 54 530 Td\n';
    lines.forEach(l=>{c+='('+esc(l)+') Tj T*\n'});
    c+='ET';
    const cs=add({head:'<< /Length '+Buffer.byteLength(c)+' >>',bin:Buffer.from(c)});
    kids.push(add('<< /Type /Page /Parent '+pagesId+' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 '+font+' 0 R >> /XObject << /Im1 '+img+' 0 R >> >> /Contents '+cs+' 0 R >>'));
  });
  add('<< /Type /Pages /Kids ['+kids.map(k=>k+' 0 R').join(' ')+'] /Count '+kids.length+' >>');
  const cat=add('<< /Type /Catalog /Pages '+pagesId+' 0 R >>');
  const parts=[Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n','latin1')], offs=[];
  let len=parts[0].length;
  objs.forEach((o,i)=>{
    offs.push(len);
    const b=typeof o==='string'?Buffer.from((i+1)+' 0 obj\n'+o+'\nendobj\n')
      :Buffer.concat([Buffer.from((i+1)+' 0 obj\n'+o.head+'\nstream\n'),o.bin,Buffer.from('\nendstream\nendobj\n')]);
    parts.push(b); len+=b.length;
  });
  const xref='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+(objs.length+1)+' /Root '+cat+' 0 R >>\nstartxref\n'+len+'\n%%EOF\n';
  parts.push(Buffer.from(xref));
  return Buffer.concat(parts);
}
/* The guide: a cover with only the photo, five chapters of prose, then
   twenty weeks of three days each. */
const PROSE='Add a little load or a rep each week while keeping two to three reps in reserve, and rest longer on the big lifts. ';
const EX=[['Back Squat',3,6,8,2,180],['Romanian Deadlift',3,8,10,2,150],['Leg Press',3,10,12,1,120],['Lying Leg Curl',3,10,12,1,90],
  ['Standing Calf Raise',4,12,15,0,60],['Barbell Bench Press',3,6,8,2,180],['Weighted Pull-Up',3,6,8,2,150],['Seated Dumbbell Press',3,8,10,1,120],
  ['Cable Row',3,10,12,1,90],['Cable Lateral Raise',3,12,15,0,60],['EZ-Bar Curl',3,10,12,0,60],['Overhead Triceps Extension',3,10,12,0,60]];
const DAYS=['Lower 1','Upper 1','Lower 2','Upper 2','Arms & Delts'];
function guide(weeks){
  const pages=[[]];
  for(let c=0;c<5;c++){const l=['Chapter '+(c+1)];for(let i=0;i<22;i++)l.push(PROSE.slice(0,96));pages.push(l)}
  for(let w=1;w<=weeks;w++){
    const l=['Week '+w];
    for(let d=0;d<3;d++){
      l.push(DAYS[(w+d)%5]);
      for(let e=0;e<6;e++){const x=EX[(w*3+d*5+e*7)%EX.length];l.push(x[0]+' '+x[1]+' x '+x[2]+'-'+x[3]+' RIR '+x[4]+' rest '+x[5])}
    }
    pages.push(l);
  }
  return pages;
}
const GUIDE=guide(20);
/* Counted from the document itself: every week page holds three days. */
const WANT_DAYS=20*3;
const WANT_ITEMS=20*3*6;

/* ---------- DeepSeek, stood in: it transcribes the text it was sent ---------- */
let SENT=[];
function transcribe(doc){
  const days=[]; let week=0, day=null;
  doc.split('\n').forEach(line=>{
    line=line.trim(); let m;
    if((m=/^Week (\d+)$/.exec(line))){week=+m[1];return}
    if(DAYS.indexOf(line)>=0){day={name:'W'+week+' '+line,order:days.length,weekday:null,items:[]};days.push(day);return}
    if(day&&(m=/^(.+?) (\d+) x (\d+)-(\d+) RIR (\d) rest (\d+)$/.exec(line)))
      day.items.push({raw:line,name:m[1],sets:+m[2],repLow:+m[3],repHigh:+m[4],rir:+m[5],rpe:null,rest:+m[6],superset:null,minutes:null,km:null,note:'',conf:0.95});
  });
  return{kind:'program',name:days.length?'Guide':'',days,unknownText:[]};
}
function net(url,init){
  if(!/deepseek\.com/.test(url))return Promise.reject(new Error('unexpected host '+url));
  const prompt=JSON.parse(init.body).messages.map(m=>typeof m.content==='string'?m.content:'').join('\n');
  const m=/"""\n([\s\S]*)\n"""/.exec(prompt), doc=m?m[1]:'';
  SENT.push(doc.length);
  const env={choices:[{message:{content:JSON.stringify(transcribe(doc))}}],usage:{prompt_tokens:Math.ceil(prompt.length/4),completion_tokens:800}};
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
/* AI_BURST_MIN raised: the real guard (10 a minute) makes a long document
   wait a minute between parts, which the phone does (PI_PACE, checked on its
   own below) — here it would only make the test wait. */
const KEYS={DEEPSEEK_API_KEY:'sk-ds-test',DEEPSEEK_MODEL:'deepseek-chat',AI_IMPORT_KEY:'',AI_IMPORT_MODEL:'',AI_BURST_MIN:'100'};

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

/* One PDF into the import screen; returns the review's days or the failure
   it showed, with every reading state seen on the way. */
async function importPdf(lang,pdf,o){
  o=o||{};
  const W=await H.boot({net,env:Object.assign({},KEYS,o.env||{})});
  const u=W.user('ivan','Ivan',o.user);
  const p=await boot({lang,seed:'lifter',state:SIGNIN(u)});
  if(!p)return null;
  try{
    await wire(p.page,W);
    SENT=[];
    await p.page.evaluate("go('progImport')");
    await p.page.waitForSelector('#pi_file',{state:'attached',timeout:8000});
    await p.page.evaluate(()=>{window.__seen=[];const o=new MutationObserver(()=>{const s=document.querySelector('.pistate');if(s)window.__seen.push(s.innerText)});o.observe(document.body,{subtree:true,childList:true,characterData:true})});
    await p.page.setInputFiles('#pi_file',{name:'guide.pdf',mimeType:'application/pdf',buffer:pdf});
    await p.page.waitForFunction(()=>{const top=NAV.length&&NAV[NAV.length-1].screen;return top==='progReview'||!!document.querySelector('.pistate.bad')},null,{timeout:60000});
    return await p.page.evaluate(()=>{
      const bad=document.querySelector('.pistate.bad');
      const dr=typeof piDraftNow==='function'?piDraftNow():null;
      return{failed:bad?bad.innerText:null,days:dr&&!bad?dr.days.length:0,items:dr&&!bad?dr.days.reduce((a,d)=>a+d.items.length,0):0,
        names:dr&&!bad?dr.days.slice(0,4).map(d=>d.name):[],pics:dr&&dr.pics||[],page:document.body.innerText,seen:window.__seen.slice()};
    });
  }finally{await p.close()}
}
const DOWN=["The reader didn't answer","Читач не відповідає"];

(async()=>{
/* ---------- piParts, pure ---------- */
const ctx={window:{},document:{},console,setTimeout};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','data','program-import.js'),'utf8')+';this.piParts=piParts;this.piHalves=piHalves;this.piRanges=piRanges;this.PI_PART=PI_PART;this.PI_WAIT=PI_WAIT;this.PI_TEXT_ONE=PI_TEXT_ONE;this.piReadParts=piReadParts;this.PI_PACE=PI_PACE;this.PiReadError=PiReadError;',ctx);
const IMP=(await import(path.join(__dirname,'..','worker','import-ai.js'))).IMP;
t('a part always fits the server, with room for the prompt',()=>{
  ok(ctx.PI_PART<IMP.text,'PI_PART '+ctx.PI_PART+' vs IMP.text '+IMP.text);
  ok(ctx.PI_TEXT_ONE<=IMP.text,'one pasted read '+ctx.PI_TEXT_ONE+' vs '+IMP.text);
});
t('the phone waits longer than the server can take (two models x IMP.timeout)',()=>ok(ctx.PI_WAIT>2*IMP.timeout,ctx.PI_WAIT+' <= '+2*IMP.timeout));
t('piParts: 2 000 random documents — every part fits, nothing lost or reordered, a page is cut only when it alone is too long',()=>{
  let seed=11; const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
  for(let k=0;k<2000;k++){
    const max=200+rnd(800), pages=[];
    for(let i=rnd(12);i>=0;i--){const lines=[];for(let j=rnd(15);j>=0;j--)lines.push('x'.repeat(rnd(3)?rnd(90):rnd(max*2))+'.');pages.push(rnd(5)?lines.join('\n'):'')}
    const r=ctx.piParts(pages,max);
    r.parts.forEach(p=>ok(p.text.length<=max,'part '+p.text.length+' > '+max));
    is(r.bare,pages.map((p,i)=>p.trim()?0:i+1).filter(Boolean),'pages with no words: ');
    const want=pages.map(p=>p.trim()).filter(Boolean).join('').replace(/\s/g,'');
    is(r.parts.map(p=>p.text).join('').replace(/\s/g,''),want,'text kept in order: ');
    pages.forEach((pg,i)=>{if(pg.trim()&&pg.trim().length<=max)ok(r.parts.filter(p=>p.from<=i+1&&p.to>=i+1).length===1,'page '+(i+1)+' cut though it fits')});
  }
});
{
  /* The per-minute guard refuses the 3rd call: the part waits and is read
     again, nothing is lost, the job does not fail. Then past PI_PACE.bursts
     refusals it is the day's limit, said as such. */
  ctx.PI_PACE.burstWait=20;
  const split={parts:[1,2,3,4,5].map(n=>({text:'part '+n,from:n,to:n})),bare:[]};
  let calls=0;
  const read=async txt=>{calls++;if(calls===3)throw new ctx.PiReadError('burst');return{kind:'program',prog:{name:'',days:[{name:txt,items:[1]}]}}};
  const r=await ctx.piReadParts(split,read);
  t('a part refused by the per-minute guard waits and is read again',()=>{is(r.got.map(g=>g.p.from),[1,2,3,4,5]);is(r.failed.length,0)});
  let why=null; try{await ctx.piReadParts(split,async()=>{throw new ctx.PiReadError('burst')})}catch(e){why=e.why}
  t('a guard that keeps refusing ends as the limit, not as "no answer"',()=>is(why,'limit'));
}
t('a part read again in halves is cut between its pages, never inside one',()=>{
  const r=ctx.piParts(['a'.repeat(900),'b'.repeat(900),'c'.repeat(900)],4000);
  is(r.parts.length,1);
  const h=ctx.piHalves(r.parts[0]);
  is(h.map(x=>[x.from,x.to,x.text.replace(/\s/g,'').length]),[[1,2,1800],[3,3,900]]);
});
t('piRanges: runs of pages',()=>is(ctx.piRanges([9,3,4,5,12,11]),[{from:3,to:5},{from:9,to:9},{from:11,to:12}]));

/* ---------- through the app ---------- */
const PDF=makePdf(GUIDE);
for(const lang of ['en','uk']){
  const L=lang+': ';
  const r=await importPdf(lang,PDF);
  if(!r){console.log('SKIP: playwright is not installed here');process.exit(0)}
  t(L+'a 26-page guide is read, not "the reader didn\'t answer"',()=>{
    ok(!r.failed,'failed with: '+r.failed);
    is([r.days,r.items],[WANT_DAYS,WANT_ITEMS],'days and exercises from the PDF: ');
    is(r.names,['W1 Upper 1','W1 Lower 2','W1 Upper 2','W2 Lower 2'],'in page order: ');
  });
  t(L+'every request was under the server\'s limit, and there were several',()=>{
    ok(SENT.length>1,'one request of '+SENT[0]);
    SENT.forEach(n=>ok(n<=IMP.text,n+' > '+IMP.text));
  });
  t(L+'the reading said how far it got (n of N)',()=>ok(r.seen.some(s=>/(Reading|Читаю) \d+ (of|з) \d+/.test(s)),r.seen.slice(0,3).join(' | ')));
  t(L+'the cover with only a picture is named on the check screen',()=>{
    is(r.pics,[{from:1,to:1}]);
    ok(/Page 1: pictures only|Сторінка 1: лише зображення/.test(r.page),'not said on the screen');
  });
}

/* ---------- each failure says its own truth ---------- */
const cases=[
  ['a PDF of more pages than one read takes: says how many, and the most',makePdf(guide(60)),{},
    {en:/has 66 pages; one read takes up to 60/,uk:/66 с\., а за раз читаю до 60/}],
  ['a scan (pictures of pages, no text): says so',makePdf([[],[],[]]),{},
    {en:/no text in it, only pictures/,uk:/немає тексту, лише зображення/}],
  ['AI switched off for the account: says where to turn it on',PDF,{user:{consent:false}},
    {en:/AI reading is switched off/,uk:/Читання з AI вимкнено/}],
  ['the day\'s AI budget used up (the breaker): says so',PDF,{env:{AI_DAY_USD_MAX:'0.0000001'}},
    {en:/reading limit is used up/,uk:/Ліміт читання на сьогодні вичерпано/}],
];
for(const [name,pdf,o,want] of cases)for(const lang of ['en','uk']){
  const r=await importPdf(lang,pdf,o);
  t(lang+': '+name,()=>{
    ok(r.failed,'no failure shown; days '+r.days);
    ok(want[lang].test(r.failed),'said: '+r.failed);
    ok(!DOWN.some(d=>r.failed.indexOf(d)>=0),'still "the reader didn\'t answer"');
  });
}

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1)});
