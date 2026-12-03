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
let VWK=0;          // weeks back from this one, on the progress screen
let VCH=null;       // the data the chart on screen was drawn from

const VC_COL={none:'var(--fg-3)',below:'var(--fg-2)',prod:'var(--hi)',over:'var(--warn)',above:'var(--bad)'};
const VC_WORD={none:'Немає сетів',below:'Нижче MEV',prod:'Зона росту',over:'Верхній край',above:'Понад MRV'};

function vcAdvice(k,n){
  const L=lm(k),st=volStatus(k,n),f=x=>Math.round(x*10)/10;
  if(st==='none')return tr('Почни з')+' '+L.mev+' '+plural3(L.mev,'сету','сетів','сетів')+' '+tr('на тиждень — це MEV.');
  if(st==='below')return tr('До зони росту ще')+' '+f(L.mev-n)+' '+plural3(Math.ceil(L.mev-n),'сет','сети','сетів')+'.';
  if(st==='prod')return tr('Ріст іде. Можна додати ще до')+' '+f(L.mav-n)+' '+plural3(Math.ceil(L.mav-n),'сету','сетів','сетів')+'.';
  if(st==='over')return tr('Біля стелі. Не додавай, тримай або знижуй.');
  return tr('Понад MRV на')+' '+f(n-L.mrv)+' — '+tr('зріж, відновлення не встигає.');
}

/* data: {muscle: direct sets}, ind: {muscle: indirect}, keys: which muscles. */
function volChart(data,ind,keys,opts){
  opts=opts||{};
  keys=keys.filter(k=>MUS[k]&&lm(k));
  VCH={data,ind,keys};
  if(!VSEL||keys.indexOf(VSEL)<0){
    /* Open on the muscle that most needs a look: over MRV first, then the
       furthest under MEV, then simply the first. */
    const by=s=>keys.filter(k=>volStatus(k,data[k]||0)===s);
    VSEL=by('above')[0]||by('below').sort((a,b)=>(data[a]||0)/lm(a).mev-(data[b]||0)/lm(b).mev)[0]||keys[0];
  }
  const top=Math.max.apply(null,keys.map(k=>Math.max(lm(k).mrv,(data[k]||0)+(ind[k]||0)))) ;
  const step=top>30?10:5, M=Math.ceil(top*1.08/step)*step, H=v=>(v/M*100).toFixed(2)+'%';
  const cnt={prod:0,need:0,above:0,over:0};
  keys.forEach(k=>{const s=volStatus(k,data[k]||0);if(s==='prod')cnt.prod++;else if(s==='above')cnt.above++;else if(s==='over')cnt.over++;else cnt.need++});
  const chip=(n,c,t)=>n?'<span class="vcchip"><i style="background:'+c+'"></i><b class="num">'+n+'</b> '+esc(tr(t))+'</span>':'';
  let h='<div class="vchart">';
  if(opts.head)h+=opts.head;
  h+='<div class="vcchips">'+infoBtn('MEV')+chip(cnt.prod,'var(--hi)','у зоні росту')+chip(cnt.need,'var(--fg-2)','треба додати')+
    chip(cnt.over,'var(--warn)','біля стелі')+chip(cnt.above,'var(--bad)','понад MRV')+'</div>';
  let grid='';for(let v=0;v<=M;v+=step)grid+='<span style="bottom:'+H(v)+'"><em class="num">'+v+'</em></span>';
  h+='<div class="vcplot"><div class="vcgrid">'+grid+'</div><div class="vcscroll" id="vcscroll">';
  keys.forEach(k=>{
    const L=lm(k),n=Math.round((data[k]||0)*10)/10,i=Math.round((ind[k]||0)*10)/10,st=volStatus(k,n),col=VC_COL[st];
    h+='<button class="vccol'+(k===VSEL?' on':'')+'" data-k="'+k+'" onclick="vcPick(\''+k+'\')" aria-label="'+esc(mn(k))+' '+n+'">'+
      '<span class="vcbar">'+
        '<span class="vczone" style="bottom:'+H(L.mev)+';height:'+H(L.mav-L.mev)+'"></span>'+
        '<span class="vcmrv" style="bottom:'+H(L.mrv)+'"></span>'+
        '<span class="vcfill" style="height:'+H(n)+';background:'+col+'"></span>'+
        (i?'<span class="vcind" style="bottom:'+H(n)+';height:'+H(i)+';--c:'+col+'"></span>':'')+
        '<span class="vcval num" style="bottom:calc('+H(n+i)+' + 6px)">'+n+(i?'<small>+'+i+'</small>':'')+'</span>'+
      '</span><span class="vclab">'+esc(mn(k))+'</span></button>';
  });
  h+='</div></div><div class="vcdetail" id="vcdetail">'+vcDetail(VSEL)+'</div></div>';
  return h;
}
function vcDetail(k){
  if(!VCH||!k)return'';
  const L=lm(k),n=Math.round((VCH.data[k]||0)*10)/10,i=Math.round((VCH.ind[k]||0)*10)/10,st=volStatus(k,n),col=VC_COL[st];
  const M=Math.max(L.mrv*1.15,n*1.05),P=v=>Math.min(100,v/M*100).toFixed(2)+'%';
  return'<div class="vcdh"><div class="grow"><b>'+esc(mn(k))+'</b>'+
      '<span class="vcst" style="color:'+(st==='below'||st==='none'?'var(--fg-2)':col)+'"><i style="background:'+col+'"></i>'+esc(tr(VC_WORD[st]))+'</span></div>'+
      '<div class="vcbig"><b class="num">'+n+'</b><span>'+esc(plural3(Math.round(n),'сет','сети','сетів'))+(i?' · +'+i+' '+esc(tr('непрямих')):'')+'</span></div></div>'+
    '<div class="vcscale"><span class="vcsz" style="left:'+P(L.mev)+';width:calc('+P(L.mav)+' - '+P(L.mev)+')"></span>'+
      '<span class="vcsm" style="left:'+P(L.mrv)+'"></span>'+
      '<span class="vcsf" style="width:'+P(n)+';background:'+col+'"></span>'+
      '<span class="vcsp" style="left:'+P(n)+';border-color:'+col+'"></span></div>'+
    '<div class="vcticks"><span style="left:'+P(L.mev)+'"><b class="num">'+L.mev+'</b>'+abbr('MEV')+'</span>'+
      '<span style="left:'+P(L.mav)+'"><b class="num">'+L.mav+'</b>'+abbr('MAV')+'</span>'+
      '<span style="left:'+P(L.mrv)+'" class="r"><b class="num">'+L.mrv+'</b>'+abbr('MRV')+'</span></div>'+
    '<p class="vcadv">'+esc(vcAdvice(k,n))+'</p>';
}
function vcPick(k){
  VSEL=k;
  document.querySelectorAll('.vccol').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  const d=$('#vcdetail'); if(d)d.innerHTML=vcDetail(k);
  const b=$('.vcbody'); if(b&&typeof progBody==='function')b.innerHTML=tr(progBody());
}
/* Bring the open column into view once the strip is on screen. */
function vcReveal(){
  const s=$('#vcscroll'),b=s&&s.querySelector&&s.querySelector('.vccol.on');
  if(!s||!b)return;
  const l=b.offsetLeft-s.scrollLeft;
  if(l<0||l+b.clientWidth>s.clientWidth-20)s.scrollLeft=b.offsetLeft-s.clientWidth/2+b.clientWidth/2;
}
function vcWeek(d){VWK=Math.max(0,VWK+d);render()}
