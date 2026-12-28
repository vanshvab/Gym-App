/* OVERHUMAN — soreness on the home screen (domain/soreness.js)

   The day card says how the muscles of the day are, never as a barrier: starting without answering changes nothing.
   A tap on that line opens this short check (Ivan, 22 Dec: «Коли ти натискаєш, ти можеш оцінити, болить чи не
   болить»): the day's muscles first, each a scale from no to strongly, "All good" in one tap, "Another muscle" for the rest.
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
  sheet('<h3>'+esc(t('sore.whereTitle'))+'</h3><p class="sm dim sorehint">'+esc(t('sore.whereHint'))+'</p>'+
    '<div class="sorelist" id="sorelist">'+list.map(soreRow).join('')+'</div>'+
    '<div class="soremore">'+(SOREALL?'':'<button type="button" id="sore_other" onclick="soreAll()">'+icon('plus',18)+'<span>'+esc(t('sore.other'))+'</span></button>')+
      '<button type="button" id="sore_pain" onclick="painSheet()">'+uiInfoGlyph()+'<span>'+esc(t('sore.pain'))+'</span>'+icon('fwd',14)+'</button></div>'+
    '<div class="soreact">'+uiBtn(t('sore.ok'),'soreOk()','',' id="sore_ok"')+uiBtn(t('sore.done'),'soreDone()','primary',' id="sore_done"')+'</div>');
}
/* One muscle: where it is, its name, the answer in words, and the same scale as in the workout and after it (kit uiStep;
   Ivan, 22 Dec: «має бути оцей слайдер, там, де ти тянеш повзунок»). */
const SORE_HOW=['no','bit','strong'], SORE_HOW_T=()=>[t('sore.no'),t('sore.bit'),t('sore.strong')];
function soreRow(k){
  const c=Math.max(0,SORE_HOW.indexOf(SOREDRAFT[k])), w=SORE_HOW_T();
  return'<div class="fbk-q sorerow" data-m="'+k+'">'+exPic({pri:[k],sec:[]},44,{fig:1,place:'feedback'})+
    '<div class="fbk-ql"><b>'+esc(mn(k))+'</b><span class="fbk-ans" data-tone="'+uiStepTone('hurt',c)+'">'+esc(w[c])+'</span></div>'+
    uiStep({steps:w,ramp:'hurt',cur:c,fn:'sorePick',arg:k,id:'sorehow-'+k,label:mn(k)+' · '+t('sore.rowAsk'),none:t('sore.none')})+'</div>';
}
function soreAll(){SOREALL=true;soreSheet()}
/* The scale moved: only the draft and the scale itself change, the sheet stays as it is under the finger. */
function sorePick(i,el,k){
  if(!SOREDRAFT)return;
  if(+i)SOREDRAFT[k]=SORE_HOW[+i];else delete SOREDRAFT[k];
  el.setAttribute('data-cur',i);el.setAttribute('aria-valuenow',i);el.setAttribute('aria-valuetext',SORE_HOW_T()[+i]);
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
    '<div id="painareas" style="margin-top:12px">'+uiChips(Object.keys(INJURY_AREAS).map(k=>[k,INJURY_AREAS[k].n]),injuries().filter(x=>x.how!=='move').map(x=>x.area),'painAdd')+'</div>'+
    '<p class="tiny warnline" style="margin-top:12px">'+esc(t('pain.doctor'))+'</p>'+
    (injuries().some(x=>x.how!=='move')?'<div style="margin-top:12px">'+docRow(true)+'</div>':'')+   // after the answer: a place is marked
    '<div class="k-stack" style="margin-top:14px">'+uiBtn(t('sore.done'),'closeSheet();render()','primary',' id="pain_done"')+'</div>');
}
function painAdd(k){
  if(!INJURY_AREAS[k])return;
  /* A second tap takes the mark off (Ivan, 24 Dec: «Не можу зняти маркери»). The lit place is the answer, so no message
     lies over the line about a doctor; only a mark that carries a doctor's words says it went and offers it back. */
  if(!injMark(k)){
    const was=injUnmark(k);
    if(was&&was.dx)toast(t('pain.off',{area:tr(INJURY_AREAS[k].n)}),{action:{label:t('avoid.undo'),fn:function(){
      injUnmark(k);injuriesEdit().push(was);save();hurtSync();if(SHEET)painSheet();else render()}}});
  }
  save();hurtSync();painSheet();
}
