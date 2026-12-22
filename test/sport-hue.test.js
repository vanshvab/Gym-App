/* OVERHUMAN — every sport's data wears that sport's colour

   What Ivan saw (22 Dec): cycling is green in the Sport menu, and its statistics were drawn in the area's blue, its
   history link in the gym's violet; running and swimming the same. «Якщо ми обрали, що велосипед зелений, то ж така
   логіка повинна бути там… велосипедні дані повинні бути зеленим… плавання синім… run, відповідно, червоним… щоб не
   все було фіолетовим». A colour is read from the running app as painted, for the real Garmin history of the fixture.

   The hues are written here by hand: his four, in the shades of index.html. Contrast is the WCAG 2.x formula, the
   distance from the verdicts Björn Ottosson's OKLab. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const HUE={dark:{gym:'#A98BFF',bike:'#6DDC49',run:'#FC3977',swim:'#4D9DFF',stats:'#85A6D7',other:'#B4B4BC',
    foot:'#BC8459',snow:'#B9E7F3',water:'#2CB3B3',ball:'#EBE968',mind:'#E6AFE0',martial:'#D451DD'},
  light:{gym:'#6A45D9',bike:'#1C7F02',run:'#C7004F',swim:'#1D5FCC',stats:'#345284',other:'#4A4A52',
    foot:'#5F371B',snow:'#295269',water:'#067272',ball:'#6D7201',mind:'#925185',martial:'#9C17A6'}};
/* The families as Ivan saw them on the picture (22 Dec: «ти все гарно розділив по кольорах»). */
const FAM={bike:'bike',run:'run',swim:'swim',hike:'foot',walk:'foot',climb:'foot',snow:'snow',xcski:'snow',kayak:'water',canoe:'water',sup:'water',row:'water',
  padel:'ball',tennis:'ball',squash:'ball',badminton:'ball',tabletennis:'ball',pickleball:'ball',football:'ball',basketball:'ball',volleyball:'ball',
  yoga:'mind',pilates:'mind',meditate:'mind',martial:'martial'};
const TILE={dark:'#141417',light:'#FFFFFF'}, PAGE={dark:'#08080A',light:'#F4F4F6'};
const JUDGE={dark:{ok:'#4FC08D',warn:'#E0B15C',bad:'#FF6B6B'},light:{ok:'#276B48',warn:'#7A5A1E',bad:'#8F2F2F'}};
const ACTS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8')).acts
  .filter(a=>a.date<='2025-02-28').map((a,i)=>Object.assign({id:'sh'+i},a));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const rgb=s=>{const n=(String(s).match(/[\d.]+/g)||[]).map(Number);return/^color\(srgb/.test(s)?n.slice(0,3).map(v=>v*255):n.slice(0,3)};
const near=(s,h)=>{const a=rgb(s),b=hex(h);return a.length===3&&a.every((v,i)=>Math.abs(v-b[i])<=1.5)};
const lin=c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)};
const lum=c=>{const l=c.map(lin);return .2126*l[0]+.7152*l[1]+.0722*l[2]};
const cr=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const lab=c=>{const r=c.map(lin),l=Math.cbrt(.4122214708*r[0]+.5363325363*r[1]+.0514459929*r[2]),m=Math.cbrt(.2119034982*r[0]+.6806995451*r[1]+.1073969566*r[2]),s=Math.cbrt(.0883024619*r[0]+.2817188376*r[1]+.6299787005*r[2]);
  return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]};
const dist=(a,b)=>{const x=lab(hex(a)),y=lab(hex(b));return 100*Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])};
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+' — '+(e&&e.message||e))}};
const ok=(c,m)=>{if(!c)throw new Error(m)};

(async()=>{
  for(const th of ['dark','light']){
    const P=await boot({lang:'en',seed:'lifter',clock:'2025-02-27T12:00:00',page:{colorScheme:th},
      state:'ST.settings.newDesign=true;ST.settings.theme="'+th+'";ST.activities='+JSON.stringify(ACTS)});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, H=HUE[th];
    await pg.evaluate(()=>applyTheme());
    const at=(tab,key,v)=>pg.evaluate(a=>{viewSet(a[1],a[2]);NAV=[];TAB=a[0];render();
      const col=(q,p)=>[...document.querySelectorAll('#view '+q)].map(e=>getComputedStyle(e)[p||'color']);
      return{tiles:col('.k-tvalue'),bars:col('.wkb','fill'),link:col('.exmore'),ic:[...document.querySelectorAll('#view .actic')].map(e=>getComputedStyle(e).backgroundColor)}},[tab,key,v]);
    for(const sp of ['bike','run','swim']){
      await t(th+': '+sp+' — its figures, this week\'s bar and its history are its own colour, in Statistics and in Sport',async()=>{
        const s=await at('prog','stats.scope',sp), d=await at('train','sport.scope',sp);
        ok(s.tiles.length>=3&&s.bars.length===12&&d.tiles.length>=3&&d.link.length===1&&d.ic.length===5,'the screens did not draw: '+JSON.stringify({s,d}));
        s.tiles.concat(d.tiles,d.link,s.bars[11]).forEach(c=>{ok(near(c,H[sp]),sp+' shows '+c+', its colour is '+H[sp]);
          ['gym','bike','run','swim','stats'].filter(k=>k!==sp).forEach(k=>ok(!near(c,H[k]),sp+' wears the colour of '+k))});
        ok(new Set(d.ic).size===1&&rgb(d.ic[0]).some((v,i)=>Math.abs(v-hex(TILE[th])[i])>8),'the icon tiles have no tint: '+d.ic);
      });
    }
    await t(th+': gym — the volume chart of Statistics is the gym\'s violet, on Gym and on Overall',async()=>{
      for(const v of ['gym','all']){
        await at('prog','stats.scope',v);
        const c=await pg.evaluate(()=>{const e=document.querySelector('#view .ml-box');const i=document.createElement('i');i.style.color='var(--hi)';e.appendChild(i);const r=getComputedStyle(i).color;i.remove();return r});
        ok(near(c,H.gym),v+': the volume block draws in '+c);
      }
    });
    await t(th+': Other and an unknown sport — neutral grey, the figures plain',async()=>{
      const s=await at('prog','stats.scope','other');
      ok(s.bars.length===12&&near(s.bars[11],H.other),'Other\'s bar is '+s.bars[11]);
      ok(s.tiles.every(c=>near(c,th==='dark'?'#F5F5F7':'#0B0B0D')),'Other\'s figures: '+s.tiles);
      ok(await pg.evaluate(()=>['curling',undefined,'constructor'].every(k=>sportHue(k)==='var(--mode-other)')),'an unknown sport is not neutral');
    });
    await t(th+': every sport of the catalogue wears its family — its name in the switch, its icon in the picker, its page',async()=>{
      const r=await pg.evaluate(fam=>{const was=ST.settings.sportModes, out=[];
        ST.settings.sportModes=Object.keys(fam).join(',');NAV=[];TAB='train';
        const pick=document.createElement('div');pick.innerHTML=smoPickBody('');document.getElementById('view').appendChild(pick);
        const ic={};pick.querySelectorAll('.k-row').forEach(e=>{ic[e.querySelector('.k-label').textContent]=getComputedStyle(e.querySelector('.k-ic')).color});
        SMO_CAT.forEach(m=>{if(m.k==='other')return;viewSet('sport.scope',m.k);render();
          const i=document.createElement('i'),w=document.querySelector('#view .sportin');i.style.color='var(--hi)';w.appendChild(i);
          out.push({k:m.k,seg:getComputedStyle(document.querySelector('.k-segbar button[data-v="'+m.k+'"] .k-sic')).color,pick:ic[smoName(m.k)],page:getComputedStyle(i).color});i.remove()});
        ST.settings.sportModes=was;viewSet('sport.scope','gym');return out},FAM);
      ok(r.length===25,'the catalogue has '+r.length+' sports: give the new one a family');
      r.forEach(x=>['seg','pick','page'].forEach(w=>ok(near(x[w],H[FAM[x.k]]),x.k+' in the '+w+' is '+x[w]+', its family '+FAM[x.k]+' is '+H[FAM[x.k]])));
    });
    await t(th+': an activity from the watch gets its family — a hike brown, a ski day ice',async()=>{
      const r=await pg.evaluate(()=>['hike','snowboard'].map(k=>sportFamily(sportOfAct(ST.activities.find(a=>a.type===k)))));
      ok(r.join()==='foot,snow',r.join());
    });
    await t(th+': several sports together — each icon in its own colour beside its name, the numbers plain',async()=>{
      await at('prog','stats.scope','all');
      const r=await pg.evaluate(()=>[...document.querySelectorAll('#view .triic')].map(e=>({k:e.dataset.sport,c:getComputedStyle(e).color,name:e.parentNode.querySelector('.dim').textContent,num:getComputedStyle(e.parentNode.querySelector('b.num')).color})));
      ok(r.map(x=>x.k).join()==='swim,bike,run','the disciplines: '+JSON.stringify(r));
      r.forEach(x=>{ok(near(x.c,H[x.k]),x.k+' icon is '+x.c);ok(x.name.trim(),x.k+' has no name');ok(near(x.num,th==='dark'?'#F5F5F7':'#0B0B0D'),x.k+' number is '+x.num)});
    });
    await t(th+': one activity opened — its first figure is its sport\'s',async()=>{
      for(const sp of ['bike','run','swim']){
        const c=await pg.evaluate(k=>{actDetail(ST.activities.find(a=>a.type===k).id);const b=[...document.querySelectorAll('#scrim .actgrid b')].map(e=>getComputedStyle(e).color);closeSheet();return b},sp);
        ok(c.length>1&&near(c[0],H[sp])&&!near(c[1],H[sp]),sp+': '+c);
      }
    });
    await t(th+': as text each hue is 4.5:1 on the page and a card; green and red stand apart from good and bad',async()=>{
      for(const k of Object.keys(H))for(const b of [PAGE[th],TILE[th]]){const c=cr(hex(H[k]),hex(b));ok(c>=4.5,k+' '+c.toFixed(2)+':1 on '+b)}
      const g=dist(H.bike,JUDGE[th].ok), r=dist(H.run,JUDGE[th].bad);      // before: 8 / 7 and 6 / 11
      ok(g>=9.5,'bike is '+g.toFixed(1)+' from ok');ok(r>=8.5,'run is '+r.toFixed(1)+' from bad');
      ok(dist(H.ball,JUDGE[th].warn)>=7&&dist(H.foot,JUDGE[th].warn)>=11&&dist(H.foot,JUDGE[th].bad)>=10,'yellow or brown reads as a verdict');
    });
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
