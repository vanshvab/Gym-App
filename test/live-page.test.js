/* The relatives' map page (public/live.html, Fable's privacy check of 29 Dec): it loads nothing from anyone else, tells search
   engines and other sites nothing, and stopping the letters or saying yes takes a POST, so a mail filter that opens every
   link in a letter neither stops nor confirms anything. */
const fs=require('fs'),path=require('path');
const H=fs.readFileSync(path.join(__dirname,'..','public','live.html'),'utf8');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}
t('no script, style, font, picture or map tile from another host',()=>{
  const ext=[...H.matchAll(/(?:src|href)\s*=\s*["']([^"']+)/g),...H.matchAll(/url\(([^)]+)\)/g)].map(m=>m[1]).filter(u=>/^(https?:)?\/\//i.test(u));
  ok(!ext.length,'outside addresses: '+ext.join(', '));
  ok(!/fetch\(\s*['"]https?:/.test(H),'fetches another host');
});
t('noindex and no referrer',()=>{
  ok(/<meta name="robots" content="noindex/.test(H),'no noindex');
  ok(/<meta name="referrer" content="no-referrer">/.test(H),'no referrer meta');
});
t('the key is read from the fragment and goes only to our own API',()=>{
  ok(/location\.hash/.test(H)&&!/location\.search/.test(H),'the key must come from #, which no server sees');
  const calls=[...H.matchAll(/fetch\(\s*'([^']+)'/g)].map(m=>m[1]);
  ok(calls.length&&calls.every(u=>u.indexOf('/api/live/')===0),'fetches: '+calls.join(', '));
});
t('the key never goes in a request address (request logs keep those), only in a header',()=>{
  ok(!/\?k=/.test(H),'a ?k= in a request');
  ok((H.match(/'x-live-key':q\[2\]/g)||[]).length===2,'open and yes/stop must send the key as x-live-key');
});
t('an unknown stop or yes key is not told Done',()=>{
  ok(/r\.status===404\)\{show\('<h1>'\+esc\(y\?L\.gone:L\.old\)/.test(H),'a 404 is not shown as too old');
});
t('yes and stop are a button that POSTs, never the page opening alone',()=>{
  const m=/fetch\('\/api\/live\/'\+kind,\{method:'POST'/.exec(H);
  ok(m,'yes/out are not POSTed');
  ok(/b\.onclick=function/.test(H),'not behind a button');
  ok(!/fetch\('\/api\/live\/(out|yes)[^']*'\s*\)/.test(H),'a GET to out/yes');
});
t('a link that has ended never says the workout finished',()=>{
  ok(/st==='done'\|\|st==='stopped'/.test(H)&&/L\.gone/.test(H),'states missing');
  ok(/quiet:'Last signal at \{t\}\. No Finish yet\.'/.test(H),'the quiet state does not say there was no Finish');
});
t('the 112 sentence is on every state with a map and on the yes and stop pages',()=>{
  ok((H.match(/L\.sos/g)||[]).length>=2,'112 sentence missing');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exitCode=fail?1:0;
