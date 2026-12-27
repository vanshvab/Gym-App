/* OVERHUMAN — the lighter-day offer in the logger (domain/night.js decides; this draws and records).
   An offer, never automatic: shown before the first working set is ticked, only when the
   lifter's own history proves a short night costs them; the choice is kept on the workout
   (draft.night, a value with its time) and travels into the saved session as its tag.
   Undo puts the plan's targets back. Text by key: data/strings/night.js. */
function nightOfferHTML(d,m){
  if(!d)return'';
  if(d.night&&d.night.k==='light')return'<div class="logsub lognight" data-k="night-on"><span class="tiny">'+esc(t('night.on'))+'</span>'+
    '<button class="link tiny" onclick="nightUndo()">'+esc(t('night.undo'))+'</button></div>';
  if(d.night||d.easy)return'';
  if(d.entries.some(en=>en.sets.some(s=>s.done&&!s.warm)))return'';
  const o=nightOffer(d.date,Date.now(),!!(m&&isDeload(m,d.week)));
  if(!o)return'';
  const n=o.night, hm=v=>t('ready.hm',{h:Math.floor(v/60),m:String(Math.round(v%60)).padStart(2,'0')});
  const lines=[t('night.sleep',{h:hm(n.sleep.v),usual:hm(n.sleep.median)})];
  if(n.hrv&&n.hrv.low)lines.push(t('night.hrv',{v:n.hrv.v,pct:n.hrv.pct,mean:n.hrv.mean}));
  if(n.rhr&&n.rhr.high)lines.push(t('night.rhr',{v:n.rhr.v,mean:n.rhr.mean}));
  lines.push(t('night.proof',{pct:Math.round(o.proof.drop*100),n:o.proof.n}));
  if(o.soft)lines.push(t('night.soft'));
  return'<div class="card lognight" data-k="night-offer"><b class="sm">'+esc(o.run>1?t('night.titleRun',{n:o.run}):t('night.title'))+'</b>'+
    lines.map(l=>'<p class="tiny dim" style="margin:4px 0 0">'+esc(l)+'</p>').join('')+
    '<p class="sm" style="margin:10px 0 0">'+esc(t('night.ask'))+'</p>'+
    '<div class="row" style="margin-top:10px"><button class="btn grow primary" data-k="night-light" onclick="nightTake(\'light\')">'+esc(t('night.light'))+'</button>'+
    '<button class="btn grow" data-k="night-plan" onclick="nightTake(\'plan\')">'+esc(t('night.plan'))+'</button></div></div>';
}
function nightTake(k){
  const d=ST.draft;if(!d)return;
  const n=nightOf(d.date), p=nightProof(d.date);
  d.night={k,at:stampAt(),sleep:n.ok?n.sleep.v:null,hrv:n.hrv?n.hrv.v:null,rhr:n.rhr?n.rhr.v:null,drop:p.drop};
  if(k==='light')d.entries.forEach(en=>{
    if(en.rec||!en.tgt)return;
    const a=nightLighter(en.exId,en.tgt);
    if(a!==en.tgt){en.tgtPlan=Object.assign({},en.tgt);en.tgt=a}
  });
  haptic('tap');save();render();
}
function nightUndo(){
  const d=ST.draft;if(!d||!d.night)return;
  d.entries.forEach(en=>{if(en.tgtPlan){en.tgt=en.tgtPlan;en.tgtPlan=null}});
  d.night=Object.assign({},d.night,{k:'plan',at:stampAt()});
  save();render();
}
