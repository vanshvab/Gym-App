/* OVERHUMAN — progress photos: compare two days, take the three with a guide

   Drives the running app (test/probe.js) with real pictures in the device's
   own photo store — JPEGs drawn on a canvas and kept through bpStore(), the
   same path a camera frame takes.

   WHAT THIS CHECKS
     - the photo card on the body screen stays inside the screen with real
       pictures in it (it used to blow out to twice the phone's width: a
       grid column of `1fr` grows to the photos' own pixel width);
     - compare: "before" is always the earlier day, whichever end was picked;
       the slider wipes the later photo in from where it is dragged to; a day
       without the pose says so instead of drawing an empty box;
     - camera: a frame taken is a JPEG in the photo store under today's date,
       the next missing pose follows, and after the third the screen closes;
       leaving the screen switches the camera off; the guide is the newest
       EARLIER photo of the same pose, and a body outline where there is none;
       a refused camera says so, disables the shutter and keeps the gallery.

   The camera is the browser's own: navigator.mediaDevices.getUserMedia is
   answered with a real MediaStream from canvas.captureStream(), which is what
   a webcam hands over — a <video> plays it and drawImage() reads it. A
   refusal is the browser's own error, a DOMException named NotAllowedError.

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Real pictures for two days, every pose, drawn and stored as the app stores them. */
const SEED=`(async function(){
  for(const d of ['2026-11-01','2026-11-29'])for(const pose of ['front','side','back']){
    const c=document.createElement('canvas');c.width=600;c.height=800;const g=c.getContext('2d');
    g.fillStyle=d==='2026-11-01'?'#405060':'#806040';g.fillRect(0,0,600,800);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.8));
    await bpStore(d,pose,b);
  }
})()`;
/* A camera that behaves like one: a live MediaStream the page can play and read. */
const CAMERA=`window.__tracks=[];navigator.mediaDevices.getUserMedia=async function(c){
  const cv=document.createElement('canvas');cv.width=640;cv.height=480;const g=cv.getContext('2d');
  let i=0;setInterval(function(){g.fillStyle='hsl('+(i++%360)+',50%,50%)';g.fillRect(0,0,640,480)},40);
  const s=cv.captureStream(25);s.getTracks().forEach(x=>window.__tracks.push(x));return s}`;
const REFUSED=`navigator.mediaDevices.getUserMedia=function(){return Promise.reject(new DOMException('Permission denied','NotAllowedError'))}`;

(async function(){
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'none',clock:'2026-12-06T10:00:00'});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const P=p.page;
    await P.evaluate(SEED);

    /* ---------- the card on the body screen ---------- */
    await p.screen("NAV=[{screen:'body',params:{}}]",'.bpcmp');
    await P.waitForTimeout(400);
    const card=await P.evaluate(function(){
      const r=[...document.querySelectorAll('.bpcmp .bppose')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().right),0);
      return{w:Math.round(r),vw:innerWidth,scroll:document.documentElement.scrollWidth,loaded:[...document.querySelectorAll('.bpcmp img')].filter(i=>i.naturalWidth>0).length};
    });
    t(lang+': the photo card holds six real pictures and stays inside the screen',function(){
      is(card.loaded,6,'pictures drawn from the store');
      ok(card.w<=card.vw,'the last pose ends at '+card.w+'px on a '+card.vw+'px screen');
      ok(card.scroll<=card.vw,'the page scrolls sideways: '+card.scroll+'px');
    });

    /* ---------- compare ---------- */
    await p.screen("NAV.push({screen:'bpCmp',params:{}})",'.bppairs');
    /* Picking the earlier day as "after" must not put the later one first. */
    const order=await P.evaluate(function(){
      bpSetDay('b','2026-11-01');
      const v=bpView(), ids=[...document.querySelectorAll('.bppairs img')].map(i=>i.dataset.photo);
      return{a:v.a,b:v.b,ids:ids};
    });
    t(lang+': "before" is the earlier day whichever end it was picked at',function(){
      is([order.a,order.b],['2026-11-01','2026-11-29']);
      is(order.ids,['bp-2026-11-01-front','bp-2026-11-29-front'],'left to right');
    });

    await P.evaluate("bpSetMode('slide')");
    await P.waitForTimeout(300);
    const before=await P.evaluate("getComputedStyle(document.querySelector('.bptop')).clipPath");
    const range=await P.$('.bprange'), box=await range.boundingBox();
    /* A real drag on the control, a fifth of the way along. */
    await P.mouse.click(box.x+box.width*0.2,box.y+box.height/2);
    await P.waitForTimeout(150);
    const wipe=await P.evaluate(function(){return{clip:getComputedStyle(document.querySelector('.bptop')).clipPath,
      val:+document.querySelector('.bprange').value,kept:ST.settings.bpCut,tap:document.querySelector('.bprange').getBoundingClientRect().height}});
    t(lang+': the slider wipes the later photo in from where it is dragged to, and keeps the place',function(){
      ok(/50%/.test(before),'it does not open at the middle: '+before);
      ok(wipe.val>=15&&wipe.val<=25,'the control is at '+wipe.val+' after a tap at 20%');
      ok(wipe.clip.indexOf(wipe.val+'%')>=0,'the picture is clipped at '+wipe.clip+', the control says '+wipe.val);
      is(wipe.kept,wipe.val,'the place is not written to the settings');
      ok(wipe.tap>=44,'the slider is '+wipe.tap+'px tall');
    });

    const gap=await P.evaluate(function(){
      const r=ST.profile.bp.find(x=>x.date==='2026-11-01');r.poses=['front'];save();
      bpSetMode('side');bpSetPose('back');
      return{none:document.querySelectorAll('.bppairs .bpnone').length,imgs:document.querySelectorAll('.bppairs img').length};
    });
    t(lang+': a day without the pose says so instead of an empty frame',function(){
      is(gap,{none:1,imgs:1});
    });

    /* ---------- camera ---------- */
    await P.evaluate(CAMERA);
    await P.evaluate("ST.settings.bpTimer=0;ST.profile.bp.find(x=>x.date==='2026-11-01').poses=['front','side','back'];save()");
    await p.screen("NAV=[{screen:'body',params:{}},{screen:'bpCam',params:{}}]",'#bpcam');
    await P.waitForFunction(()=>{const v=document.getElementById('bpvid');return v&&v.videoWidth>0},null,{timeout:5000});
    const guide=await P.evaluate("({pose:document.getElementById('bpcam').dataset.pose,ghost:(document.querySelector('.bpghost')||{}).dataset})");
    t(lang+': the camera opens on the first pose and lays the newest earlier photo of it over the picture',function(){
      is(guide.pose,'front');
      is(guide.ghost&&guide.ghost.photo,'bp-2026-11-29-front');
    });

    for(const pose of ['front','side','back']){
      await P.click('#bpshoot');
      if(pose!=='back')await P.waitForFunction(p=>document.getElementById('bpcam')&&document.getElementById('bpcam').dataset.pose!==p,pose,{timeout:5000});
      else await P.waitForFunction(()=>!document.getElementById('bpcam'),null,{timeout:5000});
      await P.waitForFunction(()=>{const v=document.getElementById('bpvid');return !v||v.videoWidth>0},null,{timeout:5000});
    }
    const shot=await P.evaluate(async function(){
      const out={};
      for(const pose of ['front','side','back']){const b=await photoGet(bpId('2026-12-06',pose));out[pose]=b?{type:b.type,size:b.size}:null}
      return{blobs:out,poses:(ST.profile.bp.find(x=>x.date==='2026-12-06')||{}).poses,
        screen:NAV.length?NAV[NAV.length-1].screen:null,live:window.__tracks.filter(x=>x.readyState==='live').length};
    });
    t(lang+': three taps keep three JPEGs under today, one per pose, then the screen closes',function(){
      ['front','side','back'].forEach(function(k){
        ok(shot.blobs[k]&&shot.blobs[k].type==='image/jpeg'&&shot.blobs[k].size>1000,k+' is not a stored JPEG: '+JSON.stringify(shot.blobs[k]));
      });
      is(shot.poses.slice().sort(),['back','front','side']);
      is(shot.screen,'body','where the camera was opened from');
    });
    t(lang+': leaving the camera switches it off',function(){
      is(shot.live,0,'camera tracks still running after the screen closed');
    });

    /* No earlier photo of a pose: every pose gets an outline to stand in (the figure's own silhouette, the side in profile), the frame corners and the pose's tip. */
    const fig=await P.evaluate(function(){
      ST.profile.bp=ST.profile.bp.filter(x=>x.date==='2026-12-06');save();
      const out={};
      ['front','side'].forEach(function(pose){NAV=[{screen:'body',params:{}},{screen:'bpCam',params:{pose:pose}}];render();
        out[pose]={ghost:!!document.querySelector('.bpghost'),svg:!!document.querySelector('.bpfig svg'),lines:!!document.querySelector('.bpguide'),out:(document.querySelector('.bpfig .bplout')||{getAttribute(){}}).getAttribute('d')===(pose==='side'?BPL_SIDE.man.d:BPL_PATH['man-front'].body),frame:!!document.querySelector('.bpframe svg'),tip:!!document.querySelector('.bpposetip svg.bpman')&&document.querySelector('.bpposetip span').textContent.length>20}});
      NAV=[];render();
      return out;
    });
    t(lang+': with nothing earlier to match, every pose shows an outline, the frame, its lines and how to stand',function(){
      is(fig.front,{ghost:false,svg:true,lines:true,out:true,frame:true,tip:true});
      is(fig.side,{ghost:false,svg:true,lines:true,out:true,frame:true,tip:true});
    });

    await P.evaluate(REFUSED);
    await p.screen("NAV=[{screen:'body',params:{}},{screen:'bpCam',params:{}}]",'#bpcam');
    await P.waitForTimeout(300);
    const no=await P.evaluate("({shoot:!!document.getElementById('bpshoot'),msg:(document.querySelector('#bpcam .bpnone')||{}).textContent,gal:(function(){const l=document.querySelector('.k-bar label.k-btn');return l?{primary:l.classList.contains('primary'),file:!!l.querySelector('.bpfile'),text:l.innerText.trim()}:null})()})");
    /* Design audit D11: the reason sits in the viewfinder, the shutter goes, the gallery is the main button with its word. */
    t(lang+': a refused camera says so in the viewfinder, drops the shutter and makes the gallery the main action',function(){
      ok(!no.shoot,'the shutter is still there with no camera');
      is(no.msg,lang==='uk'?'Немає доступу до камери. Дозволь його в налаштуваннях браузера або обери фото з галереї.':
        'No access to the camera. Allow it in the browser settings, or pick a photo from the gallery.');
      is(no.gal,{primary:true,file:true,text:lang==='uk'?'З галереї':'From gallery'});
    });

    /* How to take photos that can be compared: the rules in the photo menu (open the first time, a line after),
       a pose icon on an empty tile, and no Change button on the Measurements card. */
    await P.waitForFunction("bplReady('map+side')");
    const tips=await P.evaluate(function(){
      ST.settings.bpRulesSeen=false;ST.profile.bp=[];ST.profile.ms=[{date:'2026-12-05',waist:82,neck:38}];save();NAV=[{screen:'body',params:{}}];render();
      const card=document.querySelector('.bhead')&&document.querySelector('.bhead').parentElement.innerText;
      const change=!!document.querySelector('.bhead button');
      msSheet();
      const tiles=[].map.call(document.querySelectorAll('.bpslot'),b=>({pose:b.dataset.pose,svgs:b.querySelectorAll('svg:not([data-k])').length,path:(b.querySelector('svg')||{innerHTML:''}).innerHTML,
        man:!!b.querySelector('svg.bpman'),body:[].map.call(b.querySelectorAll('.bplmap svg[data-k],.bplmap>image'),v=>v.dataset.k||v.getAttribute('href'))}));
      bpSlotTap('front');
      const first={open:document.querySelector('.bprulebox').open,rules:document.querySelectorAll('.bprule').length,icons:document.querySelectorAll('.bprule svg').length};
      bpRulesDone();const seen=ST.settings.bpRulesSeen;
      bpSlotTap('side');
      const later={open:document.querySelector('.bprulebox').open,rules:document.querySelectorAll('.bprule').length};
      return{change:change,hasCard:!!card,tiles:tiles,first:first,seen:seen,later:later};
    });
    t(lang+': no Change button on the Measurements card; empty tiles show their pose; the photo tips are open once, then folded',function(){
      is(tips.hasCard,true); is(tips.change,false);
      is(tips.tiles.map(x=>[x.pose,x.svgs]),[['front',1],['side',1],['back',1]]);
      ok(new Set(tips.tiles.map(x=>x.path)).size===3,'the three tiles show the same picture');
    });
    /* Ivan, 15 Dec, of the measurements sheet: «Немає маникена тут. Я писав про це давно». An empty tile showed a
       stick figure; it shows the app's mannequin — the front and the back from the thumbnails' shared sprite, the
       silhouette and the muscles, nothing lit — and the side its profile. */
    t(lang+': no mannequin on the empty photo tiles — each tile shows the mannequin of its pose',function(){
      is(tips.tiles.map(x=>[x.pose,x.man]),[['front',true],['side',true],['back',true]]);
      /* since 22 Dec the sculpted figure (Ivan: «Нові фігури так, вони дуже подобаються»): its own front, its own back, nothing lit */
      is(tips.tiles[0].body,['front base']); is(tips.tiles[2].body,['back base']);
      /* and its own profile (Ivan, 22 Dec: «Крутий - Новий манекен збоку: для фото прогресу і підказки в камері») */
      is(tips.tiles[1].body.map(x=>x.replace(/-(dark|light)-/,'-')),['/img/body/side-man-2.webp']);
      is(tips.first,{open:true,rules:6,icons:6}); is(tips.seen,true); is(tips.later,{open:false,rules:6});
    });

    /* hers too, facing right as his does (Ivan, 15 Dec: «it should face right»): the toes reach further from the
       body's middle than the heel, on the outline and on the picture */
    const side=await P.evaluate(async function(){
      const out={};
      for(const x of['f','m']){
        BPCAM_NO=false;ST.profile.sex=x;save();NAV=[{screen:'body'},{screen:'bpCam',params:{pose:'side'}}];render();
        const e=document.querySelector('.bpfig .bplout'), n=x==='f'?'woman':'man', b=e.getBBox(), at=[];
        for(let i=0,L=e.getTotalLength();i<L;i+=4){const q=e.getPointAtLength(i);if(q.y>b.y+b.height*.93)at.push(q.x)}
        const c=[];for(let i=0,L=e.getTotalLength();i<L;i+=4){const q=e.getPointAtLength(i);if(q.y>b.y+b.height*.80&&q.y<b.y+b.height*.86)c.push(q.x)}
        const mid=(Math.min(...c)+Math.max(...c))/2;
        const im=new Image();im.src=bplUrl('side-'+n+'-dark');await im.decode();
        out[x]={own:e.getAttribute('d')===BPL_SIDE[n].d,right:Math.max(...at)-mid>1.8*(mid-Math.min(...at)),size:Math.abs(im.width/im.height-BPL_SIDE[n].b[2]/BPL_SIDE[n].b[3])<.01};
      }
      ST.profile.sex='m';save();NAV=[];render();
      return out;
    });
    t(lang+': the side outline and picture are his and hers, facing right',function(){
      const y={own:true,right:true,size:true}; is(side,{f:y,m:y});
    });

    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
