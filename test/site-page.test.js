/* The public pages /en/, /no/ and /uk/ (docs/site/plan.md), served with exactly the headers a visitor gets (public/_headers).
   Ivan, 24 Dec, of the draft: «дуже погано оптимізований для вебу. Переконайся, що все гарно працює для телефону,
   для ширини ПК і великого екрану». So on every size: nothing fails in the console, nothing pushes the page sideways,
   and on a tablet and a computer every scene is exactly one screen under the strip. Until his yes the page is also
   out of search, out of the app and out of the service worker's list.
   And Ivan, the same day: «Переконайся що ця сторінка існує англійською та українською без помилок та міксів». So every
   button is pressed and every slider moved, each word that ever appears on the page or in its labels is collected, and a
   Latin word on the Ukrainian page or a Cyrillic one on the English page fails, as does a wrong form after a number.
   English and Norwegian share an alphabet, so a word both pages say must be on the short list of words that are the same in both languages (SAME).

     node test/site-page.test.js
*/
const fs=require('fs'),path=require('path'),http=require('http');
const {headersFor}=require('./asset-headers.js');
const PUB=path.join(__dirname,'..','public'),rd=f=>fs.readFileSync(path.join(PUB,f),'utf8');
const TYPE={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const SIZES=[[390,844],[820,1180],[1280,720],[1440,900],[1920,1080],[2560,1440]];
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+e.message)}};
/* three pages at a time: a busy machine opens eighteen too slowly */
const few=async(list,f)=>{const out=[],q=[...list.entries()];await Promise.all([1,2,3].map(async()=>{while(q.length){const [i,x]=q.shift();out[i]=await f(x)}}));return out.flat()};
const none=a=>{if(a.length)throw new Error(a.slice(0,8).join(' | '))};
const files=[];(function walk(d){for(const f of fs.readdirSync(path.join(PUB,d))){const p=d+'/'+f;if(fs.statSync(path.join(PUB,p)).isDirectory())walk(p);else files.push(p)}})('site');
const DIR={en:'en',nb:'no',uk:'uk'},LANGS=Object.keys(DIR),HTML=Object.fromEntries(LANGS.map(l=>[l,rd(DIR[l]+'/index.html')])),html=Object.values(HTML).join('');

(async()=>{
  await t('the page asks search engines to stay away, and the app neither links nor lists it',()=>{
    none(LANGS.filter(l=>!/<meta name="robots" content="noindex">/.test(HTML[l])));
    none(['index.html','sw.js','manifest.webmanifest'].filter(f=>/["'(]\.?\/?(uk|en|no|site)\//.test(rd(f))));
  });
  await t('nothing comes from another host, and every file the page names exists',()=>{
    const src=html.replace(/<link rel="alternate"[^>]+>/g,'')+rd('site/site.css')+files.filter(f=>/\.js$/.test(f)).map(rd).join('');
    none((src.match(/(?:src|href)="https?:[^"]+|url\(["']?https?:[^)]+/g)||[]));
    none([...html.matchAll(/(?:src|href)="\/([^"#?]*)/g)].map(m=>m[1]).concat([...rd('site/site.css').matchAll(/url\(\/([^)]+)\)/g)].map(m=>m[1]))
      .filter(f=>f&&!fs.existsSync(path.join(PUB,f))));
  });
  await t('the drawn figure says in its file that a model made it, and no picture is heavy',()=>{
    const img=files.filter(f=>/^site\/img\/(front|back)/.test(f));if(img.length<20)throw new Error('only '+img.length+' figure files');
    none(img.filter(f=>!fs.readFileSync(path.join(PUB,f)).includes('trainedAlgorithmicMedia')));
    none(files.filter(f=>fs.statSync(path.join(PUB,f)).size>80*1024));
  });

  /* Ivan's iPhone, 24 Dec: the clock's strip and Safari's bar were white around a black page. Safari takes them from the page's own colours and scheme. */
  await t('the bars of a phone stay dark around the page: it says it is dark, and nothing light is pinned to the edge of a touch screen',async()=>{
    none(LANGS.filter(l=>!HTML[l].includes('<meta name="color-scheme" content="dark"><meta name="theme-color" content="#08080A">')));
    const css=rd('site/site.css');if(!/html\{[^}]*color-scheme:dark;background:#08080A;/.test(css)||!/body\{[^}]*background:#08080A;/.test(css))throw new Error('html and body are not plainly dark');
    if(!/matches\)document\.body\.append\(tip\)/.test(rd('site/home.js')))throw new Error('the white label of the mouse is on a touch screen');
  });

  await t('the three pages are one page: the same tags in the same order, and each names the other',()=>{
    const tags=h=>[...h.slice(h.indexOf('<body>')).matchAll(/<(\/?[a-z0-9]+)[^>]*?(?: id="([^"]+)")?[^>]*>/g)].map(m=>m[1]).join(' ');
    none(LANGS.filter(l=>tags(HTML[l])!==tags(HTML.en)).map(l=>l+': the markup differs from the English'));
    for(const l of LANGS){if(!HTML[l].includes('<html lang="'+l+'">'))throw new Error(l+': lang');
      for(const o of LANGS)if(!HTML[l].includes(`<link rel="alternate" hreflang="${o}" href="https://overhuman.app/${DIR[o]}/">`))throw new Error(l+': no hreflang '+o)}
    const keys=l=>{const T=new Function(rd('site/'+l+'.js')+';return TX')(),o=[];(function w(v,p){if(Array.isArray(v)||v&&typeof v==='object')for(const k in v)w(v[k],p+'.'+k);else o.push(p+':'+typeof v)})(T,'');return o};
    const b=keys('en');for(const l of ['uk','nb']){const a=keys(l);none(a.filter(k=>!b.includes(k)).map(k=>'only '+l+' '+k).concat(b.filter(k=>!a.includes(k)).map(k=>'not in '+l+' '+k)))}
    none(['uk.js','en.js','nb.js','races.js'].concat(LANGS.map(l=>'../'+DIR[l]+'/index.html')).filter(f=>/\u2014/.test(fs.readFileSync(path.join(PUB,'site',f),'utf8'))).map(f=>f+' has a long dash'));
  });

  const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(PUB,p.endsWith('/')?p+'index.html':p);
    if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
    const h=headersFor(p);delete h['strict-transport-security'];r.writeHead(200,{...h,'content-type':TYPE[f.split('.').pop()]||'application/octet-stream'});r.end(fs.readFileSync(f))});
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+srv.address().port;
  const {chromium}=require('playwright');const b=await chromium.launch();
  const open=async(w,h,lang='uk')=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<700,isMobile:w<700}),p=await c.newPage(),bad=[];
    p.on('console',m=>{if(['error','warning'].includes(m.type()))bad.push(m.text())});p.on('pageerror',e=>bad.push(e.message));p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
    await p.goto(base+'/'+DIR[lang]+'/',{waitUntil:'load'});await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';return document.fonts.ready});return{p,c,bad}};

  for(const lang of LANGS)for(const [w,h] of SIZES)await t('/'+DIR[lang]+'/ '+w+'×'+h+': no error, nothing sideways, '+(w<700?'a scene is at most a screen and a half':'every scene is one screen'),async()=>{
    const {p,c,bad}=await open(w,h,lang),n=await p.locator('.scene').count();if(n!==14)throw new Error(n+' scenes');
    for(let i=0;i<n;i++){await p.evaluate(i=>document.querySelectorAll('.scene')[i].scrollIntoView(),i);await p.waitForTimeout(60);
      const o=await p.evaluate(i=>{const s=document.querySelectorAll('.scene')[i],r=s.getBoundingClientRect(),W=document.documentElement.clientWidth,room=innerHeight-document.querySelector('.nav').offsetHeight,pad=parseFloat(getComputedStyle(s).paddingBottom);
        const out=[...s.querySelectorAll('h2,h3,p,button,label,.seg,.fig,svg')].filter(e=>e.checkVisibility()&&!e.closest('.sl,.sr,.sfig,.gth,details>p,.pack')).filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>W+1||b.left<-1||b.bottom>r.bottom-pad*.3)});
        return{n:s.dataset.n,k:r.height/room,over:document.documentElement.scrollWidth-W,out:out.slice(0,3).map(e=>e.id||e.className||e.tagName)}},i);
      if(o.over>0)bad.push(o.n+': '+o.over+' px sideways');if(w<700?o.k>1.5:Math.abs(o.k-1)>.01)bad.push(o.n+': '+o.k.toFixed(2)+' screens');if(o.out.length)bad.push(o.n+': outside '+o.out.join(','))}
    await c.close();none(bad)});

  const NAMES='OVERHUMAN|OH|Hevy|PDF|FIT|TCX|GPX|ZWO|CSV|App|Store|Google|Play|Garmin|Safari|Chrome|iPhone|Android|Shvab|Systems|Louis|Hansel|Toa|Heftiba|Susan|Wilkinson|Sonny|Mauricio|Masha|Koko|jeff|ahmadi|Wesual|Click'.split('|');
  const FORMS=[['сет','сети','сетів'],['тиждень','тижні','тижнів'],['ніч','ночі','ночей'],['година','години','годин'],['хвилина','хвилини','хвилин'],['повтор','повтори','повторів'],['ват','вати','ватів'],['м’яз','м’язи','м’язів']];
  /* everything the page ever says: what it opens with, then every change while each control is used */
  const walk=async lang=>{const {p,c,bad}=await open(1440,900,lang);
    const said=await p.evaluate(async()=>{const S=new Set,A=['aria-label','aria-valuetext','alt','title','placeholder','data-short','data-n'],own=document.documentElement.lang,wait=ms=>new Promise(r=>setTimeout(r,ms));
      const foreign=e=>{const l=e.closest('[lang]');return l&&l.lang!==own},el=e=>{if(!foreign(e))A.forEach(a=>e.hasAttribute(a)&&S.add(e.getAttribute(a)))};
      const tx=n=>{const e=n.parentElement;if(e&&!/^(SCRIPT|STYLE)$/.test(e.tagName)&&!foreign(e)){const b=e.closest('p,h1,h2,h3,h4,li,button,span,dt,dd,label,summary');S.add(n.data);if(b)S.add(b.textContent)}};
      const all=r=>{if(r.nodeType===3)return tx(r);if(r.nodeType!==1)return;el(r);r.querySelectorAll('*').forEach(el);const w=document.createTreeWalker(r,4);while(w.nextNode())tx(w.currentNode)};
      S.add(document.title);S.add(document.querySelector('meta[name=description]').content);all(document.body);
      new MutationObserver(m=>m.forEach(x=>x.type==='attributes'?el(x.target):x.type==='characterData'?tx(x.target):x.addedNodes.forEach(all))).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:A});
      const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],tap=async e=>{if(e&&!e.disabled){e.click();await 0}};let used=0;
      const slide=async r=>{const a=+r.min,b=+r.max,s=Math.max(+r.step||1,(b-a)/150);for(let v=a;v<=b+.001;v+=s){r.value=v;r.dispatchEvent(new Event('input'));await 0;used++}};
      for(const s of $$('section')){s.scrollIntoView();await wait(120);
        for(const g of [...s.querySelectorAll('.seg')]){const n=g.querySelectorAll('button').length;for(let i=0;i<n;i++){await tap(g.querySelectorAll('button')[i]);used++;for(const r of [...s.querySelectorAll('input[type=range]')])if(r.checkVisibility())await slide(r);
          for(const b of [...s.querySelectorAll('.gopt button')])await tap(b)}}
        for(const r of [...s.querySelectorAll('input[type=range]')])await slide(r)}
      for(const b of $$('#zl button')){await tap(b);await slide($('#zr'))}
      for(let ex=0;ex<4;ex++){await tap($('[data-a=s]'));const o=$(`.gop[data-i="${ex}"]`);if(o)await tap(o);else await tap($('.gcl'));used++;
        for(const n of [0,1,2])if($('[data-k=c'+n+']').getAttribute('aria-pressed')==='false')await tap($('[data-k=c'+n+']'));
        for(const k of ['r2','-r','+r','-w','+w'])await tap($(`[data-k="${k}"]`));for(let q=0;q<5;q++)await tap($$('#gq button')[q]);await tap($('[data-k="-r"]'));for(let i=0;i<9;i++)await tap($('[data-k="-r"]'));
        await tap($('#gadd'));await tap($('[data-k=n3]'));await tap($('[data-k=n0]'));for(const n of [0,1,2])await tap($('[data-k=n'+n+']'));await tap($('[data-k=n0]'));await tap($('[data-k=w0]'));await tap($('[data-k=del]'));
        await tap($('[data-a=h]'));for(let h=0;h<3;h++)await tap($$('#huseg button')[h]);await tap($('#hub'));await tap($('.gcl'))}
      /* a fresh card: nothing done, one short, one with no reserve, warm-up only */
      await tap($('[data-a=s]'));await tap($('.gop[data-i="0"]'));for(const k of ['c0','c1','c1','r0','-r'])await tap($(`[data-k="${k}"]`));await tap($('[data-k="+r"]'));await tap($$('#gq button')[1]);await tap($('[data-k=q0]'));for(const k of ['n0','n1','n2'])await tap($(`[data-k=${k}]`));
      await tap($('[data-a=n]'));$('#gnt').value='7';$('#gnt').dispatchEvent(new Event('input'));await tap($('#gns'));for(let i=0;i<4;i++){await tap($('[data-a=r]'));await tap($('#rm'));await tap($('#rpl'))}
      $('#food').scrollIntoView();for(let i=0;i<4;i++){await tap($$('#ftabs button')[i]);await wait(900)}for(const b of $$('.again'))await tap(b);await wait(3600);
      for(const b of $$('.step button,#thumbs button,#ing button'))await tap(b);for(let i=0;i<6;i++)for(const b of $$('#ing li button:first-child'))await tap(b);await tap($('#ing li button:last-child'));
      await tap($('#save'));await wait(1300);await tap($('#save'));for(let i=0;i<4;i++)for(const b of $$('.add,#radd'))await tap(b);await wait(1600);await tap($('#dz'));
      $$('details').forEach(d=>d.open=true);for(const b of $$('#gseg button')){await tap(b);await tap($('#gopt button:last-child'))}await wait(300);
      return{said:[...S],used,img:$$('img').map(i=>i.getAttribute('src'))}});
    await c.close();none(bad);if(said.used<400||said.said.length<600)throw new Error('the walk was too short: '+said.used+' uses, '+said.said.length+' texts');return said};
  const walks=Object.fromEntries(LANGS.map(l=>[l,walk(l)]));Object.values(walks).forEach(p=>p.catch(()=>{}));
  const cut=s=>s.replace(/\s+/g,' ').trim().slice(0,90);

  await t('no text file holds a word of the other language, even one no state shows',()=>{
    const lit=(rd('site/uk.js').replace(/\/\*[\s\S]*?\*\//g,'').match(/'(?:[^'\\]|\\.)*'|`[^`]*`/g)||[]).map(x=>x.replace(/\$\{[^}]*\}/g,' ').replace(/<[^>]*>|&nbsp;|\\u[0-9a-f]{4}/gi,' '));
    if(lit.length<250)throw new Error('only '+lit.length+' texts read');
    none(lit.flatMap(x=>(x.match(/[A-Za-z]+/g)||[]).filter(w=>!NAMES.includes(w)).map(w=>w+' in '+cut(x))));
    for(const f of ['site/en.js','site/nb.js','no/index.html','en/index.html'])none(rd(f).replace(/<a class="lang"[^>]*lang="uk"[^>]*>[^<]*<\/a>/g,'').split('\n').filter(x=>/[\u0400-\u04FF]/.test(x)).map(cut));none(/[\u0400-\u04FF]/.test(rd('site/home.js'))?['home.js has a Ukrainian text']:[]);
  });
  await t('/uk/ never says a word in another language, in any state',async()=>{const{said,img}=await walks.uk;
    none([...new Set(said.flatMap(s=>(s.match(/[A-Za-z]+/g)||[]).filter(w=>!NAMES.includes(w)).map(w=>w+' in "'+cut(s)+'"')))]);
    none(said.filter(s=>/\d\.\d/.test(s)||/[ыэъё]/i.test(s)).map(cut));none(img.filter(s=>/-en\./.test(s)));
    const bad=[];for(const s of said)for(const f of FORMS)for(const m of s.matchAll(new RegExp('(?<![\\d,.:–])(\\d+)\\s('+f.join('|')+')(?![а-яіїє’])','g'))){const n=+m[1],k=n%10===1&&n%100!==11?0:n%10>1&&n%10<5&&(n%100<12||n%100>14)?1:2;
      if(m[2]!==f[k]&&!/(?:від|до|менш ніж за|за|із)\s$/.test(s.slice(0,m.index)))bad.push(cut(s.slice(Math.max(0,m.index-20))))}none([...new Set(bad)]);
  });
  await t('/en/ never says a word in another language, in any state',async()=>{const{said,img}=await walks.en;
    none(said.filter(s=>/[\u0400-\u04FF]/.test(s)).map(cut));none(said.filter(s=>/\d,(\d{1,2}(?!\d)|\d{4})/.test(s)).map(cut));none(img.filter(s=>/-uk\./.test(s)));
    none(said.filter(s=>/(?<![\d.,:–])1\s(sets|weeks|nights|hours|minutes|reps|watts|runs|programs)\b/.test(s)||/(?<![\d.,:])([02-9]|\d{2,})\s(set|week|night|hour|minute|rep|watt)\b(?! \d)/.test(s)).map(cut));
  });
  /* the same word, spelt the same, in Norwegian and in English */
  const SAME='a abs all alt android app april arm at august best biceps bit data db diet fast fat for full g google hack halv hard helt hold hurt i iphone kan kcal kg km label langs load m man mat max min mine minus mot not nov november offer on over pdf per plan plus press problem program protein reps reserve s salt sep september shakshuka sprint start store stress support t tempo time timer to trapezius triceps under var w watt'.split(' ');
  const words=(a)=>new Set(a.flatMap(s=>s.toLowerCase().match(/[a-zæøåé]+/g)||[]));
  await t('/no/ and /en/ share no word but names and the words that are the same in both, and /no/ writes numbers the Norwegian way',async()=>{const own=s=>!/^(Språk: NO, norsk|NO|Language: EN, English|EN)$/.test(s),w0=await walks.nb,nb={...w0,said:w0.said.filter(own)},en=words((await walks.en).said.filter(own)),names=NAMES.map(x=>x.toLowerCase());
    none([...words(nb.said)].filter(w=>en.has(w)&&!SAME.includes(w)&&!names.includes(w)).map(w=>w+' in "'+cut(nb.said.find(s=>new RegExp('(^|[^a-zæøå])'+w+'($|[^a-zæøå])','i').test(s))||'')+'"'));
    none(nb.said.filter(s=>/[\u0400-\u04FF]/.test(s)||/\d\.\d/.test(s)||/\d%/.test(s)).map(cut));none([...en].filter(w=>/[æøå]/.test(w)));none(nb.img.filter(s=>/-uk\./.test(s)));
    none(nb.said.filter(s=>/(?<![\d.,:–])1\s(uker|netter|timer|minutter|repetisjoner|dager)(?![a-zæøå])/.test(s)||/(?<![\d.,:])([02-9]|\d{2,})\s(uke|natt|time|minutt|repetisjon|dag)(?![a-zæøå])/.test(s)).map(cut));
    none(nb.said.filter(s=>/\b(helbrede|kurere|garantert|behandler|lege deg)/i.test(s)).map(cut));
  });
  await t('the page says which languages the app has, beside the button and in the questions',()=>{none(LANGS.filter(l=>!/class="btn" href="\/">[^<]+<\/a><p class="note al">[^<]+</.test(HTML[l])));
    const lang=rd('js/core/lang.js');if(/'nb'|"nb"|'no'/.test(lang))throw new Error('the app has Norwegian now: say so on the page');if(!/<p class="note al">[^<]*Norsk er under arbeid\.</.test(HTML.nb))throw new Error('/no/ must say the app is not in Norwegian yet');
    none(LANGS.filter(l=>HTML[l].split(l==='nb'?'under arbeid.':l==='uk'?'працює українською':'works in&nbsp;English').length!==2&&l!=='nb'));if((HTML.nb.match(/Norsk er/g)||[]).length!==1)throw new Error('the line about Norwegian is written twice')});
  await t('the language switch opens the same page in the other language, at the same section, and back',async()=>{
    const {p,c}=await open(1440,900);await p.evaluate(()=>document.querySelector('#food').scrollIntoView());await p.waitForTimeout(200);
    if(await p.evaluate(()=>document.querySelectorAll('.lang').length)!==8)throw new Error('three links in each of two buttons and two in the footer expected');
    const go=l=>p.evaluate(l=>document.querySelector('footer .lang[lang='+l+']').click(),l);
    await go('nb');await p.waitForURL('**/no/#food');await p.waitForFunction(()=>document.querySelector('.lang').hash==='#food');
    await go('en');await p.waitForURL('**/en/#food');if(await p.evaluate(()=>document.documentElement.lang)!=='en')throw new Error('not English');await p.waitForFunction(()=>document.querySelector('.lang').hash==='#food');
    await go('uk');await p.waitForURL('**/uk/#food');await c.close();
  });

  /* Ivan, 24 Dec, of the bare «УКР» beside Start: «Нормальну кнопку зроби» */
  await t('the language is a button beside Start, as tall as it, that opens a list of three and leads to the same section',async()=>{
    const CODE={en:'EN',nb:'NO',uk:'УКР'};
    none(await few(LANGS.flatMap(l=>[[320,568],[360,740],[390,844],[430,932],[844,390],[820,1180],[1024,768],[1440,900]].map(z=>[l,...z])),async([l,w,h])=>{const {p,c,bad}=await open(w,h,l),at=l+' '+w+': ',out=[],phone=w<700||h<500;
      const r=await p.evaluate(()=>{const v=q=>[...document.querySelectorAll(q)].filter(e=>e.checkVisibility()),R=e=>{const b=e.getBoundingClientRect();return{l:b.left,r:b.right,t:b.top,b:b.bottom,w:b.width,h:b.height}},d=v('.lgm')[0],s=d.querySelector('summary');
        const o={n:v('.lgm').length,code:s.innerText.trim(),name:s.getAttribute('aria-label'),b:R(s),go:R(d.nextElementSibling),wm:R(v('.wm')[0]),shut:s.getAttribute('aria-expanded'),bg:getComputedStyle(s).backgroundColor};s.click();return new Promise(k=>setTimeout(()=>{o.open=s.getAttribute('aria-expanded');o.L=R(d.querySelector('.lgl'));
          o.a=v('.lgl a').map(e=>[e.textContent,e.lang,e.getAttribute('aria-current'),R(e).h]);o.over=document.documentElement.scrollWidth-innerWidth;k(o)},250))});
      if(r.n!==1||r.code!==(phone?'':CODE[l])||!r.name.includes(CODE[l]))out.push('the button says '+r.code+', '+r.name);
      /* Ivan, 24 Dec: «Мова забирає надто багато місця. Логотип губиться» */
      if(phone&&(r.b.w!==44||r.b.h!==44))out.push('the globe is '+r.b.w+'×'+r.b.h);if(phone&&(r.wm.w<130||r.wm.w<1.5*r.go.w||r.b.l-r.wm.r<20))out.push('the name is lost: '+Math.round(r.wm.w)+' wide, '+Math.round(r.b.l-r.wm.r)+' to the globe');if(r.b.w<44||r.b.h<44||Math.abs(r.b.h-r.go.h)>.5||r.b.t!==r.go.t)out.push('size '+JSON.stringify(r.b));
      if(r.go.l-r.b.r<8||r.b.l-r.wm.r<8||r.go.r>w)out.push('crowded: '+(r.go.l-r.b.r)+', '+(r.b.l-r.wm.r));if(/, 0\)$/.test(r.bg))out.push('no surface of its own');if(r.shut!=='false'||r.open!=='true')out.push('aria-expanded '+r.shut+' '+r.open);
      if(r.a.map(x=>x[0]).join()!=='English,Українська,Norsk'||r.a.some(x=>x[3]<44||(x[2]==='page')!==(x[1]===l)))out.push('list '+JSON.stringify(r.a));if(r.L.l<0||r.L.r>w||r.L.b>h||r.over>0)out.push('the list leaves the screen');
      await c.close();return out.concat(bad).map(x=>at+x)}));
    const {p,c}=await open(1440,900,'en'),isOpen=()=>p.evaluate(()=>document.querySelector('.nin .lgm').open),focus=()=>p.evaluate(()=>document.activeElement.tagName),b1=p.locator('.nin .lgm summary');
    await b1.focus();await p.keyboard.press('Enter');if(!await isOpen())throw new Error('Enter does not open it');await p.keyboard.press('Tab');if(await focus()!=='A')throw new Error('Tab does not enter the list');
    await p.keyboard.press('Escape');if(await isOpen()||await focus()!=='SUMMARY')throw new Error('Escape: open '+await isOpen()+', focus '+await focus());
    await p.keyboard.press('Space');await p.keyboard.press('Shift+Tab');if(await isOpen())throw new Error('stays open when the focus leaves');
    await b1.click();await p.mouse.click(300,500);if(await isOpen())throw new Error('a press outside does not close it');
    await b1.click();await p.click('.nin .lgl [aria-current]');if(await isOpen()||!p.url().endsWith('/en/'))throw new Error('the current language: '+p.url());
    await p.evaluate(()=>document.querySelector('#run').scrollIntoView());await p.waitForFunction(()=>document.querySelector('.nin .lang').hash==='#run');await b1.click();await p.click('.nin .lgl [lang=nb]');await p.waitForURL('**/no/#run');await c.close();
    /* no script at all: the button still opens and the links are links */
    const n=await b.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}}),q=await n.newPage();await q.goto(base+'/en/');await q.click('.hd .lgm summary');/* a page with no script stops drawing once the list is open, so a click that waits for the next frame would wait for ever: the mouse goes to the link itself */
    const k=await q.locator('.hd .lgl [lang=uk]').boundingBox();if(!k)throw new Error('no script: the button opens nothing');await q.mouse.click(k.x+k.width/2,k.y+k.height/2);await q.waitForURL('**/uk/');await n.close();
  });

  /* Ivan, 24 Dec, of the food cards on his iPhone: «Надто великий відступ» */
  await t('no card of a row ends in emptiness on a phone, sections stand one measure apart, and the day covers what goes under it',async()=>{
    none(await few(LANGS.flatMap(l=>[[320,568],[360,740],[390,844],[430,932]].map(z=>[l,...z])),async([l,w,h])=>{const {p,c,bad}=await open(w,h,l),at=l+' '+w+': ';
      await p.evaluate(()=>{const e=document.querySelector('#sl');scrollTo(0,e.getBoundingClientRect().top+scrollY-130)});await p.waitForFunction(()=>!document.querySelector('.day').classList.contains('bye'));
      const r=await p.evaluate(()=>{const o=[],R=e=>e.getBoundingClientRect(),S=[...document.querySelectorAll('.slide')],d=R(document.querySelector('#day'));if(S.length!==4)o.push('ASSUMPTION BROKEN: '+S.length+' cards');
        S.forEach(s=>{const v=[...s.querySelectorAll('.act>*')].filter(e=>e.checkVisibility()&&R(e).height),b=Math.max(...v.map(e=>R(e).bottom)),f=R(s).bottom-b,k=s.dataset.k;if(f<0||f>16)o.push(k+' ends with '+Math.round(f)+' px of nothing')});
        const q=R(document.querySelector('.sheet')),z=R(document.querySelector('#lab'));if(q.top<z.top+4||q.bottom>z.bottom-4)o.push('the label is cut');for(const i of ['#rn','#rk'])if(!document.querySelector(i).checkVisibility())o.push('the dish has no '+i);
        const g=R(document.querySelector('.shot.sh img')),k=R(document.querySelector('.shot.sh').closest('.cslide'));if(k.bottom-g.bottom>48)o.push('the last gym card ends with '+Math.round(k.bottom-g.bottom));
        if(d.left!==0||d.right!==innerWidth)o.push('the day leaves an edge open: '+d.left+' '+d.right);document.querySelectorAll('.dbars p').forEach(p=>{const n=getComputedStyle(p,'::before').content;if(!/[a-zа-яіїєґ]{4}/i.test(n))o.push('a bar has no name');if(p.scrollWidth>p.clientWidth+1)o.push('a bar’s text does not fit: '+p.textContent)});
        const m=new Set([...document.querySelectorAll('.scene')].filter(e=>e.id!=='top').map(e=>getComputedStyle(e).paddingBottom));if(m.size!==1)o.push('sections differ: '+[...m]);return o});await c.close();return r.concat(bad).map(x=>at+x)}))});
  /* Ivan, 24 Dec, of the switch on the live page: «Ширше зроби і слайдером» */
  await t('a switch that does not fit slides under the finger, its pill is pulled along it, and neither moves the page sideways',async()=>{
    for(const l of LANGS){const {p,c}=await open(390,844,l),cdp=await c.newCDPSession(p);
      const swipe=async(x,y,dx,dy)=>{const T=(type,a,b)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:a,y:b}]});await T('touchStart',x,y);for(let i=1;i<=20;i++){await T('touchMove',x+dx*i/20,y+dy*i/20);await p.waitForTimeout(16)}await T('touchEnd');await p.waitForTimeout(700)};
      const st=()=>p.evaluate(()=>{const e=document.querySelector('#sport'),B=[...e.querySelectorAll('button')],o=e.querySelector('.on').getBoundingClientRect(),s=e.querySelector('.sp').getBoundingClientRect();return{i:B.findIndex(b=>b.classList.contains('on')),x:e.scrollLeft,y:scrollY,px:scrollX,off:Math.abs(s.left-o.left)+Math.abs(s.width-o.width),seen:o.left>=0&&o.right<=innerWidth,say:document.querySelector('#say').textContent,r:B.map(b=>{const q=b.getBoundingClientRect();return[q.left+q.width/2,q.top+q.height/2]})}});
      const say=await p.evaluate(()=>TX.sport.map(x=>{const d=document.createElement('p');d.innerHTML=x[1];return d.textContent}));
      await p.evaluate(()=>document.querySelector('#sport button').click());await p.waitForTimeout(500);let a=await st();
      await swipe(...a.r[2],-140,0);let b=await st();if(!(b.x>60)||b.i!==0||b.y!==a.y||b.px)throw new Error(l+': a swipe beside the pill '+JSON.stringify(b));
      await swipe(...b.r[2],0,-160);b=await st();if(!(b.y>a.y+60)||b.i!==0)throw new Error(l+': a vertical swipe over the switch '+JSON.stringify(b));
      await p.evaluate(()=>{scrollTo(0,0);document.querySelector('#sport').scrollLeft=0});await p.waitForTimeout(100);a=await st();
      await swipe(...a.r[0],a.r[2][0]-a.r[0][0],0);b=await st();if(b.i!==2||b.say!==say[2]||b.off>2||!b.seen||b.y||b.px)throw new Error(l+': the pill pulled to the third tab '+JSON.stringify(b));
      await c.close()}
    none(await few(LANGS.flatMap(l=>[[320,568],[390,844],[430,932],[820,1180],[1024,768],[1440,900]].map(z=>[l,...z])),async([l,w,h])=>{/* read as if the strip stood at its start (the first screen moves by itself), once the page has done measuring with its own font */
      const {p,c}=await open(w,h,l),read=()=>p.evaluate(()=>[...document.querySelectorAll('.seg')].filter(e=>e.clientWidth).map(e=>{const B=[...e.querySelectorAll('button')],W=e.getBoundingClientRect(),q=B.map(b=>{const r=b.getBoundingClientRect();return{left:r.left+e.scrollLeft,right:r.right+e.scrollLeft,width:r.width,height:r.height}}),slides=e.scrollWidth-e.clientWidth>2;
      const cut=q.find(b=>b.right>W.right+1),f=cut&&(W.right-cut.left)/cut.width;return[e.id,q.some(b=>b.height<48||b.width<48)?'a tab under 48':'',slides&&innerWidth>=700?'slides on a computer':'',slides&&(Math.abs(W.left)>1||Math.abs(W.right-innerWidth)>1)?'does not reach the edges':'',slides&&!(f>.2&&f<.8)?'the next tab is not cut in sight: '+f:''].filter(Boolean)}).filter(x=>x.length>1).map(x=>x.join(' ')));let r=await read();for(let i=0;i<10&&r.length;i++){await p.waitForTimeout(300);r=await read()}await c.close();return r.map(x=>l+' '+w+' '+x)}));
  });
  await t('a font that arrives late does not leave the switch measured in another one',async()=>{
    const c=await b.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true}),p=await c.newPage();let go;const gate=new Promise(k=>go=k);
    await p.route('**/*.woff2',async r=>{await gate;await r.continue()});await p.goto(base+'/en/',{waitUntil:'domcontentloaded'});await p.waitForSelector('#gseg .sp',{state:'attached'});
    const pads=()=>p.evaluate(()=>[...document.querySelectorAll('.seg')].map(e=>e.id+':'+getComputedStyle(e.querySelector('button')).paddingLeft).join(' ')),face=()=>p.evaluate(()=>document.fonts.check('600 15px Onest'));
    await p.waitForTimeout(400);if(await face())throw new Error('ASSUMPTION BROKEN: the font was not held back');go();await p.waitForFunction(()=>document.fonts.check('600 15px Onest')&&document.fonts.status==='loaded');await p.waitForTimeout(300);const late=await pads();
    await p.unroute('**/*.woff2');await p.reload();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);const warm=await pads();if(late!==warm)throw new Error(late+' against '+warm);await c.close();
  });
  await t('the exercise card says what the app itself would say next time, for every weight, repetition and reserve it lets you enter',()=>{
    const vm=require('vm'),src=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js'].map(f=>rd('js/'+f)).join('\n;\n');
    const ctx={console,Intl,navigator:{languages:['en-US']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},sheet(){},$:()=>null,tr:x=>x,esc:String,closeSheet(){},render(){},signedIn:()=>false,toast(){}};vm.createContext(ctx);
    vm.runInContext(src+'\n;globalThis.ask=(id,w,sets)=>{ST.sessions=[{id:"s",date:"2026-12-01",started:1,entries:[{exId:id,sets:sets.map(x=>({w,reps:x[0],rir:x[1],done:true,warm:false}))}]}];return planLoad(id,null,1,{lo:5,hi:8,step:2.5,date:"2026-12-05"})};globalThis.bench=CAT.find(e=>e.name==="Bench Press (Barbell)")||CAT.find(e=>/^Bench Press/.test(e.name))',ctx);
    if(!ctx.bench)throw new Error('ASSUMPTION BROKEN: no bench press');
    const h=rd('site/home.js'),next=new Function(h.slice(h.indexOf('function nextLoad('),h.indexOf('/* the closing advice'))+';return nextLoad')(),bad=[];let n=0;
    for(const w of [30,57.5,65,77.5,100])for(let r=1;r<=12;r++)for(let q=0;q<=4;q++){const a=ctx.ask(ctx.bench.id,w,[[r,q]]),b=next(w,r,q,2.5);n++;if(!a||a.w!==b.w||a.reps!==b.r)bad.push(`${w}×${r}, ${q} left: app ${a&&a.w+'×'+a.reps}, page ${b.w}×${b.r}`)}
    if(n!==300)throw new Error('asked '+n);none(bad);
    /* by hand: 77.5 for 7 with 2 left is on target, so one repetition more; for 8 it is the top of 5 to 8, so 80, and 40*77.5/80-32 = 6.75 repetitions */
    const s=JSON.stringify([next(77.5,7,2,2.5),next(77.5,8,2,2.5)]);if(s!=='[{"w":77.5,"r":8},{"w":80,"r":7}]')throw new Error(s);
  });
  await t('the exercise card reads the best set, the way the app does',async()=>{
    const {p,c}=await open(1440,900),k=x=>p.click('#rows [data-k="'+x+'"]'),said=()=>p.textContent('#lt');
    await k('c1');await k('c2');if(!/80\s*кг × 7/.test(await said()))throw new Error('full sets: '+await said());
    await k('r2');await k('-r');if(!/80\s*кг × 7/.test(await said()))throw new Error('8, 8, 7: '+await said());
    if(await p.textContent('#g2')!=='23')throw new Error('repetitions '+await p.textContent('#g2'));await c.close();  // 8 + 8 + 7
  });
  await t('every chart says on itself what is drawn, and no word leaves its chart, on phones and a computer',async()=>{
    none(await few(LANGS.flatMap(l=>[[l,320,640],[l,390,844],[l,1440,900]]),async([l,w,h])=>{const {p,c}=await open(w,h,l),b=[];
      const look=at=>p.evaluate(([at,w])=>{const out=[],R=e=>e.getBoundingClientRect(),need=[['#bl0','#bp'],['#bl1','#bp'],['#cbox .lb','#cbox .cp'],['#dots .lb','#dots'],['#gx2','.ggo'],['.pl .note','.pace'],['#sn','#swim'],['#rl','.rfig']].map(([q,k])=>[document.querySelector(q),document.querySelector(k),q]);
        document.querySelectorAll('#five b').forEach(e=>need.push([e,e.parentNode,'metres']));document.querySelectorAll('.grid small').forEach(e=>{if(w>=360)need.push([e,e.parentNode,'day'])});
        for(const [e,k,q] of need){if(!e||!e.textContent.trim()||!e.checkVisibility()){out.push(at+' '+q+' says nothing');continue}const g=document.createRange();g.selectNodeContents(e);const r=R(g),o=R(k);if(r.left<o.left-1||r.right>o.right+1||r.top<o.top-4||r.bottom>o.bottom+4)out.push(at+' '+q+' leaves its chart: '+e.textContent)}
        const d=document.querySelector('#dots'),lb=d.querySelector('.lb'),g=document.createRange();g.selectNodeContents(lb);const a=R(g);[...d.querySelectorAll('i')].forEach(i=>{const r=R(i);if(r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top)out.push(at+' a day under the words')});if(a.right>R(d).left+R(d).width/2)out.push(at+' the words cross into the other half');return out},[at,w]);
      const set=(q,v)=>p.evaluate(([q,v])=>{const e=document.querySelector(q);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[q,v]);
      await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.querySelector('#five').scrollIntoView({block:'center'})});await p.waitForFunction(()=>document.querySelector('#five b').textContent);await p.waitForTimeout(1300);
      await set('#wks',12);for(const x of [0,1,2])for(const v of [70,150]){await p.evaluate(i=>document.querySelectorAll('#pseg button')[i].click(),x);await set('#css',v);await p.waitForTimeout(750);b.push(...await look(l+' '+w+' pattern '+x+' pace '+v))}
      await set('#hrs',48);if(await p.evaluate(()=>getComputedStyle(document.querySelector('#rl')).visibility)!=='hidden')b.push(l+' '+w+' rested legs are still called resting');await c.close();return b}))});
  await t('on a computer one goal is chosen, the tiles are even, both columns end together, and a food card is as tall as its words',async()=>{
    none(await few(LANGS.flatMap(l=>[[l,1280,720],[l,1440,900],[l,1920,1080],[l,2560,1440]]),async([l,w,h])=>{const {p,c}=await open(w,h,l),b=[],at=l+' '+w+' ';
      for(const i of [0,1,2]){await p.evaluate(i=>{document.querySelectorAll('#gseg button')[i].click();document.querySelector('#gopt').scrollIntoView({block:'center',behavior:'instant'})},i);await p.locator('#gopt button').nth(1).hover();await p.waitForTimeout(350);
        b.push(...(await p.evaluate(()=>{const R=e=>e.getBoundingClientRect(),T=[...document.querySelectorAll('#gopt button')],r=T.map(R),out=[],bg=T.map(e=>getComputedStyle(e).backgroundColor);
          if(Math.max(...r.map(x=>x.height))-Math.min(...r.map(x=>x.height))>1)out.push('tiles of different height '+r.map(x=>Math.round(x.height)));
          if(r[1].left-r[0].right<8||r[2].top-r[0].bottom<8)out.push('tiles touch');
          if(Math.abs(Math.max(...r.map(x=>x.right))-r.at(-1).right)>1||Math.abs(r.at(-1).left-r[0].left)>1)out.push('the last tile hangs alone');
          if(!/^rgb\(/.test(bg[0])||!/^rgba\(255, 255, 255, 0\.(0\d+|1)\)/.test(bg[1]))out.push('the tile under the pointer looks chosen '+bg[0]+' '+bg[1]);
          const d=R(document.querySelector('#gopt')).bottom-R(document.querySelector('.three')).bottom;if(Math.abs(d)>2)out.push('columns end '+Math.round(d)+' apart');return out})).map(x=>at+'goals '+i+': '+x))}
      b.push(...(await p.evaluate(()=>{const out=[],rem=parseFloat(getComputedStyle(document.documentElement).fontSize);document.querySelectorAll('.slide').forEach(s=>{const r=s.getBoundingClientRect(),a=s.querySelector('.act'),v=[...a.children].filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect()),btn=s.querySelector('.act .btn').getBoundingClientRect();
          if(r.height>30*rem)out.push(s.dataset.k+' is '+Math.round(r.height)+' tall');if(a.scrollHeight>a.clientHeight+1)out.push(s.dataset.k+' does not fit its card');
          if(v[0].top-r.top>2*rem||r.bottom-Math.max(...v.map(x=>x.bottom))>2.5*rem)out.push(s.dataset.k+': the words hang in the middle');if(btn.width>a.clientWidth*.8)out.push(s.dataset.k+': a button as wide as the card')});return out})).map(x=>at+x));
      await c.close();return b}))});
  await t('the numbers of the ready recipes are the ones the app works out',async()=>{
    const vm=require('vm'),J=path.join(PUB,'js'),list=[...rd('index.html').matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>/^(core|domain)\//.test(f)||f==='data/foods.js'||f==='data/recipes.js');
    const x={console,Intl,setTimeout:()=>0,clearTimeout(){},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};x.globalThis=x;x.window=x;vm.createContext(x);vm.runInContext(list.map(f=>fs.readFileSync(path.join(J,f),'utf8')).join('\n;\n'),x);
    const page=eval(/const R=(\[\[.*?\]\])\.map/.exec(rd('site/home.js'))[1]);if(page.length!==5)throw new Error('recipes on the page: '+page.length);
    none(page.filter(r=>JSON.stringify(r.slice(1))!==vm.runInContext('(r=>{const m=recipeMacros(r);return JSON.stringify([m.kcal,m.p,recipeMin(r),m.c,m.f].map(Math.round))})(recipeById("'+r[0]+'"))',x)).map(r=>r[0]+' '+r.slice(1)))});
  await t('"Start" opens the app and the footer leads to the documents and the support address',async()=>{
    const {p,c}=await open(390,844);const go=await p.locator('a.btn').evaluateAll(a=>a.map(x=>x.getAttribute('href')));none(go.filter(x=>x!=='/'));
    await c.close();for(const l of LANGS){const {p,c}=await open(390,844,l);const f=await p.locator('.fl a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
      const d=l==='uk'?'/uk':l==='nb'?'/no':'';none([d+'/privacy.html',d+'/terms.html','mailto:hello@overhuman.app'].filter(x=>!f.includes(x)));none(f.filter(x=>/(privacy|terms)/.test(x)&&![d+'/privacy.html',d+'/terms.html'].includes(x)));await c.close()}
  });
  await b.close();srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
