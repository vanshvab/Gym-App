/* OVERHUMAN — More · Data in the new design (Ivan, 11 Dec): two rows, two screens.
     «Підключення»     (connect) — the services the app talks to: Garmin Connect, Claude.
     «Імпорт і експорт» (dataio) — files in (workouts, weight, food, programs) and the
                                   lifter's own copy out.
   Every row here opens something that already exists (garminOpen, claudeOpen,
   importFilesSheet, progImport, coverageSheet, exportData, importSheet, wipe):
   these screens only gather the ways in, they hold no logic of their own. */


/* Google's name for Android's health store: a product name, the same in every language, like GARMIN_NAME. */
const HC_NAME='Health Connect';
/* The group in More: one list, two rows. */
function ndDataGroup(){
  /* The title of a list sits on its list through a negative margin that only the gap of a
     stack makes up (.k-sec); in a bare block there is no gap and the title touched the card. */
  return uiBlocks([uiStack(uiList([
    uiRow({pic:uiPic('repeat'),raw:true,label:esc(t('nd.conn')),sub:esc(t(garminOffered()?'nd.connSub':'nd.connSubNo')),onclick:'connectOpen()',chev:true}),
    uiRow({pic:uiPic('archive'),raw:true,label:esc(t('nd.io')),sub:esc(t('nd.ioSub')),onclick:"go('dataio')",chev:true})
  ],t('nd.dataSec')))]);
}

/* Both statuses are asked for once on the way in; a row shows its status as
   soon as it is known and stays without one when the server cannot say. */
function connectOpen(){
  go('connect');GSTAT=null;CSTAT=null;LINKSTAT=null;
  Promise.all([garminLoad(),claudeLoad(),linksFetch()]).then(function(){if(NAV.length&&NAV[NAV.length-1].screen==='connect')renderBg()});
}
/* Whether a watch or a sport service can be connected here at all. Only a store app may say no (Ivan's pictures, 24 Dec:
   the Bike card sent people to Connections, where there was nothing to connect); the website always offers the way.
   Asked once for an account by the first screen that needs to know; until the answer the way that always works is shown. */
let CONNASKED=null;
function connAny(){
  if(!storeApp()||ST.settings.linksOn||garminOffered()||linksShown().length)return true;
  const tok=signedIn()?String(CL().token):null;
  if(tok&&CONNASKED!==tok){
    CONNASKED=tok;
    if(!LINKSTAT)setTimeout(function(){linksFetch().then(function(){if(linksShown().length)renderBg()})},0);
  }
  return false;
}
/* The button of a screen with no workouts or readings yet: to Connections, or straight to a file where nothing connects. */
const connBtn=(kind,extra)=>connAny()?uiBtn(t('smode.connect'),'connectOpen()',kind,extra):uiBtn(t('smode.byFile'),'importFilesSheet()',kind,extra);
const ZWIFT_NAME='Zwift';
/* A service's own mark, only where its owner allows it here and only from its own source (Ivan, 29 Dec: «То має бути свої
   логотипи»; how each one stands: docs/legal/brand-logos.md). The file is the owner's, unchanged, on the white tile its rules
   ask for; a service with no row here keeps our neutral line icon until its permission is in. */
const CONN_LOGO={hc:'img/brand/health-connect.png'};
const connPic=(id,ic)=>CONN_LOGO[id]?'<span class="k-ic k-logo" aria-hidden="true"><img src="'+CONN_LOGO[id]+'" alt="" width="28" height="28" decoding="async"></span>':uiPic(ic);
/* Garmin and Zwift wear our own neutral line icons (a watch, a bike) until their owners allow their marks: an official
   mark goes in only from the service's own brand kit (Ivan, 11 Dec), through CONN_LOGO. Zwift is announced, not connected: a row
   that says "Soon", with nothing to tap and no status. */
function viewConnect(){
  const row=(ic,name,sub,fn,bad)=>uiRow({pic:uiPic(ic),raw:true,label:'<span translate="no">'+esc(name)+'</span>',sub:sub&&bad?'<span class="conn-bad">'+esc(sub)+'</span>':esc(sub||''),onclick:fn,chev:true});
  const soon=(ic,name,sub,id)=>uiRow({cls:'conn-soon',pic:connPic(id,ic),raw:true,label:'<span translate="no">'+esc(name)+'</span>',sub:esc(sub),value:t('nd.soonTag')});
  return uiScreen({title:t('nd.conn'),body:uiStack(
    uiList([garminOffered()?row('watch',GARMIN_NAME,garminRowSub(),'garminOpen()',garminBad()):'',...linksShown().map(x=>row(LINK_IC[x.id],x.name,linkRowSub(x),"linkOpen('"+x.id+"')",x.lost)),row('comment',CLAUDE_NAME,claudeRowSub(),'claudeOpen()'),
      storeApp()?'':uiRow({cls:'conn-soon',pic:uiPic('bike'),raw:true,label:'<span translate="no">'+esc(ZWIFT_NAME)+'</span>',value:t('nd.soonTag')})].filter(Boolean)),
    /* One connection for every watch that writes to the phone's health store, files from any watch, and a way in for
       the rest (Ivan, 21 Dec: «треба зробити щось універсальне під все»; free only, the native app first). Announced,
       not connected: rows that say "Soon", with nothing to tap. Not in the store apps: a store takes no placeholders,
       nor the other store's name (Ivan, 24 Dec). */
    storeApp()?'':uiList([soon('pulse',t('smode.apple'),'iPhone'),soon('pulse',HC_NAME,'Android','hc')],t('smode.allT'))+'<p class="tiny muted">'+smoTxt('smode.allNote',{},{names:'Whoop, Polar, Coros, Oura, Garmin',a:'App Store',b:'Google Play'})+'</p>',
    uiList([uiRow({pic:uiPic('upload'),raw:true,label:esc(t('smode.fileT')),sub:esc(t('smode.fileSub')),onclick:'importFilesSheet()',chev:true}),
      /* "Don't see yours?" answers a list of services; with none listed it is the row above once more (the same import
         stands first on the screen it opens) */
      !connAny()?'':uiRow({pic:uiPic('upload'),raw:true,label:esc(t('smode.notSeen')),sub:esc(t('smode.notSeenSub')),onclick:"go('dataio')",chev:true,attr:'id="conn_file"'})].filter(Boolean)),
    ndSoon(t('nd.connSoon')))});
}

function viewDataIo(){
  const has=ST.sessions.some(x=>x.imp||x.hevy)||(ST.imports||[]).length;
  const row=(ic,k,sub,fn)=>uiRow({pic:uiPic(ic),raw:true,label:esc(t(k)),sub:sub?esc(t(sub)):'',onclick:fn,chev:true});
  return uiScreen({title:t('nd.io'),body:uiStack(
    uiList([row('download','nd.ioFiles','nd.ioFilesSub','importFilesSheet()'),
      row('meso','nd.ioProg','nd.ioProgSub',"go('progImport')"),
      has?row('trendUp','nd.ioCov','nd.ioCovSub','coverageSheet()'):null].filter(Boolean),t('nd.ioImport')),
    uiList([row('upload','nd.ioExport','','exportData()'),row('download','nd.ioRestore','','importSheet()')],t('nd.ioCopy')),
    uiList([row('archive','nd.ioTables','nd.ioTablesSub','exportTablesSheet()'),ownApiRow()],t('nd.ioYours')),
    '<p class="tiny muted">'+esc(t(signedIn()?'nd.ioNoteAcc':storeApp()?'nd.ioNoteApp':'nd.ioNote'))+'</p>',
    '<button class="pioff" onclick="wipe()">'+esc(t('nd.ioWipe'))+'</button>')});
}
