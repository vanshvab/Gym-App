/* OVERHUMAN — "Erase data": what goes is chosen, counted and named before it goes (More · Import and export)

   Ivan, 28 Dec: «Тобто все ще повинна бути якась точність, що вона стирає. … якщо вона стирає все, то треба показувати,
   що це все … або обирати можливість, що стирати, що видаляти».

   One row per kind (domain/wipe.js) with what is really there; "Everything" ticks them all. Under the list, where it is
   erased. The words are promises: what they say is what data/wipe.js does.
   The ticks live only while the screen is open: a choice of what to destroy is not one to come back to. */
const WIPE_IC={work:'barbell',plans:'calendar',food:'food',water:'drop',body:'bscale',photos:'camera',cycle:'heart',supps:'pill',watch:'watch',rides:'trendUp',pain:'warn',gyms:'pin',me:'person'};
let WIPE={on:{},where:'acc',pics:null};
/* On the sign-in screen there is no screen to open, and what this phone holds there goes whole: straight to the question. */
async function wipe(){
  WIPE={on:{},where:'acc',pics:null};
  if(!gateOn()){go('wipe');return}
  const r=await Promise.all([wipePics(),wipeOthers()]);
  WIPE.pics=r[0]||[];WIPE.others=r[1];WIPE_KINDS.forEach(k=>{WIPE.on[k]=true});
  wipeAsk();
}
/* The photos' store answers later than the screen is drawn: the rows are there, and their numbers come in. */
function wipeLook(){
  if(WIPE.pics||WIPE.asked)return;
  WIPE.asked=true;
  Promise.all([wipePics(),wipeOthers()]).then(function(r){WIPE.pics=r[0]||[];WIPE.others=r[1];if((NAV[NAV.length-1]||{}).screen==='wipe')renderBg()});
}
const wipeCount=(C,k)=>C[k].map(x=>{const key='wipe.n.'+x[0];return t(key,{n:x[1]})});
const wipeHas=(C,k)=>C[k].length>0||wipeAny(k);
const wipeName=k=>{const key='wipe.kind.'+k;return t(key)};
function wipePicked(C){return WIPE_KINDS.filter(k=>WIPE.on[k]&&wipeHas(C,k))}
const wipeAllOn=C=>WIPE_KINDS.every(k=>!wipeHas(C,k)||WIPE.on[k]);
/* Where the ticked kinds are erased: 'phone' | 'acc' | 'here' (data/wipe.js). */
function wipeWhere(C,picks){
  if(!wipeCopy()||picks.every(wipeLocalOnly))return'here';
  return WIPE.where==='phone'&&wipeAllOn(C)?'phone':'acc';
}
function wipeTick(k){
  const C=wipeCounts(WIPE.pics), all=wipeAllOn(C);
  if(k==='all')WIPE_KINDS.forEach(x=>{WIPE.on[x]=!all});
  else WIPE.on[k]=!WIPE.on[k];
  if(!wipeAllOn(C))WIPE.where='acc';
  haptic('tap');render();
}
function wipeWhereSet(v){WIPE.where=v;haptic('tap');render()}
const wipeBox=on=>'<span class="chk" aria-hidden="true" aria-checked="'+!!on+'">'+(on?icon('check',16):'')+'</span>';
function viewWipe(){
  wipeLook();
  const C=wipeCounts(WIPE.pics), all=wipeAllOn(C), picks=wipePicked(C), copy=wipeCopy();
  const row=k=>{
    const has=wipeHas(C,k), on=has&&!!WIPE.on[k], n=wipeCount(C,k), here=has&&copy&&(k==='photos'||wipeLocalOnly(k));
    const sub=(k==='me'?[t('wipe.meSub')]:n.length?n:[has?t('wipe.some'):t('wipe.none')]).concat(here?t('wipe.notAcc'):[]).join(' · ');
    return uiRow({raw:true,cls:'wipe-r'+(has?'':' wipe-no'),pic:uiPic(WIPE_IC[k]),label:esc(wipeName(k)),sub:esc(sub),end:has?wipeBox(on):'',
      attr:has?'data-wipe="'+k+'" role="checkbox" aria-checked="'+on+'"':'data-wipe="'+k+'"',onclick:has?"wipeTick('"+k+"')":''});
  };
  const way=(v,k,sub)=>{const can=v==='acc'||all, on=can&&wipeWhere(C,WIPE_KINDS)===v;
    return uiRow({raw:true,cls:'wipe-w'+(can?'':' wipe-no'),label:esc(k),sub:esc(sub),end:'<span class="st-tick">'+(on?icon('check',18):'')+'</span>',
      attr:'role="radio" aria-checked="'+on+'"'+(can?'':' aria-disabled="true"'),onclick:can?"wipeWhereSet('"+v+"')":''})};
  return'<div class="wipe-page">'+uiScreen({title:t('wipe.title'),
    body:uiStack('<p class="wipe-lead">'+esc(t('wipe.lead'))+'</p>',
      uiList([uiRow({raw:true,cls:'wipe-r',pic:uiPic('trash'),label:'<b>'+esc(t('wipe.all'))+'</b>',sub:esc(t('wipe.allSub')),end:wipeBox(all),
        attr:'data-wipe="all" role="checkbox" aria-checked="'+all+'"',onclick:"wipeTick('all')"})]),
      uiList(WIPE_KINDS.map(row),t('wipe.what')),
      copy?uiList([way('acc',t('wipe.acc'),t('wipe.accSub')),way('phone',t('wipe.phone'),t('wipe.phoneSub'))],t('wipe.where')):'<p class="tiny muted">'+esc(signedIn()?t('wipe.hereNo'):t('wipe.hereOut'))+'</p>',
      '<p class="tiny muted">'+esc(t('wipe.others'))+'</p>'),
    bar:'<div class="er-ways one">'+uiBtn(!picks.length?t('wipe.go'):all?t('wipe.goAll'):t('wipe.goN',{n:picks.length}),'wipeAsk()','danger',' id="wipe_go"'+(picks.length?'':' disabled'))+'</div>'})+'</div>';
}
/* Where it goes from, kind by kind where they differ: pictures are never in the account, but they go from the other
   devices with the days they belong to; what is kept only here goes only here. */
function wipePlace(picks,where,all){
  if(where!=='acc')return[where==='phone'?t('wipe.inPhone'):t('wipe.inHere')];
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1), list=l=>l.map(k=>low(wipeName(k))).join('; ');
  const dev=picks.filter(k=>k==='photos'||k==='rides'&&all), one=picks.filter(k=>dev.indexOf(k)<0&&wipeLocalOnly(k)), acc=picks.length-dev.length-one.length;
  return(acc?[t('wipe.inAcc')]:[]).concat(dev.length?t('wipe.inDev',{list:list(dev)}):[],one.length?t('wipe.inOne',{list:list(one)}):[]);
}
/* The question: what goes, in the screen's own words and numbers, what stays, where, and a copy first. */
function wipeAsk(){
  const C=wipeCounts(WIPE.pics), picks=wipePicked(C), all=wipeAllOn(C); if(!picks.length)return;
  const where=wipeWhere(C,picks), rest=WIPE_KINDS.filter(k=>picks.indexOf(k)<0&&wipeHas(C,k));
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1);
  const say=wipePlace(picks,where,all).concat(t('wipe.noUndo'),
    all?t('wipe.staysNo'):t('wipe.stays',{list:rest.map(k=>low(wipeName(k))).join('; ')}));
  if(picks.indexOf('plans')>=0&&picks.indexOf('work')<0&&Object.keys(wipeExUsed(ST)).some(id=>ST.customEx.some(e=>e.id===id)))say.push(t('wipe.exStay'));
  if(picks.indexOf('me')>=0&&where!=='phone'&&wipeYoungNow())say.push(t('wipe.young'));
  if(all&&WIPE.others)say.push(t('wipe.others2'));
  if(picks.indexOf('me')>=0&&where!=='phone'&&signedIn())say.push(t('wipe.nick'));
  sheet('<div class="wipe-ask"><h3>'+esc(all?t('wipe.askAll'):picks.length>1?t('wipe.askN',{n:picks.length}):t('wipe.ask1'))+'</h3>'+
    uiList(picks.map(k=>uiRow({raw:true,pic:uiPic(WIPE_IC[k]),label:esc(wipeName(k)),sub:esc((k==='me'?[t('wipe.meSub')]:wipeCount(C,k).length?wipeCount(C,k):[t('wipe.some')]).join(' · '))})))+
    say.map(x=>'<p class="muted sm">'+esc(x)+'</p>').join('')+
    uiList([uiRow({raw:true,pic:uiPic('download'),label:esc(t('wipe.copy')),sub:esc(t('wipe.copySub')),onclick:'exportData()',chev:true})])+
    '<div class="er-ways">'+uiBtn(t('wipe.cancel'),'closeSheet()')+uiBtn(all?t('wipe.goAll'):t('wipe.go'),'wipeGo(this)','danger',' id="wipe_yes"')+'</div></div>');
}
async function wipeGo(btn){
  const C=wipeCounts(WIPE.pics), picks=wipePicked(C), all=wipeAllOn(C); if(!picks.length||WIPE.busy)return;
  const where=wipeWhere(C,picks), low=s=>s.charAt(0).toLowerCase()+s.slice(1), said=picks.map(k=>low(wipeName(k))).join('; ');
  WIPE.busy=true; let r=null;
  try{r=await uiBusy(btn,()=>where==='phone'?wipePhone():wipeRun(all?WIPE_KINDS:picks,where))}
  finally{WIPE.busy=false}
  if(!r)return;                                     // the phone could not let go of the account: said by signOut
  closeSheet(); VW=null; MB=null; WIPE={on:{},where:'acc',pics:null};
  if(all){NAV=[];TAB=TABS[0].id}
  applyTheme();render();
  if(!r.pics)toast(t('wipe.noPics'),{kind:'warn'});
  else toast(r.owe?t('wipe.doneOwe'):all?t('wipe.doneAll'):t('wipe.done',{list:said}),{kind:'ok'});
}
