/* OVERHUMAN — my gyms: the row on the day card, the cards, a gym's settings, its photo, what it lacks (domain/gyms.js).

   Ivan, 22 Dec: «Ти обираєш, що там НЕМА, це легше», «Це окей, все, одобрюю»; no gym types; no full-screen photo page
   («не повинно бути, щоб повністю дуже широко відкривалася карточка залу»); and never a question before a workout («Це не
   повинен запитуватися кожен раз»): the gym stands on the day card already, a tap changes it. Built from the kit; the
   pictures are public/img/places, the things public/img/eq/gym (stationPic, ui/muscle-icon.js).

     gyPickSheet  «Де тренуєшся?», the short choice
     gyms      the cards, swiped sideways
     gymSet    one gym's settings: name, photo, equipment, place, delete
     gymName   its name, address, opening hours and description; with no id, a new gym. Only the name is needed; «Знайти
               на карті» fills the rest from OpenStreetMap, and every field stays editable (Vanshvab, 28 Dec)
     gymFind   the map search, the shared full-screen one, on Search only (worker/gym-find.js)
     gymFee    the membership: price per month, paid until, a reminder; a year and one visit worked out (domain/gym-cost.js)
     gymPic    its picture: the person's own photo, then our scenes
     gymMiss   what is missing: the categories
     gymCat    one category of it, thing by thing

   The app never asks for the position by itself: only a tap on «Прив’язати до місця» does. The day card reads it where
   it is already allowed and a gym is linked (gyLook), and the reading is not kept. */
const gyT=key=>t(key);              // a key made from an id: gyms.cat.<id>, .sub., .item., .pic. (FAMILIES, test/strings.test.js)
const gyName=g=>g.name||t('gyms.mine');
/* A thing's name: the station's own where it is one and says one thing, else strings/gyms.js. */
function gyItem(i){
  const s=GYM_RENAMED.has(i)?null:STATIONS.find(x=>x.id===i);
  return s?(LANGUAGE()==='en'?s.en:s.uk):gyT('gyms.item.'+i);
}
const gyPhotoId=id=>'gym-'+id;
/* The picture of a gym: a scene cut out on nothing, and over it the person's own photo. An own one lives on the phone it was
   taken on: anywhere else it hides itself (hydratePhotos) and the scene shows. `big` is for the stage. */
function gyImg(g,big){
  return'<img class="gy-sc" src="/img/places/'+g.pic+(big?'':'-s')+'.webp" alt="" draggable="false" decoding="async">'+(g.own?'<img data-photo="'+esc(gyPhotoId(g.id))+'" alt="" draggable="false">':'');
}
const gyTop=()=>NAV.length?NAV[NAV.length-1]:null;
const gyLive=id=>gymIds().indexOf(id)>=0;
const gyWrap=(cls,html)=>'<div class="gy '+cls+'">'+html+'</div>';
const gyJs=(fn,...a)=>fn+'('+a.map(x=>"'"+x+"'").join(',')+')';
const GY_WHY={hand:'gyms.whyHand',here:'gyms.here',habit:'gyms.whyHabit'};

/* ---------- 0. the day card's row, and the short choice ---------- */
/* The filled pin on the card of the gym the phone is in, and by its name on the day card. */
const GY_PIN='<svg class="gy-pin" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2a7.5 7.5 0 0 0-7.5 7.5C4.5 15 12 22 12 22s7.5-7 7.5-12.5A7.5 7.5 0 0 0 12 2zm0 4.7a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z"/></svg>';
/* The top of the day card (Ivan, 22 Dec: «Да, перший виглядає окей»): the day beside the gym's picture, and the gym's name by its pin. All of it is one button that opens the choice; `html` is the day's own lines, and an
   (i) in them keeps its own tap. */
function gyDayPin(){
  const c=gymChoice(), g=gymFace(c.id), why=GY_WHY[c.why]?t(GY_WHY[c.why]):'';
  return'<button type="button" class="gy-at gy-hit" aria-label="'+uiAttr(t(why?'gyms.startWhy':'gyms.start',{name:gyName(g),why:why}))+'" onclick="gyPickSheet()">'+GY_PIN+'<b style="font-size:'+dyGymFs(gyName(g))+'px">'+esc(gyName(g))+'</b>'+icon('fwd',14)+'</button>';
}
function gyPickSheet(){
  const c=gymChoice();
  const rows=gymIds().map(function(id){
    const g=gymFace(id), on=id===c.id, why=id===GYM_HERE?t('gyms.here'):on&&GY_WHY[c.why]?t(GY_WHY[c.why]):'';
    return uiRow({cls:'gy-opt'+(on?' on':''),attr:'aria-pressed="'+on+'"',pic:'<span class="gy-sq">'+gyImg(g)+'</span>',raw:true,label:esc(gyName(g)),sub:esc(why),
      end:on?'<i class="gy-tick" aria-hidden="true">'+icon('check',18)+'</i>':'',onclick:gyJs('gyPickIt',id)});
  });
  sheet('<h3>'+esc(t('gyms.where'))+'</h3><div class="gy gy-opts">'+rows.join('')+'</div>'+
    '<button type="button" class="btn block" id="gy_edit" onclick="'+uiAttr("closeSheet();go('gymSet',{id:'"+c.id+"'})")+'">'+icon('edit',18)+' '+esc(t('gyms.editOf',{name:gyName(gymFace(c.id))}))+'</button>'+
    '<button type="button" class="btn block ghost" onclick="closeSheet();go(\'gyms\')">'+esc(t('gyms.title'))+'</button>');
  hydratePhotos();
}
function gyPickIt(id){haptic('tap');gymPick(id);closeSheet();render()}

/* ---------- 1. the cards ---------- */
function gyAt(ids){                  // which card is in the middle: kept with the screen, not with the person
  const p=(gyTop()||{}).params||{}, i=ids.indexOf(p.at||gymNow());
  return p.at==='+'?ids.length:Math.max(0,i);
}
/* What stands under the stage: the name of the gym in the middle, where it is, its two doors. */
function gyNow(g){
  if(!g)return'<h2>'+esc(t('gyms.add'))+'</h2>';
  const here=g.id===GYM_HERE, at=gymAddr(g.id), door=(ic,label,to,aria)=>'<button type="button" class="gy-door"'+(aria?' aria-label="'+uiAttr(aria)+'"':'')+' onclick="'+uiAttr("go('"+to+"',{id:'"+g.id+"'})")+'">'+icon(ic,22)+'<span>'+esc(label)+'</span></button>';
  return'<h2>'+esc(gyName(g))+'</h2>'+(here||at?'<p class="gy-spot'+(here?' on':'')+'">'+GY_PIN+'<span>'+esc(here?t('gyms.here'):at)+'</span></p>':'')+
    (gyFeeDue(g.id)?'<p class="gy-spot gy-due">'+icon('bell',16)+'<span>'+esc(gyFeeLine(g.id))+'</span></p>':'')+
    (g.desc?'<p class="gy-ds">'+esc(g.desc)+'</p>':'')+
    '<div class="gy-doors">'+door('gym',t('gyms.rEq'),'gymMiss')+door('sliders',t('gyms.tune'),'gymSet',t('gyms.setOf',{name:gyName(g)}))+'</div>';
}
function viewGyms(){
  const ids=gymIds(), G=ids.map(gymFace), at=gyAt(ids);
  const cards=G.map(g=>'<div class="gy-card" aria-hidden="true"><div class="gy-in">'+gyImg(g,true)+'</div></div>').join('')+
    '<div class="gy-card"><button type="button" tabindex="-1" class="gy-in gy-add" aria-label="'+uiAttr(t('gyms.add'))+'" onclick="gyNew()"><i>'+icon('plus',34)+'</i></button></div>';
  return gyWrap('gy-list','<div class="gy-amb" aria-hidden="true"></div>'+
    uiScreen({title:t('gyms.title'),
      body:'<div class="gy-overview">'+uiStack(
        '<div class="gy-car" id="gycar" onscroll="gyMove()">'+cards+'</div>'+
        '<div class="gy-dots" id="gydots">'+G.map((g,i)=>'<button aria-label="'+uiAttr(gyName(g))+'" onclick="gySlide('+i+')"><b'+(i===at?' class="on"':'')+'></b></button>').join('')+
        '<button aria-label="'+uiAttr(t('gyms.add'))+'" onclick="gyNew()"><b'+(at===G.length?' class="on"':'')+'></b>'+icon('plus',16)+'</button></div>',
        '<div class="gy-now" id="gynow" aria-live="polite">'+gyNow(G[at])+'</div>',
        uiBtn(at<G.length?t('gyms.train'):t('gyms.add'),'gyTrain()','primary gy-go',' id="gygo"'))+
        '<div class="gy-kit" id="gykit">'+(G[at]?gyMachineRows(ids[at]):'')+'</div></div>'}));
}
function gySlide(i){
  const c=document.getElementById('gycar');c.scrollLeft=i*c.firstElementChild.offsetWidth;
}
/* The swipe: the gym in the middle stands full size, the others wait behind it, smaller and dim (only dim with reduced
   motion). The name, the dashes and the button follow. */
function gyMove(){
  const c=document.getElementById('gycar'), e=gyTop(); if(!c||!c.children.length||!e||e.screen!=='gyms')return;
  const w=c.firstElementChild.offsetWidth||1, x=c.scrollLeft/w, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  [].forEach.call(c.children,function(k,i){
    const d=Math.max(-1,Math.min(1,i-x)), n=k.firstElementChild;
    n.style.opacity=1-Math.abs(d)*.66;
    if(!calm)n.style.transform='translateX('+(d*7)+'%) scale('+(1-Math.abs(d)*.42)+')';
  });
  const ids=gymIds(), at=Math.max(0,Math.min(ids.length,Math.round(x))), id=ids[at]||'+';
  if(e.params.at===id)return;
  e.params.at=id;
  [].forEach.call(document.querySelectorAll('#gydots b'),function(b,i){b.classList.toggle('on',i===at)});
  const go=document.getElementById('gygo'); if(go)go.textContent=t(id==='+'?'gyms.add':'gyms.train');
  const kit=document.getElementById('gykit');if(kit)kit.innerHTML=id==='+'?'':gyMachineRows(id);
  const now=document.getElementById('gynow'); if(now)now.innerHTML=gyNow(id==='+'?null:gymFace(id));
}
function gyNew(){if(!proDoor('gyms'))go('gymName',{id:''})}
function gyTrain(){
  const ids=gymIds(), at=gyAt(ids); if(at>=ids.length){gyNew();return}
  gymPick(ids[at]);
  toast(t('gyms.picked',{name:gyName(gymFace(ids[at]))}),{kind:'ok'});
  if(ST.draft)openLog();else setTab('train');
}

/* ---------- 2. one gym's settings ---------- */
function gyWho(g){return'<div class="gy-who"><button type="button" class="gy-pic1" aria-label="'+uiAttr(t('gyms.picCh'))+'" onclick="'+uiAttr("go('gymPic',{id:'"+g.id+"'})")+'">'+gyImg(g,true)+'</button><b>'+esc(gyName(g))+'</b><small>'+esc([gymAddr(g.id),gymInfo(g.id).hours,g.desc].filter(Boolean).join(' · ')||t('gyms.noDesc'))+'</small>'+(gymInfo(g.id).osm?'<small class="gy-osm">'+esc(t('gyms.osm'))+'</small>':'')+'</div>'}
function viewGymSet(p){
  const id=p&&p.id; if(!gyLive(id))return viewGyms();
  const g=gymFace(id), n=gymMissing(gymState(id)).length;
  const row=(ic,label,to,value)=>uiRow({pic:icon(ic,22),raw:true,label:esc(label),value:value||'',onclick:to+",{id:'"+id+"'})",chev:true});
  return gyWrap('gy-set',uiScreen({title:t('gyms.set'),body:gyWho(g)+
    uiList([row('edit',t('gyms.rName'),"go('gymName'"),row('camera',t('gyms.rPic'),"go('gymPic'"),row('gym',t('gyms.rEq'),"go('gymMiss'",n?t('gyms.missN',{n:n}):t('gyms.all'))])+
    uiList([uiRow({pic:icon('calendar',22),raw:true,label:esc(t('gyms.fee')),sub:esc(gyFeeLine(id,true)),value:esc(gyFeeSum(id)),onclick:"go('gymFee',{id:'"+id+"'})",chev:true,attr:'id="gyfee_row"'})])+
    '<div class="k-stack"><div class="k-list gy-link" id="gylink">'+switchRow(t('gyms.link'),!!gymSpots()[id],'gyLink',{icon:'pin'})+'</div><p class="gy-nt">'+esc(t('gyms.linkSub'))+'</p></div>'+
    (gymIds().length>1?uiList([uiRow({pic:icon('trash',22),raw:true,label:esc(t('gyms.del')),cls:'gy-del',onclick:gyJs('gyDel',id)})]):'')}));
}
/* The one place the position is asked for. Switched off, the place is gone from the phone at once. */
async function gyLink(v){
  const id=((gyTop()||{}).params||{}).id; if(!gyLive(id))return;
  if(v!=='1'){gymSpotSet(id,null);if(GYM_HERE===id)GYM_HERE='';toast(t('gyms.linkOff'),{kind:'info'});render();return}
  if(typeof navigator==='undefined'||!navigator.geolocation){toast(t('gyms.linkNo'),{kind:'warn'});return}
  let p=null;
  try{p=await uiBusy('#gylink .swrow',()=>locPosition(true))}catch(e){toast(t('gyms.linkNo'),{kind:'warn'});return}
  const s=gymSpotOf(p);
  if(!s){toast(t('gyms.linkVague'),{kind:'warn'});renderBg();return}
  if(!gymSpotSet(id,s)){toast(t('gyms.linkFail'),{kind:'warn'});renderBg();return}
  GYM_HERE=id;toast(t('gyms.linkOk'),{kind:'ok'});renderBg();
}
function gyDel(id){
  confirmSheet(t('gyms.delQ',{name:gyName(gymFace(id))}),t('gyms.delB'),t('gyms.delOk'),function(){
    if(!gymDrop(id))return;
    gymSpotSet(id,null);gymAddrSet(id,'');gymInfoSet(id,{hours:'',osm:'',price:'',cur:'',until:'',remind:''});photoDel(gyPhotoId(id));if(GYM_HERE===id)GYM_HERE='';
    back();const e=gyTop();if(e&&e.screen==='gyms'){e.params.at='';render()}
  });
}

/* ---------- 3. name and description, typed on a screen ---------- */
const GY_NAME_MAX=40, GY_ADDR_MAX=120, GY_DESC_MAX=120, GY_HOURS_MAX=120;
function viewGymName(p){
  const id=p&&p.id||'', g=id&&gyLive(id)?gymFace(id):{name:'',desc:''}, info=id?gymInfo(id):{};
  const opt='<small class="gy-optl" aria-hidden="true">'+esc(t('gyms.opt'))+'</small>';
  const field=(fid,label,max,ph,val,sub)=>'<div class="k-field"><div class="gy-fl"><label class="k-flabel" for="'+fid+'">'+esc(label)+'</label>'+opt+'</div><input type="text" id="'+fid+'" maxlength="'+max+'" autocomplete="off" placeholder="'+uiAttr(ph)+'" value="'+esc(val)+'" oninput="uiDirty(this)">'+(sub?'<p class="gy-nt">'+esc(sub)+'</p>':'')+'</div>';
  const map=p&&p.osm||info.osm;
  return gyWrap('gy-name',uiScreen({title:t(id?'gyms.rName':'gyms.new'),body:'<div class="k-stack" id="gyform">'+
      uiList([uiRow({pic:icon('search',22),raw:true,label:esc(t('gyms.find')),sub:esc(map?t('gyms.fromMap'):t('gyms.findSub')),onclick:'gyFind()',chev:true,attr:'id="gy_find"'})])+
      '<p class="gy-or" aria-hidden="true">'+esc(t('gyms.orHand'))+'</p>'+
      '<label class="k-field"><span class="k-flabel">'+esc(t('gyms.name'))+'</span><input type="text" id="gy_n" maxlength="'+GY_NAME_MAX+'" autocomplete="off" placeholder="'+uiAttr(t('gyms.namePh'))+'" value="'+esc(g.name)+'" oninput="uiDirty(this)"></label>'+
      field('gy_a',t('gyms.addr'),GY_ADDR_MAX,t('gyms.addrPh'),id?gymAddr(id):'',t('gyms.addrSub'))+
      field('gy_h',t('gyms.hours'),GY_HOURS_MAX,t('gyms.hoursPh'),info.hours||'')+
      '<label class="k-field"><span class="k-flabel gy-fl"><span>'+esc(t('gyms.desc'))+'</span>'+opt+'</span><textarea id="gy_d" rows="3" maxlength="'+GY_DESC_MAX+'" placeholder="'+uiAttr(t('gyms.descPh'))+'" oninput="uiDirty(this)">'+esc(g.desc)+'</textarea></label>'+
      (map?'<p class="gy-osm">'+esc(t('gyms.osm'))+'</p>':'')+'</div>',
    bar:uiBtn(t('gyms.save'),'gyNameSave()','primary gy-go k-idle',' data-save')}));
}
function gyNameSave(){
  const e=gyTop(), id=e&&e.params.id||'', n=document.getElementById('gy_n'), name=(n?n.value:'').trim(), val=i=>((document.getElementById(i)||{}).value||'').trim(), desc=val('gy_d'), addr=val('gy_a'), hours=val('gy_h');
  const osm=e&&e.params.osm, keep=k=>{
    const ok=gymAddrSet(k,addr)&gymInfoSet(k,Object.assign({hours:hours},osm?{osm:osm}:{}));
    if(!ok&&(addr||hours))toast(t('gyms.linkFail'),{kind:'warn'});
  };
  if(!name){if(n)n.focus();return}
  if(!id&&!ownRoom('gyms')){uiFormKeep();proDoor('gyms');return}
  uiFormDone('gymname:'+id);
  if(id){gymSet(id,{name:name,desc:desc});keep(id);back();return}
  const made=gymAdd(name,desc);keep(made);
  NAV.pop();const u=gyTop();if(u&&u.screen==='gyms')u.params.at=made;
  go('gymSet',{id:made});
}
/* ---------- 3a. the map search (worker/gym-find.js): asked on Search only, as OpenStreetMap's server requires ---------- */
let GY_FOUND=[];
function gyFind(){uiFormKeep();haptic('tap');openSearch('gymFind')}   // what was typed is kept before the screen changes
const gyFoundRow=(r,i)=>uiRow({pic:icon(r.gym?'pin':'locate',22),raw:true,label:esc(r.name),sub:esc([r.addr,r.gym?r.hours:t('gyms.notGym')].filter(Boolean).join(' · ')),onclick:'gyFindPick('+i+')',cls:'gy-found'});
if(typeof searchDef==='function')searchDef('gymFind',{
  title:()=>t('gyms.findTitle'), placeholder:()=>t('gyms.findPh'), focus:true, submit:true, wait:()=>uiWaitIn(t('gyms.finding')),
  body:q=>q.trim()?'':'<p class="gy-nt gy-findhint">'+esc(t('gyms.findHint'))+'</p>',
  live:function(q,show){
    if(typeof signedIn==='function'&&!signedIn()){show(t('gyms.findSign'),true);return}
    api('gym/find?q='+encodeURIComponent(q.trim())+'&lang='+LANGUAGE()).then(function(j){
      GY_FOUND=(j&&j.rows)||[];
      if(!GY_FOUND.length){show(t('gyms.findNone'),true);return}
      show('<div class="gy">'+uiList(GY_FOUND.map(gyFoundRow))+'</div>');
    }).catch(function(){show(t('gyms.findFail'),true)});
  },
  foot:()=>'<div class="gy gy-findfoot">'+uiList([uiRow({pic:icon('edit',22),raw:true,label:esc(t('gyms.byHand')),onclick:'closeSearch()',chev:true})])+'<p class="gy-osm">'+esc(t('gyms.osm'))+'</p></div>'
});
/* OpenStreetMap writes the days in English (Mo-Fr 06:00-23:00): in Ukrainian they are written as the language does. */
function gyHoursSay(h){
  const en='Mo Tu We Th Fr Sa Su'.split(' '), mine=t('gyms.osmDays').split(' ');
  return String(h||'').replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g,d=>mine[en.indexOf(d)]||d).replace(/(\S)-(\S)/g,'$1–$2').replace(/;\s*/g,'; ');
}
/* A place picked: back on the form, its fields take the map's words, as if typed; the form's Save keeps them. */
function gyFindPick(i){
  const r=GY_FOUND[i]; if(!r)return;
  haptic('tap');closeSearch();
  const e=gyTop(); if(!e||e.screen!=='gymName')return;
  /* An address the map does not call a gym gives the address only: the name stays the person's. */
  e.params.osm=r.osm; e.params.fill=r.gym?{gy_n:r.name,gy_a:r.addr,gy_h:gyHoursSay(r.hours)}:{gy_a:r.addr};
  render();
}
/* After the form is drawn and its draft is back: what the map gave goes into the fields and counts as typed. */
function gyFillIn(e){
  const f=e&&e.params.fill; if(!f)return;
  delete e.params.fill;
  Object.keys(f).forEach(function(k){const el=document.getElementById(k);if(el&&f[k]){el.value=f[k];el.dispatchEvent(new Event('input',{bubbles:true}))}});
}
if(typeof uiFormDef==='function')uiFormDef('gymname',{get title(){return t('gyms.rName')},open:function(f,id){const k=String(id||'').slice(8);if(!k||gyLive(k))go('gymName',{id:k});else formDraftDrop(id)}});

/* ---------- 3b. the membership: on this phone only (core/gym-place.js), every field optional ---------- */
const GY_CURS=['NOK','SEK','DKK','EUR','UAH','PLN','GBP','USD'];
const GY_CUR_OF={NO:'NOK',SE:'SEK',DK:'DKK',UA:'UAH',PL:'PLN',GB:'GBP',US:'USD'};
/* The currency a new price starts in: the person's country, else the euro. */
function gyCurNow(){const l=typeof locPlace==='function'?locPlace(ST):null;return GY_CUR_OF[l&&l.country]||'EUR'}
function gyMoney(v,cur){
  try{return new Intl.NumberFormat(LANGUAGE()==='en'?'en-GB':'uk-UA',{style:'currency',currency:cur||'EUR',currencyDisplay:'narrowSymbol',maximumFractionDigits:0}).format(v)}
  catch(e){return fmtNum(Math.round(v))+' '+(cur||'')}
}
/* The row on the gym's settings: the price a month and the day it is paid until, or nothing. */
/* The currency by its name in the reader's language (the code alone is Latin on the Ukrainian page, and a code
   such as NOK reads as a price of ours in a store app). */
function gyCurName(k){
  try{const n=new Intl.DisplayNames([LANGUAGE()==='en'?'en':'uk'],{type:'currency'}).of(k);return n?n.charAt(0).toUpperCase()+n.slice(1):k}
  catch(e){return k}
}
function gyFeeSum(id){const f=gymInfo(id);return f.price>0?t('gyms.perMo',{sum:gyMoney(f.price,f.cur)}):''}
/* What the reminder says, in the week before the day and after it; '' at any other time or with the reminder off. */
const GY_REMIND_DAYS=7;
function gyFeeLine(id,short){
  const f=gymInfo(id), left=gymDaysLeft(f.until,today());
  if(left==null)return'';
  const date=fmtDate(f.until);
  if(!f.remind||left>GY_REMIND_DAYS)return t('gyms.untilD',{date:date});
  return left<0?t(short?'gyms.endedS':'gyms.ended',{date:date}):left===0?t(short?'gyms.endsTodayS':'gyms.endsToday'):t(short?'gyms.endsInS':'gyms.endsIn',{n:left});
}
/* The reminder is on and the day is a week away or past: the cards say so under the gym's name. */
function gyFeeDue(id){const f=gymInfo(id), left=gymDaysLeft(f.until,today());return!!f.remind&&left!=null&&left<=GY_REMIND_DAYS}
function viewGymFee(p){
  const id=p&&p.id; if(!gyLive(id))return viewGyms();
  const f=gymInfo(id), cur=f.cur||gyCurNow(), c=gymCost(f.price,ST.sessions,id,today());
  const opt='<small class="gy-optl" aria-hidden="true">'+esc(t('gyms.opt'))+'</small>';
  const cost=c?'<div class="gy-cost" role="group" aria-label="'+uiAttr(t('gyms.fee'))+'">'+
      '<div><b>'+esc(gyMoney(c.year,cur))+'</b><span>'+esc(t('gyms.year'))+'</span></div>'+
      (c.perVisit!=null?'<div><b>'+esc(gyMoney(c.perVisit,cur))+'</b><span>'+esc(t('gyms.visit'))+'</span></div>':'')+'</div>'+
      '<p class="gy-nt">'+esc(c.perVisit!=null?t('gyms.costHow',{price:gyMoney(f.price,cur),months:c.months,n:c.visits,per:gyMoney(c.perVisit,cur)}):t('gyms.noVisits'))+'</p>':'';
  return gyWrap('gy-fee',uiScreen({title:t('gyms.fee'),body:'<div class="k-stack">'+
      '<div class="k-stack" id="gyfeef">'+
        '<div class="gy-pricebox"><div class="k-field grow"><div class="gy-fl"><label class="k-flabel" for="gy_p">'+esc(t('gyms.price'))+'</label>'+opt+'</div><input type="text" inputmode="decimal" id="gy_p" maxlength="9" autocomplete="off" placeholder="'+uiAttr(t('gyms.pricePh'))+'" value="'+esc(f.price>0?String(f.price):'')+'" oninput="uiDirty(this)"></div>'+
        '<div class="k-field"><label class="k-flabel" for="gy_c">'+esc(t('gyms.cur'))+'</label><select id="gy_c" onchange="uiDirty(this)">'+GY_CURS.map(k=>'<option value="'+k+'"'+(k===cur?' selected':'')+'>'+esc(gyCurName(k))+'</option>').join('')+'</select></div></div>'+
        '<div class="k-field"><div class="gy-fl"><label class="k-flabel" for="gy_u">'+esc(t('gyms.until'))+'</label>'+opt+'</div><input type="date" id="gy_u" value="'+esc(f.until||'')+'" onchange="uiDirty(this)" oninput="uiDirty(this)"></div>'+
      '</div>'+
      /* The reminder is part of the form, saved with it: its switch flips a box the draft keeps, Save writes it. */
      '<div class="k-list gy-link" id="gyremind">'+switchRow(t('gyms.remind'),!!f.remind,'gyRemindTap',{icon:'bell',sub:t('gyms.remindSub')})+
        '<input type="checkbox" id="gy_r" hidden'+(f.remind?' checked':'')+' aria-hidden="true" tabindex="-1"></div>'+
      cost+'<p class="gy-nt">'+esc(t('gyms.onPhone'))+'</p></div>',
    bar:uiBtn(t('gyms.save'),'gyFeeSave()','primary gy-go k-idle',' data-save')}));
}
/* A price as people type it: «450», «450,50», «1 200». Anything else is no price. */
function gyPriceOf(s){
  const v=Number(String(s||'').replace(/[\s\u00a0]/g,'').replace(',','.'));
  return isFinite(v)&&v>0&&v<1e6?Math.round(v*100)/100:0;
}
function gyFeeSave(){
  const e=gyTop(), id=e&&e.params.id; if(!gyLive(id))return;
  const val=i=>((document.getElementById(i)||{}).value||'').trim(), price=gyPriceOf(val('gy_p')), until=/^\d{4}-\d{2}-\d{2}$/.test(val('gy_u'))?val('gy_u'):'';
  if(val('gy_p')&&!price){const i=document.getElementById('gy_p');if(i)i.focus();return}
  const remind=!!until&&!!(document.getElementById('gy_r')||{}).checked;
  if(!gymInfoSet(id,{price:price||'',cur:price?val('gy_c'):'',until:until,remind:remind})){toast(t('gyms.linkFail'),{kind:'warn'});return}
  uiFormDone('gymfee:'+id);haptic('ok');back();
}
function gyRemindTap(){
  const box=document.getElementById('gy_r'), sw=document.querySelector('#gyremind .swrow'), u=document.getElementById('gy_u'); if(!box||!sw)return;
  if(!box.checked&&!(u&&u.value)){toast(t('gyms.remindNeed'),{kind:'info'});if(u)u.focus();return}
  box.checked=!box.checked;sw.setAttribute('aria-checked',String(box.checked));
  haptic('tap');uiDirty(box);box.dispatchEvent(new Event('input',{bubbles:true}));
}
/* The form drawn again from its draft: the switch says what the box says. */
function gyRemindSync(){const box=document.getElementById('gy_r'), sw=document.querySelector('#gyremind .swrow');if(box&&sw)sw.setAttribute('aria-checked',String(box.checked))}
if(typeof uiFormDef==='function')uiFormDef('gymfee',{get title(){return t('gyms.fee')},open:function(f,id){const k=String(id||'').slice(7);if(gyLive(k))go('gymFee',{id:k});else formDraftDrop(id)}});

/* ---------- 4. the photo ---------- */
function viewGymPic(p){
  const id=p&&p.id; if(!gyLive(id))return viewGyms();
  const g=gymFace(id), on=k=>g.own?k==='own':k===g.pic;
  const own=g.has?'<div class="gy-ownbox"><button type="button" class="gy-pt'+(on('own')?' on':'')+'" aria-pressed="'+on('own')+'" aria-label="'+uiAttr(t('gyms.ownHas'))+'" onclick="'+gyJs('gyPic',id,'own')+'"><img data-photo="'+esc(gyPhotoId(id))+'" alt=""></button>'+
    '<button type="button" class="gy-gear" aria-label="'+uiAttr(t('gyms.ownDel'))+'" onclick="'+gyJs('gyOwnDel',id)+'">'+icon('trash',20)+'</button></div>':'';
  return gyWrap('gy-pic',uiScreen({title:t('gyms.pic'),body:'<div class="gy-pgrid">'+
    '<button type="button" class="gy-pt gy-own" onclick="'+gyJs('gyOwn',id)+'">'+icon('camera',22)+'<span>'+esc(t(g.has?'gyms.ownNew':'gyms.ownPick'))+'</span></button>'+own+
    GYM_PICS.map(k=>'<button type="button" class="gy-pt gy-ours'+(on(k)?' on':'')+'" aria-pressed="'+on(k)+'" aria-label="'+uiAttr(gyT('gyms.pic.'+k))+'" onclick="'+gyJs('gyPic',id,k)+'"><img class="gy-sc" src="/img/places/'+k+'-s.webp" alt="" loading="lazy" decoding="async"><b>'+esc(gyT('gyms.pic.'+k))+'</b></button>').join('')+'</div>'}));
}
function gyPic(id,k){gymSet(id,{pic:k});haptic('tap');back()}
/* Drawn again through a canvas (photoShrink), so where and with what it was taken stays behind; kept in the phone's own
   store and never sent. The gym's record says only that there is one. */
function gyOwn(id){
  const i=document.createElement('input');i.type='file';i.accept='image/'+'*';i.hidden=true;
  i.onchange=function(){const f=i.files&&i.files[0];i.remove();if(f)gyOwnKeep(id,f)};
  document.body.appendChild(i);i.click();
}
async function gyOwnKeep(id,f){
  try{await photoPut(gyPhotoId(id),await photoShrink(f))}catch(e){toast(t('gyms.ownFail'),{kind:'warn'});return}
  if(!gyLive(id))return;
  gymSet(id,{pic:'own',has:true});
  const e=gyTop();if(e&&e.screen==='gymPic')back();else renderBg();
}
function gyOwnDel(id){
  confirmSheet(t('gyms.ownDel')+'?',t('gyms.ownDelB'),t('gyms.delOk'),function(){photoDel(gyPhotoId(id));gymSet(id,gymFace(id).own?{pic:'',has:false}:{has:false});render()});
}

/* ---------- 5. what is missing ---------- */
/* One category as the tiles and its own page count it. */
function gyCount(g,miss,c){
  const gone=c.items.filter(i=>!gymHasItem(g,i,miss));
  return{gone:gone,n:gone.length,m:c.items.length,none:gone.length===c.items.length};
}
const gySay=(x,name)=>x.none?t('gyms.catNone',{name:name}):x.n?t('gyms.catN',{name:name,n:x.n,m:x.m}):t('gyms.catAll',{name:name});
function viewGymMiss(p){
  const id=p&&p.id; if(!gyLive(id))return viewGyms();
  const g=gymState(id), miss=gymMissing(g);
  const tiles=GYM_CATS.map(function(c){
    const x=gyCount(g,miss,c), name=gyT('gyms.cat.'+c.id);
    return'<button type="button" class="gy-tile'+(x.none?' off':'')+'" aria-label="'+uiAttr(gySay(x,name))+'" onclick="'+uiAttr("go('gymCat',{id:'"+id+"',cat:'"+c.id+"'})")+'">'+stationPic(c.items[0])+
      '<b>'+esc(name)+'</b><span class="gy-seg" aria-hidden="true">'+c.items.map(i=>'<s'+(x.gone.indexOf(i)>=0?' class="x"':'')+'></s>').join('')+'</span></button>';
  }).join('');
  return gyWrap('gy-miss',uiScreen({title:t('gyms.miss'),body:uiStack(p.groups?gyClasses(id):'', '<div class="gy-grid">'+tiles+'</div>',p.groups?'':gyClasses(id)),
    bar:uiBtn(miss.length?t('gyms.doneN',{n:miss.length}):t('gyms.doneAll'),'navBack()','primary gy-go')}));
}
function viewGymCat(p){
  const id=p&&p.id, c=p&&gymCat(p.cat); if(!gyLive(id)||!c)return viewGyms();
  const g=gymState(id), miss=gymMissing(g), x=gyCount(g,miss,c), home=c.id==='home';
  const it=i=>{const gone=x.gone.indexOf(i)>=0;
    return'<button type="button" class="gy-it'+(gone?' no':'')+(home?' h':'')+'" aria-pressed="'+(home?!gone:gone)+'" onclick="'+gyJs('gyTick',id,i)+'">'+stationPic(i)+'<span>'+esc(gyItem(i))+'</span><i aria-hidden="true">'+icon(home?'check':'close',15)+'</i></button>'};
  const grid=l=>'<div class="gy-grid">'+l.map(it).join('')+'</div>';
  return gyWrap('gy-cat',uiScreen({title:gyT('gyms.cat.'+c.id),body:
    '<div class="k-list gy-link">'+switchRow(t('gyms.inGym'),!x.none,'gyCatSet',{sub:x.none?t('gyms.subNone'):x.n?t('gyms.subN',{n:x.n,m:x.m}):t('gyms.subAll')})+'</div>'+
    '<div class="k-stack"><p class="gy-nt">'+esc(t(home?'gyms.tapHave':'gyms.tapGone'))+'</p>'+
    (c.subs?c.subs.map(s=>'<div class="k-group"><div class="k-sec">'+esc(gyT('gyms.sub.'+s.id))+'</div>'+grid(s.items)+'</div>').join(''):grid(c.items))+'</div>',
    bar:uiBtn(t('gyms.done'),'navBack()','primary gy-go')}));
}
function gyTick(id,i){const g=gymState(id);haptic('tap');gymMark(id,[i],gymHasItem(g,i));gyCatDraw()}
/* A tap changes the marks and the count; the pictures stay the same elements, so nothing blinks and the page holds still
   (Ivan's recording, 22 Dec: «Лагає, стрибає, дьоргається»). */
function gyCatDraw(){
  const now=document.querySelector('#view .gy-cat'); if(!now){render();return}
  const box=document.createElement('div'); box.innerHTML=tr(viewGymCat((gyTop()||{}).params));
  const a=[...now.querySelectorAll('.gy-it')], b=[...box.querySelectorAll('.gy-it')], la=now.querySelector('.gy-link'), lb=box.querySelector('.gy-link');
  if(!la||!lb||a.length!==b.length){render();return}
  a.forEach(function(e,i){e.className=b[i].className;e.setAttribute('aria-pressed',b[i].getAttribute('aria-pressed'))});
  la.replaceWith(lb);
}
/* The whole category at once. Switched back on while the app is still open, it is as it was before, thing by thing. */
const GY_WAS={};
function gyCatSet(v){
  const p=(gyTop()||{}).params||{}, c=gymCat(p.cat), k=p.id+'|'+p.cat; if(!gyLive(p.id)||!c)return;
  haptic('tap');
  if(v==='1'){
    gymMark(p.id,c.items,false);
    const was=GY_WAS[k]; if(was&&was.length)gymMark(p.id,was,true);
  }else{
    const g=gymState(p.id);GY_WAS[k]=gyCount(g,gymMissing(g),c).gone;
    gymMark(p.id,c.items,true);
  }
  gyCatDraw();
}

/* ---------- where the phone is, for the day card ----------
   Only when a gym is linked and the browser says the position is already allowed: this never brings up the question.
   The reading picks the gym (GYM_HERE) and is dropped. */
const GY_LOOK_MS=300000;
let GY_LOOKT=0;
async function gyLook(){
  const spots=gymSpots();
  if(ST.draft||!Object.keys(spots).length||Date.now()-GY_LOOKT<GY_LOOK_MS)return;
  if(typeof navigator==='undefined'||!navigator.geolocation||!navigator.permissions)return;
  GY_LOOKT=Date.now();
  let here='';
  try{
    if((await navigator.permissions.query({name:'geolocation'})).state!=='granted')return;
    const G={};gymIds().forEach(i=>{G[i]={}});
    here=gymAtSpot(spots,G,await locPosition(true));
  }catch(e){here=''}
  if(here!==GYM_HERE){GYM_HERE=here;renderBg()}
}
/* After every draw (app.js): the cards stand on their card, the form gets back what was typed, the day card looks where
   the phone is. */
function gymsAfterRender(now){
  if(now==='gyms'){
    const c=document.getElementById('gycar');
    if(c&&c.firstElementChild){c.scrollLeft=gyAt(gymIds())*c.firstElementChild.offsetWidth;gyMove()}
  }
  if(now==='gymName'){uiFormDraft('gymname:'+(gyTop().params.id||''),'#gyform');gyFillIn(gyTop())}
  if(now==='gymFee'){uiFormDraft('gymfee:'+gyTop().params.id,'.gy-fee .k-screen');gyRemindSync()}
  if(!now&&document.querySelector('.gy-hit'))gyLook();
}

/* A station can carry several exercises. Keep explicit movement exclusions
   (no) separate from equipment (lack / have) and whole classes (eq). */
const GY_DEFAULT_MACHINES=['s_leg_press','s_lat_pulldown','s_seated_leg_curl','s_leg_extension',
  's_chest_supported_row','s_pec_deck','s_machine_chest_press','s_machine_shoulder_press',
  's_hack_squat','s_seated_calf_raise','s_seated_machine_row','s_assisted_pull_up'];
function gymClassOn(k,id){
  const g=gymState(id), miss=gymMissing(g);
  return g.eq[k]!==false&&(!GYM_CLASS[k]||GYM_CLASS[k].some(i=>!miss.includes(i)));
}
function gymEq(k,id){
  if(!gyLive(id))return;
  const on=gymClassOn(k,id);
  if(!on&&gymState(id).eq[k]!==false)gymMark(id,GYM_CLASS[k],false);
  else{gymEdit(id).eq[k]=!on;save()}
  render();
}
function gymNo(id,ex){
  if(!gyLive(id))return;
  const g=gymEdit(id), i=g.no.indexOf(ex);
  if(i<0)g.no.push(ex);else g.no.splice(i,1);
  save();render();
}
function gymAddNo(id){
  pickExercise(ex=>{
    if(!gyLive(id))return;
    if(!gymState(id).no.includes(ex))gymNo(id,ex);
  });
  window.__pickeq='=machine';fillPick();
}
/* What is missing and stands behind no machine of the list: a whole group as one row, anything else as itself, so the
   number on top is the number of rows that say "Missing". covered: the things the machine rows already name. */
function gyMissRows(id,covered){
  const g=gymState(id), groups=EQ_CLASSES.filter(([k])=>k!=='machine'&&!gymClassOn(k,id));
  const inGroup=groups.concat(g.eq.machine===false?[['machine']]:[]).reduce((s,[k])=>s.concat(GYM_CLASS[k]||[]),[]);
  const row=(label,pic,onclick)=>uiRow({cls:'gymrow gymgone wk-wrap',pic,label,value:t('gymkit.gone'),onclick,chev:true});
  return groups.map(([k,label])=>row(label,eqFilterPic(k),"go('gymMiss',{id:'"+id+"',groups:true})"))
    .concat(gymMissing(g).filter(i=>!inGroup.includes(i)&&!covered.has(i)).map(function(i){
      const c=GYM_CATS.find(x=>x.items.includes(i));
      return row(gyItem(i),stationPic(i),c?"go('gymCat',{id:'"+id+"',cat:'"+c.id+"'})":"go('gymMiss',{id:'"+id+"'})");
    }));
}
function gyKitSummary(g,all,count){
  if(!count)return t('gymkit.all');
  const gone=all.filter(e=>g.no.includes(e.id)||g.eq[e.eq]===false||gymNeedMiss(e,g).length);
  return t('gymkit.summary',{count,n:gone.length});
}
function gyMachineRows(id){
  const g=gymState(id), all=allEx(), used=new Map(), planned=new Set();
  for(const s of ST.sessions)for(const e of s.entries||[])used.set(e.exId,(used.get(e.exId)||0)+1);
  for(const m of ST.mesos||[])for(const d of m.days||[])for(const slot of d.slots||[])planned.add(slot.exId);
  const picks=all.filter(e=>e.eq==='machine'&&(used.has(e.id)||planned.has(e.id)||GY_DEFAULT_MACHINES.includes(e.id)))
    .sort((a,b)=>Number(planned.has(b.id))-Number(planned.has(a.id))||(used.get(b.id)||0)-(used.get(a.id)||0)||exShown(a).localeCompare(exShown(b)));
  const covered=new Set(), ids=[...new Set(g.no.concat(picks.map(e=>e.id)))], off=g.eq.machine===false;
  const rows=ids.map(exById).filter(Boolean).map(e=>{
    const gone=g.no.includes(e.id), miss=gymNeedMiss(e,g), on=!gone&&!miss.length&&g.eq[e.eq]!==false;
    miss.forEach(i=>covered.add(i));
    const station=stationNeed(e).find(i=>GYM_GEAR.includes(i));
    const cat=GYM_CATS.find(c=>c.items.includes(miss[0]));
    const click=gone||!miss.length?'gymNo('+JSON.stringify(id)+','+JSON.stringify(e.id)+')':
      cat?"go('gymCat',{id:'"+id+"',cat:'"+cat.id+"'})":"go('gymMiss',{id:'"+id+"'})";
    return {on,html:uiRow({cls:'gymrow wk-wrap',pic:station?stationPic(station):exPic(e,44,{fig:1}),
      label:exShown(e),sub:miss.length?t('gymkit.station',{name:gyItem(miss[0])}):'',value:t(on?'gymkit.here':'gymkit.gone'),
      onclick:click,attr:'aria-pressed="'+on+'"'+(off?' disabled':'')})};
  }).sort((a,b)=>Number(a.on)-Number(b.on));
  const other=gyMissRows(id,covered);
  return uiStack('<div class="gy-summary" role="status">'+esc(gyKitSummary(g,all,other.length+rows.filter(r=>!r.on).length))+'</div>',other.length?uiList(other):'',
    '<div><h3>'+esc(t('gymkit.machines'))+'</h3><p class="gy-nt">'+esc(t(off?'gymkit.disabled':'gymkit.first'))+'</p></div>',
    off?uiBtn(t('gymkit.groups'),"go('gymMiss',{id:'"+id+"',groups:true})"):'',
    uiList(rows.map(r=>r.html)),off?'':uiBtn(t('gymkit.another'),gyJs('gymAddNo',id)));
}
function gyClasses(id){
  return '<div class="gy-classes"><h3>'+esc(t('gymkit.groups'))+'</h3>'+uiList(EQ_CLASSES.map(([k,label])=>{
    const on=gymClassOn(k,id);
    return uiRow({cls:'gp '+(on?'on':'off'),label,pic:eqFilterPic(k),value:t(on?'gymkit.here':'gymkit.gone'),
      attr:'aria-pressed="'+on+'"',onclick:gyJs('gymEq',k,id)});
  }))+'</div>';
}
