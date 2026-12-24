/* Throwaway stand: the real Worker and pages over HTTPS on localhost, a stood-in Apple and Google on another origin.
   Every step is logged; no real account, no real provider. */
const https=require('https'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.join(__dirname,'../..'),{boot}=require(ROOT+'/test/worker-harness.js'),{apple,WEB_SECRETS,ISS}=require(ROOT+'/test/apple-stand.js');
const APP='https://localhost:8443',IDP='https://127.0.0.1:9443',REAL='https://overhuman.app',MAIL='ola@example.no';
const log=(...a)=>{const l=new Date().toISOString().slice(11,23)+' '+a.join(' ');console.log(l);fs.appendFileSync(process.env.LOG||'/tmp/probe.log',l+'\n')};
const tls={key:fs.readFileSync(process.env.TLS_KEY),cert:fs.readFileSync(process.env.TLS_CERT)};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'};
const body=q=>new Promise(r=>{const b=[];q.on('data',x=>b.push(x));q.on('end',()=>r(Buffer.concat(b)))});
const SPY=`<script>(function(){var id=sessionStorage.probe||(sessionStorage.probe=Math.random().toString(36).slice(2,6));function say(w){try{var s=JSON.parse(localStorage.getItem(typeof KEY==='string'?KEY:'')||'{}');fetch('/__say',{method:'POST',body:JSON.stringify({w:w,ctx:id,sa:navigator.standalone,opener:!!window.opener,hist:history.length,at:location.pathname+location.search.replace(/=[0-9a-f]{20,}/,'=<code>'),vis:document.visibilityState,mem:typeof ST!=='undefined'&&ST.cloud?!!ST.cloud.token:null,stored:!!(s.cloud&&s.cloud.token),pname:typeof ST!=='undefined'&&ST.profile?ST.profile.name:null,uname:typeof ST!=='undefined'&&ST.cloud&&ST.cloud.user?ST.cloud.user.name:null})})}catch(e){}}
say('load');setInterval(function(){say('tick')},4000);['pageshow','pagehide','focus'].forEach(function(e){addEventListener(e,function(){say(e)})});document.addEventListener('visibilitychange',function(){say('visibility')});
addEventListener('message',function(e){if(e.data&&e.data.probe)say('MESSAGE '+e.data.probe+' from '+e.origin)});
if(${JSON.stringify(process.env.MODE||'')}==='popup')addEventListener('load',function(){var b=document.createElement('button');b.textContent='Probe popup';b.style.cssText='position:fixed;top:60px;left:20px;z-index:99999;padding:16px;background:#fff;color:#000';b.onclick=function(){var w=window.open('${IDP}/popup','probe','width=400,height=600');say('window.open '+(w?'gave a window':'null'));var n=0,i=setInterval(function(){if(w&&w.closed){say('popup closed');clearInterval(i)}if(++n>40)clearInterval(i)},500)};document.body.appendChild(b)});
})()</script>`;
(async()=>{
  const A=apple(),G={};
  const net=async(u,i)=>{if(String(u)==='https://oauth2.googleapis.com/token'){const f=Object.fromEntries(new URLSearchParams(i.body)),b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');log('SERVER google token asked, code known:',!!G[f.code]);
      return new Response(JSON.stringify({id_token:'e30.'+b({iss:'https://accounts.google.com',aud:'gid',exp:Date.now()/1000+3600,sub:'g1',email:MAIL,email_verified:true,name:'Ola Nordmann'})+'.x'}),{headers:{'content-type':'application/json'}})}
    return A.net(u,i)};
  const W=await boot({net,env:Object.assign({},WEB_SECRETS,{GOOGLE_CLIENT_ID:'gid',GOOGLE_CLIENT_SECRET:'gs',RESEND_API_KEY:'x',MAIL_FROM:'x@y.no'})});
  const u=W.user('ola');W.DB.db.prepare('UPDATE users SET name=NULL').run();
  https.createServer(tls,async(q,r)=>{const url=new URL(q.url,APP),b=await body(q);
    if(url.pathname==='/__say'){log('PAGE',b.toString());r.writeHead(204);return r.end()}
    if(url.pathname.startsWith('/api/')||url.pathname==='/login'){
      const h={};for(const[k,v]of Object.entries(q.headers))if(k!=='host'&&k!=='connection'&&k!=='content-length'&&k!=='transfer-encoding')h[k]=v;
      if(h.origin)h.origin=h.origin===APP?REAL:h.origin===IDP||h.origin==='null'?ISS:h.origin;
      const res=await W.fetchRaw(new Request(REAL+q.url,{method:q.method,headers:h,body:/GET|HEAD/.test(q.method)?undefined:b}));
      const out={};res.headers.forEach((v,k)=>{if(k!=='set-cookie'&&k!=='strict-transport-security')out[k]=v});const set=res.headers.getSetCookie();if(set.length)out['set-cookie']=set;
      let to=out.location;if(to){if(to.startsWith(ISS))to=IDP+'/apple?to='+encodeURIComponent(to);else if(to.startsWith('https://accounts.google.com'))to=IDP+'/google?to='+encodeURIComponent(to);else to=to.replace(REAL,APP);out.location=to}
      if(/auth/.test(url.pathname))log('SERVER',q.method,url.pathname,res.status,'cookie:',/oh_/.test(q.headers.cookie||''),'->',(out.location||'').split('?')[0]+(/signin_error=[^&]*/.exec(out.location||'')||/signin=/.exec(out.location||'')||[''])[0],'users',W.DB.db.prepare('SELECT COUNT(*) n FROM users').get().n);
      r.writeHead(res.status,out);return r.end(Buffer.from(await res.arrayBuffer()))}
    let f=path.join(ROOT,'public',decodeURIComponent(url.pathname));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(ROOT,'public/index.html');
    let d=fs.readFileSync(f);if(f.endsWith('index.html'))d=Buffer.from(d.toString().replace('</body>',()=>SPY+'</body>'));
    const {SECURITY_HEADERS}=await import(ROOT+'/worker/headers.js'),H=Object.assign({},SECURITY_HEADERS,{'content-type':types[path.extname(f)]||'application/octet-stream'});delete H['strict-transport-security'];
    r.writeHead(200,H);r.end(d)}).listen(8443);
  https.createServer(tls,async(q,r)=>{const url=new URL(q.url,IDP),to=url.searchParams.get('to');log('IDP',url.pathname);
    const page=x=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end('<!doctype html><meta name=viewport content="width=device-width"><body style="font:20px system-ui;padding:80px 20px"><h1>Stand provider</h1>'+x)};
    if(url.pathname==='/apple'){const f=new URLSearchParams(A.page(to,'a1',{email:MAIL},{form:{user:JSON.stringify({name:{firstName:'Ola',lastName:'Nordmann'},email:MAIL})}}));
      return page('<form method=post action="'+APP+'/api/auth/apple/callback">'+[...f].map(([k,v])=>'<input type=hidden name="'+k+'" value="'+v.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">').join('')+'<button style="font-size:24px;padding:20px">Provider continue</button></form>')}
    if(url.pathname==='/google'){const o=new URL(to),c=crypto.randomUUID();G[c]=1;return page('<a style="display:block;padding:20px;background:#ddd" href="'+APP+'/api/auth/google/callback?code='+c+'&state='+o.searchParams.get('state')+'">Provider continue</a>')}
    if(url.pathname==='/popup')return page('<p id=o></p><button style="font-size:24px;padding:20px" onclick="opener&&opener.postMessage({probe:\'hello\'},\''+APP+'\');fetch(\'/said?opener=\'+!!opener);setTimeout(()=>window.close(),500)">Provider continue</button><script>o.textContent=\'opener \'+!!window.opener+\' standalone \'+navigator.standalone;fetch(\'/said?open-opener=\'+!!window.opener+\'-sa-\'+navigator.standalone)</script>');
    log('IDP said',url.search);r.writeHead(204);r.end()}).listen(9443);
  log('ready');
})();
