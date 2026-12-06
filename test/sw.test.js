/* The service worker, read as a file.

   What it guards came from a real failure: the app on overhuman.app opened
   as a black page reading "Safari can't open the page. The error was:
   'Response served by service worker has redirections'", while the very same
   address opened fine in a browser with no worker installed.

   The cause is a rule of the spec rather than a quirk: a navigation may not
   be answered with a response that followed a redirect, because the browser
   would have no way to tell the page which address it ended up at. The
   worker fetched the page with redirects followed, as fetch() does by
   default, and handed the result straight back. One hop in front of the app
   — apex to www, http to https, a path to a path with a slash — and the app
   stops opening. None of those is the app's to control, so the worker has to
   survive them.

   This is a file check because the behaviour needs a browser and a server
   that redirects to see it. It is not a substitute for that; it is a guard
   against the branch being removed by someone who cannot reproduce the bug.  */
const fs=require('fs'),path=require('path');
const SW=fs.readFileSync(path.join(__dirname,'..','public','sw.js'),'utf8');
/* The handler only, so a mention inside a comment elsewhere cannot pass. */
const H=SW.slice(SW.indexOf("addEventListener('fetch'"));
const CODE=H.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

t('a navigation that followed a redirect is rebuilt before it is served',()=>{
  ok(/res\.redirected/.test(CODE),'the worker asks whether the response was redirected');
  ok(/req\.mode\s*===\s*'navigate'\s*&&\s*res\.redirected/.test(CODE),
     'and asks it about navigations, the only kind the rule applies to');
  ok(/new Response\(/.test(CODE),'a response is built rather than the redirected one passed on');
});

t('the rebuilt response keeps what the page needs',()=>{
  ok(/status:\s*res\.status/.test(CODE),'the status');
  ok(/headers:\s*res\.headers/.test(CODE),'and the headers — the content type among them');
});

t('what goes into the cache is the rebuilt response, not the redirected one',()=>{
  /* The flag survives being stored. Caching the original would answer the
     next load from the cache with the same forbidden response, offline,
     where there is nothing left to fall back to. So the clone taken for the
     cache must come after the rebuild, not before it. */
  const put=CODE.indexOf('c.put(');
  const clean=CODE.indexOf('res.redirected');
  ok(clean>=0&&put>=0,'both steps are there');
  ok(clean<put,'the redirect is dealt with first, and the cache copy taken from the result');
});

t('the version was moved on, or no browser will install the fix',()=>{
  const m=SW.match(/const CACHE\s*=\s*'overhuman-v(\d+)'/);
  ok(m,'there is a version');
  ok(parseInt(m[1],10)>=71,'and it is past the one that shipped the broken worker: v'+m[1]);
});

/* Every script the page loads has to be in the worker's shell list.

   CLAUDE.md has said so all along; nothing checked it, and eight files had
   drifted out — meal-windows, screen-meals, swipe-row and five more. The app
   still worked online, because the fetch handler goes to the network first,
   so the gap stays invisible until the moment it matters: a phone with no
   signal in a gym, or an update landing while the page is open. Then the
   shell comes from the cache and those eight are not in it.

   The reverse is worse. addAll() is all-or-nothing: one path in the list
   that 404s and the install rejects, the new worker never activates, and
   every phone goes on serving the old version — a deploy that silently does
   nothing, for everybody, until somebody clears their site data. */
/* Run the worker's own install, the way a browser does, against the real
   index.html: everything it caches is what a phone with no signal will have.
   The scripts are read off index.html (one list, not two to keep in step), so
   what is checked is the behaviour, not a copy of a list. */
async function install(){
  const PUB=path.join(__dirname,'..','public'), cached=[], handlers={};
  const fetchFile=async u=>{const rel=String(u).replace(/^\.\//,'')||'index.html';
    const f=path.join(PUB,rel==='/'?'index.html':rel);
    return fs.existsSync(f)&&fs.statSync(f).isFile()?{ok:true,status:200,text:async()=>fs.readFileSync(f,'utf8')}:{ok:false,status:404,text:async()=>''}};
  const self={addEventListener:(k,f)=>handlers[k]=f,skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={open:async()=>({addAll:async reqs=>{for(const r of reqs){const res=await fetchFile(r.url);
    if(!res.ok)throw new Error('addAll: '+r.url+' is '+res.status);cached.push(r.url)}}}),keys:async()=>[]};
  class Req{constructor(u,o){this.url=u;this.opt=o}}
  new Function('self','caches','fetch','Request','Response',SW)(self,caches,fetchFile,Req,class{});
  let done;handlers.install({waitUntil:p=>done=p});
  await done;
  return cached;
}
const T2=[];
T2.push(['installing caches every script index.html loads, and the static shell',async()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
  const scripts=(html.match(/<script src="[^"]+"/g)||[]).map(m=>'./'+/"([^"]+)"/.exec(m)[1]);
  ok(scripts.length>40,'only '+scripts.length+' scripts found — the scan is reading the wrong file');
  const cached=await install();
  const miss=scripts.filter(f=>cached.indexOf(f)<0);
  ok(!miss.length,'absent offline and after an update: '+miss.join(', '));
  ['./','./index.html','./manifest.webmanifest','./fonts/onest-latin-400.woff2'].forEach(f=>ok(cached.indexOf(f)>=0,f+' is cached'));
}]);
/* addAll() is all-or-nothing: one path that 404s and the install rejects,
   the new worker never activates, and every phone keeps the old version. */
T2.push(['and every path it caches is a file that exists (the install succeeds)',async()=>{
  const cached=await install();
  ok(cached.length>60,'cached '+cached.length);
}]);
T2.push(['a script that index.html loads but does not exist fails the install, loudly',async()=>{
  const real=fs.readFileSync;
  fs.readFileSync=function(f){const out=real.apply(fs,arguments);
    return String(f).endsWith('index.html')?String(out).replace('</body>','<script src="js/gone.js"></script></body>'):out};
  try{await install();ok(false,'installed anyway')}catch(e){ok(/gone\.js/.test(e.message),e.message)}
  finally{fs.readFileSync=real}
}]);

(async()=>{
  for(const [n,f] of T2){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log('');
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
