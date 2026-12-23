/* The sculpted figure in the app (Ivan, 22 Dec: «Нові фігури так, вони дуже подобаються»; ui/body-figure.js).

   What must hold, on the running app with the real pictures, his and hers, dark and light:
     - every muscle of the app has a framing with that muscle lit in it, a filter tile, an outline and a lit piece on
       the body map: a muscle that lost its area would be an exercise with nothing lit;
     - a list row, the exercise card and a sore muscle draw it, and one place switched off gets today's drawing back;
     - with no file (offline before the first look) today's drawing stands, never an empty tile;
     - neighbouring volume bands can be told apart: the distance in CIE Lab between them, measured on the drawn pixels;
     - a movement known only by name shows its muscle, or the body unlit — never the ball Ivan called a globe
       («Там якийсь глобус стоїть. Чому там немає іконки?»).

     node test/body-figure.test.js                                          */
const fs=require('fs'), path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what)}};
const DARK={viewport:{width:390,height:844},deviceScaleFactor:2,serviceWorkers:'block'};

/* sRGB -> CIE Lab (D65), the published formula; distance is the plain Euclidean one (CIE76). */
function lab(c){
  const l=c.map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});
  const f=t=>t>0.008856?Math.cbrt(t):7.787*t+16/116;
  const x=f((0.4124*l[0]+0.3576*l[1]+0.1805*l[2])/0.95047), y=f(0.2126*l[0]+0.7152*l[1]+0.0722*l[2]), z=f((0.0193*l[0]+0.1192*l[1]+0.9505*l[2])/1.08883);
  return[116*y-16,500*(x-y),200*(y-z)];
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

(async()=>{
  for(const sex of ['m','f'])for(const theme of ['dark','light']){
    const tag=(sex==='m'?'his':'hers')+', '+theme;
    const a=await boot({lang:'en',seed:'lifter',page:DARK,state:"ST.profile.sex='"+sex+"';ST.settings.theme='"+theme+"';save();applyTheme()"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const p=a.page;
    must(await a.value('bodyData()===BODY_FEMALE')===(sex==='f'),'the figure is not the one asked for');
    /* nothing without an area */
    const gaps=await a.value("(function(){const S=bplSex(),o=[];Object.keys(MUS).forEach(function(k){"+
      "const f=BPL_TILE.f[k];if(!f||BPL_TILE.i[f+' '+k+'-m']===undefined||BPL_TILE.i[f+' '+k+'-s']===undefined)o.push(k+': tile');"+
      "if(BPL_PART.i['='+k]===undefined)o.push(k+': filter tile');"+
      "if(!['front','back'].some(s=>BPL_PATH[S+'-'+s][k]&&BPL_MAP[S].p[s+' '+k+'-m']&&BPL_MAP[S].p[s+' '+k+'-s']))o.push(k+': body map')});"+
      "MUS_GROUPS.forEach(g=>{if(BPL_PART.i[g.k]===undefined)o.push(g.k+': group tile')});return o})()");
    ok(!gaps.length,tag+': every muscle has a lit area in the tile, the filter and the body map'+(gaps.length?' — missing '+gaps.join('; '):''));

    await a.screen("NAV=[{screen:'exList',params:{}}]",'.exrow .exthumb');
    await p.waitForFunction("document.querySelectorAll('.exrow .bpl-t').length>5&&!document.querySelector('.exrow .bplwait')");
    const rows=await a.value("(function(){const r=[...document.querySelectorAll('.exrow .exthumb.mt')];return{n:r.length,plate:r.filter(x=>x.querySelector('.bpl-t')).length,old:r.filter(x=>x.querySelector('svg')).length,bg:getComputedStyle(document.querySelector('.bpl-t')).backgroundImage}})()");
    ok(rows.n>5&&rows.plate===rows.n&&rows.old===0&&rows.bg.indexOf('thumb-'+(sex==='m'?'man':'woman')+'-'+theme)>=0,tag+': all '+rows.n+' rows of the exercise list are the new figure from its own file');
    /* and the tile holds that figure, not a corner of its file: a bench press lights violet in the upper middle of its
       tile and nothing at the bottom corners (the first build drew the whole file at its own size) */
    const spot=await p.evaluate(async()=>{const d=document.createElement('div');d.id='spot';d.style.cssText='position:fixed;left:0;top:0;z-index:9999;background:#808080';d.innerHTML=exPic(exById('s_bench_press'),48,{place:'catalogue'});document.body.appendChild(d);await new Promise(r=>setTimeout(r,200));return 1});
    const png=await p.screenshot({clip:{x:0,y:0,width:48,height:48}});
    const px=await p.evaluate(async b=>{document.getElementById('spot').remove();const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
      const violet=(x0,y0,x1,y1)=>{const d=g.getImageData(x0*i.width,y0*i.height,(x1-x0)*i.width,(y1-y0)*i.height).data;let n=0;for(let k=0;k<d.length;k+=4)if(d[k+2]-d[k+1]>35)n++;return n/(d.length/4)};
      return{chest:violet(.25,.12,.75,.45),legs:violet(.2,.75,.8,.98)}},png.toString('base64'));
    ok(px.chest>(sex==='m'?0.55:0.3)&&px.legs<0.02,tag+': a bench press\'s tile shows a lit chest and an unlit waist (violet '+px.chest.toFixed(2)+' and '+px.legs.toFixed(2)+')');
    if(theme==='dark'){
      await a.value("(BODY_PLACES.catalogue=0,render(),1)");
      ok(await a.value("!document.querySelector('.exrow .bpl-t')&&!!document.querySelector('.exrow .mtfig svg')"),tag+': the list switched off alone shows today\'s drawing');
      await a.screen("NAV=[{screen:'ex',params:{id:'s_bench_press'}}]",'.exbody');
      await p.waitForSelector('.exbody .bplmap');
      ok(true,tag+': the exercise card keeps the new figure while the list is off');
      await a.value("(BODY_PLACES.catalogue=1,1)");
    }

    /* the bands of the week: one muscle at a time painted in each band, the mean colour of its middle */
    await a.value("(function(){const d=document.createElement('div');d.id='bandbox';d.style.cssText='position:fixed;left:0;top:0;width:390px;height:844px;z-index:9999;background:var(--tile)';document.body.appendChild(d);bplReady('map+sore');return 1})()");
    await p.waitForFunction("bplReady('map+sore')");
    const mean=async(w,side,box)=>{
      await p.evaluate(([w,side])=>{document.getElementById('bandbox').innerHTML='<div style="height:844px">'+bplFig(side,w).replace('<svg ','<svg style="width:390px;height:844px" ')+'</div>'},[w,side]);
      await p.waitForTimeout(250);
      const png=await p.screenshot({clip:box});
      return p.evaluate(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
        const d=g.getImageData(0,0,i.width,i.height).data,s=[0,0,0],y=[];for(let k=0;k<d.length;k+=4){s[0]+=d[k];s[1]+=d[k+1];s[2]+=d[k+2];y.push(.3*d[k]+.59*d[k+1]+.11*d[k+2])}
        const m=y.reduce((a,b)=>a+b)/y.length,r=s.map(v=>v/(d.length/4));r.push(Math.sqrt(y.reduce((a,b)=>a+(b-m)*(b-m),0)/y.length));return r},png.toString('base64'));
    };
    const quad=await p.evaluate(()=>{document.getElementById('bandbox').innerHTML='<div>'+bplFig('f',{quads:'mev'}).replace('<svg ','<svg style="width:390px;height:844px" ')+'</div>';
      const e=document.querySelector('#bandbox .bplmap'),q=document.createElementNS('http://www.w3.org/2000/svg','path');q.setAttribute('transform','scale(.5)');q.setAttribute('d',BPL_PATH[bplSex()+'-front'].quads);q.setAttribute('fill','none');e.appendChild(q);
      const r=q.getBoundingClientRect();return{x:Math.round(r.x+r.width*.08),y:Math.round(r.y+r.height*.30),width:26,height:44}});
    const steps=['none','sec','low','mev','mav'], L=[], rough=[];
    for(const s of steps){const m=await mean(s==='none'?{}:{quads:s},'f',quad);L.push(lab(m));rough.push(m[3])}
    const d=steps.slice(1).map((s,i)=>+dist(L[i],L[i+1]).toFixed(1)), C=L.map(x=>Math.hypot(x[1],x[2])), said=steps.slice(1).map((s,i)=>steps[i]+'>'+s+' '+d[i]).join(', ');
    /* 2.3 is the just-noticeable difference (Mahy et al. 1994, CIE76). Trained or not, own sets or only helped: five of
       them, told at a glance on two muscles that do not touch. The three bands of own sets are one violet growing
       stronger: three of them; past MRV has the red outline besides. */
    ok(d[0]>=11.5&&d[1]>=11.5,tag+': untrained, only helped and own sets are at least 5 just-noticeable steps apart ('+said+')');
    ok(d[2]>=6.9&&d[3]>=6.9,tag+': the bands of own sets are at least 3 steps apart');
    ok(C.every((c,i)=>!i||c>C[i-1]),tag+': more volume is always more violet ('+C.map(c=>c.toFixed(0)).join(' < ')+')');
    ok(rough.slice(1).every(r=>r>=rough[0]*.6),tag+': the week is not painted flat, the muscle\'s light and fibres stay in every shade ('+rough.map(r=>r.toFixed(1)).join(', ')+')');
    /* Ivan, 22 Dec: «світло на м'язах… не природнє, не є таким, як всюди в інших місцях апки» — the middle of a lit chest
       ran to white. The violet of the exercise mannequins he approved, measured in CIELAB on ropes, skierg, treadmill,
       stairs and bike (both themes), lightness by percentile: 5th 27–42, 50th 48–58, 95th 70–77, 99th 74–81.
       So: nothing lighter than 78, the brightest twentieth as violet as the middle, and real shadow under it. */
    const lit=await p.evaluate(async names=>{const out={};
      for(const [file,n] of names){const M=BPL_LITE[file]||BPL_MAP,sx=n.split('-')[0],im=new Image();im.src=bplUrl(file+'-'+n);await im.decode();
        const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
        const f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116, u=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};
        Object.keys(M[sx].p).filter(k=>/-m$/.test(k)).forEach(k=>{const r=M[sx].p[k],w=Math.floor(r[4]*M.z),h=Math.floor(r[5]*M.z),d=g.getImageData(r[0],r[1],w,h).data,q=[];
          for(let i=0;i<d.length;i+=4)if(d[i+3]>250){const R=u(d[i]),G=u(d[i+1]),B=u(d[i+2]),X=f((.4124*R+.3576*G+.1805*B)/.95047),Y=f(.2126*R+.7152*G+.0722*B),Z=f((.0193*R+.1192*G+.9505*B)/1.08883);q.push([116*Y-16,Math.hypot(500*(X-Y),200*(Y-Z))])}
          if(q.length<400)return; q.sort((a,b)=>a[0]-b[0]); const md=(a,b)=>{const t=q.slice(Math.floor(a*q.length),Math.ceil(b*q.length)).map(x=>x[1]).sort((a,b)=>a-b);return t[t.length>>1]};
          out[file+' '+k]={dark:q[Math.floor(q.length*.05)][0],mid:q[q.length>>1][0],hi:q[Math.floor(q.length*.95)][0],top:q[Math.floor(q.length*.999)][0],keep:md(.95,1)/md(.4,.6)}})}
      return out},['map','front','back'].map(f=>[f,(sex==='m'?'man-':'woman-')+theme]));
    const ks=Object.keys(lit), wrong=ks.filter(k=>lit[k].top>78||lit[k].keep<.85||lit[k].dark>lit[k].mid-5);
    ok(ks.length>40&&!wrong.length,tag+': a fully lit muscle is violet to its brightest pixel, with shadow under it ('+ks.length+' pieces, lightest '+Math.max(...ks.map(k=>lit[k].top)).toFixed(0)+
      ')'+(wrong.length?' — '+wrong.slice(0,4).map(k=>k+' '+JSON.stringify(lit[k],(a,v)=>typeof v==='number'?+v.toFixed(2):v)).join('; '):''));
    const big=['map chest','map back','front chest','map quads'].map(k=>lit[ks.find(x=>x.startsWith(k.split(' ')[0]+' ')&&x.endsWith(' '+k.split(' ')[1]+'-m'))]);
    ok(big.every(x=>x.dark<=42&&x.mid>=48&&x.mid<=59&&x.hi<=77),tag+': chest, back and thigh have the shadow, middle and highlight of the approved mannequins ('+big.map(x=>[x.dark,x.mid,x.hi].map(Math.round).join('/')).join(', ')+')');
    /* what hurts is red, its neighbour the same red and weaker */
    const sore=await mean({quads:'hurt'},'f',quad), near=await mean({quads:'near'},'f',quad);
    ok(sore[0]-sore[1]>60&&Math.abs(sore[1]-sore[2])<25&&near[0]-near[1]>20&&near[0]-near[1]<(sore[0]-sore[1])*.7&&sore[3]>=rough[0]*.6,
      tag+': a sore muscle is red with its relief, its neighbour a weaker red ('+sore.map(Math.round)+' / '+near.map(Math.round)+')');
    await p.evaluate(()=>document.getElementById('bandbox').remove());

    ok(a.clean(),tag+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* one phone: names, taps, no file */
  const a=await boot({lang:'uk',seed:'lifter',page:DARK,state:"ST.profile.sex='m';save()"}), p=a.page;
  const pic=async n=>{await p.waitForFunction("bplReady('thumb')");return p.evaluate(n=>{const d=document.createElement('div');d.innerHTML=exPic({name:n},36,{fig:1,place:'feed'});return{plate:!!d.querySelector('.bpl-t'),drawn:!!d.querySelector('svg'),
    layers:(d.querySelector('.bpl-t')||{style:{backgroundPosition:''}}).style.backgroundPosition.split(',').length,label:d.querySelector('.exthumb').getAttribute('aria-label'),back:mn('back')}},n)};
  const row=await pic('Single Arm Dumbbell Row');
  ok(row.plate&&!row.drawn&&row.layers>1&&row.label===row.back,'a friend\'s «Single Arm Dumbbell Row» known only by its name lights the back');
  const odd=await pic('Single Arm Dumbbell Something Very Long Name');
  ok(odd.plate&&!odd.drawn&&odd.layers===1&&odd.label==='','a name nothing matches is the body unlit, not a globe');
  /* the week's map: a tap on a muscle opens that muscle */
  const hit=await p.evaluate(()=>{const d=document.createElement('div');BODYPICK='x';d.innerHTML=bplFig('f',{});BODYPICK=null;return[...d.querySelectorAll('.bplhit')].map(x=>x.dataset.g)});
  ok(['chest','quads','biceps','abs','obliques','fdelt'].every(k=>hit.indexOf(k)>=0),'on the week\'s map a tap on the front reaches chest, quads, biceps, abs, obliques and front delts');
  /* the first run asks for a figure the profile does not name yet */
  await p.evaluate(()=>bplReady('map','f'));await p.waitForFunction("bplReady('map','f')&&bplReady('map','m')");
  const two=await p.evaluate(()=>[bplFig('f',{},'f'),bplFig('f',{},'m'),bplFig('f',{})].map(h=>/map-(woman|man)-/.exec(h)[1]));
  ok(two.join()==='woman,man,man','both figures can be asked for on one phone, and without asking it is the profile\'s own');
  /* Ivan's iPhone, 22 Dec 17:23: on Analytics both bodies stood cut straight across at the knee, only the shins drawn.
     The pieces were fills (<pattern>) and WebKit does not repaint a shape when the picture in its fill arrives late, so
     the strip of the page painted a moment earlier stayed empty. Chromium does repaint, so the cut itself cannot show
     here (it was reproduced in WebKitGTK 2.52); what is held is what makes it impossible: every piece is a picture of
     the figure's own svg, and the figure stands only when all its sheets are here and decoded. */
  const H=await boot({lang:'en',seed:'lifter',page:DARK,state:"ST.profile.sex='m';save()",wire:async q=>{
    await q.addInitScript(()=>{const d=HTMLImageElement.prototype.decode;HTMLImageElement.prototype.decode=function(){const s=this.src;return d.call(this).then(()=>new Promise(r=>setTimeout(r,250))).then(()=>{(window.__dec=window.__dec||[]).push(/body\/(\w+)/.exec(s)&&RegExp.$1)})}});
    await q.route('**/img/body/**',async r=>{await new Promise(d=>setTimeout(d,/\/map-/.test(r.request().url())?900:/\/sore-/.test(r.request().url())?300:600));r.continue()})}});
  const cut=await H.page.evaluate(async()=>{
    TAB='prog';NAV=[];render();const row=document.querySelector('.bmrow'),half=[],seen=[];
    row.innerHTML='<div class="bmfig">'+bodyMap({chest:1,calves:'mav',quads:'hurt',biceps:.1},{place:'week'})+'</div>';
    scrollTo(0,scrollY+row.getBoundingClientRect().top-650);
    for(let i=0;i<90;i++){const f=[...row.querySelectorAll('.bplmap:not(.bplstill)')],dec=(window.__dec||[]).slice();
      if(f.length){const need=[...new Set(f.flatMap(e=>[...e.querySelectorAll('image')].map(x=>/body\/(\w+)/.exec(x.getAttribute('href'))[1])))];
        if(f.length<2||need.length<2||need.some(k=>dec.indexOf(k)<0))half.push([f.length,need,dec]);seen.push(i)}
      if(seen.length>5)break; scrollBy(0,8); await new Promise(r=>setTimeout(r,50))}
    const f=[...row.querySelectorAll('.bplmap:not(.bplstill)')];
    return{half,waited:seen[0],figs:f.length,fills:f.filter(e=>/url\(/.test(e.outerHTML)).length+document.querySelectorAll('pattern image').length,pieces:row.querySelectorAll('.bplmap svg[data-k] > image').length,held:Object.keys(BPL_IMG).length}});
  ok(!cut.half.length&&cut.waited>5&&cut.figs===2,'slow pictures out of order, the page scrolled: the figure is whole or not there yet, never cut at the knee ('+JSON.stringify(cut)+')');
  ok(cut.fills===0&&cut.pieces>=6&&cut.held>=2,'no part of the figure is a fill that waits for its picture, and the pictures are kept once they are here');
  ok(H.clean(),'nothing threw');
  await H.close();
  /* «довантажувалося через… секунд 5 чи 10» (Ivan, 22 Dec): the map's sheet as AVIF, at most 60 % of the webp; a phone
     that cannot read AVIF gets the same figure from the webp; and what is fetched ahead leaves the line to a screen. */
  const sz=(k,x)=>require('fs').statSync(require('path').join(__dirname,'../public/img/body/'+k+'-2.'+x)).size, all=['map','sore'].flatMap(k=>['man-dark','man-light','woman-dark','woman-light'].map(x=>k+'-'+x));
  ok(all.every(k=>sz(k,'avif')<=.6*sz(k,'webp')),'the heavy sheets are at most 60 % of the webp ('+all.map(k=>(sz(k,'avif')/1000).toFixed(0)).join(', ')+' KB)');
  for(const can of[true,false]){
    const V=await boot({lang:'en',seed:'lifter',page:DARK,state:"ST.profile.sex='m';save()"}), asked=[];
    V.page.on('request',r=>{if(/body\/map/.test(r.url()))asked.push(r.url().split('.').pop())});
    const on=await V.page.evaluate(async can=>{if(!can)BPL_CAN=false; const d=document.createElement('div');d.innerHTML=bodyMap({chest:1},{place:'week'});document.body.appendChild(d);
      for(let i=0;i<100&&!d.querySelector('.bplmap:not(.bplstill)');i++)await new Promise(r=>setTimeout(r,50));
      const im=d.querySelector('image');return im&&im.getAttribute('href').split('.').pop()},can);
    ok(on===(can?'avif':'webp')&&asked.every(x=>x===on)&&asked.length>0,(can?'the figure from the AVIF sheet':'no AVIF on this phone: the figure from the webp, and only it is fetched')+' ('+on+': '+asked+')');
    await V.close();
  }
  /* the phone says it reads AVIF, and then this one cannot be read (cut short, a decoder's fault), or nothing arrives at all */
  for(const bad of['broken','no line']){
    const V=await boot({lang:'en',seed:'lifter',page:DARK,state:"ST.profile.sex='m';save()",wire:async q=>{await q.route('**/img/body/map-**',r=>bad==='no line'?r.abort():/avif/.test(r.request().url())?r.fulfill({contentType:'image/avif',body:Buffer.from('not a picture')}):r.continue())}});
    const g=await V.page.evaluate(async()=>{const d=document.createElement('div');d.innerHTML=bodyMap({chest:1},{place:'week'});document.body.appendChild(d); const early=d.querySelectorAll('.bmfig>svg,.bplwait>svg').length, F='map-'+bplSex()+'-'+bplTheme();
      for(let i=0;i<60&&BPL_FILE[F]===1;i++)await new Promise(r=>setTimeout(r,50)); await new Promise(r=>setTimeout(r,300));
      return{early,after:d.querySelectorAll('.bmfig>svg,.bplwait>svg').length,file:BPL_FILE[F],from:(d.querySelector('.bplmap image')||{getAttribute(){return''}}).getAttribute('href').split('.').pop(),can:BPL_CAN}});
    ok(g.early===2&&g.after===2&&(bad==='broken'?g.file===2&&g.from==='webp'&&g.can===false:g.file===3&&g.from===''&&g.can===true),bad+': '+(bad==='broken'?'an AVIF that cannot be read gives way to the webp':'two whole bodies stand, and the AVIF is asked for again later')+' ('+JSON.stringify(g)+')');
    await V.close();
  }
  const G=await boot({lang:'en',seed:'lifter',page:DARK,state:"ST.profile.sex='m';save()"});
  const gave=await G.page.evaluate(async()=>{await bplCan(); let stopped=0; const other=BPL_AHEAD={u:'/other',stop:{abort(){stopped++}},end:new Promise(()=>{})}; bplLoad('map-man-dark'); await new Promise(r=>setTimeout(r,50));
    const a=stopped; let done; BPL_AHEAD={u:bplUrl('sore-man-dark'),stop:{abort(){stopped=99}},end:new Promise(r=>done=r)}; bplLoad('sore-man-dark'); await new Promise(r=>setTimeout(r,400));
    const held=BPL_FILE['sore-man-dark']; done(); BPL_AHEAD=null; for(let i=0;i<80&&BPL_FILE['sore-man-dark']!==2;i++)await new Promise(r=>setTimeout(r,50)); return[a,held,BPL_FILE['sore-man-dark'],stopped]});
  ok(gave.join()==='1,1,2,1','a screen that waits stops what is fetched ahead, or waits for its end when it is the same file ('+gave+')');
  await G.close();
  /* the light sheets, for a screen that opens first: a silhouette at once, then the figure in the same box, his and hers
     together under 250 KB, and none of the full map asked for */
  const L=await boot({lang:'en',seed:'lifter',page:DARK,wire:async q=>{await q.route('**/img/body/**',async r=>{await new Promise(d=>setTimeout(d,900));r.continue()})}}), files=[];
  L.page.on('request',r=>{if(/img\/body/.test(r.url()))files.push(r.url().split('/').pop())});
  /* booting passes the first run, which draws these very sheets: here nothing has been asked for yet */
  const first=await L.page.evaluate(()=>{Object.keys(BPL_FILE).forEach(k=>delete BPL_FILE[k]);const d=document.createElement('div');d.id='lite';d.innerHTML=['f','m'].map(x=>'<div style="width:200px;height:400px">'+bplBody('f',{chest:1,biceps:.1},x,'fig','lite')+'</div>').join('');document.body.appendChild(d);
    return[...d.querySelectorAll('svg.bplmap')].map(e=>({c:e.getAttribute('class'),b:(r=>[r.width,r.height].join())(e.getBoundingClientRect())}))});
  await L.page.waitForFunction("!document.querySelector('#lite .bplstill')");
  const then=await L.page.evaluate(()=>[...document.querySelectorAll('#lite svg.bplmap')].map(e=>({c:e.getAttribute('class'),b:(r=>[r.width,r.height].join())(e.getBoundingClientRect()),n:e.querySelectorAll('svg[data-k]').length})));
  files.push(...await L.page.evaluate(()=>Object.keys(BPL_FILE)));
  const kb=['man','woman'].reduce((n,x)=>n+require('fs').statSync(require('path').join(__dirname,'../public/img/body/front-'+x+'-dark-2.webp')).size,0)/1024;
  ok(first.every(x=>/bplstill/.test(x.c)&&/ fig/.test(x.c))&&then.every((x,i)=>/bplin/.test(x.c)&&/ fig/.test(x.c)&&x.b===first[i].b&&x.n===3)&&kb<250&&files.filter(f=>/^map-/.test(f)).length===0,
    'a light sheet: the silhouette first, then the figure in the same box, both figures in '+kb.toFixed(0)+' KB without the full map ('+files.join(', ')+')');
  await L.close();
  /* glutes are read beside the brief, and the abductors are their own place on the hip */
  const seat=await p.evaluate(async()=>{const im=new Image();im.src=bplUrl('part-man-dark');await im.decode();
    const cell=k=>{const i=BPL_PART.i[k],w=im.width/BPL_PART.cols,h=im.height/BPL_PART.rows,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
      g.drawImage(im,(i%BPL_PART.cols)*w,Math.floor(i/BPL_PART.cols)*h,w,h,0,0,w,h);return g.getImageData(0,0,w,h).data};
    const lit=(d,x0,x1,y0,y1)=>{let n=0,m=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*180+x)*4;m++;if(d[k+2]-d[k+1]>25)n++}return n/m};
    const g=cell('=glutes'),a=cell('=abduct');let diff=0;for(let k=0;k<g.length;k+=4)if((g[k+2]-g[k+1]>25)!==(a[k+2]-a[k+1]>25))diff++;
    return{mid:lit(g,80,100,40,85),side:lit(g,22,50,75,115),diff:diff/(g.length/4)}});
  ok(seat.mid<.02&&seat.side>.6,'the filter\'s glutes are violet beside the brief and the brief stays black (Ivan, 22 Dec: «Труси не повинні замальовуватись») ('+seat.mid.toFixed(2)+', '+seat.side.toFixed(2)+')');
  ok(seat.diff>.1,'glutes and abductors are two different pictures ('+seat.diff.toFixed(2)+')');
  /* the month's recap: its rows and its large body are the new figure, with none of the old drawing beside it */
  const RS=require('./recap-seed.js').SCREENS, view=id=>RS.find(x=>x.id===id).go;
  await p.waitForFunction("bplReady('thumb')&&bplReady('map')");
  await a.screen(view('recap rec'),'.rc-row .exthumb');
  ok(await a.value("[...document.querySelectorAll('.rc-row .exthumb')].every(x=>x.querySelector('.bpl-t')&&!x.querySelector('svg'))"),'the recap\'s records are the new figure');
  await a.screen(view('recap mus'),'.rc-body svg');
  const rb=await a.value("({n:document.querySelectorAll('.rc-body .bplmap').length,old:document.querySelectorAll('.rc-body svg:not(.bplmap) g').length})");
  ok(rb.n===2&&!rb.old,'and so is the body on its muscles screen, front and back ('+JSON.stringify(rb)+')');
  await a.close();

  const b=await boot({lang:'en',seed:'lifter',page:DARK,wire:async page=>{await page.route('**/img/body/**',r=>r.abort())},state:"ST.profile.sex='m';save()"});
  await b.screen("NAV=[{screen:'exList',params:{}}]",'.exrow .exthumb');
  await b.page.waitForTimeout(400);
  ok(await b.value("[...document.querySelectorAll('.exrow .exthumb.mt')].every(x=>x.querySelector('svg')&&!x.querySelector('.bpl-t'))"),'with no picture (no signal, first look) today\'s drawing stands in every row');
  await b.screen("NAV=[{screen:'ex',params:{id:'s_bench_press'}}]",'.exbody .bm');
  /* «Старого ніде не має бути» (Ivan, 22 Dec): on a body map the figure's own silhouette waits, front and back, not the old drawing */
  ok(await b.value("[...document.querySelectorAll('.exbody .bmfig')].length===2&&[...document.querySelectorAll('.exbody .bmfig')].every(x=>x.querySelectorAll('svg').length===1&&x.querySelector('svg.bplstill .bplsil'))"),'and on the exercise card two whole silhouettes, no old drawing');
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
