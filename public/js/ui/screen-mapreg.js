/* OVERHUMAN — Maps on phone (Ivan, 29 Dec: «по кліку людина могла обрати, на карті, яку частину … області завантажити»;
   the list too, with no region in it twice; the glow between the two, «Угу»)

   One country at a time. Its map on top, the list of its regions under it, one selection shared by both: a tap on the
   map ticks the row, a tick in the list lights the region on the map. Scrolled, the map shrinks to a strip that stays
   pinned, so what is picked is always in sight. The regions on the phone are their own list on top and are not listed
   again under "All regions". One button downloads everything picked, its size counted once for squares two regions
   share (data/map-regions.js). A region whose maps are not offered yet stays in the list, greyed, with no size and no
   tick. Opened from My map; the route planner opens it too with go('mapRegions', {cc, id}). */
let MAPREG=null;                                   // {cc, wait, err, list: [cc], C, on: {id: record}, job: {done, all}}
let MR_LIST=null;                                  // the countries with a file, once read
const MR_CHIPS=4;                                  // up to this many countries are chips; more are a row that opens the search
const mrCc=()=>{const c=String(viewOf('mapreg.cc','')||''), l=MR_LIST;if(!l)return c||'NO';return l.indexOf(c)>=0?c:l.indexOf('NO')>=0?'NO':l[0]||'NO'};
const mrCountryName=cc=>locCountryName(cc);
const mrPicks=cc=>String(viewOf('mapreg.pick.'+cc,'')||'').split(',').filter(Boolean);
const mrName=r=>(r.name&&(LANGUAGE()==='uk'?r.name.uk:r.name.en))||r.id;
const mrMb=b=>t('mapreg.mb',{n:fmtNum(b>=1e7?Math.round(b/1e6):Math.max(.1,Math.round(b/1e5)/10))});
async function mrLoad(cc){
  const M=MAPREG={cc:cc,wait:true};
  try{
    if(!MR_LIST){MR_LIST=(await regIndex()).slice().sort((a,b)=>mrCountryName(a).localeCompare(mrCountryName(b),LANGUAGE()));if(MAPREG!==M)return;
      if(mrCc()!==cc){M.cc=cc=mrCc()}}
    const C=await regCountry(cc), on=await regOnPhone();
    if(MAPREG!==M)return;
    Object.assign(M,{wait:false,C:C,on:on});
  }catch(e){if(MAPREG!==M)return;M.wait=false;M.err=true}
  if(rtTop('mapRegions'))renderBg();
}
/* The outline of each region, north up, in a box of 1000 wide; a degree of longitude is cos(latitude) of one of latitude. */
function mrShapes(C){
  let w=180,e=-180,s=90,n=-90;
  C.regions.forEach(r=>(r.outline||[]).forEach(ring=>ring.forEach(p=>{w=Math.min(w,p[0]);e=Math.max(e,p[0]);s=Math.min(s,p[1]);n=Math.max(n,p[1])})));
  const k=Math.cos((s+n)/2*Math.PI/180), sc=1000/((e-w)*k), H=Math.round((n-s)*sc);
  const d=r=>(r.outline||[]).map(ring=>'M'+ring.map(p=>((p[0]-w)*k*sc).toFixed(1)+' '+((n-p[1])*sc).toFixed(1)).join('L')+'Z').join('');
  return{H:H,d:d};
}
function viewMapRegions(p){
  p=p||{};
  if(p.cc&&viewOf('mapreg.cc','')!==p.cc){viewSet('mapreg.cc',p.cc);MAPREG=null}
  const cc=mrCc();
  if(!MAPREG||MAPREG.cc!==cc){if(!MAPREG||!MAPREG.job)mrLoad(cc)}
  const M=MAPREG||{wait:true};
  const L=MR_LIST||[cc];
  const chips=L.length<=MR_CHIPS?uiChips(L.map(c=>[c,mrCountryName(c)]),cc,'mrCountry'):
    uiList([uiRow({raw:true,label:esc(mrCountryName(cc)),sub:esc(t('mapreg.countryS',{n:L.length})),onclick:"openSearch('mapreg')",chev:true})]);
  const page=(body,bar)=>'<div class="mr">'+uiScreen({title:t('mapreg.title'),body:uiStack(chips,body),bar:bar})+'</div>';
  if(M.wait)return page(uiWait(t('mapreg.wait')));
  if(M.err)return page('<p class="muted">'+esc(t('mapreg.noNet'))+'</p>'+uiBtn(t('mapreg.again'),'MAPREG=null;render()',''));
  const C=M.C, picks=mrPicks(cc), on=M.on||{}, S=mrShapes(C);
  const mine=C.regions.filter(r=>on[r.id]), rest=C.regions.filter(r=>!on[r.id]).sort((a,b)=>mrName(a).localeCompare(mrName(b),LANGUAGE()));
  const cls=r=>r.held?'held':on[r.id]?'have':picks.indexOf(r.id)>=0?'on':'';
  /* the map: its taps are the list's own ticks, so VoiceOver reads the list and the drawing is hidden from it */
  const map='<div class="mr-mapw" id="mr-mapw"><svg class="mr-map" viewBox="-8 -8 1016 '+(S.H+16)+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true" onclick="mrMapTap(event)">'+
    C.regions.map(r=>'<path data-r="'+esc(r.id)+'" class="'+cls(r)+'" d="'+S.d(r)+'"/>').join('')+
    picks.map(id=>C.regions.find(r=>r.id===id)).filter(r=>r&&!on[r.id]&&!r.held).map(r=>'<path class="glow" d="'+S.d(r)+'"/>').join('')+'</svg></div>';
  const legend='<div class="mr-leg" aria-hidden="true"><span><i class="on"></i>'+esc(t('mapreg.picked'))+'</span><span><i class="have"></i>'+esc(t('mapreg.onPhone'))+'</span></div>';
  const box=on=>'<span class="chk" aria-hidden="true" aria-checked="'+!!on+'">'+(on?icon('check',16):'')+'</span>';
  const phone=mine.length?uiList(mine.map(r=>uiRow({raw:true,label:esc(mrName(r)),sub:esc(mrMb(r.bytes||0)),cls:'mr-row',
    end:'<button type="button" class="iconbtn plain" aria-label="'+uiAttr(t('mapreg.del',{name:mrName(r)}))+'" onclick="mrDel(\''+r.id+'\')">'+icon('trash',18)+'</button>'})),t('mapreg.phoneH')):'';
  const all=uiList(rest.map(r=>{const v=picks.indexOf(r.id)>=0;
    return r.held?uiRow({raw:true,cls:'mr-row mr-held',label:esc(mrName(r)),sub:esc(t('mapreg.held')),attr:'data-r="'+r.id+'"'}):
      uiRow({raw:true,cls:'mr-row'+(v?' mr-on':''),label:esc(mrName(r)),sub:esc(mrMb(r.bytes||0)),end:box(v),
        attr:'data-r="'+r.id+'" role="checkbox" aria-checked="'+v+'"',onclick:"mrTick('"+r.id+"')"})}),t('mapreg.allH',{n:rest.length}));
  const U=regUnion(C,picks.filter(id=>!on[id]),regHeld(on)), n=picks.filter(id=>!on[id]).length;
  const bar=M.job?uiProgress(M.job.all?M.job.done/M.job.all:-1,t('mapreg.getting',{done:M.job.done,all:M.job.all||'…'}),'mr-prog'):
    n?uiBtn(t('mapreg.get',{n:n,mb:mrMb(U.bytes)}),'mrGet(this)','primary'):'';
  return page(uiStack(map,legend,phone,all,'<p class="tiny muted">'+esc(t('mapreg.note'))+'</p>'),bar);
}
function mrCountry(c){if(!MR_LIST||MR_LIST.indexOf(c)<0||MAPREG&&MAPREG.job)return;viewSet('mapreg.cc',c);MAPREG=null;haptic('tap');render()}
/* The countries, searched by their name in the app's language or by their code; a pick goes back to the map. */
searchDef('mapreg',{
  placeholder:()=>t('mapreg.find'),title:()=>t('mapreg.find'),
  body:function(q){
    const qq=String(q||'').trim().toLowerCase(), L=(MR_LIST||[]).filter(c=>!qq||mrCountryName(c).toLowerCase().indexOf(qq)>=0||c.toLowerCase()===qq);
    if(!L.length)return'<p class="muted sm">'+esc(t('mapreg.noMatch'))+'</p>';
    return uiList(L.map(c=>uiRow({raw:true,label:'<span translate="no">'+esc(mrCountryName(c))+'</span>',onclick:"mrCountryPick('"+c+"')",
      end:c===mrCc()?'<span class="st-tick">'+icon('check',18)+'</span>':''})));
  }
});
function mrCountryPick(c){if(MAPREG&&MAPREG.job)return;viewSet('mapreg.cc',c);MAPREG=null;closeSearch()}
function mrTick(id){
  const M=MAPREG;if(!M||!M.C||M.job)return;
  const r=M.C.regions.find(x=>x.id===id);if(!r||r.held||(M.on||{})[id])return;
  const l=mrPicks(M.cc), i=l.indexOf(id);if(i>=0)l.splice(i,1);else l.push(id);
  viewSet('mapreg.pick.'+M.cc,l.join(','));haptic('tap');render();
}
function mrMapTap(ev){const p=ev.target&&ev.target.closest&&ev.target.closest('[data-r]');if(p)mrTick(p.getAttribute('data-r'))}
async function mrGet(btn){
  const M=MAPREG;if(!M||!M.C||M.job)return;
  const ids=mrPicks(M.cc).filter(id=>!(M.on||{})[id]);if(!ids.length)return;
  M.job={done:0,all:0};render();
  try{
    await regGet(M.cc,ids,(d,a)=>{M.job={done:d,all:a};if(!document.getElementById('mr-prog'))renderBg();else uiProgressSet('mr-prog',a?d/a:0)});
    viewSet('mapreg.pick.'+M.cc,'');toast(t('mapreg.done',{n:ids.length}),{kind:'ok'});haptic('ok');
  }catch(e){toast(t(e&&e.missing?'mapreg.notYet':'mapreg.failed'),{kind:'bad'})}
  if(MAPREG===M){M.job=null;M.on=await regOnPhone()}
  renderBg();
}
function mrDel(id){
  const M=MAPREG, r=M&&M.C&&M.C.regions.find(x=>x.id===id);if(!r||M.job)return;
  confirmSheet(t('mapreg.delQ',{name:mrName(r)}),t('mapreg.delT'),t('mapreg.delY'),function(){
    regDrop(id).then(async function(){if(MAPREG===M)M.on=await regOnPhone();toast(t('mapreg.deleted'),{kind:'ok'});renderBg()});
  });
}
/* Scrolled, the map is a strip pinned at the top; back at the top it is whole again. */
function mrScroll(){const w=document.getElementById('mr-mapw');if(w)w.classList.toggle('small',(window.scrollY||0)>60)}
window.addEventListener('scroll',mrScroll,{passive:true});
