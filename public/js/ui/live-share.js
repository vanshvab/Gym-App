/* OVERHUMAN — showing the people you pick where you are during a workout: the row before Start, its screen, the address
   screen and what the family sees (data/live.js, worker/live.js). Off with LIVE_UI: every function here returns ''.

   Screens (app.js): 'liveSet' who sees it, 'liveAdd' a relative's email address (typing, so a screen of its own). */

/* The web version with the screen off: the server is told, so the people watching read "screen off", not "lost signal". */
if(typeof document!=='undefined')document.addEventListener('visibilitychange',function(){if(document.hidden&&LV.on)liveFlush(true)});


/* The people of my family who show me where they are now (GET /api/live). */
const LVT={them:[],at:0};
function liveThem(){
  if(!LIVE_UI||!signedIn())return[];
  if(Date.now()-LVT.at>20000){LVT.at=Date.now();api('live').then(r=>{LVT.them=r.them||[];if(typeof renderBg==='function')renderBg()}).catch(()=>{})}
  return LVT.them;
}

/* Before Start (ui/cardio.js viewCardioReady): one row for the kinds with a place outdoors. */
function liveRow(d){
  if(!LIVE_UI||!d||!liveKind(d.k)||!signedIn())return'';
  liveContacts().then(c=>{if(c&&typeof renderBg==='function'&&!liveRow.seen){liveRow.seen=1;renderBg()}});
  const on=liveWant(), n=livePicked(LV.c);
  return uiList([uiRow({raw:true,pic:uiPic('locate'),label:esc(t('live.row')),
    sub:esc(on?(n?t('live.rowTo',{n:n}):t('live.rowNone')):t('live.rowOff')),chev:true,attr:'id="lv_row"',onclick:"go('liveSet')"})]);
}

function viewLiveSet(){
  const c=LV.c, fam=(famKeep().fam||{}).members||[], on=liveWant(), pk=c&&c.picks||{to:[],mail:[]};
  if(!c)liveContacts().then(()=>renderBg());
  const chk=v=>'<span class="chk" aria-hidden="true" aria-checked="'+!!v+'">'+(v?icon('check',16):'')+'</span>';
  const others=fam.filter(m=>!m.me);
  const famRows=others.map(m=>{const v=pk.to.indexOf(m.handle)>=0;
    return uiRow({raw:true,pic:avaFor(m.handle,m.name,m.ava||0),label:'<span translate="no">'+esc(m.name)+'</span>',end:chk(v),
      attr:'role="checkbox" aria-checked="'+v+'"',onclick:'liveFlip(\'to\','+esc(JSON.stringify(m.handle))+')'})});
  const say={wait:'live.sWait',ok:'live.sOk',out:'live.sOut'};
  const mailRows=(c&&c.contacts||[]).map(x=>{const v=pk.mail.indexOf(x.id)>=0, can=x.state==='ok';
    return uiRow({raw:true,label:'<span translate="no">'+esc(x.email)+'</span>',sub:esc(t(say[x.state])),
      end:(can?'<button type="button" class="iconbtn plain" role="checkbox" aria-checked="'+v+'" aria-label="'+esc(x.email)+'" onclick="liveFlip(\'mail\','+esc(JSON.stringify(x.id))+')">'+chk(v)+'</button>':'')+
        '<button type="button" class="iconbtn plain" aria-label="'+esc(t('live.drop',{mail:x.email}))+'" onclick="liveDropAsk('+esc(JSON.stringify(x.id))+')">'+icon('trash',20)+'</button>'})});
  const full=c&&(c.contacts||[]).length>=(c.max||5);
  return uiScreen({title:t('live.title'),body:uiBlocks([
    '<p class="sm muted">'+esc(t('live.lead'))+'</p>',
    uiList([switchRow(t('live.on'),on,'liveOnS')]),
    on?uiList(famRows.length?famRows:[uiRow({raw:true,label:esc(t('live.famNone'))})],t('live.famT')):'',
    on?uiStack(uiList(mailRows.length?mailRows:[uiRow({raw:true,label:esc(t('live.mailSub'))})],t('live.mailT')),
      full?'<p class="sm muted">'+esc(t('live.full'))+'</p>':uiBtn(t('live.add'),"go('liveAdd')",'')):'',
    '<div class="card"><p class="sm"><b>'+esc(t('live.sosT'))+'</b></p><p class="sm muted">'+esc(t('live.sos'))+'</p></div>'])});
}
/* On: the wording once, the first time; its yes is kept with its version on the server (data/consent.js). */
function liveOnS(v){
  if(v!=='1'){viewSet('live.on','0');haptic('tap');render();return}
  if(consentOk('live')){viewSet('live.on','1');haptic('tap');render();return}
  sheet('<h3>'+esc(t('live.cT'))+'</h3><p class="sm">'+esc(t('live.c'))+'</p>'+
    uiStack(uiBtn(t('live.cOk'),'liveYes(this)','primary'),uiBtn(t('live.cNo'),'closeSheet()','')));
}
function liveYes(el){uiBusy(el,async function(){try{await consentSet('live',true);viewSet('live.on','1');closeSheet();render()}catch(e){toast(tr(e.message),{kind:'bad'})}})}
async function liveFlip(kind,id){
  const c=LV.c; if(!c)return; const pk={to:c.picks.to.slice(),mail:c.picks.mail.slice()}, l=pk[kind], i=l.indexOf(id);
  if(i<0){if(l.length>=5)return;l.push(id)}else l.splice(i,1);
  c.picks=pk; haptic('tap'); render();
  try{await livePicks(pk.to,pk.mail)}catch(e){toast(tr(e.message),{kind:'bad'})}
  renderBg();
}
function liveDropAsk(id){
  confirmSheet(t('live.dropQ'),t('live.dropB'),t('live.dropOk'),async function(){try{await liveMailDrop(id)}catch(e){toast(tr(e.message),{kind:'bad'})}renderBg()});
}

function viewLiveAdd(){
  return uiScreen({title:t('live.addT'),body:'<div class="k-stack" id="lvform"><p class="sm muted">'+esc(t('live.addLead'))+'</p>'+
    uiField({id:'lv_mail',label:t('live.addT'),type:'email',mode:'email',oninput:'uiDirty(this)'})+'</div>',
    bar:uiBtn(t('live.addGo'),'liveAddGo(this)','primary grow k-idle',' data-save id="lv_go"')});
}
function liveAddGo(el){
  const v=String((document.getElementById('lv_mail')||{}).value||'').trim();
  uiBusy(el,async function(){
    try{await liveMailAdd(v);uiFormDone('liveadd');toast(t('live.sent'),{kind:'ok'});navBack()}
    catch(e){const k=LIVE_ERR[e.code];toast(k?t(k):tr(e.message),{kind:'bad'})}
  });
}
function liveAfterRender(now){if(now==='liveAdd'&&document.getElementById('lvform'))uiFormDraft('liveadd','#lvform')}
if(typeof uiFormDef==='function')uiFormDef('liveadd',{get title(){return t('live.addT')},open:()=>go('liveAdd')});

/* In Family (ui/screen-family.js famShared): the row to the settings, and whoever is out now. */
/* Named whole, so the check that every key is used can see them. */
const LIVE_SP={run:'live.sp.run',ride:'live.sp.ride',walk:'live.sp.walk',hike:'live.sp.hike',ski:'live.sp.ski'};
const LIVE_ERR={'live.mail':'live.e.live.mail','live.have':'live.e.live.have','live.full':'live.e.live.full','live.out':'live.e.live.out'};
const liveDur=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+':'+pad2(m)+':'+pad2(s%60):m+':'+pad2(s%60)};
const liveAt=ms=>{const d=new Date(ms);return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const liveSay=x=>x.state==='live'?'live.them':x.state==='quiet'?(x.off?'live.themOff':'live.themQuiet'):x.state==='done'?'live.themDone':'live.themStop';
function liveFamRows(){
  if(!LIVE_UI)return[];
  const at=liveAt;
  const them=liveThem().map(x=>{
    const k=liveSay(x);
    const p=x.pts&&x.pts[x.pts.length-1];
    return uiRow({raw:true,pic:avaFor(x.handle,x.name,x.ava||0),label:famT(k,{name:x.name,t:at(x.at||x.ended)}),
      sub:p?esc(t('live.last'))+' · <span translate="no">'+p[0].toFixed(5)+', '+p[1].toFixed(5)+'</span>':'',
      chev:!!p,onclick:p?'go(\'liveSee\','+esc(JSON.stringify({h:x.handle}))+')':'',attr:'data-live="'+esc(x.handle)+'"'});
  });
  return them.concat([uiRow({raw:true,pic:uiPic('locate'),label:esc(t('live.famRow')),sub:esc(liveWant()?t('live.rowTo',{n:livePicked(LV.c)}):t('live.rowOff')),chev:true,onclick:"go('liveSet')",attr:'id="fam_live"'})]);
}

/* While it is shared, the settings of the running workout (ui/play-tiles.js viewPset) hold Stop beside Finish: the people
   picked then read "stopped sharing", the place and the way go from the server at once, and the workout itself runs on. */
function liveRunRow(){
  if(!LIVE_UI||!liveSharing())return'';
  return uiRow({raw:true,pic:uiPic('locate'),label:esc(t('live.sharing')),end:'<button type="button" class="k-btn sm" id="lv_stop" onclick="liveStopTap(this)">'+esc(t('live.stop'))+'</button>'});
}
function liveStopTap(el){uiBusy(el,async function(){await liveEnd(false);haptic('tap');render()})}

/* One person of my family out now (from Family): the way of this workout drawn on plain ground, the last place as
   coordinates to copy into any map. No tiles: they would come from another service (Fable check 2, 29 Dec). */
function liveWay(p){
  if(!p||!p.length)return'';
  const w=488,H=320,pad=24; let s=90,n=-90,l=180,r=-180;
  p.forEach(a=>{s=Math.min(s,a[0]);n=Math.max(n,a[0]);l=Math.min(l,a[1]);r=Math.max(r,a[1])});
  const c=Math.max(.01,Math.cos((s+n)/2*Math.PI/180)),dx=(r-l)*c,dy=n-s; let k=Math.min(dx>0?(w-2*pad)/dx:1e9,dy>0?(H-2*pad)/dy:1e9);
  if(!isFinite(k)||k>=1e9)k=1; const x0=(w-dx*k)/2,y0=(H-dy*k)/2;
  const at=a=>[(x0+(a[1]-l)*c*k).toFixed(1),(y0+(n-a[0])*k).toFixed(1)];
  const d=p.map((a,i)=>{const q=at(a);return(i?'L':'M')+q[0]+' '+q[1]}).join(''), e=at(p[p.length-1]), b=at(p[0]);
  return'<svg class="lv-way" viewBox="0 0 '+w+' '+H+'" role="img" aria-label="'+esc(t('live.last'))+'">'+
    '<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<rect x="'+(b[0]-4)+'" y="'+(b[1]-4)+'" width="8" height="8" rx="2" class="lv-from"/>'+
    '<rect x="'+(e[0]-8)+'" y="'+(e[1]-8)+'" width="16" height="16" rx="5" class="lv-now"/></svg>';
}
function viewLiveSee(o){
  const x=liveThem().find(y=>y.handle===(o&&o.h));
  if(!x)return uiScreen({title:t('live.famRow'),body:'<p class="sm muted">'+esc(t('live.none'))+'</p>'});
  const p=x.pts&&x.pts[x.pts.length-1], ll=p?p[0].toFixed(5)+', '+p[1].toFixed(5):'';
  return uiScreen({title:x.name,body:uiBlocks([
    '<p class="sm muted">'+famT(liveSay(x),{name:x.name,t:liveAt(x.at||x.ended)})+'<br>'+
      esc([t(LIVE_SP[x.sport]||'live.sp.run'),t('live.km',{n:Math.round((x.km||0)*10)/10}),liveDur(x.s)].join(' · '))+'</p>',
    p?'<div class="card lv-card">'+liveWay(x.pts)+'</div>':'',
    p?uiList([uiRow({raw:true,label:esc(t('live.last')),sub:'<span translate="no">'+ll+'</span>',
      end:'<button type="button" class="k-btn sm" id="lv_copy" onclick="liveCopy(\''+ll+'\')">'+esc(t('live.copy'))+'</button>'})]):'',
    '<div class="card"><p class="sm muted">'+esc(t('live.sosSee'))+'</p></div>'])});
}
async function liveCopy(v){try{await navigator.clipboard.writeText(v);toast(t('live.copied'),{kind:'ok'})}catch(e){toast(v)}}
