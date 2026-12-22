/* OVERHUMAN — soreness on the home screen (domain/soreness.js)

   The day card says how the muscles of the day are, never as a barrier: starting without answering changes nothing.
   A tap on that line opens this short check (Ivan, 22 Dec: «Коли ти натискаєш, ти можеш оцінити, болить чи не
   болить»): the day's muscles first, each no / a bit / strongly, "All good" in one tap, "Another muscle" for the rest.
   Pain in a joint is not soreness and has its own quiet way in. */

let SOREDRAFT=null;   /* {muscle: 'bit'|'strong'} while the popup is open (stored as 1 / 2) */
let SOREDAY=[];       /* the muscles of the recommended day: asked first */
let SOREALL=false;    /* "Another muscle" opened: every muscle is offered */

/* The plan day the home screen asks for: the recommended one. */
function soreDay(){
  const m=ST.mesos.find(x=>x.active); if(!m)return null;
  const w=mesoWeek(m), d=weekRecDay(m,w).day;
  return d>=0?{m,w,d}:null;
}
/* "All good": every muscle of the recommended day fresh (soreCheck ok). */
function soreOk(){const D=soreDay();if(D)soreAllGood(D.m,D.w,D.d);SOREDRAFT=null;closeSheet();render()}

function soreSheet(fresh){
  if(fresh||!SOREDRAFT){
    SOREDRAFT={};SOREALL=false;
    soreRecent().concat(soreStrongNow()).forEach(k=>{const s=soreNow(k);if(s&&s.level>0)SOREDRAFT[k]=s.level===2?'strong':'bit'});
    const D=soreDay();SOREDAY=D?dayMuscles(D.m,D.d):[];
  }
  const list=SOREALL?[].concat.apply([],MUS_GROUPS.map(G=>G.mus)):SOREDAY.concat(Object.keys(SOREDRAFT),soreRecent()).filter((k,i,a)=>a.indexOf(k)===i);
  const row=k=>'<div class="sorepick" data-m="'+k+'"><span class="sm">'+esc(mn(k))+'</span>'+
    uiChips([[k+':no',t('sore.no')],[k+':bit',t('sore.bit')],[k+':strong',t('sore.strong')]],k+':'+(SOREDRAFT[k]||'no'),'sorePick')+'</div>';
  sheet('<h3>'+esc(t('sore.whereTitle'))+'</h3><p class="tiny dim">'+esc(t('sore.whereHint'))+'</p>'+
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('sore.ok'),'soreOk()','',' id="sore_ok"')+'</div>'+
    '<div class="k-stack" id="sorelist" style="margin-top:12px">'+list.map(row).join('')+'</div>'+
    '<div class="k-stack" style="margin-top:14px">'+
      (SOREALL?'':uiBtn(t('sore.other'),'soreAll()','ghost',' id="sore_other"'))+
      uiBtn(t('sore.done'),'soreDone()','primary',' id="sore_done"')+
      uiBtn(t('sore.pain'),'painSheet()','ghost',' id="sore_pain"')+'</div>');
}
function soreAll(){SOREALL=true;soreSheet()}
/* no, a bit, strongly; the same chip again is a no */
function sorePick(v){
  const p=String(v).split(':'), k=p[0], how=p[1];
  if(how==='no'||SOREDRAFT[k]===how)delete SOREDRAFT[k]; else SOREDRAFT[k]=how;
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
