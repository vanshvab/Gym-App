/* OVERHUMAN — the workout share cards, drawn by the running app.

   Ivan, 15 Dec: cards to share a finished workout — a photo, what was lifted,
   a new best, and "how many elephants" with a drawing. Here, through the real
   app (test/probe.js), both languages, dark and light:

     1. the finish screen has the Share workout row, and it opens the sheet with
        the picture in it;
     2. every card (photo, best, fact) in every format (9:16, 4:5, 1:1) is drawn
        at its size and nothing in it runs past its margins or into the next
        block — the drawing code reports each text it had to place outside;
     3. every one of the objects, in every grammatical form its count can take
        (1, 1.5, 3, 7, 18 — one / few / many / other), fits the fact card in
        every format: the longest Ukrainian noun is the one that would spill;
     4. a card without a photo has the page colour at its edge (no stray fill);
     5. Share hands the system share sheet ONE PNG file; where the phone cannot
        share files the picture is saved instead; a cancelled share saves nothing;
     6. the fun fact's pictures are files (public/img/things, Ivan's, to come):
        with none in the app the sheet offers no Fun fact and nothing breaks;
        with them, the picture is fetched and decoded before the card is drawn.
        A small transparent PNG (test/fixtures/thing-test.png) stands in for
        his pictures, served on the app's own path.

     node test/share-card.test.js                                           */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* The lifter's day as the finish screen sees it: the planned workout, every
   set ticked with what the plan says. */
const OPEN="NAV=[];beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));"+
  "ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});"+
  "save();NAV=[{screen:'finish',params:{}}];render()";

(async()=>{
  for(const lang of['en','uk'])for(const theme of['dark','light']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,colorScheme:theme,
      serviceWorkers:'block'}});   // the stand-in pictures come by page.route, which a service worker would bypass
    if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
    await P.page.evaluate(s=>{ST.settings.theme=s;save();render()},theme);
    must(await P.value('shareDark()')===(theme==='dark'),'asked for '+theme+', the page tokens say otherwise');
    const tag=lang+' '+theme;
    /* Every picture asked for is answered with the stand-in, and counted. */
    const asked=[];
    await P.page.route('**/img/things/**',r=>{asked.push(new URL(r.request().url()).pathname);
      r.fulfill({path:require('path').join(__dirname,'fixtures','thing-test.png'),contentType:'image/png'})});
    const ART_ON="SHARE_THINGS.forEach(function(x){THINGS_ART[x.id]='png'})";
    const ART_OFF="Object.keys(THINGS_ART).forEach(function(k){delete THINGS_ART[k]})";

    await t(tag+': the finish screen has the Share workout row and it opens the picture',async()=>{
      await P.screen(OPEN,'#fin_place');
      ok(await P.page.$('#sharefinrow'),'no share row on the finish screen');
      /* The row is the kit's: a 44 px tap target, inside the screen, nothing in it spilling. */
      const g=await P.page.evaluate(()=>{const r=document.querySelector('#sharefinrow'),b=r.getBoundingClientRect(),v=document.querySelector('#view').getBoundingClientRect();
        const spill=[...r.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow==='visible').length;
        return{h:b.height,l:b.left,r:b.right,vl:v.left,vr:v.right,spill,name:r.getAttribute('aria-label')||r.innerText.trim()}});
      ok(g.h>=44,'the row is '+g.h+' px high');
      ok(g.l>=g.vl-0.5&&g.r<=g.vr+0.5,'the row is outside the screen: '+JSON.stringify(g));
      ok(!g.spill,'text spills out of the row');
      ok(g.name.length>0,'the row has no name');
      await P.tap('#sharefinrow');
      await P.page.waitForSelector('#scrim .sharefinimg',{timeout:8000});
      await P.page.waitForFunction(()=>{const i=document.querySelector('#scrim .sharefinimg');return i&&i.complete&&i.naturalWidth>0},null,{timeout:8000});
      const r=await P.page.evaluate(()=>{const i=document.querySelector('#scrim .sharefinimg');return{w:i.naturalWidth,h:i.naturalHeight}});
      ok(r.w===1080&&r.h===1920,'the preview is '+r.w+'×'+r.h+', want the 9:16 story at 1080×1920');
      /* The note under the picture was cut to "Your body weight is nev…" in English (15 Dec): it wraps. */
      const note=await P.page.evaluate(()=>{const n=document.querySelector('#scrim .sharenote');return n&&{sw:n.scrollWidth,cw:n.clientWidth,ws:getComputedStyle(n).whiteSpace}});
      ok(note&&note.sw<=note.cw+1&&note.ws!=='nowrap','the note under the picture is cut: '+JSON.stringify(note));
      ok(P.clean(),'page errors: '+P.errors.join(' | '));
      await P.page.evaluate(()=>{shareClose&&shareClose();NAV=[];render()});
    });

    /* A real session of the lifter's history that set a new best, so the
       record card has something true to say. */
    const cards=await P.page.evaluate(async on=>{
      eval(on);
      const ss=ST.sessions.slice().sort((a,b)=>a.date<b.date?1:-1);
      let s=null,w=null;
      for(const x of ss){const v=shareWorkout(x,60);if(v&&v.hero){s=x;w=v;break}}
      if(!s)return{none:true};
      const photo=document.createElement('canvas');photo.width=600;photo.height=800;
      const pc=photo.getContext('2d');pc.fillStyle='#777';pc.fillRect(0,0,600,800);
      const out=[], fact=shareFact(s), SIZE={story:[360,640],post:[360,450],square:[360,360]};
      const art=await shareArtLoad(fact.day.id);
      for(const kind of['photo','best','fact'])for(const fmt of['story','post','square'])for(const img of(kind==='photo'?[null,photo]:[null])){
        const cv=shareWorkoutCanvas({kind,fmt,data:w,fact,img,art,title:w.title});
        const c=cv.getContext('2d'), px=c.getImageData(3,3,1,1).data;
        const ref=document.createElement('canvas').getContext('2d');ref.fillStyle=shareColors().bg;ref.fillRect(0,0,1,1);
        const bg=ref.getImageData(0,0,1,1).data;
        out.push({kind,fmt,img:!!img,w:cv.width,h:cv.height,want:SIZE[fmt].map(v=>v*SHARE_SCALE),over:(cv.shareOverflow||[]).concat((cv.shareCut||[]).filter(x=>/\d[\s,.]?…$/.test(x)).map(x=>'number cut: '+x)),
          edge:[px[0],px[1],px[2]].join(','),bg:[bg[0],bg[1],bg[2]].join(',')});
      }
      return{date:s.date,out};
    },ART_ON);
    await P.page.evaluate(ART_OFF);
    await t(tag+': nine cards from a real workout, each at its size with nothing out of place',async()=>{
      ok(!cards.none,'no session of the seeded history set a new best');
      ok(cards.out.length===12,'drew '+cards.out.length+' cards');
      const bad=cards.out.filter(x=>x.w!==x.want[0]||x.h!==x.want[1]||x.over.length)
        .map(x=>x.kind+'/'+x.fmt+(x.img?'+photo':'')+' '+x.w+'×'+x.h+' '+JSON.stringify(x.over));
      ok(!bad.length,bad.join('; '));
    });
    await t(tag+': a card without a photo has the page colour at its edge',async()=>{
      const bad=cards.out.filter(x=>!x.img&&x.edge!==x.bg).map(x=>x.kind+'/'+x.fmt+' '+x.edge+' vs '+x.bg);
      ok(!bad.length,bad.join('; '));
    });

    await t(tag+': every object in every form of its count fits the fact card in every format',async()=>{
      const bad=await P.page.evaluate(async on=>{
        eval(on);
        const s=ST.sessions[0], w=shareWorkout(s,60), out=[], art=await shareArtLoad('elephant');
        SHARE_THINGS.forEach(x=>[1,1.5,3,7,18].forEach(n=>['story','post','square'].forEach(fmt=>{
          const day={id:x.id,kg:x.kg,fam:x.fam,n,shown:n,exact:true,total:Math.round(x.kg*n)};
          const fact={day,year:Object.assign({},day,{shown:18}),yearKg:day.total*12,lead:2};
          const cv=shareWorkoutCanvas({kind:'fact',fmt,data:Object.assign({},w,{vol:day.total}),fact,art});
          const o=(cv.shareOverflow||[]).concat((cv.shareCut||[]).filter(x=>/\d[\s,.]?…$/.test(x)));
          if(o.length)out.push(x.id+' ×'+n+' '+fmt+': '+JSON.stringify(o));
        })));
        return out;
      },ART_ON);
      await P.page.evaluate(ART_OFF);
      ok(!bad.length,bad.length+' cards spill: '+bad.slice(0,6).join('; '));
    });

    await t(tag+': with no pictures in the app the sheet offers no Fun fact, and a Fun fact chosen before draws the photo card',async()=>{
      await P.page.evaluate(ART_OFF);
      await P.screen(OPEN,'#fin_place');
      await P.page.evaluate(()=>viewSet('share.kind','fact'));
      await P.tap('#sharefinrow');
      await P.page.waitForFunction(()=>{const i=document.querySelector('#scrim .sharefinimg');return i&&i.complete&&i.naturalWidth>0},null,{timeout:8000});
      const r=await P.value("({chips:[...document.querySelectorAll('#scrim .k-chip')].map(function(b){return (b.getAttribute('onclick')||'').slice(0,24)}),kind:shareFinSpec().kind,can:shareFinSpec().can.fact})");
      ok(!r.chips.some(c=>c.indexOf("shareFinKind('fact'")===0),'a Fun fact chip with no picture to show: '+JSON.stringify(r.chips));
      ok(r.chips.some(c=>c.indexOf("shareFinKind('photo'")===0),'the card chips are not there at all');
      ok(r.kind==='photo'&&r.can===false,'the sheet draws '+r.kind);
      ok(P.clean(),'page errors: '+P.errors.join(' | '));
      await P.page.evaluate(()=>{viewSet('share.kind','photo');closeSheet();NAV=[];render()});
    });
    await t(tag+': with pictures, Fun fact opens at once and its picture is fetched from img/things before the card is drawn',async()=>{
      await P.page.evaluate(ART_ON);
      await P.screen(OPEN,'#fin_place');
      asked.length=0;
      await P.page.evaluate(()=>{viewSet('share.kind','fact');Object.keys(SHARE_ART_IMG).forEach(function(k){delete SHARE_ART_IMG[k]})});
      await P.page.evaluate(()=>shareFinSheet());
      ok(await P.page.$('#scrim #sharefinbox'),'the sheet did not open at once');
      await P.page.waitForFunction(()=>{const i=document.querySelector('#scrim .sharefinimg');return i&&i.complete&&i.naturalWidth>0},null,{timeout:8000});
      const r=await P.page.evaluate(()=>{const s=shareFinSpec();
        const on=[...document.querySelectorAll('#scrim .k-chip.on')].map(b=>b.getAttribute('onclick')||'');
        return{kind:s.kind,id:s.fact.day.id,chip:on.some(c=>c.indexOf("shareFinKind('fact'")===0)}});
      ok(r.kind==='fact'&&r.chip,'the sheet is not on Fun fact: '+JSON.stringify(r));
      /* The picture on the card is the file at the app's own path (the stand-in is 128 px). The
         browser may answer a picture it already holds from memory, so the file is checked, not the request. */
      const src=await P.page.evaluate(()=>{const a=SHARE_SPEC.art;return a&&{p:new URL(a.currentSrc||a.src).pathname,w:a.naturalWidth}});
      ok(src&&src.p==='/img/things/'+r.id+'.png'&&src.w===128,'the picture of '+r.id+' is not the file: '+JSON.stringify(src));
      const over=await P.page.evaluate(()=>{const s=SHARE_SPEC;const cv=shareWorkoutCanvas(s);return{art:!!s.art,over:cv.shareOverflow}});
      ok(over.art&&!over.over.length,'the card was drawn without its picture: '+JSON.stringify(over));
      ok(P.clean(),'page errors: '+P.errors.join(' | '));
      await P.page.evaluate(a=>{viewSet('share.kind','photo');closeSheet();NAV=[];render();eval(a)},ART_OFF);
    });

    if(lang==='en'&&theme==='dark'){
      await t('a photo added in the sheet becomes the workout photo and goes on the card',async()=>{
        await P.screen(OPEN,'#fin_place');
        must(!(await P.value('!!(ST.draft.fin&&ST.draft.fin.photo)')),'the seeded workout already has a photo, so adding one proves nothing');
        await P.tap('#sharefinrow');
        await P.page.waitForSelector('#scrim .sharepic.add',{timeout:8000});
        const [fc]=await Promise.all([P.page.waitForEvent('filechooser',{timeout:8000}),P.page.tap('#scrim .sharepic.add')]);
        await fc.setFiles(require('path').join(__dirname,'fixtures','avatar-1024.jpg'));
        await P.page.waitForFunction(()=>!!(ST.draft.fin&&ST.draft.fin.photo)&&!!document.querySelector('#scrim .sharepic[aria-pressed="true"] img'),null,{timeout:10000});
        const r=await P.value("({id:ST.draft.fin.photo,want:'w_'+ST.draft.id,spec:(function(){const s=shareFinSpec();return[s.kind,s.usePhoto,s.pid]})(),under:!!document.querySelector('#view img[data-photo]'),inputs:document.querySelectorAll('#scrim input').length})");
        ok(r.id===r.want,'the photo is stored as '+r.id);
        ok(r.spec[0]==='photo'&&r.spec[1]===true&&r.spec[2]===r.want,'the card does not use it: '+JSON.stringify(r.spec));
        ok(r.under,'the finish screen under the sheet does not show the new photo');
        ok(r.inputs===0,'the popup holds a field');
        await P.page.evaluate(()=>{closeSheet();NAV=[];render()});
      });
      const SPEC="({kind:'fact',fmt:'square',data:shareWorkout(ST.sessions[0],60),fact:shareFact(ST.sessions[0]),title:'Push'})";
      await t('Share hands the system share sheet one PNG file',async()=>{
        const r=await P.page.evaluate(async spec=>{
          let got=null;
          Object.defineProperty(navigator,'canShare',{configurable:true,value:o=>!!(o&&o.files&&o.files.length)});
          Object.defineProperty(navigator,'share',{configurable:true,value:async o=>{got=o}});
          const how=await shareSend(eval(spec));
          const f=got&&got.files&&got.files[0];
          return{how,n:got&&got.files.length,type:f&&f.type,name:f&&f.name,size:f&&f.size};
        },SPEC);
        ok(r.how==='shared','shareSend said '+r.how);
        ok(r.n===1&&r.type==='image/png'&&/\.png$/.test(r.name)&&r.size>5000,'handed over '+JSON.stringify(r));
      });
      await t('a cancelled share saves nothing and says cancelled',async()=>{
        let saved=0;const h=()=>saved++;P.page.on('download',h);
        const how=await P.page.evaluate(async spec=>{
          Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{const e=new Error('x');e.name='AbortError';throw e}});
          return shareSend(eval(spec));
        },SPEC);
        await P.page.waitForTimeout(300);P.page.off('download',h);
        ok(how==='cancelled'&&saved===0,'cancel gave '+how+' and '+saved+' downloads');
      });
      await t('where files cannot be shared, the picture is saved as a PNG',async()=>{
        const [dl,how]=await Promise.all([P.page.waitForEvent('download',{timeout:8000}),P.page.evaluate(async spec=>{
          Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
          Object.defineProperty(navigator,'canShare',{configurable:true,value:undefined});
          return shareSend(eval(spec));
        },SPEC)]);
        ok(how==='saved','shareSend said '+how);
        ok(/^overhuman-.*\.png$/.test(dl.suggestedFilename()),'saved as '+dl.suggestedFilename());
      });
    }
    await t(tag+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
