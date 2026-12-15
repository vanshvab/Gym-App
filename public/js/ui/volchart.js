/* OVERHUMAN — weekly volume chart
   One column per muscle on a strip that swipes sideways and snaps, tall
   enough to read at arm's length. Behind every column: the growth zone (MEV
   to MAV) as a tinted band and the MRV ceiling as a dashed line, so the bar
   is read against its own target, not against its neighbours. Direct sets
   are the solid bar, indirect sets (counted as half) sit on top of it,
   striped. A tap on a column opens its details underneath: the numbers, a
   scale from zero to MRV with the week marked on it, and what to do next.
   The selection is changed in place, so the strip keeps its scroll.
   Layer rule: files under domain/ and core/ never touch the DOM.          */

let VSEL=null;      // the muscle opened under the chart
let VUSER=false;    // true once the lifter picked it, not the app
let VWK=0;          // weeks back from this one, on the progress screen
let VCH=null;       // the data the chart on screen was drawn from
/* Steady on a redraw (Ivan, 11 Dec, Analytics on the phone: "the table keeps
   lagging and jumping"). A redraw nobody tapped for — the sync arriving
   (renderBg) — drew the same chart again and so:
     - every bar collapsed and grew again (the 0.7 s entrance ran anew);
     - the strip of columns, put back where the finger left it by render(),
       was then thrown to the picked column by vcReveal();
   and a tap on a column or a week swapped the card under the chart for one of
   another height, pushing everything below it up or down.
   VCSIG is what the chart on screen shows; drawn again with the same numbers
   while it is still on screen has its bars put straight at their end (VCSTILL:
   vcReveal finishes the entrance before the first frame, and the markup stays
   exactly what it was). VCKEEP
   says the strip was redrawn in place, so its scroll is already the person's.
   VCDH is the tallest the card has been on this screen: it never gets shorter
   while it is up, so nothing below it moves back and forth. */
let VCSIG='', VCKEEP=false, VCSTILL=false, VCDH=0;

const VC_COL={loss:'var(--bad)',none:'var(--fg-3)',low:'var(--fg-3)',slow:'var(--fg-2)',below:'var(--fg-2)',prod:'var(--hi)',over:'var(--warn)',above:'var(--bad)'};
const VC_KEY={loss:'dist.st.loss',low:'dist.st.low',slow:'dist.st.slow'};
const VC_WORD={none:'Немає сетів',below:'Нижче MEV',prod:'Зона росту',over:'Верхній край',above:'Понад MRV'};

function vcAdvice(k,n,ind,hip,run){
  const L=lm(k),st=ind==null?volStatus(k,n):volZone(k,n,ind,hip,run),f=x=>Math.round(x*10)/10;
  /* Losing size (training.js volLossRuns): how many weeks, and what keeps it. */
  if(st==='loss')return t('vol.advLoss',{n:run,min:volLossLine(k)});
  if(st==='none')return t('vol.advNone',{n:mevFor(k,hip)||FRAC_MIN});
  /* no direct set: assisting work alone is too little, whatever it adds up to */
  if(st==='low'&&!(n>0))return t('vol.advNone',{n:mevFor(k,hip)});
  if(st==='low')return t('vol.advLow',{n:f(volFrac(n,ind)),min:FRAC_MIN});
  if(st==='slow')return t('vol.advSlow',{n:f(mevFor(k,hip)-n)});
  if(st==='below')return t('vol.advBelow',{n:f(L.mev-n)});
  if(st==='prod')return t('vol.advProd',{n:f(L.mav-n)});
  if(st==='over')return t('vol.advOver');
  return t('vol.advAbove',{n:f(n-L.mrv)});
}

/* data: {muscle: direct sets}, ind: {muscle: indirect}, keys: which muscles. */
function volChart(data,ind,keys,opts){
  opts=opts||{};
  keys=keys.filter(k=>MUS[k]&&lm(k));
  const run=opts.run||{};
  VCH={data,ind,keys,hip:opts.hip,run};
  if(!VUSER||keys.indexOf(VSEL)<0){
    /* Open on the muscle that most needs a look: over MRV first, then the
       furthest under MEV — an untouched muscle counts as furthest. A week with
       nothing in it has nothing to point at: no muscle is opened, so none
       looks singled out (it used to fall back to the first key, chest, for
       everybody). */
    VUSER=false;
    const st=k=>volZone(k,data[k]||0,ind[k]||0,opts.hip,run[k]), any=keys.some(k=>(data[k]||0)+(ind[k]||0)>0||st(k)==='loss');
    const under=keys.filter(k=>st(k)==='low'||st(k)==='slow'||st(k)==='none').sort((a,b)=>(data[a]||0)/lm(a).mev-(data[b]||0)/lm(b).mev);
    VSEL=any?(keys.filter(k=>st(k)==='above')[0]||keys.filter(k=>st(k)==='loss')[0]||under[0]||null):null;
  }
  const top=Math.max.apply(null,keys.map(k=>Math.max(lm(k).mrv,(data[k]||0)+(ind[k]||0)))) ;
  const step=top>30?10:5, M=Math.ceil(top*1.08/step)*step, H=v=>(v/M*100).toFixed(2)+'%';
  const cnt={prod:0,need:0,above:0,over:0,loss:0};
  keys.forEach(k=>{const s=volZone(k,data[k]||0,ind[k]||0,opts.hip,run[k]);if(s==='prod')cnt.prod++;else if(s==='above')cnt.above++;else if(s==='over')cnt.over++;else if(s==='loss')cnt.loss++;else cnt.need++});
  const chip=(n,c,t)=>n?'<span class="vcchip"><i style="background:'+c+'"></i><b class="num">'+n+'</b> '+esc(tr(t))+'</span>':'';
  const onScreen=typeof document!=='undefined'&&typeof document.getElementById==='function'&&!!document.getElementById('vcscroll');
  const sig=JSON.stringify([data,ind,keys]), still=onScreen&&sig===VCSIG;
  VCSIG=sig; VCKEEP=onScreen; VCSTILL=still; if(!onScreen)VCDH=0;
  let h='<div class="vchart">';
  if(opts.head)h+=opts.head;
  h+='<div class="vcchips">'+infoBtn('MEV')+chip(cnt.prod,'var(--hi)','у зоні росту')+chip(cnt.need,'var(--fg-2)','треба додати')+
    chip(cnt.over,'var(--warn)','біля стелі')+chip(cnt.above,'var(--bad)','понад MRV')+chip(cnt.loss,'var(--bad)',t('dist.chip.loss'))+'</div>';
  let grid='';for(let v=0;v<=M;v+=step)grid+='<span style="bottom:'+H(v)+'"><em class="num">'+v+'</em></span>';
  h+='<div class="vcplot"><div class="vcgrid">'+grid+'</div><div class="vcscroll" id="vcscroll">';
  keys.forEach(k=>{
    const L=lm(k),n=Math.round((data[k]||0)*10)/10,i=Math.round((ind[k]||0)*10)/10,st=volZone(k,n,i,opts.hip,run[k]),col=VC_COL[st];
    h+='<button class="vccol'+(k===VSEL?' on':'')+'" data-k="'+k+'" onclick="vcPick(\''+k+'\')" aria-label="'+esc(mn(k))+' '+n+'">'+
      '<span class="vcbar">'+
        '<span class="vczone" style="bottom:'+H(L.mev)+';height:'+H(L.mav-L.mev)+'"></span>'+
        '<span class="vcmrv" style="bottom:'+H(L.mrv)+'"></span>'+
        '<span class="vcfill" style="height:'+H(n)+';background:'+col+'"></span>'+
        (i?'<span class="vcind" style="bottom:'+H(n)+';height:'+H(i)+';--c:'+col+'"></span>':'')+
        '<span class="vcval num" style="bottom:calc('+H(n+i)+' + 6px)">'+fmtNum(n)+(i?'<small>'+fmtSigned(i)+'</small>':'')+'</span>'+
      '</span><span class="vclab">'+vcWords(tr(mn(k)))+'</span></button>';
  });
  h+='</div></div><div class="vcdetail" id="vcdetail">'+vcDetail(VSEL)+'</div></div>';
  return h;
}
/* A muscle's name under its column, a word at a time: a word wider than the column ends in "…" instead of being cut
   off at the edge ("Квадрицепс", "Hamstrings"); the full name is the column's aria-label and the first line of its
   details when tapped. Words still wrap like text — each one is an inline box that is never wider than the label. */
function vcWords(name){return String(name).split(' ').map(w=>'<span class="vcw">'+esc(w)+'</span>').join(' ')}
/* The noun after the number under a column: "sets", "сети". The key carries the
   number so every plural form is checked with it; the big number is drawn apart. */
function vcSetsWord(n){return t('vol.sets',{n:Math.round(n)}).replace(/^\S+\s+/,'')}
function vcDetail(k){
  if(!VCH)return'';
  if(!k)return'<p class="vcadv" style="margin:12px 0 0">'+esc(tr('Цього тижня сетів ще немає. Торкнись мʼяза або стовпчика, щоб побачити його межі.'))+'</p>';
  const L=lm(k),n=Math.round((VCH.data[k]||0)*10)/10,i=Math.round((VCH.ind[k]||0)*10)/10,run=(VCH.run||{})[k]||0,st=volZone(k,n,i,VCH.hip,run),col=VC_COL[st];
  const M=Math.max(L.mrv*1.15,n*1.05),P=v=>Math.min(100,v/M*100).toFixed(2)+'%';
  return'<div class="vcdh"><div class="grow"><b>'+esc(mn(k))+'</b>'+
      '<span class="vcst" style="color:'+(st==='below'||st==='none'||st==='low'||st==='slow'?'var(--fg-2)':col)+'"><i style="background:'+col+'"></i>'+esc(VC_KEY[st]?t(VC_KEY[st]):tr(VC_WORD[st]))+'</span>'+
        (st==='loss'?uiInfo({label:t('dist.loss.title'),onclick:"event.stopPropagation();volLossSheet('"+k+"')"}):'')+'</div>'+
      '<div class="vcbig"><b class="num">'+fmtNum(n)+'</b><span>'+esc(vcSetsWord(n))+(i?' · '+fmtSigned(i)+' '+esc(tr('непрямих')):'')+'</span></div></div>'+
    '<div class="vcscale"><span class="vcsz" style="left:'+P(L.mev)+';width:calc('+P(L.mav)+' - '+P(L.mev)+')"></span>'+
      '<span class="vcsm" style="left:'+P(L.mrv)+'"></span>'+
      '<span class="vcsf" style="width:'+P(n)+';background:'+col+'"></span>'+
      '<span class="vcsp" style="left:'+P(n)+';border-color:'+col+'"></span></div>'+
    /* Two landmarks closer than a label is wide would print over each other:
       then the left one hangs off its tick to the left, the right one to the right. */
    (()=>{const g=v=>v/M*100,near=(a,b)=>g(b)-g(a)<20,
      a1=near(L.mev,L.mav),a2=near(L.mav,L.mrv),
      t=(v,lab,c)=>'<span style="left:'+P(v)+'"'+(c?' class="'+c+'"':'')+'><b class="num">'+v+'</b>'+abbr(lab)+'</span>';
      /* All three close together: the middle one drops to a second line. */
      const both=a1&&a2;
      return'<div class="vcticks'+(both?' two':'')+'">'+t(L.mev,'MEV',a1?'tl':'')+t(L.mav,'MAV',both?'lo':(a2?'tl':(a1?'tr':'')))+t(L.mrv,'MRV','r'+(a2?' tr':''))+'</div>'})()+
    '<div class="vcfoot"><p class="vcadv">'+esc(vcAdvice(k,n,i,VCH.hip,run))+'</p>'+
      '<button class="iconbtn plain" aria-label="'+esc(tr('Змінити межі'))+'" onclick="vcLmSheet(\''+k+'\')">'+icon('sliders',18)+'</button></div>';
}
/* The (i) beside "Losing muscle": what the word rests on, in the week's own
   numbers (training.js volLossRuns, docs/science/sources.md S114). */
function volLossSheet(k){
  if(!VCH)return;
  const f=Math.round(volFrac(VCH.data[k],VCH.ind[k])*10)/10, run=(VCH.run||{})[k]||0;
  sheet('<h3>'+esc(t('dist.loss.title'))+'</h3>'+
    '<p>'+esc(t('dist.loss.now',{muscle:tr(mn(k)),n:f,min:volLossLine(k)}))+'</p>'+
    '<p>'+esc(t('dist.loss.weeks',{n:run,w:LOSS_WEEKS}))+'</p>'+
    '<p class="muted sm">'+esc(t('dist.loss.back',{min:volLossLine(k)}))+'</p>');
}
/* MEV / MAV / MRV for one muscle on three wheels. The three must rise, so
   moving one pushes its neighbours; Save shows only when they differ from
   what is in force now. */
const VCLM_N=Array.from({length:61},(_,i)=>i);
function vcLmSheet(k){
  const L=lm(k); if(!L)return;
  window.__vl={k,v:{mev:L.mev,mav:L.mav,mrv:L.mrv},o:{mev:L.mev,mav:L.mav,mrv:L.mrv}};
  /* The reset shows what will apply after it: the learned MRV if accepted. */
  const D=lmDefault(k), col=(x,lab)=>'<div class="lmcol"><div class="lmlab">'+abbr(lab)+'</div>'+wheelHtml('vl_'+x,VCLM_N,L[x])+'</div>';
  sheet('<h3>'+esc(tr(mn(k)))+'</h3>'+
    '<p class="muted sm" style="margin:-4px 0 8px">'+esc(tr('Прямих сетів на тиждень'))+'</p>'+
    '<div class="lmw"><div class="whband"></div>'+col('mev','MEV')+col('mav','MAV')+col('mrv','MRV')+'</div>'+
    '<button class="btn block primary holds" id="vl_save" hidden onclick="vcLmSave()">'+esc(tr('Зберегти'))+'</button>'+
    (L.set?'<button class="btn block" style="margin-top:10px" onclick="vcLmReset()">'+esc(D.learned?t('learn.toLearned'):tr('Стандартні'))+' · '+D.mev+' · '+D.mav+' · '+D.mrv+'</button>':''));
  ['mev','mav','mrv'].forEach(x=>wheelBind('vl_'+x,i=>vcLmSet(x,i)));
}
function vcLmSet(x,i){
  const p=window.__vl,v=p.v; v[x]=i;
  if(x==='mev'){if(v.mav<=v.mev){v.mav=v.mev+1;wheelSet('vl_mav',v.mav)}if(v.mrv<=v.mav){v.mrv=v.mav+1;wheelSet('vl_mrv',v.mrv)}}
  if(x==='mav'){if(v.mav<1){v.mav=1;wheelSet('vl_mav',1)}if(v.mev>=v.mav){v.mev=v.mav-1;wheelSet('vl_mev',v.mev)}if(v.mrv<=v.mav){v.mrv=v.mav+1;wheelSet('vl_mrv',v.mrv)}}
  if(x==='mrv'){if(v.mrv<2){v.mrv=2;wheelSet('vl_mrv',2)}if(v.mav>=v.mrv){v.mav=v.mrv-1;wheelSet('vl_mav',v.mav)}if(v.mev>=v.mav){v.mev=v.mav-1;wheelSet('vl_mev',v.mev)}}
  const b=$('#vl_save'); if(b)b.hidden=v.mev===p.o.mev&&v.mav===p.o.mav&&v.mrv===p.o.mrv;
}
function vcLmSave(){const p=window.__vl;if(lmSave(p.k,p.v)){closeSheet();render()}}
function vcLmReset(){lmReset(window.__vl.k);closeSheet();render()}
function vcPick(k){
  VSEL=k; VUSER=true;
  document.querySelectorAll('.vccol').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  const d=$('#vcdetail'); if(d){d.innerHTML=tr(vcDetail(k));vcHold()}
  vcReveal();
  /* The body map under the card is drawn again after the tapped column and
     the card have been painted: in one task the two took over 50 ms on a
     slowed phone and the tap felt late. A newer tap wins. */
  const paint=typeof requestAnimationFrame==='function'?requestAnimationFrame:function(f){f()};
  paint(function(){setTimeout(function(){
    if(VSEL!==k)return;
    const b=$('.vcbody'); if(b&&typeof progBody==='function')b.innerHTML=tr(progBody());
  },0)});
}
/* The card's height only ever grows while the chart is up (VCDH, above). */
function vcHold(){
  const d=$('#vcdetail'); if(!d||!d.getBoundingClientRect)return;
  const h=d.getBoundingClientRect().height;          // exact, not rounded up: the card keeps its own height to the pixel
  if(h>VCDH+0.01)VCDH=h;
  if(VCDH)d.style.minHeight=VCDH+'px';
}
/* Bring the open column into view once the strip is on screen — not when the
   same chart was only drawn again in place (render() has put the strip back
   where the person had it). */
function vcReveal(){
  if(VCSTILL){VCSTILL=false;
    document.querySelectorAll('#vcscroll .vcfill,#vcscroll .vcind').forEach(function(e){
      if(e.getAnimations)e.getAnimations().forEach(function(a){try{a.finish()}catch(x){}})})}
  vcHold();
  const keep=VCKEEP; VCKEEP=false;
  const s=$('#vcscroll'),b=s&&s.querySelector&&s.querySelector('.vccol.on');
  if(!s||!b||keep)return;
  const l=b.offsetLeft-s.scrollLeft;
  if(l<0||l+b.clientWidth>s.clientWidth-20)s.scrollLeft=b.offsetLeft-s.clientWidth/2+b.clientWidth/2;
}
/* ‹ › on the volume card: that card is redrawn in place, the arrow stays
   under the finger. */
function vcWeek(d,el){
  VWK=Math.max(0,VWK+d);
  const s0=$('#vcscroll'), x=s0?s0.scrollLeft:0;      // the strip stays where the finger left it
  uiKeep(el,()=>(typeof progVolHTML==='function'&&uiRedraw('progvol',progVolHTML()))||render());
  const s=$('#vcscroll'); if(s&&x)s.scrollLeft=x;
  VCKEEP=false; vcHold();
}
