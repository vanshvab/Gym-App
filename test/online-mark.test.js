/* OVERHUMAN — the online mark on a face looks the same everywhere (Ivan, 20 Dec: «Він якийсь незрозуміло працює на
   кожному елементі… на деяких він transparent, частково на деяких він типу Z-індекс має вищий, ніж сама іконка…
   Воно має бути всюди виглядати адекватно»).

   What he saw: the outline drawn on a face without a photo carries a drop-shadow filter, which paints it in a layer
   above the mark — so on those faces the white shoulders covered half the mark, and on a photo they did not. The
   ring was a shadow in the page's colour, which on a card is the wrong colour.

   The running app on iPhone SE / 13, Ukrainian and English, dark and light, against the REAL Worker
   (test/worker-harness.js): friends online, the Chats tab (the strip of faces and the thread rows). For every mark:
     - a tap at its centre lands on the mark itself (nothing is painted over it);
     - it and everything above it are fully opaque;
     - it sits in the face's bottom-right corner, its side a quarter of the face's (10–16 px), within 1 px;
     - the ring between mark and face is the surface behind the face: the pixel in the middle of the gap, read from
       a real screenshot, is the colour of the surface just beside the face.
   If Playwright is missing it says so and exits 0. */
const zlib=require('zlib');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* A PNG as Chrome writes a screenshot: 8-bit RGB or RGBA, not interlaced. */
function png(buf){
  let p=8,w,h,ct,idat=[];
  while(p<buf.length){const len=buf.readUInt32BE(p),type=buf.toString('ascii',p+4,p+8),d=buf.slice(p+8,p+8+len);
    if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];if(d[8]!==8||d[12])throw new Error('unexpected PNG')}
    if(type==='IDAT')idat.push(d); p+=12+len}
  const bpp=ct===6?4:3, raw=zlib.inflateSync(Buffer.concat(idat)), st=w*bpp, px=Buffer.alloc(st*h);
  for(let y=0;y<h;y++){const f=raw[y*(st+1)],src=raw.slice(y*(st+1)+1,(y+1)*(st+1)),o=y*st;
    for(let x=0;x<st;x++){const a=x>=bpp?px[o+x-bpp]:0,b=y?px[o-st+x]:0,c=x>=bpp&&y?px[o-st+x-bpp]:0;let v=src[x];
      if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c}
      px[o+x]=v&255}}
  return{w,h,at:(x,y)=>{const o=y*st+x*bpp;return[px[o],px[o+1],px[o+2]]}};
}
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* every mark on the page, with its face, the point in the gap and a point on the surface beside the face */
function marks(){
  return[...document.querySelectorAll('.cl-dot')].filter(d=>d.getBoundingClientRect().width>0).map(function(d){
    const face=d.parentElement.querySelector('.fava'), a=face.getBoundingClientRect(), r=d.getBoundingClientRect();
    const cx=r.left+r.width/2, cy=r.top+r.height/2, hit=document.elementFromPoint(cx,cy);
    let op=1; for(let e=d;e;e=e.parentElement)op*=+getComputedStyle(e).opacity;
    return{where:d.closest('.cl-thrd')?'thread':'strip', face:a.width, dot:r.width, dotH:r.height,
      right:a.right-r.right, bottom:a.bottom-r.bottom, onTop:hit===d, hit:hit?hit.tagName+'.'+hit.getAttribute('class'):'', op:op,
      gap:[Math.round(r.left-1.25),Math.round(cy)], beside:[Math.round(a.right+4),Math.round(a.top+a.height/2)], inView:r.top>=0&&r.bottom<=innerHeight&&a.right+5<innerWidth};
  });
}
(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Іван');
  const fr=[['dmytro','Дмитро Шевченко'],['masha','Марія Коваленко'],['olena','Олена']].map(p=>W.user(p[0],p[1]));
  for(const f of fr){await W.call('POST','friends/request',{handle:f.handle},ivan);await W.call('POST','friends/respond',{handle:'ivan',accept:true},f)}
  /* Марія has a photo (no outline, no filter); the others the outline */
  W.DB.db.prepare('INSERT INTO avatars (user_id,data,v) VALUES (?,?,?)').run(fr[1].id,require('fs').readFileSync(__dirname+'/fixtures/avatar-256.jpg'),3);
  const now=Date.now();
  fr.forEach((f,i)=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run('m'+i,f.id,ivan.id,'Привіт',now-(i+1)*60000));
  W.DB.db.prepare('UPDATE users SET last_seen=? WHERE id IN (?,?,?)').run(now-60000,fr[0].id,fr[1].id,fr[2].id);
  for(const [lang,theme,dev,w,h] of [['uk','dark','13',390,844],['uk','light','13',390,844],['en','dark','SE',375,667],['en','light','SE',375,667]]){
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Іван'};ST.settings.theme=${JSON.stringify(theme)};`;
    const P=await boot({lang,seed:'none',state:SIGN,page:{viewport:{width:w,height:h},deviceScaleFactor:1}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(P.page,W); await P.page.evaluate(()=>applyTheme());
    await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('chats')",'.crewseg');
    await P.page.waitForFunction(()=>CREWDATA.chats!=null&&CREWDATA.friends!==undefined,null,{timeout:8000}).catch(()=>{});
    await P.page.evaluate(()=>render());
    await P.page.waitForFunction(()=>document.querySelectorAll('.cl-dot').length>=6&&document.querySelectorAll('.cl-face .fava.hasimg').length>=2,null,{timeout:8000}).catch(()=>{});
    await P.page.waitForTimeout(400);
    const at=`${lang} ${theme} ${dev}`;
    const ms=(await P.page.evaluate(marks)).filter(m=>m.inView);
    const shot=png(await P.page.screenshot());
    t(`${at}: marks are drawn on the strip and on the thread rows`,()=>{ok(ms.some(m=>m.where==='strip')&&ms.some(m=>m.where==='thread'),'marks: '+JSON.stringify(ms.map(m=>m.where)))});
    t(`${at}: every mark is on top of its face — nothing is painted over it`,()=>{const b=ms.filter(m=>!m.onTop);ok(!b.length,'covered by: '+b.map(m=>m.where+' '+m.hit).join(', '))});
    t(`${at}: every mark is fully opaque`,()=>{const b=ms.filter(m=>m.op!==1);ok(!b.length,'opacity: '+b.map(m=>m.op).join(', '))});
    t(`${at}: every mark sits in the bottom-right corner, a quarter of its face (10–16 px), within 1 px`,()=>{
      const b=ms.filter(m=>{const want=Math.min(16,Math.max(10,m.face*0.26));return Math.abs(m.right)>1||Math.abs(m.bottom)>1||Math.abs(m.dot-want)>1||Math.abs(m.dot-m.dotH)>1});
      ok(!b.length,JSON.stringify(b.map(m=>({where:m.where,face:m.face,dot:m.dot,right:m.right,bottom:m.bottom}))));
    });
    t(`${at}: the ring is the surface behind the face, on the page and on a card alike`,()=>{
      const b=ms.filter(m=>{const g=shot.at(m.gap[0],m.gap[1]),s=shot.at(m.beside[0],m.beside[1]);m.px=[g,s];return g.some((v,i)=>Math.abs(v-s[i])>6)});
      ok(!b.length,JSON.stringify(b.map(m=>({where:m.where,gap:m.px[0],surface:m.px[1]}))));
    });
    t(`${at}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
