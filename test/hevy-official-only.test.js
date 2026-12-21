/* Hevy comes in only by its official routes (CLAUDE.md, Integrations; Ivan,
   20 Dec: «Випускати виправлення продуктів людьми і прибирати посилання
   Hevy?» — «Да, да.»): the person's own API key (api.hevyapp.com/v1, never
   stored) and Hevy's CSV export read on the phone (data/hevy.js).

   What a person saw before: a Hevy share link pasted into the program import
   was read by fetching Hevy's public web page — the plain HTML, the link
   preview picture, then the page opened in Cloudflare's browser service. That
   is scraping. This scans the Worker and the client for any way back to it,
   and asks the real Worker for the old route.

     node test/hevy-official-only.test.js                                    */
const fs=require('fs'), path=require('path');
const {boot}=require('./worker-harness');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Comments may name what was removed and why; only code counts. */
const noComments=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"\\])\/\/.*$/gm,'$1');
function walk(dir,out){
  fs.readdirSync(dir,{withFileTypes:true}).forEach(e=>{
    const p=path.join(dir,e.name);
    if(e.isDirectory()){if(e.name!=='vendor')walk(p,out)}
    else if(/\.js$/.test(e.name))out.push(p);
  });
  return out;
}
const FILES=walk(path.join(ROOT,'worker'),[]).concat(walk(path.join(ROOT,'public','js'),[]))
  .map(f=>({f:path.relative(ROOT,f),src:noComments(fs.readFileSync(f,'utf8'))}));

/* Every way the old reader reached Hevy's web pages. */
const SCRAPE=[
  [/https?:\/\/(?:www\.)?hevy\.com/i,        "an address on Hevy's website (hevy.com)"],
  [/['"`]https:\/\/hevy\.com\//i,            "a request built on hevy.com"],
  [/hevyapp\.com\/(?!v1\/)/i,                "a Hevy address other than the official API (api.hevyapp.com/v1/)"],
  [/import\/hevy-link/,                      'the share-link route'],
  [/browser-rendering/,                      "Cloudflare's browser service, which opened the page"],
  [/__NEXT_DATA__/,                          "reading data out of a web page's scripts"],
];

t("a Hevy share link was read by fetching Hevy's web page: no code reaches Hevy's website",()=>{
  ok(FILES.length>50,'the scan saw only '+FILES.length+' files');
  ok(FILES.some(x=>x.f==='worker/index.js'),'the Worker was not scanned');
  ok(FILES.some(x=>x.f==='public/js/data/program-import.js'),'the client import was not scanned');
  const hits=[];
  FILES.forEach(({f,src})=>SCRAPE.forEach(([re,what])=>{if(re.test(src))hits.push(f+': '+what)}));
  is(hits,[],'still reads Hevy pages:');
});

t('the official API stays: the Worker still asks api.hevyapp.com/v1 with the key',()=>{
  const W=FILES.find(x=>x.f==='worker/index.js').src;
  ok(/'https:\/\/api\.hevyapp\.com\/v1\/'/.test(W),'the Hevy API address is gone');
  ok(/path: 'import\/hevy',/.test(W),'the import/hevy route is gone');
  ok(FILES.some(x=>x.f==='public/js/data/hevy.js'),'the Hevy CSV import is gone');
  ok(/need:\['start_time','exercise_title'\]/.test(FILES.find(x=>x.f==='public/js/domain/import-formats.js').src),
    "Hevy's CSV columns are no longer recognised");
});

t("the old route is not served, and asking for it fetches nothing",async()=>{
  const seen=[];
  const net=async(url)=>{seen.push(String(url));return new Response('<html></html>',{status:200,headers:{'content-type':'text/html'}})};
  const W=await boot({net,env:{CF_ACCOUNT_ID:'acc',CF_BROWSER_TOKEN:'tok'}});
  const me=W.user('ivan');
  for(const who of [null,me]){
    const r=await W.call('POST','import/hevy-link',{url:'https://hevy.com/routine/abcd1234'},who);
    is(r.status,404,(who?'signed in':'signed out')+': the route answers');
  }
  is(seen,[],'requests made to the outside');
});

(async()=>{
  for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
