/* OVERHUMAN — Location in the profile (docs/redesign/location.md).

   Ivan, 14 Dec: «Ще має бути локація. Щоб розуміти хто звідки. Береться раз. Не постійно трекати.
   Перевіряти раз на місяць чи кілька.» — and the purpose: «Локація для профілю. Щоб давати якісні
   поради навколо щодо турів чи якісь локальні знижки.»

   · Settings › Profile has a Location row under the identity row, signed in only (no account,
     no location).
   · Its screen (go('loc', {cc})) sets the city and the country through the shared full-screen
     search, or "Use my location": the phone's position is turned into the nearest city of
     public/data/cities.json ON THE PHONE and dropped in the same function — only the city's name
     and country are kept. Visible to friends: one switch (local offers have none:
     they are part of the terms, Ivan 15 Dec).
   · On app open, signed in, at most once in 30 days: the network's country (the Worker reads it
     off the request, worker/index.js location/guess) and the time zone's. Nothing set and both
     agree: that country is the guess. Set and both point elsewhere: "Still in …?", once.
     Never the Geolocation API, never a timer.

   The records and their rules: domain/geo.js. */

let LOC_CITIES=null;        // the city list, once loaded (never with the page: 172 000 towns, 2.1 MB gzipped, only when asked)
let LOC_LOADING=null, LOC_LOADERR=false, LOC_OPENING=false;

/* ---------- names ---------- */
function locCountryName(cc){
  if(!cc)return'';
  try{return new Intl.DisplayNames([LANGUAGE()],{type:'region'}).of(cc)||cc}catch(e){return cc}
}
function locCityLabel(l){return l?(LANGUAGE()==='uk'&&l.cityUk?l.cityUk:l.city||''):''}
function locRowName(c){return LANGUAGE()==='uk'&&c[5]?c[5]:c[1]}
/* The line under the row in Settings. */
function locLine(){
  const p=locPlace();
  if(!p)return t('location.notSet');
  const country=locCountryName(p.country);
  if(p.city)return t('location.place',{city:locCityLabel(p),country:country});
  return p.source==='net'&&!p.confirmed?t('location.guessed',{country:country}):country;
}

/* ---------- Settings › Profile ---------- */
function locRow(){
  if(!signedIn())return'';
  return'<button type="button" class="card idsum daylink" id="p_loc" onclick="locOpen()">'+icon('pin',18)+
    '<span class="grow" style="min-width:0"><b>'+esc(t('location.title'))+'</b><small>'+esc(locLine())+'</small></span>'+icon('fwd',16)+'</button>';
}
function locOpen(){if(typeof closeSheet==='function')closeSheet();go('loc')}

/* ---------- the screen ---------- */
/* p.cc: a country the monthly check proposed ("Update…"). Nothing is written until the person picks. */
function locProposal(p){
  const cc=locCc((p||{}).cc), pl=locPlace();
  return cc&&(!pl||pl.country!==cc)?cc:'';
}
function viewLoc(p){
  p=p||{};
  const l=locRec(), pl=locPlace(), prop=locProposal(p);
  const cc=prop||(pl?pl.country:''), city=prop?'':locCityLabel(pl);
  const rows=uiList([
    uiRow({label:t('location.city'),value:city||t('location.pick'),chev:true,onclick:'locFindCity()',attr:'id="loc_city"'}),
    uiRow({label:t('location.country'),value:cc?locCountryName(cc):t('location.pick'),chev:true,onclick:'locFindCountry()',attr:'id="loc_country"'})]);
  const ask=prop?'<p class="muted sm" id="loc_prop">'+esc(t('location.proposed',{country:locCountryName(prop)}))+'</p>':'';
  const keep=prop?uiBtn(t('location.keepCountry',{country:locCountryName(prop)}),"locKeepCountry('"+prop+"')",'primary','id="loc_keep"'):'';
  const use=uiList([uiRow({label:t('location.use'),sub:t('location.useSub'),pic:'<span class="k-ic" aria-hidden="true">'+icon('locate',18)+'</span>',
    onclick:'locGps(this)',attr:'id="loc_gps"'})]);
  const share=locPref('share')===true;
  const fr=uiList([switchRow(t('location.friends'),share,'locShareS',{sub:t(share?'location.friendsOn':'location.friendsOff')})]);
  /* No offers switch here (Ivan, 15 Dec: «Це взагалі не питання а умови використання», «Не повинно бути цього свіча»):
     local offers are part of the service under the terms. An "off" stored before stays honoured (localOffersOn). */
  let foot='';
  /* "14 груд." already ends the sentence: its own full stop serves for both. */
  if(pl)foot=t(pl.source==='net'&&!pl.confirmed?'location.footGuess':'location.footSet',{date:fmtDate(pl.at||pl.checkedAt)}).replace('..','.');
  else if(l&&l.source==='none')foot=t('location.footNone');
  /* Removing is rare: a trash icon in the header, as on a food entry, never a big red button (Ivan, 15 Dec: «Менше акценту… сховано за кнопку / іконку»). */
  const rm=pl?'<button type="button" class="iconbtn del" id="loc_rm" aria-label="'+esc(t('location.remove'))+'" onclick="locRemoveAsk()">'+icon('trash',18)+'</button>':'';
  return uiScreen({title:t('location.title'),right:rm,body:uiStack('<p class="muted sm">'+esc(t('location.lead'))+'</p>',ask,rows,keep,use,fr,
    foot?'<p class="tiny dim" id="loc_foot">'+esc(foot)+'</p>':'')});
}
function locParams(){const c=NAV.length?NAV[NAV.length-1]:null;return c&&c.screen==='loc'?(c.params||{}):{}}

/* ---------- the switches and removing ---------- */
function locShareS(v){locPrefSet('share',v==='1');render()}
function locRemoveAsk(){
  confirmSheet(t('location.removeQ'),t('location.removeBody'),t('location.removeOk'),function(){locClear();render()});
}
function locKeepCountry(cc){
  cc=locCc(cc); if(!cc)return;
  locSetPlace({country:cc,city:'',source:'list'}); haptic('ok'); render();
}

/* ---------- the city list ---------- */
function locLoad(){
  if(LOC_CITIES)return Promise.resolve(LOC_CITIES);
  if(LOC_LOADING)return LOC_LOADING;
  LOC_LOADERR=false;
  LOC_LOADING=fetch('data/cities.json').then(function(r){if(!r.ok)throw new Error('cities '+r.status);return r.json()})
    .then(function(d){LOC_CITIES=locRows(d);return LOC_CITIES})
    .catch(function(){LOC_LOADERR=true;return null})
    .then(function(x){LOC_LOADING=null;
      /* The search that asked is still open: its results are drawn in place, the field untouched. */
      if(SEARCH_ID==='locCity'&&$('#sq'))searchTyped();
      return x});
  return LOC_LOADING;
}

/* ---------- the searches: the shared full-screen one (ui/screen-search.js) ---------- */
function locSearchCc(){return locCc(SEARCH_P&&SEARCH_P.cc)}
function locFindCity(){
  const p=locParams(), pl=locPlace();
  openSearch('locCity',{cc:locProposal(p)||(pl?pl.country:'')});
  locLoad();
}
function locFindCountry(){openSearch('locCountry',{})}
searchDef('locCity',{
  get placeholder(){return t('location.cityFind')},
  label:function(){return t('location.cityFind')},
  body:function(q){
    if(!LOC_CITIES){
      if(!LOC_LOADING&&!LOC_LOADERR)locLoad();
      return LOC_LOADERR?'<p class="muted sm" id="loc_fail">'+esc(t('location.loadFail'))+'</p>':uiWaitIn(t('location.loading'));
    }
    const cc=locSearchCc(), qq=String(q||'').trim();
    const list=qq?locFind(LOC_CITIES,qq,cc,30):(cc?LOC_CITIES.filter(function(c){return c[4]===cc}).slice(0,30):[]);
    /* A city's name is a proper name: kept as the list gives it (English where no Ukrainian one is sure), never
       run through the phrase dictionary, and marked translate="no" for the browser and the language sweeps. */
    const rows=list.map(function(c){return uiRow({raw:true,label:'<span translate="no">'+esc(locRowName(c))+'</span>',sub:esc(locCountryName(c[4])),onclick:'locPickCity('+(+c[0])+')'})});
    if(qq&&cc)rows.push(uiRow({label:t('location.asTyped',{city:qq}),onclick:'locPickTyped()',attr:'id="loc_typed"'}));
    let h=rows.length?uiList(rows):'';
    if(qq&&!list.length)h='<p class="muted sm">'+esc(t('location.noMatch'))+'</p>'+h;
    if(qq&&!cc)h+='<p class="tiny dim">'+esc(t('location.countryFirst'))+'</p>';
    return h;
  }
});
/* Every country the time-zone table knows, in the language's own names, alphabetical. */
function locCountries(){
  const seen={},out=[];
  Object.keys(LOC_TZ).forEach(function(z){const cc=LOC_TZ[z];if(!seen[cc]){seen[cc]=1;out.push(cc)}});
  const coll=new Intl.Collator(LANGUAGE());
  return out.map(function(cc){return[cc,locCountryName(cc)]}).sort(function(a,b){return coll.compare(a[1],b[1])});
}
searchDef('locCountry',{
  get placeholder(){return t('location.countryFind')},
  label:function(){return t('location.countryFind')},
  body:function(q){
    const qq=locFold(String(q||'').trim()), en=qq?new Intl.DisplayNames(['en'],{type:'region'}):null;
    const list=locCountries().filter(function(x){return !qq||locFold(x[1]).indexOf(qq)>=0||locFold(en.of(x[0])).indexOf(qq)>=0||x[0].toLowerCase()===qq});
    if(!list.length)return'<p class="muted sm">'+esc(t('location.noMatch'))+'</p>';
    return uiList(list.map(function(x){return uiRow({label:x[1],onclick:"locPickCountry('"+x[0]+"')"})}));
  }
});
function locPickCity(id){
  const c=(LOC_CITIES||[]).find(function(x){return x[0]===id}); if(!c)return;
  locSetPlace({country:c[4],city:c[1],cityUk:c[5]||'',cityId:c[0],source:'list'});
  haptic('ok'); closeSearch();
}
function locPickTyped(){
  const q=searchNow().trim(), cc=locSearchCc(); if(!q||!cc)return;
  locSetPlace({country:cc,city:q,source:'typed'});
  haptic('ok'); closeSearch();
}
/* A country of its own keeps the city only when it is the same country: a city belongs to one. */
function locPickCountry(cc){
  cc=locCc(cc); if(!cc)return;
  const pl=locPlace(), same=pl&&pl.country===cc;
  locSetPlace(same?{country:cc,city:pl.city,cityUk:pl.cityUk,cityId:pl.cityId,source:pl.source==='net'?'list':pl.source}:{country:cc,city:'',source:'list'});
  haptic('ok'); closeSearch();
}

/* ---------- "Use my location": on a tap, once ---------- */
/* The one-time reading of the position; a workout outdoors listens to it by itself (data/gps.js). Here the position goes into the nearest-city lookup and is dropped:
   nothing but the city's name and country is kept or sent. `exact` is for a gym's place (ui/screen-gyms.js), which stays
   on the phone: a precise reading, with how sure the phone is of it in metres. `fresh` is for the weather (ui/weather.js),
   which rounds it to about 1 km, and reads it again where it is already allowed: not a reading the phone kept from before. */
function locPosition(exact,fresh){
  return new Promise(function(ok,fail){
    navigator.geolocation.getCurrentPosition(function(p){ok(exact?{lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy}:{lat:p.coords.latitude,lon:p.coords.longitude})},fail,
      exact?{enableHighAccuracy:true,maximumAge:60000,timeout:15000}:{enableHighAccuracy:false,maximumAge:fresh?0:600000,timeout:10000});
  });
}
async function locGpsWork(){
  const pos=await locPosition();
  const rows=await locLoad();
  if(!rows)throw new Error('cities');
  return locNearest(rows,pos.lat,pos.lon);
}
async function locGps(btn){
  if(typeof navigator==='undefined'||!navigator.geolocation){toast(t('location.gpsOff'),{kind:'warn'});locFindCity();return}
  let c=null;
  try{c=await uiBusy(btn,locGpsWork)}
  catch(e){
    /* Denied, off in Settings, no answer in time, or the list did not load: the search, never a second ask. */
    toast(t(e&&e.message==='cities'?'location.loadFail':'location.gpsOff'),{kind:'warn'});
    if(!(e&&e.message==='cities'))locFindCity();
    return;
  }
  if(!c){toast(t('location.gpsNone'),{kind:'warn'});locFindCity();return}
  locSetPlace({country:c[4],city:c[1],cityUk:c[5]||'',cityId:c[0],source:'gps'});
  toast(t('location.found',{city:locRowName(c)}),{kind:'ok'});
  renderBg();
}

/* ---------- the check on app open ---------- */
function locZone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return''}}
/* The question waits for a free moment: never over a sheet, a workout, the first run or an invitation. */
function locCanAsk(){
  return !$('#scrim .sheetc')&&!ST.draft&&!(typeof onboardStep==='function'&&onboardStep())&&
    !(typeof invShown==='function'&&invShown())&&!NAV.some(function(x){return x.screen==='log'||x.screen==='finish'});
}
async function locOnOpen(){
  if(LOC_OPENING||!signedIn())return'';
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return'';
  const now=Date.now(), c=CL();
  if(!locDue(ST,now,c.locTry))return'';
  LOC_OPENING=true;
  try{
    let net='';
    try{const r=await api('location/guess');net=locCc(r&&r.country)}catch(e){return''}
    const v=locVerdict(ST,net,locTzCountry(locZone()));
    if(v==='guess'){locGuess(net,now);renderBg()}
    else if(v==='checked')locChecked(now);
    else if(v==='ask'){
      if(!locCanAsk())return'wait';       // the next open asks
      locChecked(now);                    // asked once: not again for 30 days, whatever the answer
      locAsk(net);
    }
    else{c.locTry=now;save()}
    return v;
  }finally{LOC_OPENING=false}
}
function locAsk(cc){
  const pl=locPlace(); if(!pl)return;
  cc=locCc(cc);
  const place=pl.city?locCityLabel(pl):locCountryName(pl.country);
  sheet('<h3 id="locask">'+esc(t('location.stillQ',{place:place}))+'</h3><p class="muted sm">'+esc(t('location.stillBody',{country:locCountryName(cc)}))+'</p>'+
    '<div class="row" style="margin-top:14px"><button type="button" class="btn grow" id="loc_upd" onclick="locAskUpdate(\''+cc+'\')">'+esc(t('location.stillUpdate'))+'</button>'+
    '<button type="button" class="btn primary grow" id="loc_yes" onclick="locAskYes()">'+esc(t('location.stillYes'))+'</button></div>');
}
function locAskYes(){locChecked(Date.now(),true);closeSheet()}
function locAskUpdate(cc){closeSheet();go('loc',{cc:locCc(cc)})}
