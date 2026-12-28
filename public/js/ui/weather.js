/* OVERHUMAN — the weather for a ride, a run or a swim outside: one line on the day's card, the rest behind a tap.

   Ivan, 28 Dec: «погода клас». What the forecast says is domain/weather.js, the place and the last forecast are
   core/weather-place.js (this phone only), the way out is worker/weather.js. Here it is drawn and asked for.

     wxLine(sport,date,id)   the line; '' indoors, signed out, switched off or further than the forecast reads
     wxHint(sport)           another day is better for this week's long one: a card with one tap to move it
     wxRow(sport)            the way in from the sport's page, also when it is off
     go('weather',{sport,date,id})   the screen: the hours, the hazards, the days ahead, the place and the switch

   Asked for only when a line or the screen is being looked at and the copy has run out: nothing on a timer. The phone's
   location is read again once each time the app comes to the front with the weather in sight, only where it is already
   allowed, and a new forecast is asked for only when the person has moved (WX_MOVED_KM); no longer allowed: forgotten. The line keeps
   its height from the first draw, so nothing jumps when the forecast arrives. */
let WXBUSY=false, WXTRY=0, WXHOLD=false, WXSHOWN=false;
const WX_RETRY_MS=10*60e3;
const wxOutside=sc=>WX_SPORTS.indexOf(sc)>=0&&(spdPlace(sc)==='out'||spdPlace(sc)==='open');
const wxT=t0=>{const d=new Date(t0);return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const wxDeg=v=>{v=Math.round(v);return(v<0?'−':'')+Math.abs(v)+'°'};
const wxK=(key,p)=>t(key,p);            // a key made from an id: wx.h.<hazard>, .s., .d., .in.<sport> (FAMILIES, test/strings.test.js)
const wxMs=v=>t('wx.ms',{v:fmtNum(Math.round(v))});
const wxMm=v=>v<0.05?t('wx.dry'):t('wx.mm',{v:fmtNum(Math.round(v*10)/10)});
const wxMin=id=>{const x=id&&calGet(id);return x?calPlan(x).min:null};
const WX_MOVED_KM=3;
let WXREAD=false;                                      // the location was read since the app came to the front
/* What the phone says now: a place, 'no' when it is no longer allowed, null when it cannot be told without asking. */
async function wxWhere(){
  try{
    if(!navigator.geolocation||!navigator.permissions)return null;
    const s=(await navigator.permissions.query({name:'geolocation'})).state;
    return s==='denied'?'no':s==='granted'?await locPosition(false,true):null;
  }catch(e){return null}
}
function wxNeed(){
  if(!wxOn()||WXBUSY||!signedIn()||document.hidden)return;
  const m=wxMine(), look=wxHere()&&!WXREAD, stale=()=>Date.now()>=WXTRY&&!(m.fc&&m.fc.exp>Date.now())&&navigator.onLine!==false;
  if(!look&&!stale())return;
  WXBUSY=true;
  (async function(){
    let lat=m.lat, lon=m.lon, moved=false;
    if(look){
      WXREAD=true;
      const p=await wxWhere(); if(wxMine()!==m)return;
      if(p==='no'){wxForget();return}
      if(p&&locKm(m.lat,m.lon,p.lat,p.lon)>=WX_MOVED_KM){moved=true;WXTRY=0;lat=wxCoarse(p.lat);lon=wxCoarse(p.lon)}
    }
    if(!moved&&!stale())return;
    let fc=null;
    try{
      const r=await api('weather',{method:'POST',body:{lat:lat,lon:lon}});
      if(!r||!Array.isArray(r.rows)||!r.rows.length)throw new Error('weather');
      /* the service was down and an old copy came: shown with its own time, asked again a little later */
      if(r.old)WXTRY=Date.now()+WX_RETRY_MS;
      fc={rows:r.rows,upd:r.upd,exp:r.exp,at:Date.now()};
    }catch(e){WXTRY=Date.now()+WX_RETRY_MS}
    if(wxMine()!==m)return;                            // changed or switched off meanwhile
    if(moved)wxSetPlace(lat,lon,'');                   // the old place's forecast says nothing about here
    if(fc)wxKeep(lat,lon,fc);
  })().then(function(){WXBUSY=false;if(wxMine()===m&&wxFc(Date.now())&&!stale())return;WXHOLD=!WXSHOWN;renderBg()});
}
document.addEventListener('visibilitychange',function(){if(document.hidden)return;WXREAD=false;if(document.querySelector('.wx-line,.wx-top'))wxNeed()});

/* ---------- the line ---------- */
const WX_HIC={thunder:'thunder',ice:'snow',wind:'wind',heat:'sun',cold:'snow',rain:'rain'};
function wxIc(r){
  const s=r.s||'', night=/_night|_polartwilight/.test(s)||r.dark;
  return/thunder/.test(s)?'thunder':/snow|sleet/.test(s)?'snow':/rain/.test(s)?'rain':/clearsky|fair/.test(s)?(night?'night':'sun'):'cloud';
}
function wxWhen(h,d){
  if(d.kind==='day')return'';
  const s=h.spans, all=d.rows.length&&s.length===1&&s[0][0]===d.rows[0].t&&s[0][1]===d.rows[d.rows.length-1].t+WX_H;
  return all?t('wx.spanAll'):s.length>WX.SPANS?t('wx.spanMany'):s.map(x=>t('wx.span',{from:wxT(x[0]),to:wxT(x[1])})).join(', ');
}
/* {ic, text, warn}: the day in a few words, the hazard first. */
function wxSay(d,line){
  const h=d.haz[0], w=d.win, best=w?t('wx.best',{from:wxT(w.from),to:wxT(w.to)}):'';
  if(h)return{ic:WX_HIC[h.k],warn:true,text:[line?wxK('wx.s.'+h.k):wxK('wx.h.'+h.k),best||wxWhen(h,d)].filter(Boolean).join(' · ')};
  if(d.kind==='day')return{ic:d.p>=1?'rain':'cloud',text:[wxDeg(d.lo)+'…'+wxDeg(d.hi),d.p>=0.1?wxMm(d.p):''].filter(Boolean).join(' · ')};
  const r=w&&d.rows.find(x=>x.t===w.from);
  return w?{ic:wxIc(r),text:wxDeg(w.c)+' · '+best}:{ic:'cloud',text:t('wx.noneCap')};
}
const wxOpen=(sport,date,id)=>"go('weather',{sport:'"+sport+"',date:'"+date+"'"+(id?',id:'+calArg(id):'')+'})';
function wxLine(sport,date,id){
  if(!signedIn()||wxOff()||!wxInRange(date)||!wxOutside(sport))return'';
  const line=(ic,text,cls)=>'<button type="button" class="wx-line'+(cls||'')+'"'+sportAttr(sport)+' onclick="'+uiAttr(wxOpen(sport,date,id))+'">'+(ic?icon(ic,18):'')+'<span>'+text+'</span>'+icon('fwd',14)+'</button>';
  if(!wxOn())return line('sun',esc(t('wx.ask')));
  wxNeed();
  const d=wxFor(sport,date,wxMin(id)); if(d){const s=wxSay(d,true);return line(s.ic,esc(s.text),s.warn?' warn':'')}
  if(WXBUSY)return line('',uiWaitIn(t('wx.loading')));
  return line('cloud',esc(t(wxFc(Date.now())&&date===today()?'wx.late':'wx.none')));
}

/* ---------- another day ---------- */
const wxName=x=>{const p=stpOn(x.sport);return p&&x.prep&&x.prep.id===p.id?spdOf(p,x).name:calName(x)};
/* p: at the workout itself, its name and day are above. */
function wxBetterCard(x,b,p){
  const w=b.day.win, y=b.swap&&calGet(b.swap), facts=[w?wxDeg(w.c)+' · '+t('wx.best',{from:wxT(w.from),to:wxT(w.to)}):wxSay(b.day).text,y?t('wx.swap',{name:wxName(y)}):''].filter(Boolean);
  return'<div class="card wx-better"'+sportAttr(x.sport)+'>'+(p?'':'<span class="sm muted">'+esc(t('wx.betterOf',{name:wxName(x),was:calDate(x.date,1)}))+'</span>')+'<b>'+esc(t('wx.betterT',{day:calDate(b.date,1)}))+'</b><p class="sm muted">'+esc(facts.join(' · '))+'</p>'+
    uiBtn(t('wx.move',{day:calDate(b.date,1)}),'wxMove('+calArg(x.id)+",'"+b.date+"')",'','id="wx_move"')+'</div>';
}
/* This week's long workout, when another day is clearly better. A card that would push the page down because the forecast
   has just arrived waits for the next tap (WXHOLD); one already on the page stays (WXSHOWN). */
function wxHint(sport){
  if(BGNOW&&WXHOLD)return'';WXHOLD=false;WXSHOWN=false;
  if(!signedIn()||!wxOn()||!wxOutside(sport))return'';
  const T=today(), end=addDays(weekStart(T),6);
  for(const x of calList().filter(y=>y.sport===sport&&y.date>=T&&y.date<=end)){const b=wxBetter(x);if(b){WXSHOWN=true;return wxBetterCard(x,b)}}
  return'';
}
/* The person's own tap; asked again at that moment, and Undo puts both days back. */
function wxMove(id,date){
  const x=calGet(id), b=x&&wxBetter(x); if(!b||b.date!==date){render();return}
  let was=[];
  if(b.swap)was=stpSwap(id,b.swap);
  else{const r=calMove(id,date);if(r)was=[{date:x.date,skip:x.skip,id:x.id,at:r.at}]}
  if(!was.length)return;
  const n=NAV[NAV.length-1], par=n&&n.screen==='weather'?n.params:null, old=par&&par.date;if(par)par.date=date;
  haptic('ok');render();
  toast(t('wx.moved',{day:calDate(date,1)}),{kind:'ok',action:{label:t('cal.undo'),fn(){calUndo(was);if(par)par.date=old;render()}}});
}

/* ---------- the way in ---------- */
function wxRow(sport){
  if(!signedIn()||WX_SPORTS.indexOf(sport)<0)return'';
  return uiRow({raw:true,pic:uiPic('sun'),label:esc(t('wx.rowT')),sub:wxOn()&&!wxHere()?'<span translate="no">'+esc(wxMine().name)+'</span>':esc(t(wxOff()?'wx.rowOff':wxOn()?'wx.mine':'wx.rowSub')),chev:true,onclick:wxOpen(sport,today())});
}

/* ---------- the screen ---------- */
function wxHazCard(h,d,x,sport){
  const L=d.rows, hot=Math.max(...L.map(r=>Math.max(wxFelt(r),r.hi==null?-99:r.hi))), low=Math.min(...L.map(wxFelt)), g=L.filter(r=>r.g!=null).map(r=>r.g), top=Math.round(Math.max(...g,0)), when=wxWhen(h,d);
  const say=h.k==='wind'?g.length?t('wx.d.wind',{v:fmtNum(top)}):t('wx.windN',{v:fmtNum(Math.round(Math.max(...L.map(r=>r.w))))}):wxK('wx.d.'+h.k,{v:wxDeg(h.k==='cold'?low:hot)});
  return'<div class="card wx-haz"><b>'+icon(WX_HIC[h.k],20)+'<span>'+esc(when?t('wx.hAt',{what:wxK('wx.h.'+h.k),when:when}):wxK('wx.h.'+h.k))+'</span></b><p class="sm">'+esc(say)+'</p></div>';
}
/* The same workout indoors. The place is one standing choice per sport, so it is offered on the day itself: made for Wednesday
   it would move today's workout inside too. The card of a plan turns to the indoor place, a workout of its own starts there. */
function wxIndoorBtn(sport,x){
  if(!x||x.fact||x.skip||x.date!==today())return'';
  const P=SPD_PL[sport], to=sport==='swim'?P.def:P.alt, plan=stpOn(sport)&&x.prep;
  return plan||!smoRun()?uiBtn(wxK('wx.in.'+sport),plan?"wxIndoor('"+sport+"')":"cardioOpen({k:'"+P.k[to]+"',plan:"+calArg(x.id)+'})','','id="wx_in"'):'';
}
function wxIndoor(sport){const P=SPD_PL[sport];back();spdPlaceTo(sport==='swim'?P.def:P.alt,sport)}
function wxHours(d){
  const w=d.win, p=d.rows.reduce((a,r)=>a+r.p,0);
  return'<div class="k-group"><div class="k-sec">'+esc(t('wx.hoursT'))+'</div><div class="card wx-hrs" role="img" aria-label="'+esc(t('wx.hoursA',{lo:wxDeg(d.lo),hi:wxDeg(d.hi),rain:p>=0.1?t('wx.rainSum',{v:fmtNum(Math.round(p*10)/10)}):t('wx.dryDay')}))+'">'+d.rows.map(r=>
    '<div class="wx-h'+(w&&r.t>=w.from&&r.t<w.to?' on':'')+(r.hz.length?' warn':'')+'"><small>'+esc(wxT(r.t).replace(/^0?(\d+):00$/,'$1'))+'</small>'+icon(r.hz.length?WX_HIC[WX_ORDER.find(k=>r.hz.indexOf(k)>=0)]:wxIc(r),18)+'<b>'+wxDeg(r.c)+'</b></div>').join('')+'</div></div>';
}
function wxFacts(d,sun){
  const w=d.win, c=(l,v)=>'<div><span>'+esc(l)+'</span><b>'+esc(v)+'</b></div>', to=(a,b)=>wxDeg(a)===wxDeg(b)?wxDeg(a):wxDeg(a)+'…'+wxDeg(b);
  const light=sun.rise&&sun.set?wxT(sun.rise)+'–'+wxT(sun.set):t(sun.up?'wx.allSun':'wx.noSun');
  return(w?'<div class="k-group"><div class="k-sec">'+esc(t('wx.then'))+'</div>':'')+'<div class="card wx-facts">'+(w?c(t('wx.temp'),wxDeg(w.c))+c(t('wx.feels'),wxDeg(w.f))+c(t('wx.wind'),wxMs(w.w))+(w.g!=null?c(t('wx.gust'),wxMs(w.g)):'')+c(t('wx.rain'),wxMm(w.p)):
    c(t('wx.temp'),to(d.lo,d.hi))+c(t('wx.wind'),wxMs(Math.max(...d.rows.map(r=>r.w))))+c(t('wx.rain'),wxMm(d.rows.reduce((a,r)=>a+r.p,0))))+c(t('wx.light'),light)+'</div>'+(w?'</div>':'');
}
function wxDays(sport,cur,min){
  const T=today(), rows=[];
  for(let i=0;i<=WX.DAYS;i++){
    const k=addDays(T,i), d=wxFor(sport,k,min); if(!d)continue;
    const s=wxSay(d);
    rows.push(uiRow({raw:true,cls:'wk-wrap wx-day'+(s.warn?' warn':''),pic:'<span class="k-ic" aria-hidden="true">'+icon(s.ic,20)+'</span>',label:esc(calDate(k,1)),sub:esc(s.text),end:k===cur?icon('check',18):'',attr:k===cur?'aria-current="date"':'',onclick:"wxDayTo('"+k+"')"}));
  }
  return rows.length>1?'<div class="k-group"><div class="k-sec">'+esc(t('wx.daysT'))+'</div>'+uiList(rows)+'</div>':'';
}
function wxDayTo(d){const n=NAV[NAV.length-1];if(!n||n.screen!=='weather')return;n.params=Object.assign({},n.params,{date:d});render()}
function wxPlaceRows(){
  const l=locPlace(), city=l&&l.city?locCityLabel(l):'';
  return uiList([city&&!(wxOn()&&wxMine().name===city)?uiRow({raw:true,pic:uiPic('pin'),label:'<span translate="no">'+esc(city)+'</span>',sub:esc(t('wx.useCity')),onclick:'wxCity(this)',attr:'id="wx_city"'}):'',
    uiRow({raw:true,pic:uiPic('search'),label:esc(t('wx.pick')),chev:true,onclick:'wxFind()',attr:'id="wx_pick"'}),
    uiRow({raw:true,pic:uiPic('locate'),label:esc(t('wx.gps')),sub:esc(t(wxHere()?'wx.gpsAgain':'wx.gpsSub')),onclick:'wxGps(this)',attr:'id="wx_gps"'})].filter(Boolean));
}
/* Read before the phone's own question, so it stands under the rows wherever they are. */
const wxPriv=()=>esc(t('wx.priv')).replace('MET Norway','<span translate="no">MET Norway</span>');
const wxSwitch=()=>uiList([switchRow(t('wx.on'),!wxOff(),'wxToggle')]);
function viewWeather(p){
  p=p||{};
  const x=p.id?calGet(p.id):null, sport=WX_SPORTS.indexOf(p.sport)>=0?p.sport:'run', date=calDay(p.date)?p.date:today(), page=blocks=>uiScreen({title:t('wx.title'),body:sportIn(sport,uiBlocks(blocks))});
  if(!wxOn())return page(['<div class="k-stack"><h3 class="wx-why">'+esc(t('wx.whyT'))+'</h3><p class="muted">'+esc(t('wx.why'))+'</p></div>',wxOff()?'':'<div class="k-stack">'+wxPlaceRows()+'<p class="spl-note">'+wxPriv()+'</p></div>',wxSwitch()]);
  wxNeed();
  const m=wxMine(), min=wxMin(p.id), d=wxFor(sport,date,min), fc=wxFc(Date.now()), name=m.name||t('wx.mine'), blocks=[];
  const head='<p class="wx-at">'+esc(x?wxName(x)+' · ':'')+esc(calDate(date,1))+' · <span translate="no">'+esc(name)+'</span></p>';
  if(!d)blocks.push('<div class="wx-top">'+head+'<div class="wx-big none">'+(WXBUSY?uiWaitIn(t('wx.loading')):esc(t(fc&&date===today()?'wx.late':'wx.none')))+'</div></div>');
  else{
    const w=d.win, b=x&&wxBetter(x), hz=d.haz.map(h=>wxHazCard(h,d,x,sport)).join('');
    blocks.push('<div class="wx-top">'+head+'<div class="wx-big'+(w?'':' none')+'">'+esc(w?wxT(w.from)+'–'+wxT(w.to):d.kind==='day'?wxDeg(d.lo)+'…'+wxDeg(d.hi):t('wx.noneCap'))+'</div>'+(w||d.kind==='day'?'<p class="wx-cap">'+esc(t(w?w.dark?'wx.bestDark':'wx.bestCap':'wx.dayCap'))+'</p>':'')+'</div>');
    /* said first: air that is fine says nothing about the water */
    if(sport==='swim')blocks.push('<div class="card wx-haz"><b>'+icon('drop',20)+'<span>'+esc(t('wx.waterT'))+'</span></b><p class="sm">'+esc(t('wx.noWater'))+'</p></div>');
    if(hz)blocks.push('<div class="k-stack">'+hz+wxIndoorBtn(sport,x)+'</div>');
    if(b)blocks.push(wxBetterCard(x,b,true));
    blocks.push(wxFacts(d,wxSun(date,m.lat,m.lon)));
    if(d.kind==='hours')blocks.push(wxHours(d));
  }
  blocks.push(wxDays(sport,date,min),'<div class="k-group"><div class="k-sec">'+esc(t('wx.place'))+'</div>'+wxPlaceRows()+'<p class="spl-note">'+wxPriv()+'</p></div>',wxSwitch());
  const when=fc?fmtDate(iso(new Date(fc.upd||fc.at)),{day:'numeric',month:'short'}).replace(/\.$/,'')+', '+wxT(fc.upd||fc.at):'';
  blocks.push('<div class="k-stack wx-foot">'+(fc?'<p class="spl-note">'+esc(t(d&&d.late?'wx.asOfOld':'wx.asOf',{when:when}))+(d&&d.late?'':'. ')+' '+esc(t('wx.notSure'))+'</p>':'')+
    '<p class="spl-note"><a href="https://www.met.no/en" target="_blank" rel="noopener">'+esc(t('wx.from')).replace('MET Norway','<span translate="no">MET Norway</span>')+'</a>, <a translate="no" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">'+esc(t('wx.licence'))+'</a></p></div>');
  return page(blocks);
}

/* ---------- the place ---------- */
function wxPlaced(lat,lon,name){WXREAD=true;wxSetPlace(lat,lon,name);WXTRY=0;haptic('ok')}
function wxToggle(v){
  if(v==='1'){wxForget();render();return}
  const had=wxOn();wxSwitchOff();render();if(had)toast(t('wx.offDone'),{kind:'ok'});
}
async function wxCity(btn){
  const l=locPlace(), rows=l&&await uiBusy(btn,locLoad); if(!rows){toast(t('location.loadFail'),{kind:'warn'});return}
  const c=rows.find(r=>l.cityId&&r[0]===l.cityId)||(l.cityId?null:locFind(rows,l.city,l.country,1).find(r=>r[4]===l.country)); if(!c){wxFind();return}
  wxPlaced(c[2],c[3],locCityLabel(l));renderBg();
}
async function wxGps(btn){
  let pos=null;
  if(navigator.geolocation)try{pos=await uiBusy(btn,()=>locPosition(false,true))}catch(e){pos=null}
  if(!pos){toast(t('wx.gpsFail'),{kind:'warn'});return}
  wxPlaced(pos.lat,pos.lon,'');renderBg();
}
function wxFind(){
  openSearch('wxCity',{});
  locLoad().then(function(){if(SEARCH_ID==='wxCity'&&$('#sq'))searchTyped()});
}
searchDef('wxCity',{
  get placeholder(){return t('wx.find')},
  label:function(){return t('wx.find')},
  focus:true,
  body:function(q){
    if(!LOC_CITIES)return LOC_LOADERR?'<p class="muted sm">'+esc(t('location.loadFail'))+'</p>':uiWaitIn(t('location.loading'));
    const l=locPlace(), qq=String(q||'').trim(); if(!qq)return'<p class="muted sm">'+esc(t('wx.findHint'))+'</p>';
    const list=locFind(LOC_CITIES,qq,l?l.country:'',30);
    return list.length?uiList(list.map(c=>uiRow({raw:true,label:'<span translate="no">'+esc(locRowName(c))+'</span>',sub:esc(locCountryName(c[4])),onclick:'wxPickCity('+(+c[0])+')'}))):'<p class="muted sm">'+esc(t('location.noMatch'))+'</p>';
  }
});
function wxPickCity(id){
  const c=(LOC_CITIES||[]).find(x=>x[0]===id); if(!c)return;
  wxPlaced(c[2],c[3],locRowName(c));closeSearch();
}
