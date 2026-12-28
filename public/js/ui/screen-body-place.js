/* The profile and the logger share the existing injury records. A place has no
   side. Only a limb has one. The list is also the keyboard path to every area. */
const BP_LIMBS=[['arm','l'],['arm','r'],['leg','l'],['leg','r']];
const bpSince=x=>t('bodyplace.since',{date:x.since?fmtDate(x.since,{day:'numeric',month:'long'}):'—'});
const bpLimbs=()=>ST.profile.limb||[];
const bpAreaOpen=k=>"go('bodyPlace',{area:'"+k+"'})";
const bpNote=s=>'<p class="tiny muted bp-note">'+esc(s)+'</p>';
/* Crops and the cuts at the shoulder and hip in the base piece's pixel
   coordinates. The outside edge is the original transparent render. */
const BP_CUTS={
  man:[
    ['M290 210Q323 166 407 263V680H343L309 398Q307 322 315 277Q310 239 290 210Z','M204 595Q259 555 302 518L348 687L332 1110H202V662Z'],
    ['M257 225Q314 156 409 267V678H336L311 390Q302 340 314 263Q284 251 257 225Z','M206 600Q246 538 286 508L345 663L331 1099H204Z']],
  woman:[
    ['M274 219Q325 197 399 287V688H355L298 409Q285 370 284 302Q281 248 274 219Z','M199 610Q260 578 301 523L336 686L327 1130H199Z'],
    ['M264 223Q318 186 397 294V697H334L276 394Q296 342 288 260Z','M201 601Q237 534 287 493L338 677V1115H201Z']]
};
const BP_CROP={neckA:[0,200,163,200],scap:[1,201,244,285],shoulder:[0,310,251,183],chestA:[0,200,260,256],
  elbow:[0,338,389,164],wrist:[0,355,543,158],back:[1,201,404,210],absA:[0,200,400,240],hip:[1,260,565,218],
  knee:[0,263,785,210],ham:[1,260,685,230],calfA:[1,267,890,211],ankle:[0,272,1019,185]};
function bpFigure(backSide,area,limb){
  const s=SEX(), sex=bplSex(s), side=backSide?'b':'f', z=BPL_MAP.z;
  const [,,x,y,w,h]=BPL_MAP[sex].p[(backSide?'back':'front')+' base'];
  const weights=area?{}:bodyForInjuries(), frame={box:[x,y,w,h].join(' ')};
  const box=(l,t,width,height)=>[x+l/z,y+t/z,width/z,height/z].join(' ');
  const cut=(i,color)=>{
    const flip=(i%2===1)!==backSide;
    const trf='translate('+(x+(flip?w:0))+' '+y+') scale('+(flip?-1/z:1/z)+' '+1/z+')';
    return '<path fill="'+color+'" transform="'+trf+'" d="'+BP_CUTS[sex][+backSide][i>=2?1:0]+'"/>';
  };
  if(area){
    const [,cx,cy,size]=BP_CROP[area];
    frame.box=box(cx-size/2,cy-size/2,size,size);
    INJURY_AREAS[area].pri.forEach(k=>{weights[k]='hurt'});
  }else if(limb!=null){
    const leg=limb>=2, id='bp-clip-'+limb;
    frame.box=box(limb%2?0:w*z-(leg?214:154),leg?489:178,leg?214:154,leg?652:500);
    frame.wrap=html=>'<defs><clipPath id="'+id+'">'+cut(limb,'white')+'</clipPath></defs><g clip-path="url(#'+id+')">'+html+'</g>';
  }else if(bpLimbs().length){
    const id='bp-mask-'+side, paths=BP_LIMBS.map(([key,lr],i)=>bpLimbs().some(r=>r.limb===key&&r.side===lr)?cut(i,'#505050'):'').join('');
    frame.wrap=html=>'<defs><mask id="'+id+'"><rect width="1024" height="1024" fill="white"/>'+paths+'</mask></defs><g mask="url(#'+id+')">'+html+'</g>';
  }
  /* Keep a single sprite per screen, including the four limb crops. */
  const draw=how=>bplFig(side,weights,s,how,frame);
  return bplOr(bplKind(weights),draw('still'),()=>draw(),s);
}
function bpMini(k){
  return BP_CROP[k]?'<span class="bp-mini">'+bpFigure(!!BP_CROP[k][0],k)+'</span>':'';
}
/* A tap locates an area, never an injury or a side. No record is made
   until a person chooses an answer. */
function bpHit(e,b){
  if(!e.detail){go('bodyAreas');return}
  const r=e.currentTarget.getBoundingClientRect(), x=Math.abs((e.clientX-r.left)/r.width-.5), y=(e.clientY-r.top)/r.height;
  const k=y<.15&&x<.24?'neckA':x>.23&&y<.54?y<.28?'shoulder':y<.41?'elbow':'wrist':
    y<.3?b?'scap':'chestA':y<.43?b?'back':'absA':y<.54?'hip':y<.66&&b?'ham':y<.77?'knee':y<.91?'calfA':'ankle';
  go('bodyPlace',{area:k});
}
function bpLimb(i){
  const [key,lr]=BP_LIMBS[i], mark=bpLimbs().find(r=>r.limb===key&&r.side===lr);
  const name=[t('bodyplace.leftArm'),t('bodyplace.rightArm'),t('bodyplace.leftLeg'),t('bodyplace.rightLeg')][i];
  const click=mark?"askDel('"+delKey(t('bodyplace.remove'),t('bodyplace.removeSub'),()=>limbDrop(mark))+"')":'limbAdd('+i+')';
  return '<button class="bp-limb" aria-pressed="'+!!mark+'" onclick="'+click+'"><span>'+bpFigure(false,null,i)+'</span><b>'+esc(name)+'</b>'+
    (mark?'<small>'+esc(bpSince(mark))+'</small>':'')+'</button>';
}
function bpChange(x){
  if(x.how==='move')return t('bodyplace.planMove',{ex:(x.off||[]).map(exTitle).join(', ')});
  if(x.how==='tear')return t('bodyplace.planNear');
  return t('bodyplace.plan',{m:injMus(x.area)});
}
function viewMyBody(){
  const entries=injuries(), all=t('avoid.about'), n=all.indexOf('.')+1;
  const about=entries.length||bpLimbs().length?bpNote(all):'<details class="bp-about"><summary>'+esc(all.slice(0,n))+' <b>'+esc(t('bodyplace.more'))+'</b></summary>'+bpNote(all.slice(n))+'</details>';
  const figures=[false,true].map(b=>{
    const l=t(b?'bodyplace.back':'bodyplace.front');
    return '<div><button class="bp-figure" aria-label="'+esc(l+' · '+t('bodyplace.places'))+'" onclick="bpHit(event,'+b+')">'+bpFigure(b)+'</button><span>'+esc(l)+'</span></div>';
  }).join('');
  const visual='<div class="bp-visual"><div class="bp-head"><span>'+esc(t('bodyplace.tap'))+'</span>'+uiBtn(t('bodyplace.places'),"go('bodyAreas')",'primary')+'</div>'+
    '<div class="bp-pair">'+figures+'</div>'+(entries.length?'<div class="bp-key"><span><i class="lgd hurt"></i> '+esc(t('bodyplace.pain'))+'</span><span><i class="lgd near"></i> '+esc(t('bodyplace.near'))+'</span></div>':'')+'</div>';
  const cards=entries.map((x,i)=>{
    const k=x.area,a=INJURY_AREAS[k], how=INJURY_HOW[x.how||'tweak'];
    const sub=[!x.how||x.how==='tweak'?t('bodyplace.bother'):how&&how.n,bpSince(x),x.dx?t('bodyplace.doctor'):''].filter(Boolean).join(' · ');
    return uiList([uiRow({cls:'wk-wrap',pic:bpMini(k),label:a?a.n:k,sub,onclick:a&&entries.findIndex(y=>y.area===k)===i?bpAreaOpen(k):"go('bodyPlace',{i:"+i+"})",chev:true})+
      '<div class="bp-change">'+esc(bpChange(x))+'</div>']);
  });
  const keep='<div class="bp-keep">'+BP_LIMBS.map((_,i)=>bpLimb(i)).join('')+'</div>';
  /* A mark this screen did not make (no side, a limb it does not draw) still holds the plan back: it is shown and can go. */
  const old=bpLimbs().filter(x=>!BP_LIMBS.some(([l,s])=>x.limb===l&&x.side===s)).map(x=>uiRow({cls:'wk-wrap',label:(LIMB_OUT[x.limb]||{n:x.limb}).n,sub:bpSince(x),
    end:delBtn(t('bodyplace.remove'),t('bodyplace.removeSub'),()=>limbDrop(x))}));
  const routine=uiList([uiRow({cls:'wk-wrap',pic:'<img src="img/places/suitcase-s.webp" alt="" width="48" height="48">',label:t('bodyplace.routine'),
    sub:t('bodyplace.routineSub'),onclick:"go('bodyRoutine')",chev:true})]);
  return uiScreen({title:t('bodyplace.title'),body:'<div class="bp-grid">'+visual+uiStack(
    cards.length?'<h3>'+esc(t('bodyplace.count',{n:cards.length}))+'</h3>':'',...cards,docRow(),
    '<h3>'+esc(t('bodyplace.keep'))+'</h3>',keep,old.length?uiList(old):'',bpLimbs().length?bpNote(t('bodyplace.warn')):'',routine,about)+'</div>'});
}
function viewBodyAreas(){
  return uiScreen({title:t('bodyplace.places'),body:uiList(Object.keys(INJURY_AREAS).map(k=>{
    const on=injuries().some(x=>x.area===k), label=INJURY_AREAS[k].n;
    return uiRow({cls:'wk-wrap',label,pic:bpMini(k),sub:on?t('avoid.chip'):'',attr:on?'':'aria-label="'+esc('+ '+label)+'"',onclick:bpAreaOpen(k),end:icon(on?'check':'plus',18)});
  }))});
}
function bpRecord(){
  const p=gyTop().params, records=injuries();
  return p.i==null?records.find(x=>x.area===p.area):records[p.i];
}
function viewBodyPlace(p){
  const x=bpRecord(), k=x?x.area:p.area, a=INJURY_AREAS[k];
  if(!a&&!x)return viewBodyAreas();
  const i=injuries().indexOf(x), list=x&&x.off||[], current=x&&(x.how||'tweak');
  const answers=Object.keys(INJURY_HOW).filter(h=>h!=='out'&&(h!=='move'||list.length)).map(h=>
    uiRow({cls:'wk-wrap',label:INJURY_HOW[h].n,attr:'aria-pressed="'+(current===h)+'"',onclick:"bpChoose('"+h+"')",end:current===h?icon('check',18):''}));
  const note=x?uiStack(uiField({label:t('bodyplace.doctor'),value:x.dx,id:'bp_dx',oninput:'injDx(this)'}),
    '<p class="tiny muted" id="bp_clinic"'+(x.dx?'':' hidden')+'>'+esc(t('bodyplace.clinic'))+'</p>',
    list.length?uiList(list.map(id=>uiRow({cls:'wk-wrap',label:exTitle(id)})),t('bodyplace.individual')):'',
    delBtn(t('bodyplace.remove'),t('bodyplace.removeSub'),()=>{if(bpRecord()===x)injDrop(injuries().indexOf(x))})):'';
  return uiScreen({title:a?a.n:k,body:uiStack('<div class="bp-place">'+bpMini(k)+'<h3>'+esc(t('bodyplace.choose'))+'</h3></div>',
    injWide().includes(i)?injWideHtml(i,'body'):'',uiList(answers),
    current&&INJURY_HOW[current]?'<p class="tiny muted bp-effect">'+esc(INJURY_HOW[current].d(k))+'</p>':'',
    note,docRow(),bpNote(t('avoid.about'))),bar:x?uiBtn(t('gyms.done'),'navBack()','primary'):''});
}
function bpChoose(h){
  const p=gyTop().params;
  if(!INJURY_HOW[h]||h==='out'||h==='move'&&!bpRecord()?.off?.length)return;
  if(!bpRecord())injMark(p.area);
  const x=bpRecord();
  if(!x)return;
  x.how=h;save();hurtSync();render();
}
function injDx(field){
  const x=bpRecord();if(!x)return;
  x.dx=field.value.slice(0,300);x.clinic=!!x.dx;
  field.value=x.dx;document.getElementById('bp_clinic').hidden=!x.dx;save();
}
function injDrop(i){
  const x=injuries()[i];if(!x)return;
  backNote(x);injuriesEdit().splice(i,1);save();hurtSync();
  if(gyTop()&&gyTop().screen==='bodyPlace')navBack();else render();
}
function limbAdd(i){
  const [limb,side]=BP_LIMBS[i];
  if(bpLimbs().some(r=>r.limb===limb&&r.side===side))return;
  limbsOut().push({limb,side,since:today()});save();hurtSync();render();
}
function limbDrop(x){
  const i=bpLimbs().indexOf(x);if(i<0)return;
  backNote(x);limbsOut().splice(i,1);save();hurtSync();render();
}
function viewBodyRoutine(){
  const items=(ST.profile.events||[]).map(x=>uiRow({cls:'wk-wrap',label:EVENT_KINDS[x.kind]||x.kind,sub:[x.end?x.date+' – '+x.end:x.date,x.end===null?t('ill.still'):'',x.note].filter(Boolean).join(' · '),
    end:delBtn(t('bodyplace.removeEvent'),t('bodyplace.removeEventSub'),()=>{const i=lifeEvents().indexOf(x);if(i>=0)dropEvent(i);render()})}));
  return uiScreen({title:t('bodyplace.routine'),body:uiStack(bpNote(t('bodyplace.measure')),items.length?uiList(items):'',illNow()?uiBtn(t('ill.better'),'illBetter()'):'',
    uiList(Object.keys(EVENT_KINDS).map(k=>uiRow({cls:'wk-wrap',label:'+ '+EVENT_KINDS[k],onclick:"addEvent('"+k+"');render()"}))))});
}
