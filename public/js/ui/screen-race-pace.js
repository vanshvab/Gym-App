/* OVERHUMAN — the pace of a race over its climbs (domain/race-pace.js), reached from the race's own page on the calendar.
     racePace   {id}   the race: its course and goal, the climbs and what to hold on each, how it is counted
     racePaceKm {id}   every kilometre (every 5 km on a bike): the pace or power, the clock at its end, up and down */

const rpcX=q=>{const x=calGet(String((q||{}).id||''));return x&&x.kind==='race'&&(x.sport==='run'||x.sport==='bike')?x:null};
const rpcKm=v=>fmtNum(Math.round(v*10)/10);
const rpcClock=s=>{s=Math.round(s);const h=Math.floor(s/3600), m=Math.floor(s%3600/60), r=s%60;return h?h+':'+String(m).padStart(2,'0')+':'+String(r).padStart(2,'0'):m+':'+String(r).padStart(2,'0')};
const rpcPace=s=>t('rpace.paceV',{p:fmtDur(s)});
/* The row on the race's page (ui/screen-cal.js): opens the plan. */
function rpcRow(x){
  if(!x||x.kind!=='race'||(x.sport!=='run'&&x.sport!=='bike'))return'';
  const c=rpCourseOf(x);
  return uiList([uiRow({raw:true,pic:uiPic('plHill'),label:esc(t('rpace.row')),sub:esc(c?t('rpace.course',{km:rpcKm(c.km),up:fmtNum(c.up),down:fmtNum(c.down)}):t(x.sport==='bike'?'rpace.rowSub_bike':'rpace.rowSub')),chev:true,onclick:"go('racePace',{id:"+calArg(x.id)+"})"})]);
}

/* The height of the course: one filled line in the sport's colour, the climbs darker. */
function rpcProfile(c,plan){
  const W=340,H=96,top=8, lo=Math.min(...c.alt), hi=Math.max(...c.alt), span=Math.max(hi-lo,20), n=c.alt.length-1;
  const X=i=>((i===n?c.km:i*c.step)/c.km*W).toFixed(1), Y=v=>(top+(H-top)*(1-(v-lo)/span)).toFixed(1);
  const line=c.alt.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v)).join(''), area=line+'L'+W+' '+H+'L0 '+H+'Z';
  const climbs=(plan&&plan.climbs||[]).map(x=>'<path d="'+c.alt.slice(x.i,x.j+2).map((v,k)=>(k?'L':'M')+X(x.i+k)+' '+Y(v)).join('')+'L'+X(x.j+1)+' '+H+'L'+X(x.i)+' '+H+'Z" fill="var(--sport)" opacity=".5"/>').join('');
  return'<svg class="spl-svg" viewBox="0 0 '+W+' '+(H+22)+'" role="img" aria-label="'+esc(t('rpace.aria',{km:rpcKm(c.km),lo:fmtNum(Math.round(lo)),hi:fmtNum(Math.round(hi))}))+'">'+
    '<path d="'+area+'" fill="var(--sport)" opacity=".22"/>'+climbs+'<path d="'+line+'" fill="none" stroke="var(--sport)" stroke-width="2" stroke-linejoin="round"/>'+
    '<text x="0" y="'+(H+18)+'">'+esc(t('rpace.kmAt',{n:0}))+'</text><text x="'+W+'" y="'+(H+18)+'" text-anchor="end">'+esc(t('rpace.kmAt',{n:rpcKm(c.km)}))+'</text>'+
    '<text x="'+W+'" y="'+(top+4)+'" text-anchor="end">'+esc(t('rpace.m',{n:fmtNum(Math.round(hi))}))+'</text></svg>';
}
const rpcGoalSub=g=>!g?'':g.src==='own'?t('rpace.src_own'):g.src==='plan'?t('rpace.src_plan'):g.src==='runs'?t('rpace.src_runs',{t:rpcClock(g.flatSec)}):t('rpace.src_ftp');

function viewRacePace(q){
  const x=rpcX(q); if(!x)return uiScreen({title:t('rpace.title'),body:'<div class="card"><p class="sm muted">'+esc(t('cal.gone'))+'</p></div>'});
  const c=rpCourseOf(x), P=rpPlan(x), bike=x.sport==='bike', id=calArg(x.id), blocks=[];
  /* the course */
  if(!c){
    blocks.push('<div class="card"><h3>'+esc(t('rpace.noT'))+'</h3><p class="sm muted">'+esc(t('rpace.noP'))+'</p></div>');
    blocks.push(uiBtn(t('rpace.add'),'rpcFile('+id+')','primary'));
    return uiScreen({title:t('rpace.title'),body:sportIn(x.sport,uiBlocks(blocks))});
  }
  const off=x.dist>0&&Math.abs(x.dist/c.km-1)>RP.FIT;
  blocks.push('<div class="card"><div class="spl-hd"><h3 translate="no">'+esc(calName(x))+'</h3><span>'+esc(calDate(x.date,1))+'</span></div>'+rpcProfile(c,P.need?null:P)+
    '<p class="sm muted">'+esc(t('rpace.course',{km:rpcKm(c.km),up:fmtNum(c.up),down:fmtNum(c.down)}))+(off?'<br>'+esc(t('rpace.fileKm',{a:rpcKm(c.km),b:rpcKm(x.dist)})):'')+'</p></div>');
  /* the goal and the one choice */
  const G=P.goal||rpGoal(x);
  const goalRow=uiRow({raw:true,pic:uiPic('target'),label:esc(t('rpace.goal')),sub:esc(G&&G.sec>0?rpcGoalSub(G):G?rpcGoalSub(G):t('rpace.goalNone')),value:G&&G.sec>0?rpcClock(G.sec):'',chev:true,onclick:'rpcGoalOpen('+id+')'});
  blocks.push(uiList([goalRow]));
  const pace=x.pace||{};
  blocks.push('<div class="k-group"><div class="k-sec">'+esc(t(bike?'rpace.posT':'rpace.splitT'))+'</div>'+
    (bike?uiChips([['hoods',t('rpace.hoods')],['drops',t('rpace.drops')]],pace.pos==='drops'?'drops':'hoods','rpcPos'):uiChips([['even',t('rpace.even')],['neg',t('rpace.neg')]],pace.split==='neg'?'neg':'even','rpcSplit'))+'</div>');
  if(P.need){
    blocks.push('<div class="card"><p class="sm muted">'+esc(t(P.need==='weight'?'rpace.needKg':bike?'rpace.needGoal_bike':'rpace.needGoal'))+'</p></div>');
  }else{
    const ks=P.kms.filter(k=>k.km>=(bike?2.5:.5));
    const slow=ks.reduce((a,k)=>k.pace>a.pace?k:a,ks[0]), fast=ks.reduce((a,k)=>k.pace<a.pace?k:a,ks[0]);
    blocks.push(uiTiles(bike?[
      {label:t('rpace.tTime'),value:rpcClock(P.sec),sub:t('rpace.tTimeSub',{kmh:fmtNum(P.kmh)})},
      {label:t('rpace.tW'),value:t('rpace.wV',{n:fmtNum(P.w)}),sub:P.ftp?t('rpace.tWSub',{p:fmtNum(Math.round(P.w/P.ftp*100))}):''}
    ]:[
      {label:t('rpace.tFlat'),value:rpcPace(P.flat),sub:t('rpace.tFlatSub')},
      {label:t('rpace.tTime'),value:rpcClock(P.sec),sub:''},
      {label:t('rpace.tSlow'),value:rpcPace(slow.pace),sub:t('rpace.kmN',{n:slow.n})},
      {label:t('rpace.tFast'),value:rpcPace(fast.pace),sub:t('rpace.kmN',{n:fast.n})}
    ]));
    if(P.climbs.length)blocks.push(uiList(P.climbs.map((y,i)=>uiRow({raw:true,label:esc(t('rpace.climb',{n:i+1,a:rpcKm(y.from),b:rpcKm(y.to)})),
      sub:esc(t('rpace.climbSub',{km:rpcKm(y.km),g:fmtNum(y.grade),up:fmtNum(y.gain)})+(bike?' · '+t('rpace.kmhV',{n:fmtNum(y.kmh)}):'')),
      value:bike?t('rpace.wV',{n:fmtNum(y.w)}):y.walk?t('rpace.walk'):rpcPace(y.pace)})),t('rpace.climbsT')));
    blocks.push(uiList([uiRow({raw:true,pic:uiPic('plLap'),label:esc(t(bike?'rpace.all_bike':'rpace.all')),chev:true,onclick:"go('racePaceKm',{id:"+id+"})"}),
      uiRow({raw:true,pic:uiPic('note'),label:esc(t('rpace.how')),chev:true,onclick:"rpcHow('"+x.sport+"')"})]));
  }
  blocks.push(uiList([uiRow({raw:true,pic:uiPic('upload'),label:esc(t('rpace.replace')),onclick:'rpcFile('+id+')'}),
    uiRow({raw:true,pic:uiPic('trash'),label:esc(t('rpace.del')),onclick:'rpcDel('+id+')'})]));
  return uiScreen({title:t('rpace.title'),body:sportIn(x.sport,uiBlocks(blocks))});
}

function viewRacePaceKm(q){
  const x=rpcX(q), P=x?rpPlan(x):null; if(!x||!P||P.need)return uiScreen({title:t('rpace.all'),body:'<div class="card"><p class="sm muted">'+esc(t('cal.gone'))+'</p></div>'});
  const bike=x.sport==='bike';
  const rows=P.kms.map(k=>uiRow({raw:true,label:esc(bike||k.km<.95?t('rpace.kmAB',{a:rpcKm(k.from),b:rpcKm(k.from+k.km)}):t('rpace.kmN',{n:k.n})),
    sub:esc(t('rpace.kmSub',{t:rpcClock(k.at),up:fmtNum(k.up),down:fmtNum(k.down)})),value:bike?t('rpace.wV',{n:fmtNum(k.w)})+' · '+t('rpace.kmhV',{n:fmtNum(k.kmh)}):k.walk?t('rpace.walk'):rpcPace(k.pace)}));
  return uiScreen({title:t(bike?'rpace.all_bike':'rpace.all'),body:sportIn(x.sport,uiList(rows))});
}

/* ---------- what is decided here: the course, the goal, the one choice ---------- */
function rpcFile(id){
  const i=document.createElement('input');i.type='file';i.accept='.gpx,.tcx,application/gpx+xml,application/xml,text/xml';i.hidden=true;
  i.onchange=function(){
    const f=i.files&&i.files[0]; i.remove(); if(!f)return;
    f.text().then(function(text){
      if(!trackKind(text)){toast(t('rpace.badKind'),{kind:'warn'});return}
      const c=rpCourseRead(text,f.name.replace(/\.[^.]+$/,''));
      if(!c){toast(t('rpace.bad'),{kind:'warn'});return}
      calSet(id,{course:c});haptic('ok');renderBg();toast(t('rpace.added'),{kind:'ok'});
    },function(){toast(t('rpace.bad'),{kind:'warn'})});
  };
  document.body.appendChild(i);i.click();
}
function rpcDel(id){confirmSheet(t('rpace.delQ'),t('rpace.delB'),t('rpace.delOk'),function(){calSet(id,{course:null});closeSheet();render();toast(t('rpace.removed'),{kind:'ok'})})}
const rpcPaceSet=(id,patch)=>{const x=calGet(id);if(!x)return;calSet(id,{pace:Object.assign({sec:0,split:'even',pos:'hoods'},x.pace||{},patch)})};
function rpcSplit(v){const x=rpcX(NAV[NAV.length-1].params);if(!x||(x.pace||{}).split===v||!((x.pace||{}).split)&&v==='even')return;rpcPaceSet(x.id,{split:v==='neg'?'neg':'even'});haptic('tap');render()}
function rpcPos(v){const x=rpcX(NAV[NAV.length-1].params);if(!x||(x.pace||{}).pos===v||!((x.pace||{}).pos)&&v==='hoods')return;rpcPaceSet(x.id,{pos:v==='drops'?'drops':'hoods'});haptic('tap');render()}
/* The goal on three wheels: hours, minutes, seconds; Save once it moved. */
const RPC_H=Array.from({length:24},(_,i)=>i), RPC_M=Array.from({length:60},(_,i)=>i);
let RPC_GOAL=null;
function rpcGoalOpen(id){
  const x=calGet(id); if(!x)return;
  const g=rpGoal(x), s=g&&g.sec>0?Math.round(g.sec):x.sport==='bike'?3*3600:3600;
  RPC_GOAL={id:id,was:s,h:Math.floor(s/3600),m:Math.floor(s%3600/60),s:s%60};
  const pad=v=>String(v).padStart(2,'0');
  sheet('<h3>'+esc(t('rpace.goal'))+'</h3><div class="pewheel"><div class="whband"></div>'+wheelHtml('rpc_h',RPC_H,RPC_GOAL.h)+'<span class="whsep">:</span>'+
    wheelHtml('rpc_m',RPC_M,RPC_GOAL.m,pad)+'<span class="whsep">:</span>'+wheelHtml('rpc_s',RPC_M,RPC_GOAL.s,pad)+'</div>'+
    '<div id="rpc_save" hidden>'+uiBtn(t('rpace.save'),'rpcGoalSave()','primary')+'</div>'+
    (x.pace&&x.pace.sec>0?uiBtn(t('rpace.goalBack'),'rpcGoalBack()','ghost'):''));
  const moved=()=>{const b=document.getElementById('rpc_save');if(b)b.hidden=RPC_GOAL.h*3600+RPC_GOAL.m*60+RPC_GOAL.s===RPC_GOAL.was};
  wheelBind('rpc_h',i=>{RPC_GOAL.h=RPC_H[i];moved()});wheelBind('rpc_m',i=>{RPC_GOAL.m=i;moved()});wheelBind('rpc_s',i=>{RPC_GOAL.s=i;moved()});
}
function rpcGoalSave(){
  const g=RPC_GOAL, s=g?g.h*3600+g.m*60+g.s:0; if(!g||!(s>0))return;
  rpcPaceSet(g.id,{sec:s});closeSheet();haptic('ok');render();
}
function rpcGoalBack(){const g=RPC_GOAL;if(!g)return;rpcPaceSet(g.id,{sec:0});closeSheet();render()}
function rpcHow(sp){
  const k=sp==='bike'?['rpace.howBike1','rpace.howBike2','rpace.howHeat']:['rpace.howRun1','rpace.howRun2','rpace.howWalk','rpace.howHeat'];
  sheet('<h3>'+esc(t('rpace.how'))+'</h3>'+k.map(x=>'<p class="sm">'+esc(t(x))+'</p>').join(''));
}
