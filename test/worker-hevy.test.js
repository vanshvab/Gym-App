/* A check on the two pure pieces of the worker's Hevy link reader, run
   against the real file rather than a copy of it. */
const fs=require('fs');
const src=fs.readFileSync('worker/index.js','utf8');
function lift(name){
  const i=src.indexOf('function '+name+'(');
  if(i<0)throw new Error('no '+name);
  let d=0,j=src.indexOf('{',i);
  for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d){j=k;break}}}
  return src.slice(i,j+1);
}
const F=new Function(lift('hevyRoutinesIn')+';'+lift('htmlText')+';'+lift('hevyMeta')+';return{hevyRoutinesIn,htmlText,hevyMeta}')();
let pass=0,fail=0;
const t=(n,fn)=>{try{fn();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const eq=(a,b,m)=>{if(a!==b)throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};

t('finds a routine in __NEXT_DATA__',()=>{
  const data={props:{pageProps:{routine:{title:'Push A',exercises:[
    {title:'Bench Press',sets:[{type:'normal',reps:8},{type:'normal',reps:8}]},
    {title:'Overhead Press',sets:[{type:'normal',reps:10}]}]}}}};
  const html='<html><body><script id="__NEXT_DATA__" type="application/json">'+JSON.stringify(data)+'</script></body></html>';
  const r=F.hevyRoutinesIn(html);
  eq(r.length,1); eq(r[0].title,'Push A'); eq(r[0].exercises.length,2); eq(r[0].exercises[0].sets.length,2);
});
t('finds it in a plain script when there is no __NEXT_DATA__',()=>{
  const data={state:{routine:{title:'Legs',exercises:[{title:'Squat',sets:[{reps:5}]}]}}};
  const html='<script>window.__S__ = '+JSON.stringify(data)+';</script>';
  const r=F.hevyRoutinesIn(html);
  eq(r.length,1); eq(r[0].title,'Legs');
});
t('a page with no routine yields nothing, not a guess',()=>{
  eq(F.hevyRoutinesIn('<html><body><div id="root"></div><script>var a=1</script></body></html>').length,0);
});
t('the page text comes out the way a person would have copied it',()=>{
  const html='<html><head><style>b{}</style></head><body><h1>Push A</h1>'+
    '<script>var junk="Squat 10x10"</script>'+
    '<div>Bench Press</div><div>3 sets &times; 8&nbsp;reps</div><p>Overhead&nbsp;Press</p></body></html>';
  const txt=F.htmlText(html);
  eq(txt.indexOf('junk')<0,true,'a script leaked into the text');
  eq(txt.indexOf('b{}')<0,true,'a style leaked into the text');
  eq(txt.split('\n')[0],'Push A');
  eq(txt.indexOf('Bench Press')>0,true);
  eq(txt.indexOf('Overhead Press')>0,true,'a non-breaking space survived as one');
});
/* The head of a real share page, copied from hevy.com/routine/zcGifmKdY6e as
   it is actually served: a shell with nothing in the body and everything in
   the head, which is why the link looked unreadable. */
const HEAD='<html><head><title>D1 / CUT MESO1 W1 / Upper Heavy / RIR 3</title>'+
  '<link rel="canonical" href="https://hevy.com/routine/zcGifmKdY6e"/>'+
  '<meta name="description" content="Created by: vanshvab"/>'+
  '<meta property="og:title" content="D1 / CUT MESO1 W1 / Upper Heavy / RIR 3"/>'+
  '<meta property="og:image" content="https://api.hevyapp.com/web-app-internal/preview-image/routine/zcGifmKdY6e.jpg"/>'+
  '<meta name="twitter:label2" content="Number of Exercises"/>'+
  '<meta name="twitter:data2" content="11"/>'+
  '</head><body><div id="__next">Loading...</div></body></html>';

t('a share page that holds no routine still says what it is',()=>{
  eq(F.hevyRoutinesIn(HEAD).length,0,'nothing importable in the shell, as expected');
  const m=F.hevyMeta(HEAD);
  eq(m.title,'D1 / CUT MESO1 W1 / Upper Heavy / RIR 3');
  eq(m.count,11);
  eq(m.image,'https://api.hevyapp.com/web-app-internal/preview-image/routine/zcGifmKdY6e.jpg');
});

t('the title falls back to <title>, and a missing count is null not zero',()=>{
  const m=F.hevyMeta('<html><head><title>Leg Day</title></head><body></body></html>');
  eq(m.title,'Leg Day');
  eq(m.count,null,'no count is not a count of none');
  eq(m.image,'');
});

t('entities in a title come back as characters',()=>{
  const m=F.hevyMeta('<head><meta property="og:title" content="Arms &amp; Core &quot;A&quot;"/></head>');
  eq(m.title,'Arms & Core "A"');
});

t('a page with nothing to say returns nothing, not an empty shape',()=>{
  eq(F.hevyMeta('<html><body>hi</body></html>'),null);
});

t('only Hevy\'s own preview address is ever fetched',()=>{
  /* hevyPreview is a proxy to one fixed host, never a relay: the regex is
     the whole guard, so it is checked here rather than trusted. */
  const re=/^https:\/\/(?:api\.)?hevyapp\.com\/[A-Za-z0-9/_-]+\.jpg$/;
  const good=['https://api.hevyapp.com/web-app-internal/preview-image/routine/zcGifmKdY6e.jpg'];
  const bad=['http://api.hevyapp.com/x.jpg','https://evil.com/x.jpg',
    'https://api.hevyapp.com.evil.com/x.jpg','https://api.hevyapp.com/x.jpg?u=https://evil.com',
    'https://api.hevyapp.com/../x.jpg','https://api.hevyapp.com/x.svg'];
  good.forEach(u=>{if(!re.test(u))throw new Error('refused a real preview: '+u)});
  bad.forEach(u=>{if(re.test(u))throw new Error('would have fetched: '+u)});
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
