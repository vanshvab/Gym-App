/* OVERHUMAN — soreness on the home screen (domain/soreness.js)

   One line in the day card, never a barrier: it shows only when the
   recommended day holds a muscle still inside its recovery window, and
   starting without answering changes nothing. "All good" is one tap. "Still
   sore" opens a short choice in the same popup — the muscles trained in the
   last 3 days, each "a bit" or "strongly", and "Another muscle" for the rest.
   Pain in a joint is not soreness and has its own quiet way in. */

let SOREDRAFT=null;   /* {muscle: 'bit'|'strong'} while the popup is open (stored as 1 / 2) */
let SOREALL=false;    /* "Another muscle" opened: every muscle is offered */

function soreBlock(m,w,rec){
  const ask=rec>=0?soreAskFor(m,rec):[], recent=soreRecent();
  const said=recent.concat(soreStrongNow()).filter((k,i,a)=>a.indexOf(k)===i).map(k=>[k,soreNow(k)]).filter(x=>x[1]);
  const r=weekRecDay(m,w);
  let h='';
  /* Why this day and not the next in order — one line. */
  /* When cardio alone moved it, the line above Start says so with its figures (ready-hint.js). */
  const legs=typeof legsWhy==='function'?legsWhy(m,w):null;
  if(r.passed>=0&&r.because.length&&!(legs&&legs.only))h+='<p class="tiny dim" id="recwhy">'+esc(t(r.sore?'sore.becauseSore':'sore.because',
    {mus:r.because.map(mn).join(', '),day:dayBare(m.days[r.day].name)}))+'</p>';
  if(said.length){
    const sore=said.filter(x=>x[1].level>0);
    h+='<div id="sorechk">'+uiRow({label:sore.length?t('sore.saidSore'):t('sore.saidOk'),
      sub:sore.map(x=>mn(x[0])+' — '+(x[1].level===2?t('sore.strong'):t('sore.bit'))).join(', '),
      value:t('sore.change'),onclick:'soreSheet(1)'})+'</div>';
  }else if(ask.length){
    h+='<div class="sorechk" id="sorechk"><span class="sm">'+esc(t('sore.ask'))+'</span>'+
      '<div class="row">'+uiBtn(t('sore.ok'),'soreOk()','',' id="sore_ok"')+uiBtn(t('sore.still'),'soreSheet(1)','',' id="sore_no"')+'</div></div>';
  }
  const all=openDaysAllSore(m,w);
  if(all.length)h+='<p class="tiny warnline" id="soreadvice">'+esc(t('sore.allSore',{list:all.map(mn).join(', ')}))+'</p>';
  return h;
}
/* The plan day the home screen asks for: the recommended one. */
function soreDay(){
  const m=ST.mesos.find(x=>x.active); if(!m)return null;
  const w=mesoWeek(m), d=weekRecDay(m,w).day;
  return d>=0?{m,w,d}:null;
}
/* "All good": every muscle of the recommended day fresh (soreCheck ok). */
function soreOk(){const D=soreDay();if(D)soreAllGood(D.m,D.w,D.d);render()}

function soreSheet(fresh){
  if(fresh||!SOREDRAFT){
    SOREDRAFT={};SOREALL=false;
    soreRecent().concat(soreStrongNow()).forEach(k=>{const s=soreNow(k);if(s&&s.level>0)SOREDRAFT[k]=s.level===2?'strong':'bit'});
  }
  const list=SOREALL?[].concat.apply([],MUS_GROUPS.map(G=>G.mus)):soreRecent().concat(Object.keys(SOREDRAFT)).filter((k,i,a)=>a.indexOf(k)===i);
  const row=k=>'<div class="sorepick" data-m="'+k+'"><span class="sm">'+esc(mn(k))+'</span>'+
    uiChips([[k+':bit',t('sore.bit')],[k+':strong',t('sore.strong')]],SOREDRAFT[k]?k+':'+SOREDRAFT[k]:null,'sorePick')+'</div>';
  sheet('<h3>'+esc(t('sore.whereTitle'))+'</h3><p class="tiny dim">'+esc(t('sore.whereHint'))+'</p>'+
    '<div class="k-stack" id="sorelist" style="margin-top:12px">'+list.map(row).join('')+'</div>'+
    '<div class="k-stack" style="margin-top:14px">'+
      (SOREALL?'':uiBtn(t('sore.other'),'soreAll()','ghost',' id="sore_other"'))+
      uiBtn(t('sore.done'),'soreDone()','primary',' id="sore_done"')+
      uiBtn(t('sore.pain'),'painSheet()','ghost',' id="sore_pain"')+'</div>');
}
function soreAll(){SOREALL=true;soreSheet()}
/* a bit <-> strongly; the same chip again clears the muscle */
function sorePick(v){
  const p=String(v).split(':'), k=p[0], how=p[1];
  if(SOREDRAFT[k]===how)delete SOREDRAFT[k]; else SOREDRAFT[k]=how;
  soreSheet();
}
/* One answer for the recommended day: the muscles marked, and every muscle
   that was sore earlier today and is unmarked now taken off. */
function soreDone(){
  const D=soreDay(), ch={};
  Object.keys(SOREDRAFT||{}).forEach(k=>{ch[k]=SOREDRAFT[k]==='strong'?2:1});
  soreRecent().concat(soreStrongNow()).forEach(k=>{const s=soreNow(k);if(ch[k]==null&&s&&s.level>0)ch[k]=0});
  SOREDRAFT=null;
  if(D){if(Object.keys(ch).some(k=>ch[k]>0))soreAnswer(D.m,D.w,D.d,ch);else soreAllGood(D.m,D.w,D.d)}
  closeSheet();render();
}

/* Pain is not soreness: it goes to the injury record (domain/avoid.js), which
   marks the exercises that load the place, offers the existing swap and holds
   their weight. One sentence about a doctor; no diagnosis. */
function painSheet(){
  sheet('<h3>'+esc(t('pain.title'))+'</h3><p class="tiny dim">'+esc(t('pain.hint'))+'</p>'+
    '<div id="painareas" style="margin-top:12px">'+uiChips(Object.keys(INJURY_AREAS).map(k=>[k,INJURY_AREAS[k].n]),injuries().map(x=>x.area),'painAdd')+'</div>'+
    '<p class="tiny warnline" style="margin-top:12px">'+esc(t('pain.doctor'))+'</p>'+
    '<div class="k-stack" style="margin-top:14px">'+uiBtn(t('sore.done'),'closeSheet();render()','primary',' id="pain_done"')+'</div>');
}
function painAdd(k){
  if(!INJURY_AREAS[k])return;
  if(!injuries().some(x=>x.area===k)){injuriesEdit().push({area:k,how:'tweak',since:today(),off:[]});save();toast(t('pain.saved',{area:tr(INJURY_AREAS[k].n)}))}
  painSheet();
}
