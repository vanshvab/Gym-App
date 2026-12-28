/* OVERHUMAN — the settings of the comparison (Ivan, 27 Dec: «З детальною кастомізацією та налаштуваннями»; of the
   picture: «Виглядає гарно і професійно… публікуй»)

     ppSetStrip()        the sets over the comparison: one tap shows another; the plus makes one's own
     periodTune          what the set on the screen shows, in which order, and how the figures are written
     periodArea {k}      the figures of one area; for the gym also which lifts, in which order
     periodSet {id}      the name of a set, new or not

   What a set is and where it lives: domain/compare-sets.js. How the figures are written (bars, table or lines; a week or
   the whole; percent or number) is a view choice, the same for every set. */

const PP_SETNAME={all:'periods.setAll',gym:'periods.setGym',end:'periods.setEnd'};
const ppSetName=s=>s.own?s.n:t(PP_SETNAME[s.id]);
const ppJs=v=>String(v).replace(/[^\w:.-]/g,'');                 // an id inside an onclick: nothing in it can close the quote
function ppSetStrip(){
  const cur=duoSetNow().id;
  return'<div class="pp-sets" role="group" aria-label="'+esc(t('periods.sets2'))+'">'+duoSets().map(s=>'<button type="button" aria-pressed="'+(s.id===cur)+'" onclick="periodsSetShow(\''+ppJs(s.id)+'\')">'+esc(ppSetName(s))+'</button>').join('')+
    '<button type="button" class="add" aria-label="'+esc(t('periods.setNew'))+'" onclick="go(\'periodSet\')">'+icon('plus',18)+'</button></div>';
}
function periodsSetShow(id){viewSet('periods.set',id);haptic('tap');render()}
function periodsSetEdit(f){const s=duoSetNow();duoSetPut(s.id,f(s));render()}
function periodsFlip(key,on){periodsSetEdit(s=>duoFlip(s,key,on))}
/* The order after a drag: `list` of the set with one moved. */
const ppMoved=(l,from,to)=>{const o=l.slice(), x=o.splice(from,1)[0];o.splice(to,0,x);return o};
function periodsAreaMove(_,from,to){periodsSetEdit(s=>Object.assign({},s,{o:ppMoved(s.o,from,to)}))}
function periodsView(k,v){viewSet(k,v);render()}

const ppSwitch=(name,key,on)=>'<button type="button" class="pp-sw" role="switch" aria-checked="'+(!!on)+'" aria-label="'+esc(name)+'" onclick="periodsFlip(\''+ppJs(key)+'\','+(!on)+')"><i class="sw" aria-hidden="true"></i></button>';
const ppGrab='<span class="plgrab" aria-hidden="true">'+icon('drag',20)+'</span>';
const PP_FIG={lift:'periods.fLift',ltop:'periods.fTop',lvol:'periods.fVol',sets:'periods.fSets',mus:'periods.fMus',grec:'periods.grec',dist:'periods.dist',pace:'periods.pace',far:'periods.far',w20:'periods.fW20',
  weight:'periods.weight',sleep:'periods.sleep',rhr:'periods.rhr',hrv:'periods.hrv',steps:'periods.steps',kcal:'periods.kcal',prot:'periods.prot'};
const PP_FIGSUB={lift:'periods.fLiftSub',lvol:'periods.fVolSub',mus:'periods.fMusSub'};
const ppFigSub=(s,k)=>k==='other'?t('periods.fOther'):DUO_FIGS[k].filter(f=>duoFigOn(s,k,f)).map(f=>t(PP_FIG[f])).join(' · ');

/* A small picture of the three looks. */
const PP_LOOKPIC={
  bars:[4,15,28,39].map((y,i)=>'<rect class="'+(i%2?'b':'a')+'" x="2" y="'+(y-3)+'" width="'+[68,46,58,36][i]+'" height="7" rx="2.6"/>').join(''),
  table:[4,18,32].map(y=>'<rect class="q" x="2" y="'+y+'" width="26" height="7" rx="2.6"/><rect class="a" x="36" y="'+y+'" width="15" height="7" rx="2.6"/><rect class="b" x="57" y="'+y+'" width="15" height="7" rx="2.6"/>').join(''),
  lines:'<path class="b" d="M3 38L20 34 38 36 54 28 71 24"/><path class="a" d="M3 34L20 26 38 28 54 13 71 6"/>'};
function ppSegRow(label,key,cur,items){
  return'<div class="pp-seg"><span>'+esc(label)+'</span>'+uiSeg({items,cur,act:"periodsView('"+key+"',{v})",id:key.replace('.','_'),label})+'</div>';
}
function viewPeriodTune(){
  if(!proHas('periods'))return ppShut();
  const s=duoSetNow(), look=ppLook(), out=[];
  out.push('<div class="k-group"><div class="k-sec">'+esc(t('periods.setIs'))+'</div>'+ppSetStrip()+'</div>');
  out.push('<div class="k-group"><div class="k-sec">'+esc(t('periods.look'))+'</div><div class="pp-looks">'+PP_LOOKS.map(v=>'<button type="button" aria-pressed="'+(v===look)+'" onclick="periodsView(\'periods.look\',\''+v+'\')"><svg viewBox="0 0 74 44" width="74" height="44" aria-hidden="true">'+PP_LOOKPIC[v]+'</svg>'+esc(t(PP_LOOK_N[v]))+'</button>').join('')+'</div></div>');
  out.push('<div class="k-group"><div class="k-sec">'+esc(t('periods.show'))+'</div><div class="k-list pp-sort" data-sort="periodsAreaMove" data-sortarg="0">'+s.o.map(function(k){
    const on=duoAreaOn(s,k), name=t(PP_NAME[k]), body=ppIc(k)+'<span class="g"><b>'+esc(name)+'</b><small>'+esc(ppFigSub(s,k)||t('periods.fNone'))+'</small></span>';
    return'<div class="pp-ar" data-sortrow data-k="'+k+'">'+ppGrab+(DUO_FIGS[k].length?'<button type="button" class="pp-ab" onclick="go(\'periodArea\',{k:\''+k+'\'})">'+body+icon('fwd',14)+'</button>':'<span class="pp-ab">'+body+'</span>')+ppSwitch(name,k,on)+'</div>'}).join('')+'</div><p class="st-foot">'+esc(t('periods.dragHint'))+'</p></div>');
  out.push('<div class="k-group"><div class="k-sec">'+esc(t('periods.count'))+'</div><div class="k-list">'+ppSegRow(t('periods.vol'),'periods.vol',ppWhole()?'a':'w',[['w',t('periods.volW')],['a',t('periods.volA')]])+
    ppSegRow(t('periods.diffAs'),'periods.diff',ppDiffAs(),[['p',t('periods.diffP')],['n',t('periods.diffN')],['b',t('periods.diffB')]])+
    '<div class="pp-ar"><span class="pp-ab"><span class="g"><b>'+esc(t('periods.topMore'))+'</b></span></span><button type="button" class="pp-sw" role="switch" aria-checked="'+(!!viewOf('periods.top',1))+'" aria-label="'+esc(t('periods.topMore'))+'" onclick="periodsView(\'periods.top\','+(viewOf('periods.top',1)?0:1)+')"><i class="sw" aria-hidden="true"></i></button></div></div><p class="st-foot">'+esc(t('periods.diffNote'))+'</p></div>');
  if(s.own)out.push(uiList([uiRow({raw:true,label:esc(t('periods.setName')),end:'<span class="k-value">'+esc(s.n)+'</span>',chev:true,onclick:"go('periodSet',{id:'"+ppJs(s.id)+"'})"})]),uiBtn(t('periods.setDel'),'periodsSetDel()','ghost danger'));
  else if(duoSetTouched(s.id))out.push(uiBtn(t('periods.setBack',{name:ppSetName(s)}),'periodsSetBack()','ghost'));
  return'<div class="pp">'+uiScreen({title:t('periods.tune'),compact:true,body:out.join('')})+'</div>';
}
function periodsSetBack(){duoSetDrop(duoSetNow().id);haptic('tap');render()}
function periodsSetDel(){
  const s=duoSetNow(); if(!s.own)return;
  confirmSheet(t('periods.setDelQ',{name:s.n}),t('periods.setDelT'),t('periods.setDelOk'),function(){duoSetDrop(s.id);viewSet('periods.set','all');render()});
}

/* ---------- the figures of an area ---------- */
/* The lifts of the page: the person's own list, or the ones the comparison picks by itself. The first change makes the
   list the person's own. */
const ppLiftList=s=>s.l||duoLifts(ppPair()).map(l=>l.id);
function periodsLiftMove(_,from,to){periodsSetEdit(s=>Object.assign({},s,{l:ppMoved(ppLiftList(s),from,to)}))}
function periodsLiftFlip(id,on){periodsSetEdit(s=>duoFlip(Object.assign({},s,{l:ppLiftList(s)}),'lift:'+id,on))}
function periodsLiftAuto(){periodsSetEdit(s=>Object.assign({},s,{l:null,x:s.x.filter(k=>k.slice(0,5)!=='lift:')}))}
function periodsLiftAdd(){
  pickExercise(function(id){
    if(!duoLiftOk(id)){toast(t('periods.liftNo'),{kind:'warn'});return}
    periodsSetEdit(function(s){
      let l=ppLiftList(s).slice(); if(l.indexOf(id)>=0)return duoFlip(Object.assign({},s,{l}),'lift:'+id,true);
      if(l.length>=DUO_LIFTS_OWN){const off=l.find(k=>!duoLiftOn(s,k));l=l.filter(k=>k!==off)}   // a lift that is off gives its place
      return duoFlip(Object.assign({},s,{l:l.concat(id).slice(0,DUO_LIFTS_OWN)}),'lift:'+id,true);
    });
  });
}
function viewPeriodArea(p){
  if(!proHas('periods'))return ppShut();
  const k=p&&DUO_FIGS[p.k]&&DUO_FIGS[p.k].length?p.k:'gym', s=duoSetNow(), out=[];
  if(k==='gym'){
    const l=ppLiftList(s), on=l.filter(id=>duoLiftOn(s,id)).length;
    out.push('<div class="k-group"><div class="k-sec pp-sec"><span>'+esc(t('periods.lifts'))+'</span><span>'+esc(t('periods.liftsN',{n:on,max:DUO_LIFTS_OWN}))+'</span></div><div class="k-list">'+
      (l.length?'<div class="pp-sort" data-sort="periodsLiftMove" data-sortarg="0">'+l.map(id=>{const o=duoLiftOn(s,id);
        return'<div class="pp-ar" data-sortrow>'+ppGrab+'<span class="pp-ab"><span class="g"><b>'+esc(exTitle(id))+'</b></span></span><button type="button" class="pp-sw" role="switch" aria-checked="'+o+'" aria-label="'+esc(exTitle(id))+'" onclick="periodsLiftFlip(\''+ppJs(id)+'\','+(!o)+')"><i class="sw" aria-hidden="true"></i></button></div>'}).join('')+'</div>':'')+
      (on<DUO_LIFTS_OWN?uiRow({raw:true,label:esc(t('periods.liftAdd')),pic:icon('plus',20),onclick:'periodsLiftAdd()'}):'')+'</div><p class="st-foot">'+esc(t(s.l?'periods.liftsOwn':'periods.liftsAuto',{n:DUO_N}))+'</p></div>');
    if(s.l)out.push(uiBtn(t('periods.liftsBack'),'periodsLiftAuto()','ghost'));
  }
  const rows=l=>'<div class="k-list">'+l.map(f=>{const extra=DUO_EXTRA.indexOf(f)>=0, name=t(PP_FIG[f]);
    return'<div class="pp-ar"><span class="pp-ab"><span class="g"><b>'+esc(name)+'</b>'+(PP_FIGSUB[f]?'<small>'+esc(t(PP_FIGSUB[f]))+'</small>':'')+'</span></span>'+ppSwitch(name,extra?f:k+'.'+f,duoFigOn(s,k,f))+'</div>'}).join('')+'</div>';
  const grp=(h,l)=>'<div class="k-group"><div class="k-sec">'+esc(t(h))+'</div>'+rows(l)+'</div>';
  if(k==='gym')out.push(grp('periods.perLift',['lift','ltop','lvol']),grp('periods.perAll',['sets','mus','grec']));
  else out.push(grp('periods.show',DUO_FIGS[k]));
  return'<div class="pp">'+uiScreen({title:t(PP_NAME[k]),compact:true,body:out.join('')})+'</div>';
}

/* ---------- a set of one's own ---------- */
function viewPeriodSet(p){
  if(!proHas('periods'))return ppShut();
  const s=p&&p.id?duoSet(p.id):null, own=s&&s.own;
  return'<div class="pp">'+uiScreen({title:t(own?'periods.setName':'periods.setNew'),compact:true,body:'<div class="card pp-form" id="psform">'+
      uiField({id:'ps_name',label:t('periods.setNameL'),value:own?s.n:'',place:t('periods.setPlace'),oninput:'uiDirty(this)'})+(own?'':'<p>'+esc(t('periods.setFrom',{name:ppSetName(duoSetNow())}))+'</p>')+'</div>',
    bar:uiBtn(t('periods.setSave'),"periodsSetSave('"+(own?ppJs(s.id):'')+"')",'primary grow k-idle',' data-save')})+'</div>';
}
const ppSetForm=()=>{const n=NAV[NAV.length-1];return'pset:'+(n&&n.params&&n.params.id||'new')};
function periodsSetSave(id){
  const f=document.getElementById('ps_name'), n=(f&&f.value||'').trim().slice(0,24); if(!n){if(f)f.focus();return}
  uiFormDone(ppSetForm());
  if(id){duoSetPut(id,Object.assign(duoSet(id),{n}));navBack();return}
  viewSet('periods.set',duoSetAdd(n,duoSetNow()));
  /* a new set is made to be changed: its settings stand where the name was, and Back leads where it did */
  NAV.pop(); if(NAV.length&&NAV[NAV.length-1].screen==='periodTune')render(); else go('periodTune');
}
if(typeof uiFormDef==='function')uiFormDef('pset',{get title(){return t('periods.setNew')},open:function(f,id){const k=String(id).split(':')[1];go('periodSet',k&&k!=='new'?{id:k}:{})}});
