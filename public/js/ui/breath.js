/* OVERHUMAN — breathing with a rhythm: the square, its sound, the screen that starts it and the one that runs it
   (Ivan, 21 Dec: «анімація повинна бути красива», of the square «Третій найприкольніший», then of its three skins
   «Мені подобається, варіант 1. Світлослід»). The rhythm and the session are domain/breath.js.

   'breath' is the screen that starts it: the square already breathing, the rhythm, the length, the sound.
   While it runs it is 'srun' (ui/sport-modes.js), which hands over here; its result is the one every session has.

   The picture is one canvas, drawn once a frame from the time alone: a redraw of the screen, a pause or iOS
   stopping the app never throws it out of step. It draws only while its element is on the page and in view.
   With reduce-motion nothing travels and nothing grows: the side of the phase lights up in place.
   The light lives on the page itself (Ivan, 22 Dec: «Треба допрацювати, покращити»), the words inside its path and
   never on it: the path is drawn around the widest of them. Both screens have the whole height, no tab bar.
   The sound is made here with Web Audio, no recording: air that opens and closes with the breath, a singing
   bowl on the holds. iOS stops a web page's sound when the screen locks, so the screen is kept on. It plays as
   'playback' (ui/sounds.js sndType): an iPhone on silent plays it, and everything else goes back to 'ambient' after. */
const breathName=k=>t({box:'breath.n.box',slow:'breath.n.slow','478':'breath.n.478'}[k]);
const BR_DESC={box:'breath.d.box',slow:'breath.d.slow','478':'breath.d.478'};
const BR_WORD={in:'breath.p.in',h1:'breath.p.h1',ex:'breath.p.ex',h2:'breath.p.h2'};
const brPat=()=>{const k=String(viewOf('breath.pat','box'));return breathOf(k)?k:'box'};
const brMin=()=>{const n=+viewOf('breath.min',5);return BREATH_MINS.indexOf(n)>=0?n:5};
const brKind=()=>{const s=viewOf('breath.snd','breath');return['breath','bowls','off'].indexOf(s)>=0?s:'breath'};
const brSnd=()=>viewOf('breath.mute',0)===1?'off':brKind();       // the button in a session silences, it does not forget the sound chosen

/* The way in, on Meditation and on Yoga. */
function breathEntry(){
  return uiList([uiRow({pic:uiPic('meditate'),raw:true,label:esc(t('breath.entry')),sub:esc(t('breath.entrySub')),
    onclick:"go('breath')",chev:true,attr:'id="br_entry"'})]);
}
function brStage(o){
  return'<div class="brstage'+(o.run?' run':'')+(o.still?' still':'')+'" id="brstage" data-pat="'+o.k+'"'+(o.run?' data-run="'+o.run+'"':'')+'>'+
    '<canvas role="img" aria-label="'+esc(t('breath.picture'))+'"></canvas>'+
    '<div class="brtxt"><span class="brword"><b></b><b aria-hidden="true" hidden></b></span><span class="brleft"></span></div></div>';
}
/* A rhythm's own shape, small and still: its path, the breath in lit on it. */
function brStill(sec){
  const G=brShape(sec,40), n=14, p=[];
  for(let i=0;i<=n;i++)p.push(G.pt(G.bnd[0]+(G.bnd[1]-G.bnd[0])*i/n).map(x=>x.toFixed(1)).join(' '));
  return'<svg viewBox="-23 -23 46 46" width="46" height="46" aria-hidden="true"><rect x="'+(-G.W/2).toFixed(1)+'" y="'+(-G.H/2).toFixed(1)+'" width="'+G.W.toFixed(1)+'" height="'+G.H.toFixed(1)+'" rx="'+G.r.toFixed(1)+'"/>'+
    '<path d="M'+p.join('L')+'"/></svg>';
}
const BR_TILE={box:'breath.t.box',slow:'breath.t.slow','478':'breath.t.478'};
const brCounts=sec=>sec.filter(x=>x).map(x=>fmtNum(x)).join('-');
/* One answer of a few, all in one row beside its name. */
const brSeg=(id,label,items,cur,fn)=>'<span class="k-flabel">'+esc(t(label))+'</span>'+uiSeg({id:id,label:t(label),items:items,cur:cur,act:fn+'({v})'});
function viewBreath(){
  const k=brPat(), run=smoRun();
  return uiScreen({title:t('breath.title'),compact:true,body:'<div class="k-stack brx">'+brStage({k:k})+
      '<div class="brtiles" id="br_pat" role="group" aria-label="'+esc(t('breath.rhythm'))+'">'+BREATHS.map(b=>
        '<button type="button" class="brtile" aria-pressed="'+(b.k===k)+'" aria-label="'+esc(breathName(b.k)+(b.k==='478'?', '+t(BR_TILE[b.k]):''))+'" onclick="brPick(\''+b.k+'\')">'+
        brStill(b.sec)+'<b>'+esc(t(BR_TILE[b.k]))+'</b><span class="num">'+esc(brCounts(b.sec))+'</span></button>').join('')+'</div>'+
      '<p class="brsay">'+esc(t(BR_DESC[k]))+'</p>'+
      '<div class="brset">'+brSeg('br_len','breath.length',BREATH_MINS.map(n=>[String(n),t('breath.min',{n:n})]),String(brMin()),'brLen')+
        brSeg('br_kind','breath.sound',[['breath',t('breath.s.breath')],['bowls',t('breath.s.bowls')],['off',t('breath.s.off')]],brSnd(),'brSound')+'</div>'+
      '<p class="brcare">'+esc(t('breath.care'))+'</p></div>',
    bar:run?uiBtn(t('breath.running'),"go('srun')",'grow gy-go',' id="br_running"'):uiBtn(t('breath.start'),'brStart()','primary grow gy-go',' id="br_start"')});
}
function brPick(k){viewSet('breath.pat',k);haptic('tap');render()}
function brLen(n){viewSet('breath.min',+n);haptic('tap');render()}
/* Choosing a sound plays one breath of it. */
function brSound(s){
  viewSet('breath.mute',0);viewSet('breath.snd',s);haptic('tap');brQuiet();render();
  if(s==='off')return;
  const a=brAudio(); if(!a)return;
  const p=brVoice(a,s), sec=[3,0,3,0], end=p.cycle(a.currentTime+.06,brPhases(s==='bowls'?[2,2,0,0]:sec));
  BRV={v:p,taste:true}; setTimeout(function(){if(BRV&&BRV.v===p)brQuiet()},(end-a.currentTime+(s==='bowls'?2:0))*1000);
}
function brStart(){
  brHush(); if(brSnd()!=='off')brAudio();              // inside the tap: iOS lets sound begin only here
  if(!breathStart(brPat(),brMin()))return;
  haptic('success'); NAV.pop(); go('srun');            // Back from the session is the page it was opened from
}
function viewBreathRun(r){
  const on=brSnd()!=='off';
  return uiScreen({title:breathName(r.br.k),compact:true,
    right:'<button type="button" class="iconbtn" id="br_snd" aria-pressed="'+on+'" aria-label="'+esc(t(on?'breath.soundOff':'breath.soundOn'))+'" onclick="brMute()">'+icon(on?'sound':'soundoff',20)+'</button>',
    body:'<div class="k-stack brx brrun">'+brStage({k:r.br.k,run:String(r.t0)+(r.tp?'p'+r.tp:''),still:!!r.tp})+
      '<div class="k-prog" id="br_prog" role="progressbar" aria-label="'+esc(t('breath.progress'))+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(brDone(r))+'"><i style="width:'+brDone(r).toFixed(1)+'%"></i></div>'+
      '<p class="brline num" id="br_line">'+esc(brLine(r))+'</p><p class="brtap" id="br_tap" role="status"></p></div>',
    bar:uiBtn(t(r.tp?'breath.resume':'breath.pause'),'brPause()',(r.tp?'primary ':'')+'grow gy-go',' id="br_pause"')+uiBtn(t('breath.finish'),'brFinish()','grow gy-go',' id="br_stop"')});
}
/* How much of the session is behind, per cent. */
const brDone=r=>Math.min(100,100*breathSec(r)/brTotal(r.br.sec,r.br.min).sec);
function brLine(r){
  const T=brTotal(r.br.sec,r.br.min), s=Math.min(T.sec,breathSec(r)), left=Math.ceil(T.sec-s);
  if(r.tp)return t('breath.paused');
  return t('breath.line',{i:Math.min(T.n,Math.floor(s/brCycle(r.br.sec))+1),n:T.n,t:Math.floor(left/60)+':'+pad2(left%60)});
}
function brMute(){
  if(brSnd()==='off'){viewSet('breath.mute',0);if(brKind()==='off')viewSet('breath.snd','breath')}else viewSet('breath.mute',1);
  haptic('tap');brQuiet();if(brSnd()!=='off')brAudio();render()}
function brPause(){const r=smoRun();if(!r)return;if(r.tp){if(brSnd()!=='off')brAudio();breathGo()}else{breathPause();brQuiet()}haptic('tap');render()}
/* The last breath has closed (or closed while the app was away). */
function brEnd(){const r=smoRun();if(!breathDue(r))return;brRing();breathStop();haptic('success');renderBg()}
function brFinish(){brQuiet();breathStop();haptic('success');render()}

/* ---------- the loop ---------- */
let BRL=null;                                          // the square on screen: {el, key, sec, t0, run, draw, raf}
const brCalm=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/* After every draw (smoAfterRender, ui/sport-modes.js): the square of this drawing starts, one that has gone stops. */
function brMount(){
  const el=typeof document!=='undefined'&&document.getElementById('brstage');
  if(!el){brDrop();return}
  const key=el.dataset.pat+'|'+(el.dataset.run||'');
  if(BRL&&BRL.el===el&&BRL.key===key)return;
  if(BRL){cancelAnimationFrame(BRL.raf);if(BRL.ro)BRL.ro.disconnect()}
  const live=!!el.dataset.run, was=BRL&&!BRL.live&&!live&&BRL.pat===el.dataset.pat?BRL.t0:Date.now();
  BRL={el:el,key:key,pat:el.dataset.pat,live:live,t0:was,sec:breathOf(el.dataset.pat).sec,raf:0};
  BRL.draw=brPainter(el,BRL.sec); BRL.size=brSize(el);
  if(typeof ResizeObserver==='function'){BRL.ro=new ResizeObserver(brRefit);BRL.ro.observe(el)}
  brWake(live);
  brTick();
}
function brDrop(){
  if(!BRL)return;
  cancelAnimationFrame(BRL.raf); if(BRL.ro)BRL.ro.disconnect(); if(BRL.live)brQuiet(); brWake(false); BRL=null;
}
function brTick(){
  const L=BRL; if(!L)return;
  if(!L.el.isConnected){brDrop();return}
  const r=L.live?smoRun():null;
  if(L.live&&(!r||r.t1||!r.br))return brDrop();
  if(r&&breathDue(r)){setTimeout(brEnd,0);return}
  const s=r?breathSec(r):(Date.now()-L.t0)/1000, st=L.draw(s);
  if(r){
    const line=brLine(r), p=document.getElementById('br_line'); if(p&&p.textContent!==line)p.textContent=line;
    const bar=document.getElementById('br_prog'), w=brDone(r).toFixed(1)+'%';
    if(bar&&bar.firstChild.style.width!==w){bar.firstChild.style.width=w;bar.setAttribute('aria-valuenow',parseInt(w,10))}
    /* Felt on Android. An iPhone gives a web page no vibration outside a tap: the kit's switch is flipped all the
       same, for an iOS that answers it, and nothing on the screen promises it. */
    if(L.ph!==undefined&&L.ph!==st.k)haptic(BR_FEEL[st.k]);
    L.ph=st.k;
    if(r.tp)return;                                    // paused: the frame stands
    brSing(r,s);
  }
  L.raf=requestAnimationFrame(brTick);
}
const BR_FEEL={in:'in',h1:'hold',ex:'out',h2:'hold'};
/* The picture follows the room it has (the phone turned, the page laid out again) and the theme. */
const brSize=el=>el.clientWidth+'x'+el.clientHeight;
function brRefit(force){
  const L=BRL; if(!L||(force!==true&&L.size===brSize(L.el)))return;
  L.size=brSize(L.el); L.draw=brPainter(L.el,L.sec);
  const r=L.live&&smoRun(); if(r&&r.tp)L.draw(breathSec(r));
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('resize',function(){brRefit()});
  if(window.matchMedia){const m=matchMedia('(prefers-color-scheme: light)');if(m.addEventListener)m.addEventListener('change',function(){brRefit(true)})}
  document.addEventListener('visibilitychange',function(){
    if(document.hidden)brQuiet();else if(BRL&&BRL.live){brWake(true);const r=smoRun();if(r&&!r.tp&&brSnd()!=='off')brAudio()}
  });
  /* Sound that iOS holds back (a reload, a call, a while in the background) starts at the next tap anywhere: a
     touch counts as one when it ends, not when it begins. */
  ['touchend','click'].forEach(function(e){document.addEventListener(e,brUnlock,true)});
}
/* The screen stays on while a session runs: a locked iPhone stops the page and its sound. */
let BRWL=null;
function brWake(on){
  if(!on){if(BRWL){BRWL.then(function(l){if(l)l.release()}).catch(function(){});BRWL=null}return}
  if(typeof navigator==='undefined'||!navigator.wakeLock||document.hidden)return;
  brWake(false); BRWL=navigator.wakeLock.request('screen').catch(function(){return null});
}

/* ---------- the picture: «Світлий слід» ---------- */
function brRgb(css){
  let m=/#([0-9a-f]{6})/i.exec(css); if(m){const n=parseInt(m[1],16);return[n>>16&255,n>>8&255,n&255]}
  m=/rgba?\(([^)]+)\)/.exec(css); return m?m[1].split(/[ ,]+/).slice(0,3).map(Number):[169,139,255];
}
/* A soft light drawn once and stamped: the cheapest glow there is (Safari ignores ctx.filter). */
function brLight(rgb,size,stops){
  const c=document.createElement('canvas'); c.width=c.height=size;
  const g=c.getContext('2d'), gr=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  stops.forEach(function(s){gr.addColorStop(s[0],'rgba('+rgb+','+s[1]+')')});
  g.fillStyle=gr; g.fillRect(0,0,size,size); return c;
}
const BR_CLEAR=30;                                     // px between a word and the path
function brPainter(el,sec){
  const cv=el.querySelector('canvas'), ctx=cv.getContext('2d'), wb=el.querySelectorAll('.brword b'), lf=el.querySelector('.brleft');
  const cw=cv.clientWidth||340, ch=cv.clientHeight||340, d=Math.min(2,window.devicePixelRatio||1), calm=brCalm();
  /* the widest word of this rhythm and BR_CLEAR px to the path on either side of it */
  const cs=getComputedStyle(wb[0]); ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const widest=Math.max.apply(null,BR_PH.filter((k,i)=>sec[i]).map(k=>ctx.measureText(t(BR_WORD[k])).width));
  const G=brShape(sec,Math.min(el.clientWidth-20,340)||320,Math.min(400,(el.clientHeight||340)-24),widest+2*BR_CLEAR);
  cv.width=Math.round(cw*d);cv.height=Math.round(ch*d);
  /* light on a dark page, ink on a light one: the same hue, the hot end towards white or away from it */
  const fg=brRgb(getComputedStyle(el).color), dark=fg[0]+fg[1]+fg[2]>384, acc=brRgb(getComputedStyle(el).getPropertyValue('--acc').trim());
  const rgb=acc.join(','), hot=acc.map(x=>Math.round(dark?x+(255-x)*.72:x*.86)).join(','), path='rgba('+fg.join(',')+','+(dark?.12:.1)+')', add=dark?'lighter':'source-over';
  const halo=brLight(rgb,Math.round(128*d),dark?[[0,.42],[.2,.2],[.5,.05],[1,0]]:[[0,.3],[.25,.14],[.55,.04],[1,0]]), core=brLight(hot,Math.round(32*d),[[0,1],[.5,1],[.62,.3],[1,0]]),
    bloom=brLight(rgb,Math.round(128*d),[[0,0],[.5,0],[.72,.14],[1,0]]);
  const box=function(){
    const x=-G.W/2,y=-G.H/2,X=-x,Y=-y,r=G.r; ctx.beginPath();
    ctx.moveTo(x+r,y);ctx.arcTo(X,y,X,Y,r);ctx.arcTo(X,Y,x,Y,r);ctx.arcTo(x,Y,x,y,r);ctx.arcTo(x,y,X,y,r);ctx.closePath();
  };
  const walk=function(a,b){
    const n=Math.max(2,Math.ceil((b-a)/3)); let q=G.pt(a); ctx.beginPath();ctx.moveTo(q[0],q[1]);
    for(let i=1;i<=n;i++){q=G.pt(a+(b-a)*i/n);ctx.lineTo(q[0],q[1])}
  };
  const line=function(w,c){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()};
  /* the lungs: the shape itself fills with an even tint, a little denser at its foot */
  const fill=ctx.createLinearGradient(0,-G.H/2,0,G.H/2);
  [[0,.45],[1,1]].forEach(function(x){fill.addColorStop(x[0],'rgba('+rgb+','+(x[1]*(dark?.24:.17)).toFixed(3)+')')});
  const glow=function(a){box();ctx.globalAlpha=Math.min(1,a);ctx.fillStyle=fill;ctx.fill();ctx.globalAlpha=1};
  const still=function(st){
    glow(.15+.85*st.e); box(); line(3,path);
    for(let i=0;i<st.i;i++)if(G.bnd[i+1]>G.bnd[i]){walk(G.bnd[i],G.bnd[i+1]);line(3,'rgba('+rgb+',.35)')}
    walk(G.bnd[st.i],G.bnd[st.i+1]); line(4,'rgba('+rgb+','+(.25+.75*brEase(Math.min(1,st.p*1.6))).toFixed(3)+')');
  };
  const trail=function(st){
    const s=G.head(st), h=G.pt(s), a=G.bnd[0], hold=st.k==='h1'||st.k==='h2';
    const swell=hold?.5+.5*Math.sin(st.p*Math.PI*2-Math.PI/2):0;                    // one slow swell in each hold
    glow(.15+.85*st.e-.1*swell);
    box(); line(3,path);
    if(st.cycle>0&&st.i===0&&st.since<1.4){box();line(3,'rgba('+rgb+','+(.6*(1-brEase(st.since/1.4))).toFixed(3)+')')}   // the last breath lets go
    if(s-a>1){
      walk(a,s); line(3,'rgba('+rgb+',.6)');
      const b=Math.max(a,s-G.P*.16), q=G.pt(b);
      if(s-b>2){
        const g=ctx.createLinearGradient(q[0],q[1],h[0],h[1]);
        g.addColorStop(0,'rgba('+rgb+',0)');g.addColorStop(.6,'rgba('+rgb+',.9)');g.addColorStop(1,'rgba('+hot+',1)');
        ctx.lineCap='butt';walk(b,s);line(4,g);ctx.lineCap='round';
      }
    }
    ctx.globalCompositeOperation=add;
    if(st.since<1.1&&(st.cycle>0||st.i>0)){                                         // a turn: the corner breathes out once
      const c=G.pt(G.bnd[st.i]), k=st.since/1.1, z=40+70*brEase(k);
      ctx.globalAlpha=(1-k)*(1-k)*.9; ctx.drawImage(bloom,c[0]-z/2,c[1]-z/2,z,z);
    }
    const z=74+26*(hold?0:Math.sin(Math.PI*st.p))+10*swell;
    ctx.globalAlpha=.75+.25*swell; ctx.drawImage(halo,h[0]-z/2,h[1]-z/2,z,z);
    ctx.globalAlpha=1; ctx.drawImage(core,h[0]-9,h[1]-9,18,18);
    ctx.globalCompositeOperation='source-over';
  };
  /* the word cross-fades at each change; the count comes with it */
  const words=function(st){
    let j=(st.i+3)%4; while(!sec[j])j=(j+3)%4;
    const w=t(BR_WORD[st.k]), o=t(BR_WORD[BR_PH[j]]), first=st.cycle===0&&st.i===0, f=first?1:brEase(Math.min(1,st.since/.32)), n=String(st.left);
    if(wb[0].textContent!==w)wb[0].textContent=w; if(wb[1].textContent!==o)wb[1].textContent=o;
    wb[0].style.opacity=f<1?f.toFixed(3):''; wb[1].hidden=f>=1; wb[1].style.opacity=(1-f).toFixed(3);
    wb[0].style.transform=!calm&&f<1?'translateY('+((1-f)*4).toFixed(2)+'px)':'';
    if(lf.textContent!==n)lf.textContent=n; lf.style.opacity=f<1?(.2+.8*f).toFixed(3):'';
  };
  const draw=function(s){
    const st=brAt(sec,s);
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,cw,ch);ctx.translate(cw/2,ch/2);ctx.lineCap=ctx.lineJoin='round';
    (calm?still:trail)(st); words(st); return st;
  };
  draw.G=G; draw.at=[cw/2,ch/2,d];                    // the path and where its middle is on the canvas
  return draw;
}

/* ---------- the sound ---------- */
let BRV=null;                                          // {v: the voice, key, next: when its next breath begins}
const brPhases=(sec,from)=>BR_PH.map((k,i)=>({k:k,d:sec[i]})).slice(from||0);
function brHush(){if(BRV){BRV.v.stop();BRV=null}}
/* Silence, and the phone's other sounds as they were. brHush alone is a voice about to be replaced. */
let BRTAIL=0;
function brQuiet(){brHush();if(!BRTAIL)sndType('ambient')}
/* The audio context for a sound the person asked to hear: also on silent. */
function brAudio(){sndType('playback');return sndCtx()}
/* Is the sound held back? The context is not running, or says it runs while its clock stands (iOS, after an interruption). */
let BRCLK={t:-1,at:0};
function brHeld(){
  const a=SNDAC, now=performance.now(); if(!a||a.state!=='running')return true;
  if(a.currentTime!==BRCLK.t){BRCLK={t:a.currentTime,at:now};return false}
  return now-BRCLK.at>1500;
}
function brUnlock(){
  const r=BRL&&BRL.live&&smoRun(); if(!r||r.tp||r.t1||brSnd()==='off'||!brHeld())return;
  const a=SNDAC; if(a&&a.state==='running'&&a.suspend){brHush();a.suspend().then(function(){brAudio()}).catch(function(){})}
  brAudio();
}
/* Said only when it has been silent for a second: a context takes a moment to wake after the tap. */
function brAsk(held){
  const L=BRL, now=performance.now(), p=document.getElementById('br_tap'); if(!L||!p)return;
  if(!held)L.mute=0;else if(!L.mute)L.mute=now;
  const s=held&&now-L.mute>1000?t('breath.tapSound'):''; if(p.textContent!==s)p.textContent=s;
}
/* Called every frame of a running session: one breath is always scheduled ahead, on the audio clock. */
function brSing(r,s){
  const kind=brSnd(); if(kind==='off'||document.hidden)return brAsk(false);
  const held=brHeld(); brAsk(held); if(held)return;    // tried again on the next frame and at the next tap
  if(SNDTYPE!=='playback')sndType('playback');
  const a=SNDAC, key=r.t0+kind;
  if(BRV&&(BRV.key!==key||Math.abs((a.currentTime-s)-BRV.off)>.3))brHush();       // the two clocks drifted: begin again
  if(!BRV){
    /* joined where the breath is: iOS wakes the sound a moment after Start, and the first breath is heard all the same */
    const st=brAt(r.br.sec,s), v=brVoice(a,kind);
    BRV={v:v,key:key,off:a.currentTime-s};
    BRV.next=v.cycle(a.currentTime+.03,brPhases(r.br.sec,st.i),st.since);
  }
  const left=brTotal(r.br.sec,r.br.min).sec-s;
  if(BRV.next-a.currentTime<1.2&&left>1.5)BRV.next=BRV.v.cycle(BRV.next,brPhases(r.br.sec));
}
/* The end: the bowl once, and it is left to ring out. */
function brRing(){
  if(!BRV)return; const v=BRV.v, a=SNDAC; BRV=null;
  v.bowl(a.currentTime+.02,392,.45); clearTimeout(BRTAIL);
  BRTAIL=setTimeout(function(){BRTAIL=0;v.stop();if(!BRV)sndType('ambient')},5000);
}
/* One voice. 'breath': air through a filter that opens and closes with the breath, a bowl on the holds.
   'bowls': a bowl at every phase, each its own note. Every sound starts and ends on a ramp: no clicks. */
/* A phone's speaker gives almost nothing under some 500 Hz, so the air is centred above it and the bowls ring an octave
   higher than a real one of that size; how loud each is, is measured in test/breath-sound.test.js. */
const BR_LOUD=1, BR_AIR=.72;
function brVoice(ac,kind){
  const SR=ac.sampleRate, rnd=function(seed){return function(){seed=seed*16807%2147483647;return seed/1073741823.5-1}};
  const out=ac.createGain(), mix=ac.createGain(), dry=ac.createGain(), wet=ac.createGain(), rev=ac.createConvolver(), lim=ac.createDynamicsCompressor(), top=ac.createBiquadFilter();
  /* a short dark room: noise that dies away and loses its highs */
  const n=Math.round(2.2*SR), ir=ac.createBuffer(2,n,SR);
  for(let ch=0;ch<2;ch++){const o=ir.getChannelData(ch), w=rnd(ch?91:17); let lp=0;for(let i=0;i<n;i++){const s=i/SR;lp+=(.55-.2*s)*(w()-lp);o[i]=lp*Math.exp(-s/.5)*Math.min(1,s/.006)}}
  rev.buffer=ir; dry.gain.value=.8; wet.gain.value=.34; top.type='lowpass'; top.frequency.value=6000;
  lim.threshold.value=-20; lim.ratio.value=2.5; lim.attack.value=.03; lim.release.value=.4;
  mix.connect(dry);mix.connect(wet);wet.connect(rev);dry.connect(top);rev.connect(top);top.connect(lim);lim.connect(out);out.connect(ac.destination);
  out.gain.setValueAtTime(0,ac.currentTime); out.gain.linearRampToValueAtTime(BR_LOUD,ac.currentTime+.25);
  let air=null;
  if(kind==='breath'){
    const len=Math.round(6*SR), b=ac.createBuffer(1,len,SR), x=b.getChannelData(0), w=rnd(7); let p=0,q=0,z=0;
    for(let i=0;i<len;i++){const v=w();p=.99765*p+v*.099;q=.963*q+v*.2965;z=.57*z+v*1.0527;x[i]=(p+q+z+v*.1848)*.2}    // pink noise
    const f=Math.round(.2*SR); for(let i=0;i<f;i++){const u=i/f;x[len-f+i]=x[len-f+i]*(1-u)+x[i]*u}                       // its loop has no seam
    const src=ac.createBufferSource(), hp=ac.createBiquadFilter(), lp=ac.createBiquadFilter(), g=ac.createGain();
    src.buffer=b;src.loop=true;src.loopStart=.2;src.loopEnd=6;hp.type='highpass';hp.frequency.value=260;lp.type='lowpass';lp.frequency.value=650;lp.Q.value=.4;g.gain.value=0;
    src.connect(hp);hp.connect(lp);lp.connect(g);g.connect(mix);src.start(); air={src:src,g:g.gain,f:lp.frequency};
  }
  /* a singing bowl: partials that are not whole multiples, each a slightly detuned pair, a soft mallet */
  const bowl=function(at,f,level){
    [[1,1,6.5],[2.76,.34,3.6],[5.4,.12,1.8]].forEach(function(p,j){[-1,1].forEach(function(side){
      const o=ac.createOscillator(), g=ac.createGain(), tau=p[2]/6.9;
      o.frequency.value=f*p[0]+side*(.22+.18*j); g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(level*p[1]*.5,at+.04); g.gain.setTargetAtTime(0,at+.04,tau);
      o.connect(g);g.connect(mix);o.start(at);o.stop(at+tau*11);
    })});
  };
  const curve=fn=>{const c=new Float32Array(64);for(let i=0;i<64;i++)c[i]=fn(i/63);return c};
  return{bowl:bowl,
    /* one breath from `at`, its first phase already `gone` seconds old; returns when it ends */
    cycle:function(at,ph,gone){
      ph.forEach(function(x,n){
        const u=n||!x.d?0:Math.min(1,(gone||0)/x.d), d=x.d*(1-u), now=p=>u+(1-u)*p, strike=u*x.d<1.2;
        if(d<.05){at+=d;return} const up=x.k==='in', hold=x.k==='h1'||x.k==='h2';
        if(air&&!hold){                                 // as loud as the air is fast: quiet at the turns
          air.g.setValueCurveAtTime(curve(p=>.004+(up?1:.85)*BR_AIR*Math.pow(Math.max(0,Math.sin(Math.PI*now(p))),1.2)),at,d-.01);
          air.f.setValueCurveAtTime(curve(p=>650+(up?2600*brEase(now(p)):2000*(1-brEase(now(p))))),at,d-.01);
        }
        if(strike&&kind==='bowls')bowl(at,{in:392,h1:587.33,ex:493.88,h2:329.63}[x.k],.42);
        else if(strike&&hold)bowl(at,x.k==='h1'?587.33:440,.3);
        at+=d;
      });
      return at;
    },
    stop:function(){
      const now=ac.currentTime; out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0,now,.12);
      if(air)air.src.stop(now+1); setTimeout(function(){try{out.disconnect()}catch(e){}},1200);
    }};
}
