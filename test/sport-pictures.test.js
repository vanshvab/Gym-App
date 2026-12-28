/* OVERHUMAN — every sport shows its mannequin, and never an empty tile

   Ivan, 22 Dec: the sports' icons «повинні бути схожі або на манекенів, або повинні бути як іконки саме», then of the
   mannequins «Так, домалюй спорт». Held here:
     1. every sport id of the catalogue, and the gym, has a picture file or an icon of its own to fall back on; the list in
        ui/sport-hue.js and the folder public/img/sport are the same set;
     2. the files are 160 x 160 WebP, small, and say inside that they are AI illustrations (LICENSES.md);
     3. in the running app, on the real Garmin history: a run, a ride, a swim and a hike show their picture; a snowboard
        day keeps its emoji, not a skier; a picture that fails leaves the icon it lay on; Other has its icon;
     4. in the light theme each tile is a cut-out on the light grey ground, in the dark one the picture as it was (Ivan,
        22 Dec: «перше для світлого фона… а то, що зараз для чорного фону»); a switch by hand and "as the phone" both
        change it with no reload, and the figure stands out from its ground at least 3:1;
     5. pictures are asked for only when their row is on the screen's way, and the service worker keeps them.

     node test/sport-pictures.test.js                                          */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const ROOT=path.join(__dirname,'..'), DIR=path.join(ROOT,'public/img/sport');
/* the 26 written by hand from the catalogue as Ivan was shown it */
const ALL='gym bike run swim hike walk climb snow xcski kayak canoe sup row padel tennis squash badminton tabletennis pickleball football basketball volleyball yoga pilates meditate martial'.split(' ')
  /* and the trail run's own picture (Ivan, 28 Dec), a picture only: the sport stays run */
  .concat('trail');
const ACTS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8')).acts
  .filter(a=>a.date<='2025-02-28').map((a,i)=>Object.assign({id:'sp'+i},a));
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+' — '+(e&&e.message||e))}};
const ok=(c,m)=>{if(!c)throw new Error(m)};

(async()=>{
  await t('the folder holds exactly the 26 sports and the trail run',()=>{
    const want=ALL.map(k=>k+'.webp').sort().join(' ');
    ok(fs.readdirSync(DIR).sort().join(' ')===(want+' light').split(' ').sort().join(' '),fs.readdirSync(DIR).join(' '));
    ok(fs.readdirSync(DIR+'/light').sort().join(' ')===want,fs.readdirSync(DIR+'/light').join(' '));
  });
  await t('each is 160 x 160 WebP, marked as an AI illustration inside; dark ones under 8 KB and 120 KB together, light ones see-through, under 12 KB and 180 KB',()=>{
    for(const [d,one,all] of [['',8192,120],['light/',12288,180]]){let sum=0;
    for(const k of ALL.map(k=>d+k)){const b=fs.readFileSync(path.join(DIR,k+'.webp'));sum+=b.length;
      ok(!!(b[20]&0x10)===!!d,k+(d?' has no':' has an')+' alpha channel');
      ok(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,16)==='WEBPVP8X',k+' is no extended WebP');
      ok(1+b.readUIntLE(24,3)===160&&1+b.readUIntLE(27,3)===160,k+' is not 160 x 160');
      ok(b.includes('trainedAlgorithmicMedia'),k+' does not say it is an AI illustration');
      ok(b.length<one,k+' weighs '+b.length)}
    ok(sum<all*1024,d+' together '+sum)}
  });
  /* Ivan, 22 Dec: «Ще й іконки не однакового розміру»: the skier stood at 76 % of the tile, the others at about 90 %.
     Read off the light cut-out: from the top of the head to the lowest point, as a share of the tile. */
  await t('the figures that stand upright are of one size: 84 to 100 % of the tile',async()=>{
    const P=await boot({lang:'en',seed:'none'}); try{
      const r=await P.page.evaluate(async ks=>{const out=[];for(const k of ks){const im=new Image();im.src='/img/sport/light/'+k+'.webp';await im.decode();
        const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,160,160).data;let a=160,b=0;
        for(let y=0;y<160;y++)for(let i=0;i<160;i++)if(d[(y*160+i)*4+3]>128){a=Math.min(a,y);b=Math.max(b,y);break}
        out.push([k,Math.round((b-a+1)/1.6)])}return out},'gym bike run walk hike snow xcski football basketball'.split(' '));
      ok(r.every(x=>x[1]>=84),r.join(' '));console.log('  '+r.join(' '));
    }finally{await P.close()}
  });
  await t('the service worker keeps them, cache first',()=>{
    ok(/startsWith\('\/img\/sport\/'\)/.test(fs.readFileSync(path.join(ROOT,'public/sw.js'),'utf8')),'sw.js does not know /img/sport/');
  });
  for(const th of ['dark','light']){
    const P=await boot({lang:'en',seed:'lifter',clock:'2025-02-27T12:00:00',page:{colorScheme:th},
      state:'ST.settings.newDesign=true;ST.settings.theme="'+th+'";ST.activities='+JSON.stringify(ACTS)});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page; await pg.evaluate(()=>applyTheme());
    await t(th+': every sport of the catalogue has a picture or an icon in its tile',async()=>{
      const r=await pg.evaluate(()=>['gym'].concat(SMO_CAT.map(m=>m.k)).map(k=>{const d=document.createElement('div');d.innerHTML=sportPic(k);
        return{k,img:[...d.querySelectorAll('img')].map(e=>e.getAttribute('src')).join(' '),svg:!!d.querySelector('svg')&&d.querySelector('svg').childElementCount>0}}));
      ok(r.length===27,'the catalogue has '+r.length+' sports: a new one needs a picture, or its icon');
      r.forEach(x=>{ok(x.svg,x.k+' has no icon under it');ok(x.k==='other'?!x.img:x.img==='/img/sport/'+x.k+'.webp /img/sport/light/'+x.k+'.webp',x.k+' → '+x.img)});
    });
    /* the history sheet, one real row per kind, each scrolled to so that a lazy picture is asked for */
    const seen=k=>pg.evaluate(async k=>{const a=ST.activities.find(x=>k==='trail'?x.gtype==='trail_running':x.type===k&&x.gtype!=='trail_running');actAllSheet();
      const row=[...document.querySelectorAll('#scrim .actrow')].find(b=>b.getAttribute('onclick').indexOf("'"+safeId(a.id)+"'")>=0);
      row.scrollIntoView({block:'center'});const im=[...row.querySelectorAll('img')].find(e=>getComputedStyle(e).display!=='none');
      for(let i=0;im&&!im.complete&&i<100;i++)await new Promise(r=>setTimeout(r,20));
      const c=row.querySelector('.actic').getBoundingClientRect(), r=im&&im.getBoundingClientRect();
      return{src:im&&im.getAttribute('src'),w:im&&im.naturalWidth,box:im&&[r.width,r.height],tile:[c.width,c.height],cover:!!im&&Math.abs(r.left-c.left)<.5&&Math.abs(r.top-c.top)<.5,emoji:row.querySelector('.actic').textContent}},k);
    await t(th+': the history shows a run, a ride, a swim and a hike as the mannequin, filling a 44 px tile',async()=>{
      for(const k of ['run','bike','swim','hike']){const x=await seen(k);
        ok(x.src==='/img/sport/'+(th==='light'?'light/':'')+k+'.webp'&&x.w===160,k+': '+JSON.stringify(x));ok(x.tile.join()==='44,44'&&x.box.join()==='44,44'&&x.cover,k+': '+JSON.stringify(x))}
    });
    /* Ivan, 28 Dec: «зробити один для trail run, тому що цієї фотографії нема» — one of the two real trail runs */
    await t(th+': a trail run shows the trail runner, not the road runner',async()=>{
      const x=await seen('trail');
      ok(x.src==='/img/sport/'+(th==='light'?'light/':'')+'trail.webp'&&x.w===160&&x.cover,JSON.stringify(x));
    });
    await t(th+': a snowboard day is not drawn as a skier — it keeps its emoji',async()=>{
      const x=await seen('snowboard');ok(!x.src&&x.emoji==='\u{1F3C2}',JSON.stringify(x));
    });
    await t(th+': a picture that does not arrive leaves the icon, not an empty tile',async()=>{
      /* a file that is not there: the server's own 404, asked past the service worker's copy */
      const r=await pg.evaluate(async()=>{closeSheet();const d=document.createElement('div');d.innerHTML=sportPic('yoga').replace(/yoga\.webp/g,'no-such-sport.webp');document.getElementById('view').prepend(d);
        d.scrollIntoView();const up=()=>[...d.querySelectorAll('img')].some(e=>getComputedStyle(e).display!=='none');
        for(let i=0;up()&&i<100;i++)await new Promise(q=>setTimeout(q,20));
        const s=d.querySelector('svg').getBoundingClientRect(),o={img:up(),svg:s.width>=16&&s.height>=16};d.remove();return o});
      ok(!r.img&&r.svg,JSON.stringify(r));
    });
    await t(th+': opening the long history does not load every row\'s picture at once',async()=>{
      const r=await pg.evaluate(()=>{actAllSheet();const m=[...document.querySelectorAll('#scrim .sp-img')];return{n:m.length,lazy:m.every(e=>e.loading==='lazy')}});
      ok(r.n>50&&r.lazy,JSON.stringify(r));
    });
    await t(th+': the theme changed by hand, and by the phone, changes the picture with no reload',async()=>{
      const now=()=>pg.evaluate(()=>[...document.querySelector('#scrim .actic:has(.sp-img)').querySelectorAll('img')].filter(e=>getComputedStyle(e).display!=='none')
        .map(e=>(e.src.indexOf('/light/')>0?'light':'dark')+' '+getComputedStyle(e).backgroundColor).join());
      const D='dark rgba(0, 0, 0, 0)',L='light rgb(210, 210, 217)',set=x=>pg.evaluate(x=>{ST.settings.theme=x;applyTheme()},x);
      await pg.evaluate(()=>actAllSheet());const got=[await now()];
      for(const x of ['dark','light']){await set(x);got.push(await now())}
      await set('');for(const x of ['dark','light']){await pg.emulateMedia({colorScheme:x});got.push(await now())}
      await pg.emulateMedia({colorScheme:th});await set(th);
      const want=[th==='light'?L:D,D,L,D,L];ok(got.join('|')===want.join('|'),got.join('|'));
    });
    if(th==='light')await t('light: each figure stands out from the grey tile, 3:1 or more (WCAG, a graphic)',async()=>{
      const r=await pg.evaluate(async all=>{const lum=c=>{const f=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
        const o={};for(const k of all){const im=new Image();im.src='/img/sport/light/'+k+'.webp';await im.decode();const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');x.drawImage(im,0,0);
          /* the median of the figure's own greys: neither the lit muscles nor the soft edge */
          const d=x.getImageData(0,0,160,160).data,v=[];for(let i=0;i<d.length;i+=4)if(d[i+3]>250&&Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])<14)v.push(lum([d[i],d[i+1],d[i+2]]));
          v.sort((a,b)=>a-b);o[k]=+((lum([210,210,217])+.05)/(v[v.length>>1]+.05)).toFixed(2)}return o},ALL);
      console.log('     '+JSON.stringify(r));for(const k of ALL)ok(r[k]>=3,k+' '+r[k]);
    });
    const errs=P.errors.filter(e=>!/404|Failed to load resource/.test(e));
    if(errs.length){fail++;console.log('FAIL page errors: '+errs.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
