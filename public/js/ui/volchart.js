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
let VWK=0;          // how many periods back from this one (weeks, months…, volPer), on the progress screen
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

const VC_COL={none:'var(--fg-3)',low:'var(--fg-3)',slow:'var(--fg-2)',below:'var(--fg-2)',prod:'var(--hi)',over:'var(--warn)',above:'var(--bad)'};
const VC_KEY={low:'dist.st.low',slow:'dist.st.slow'};
const VC_WORD={none:'Немає сетів',below:'Нижче MEV',prod:'Зона росту',over:'Верхній край',above:'Понад MRV'};

/* `all`: the sets done (or planned), each as 1. When easy ones took a set or
   more off the count, the advice is to make them harder, not to add (S230). */
const VC_EASY_MIN=1;
/* m: the plan the numbers belong to; a muscle it holds on purpose is told so, not to add sets. */
function vcAdvice(k,n,ind,hip,m,all){
  const hs=m?holdSets(m,k):null;
  if(hs!=null&&n>0&&n>=hs&&n<=lm(k).mav)return t('prio.advHeld');
  const L=lm(k),st=ind==null?volStatus(k,n):volZone(k,n,ind,hip),f=x=>Math.round(x*10)/10;
  if(all-n>=VC_EASY_MIN&&(st==='low'||st==='slow'||st==='below'||st==='prod'))return t('vol.advEasy',{all:fmtNum(f(all)),n:fmtNum(f(n))});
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
function vcPrep(data,ind,keys,opts){
  keys=keys.filter(k=>MUS[k]&&lm(k));
  VCH={data,ind,keys,hip:opts.hip,m:opts.m||null,all:opts.all||null,none:opts.none||''};
  if(!VUSER||keys.indexOf(VSEL)<0){
    /* Open on the muscle that most needs a look: over MRV first, then the
       furthest under MEV — an untouched muscle counts as furthest. A week with
       nothing in it has nothing to point at: no muscle is opened, so none
       looks singled out (it used to fall back to the first key, chest, for
       everybody). */
    VUSER=false;
    const st=k=>volZone(k,data[k]||0,ind[k]||0,opts.hip), any=keys.some(k=>(data[k]||0)+(ind[k]||0)>0);
    const held=k=>{const h=opts.m?holdSets(opts.m,k):null;return h!=null&&(data[k]||0)>=h};
    const under=keys.filter(k=>!held(k)).filter(k=>st(k)==='low'||st(k)==='slow'||st(k)==='none').sort((a,b)=>(data[a]||0)/lm(a).mev-(data[b]||0)/lm(b).mev);
    VSEL=any?(keys.filter(k=>st(k)==='above')[0]||under[0]||null):null;
  }
  return keys;
}
/* How many muscles stand where: in the growth zone, to add to, near the ceiling, over it. */
function vcChips(data,ind,keys,hip){
  const cnt={prod:0,need:0,above:0,over:0};
  keys.forEach(k=>{const s=volZone(k,data[k]||0,ind[k]||0,hip);if(s==='prod')cnt.prod++;else if(s==='above')cnt.above++;else if(s==='over')cnt.over++;else cnt.need++});
  const chip=(n,c,t)=>n?'<span class="vcchip"><i style="background:'+c+'"></i><b class="num">'+n+'</b> '+esc(tr(t))+'</span>':'';
  return'<div class="vcchips">'+infoBtn('MEV')+chip(cnt.prod,'var(--hi)','у зоні росту')+chip(cnt.need,'var(--fg-2)','треба додати')+
    chip(cnt.over,'var(--warn)','біля стелі')+chip(cnt.above,'var(--bad)','понад MRV')+'</div>';
}
function volChart(data,ind,keys,opts){
  opts=opts||{};
  keys=vcPrep(data,ind,keys,opts);
  const top=Math.max.apply(null,keys.map(k=>Math.max(lm(k).mrv,(data[k]||0)+(ind[k]||0)))) ;
  const step=top>30?10:5, M=Math.ceil(top*1.08/step)*step, H=v=>(v/M*100).toFixed(2)+'%';
  const onScreen=typeof document!=='undefined'&&typeof document.getElementById==='function'&&!!document.getElementById('vcscroll');
  const sig=JSON.stringify([data,ind,keys]), still=onScreen&&sig===VCSIG;
  VCSIG=sig; VCKEEP=onScreen; VCSTILL=still; if(!onScreen)VCDH=0;
  let h='<div class="vchart">';
  if(opts.head)h+=opts.head;
  h+=vcChips(data,ind,keys,opts.hip);
  let grid='';for(let v=0;v<=M;v+=step)grid+='<span style="bottom:'+H(v)+'"><em class="num">'+v+'</em></span>';
  h+='<div class="vcplot"><div class="vcgrid">'+grid+'</div><div class="vcscroll" id="vcscroll">';
  keys.forEach(k=>{
    const L=lm(k),n=Math.round((data[k]||0)*10)/10,i=Math.round((ind[k]||0)*10)/10,st=volZone(k,n,i,opts.hip),col=VC_COL[st];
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
  if(!k)return'<p class="vcadv" style="margin:12px 0 0">'+esc(VCH.none||tr('Цього тижня сетів ще немає. Торкнись мʼяза або стовпчика, щоб побачити його межі.'))+'</p>';
  const L=lm(k),n=Math.round((VCH.data[k]||0)*10)/10,i=Math.round((VCH.ind[k]||0)*10)/10,st=volZone(k,n,i,VCH.hip),col=VC_COL[st];
  const M=Math.max(L.mrv*1.15,n*1.05),P=v=>Math.min(100,v/M*100).toFixed(2)+'%';
  return'<div class="vcdh"><div class="grow"><b>'+esc(mn(k))+'</b>'+
      '<span class="vcst" style="color:'+(st==='below'||st==='none'||st==='low'||st==='slow'?'var(--fg-2)':col)+'"><i style="background:'+col+'"></i>'+esc(VC_KEY[st]?t(VC_KEY[st]):tr(VC_WORD[st]))+'</span></div>'+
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
    '<div class="vcfoot"><p class="vcadv">'+esc(vcAdvice(k,n,i,VCH.hip,VCH.m,VCH.all?VCH.all[k]:undefined))+'</p>'+
      '<button class="iconbtn plain" aria-label="'+esc(tr('Змінити межі'))+'" onclick="vcLmSheet(\''+k+'\')">'+icon('sliders',18)+'</button></div>';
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
/* ============================================================
   THE PERIOD OF THE CARD (Analytics; Ivan, 28 Dec)
   One period for all the looks, on the same switch as the Trend card under it (uiSeg), stepped by the card's own ‹ ›.
   What is chosen is kept (viewOf / viewSet); how far back it was stepped (VWK) is a reading and is not, as before.
   The numbers are domain/vol-period.js.
   ============================================================ */
const VOL_PERKEY={w:'dist.p.w',m:'dist.p.m',q:'dist.p.q',y:'dist.p.y',a:'dist.p.a',b:'dist.p.b',d:'dist.p.d'};
const VOL_TITLE={w:'dist.weekVol',m:'dist.ttl.m',q:'dist.ttl.q',y:'dist.ttl.y',a:'dist.ttl.a',b:'dist.ttl.b',d:'dist.ttl.d'};
const VOL_DAYSIN={y:365,a:null};      // the ones a free plan does not reach (domain/stats.js statsOpen)
const volOwnDates=()=>viewOf('vol.own','');
const volPerOpen=p=>!(p in VOL_DAYSIN)||statsOpen(VOL_DAYSIN[p]);
/* Until a period is picked here, the zone bars keep the Week / Block / Year picked on them before. */
function volPer(){
  const was=viewOf('mus.look','')==='zones'?{block:'b',year:'y'}[viewOf('dist.period','')]:'', v=viewOf('vol.per',was||'w');
  return VOL_PER.indexOf(v)<0||v==='d'&&!volOwn(volOwnDates())?'w':volPerOpen(v)?v:'q';
}
const volNow=()=>volPeriod(volPer(),VWK,volOwnDates());
/* What the period is held against: the pick, or the period before when there is none or this period cannot have it. */
function volVs(per){
  const v=viewOf('vol.vs','prev'), l=volKinds(per);
  return v==='none'?'none':l.indexOf(v)>=0&&(v==='prev'||statsOpen(365))?v:l[0]||'none';
}
const VOL_METKEY={sets:'dist.met.sets',kg:'dist.met.kg',n:'dist.met.n'};
const volMet=()=>{const v=viewOf('vol.met','sets');return VOL_MET.indexOf(v)>=0?v:'sets'};
const volAssist=()=>viewOf('vol.assist',0)===1;
/* A gym or a programme that is gone (deleted, or not on this phone yet) hides nothing. */
const volGym=()=>{const v=viewOf('vol.gym','');return v&&(ST.sessions||[]).some(s=>volGymOf(s)===v)?v:''};
const volProg=()=>{const v=viewOf('vol.prog','');return v&&ST.mesos.some(m=>m.id===v)?v:''};
/* What the radar counts. The zone bars and the columns stand on a range set in direct sets, so they always count those. */
const volHow=look=>look==='radar'?{met:volMet(),assist:volAssist(),gym:volGym(),prog:volProg()}:{};
const volFmt=met=>met==='kg'?n=>n>=1000?t('dist.tons',{n:Math.round(n/100)/10}):t('dist.kg',{n:Math.round(n)}):met==='n'?n=>t('dist.times',{n:n}):n=>t('dist.sets',{n:n});

/* A period's name. low: inside a sentence, where Ukrainian writes a month small. */
function volName(P,low){
  const y=P.from.slice(0,4), far=y!==today().slice(0,4);
  if(P.per==='u')return low?radarLow(t('dist.usual')):t('dist.usual');
  if(P.per==='a')return t('dist.allTime');
  if(P.per==='y')return y;
  if(P.per==='m'){const m=P.from.slice(0,7);return(low?recapLow(m):recapName(m))+(far?' '+y:'')}
  const b=P.end<P.to&&P.end>=P.from?P.end:P.to;
  return dzSpan(P.from,b)+(far&&y===b.slice(0,4)?' '+y:'');
}
/* The two names of the legend. A week and the week before it keep the words they always had. */
function volNames(P,C){
  const w=radarWeekNames(P.now), wk=P.per==='w';
  return[wk?w[0]:volName(P),!C?'':wk&&C.off===P.off+1&&C.per==='w'?w[1]:volName(C)];
}
function volHead(P,R){
  const wk=P.per==='w', sub=R.any?(R.weeks>1?t('dist.avg'):''):t(P.now?'dist.emptyNow':'dist.emptyPast');
  const lab=wk?(VWK?fmtD(P.from)+' – '+fmtD(P.to):t('dist.leg.thisWeek')):volName(P);
  const F=volFirst(), back=P.per!=='a'&&(wk||!!F&&P.from>F);
  const btn=(d,on,ic,l)=>'<button class="iconbtn sm" aria-label="'+esc(l)+'" data-k="vc-'+(d>0?'prev':'next')+'" onclick="vcWeek('+d+',this)" '+(on?'':'disabled')+'>'+icon(ic,16)+'</button>';
  return'<div class="vcweek">'+btn(1,back,'back',wk?t('dist.prevWeek'):t('rec.earlier'))+
    '<div class="vcwt"><b>'+esc(lab)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+
    btn(-1,VWK>0&&P.per!=='a','fwd',wk?t('dist.nextWeek'):t('rec.later'))+'</div>';
}
function volTitle(){
  const look=musLook('prog'), per=volPer(), set=look==='radar'||volKinds(per).length>0;
  return'<span>'+esc(t(VOL_TITLE[per]))+'</span>'+(set?'<button type="button" class="iconbtn plain" data-k="volset" aria-label="'+esc(t('dist.set.title'))+'" onclick="volSetSheet()">'+icon('sliders',20)+'</button>':'');
}
function volPerSeg(){
  return uiSeg({id:'volper',label:t('dist.per.label'),cur:volPer(),act:'volPerSet({v},this)',items:VOL_PER.map(p=>[p,t(VOL_PERKEY[p])])});
}
/* The card drawn again in place: its name, its switch and its picture; `el` stays under the finger. */
function volDraw(el){
  const p0=$('#seg-volper'), px=p0?p0.scrollLeft:0;
  uiKeep(el,()=>{
    if(!$('#progvol')||!uiRedraw('voltitle',volTitle())||!uiRedraw('volper',volPerSeg()))return render();
    uiRedraw('progvol',progVolHTML());
  });
  const p=$('#seg-volper'); if(p){p.scrollLeft=px;segSettle($('#volper'))}
  vcHold();
}
function volPerSet(v,el){
  if(v==='d'){volDatesSheet();return}
  if(VOL_PER.indexOf(v)<0||v===volPer())return;
  if(!volPerOpen(v)){proOpen('stats');return}
  VWK=0; viewSet('vol.per',v); DZ_OPEN=null; volDraw(el);
}
/* ‹ ›: one period back or forward. */
function vcWeek(d,el){
  const n=Math.max(0,VWK+d), since=d>0?statsSince():null;
  if(since){const P=volPeriod(volPer(),n,volOwnDates());if((P.per==='w'?P.to:P.from)<since){proOpen('stats');return}}   // older than the free plan's statistics
  VWK=n; volDraw(el);
}

/* ---------- the person's own dates ---------- */
let VOLD=null;                       // the two dates while the sheet is open
function volDatesSheet(){
  const o=volOwn(volOwnDates()), P=volNow();
  /* never picked: the period on screen, or four weeks when that is one week; there is something to show at once */
  VOLD={a:o?o[0]:P.per==='w'?addDays(P.end,-27):P.start<=P.end?P.start:P.from,b:o?o[1]:P.end,on:P.per!=='d'};
  volDatesDraw();
}
function volDatesDraw(){
  const f=(id,k,v)=>dtField(id,{kind:'date',value:v,min:volFirst()||'2000-01-01',max:today(),label:t(k),onpick:d=>{VOLD[id==='vo_a'?'a':'b']=d;VOLD.on=true;volDatesDraw()}});
  sheet('<h3>'+esc(t('dist.own.title'))+'</h3><div class="vol-set">'+uiStack(f('vo_a','dist.own.from',VOLD.a),f('vo_b','dist.own.to',VOLD.b))+
    (VOLD.on?uiBtn(t('dist.own.show'),'volDatesSave()','primary',' data-save'):'')+'</div>');
}
function volDatesSave(){
  const a=VOLD.a<=VOLD.b?VOLD.a:VOLD.b, b=VOLD.a<=VOLD.b?VOLD.b:VOLD.a, since=statsSince();
  if(since&&a<since){closeSheet();proOpen('stats');return}
  VWK=0; DZ_OPEN=null; viewSet('vol.own',a+':'+b); viewSet('vol.per','d');
  closeSheet(); volDraw($('#volper'));
}

/* ---------- the settings of the picture ----------
   Only what changes the look on screen: the zone bars are held to a range set in direct sets, so they offer the
   comparison alone. Groups / Detailed stays under the chart, where it always was. */
const volGymName=id=>gymFace(id).name||t('gyms.mine');
const volProgName=id=>{const m=ST.mesos.find(x=>x.id===id);return m?tr(m.name):''};
function volSet(key,v){viewSet('vol.'+key,v);DZ_OPEN=null;volDraw(null);volSetSheet()}
function volVsSet(v){if((v==='year'||v==='usual')&&!statsOpen(365)){closeSheet();proOpen('stats');return}volSet('vs',v)}
function volAssistSet(v){volSet('assist',v==='1'?1:0)}
function volSetSheet(){
  const radar=musLook('prog')==='radar', P=volNow(), kinds=volKinds(P.per), vs=volVs(P.per), met=volMet(), as=volAssist();
  const VS={prev:'dist.vs.prev',year:'dist.vs.year',usual:'dist.vs.usual',none:'dist.vs.none'};
  const seg=(id,title,items,cur,act,why)=>'<div class="k-group"><div class="k-sec">'+esc(title)+'</div>'+uiSeg({id:id,label:title,cur:cur,act:act,items:items})+(why?'<p class="k-sub st-foot">'+esc(why)+'</p>':'')+'</div>';
  const out=[];
  if(kinds.length)out.push(seg('volvs',t('dist.set.vs'),kinds.concat('none').map(k=>[k,t(VS[k])]),vs,'volVsSet({v})',vs==='usual'?t('dist.usualWhy'):''));
  if(radar){
    out.push(seg('volmet',t('dist.set.met'),VOL_MET.map(k=>[k,t(VOL_METKEY[k])]),met,"volSet('met',{v})",met==='kg'?t('dist.kgWhy'):met==='n'?t('dist.nWhy'):''));
    out.push('<div class="k-list">'+switchRow(t('dist.set.assist'),as,'volAssistSet',{sub:t(met==='kg'?'dist.assistKgWhy':met==='n'?'dist.assistNWhy':'dist.assistWhy')})+'</div>');
    const rows=[['gym',volGym(),volGymName,'dist.set.gym'],['prog',volProg(),volProgName,'dist.set.prog']].filter(r=>r[1]||volHeld(P,r[0]).length)
      .map(r=>uiRow({raw:true,label:esc(t(r[3])),end:'<span class="k-value">'+esc(r[1]?r[2](r[1]):t('dist.set.any'))+'</span>',chev:true,onclick:"volPickSheet('"+r[0]+"')"}));
    if(rows.length)out.push(uiList(rows));
  }else out.push('<p class="k-sub st-foot">'+esc(t('dist.zonesWhy'))+'</p>');
  sheet('<h3>'+esc(t('dist.set.title'))+'</h3><div class="vol-set">'+out.join('')+'</div>');
}
/* One gym or one programme, on the same sheet, with the way back to the settings. */
function volPickSheet(what){
  const gym=what==='gym', cur=gym?volGym():volProg(), ids=volHeld(volNow(),what); if(cur&&ids.indexOf(cur)<0)ids.unshift(cur);
  const row=(id,name)=>stCheck(name,id===cur,"volSet('"+(gym?'gym':'prog')+"','"+esc(id)+"')");
  sheet('<button class="backlink" onclick="volSetSheet()">‹ '+esc(t('dist.set.title'))+'</button><h3>'+esc(t(gym?'dist.set.gym':'dist.set.prog'))+'</h3>'+
    uiList([row('',t('dist.set.any'))].concat(ids.map(id=>row(id,gym?volGymName(id):volProgName(id))))));
}
