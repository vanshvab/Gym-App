/* OVERHUMAN — a planned swim on the screen (domain/swim-play.js). The look is the picture play-6 Ivan said yes to on 28 Dec: at
   the wall there is one large button and one large time, read from the water without glasses; the rest runs by itself.
   Screen 'swsets': every series, and the load. The finish has its own large figures, corrected by a length or by typing. */

const swimPool=()=>{const n=+viewOf('swim.pool',25);return SWIM_POOLS.indexOf(n)>=0?n:25};
const swimTitle=k=>k==='pool'?t('swplay.pool',{n:swimPool()}):cardioName(k);
const swimLap=s=>s.s.dur.t==='lap';
const swimName=s=>swimLap(s)?t(CAL_STEP[s.s.k]||CAL_STEP.work)+(s.n>1?' × '+s.n:''):s.n>1?t('swplay.set',{n:s.n,len:plrLen(s.s)}):plrLen(s.s);
/* One word for a series: how hard a stretch of work is, else what it is for. */
const swimWord=(o,s)=>{if(swdShown(s.s))return swdLabel(s.s);const z=s.s.k==='work'?plrZone(s.s,o.load):0;return(z?t(PLR_E[z]):swimLap(s)?t('build.lap'):plrName(o.x,s.s)).toLowerCase()};
/* Every word and figure that changes while it runs, by the id it stands in. */
function swimWords(o,w){
  const f=o.flat[o.pos.i], open=o.pos.left==null;
  return{sw_l:t(o.r.tp?'cardio.paused':!w.rest?open?'swplay.swim':'swplay.swimIn':open?'swplay.restNow':'swplay.rest'),sw_t:fmtClock(!f||open?o.pos.sec:Math.ceil(o.pos.left))};
}
function viewSwim(r,o){
  const d=cardioDef(r.c.k), w=swimNow(o), a=swdAim(w.set.s,swdPlanOf(o.x))||plrAim(o,w.set.s), W=swimWords(o,w), n=w.set.n, wait=w.rest&&o.pos.left!=null, one=w.set.n===1, big=swimName(w.set), end=w.rest&&w.over;
  const at=end?t('swplay.end'):one?t(w.rest?'swplay.nextSet':'swplay.setNow',{i:w.k+1,n:w.sets.length}):t(w.rest?'swplay.next':'swplay.now',{i:w.rep,n:n});
  const g=/^(\S+)\s+(.*\/.*)$/.exec(a.v), l=w.last;
  return uiScreen({compact:true,title:swimTitle(d.k),right:r.tp?'':'<button type="button" class="iconbtn plain" id="cd_pause" aria-label="'+esc(t('cardio.pause'))+'" onclick="cardioTurn()">'+icon('pause',24)+'</button>',
    body:sportIn(d.fam,'<div class="k-stack plr swimp" data-i="'+o.pos.i+'" data-page="swim">'+
      '<div class="sw-h"><b class="sw-1'+(big.length>12?' xl':big.length>9?' long':'')+'">'+esc(big)+'</b><b class="sw-2">'+esc(swimWord(o,w.set))+'</b></div>'+
      '<div class="sw-p"><div class="sw-r'+(n>12?' many':'')+'" aria-hidden="true">'+w.set.at.map((x,i)=>'<i class="'+(x<o.pos.i?'d':i===w.rep-1?'c':'')+'"></i>').join('')+'</div>'+
        '<button type="button" class="sw-a" id="sw_all" aria-label="'+esc(t('swplay.sets'))+'" onclick="go(\'swsets\')"><b role="status">'+esc(at)+'</b><span>'+esc(w.all?t('swplay.of',{m:fmtNum(w.done),all:fmtNum(w.all)}):t('swplay.i',{i:w.k+1,n:w.sets.length}))+icon('fwd',18)+'</span></button></div>'+
      '<div class="sw-c"><div><span id="sw_l">'+esc(W.sw_l)+'</span>'+(wait?'<button type="button" class="iconbtn" id="sw_early" aria-label="'+esc(t('swplay.goNow'))+'" onclick="swimDone(true)">'+icon('step',22)+'</button>':'')+'</div><b class="num" id="sw_t" role="timer" aria-live="off">'+esc(W.sw_t)+'</b></div>'+
      '<div class="sw-2c"><div><span>'+esc(a.l||t('play.target'))+'</span><b>'+(g?esc(g[1])+' <small>'+esc(t('swplay.p100'))+'</small>':esc(a.v))+'</b></div>'+
        (l?'<div><span>'+esc(l.set.n>1?t('swplay.last',{i:l.rep}):t('swplay.lastSet'))+'</span><b class="num">'+esc(fmtClock(l.sec))+'</b></div>':'')+
        ((r.c.laps||[]).length?'<button type="button" class="iconbtn" id="sw_undo" aria-label="'+esc(t('swplay.undo'))+'" onclick="swimUndo()">'+icon('undo',22)+'</button>':'')+'</div>'+
      (g?'':'<p class="sm muted">'+esc(a.p)+'</p>')+'</div>'),
    bar:r.tp?cardioRunBar(r,d,true):'<button type="button" class="sw-b grow"'+sportAttr(d.fam)+' id="sw_done"'+(wait?' aria-disabled="true"':'')+' onclick="swimDone()">'+icon(w.rest&&!wait?'play':'check',44)+'<b>'+
      esc(t(w.rest&&!wait?'swplay.goNow':one?'swplay.tap1':'swplay.tap'))+'</b><span>'+esc(t(wait?'swplay.wait':w.rest?'swplay.goSub':'swplay.tapSub'))+'</span></button>'});
}
function swimDone(early){if(!swimTap(0,early))return;PLRT=null;haptic('success');render()}
function swimUndo(){if(!swimBack())return;PLRT=null;haptic('tap');render()}
/* Each quarter of a second: the time; another step has other words, and every box keeps its size. */
function swimDraw(o){
  if(document.querySelector('.plr').dataset.i!=o.pos.i){renderBg();return}
  const w=swimWords(o,{rest:swimRest(o.flat[o.pos.i].s)}); Object.keys(w).forEach(k=>brPut(k,w[k]));
}
/* ---------- every series ---------- */
function viewSwsets(){
  const o=plrNow(), r=o&&o.r; if(!o)return uiScreen({compact:true,title:t('swplay.sets'),body:''});
  const d=cardioDef(r.c.k), w=swimNow(o), sec=s=>s.dur.t==='lap'?t('build.lap'):s.dur.v<60?t('cal.sec',{n:s.dur.v}):fmtClock(s.dur.v);
  const step=(by,ic,l,on)=>'<button type="button" class="iconbtn" aria-label="'+esc(t(l))+'" onclick="plrLoadBy('+by+')"'+(on?'':' disabled')+'>'+icon(ic,20)+'</button>';
  return uiScreen({compact:true,title:t('swplay.sets'),body:sportIn(d.fam,'<div class="k-stack swsets">'+
      (w.all?'<div class="sw-dn"><b>'+esc(t('swplay.m',{n:fmtNum(w.done)}))+'</b> '+esc(t('swplay.of',{m:'',all:fmtNum(w.all)}).trim())+'</div><div class="sw-br"><i style="width:'+(w.done/w.all*100).toFixed(1)+'%"></i></div>':'')+
      '<div class="sw-l">'+w.sets.map(function(s,k){
        const st=o.pos.end||k<w.k||w.over?'d':k===w.k?'c':'';
        return'<div class="'+st+'"'+(st==='c'?' aria-current="step"':'')+'><div><b>'+esc(swimName(s)+' '+swimWord(o,s))+'</b><span>'+esc(s.rest?t('swplay.restOf',{t:sec(s.rest)}):(swdAim(s.s,swdPlanOf(o.x))||plrAim(o,s.s)).v)+'</span></div>'+
          (st==='d'?icon('check',26):st==='c'&&s.n>1?'<em>'+esc(t('swplay.i',{i:w.rep-1,n:s.n}))+'</em>':'')+'</div>'}).join('')+'</div>'+
      (plrLoads(o.flat)?'<div class="plr-l"><span>'+esc(t('play.load'))+'</span>'+step(-1,'minus','play.less',o.load>PLR.LO)+'<b aria-live="polite">'+o.load+' %</b>'+step(1,'plus','play.more',o.load<PLR.HI)+'</div>':'')+'</div>'),
    bar:'<button type="button" class="k-btn primary grow cd-go sw-back"'+sportAttr(d.fam)+' id="sw_back" onclick="navBack()">'+esc(t('swplay.back'))+'</button>'});
}
/* ---------- the finish ---------- */
/* Metres and time large, each a length or a few seconds more or less, and typed on a tap. */
const SWIM_SEC=10, swimStep=k=>k==='pool'?swimPool():50;
const swimMetres=r=>{const s=swimSum(r);return s&&s.m||0};
function swimFin(r){
  const k=r.c.k, sq=(by,ic,l,fn)=>'<button type="button" class="iconbtn" aria-label="'+esc(t(l))+'" onclick="'+fn+'('+by+')">'+icon(ic,26)+'</button>', s=swimSum(r), m=trnMeans(r);
  return'<div class="sw-f"><label for="sr_dist" id="sw_len">'+esc(t('swplay.dist'))+'</label><div>'+sq(-1,'minus','swplay.less','swimDistBy')+
      '<span class="sw-in"><input id="sr_dist" class="num" inputmode="numeric" autocomplete="off" placeholder="0" value="'+(s&&s.m||(m.km?Math.round(m.km*1000):''))+'" oninput="uiDirty(this);cardioCalc()"><small>'+esc(t('ptile.u_m'))+'</small></span>'+sq(1,'plus','swplay.more','swimDistBy')+'</div></div>'+
    '<div class="sw-f"><span>'+esc(t('swplay.time'))+'</span><div>'+sq(-1,'minus','swplay.tless','swimTimeBy')+
      '<button type="button" class="num" id="cd_minedit" aria-label="'+esc(t('cardio.timeEdit'))+'" onclick="cardioMinOpen()"><span id="cd_time"></span></button>'+sq(1,'plus','swplay.tmore','swimTimeBy')+'</div></div>'+uiHidden('sr_adj','')+
    (k==='pool'?'<div class="k-group"><div class="k-sec">'+esc(t('swplay.len'))+'</div>'+swimPoolSeg()+'</div>':'')+
    '<div class="sw-2c"><div><span id="sw_pl"></span><b><span class="num" id="sw_pace"></span> <small>'+esc(t('swplay.p100'))+'</small></b></div>'+(s&&s.sec?'<div><span>'+esc(t('swplay.water'))+'</span><b class="num" id="sw_water"></b></div>':'')+'</div>'+
    (m.hr?'':'<p class="sm muted">'+esc(t('swplay.watch'))+'</p>');
}
const swimPoolSeg=()=>'<div class="sw-sg" role="group" aria-label="'+esc(t('swplay.len'))+'">'+SWIM_POOLS.map(n=>'<button type="button" data-pool="'+n+'" aria-pressed="'+(n===swimPool())+'" onclick="swimPoolSet('+n+')">'+esc(t('swplay.m',{n:n}))+'</button>').join('')+'</div>';
/* At the finish the form keeps what is typed: only the words that follow the length change. */
function swimPoolSet(n){
  viewSet('swim.pool',n); haptic('tap'); if(!document.querySelector('.cd-done')){render();return}
  document.querySelectorAll('.sw-sg button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.pool===n)); cardioCalc();
}
function swimPut(id,v){const f=document.getElementById(id);f.value=v||'';uiDirty(f);if(typeof uiFormKeep==='function')uiFormKeep();haptic('tap');cardioCalc()}
function swimDistBy(by){const s=swimStep(smoRun().c.k),m=cardioNum('sr_dist')+by*s;swimPut('sr_dist',Math.max(0,by>0?Math.floor(m/s+1e-9)*s:Math.ceil(m/s-1e-9)*s))}
function swimTimeBy(by){const f=cardioTyped(cardioDef(smoRun().c.k));if(f.sec+by*SWIM_SEC<SWIM_SEC)return;swimPut('sr_adj',(+$('#sr_adj').value||0)+by*SWIM_SEC)}
/* What follows from the metres and the time. In the water the time is the plan's repeats; what was corrected in it is water too. */
function swimCalc(r,f){
  const s=swimSum(r), m=Math.round(f.dist*1000), sec=s&&s.sec?Math.max(0,s.sec+f.sec-cardioSec(r)):f.sec, put=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v};
  put('sw_len',r.c.k==='pool'&&m?t('swplay.lens',{n:Math.round(m/swimPool())}):t('swplay.dist'));
  put('sw_pl',t(s&&s.sec?'swplay.paceIn':'swplay.pace')); put('sw_pace',m&&sec?fmtClock(sec/m*100):'—'); put('sw_water',fmtClock(sec));
}
