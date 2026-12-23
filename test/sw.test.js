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

/* ---------- one build, whole ----------
   15 Dec, Ivan mid-workout (1:18:11, 19 sets): the logger drew «That screen
   could not be drawn … Can't find variable: uiStep». uiStep lives in kit.js
   and arrived in the same deploy as the screen-train.js that calls it; the
   phone ran the new screen-train.js with the old kit.js. The worker served
   each file network-first with that file's own cache fallback, so one script
   could come from one deploy and the next from another. Now a deploy stamps
   its id on every address and in every file (scripts/stamp-sw.js), and the
   worker installs one build whole or not at all. Stamped here exactly the way
   the deploy stamps, on copies in memory. */
const {stamp:stampSw,stampHtml,stampJs}=require('../scripts/stamp-sw.js');
const PUBD=path.join(__dirname,'..','public');
/* The deploy of build `id`: index.html and its scripts as Cloudflare would
   hold them after the build step, with `stale` files still the previous
   build's. */
function deployed(id,stale,oldId){
  const html0=fs.readFileSync(path.join(PUBD,'index.html'),'utf8');
  const {html,files}=stampHtml(html0,id);
  const map={'index.html':html};
  for(const f of files){const src=fs.readFileSync(path.join(PUBD,f),'utf8');map[f]=stampJs(src,(stale||[]).includes(f)?oldId:id)}
  return {map,files};
}
async function installBuild(sw,map){
  const cached=new Map(), handlers={}; let deleted=[];
  const fetchFile=async u=>{const rel=String(u).replace(/^\.\//,'').replace(/\?.*$/,'')||'index.html';
    const key=rel==='/'?'index.html':rel;
    if(map[key]!=null)return {ok:true,status:200,text:async()=>map[key]};
    const f=path.join(PUBD,key);
    return fs.existsSync(f)&&fs.statSync(f).isFile()?{ok:true,status:200,text:async()=>fs.readFileSync(f,'utf8')}:{ok:false,status:404,text:async()=>''}};
  const self={addEventListener:(k,f)=>handlers[k]=f,skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={open:async()=>({
      addAll:async reqs=>{for(const r of reqs){const res=await fetchFile(r.url);if(!res.ok)throw new Error('addAll: '+r.url+' is '+res.status);cached.set(r.url,await res.text())}},
      match:async u=>cached.has(u)?{text:async()=>cached.get(u)}:undefined}),
    delete:async k=>{deleted.push(k);cached.clear();return true},keys:async()=>[]};
  class Req{constructor(u,o){this.url=u;this.opt=o}}
  new Function('self','caches','fetch','Request','Response',sw)(self,caches,fetchFile,Req,class{});
  let done;handlers.install({waitUntil:p=>done=p});
  let err=null;try{await done}catch(e){err=e}
  return {err,cached,deleted};
}
T2.push(['a deploy whose scripts all carry its build installs, every script under its ?v= address',async()=>{
  const {map,files}=deployed('bbbbbbb');
  const r=await installBuild(stampSw(SW,'bbbbbbb'),map);
  ok(!r.err,'install failed: '+(r.err&&r.err.message));
  ok(r.cached.has('./js/ui/kit.js?v=bbbbbbb')&&r.cached.has('./js/ui/screen-train.js?v=bbbbbbb'),'kit.js and screen-train.js cached under the build address');
  is2(files.filter(f=>!r.cached.has('./'+f+'?v=bbbbbbb')).length,0,'every script cached');
}]);
T2.push(["Can't find variable: uiStep — a stale kit.js under the new build fails the install, the old worker stays",async()=>{
  const {map}=deployed('bbbbbbb',['js/ui/kit.js'],'aaaaaaa');
  ok(map['js/ui/kit.js'].trimEnd().endsWith('/* overhuman-build aaaaaaa */'),'the fixture really holds the old kit.js');
  const r=await installBuild(stampSw(SW,'bbbbbbb'),map);
  ok(r.err,'a mixed set installed — the phone would run new screen-train.js with old kit.js');
  ok(/kit\.js/.test(r.err.message),'the error names the file: '+r.err.message);
  ok(r.deleted.length===1&&/^overhuman-v\d+-bbbbbbb$/.test(r.deleted[0]),'the half-filled cache is dropped: '+r.deleted.join());
}]);
T2.push(['an index.html from another build than the worker is not installed either',async()=>{
  const {map}=deployed('aaaaaaa');
  const r=await installBuild(stampSw(SW,'bbbbbbb'),map);
  ok(r.err&&/not build bbbbbbb/.test(r.err.message),'installed a worker over another build’s page: '+(r.err&&r.err.message));
}]);
/* The page itself: what the running worker answers for a stamped script. */
async function serve(sw,url,{cache={},net}){
  const handlers={}, put=[];
  const self={addEventListener:(k,f)=>handlers[k]=f,location:{origin:'https://overhuman.app',href:'https://overhuman.app/'},skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={match:async r=>{const u=typeof r==='string'?r:r.url;return cache[u]?new Response(cache[u]):undefined},
    open:async()=>({put:async(r,res)=>{put.push([r.url||r,await res.text()])}})};
  let calls=0;
  const fetchNet=async r=>{calls++;const body=net(calls);return new Response(body,{status:200,headers:{'content-type':'text/javascript'}})};
  new Function('self','caches','fetch','Request','Response',sw)(self,caches,fetchNet,Request,Response);
  let p;handlers.fetch({request:new Request(url),respondWith:x=>p=x});
  const res=await p; await new Promise(r=>setTimeout(r,5));
  return {res,calls,put};
}
const KIT='https://overhuman.app/js/ui/kit.js?v=bbbbbbb';
T2.push(['the page is never handed a script from another build: stale twice is a network error, not old code',async()=>{
  const r=await serve(SW,KIT,{net:()=>'function old(){}\n/* overhuman-build aaaaaaa */\n'});
  ok(r.res.type==='error','served '+r.res.type+' '+r.res.status+' — old code under the new address');
  is2(r.calls,2,'asked once more past every cache before giving up');
  is2(r.put.length,0,'nothing stale kept');
}]);
T2.push(['a stale answer followed by the right build is served and kept',async()=>{
  const good='function uiStep(){}\n/* overhuman-build bbbbbbb */\n';
  const r=await serve(SW,KIT,{net:n=>n===1?'function old(){}\n/* overhuman-build aaaaaaa */\n':good});
  is2(await r.res.text(),good);
  is2(r.put.length,1,'kept for offline');
}]);
T2.push(['a stamped script already in the cache is served from it without the network',async()=>{
  const r=await serve(SW,KIT,{cache:{[KIT]:'cached'},net:()=>{throw new Error('network asked')}});
  is2(await r.res.text(),'cached');is2(r.calls,0,'network calls');
}]);
/* 22 Dec: the figures are pictures now, three megabytes of them, and a deploy a day dropped every one: a gym with no
   signal opened on empty tiles. They stand in a store a new version does not empty. */
T2.push(['the body figures stay on the phone when a new version takes over',async()=>{
  const FIG='https://overhuman.app/img/body/map-man-dark-2.avif', EQ='https://overhuman.app/img/eq/cable-1.webp';
  const stores={}, handlers={}, name=(/const CACHE = '([^']+)'/.exec(SW)||[])[1];
  const self={addEventListener:(k,f)=>handlers[k]=f,location:{origin:'https://overhuman.app',href:'https://overhuman.app/'},skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={match:async r=>{const u=r.url||r;for(const k in stores)if(stores[k][u])return new Response(stores[k][u]);return undefined},
    open:async k=>({put:async(r,res)=>{(stores[k]=stores[k]||{})[r.url||r]=await res.text()}}),keys:async()=>Object.keys(stores),delete:async k=>delete stores[k]};
  let net=0;
  const run=async sw=>{new Function('self','caches','fetch','Request','Response',sw)(self,caches,async()=>{net++;return new Response('picture',{status:200})},Request,Response)};
  const get=async u=>{let p;handlers.fetch({request:new Request(u),respondWith:x=>p=x,waitUntil(){}});const r=await p;await new Promise(r=>setTimeout(r,5));return r.text()};
  await run(SW); await get(FIG); await get(EQ);
  ok(stores[name]&&stores[name][EQ],'premise: an ordinary picture is kept with the version');
  is2(net,2,'both came over the network');
  const NEXT=SW.replace("'"+name+"'","'overhuman-v9999'"); await run(NEXT);
  let done; handlers.activate({waitUntil:p=>done=p}); await done;
  ok(!stores[name],'premise: the version before is dropped');
  is2(await get(FIG),'picture'); is2(net,2,'the figure is there without the network');
}]);
/* 23 Dec, before the domain moved to another Cloudflare account: a page load the server failed was answered with its
   error page, which was also kept in place of the app — so the next start with no signal opened the error too. */
async function pageLoad(status,cached){
  const handlers={}, put=[];
  const self={addEventListener:(k,f)=>handlers[k]=f,location:{origin:'https://overhuman.app',href:'https://overhuman.app/'},skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={match:async r=>{const u=typeof r==='string'?r:r.url;return cached&&u==='./index.html'?new Response('the app'):undefined},
    open:async()=>({put:async(r,res)=>{put.push(await res.text())}})};
  new Function('self','caches','fetch','Request','Response',SW)(self,caches,async()=>new Response('from the server',{status}),Request,Response);
  let p;handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://overhuman.app/'},respondWith:x=>p=x});
  const res=await p; await new Promise(r=>setTimeout(r,5));
  return {text:await res.text(),status:res.status,put};
}
T2.push(['the site is down with an error page: the app on this phone opens, and the error is not kept',async()=>{
  for(const status of [500,503,522,530]){
    const r=await pageLoad(status,true);
    is2(r.text,'the app','a '+status+':'); is2(r.put.length,0,'kept after a '+status+':');
  }
  const none=await pageLoad(503,false);
  is2(none.status,503,'nothing on the phone: the server’s own answer');
  const missing=await pageLoad(404,true);
  is2(missing.status,404,'a page that does not exist says so'); is2(missing.put.length,0,'a 404 kept:');
  const well=await pageLoad(200,true);
  is2(well.text,'from the server'); is2(well.put.length,1,'a good page is kept for offline:');
}]);
/* 23 Dec, the visitor counter switched on: Cloudflare adds it to a page only when the request asks for HTML (measured
   on the live site: Accept text/html has it, Accept star does not). The worker's own request carried no Accept, so from
   the second visit on — every phone that has the app — nobody was counted. */
T2.push(['a page opened through the worker is asked for as HTML, so the visitor counter is on it',async()=>{
  const handlers={}, asked=[];
  const self={addEventListener:(k,f)=>handlers[k]=f,location:{origin:'https://overhuman.app',href:'https://overhuman.app/'},skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
  const caches={match:async()=>undefined,open:async()=>({put:async()=>{}})};
  new Function('self','caches','fetch','Request','Response',SW)(self,caches,async(u,o)=>{asked.push(new Request(u,o));return new Response('page',{status:200})},Request,Response);
  let p;handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://overhuman.app/'},respondWith:x=>p=x});await p;
  is2(asked.length,1); ok(/^text\/html\b/.test(asked[0].headers.get('accept')||''),'Accept sent: '+asked[0].headers.get('accept'));
}]);
function is2(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async()=>{
  for(const [n,f] of T2){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log('');
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
