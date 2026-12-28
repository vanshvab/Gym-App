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
     4a. the week card (Competition → Share, 21 Dec): three styles, three shapes, the items
        switched on and off, four weeks — nothing past the margins, rank only for places 1–3;
     5. Share hands the system share sheet ONE PNG file; where the phone cannot
        share files the picture is saved instead; a cancelled share saves nothing;
     6. the fun fact's pictures are files (public/img/things):
        with none in the app the sheet offers no Fun fact and nothing breaks;
        with them, the picture is fetched and decoded before the card is drawn.
        A small transparent PNG (test/fixtures/thing-test.png) stands in for
        them, served on the app's own path.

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
    /* the pictures the app ships, before the stand-ins */
    const REAL=await P.page.evaluate(()=>Object.assign({},THINGS_ART));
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
    /* Ivan, 27 Dec: «ти мені скидаєш поділитися фото без фото сторіс». A Photo card left chosen from before, with no
       photo on this workout, is not what the sheet opens on: the fun fact is, and there is no Photo chip to pick. */
    await t(tag+': with no photo the sheet opens on the fun fact and offers no empty Photo card',async()=>{
      await P.page.evaluate(a=>{eval(a);viewSet('share.kind','photo');closeSheet();NAV=[];render()},ART_ON);
      await P.screen(OPEN,'#fin_place');
      must(!(await P.value('!!(ST.draft.fin&&ST.draft.fin.photo)')),'the seeded workout already has a photo');
      await P.page.evaluate(()=>{shareFinSheet()});
      await P.page.waitForFunction(()=>!!document.querySelector('#scrim .sharefinbox'),null,{timeout:5000});
      const r=await P.value("({kind:shareFinSpec().kind,chips:[...document.querySelectorAll('#scrim .k-chip')].map(function(b){return (b.getAttribute('onclick')||'').slice(0,24)}),add:!!document.querySelector('#scrim .sharepic.add')})");
      ok(r.kind==='fact','the sheet opened on '+r.kind);
      ok(r.chips[0]&&r.chips[0].indexOf("shareFinKind('fact'")===0,'the first chip is not Fun fact: '+JSON.stringify(r.chips));
      ok(!r.chips.some(c=>c.indexOf("shareFinKind('photo'")===0),'a Photo chip with no photo: '+JSON.stringify(r.chips));
      ok(r.add,'no way to add a photo from the sheet');
      await P.page.evaluate(a=>{viewSet('share.kind','photo');closeSheet();NAV=[];render();eval(a)},ART_OFF);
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
      /* Ivan, 22 Dec: «не обрізай їх наполовину… не роби 2,5 слона буквально… одного слона намалюй, але там 2,5
         написано». Every object with its own picture, from the canvas calls. */
      await t('two and a half elephants are one whole elephant under the number, and the same for every object',async()=>{
        const bad=await P.page.evaluate(async([real])=>{
          const was=Object.assign({},THINGS_ART);Object.keys(THINGS_ART).forEach(k=>delete THINGS_ART[k]);Object.assign(THINGS_ART,real);
          Object.keys(SHARE_ART_IMG).forEach(k=>delete SHARE_ART_IMG[k]);
          const w=shareWorkout(ST.sessions[0],60), out=[], proto=CanvasRenderingContext2D.prototype, draw=proto.drawImage, fill=proto.fillText;
          for(const x of SHARE_THINGS){
            /* Ivan, 22 Dec, of these three pictures: «це не подоб, просто видали». They stay out until he takes new ones. */
            if(['b747','saturnv','mriya'].indexOf(x.id)>=0){if(shareScenes(x.id).length)out.push(x.id+': the picture Ivan removed is back');continue}
            /* every picture the object can be drawn with: its own and its drawn scenes (22 Dec) */
            const pics=shareScenes(x.id);
            if(!pics.length){out.push(x.id+': no picture');continue}
            for(const pic of pics){
            const art=await shareArtLoad(pic);
            if(!art){out.push(pic+': the picture does not load');continue}
            shareArtLeft(art);
            for(const fmt of['story','post','square']){
              const calls=[], texts=[], day={id:x.id,kg:x.kg,fam:x.fam,n:2.5,shown:2.5,exact:false,total:x.kg*2.5};
              proto.drawImage=function(im){if(im===art)calls.push([].slice.call(arguments,1));return draw.apply(this,arguments)};
              proto.fillText=function(s,tx,ty){const m=this.measureText(s);if(this.textAlign!=='right'&&this.textAlign!=='center'&&this.textAlign!=='end')texts.push({s,x0:tx-m.actualBoundingBoxLeft,x1:tx+m.actualBoundingBoxRight,y0:ty-m.actualBoundingBoxAscent,y1:ty+m.actualBoundingBoxDescent});return fill.apply(this,arguments)};
              let cv0=null;
              try{cv0=shareWorkoutCanvas({kind:'fact',fmt,data:Object.assign({},w,{vol:day.total,scene:pic}),fact:{day:Object.assign(day,{scene:pic}),year:null,yearKg:0,lead:2},art})}
              finally{proto.drawImage=draw;proto.fillText=fill}
              const at=pic+' '+fmt+': ';
              /* the true fact under the noun (Ivan, 28 Dec, variant C): there, whole, never cut */
              const fact=t(SHARE_FACT_KEY[pic]);
              if(!SHARE_FACT_KEY[pic])out.push(at+'no fact');
              else if(fmt!=='square'&&!texts.some(q=>fact.indexOf(q.s)===0))out.push(at+'the fact is not drawn');
              if(cv0&&cv0.shareCut.length)out.push(at+'cut: '+cv0.shareCut.join(' | '));
              if(calls.length!==1||calls[0].length!==4){out.push(at+calls.length+' drawings');continue}
              const [px,py,pw,ph]=calls[0], S=SHARE_FMT[fmt];
              if(Math.abs(pw/ph-art.naturalWidth/art.naturalHeight)>.01)out.push(at+'out of shape');
              if(px<0||py<0||px+pw>S[0]||py+ph>S[1])out.push(at+'cut by the edge');
              if(Math.max(pw,ph)<120)out.push(at+'small, '+Math.round(pw)+'×'+Math.round(ph));
              if(!texts.some(q=>/2[.,]5/.test(q.s)))out.push(at+'the number is not there');
              const cv=document.createElement('canvas');cv.width=S[0];cv.height=S[1];const c=cv.getContext('2d');c.drawImage(art,px,py,pw,ph);
              texts.forEach(q=>{const x0=Math.max(0,Math.floor(q.x0)),y0=Math.max(0,Math.floor(q.y0)),dw=Math.ceil(q.x1)-x0,dh=Math.ceil(q.y1)-y0;if(dw<1||dh<1)return;
                const d=c.getImageData(x0,y0,dw,dh).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>60)n++;if(n)out.push(at+'stands on "'+q.s+'"')});
            }
            }
          }
          Object.keys(THINGS_ART).forEach(k=>delete THINGS_ART[k]);Object.assign(THINGS_ART,was);Object.keys(SHARE_ART_IMG).forEach(k=>delete SHARE_ART_IMG[k]);
          return out;
        },[REAL]);
        ok(!bad.length,bad.length+': '+bad.slice(0,8).join('; '));
      });
      /* By hand, in a room of 308 × 200 pt at (28, 100), stepping down by 3 pt, 7 pt of the picture allowed past
         each side: a solid 2:1 picture is at most 322 wide, so 161 high (200 − 13 × 3); its left edge 28 − 7 = 21,
         its top 300 − 161 = 139. A line that ends at x = 128 and at y = 160 is in its way: under the line (167 and
         lower) there are 133 pt, 131 on the step, and beside it (from 128 + 12) 336 + 7 − 140 = 203 pt of width,
         101 high — so 131 high under it: 262 wide, 28 + (308 − 262) / 2 = 51 from the left. */
      await t('the object is as large as the room lets it be and keeps clear of the words',async()=>{
        const r=await P.page.evaluate(()=>{const L=[];for(let i=0;i<120;i++)L.push(0);const room={x:28,y:100,w:308,h:200};
          return[shareArtFit(2,L,room,[]),shareArtFit(2,L,room,[{y0:140,y1:160,r:128}]),shareArtFit(2,L,room,[{y0:100,y1:290,r:336}])]});
        const is=(g,w)=>g&&['x','y','w','h'].every((k,i)=>Math.abs(g[k]-w[i])<.01);
        ok(is(r[0],[21,139,322,161]),'alone: '+JSON.stringify(r[0]));
        ok(is(r[1],[51,169,262,131]),'under a line: '+JSON.stringify(r[1]));
        ok(r[2]===null,'with no room: '+JSON.stringify(r[2]));
      });
      await t('Share tapped before the animal has arrived waits for it instead of sending the card without it',async()=>{
        await P.page.evaluate(ART_ON);
        await P.screen(OPEN,'#fin_place');
        const r=await P.page.evaluate(async()=>{
          viewSet('share.kind','fact');
          const load=shareArtLoad, draw=shareWorkoutCanvas, drawn=[];
          shareArtLoad=id=>new Promise(res=>setTimeout(()=>load(id).then(res),600));
          shareWorkoutCanvas=function(spec){drawn.push([spec.kind,!!spec.art,!spec.fact.year||spec.fmt!=='story'||!!spec.artYear]);return draw(spec)};
          Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
          let sent=0;Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{sent++}});
          try{const open=shareFinSheet();await shareGo();const n=drawn.length;await open;return{sent,n,drawn}}finally{shareArtLoad=load;shareWorkoutCanvas=draw}
        });
        await P.page.evaluate(a=>{viewSet('share.kind','photo');closeSheet();NAV=[];render();eval(a)},ART_OFF);
        ok(r.sent===1&&r.n>=1,'nothing was sent: '+JSON.stringify(r));
        ok(r.drawn.every(d=>d[0]==='fact'&&d[1]&&d[2]),'drawn without a picture: '+JSON.stringify(r.drawn));
      });
      await t('the year row shows its own object, small, beside its words',async()=>{
        await P.page.evaluate(ART_ON);
        const r=await P.page.evaluate(async()=>{
          const day={id:'elephant',kg:6000,fam:'animal',n:2,shown:2,exact:true,total:12000}, a=await shareArtLoad('elephant'), y=await shareArtLoad('a380');
          const proto=CanvasRenderingContext2D.prototype, draw=proto.drawImage, calls=[];
          proto.drawImage=function(im){if(im===y)calls.push([].slice.call(arguments,1));return draw.apply(this,arguments)};
          const one=(exact,fmt)=>shareWorkoutCanvas({kind:'fact',fmt,data:shareWorkout(ST.sessions[0],60),art:a,artYear:y,fact:{day,yearKg:640000,lead:0,year:{id:'a380',kg:277000,fam:'machine',n:2.31,shown:2.5,exact,total:640000}}});
          try{one(false,'story');const n=calls.length;one(false,'square');return{n,after:calls.length,at:calls[0]}}finally{proto.drawImage=draw}
        });
        await P.page.evaluate(ART_OFF);
        ok(r.n===1&&r.after===1,'drawn '+r.n+' times on the story, '+(r.after-r.n)+' on the square');
        ok(r.at[3]<=42.01&&r.at[2]>=18&&r.at[0]+r.at[2]<=360-26-7,'the small picture is at '+JSON.stringify(r.at));
      });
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
    /* The week card (Competition → Share, Ivan 21 Dec, and his check before it shipped: «чи все адекватно
       розміщується на всіх варіантах… чи текст всюди влазить… чи зберігаються відступи… чи не вилазить
       нічого за шейпи»). Every style in every shape, with every item on, every item off and each one left
       out alone, over five weeks that push the layout: 0 % and 158 %, places 1, 2, 3 and 6, a week across
       two months and one across the new year, four-digit sets, two-digit workouts, ±1260 % against the
       usual week, no records and 28. The card notes the ink box of everything it draws (cv.shareBoxes,
       by block); here, for every card:
         - the picture is the shape's size, and no text was cut or placed past the margins;
         - the frame: the ink touches the frame line on the left, right, top and bottom and never
           crosses it — the same 28 pt from every edge (the top may rise 4 pt for a breve: Й, Ї);
         - the head is above everything and the foot (logo, address) under everything, the address on
           the frame's bottom and right lines;
         - no two blocks overlap or come closer than 6 pt (the ring and the numbers included). */
    const WEEKS=[
      {pct:43,place:1,usual:'plan',from:'2026-12-14',to:'2026-12-20',sets:[61,141],ses:[3,6],vs:126,recs:11},
      {pct:0,place:2,usual:'usual',from:'2026-11-30',to:'2026-12-06',sets:[0,141],ses:[0,6],vs:-100,recs:0},
      {pct:158,place:3,usual:'plan',from:'2026-12-28',to:'2027-01-03',sets:[223,141],ses:[12,14],vs:1260,recs:28},
      {pct:100,place:6,usual:'usual',from:'2026-10-26',to:'2026-11-01',sets:[141,141],ses:[10,10],vs:-95,recs:1},
      {pct:131,place:1,usual:'plan',from:'2026-09-28',to:'2026-10-04',sets:[1248,950],ses:[14,9],vs:null,recs:3}];
    await t(tag+': the week card — 3 styles × 3 shapes × 8 sets of items × 5 weeks: size, frame, head and foot, no overlap',async()=>{
      const r=await P.page.evaluate(async WEEKS=>{
        await shareCpIcon();
        try{await Promise.all(['800 40px Unbounded','700 20px Unbounded','500 14px Onest','700 14px Onest','800 14px Onest','600 14px Onest'].map(f=>document.fonts.load(f)))}catch(e){}
        const shows=[{}].concat(SHARE_CP_ITEMS.map(k=>({[k]:false})),[Object.fromEntries(SHARE_CP_ITEMS.map(k=>[k,false]))]);
        const SIZE={story:[360,640],post:[360,450],square:[360,360]}, M=SHARE_CP_M, bad=[];let n=0;
        for(const style of SHARE_CP_STYLES)for(const fmt of Object.keys(SIZE))for(const show of shows)for(const d of WEEKS){
          const cv=shareCanvas({kind:'compete',style,fmt,show,d});n++;
          const W=SIZE[fmt][0], H=SIZE[fmt][1], B=cv.shareBoxes||[], e=[];
          if(cv.width!==W*SHARE_SCALE||cv.height!==H*SHARE_SCALE)e.push('size '+cv.width+'×'+cv.height);
          (cv.shareOverflow||[]).forEach(x=>e.push('past the margin: '+x));
          (cv.shareCut||[]).forEach(x=>e.push('cut: '+x));
          if(!B.length)e.push('no boxes noted');
          else{
            const x0=Math.min(...B.map(b=>b.x0)),x1=Math.max(...B.map(b=>b.x1)),y0=Math.min(...B.map(b=>b.y0)),y1=Math.max(...B.map(b=>b.y1));
            const f=v=>Math.round(v*10)/10;
            if(Math.abs(x0-M)>1.5)e.push('left '+f(x0));
            if(Math.abs(W-M-x1)>1.5)e.push('right '+f(W-x1));
            if(y0<M-4||y0>M+1.5)e.push('top '+f(y0));
            if(Math.abs(H-M-y1)>1.5)e.push('bottom '+f(H-y1));
            const blk={};B.forEach(b=>{const u=blk[b.b]||(blk[b.b]={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});u.x0=Math.min(u.x0,b.x0);u.y0=Math.min(u.y0,b.y0);u.x1=Math.max(u.x1,b.x1);u.y1=Math.max(u.y1,b.y1)});
            const names=Object.keys(blk);
            if(blk.head&&blk.foot){
              /* the foot (the address, and the logo in A) sits on the frame's right and bottom lines */
              if(Math.abs(W-M-blk.foot.x1)>1.5||Math.abs(H-M-blk.foot.y1)>1.5)e.push('the foot is off the frame '+[blk.foot.x1,blk.foot.y1].map(f).join('/'));
              if(Math.abs(blk.head.x0-M)>1.5||blk.head.y0>M+1.5)e.push('the head is off the frame '+[blk.head.x0,blk.head.y0].map(f).join('/'));
            }
            if(!blk.head||!blk.foot)e.push('no head or foot: '+names.join(','));
            else names.forEach(k=>{if(k==='head'||k==='foot')return;
              if(blk[k].y0<blk.head.y1+6)e.push(k+' under the head by '+f(blk.head.y1-blk[k].y0));
              if(blk[k].y1>blk.foot.y0-6)e.push(k+' into the foot by '+f(blk[k].y1-blk.foot.y0))});
            for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const a=blk[names[i]],b=blk[names[j]];
              const gx=Math.max(a.x0,b.x0)-Math.min(a.x1,b.x1), gy=Math.max(a.y0,b.y0)-Math.min(a.y1,b.y1);
              if(gx<6&&gy<6)e.push(names[i]+'/'+names[j]+' '+(gy<0&&gx<0?'overlap':'closer than 6 pt ('+f(Math.max(gx,gy))+')'))}
          }
          if(e.length)bad.push(style+'/'+fmt+' '+JSON.stringify(show)+' '+d.pct+'%#'+d.place+' '+d.from+': '+e.join(', '));
        }
        return{n,bad};
      },WEEKS);
      ok(r.n===3*3*8*WEEKS.length,'drew '+r.n+' cards');
      ok(!r.bad.length,r.bad.length+' of '+r.n+' cards are off: '+r.bad.slice(0,8).join(' | '));
    });
    await t(tag+': the week card shows a rank only for places 1–3, and not when switched off',async()=>{
      const r=await P.page.evaluate(()=>{
        const d={pct:43,place:4,usual:'plan',from:'2026-12-14',to:'2026-12-20',sets:[61,141],ses:[3,6],vs:126,recs:11};
        return{four:shareCpBits({d,show:{}}).rank,two:shareCpBits({d:Object.assign({},d,{place:2}),show:{}}).rank,
          off:shareCpBits({d:Object.assign({},d,{place:1}),show:{rank:false}}).rank}});
      ok(r.four===false&&r.two===true&&r.off===false,'rank shown: '+JSON.stringify(r));
    });
    await t(tag+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
