/* OVERHUMAN — "Send to…": a planned workout as a file for another app or device (Ivan, 22 Dec: «давай додамо»)
   The person picks the place, never the format. The files themselves are domain/workout-file.js; this file asks,
   says what to do with the file there, and hands it over. Spec: docs/team/specs/bike.md 2.7.
   Where the instructions come from (read 23 Dec 2026): Zwift support "Custom Workouts"
   (support.zwift.com/en_us/custom-workouts-ryGOTVEPs, read again 29 Dec 2026: the Mac and Windows steps, restart, 64 KB);
   ROUVY support "Workouts in ROUVY"; Hammerhead support, workouts in the Dashboard.
   MyWhoosh and the Garmin folder: guides of other people, no page of their makers was found. */
/* Names of products are the same in every language. */
const WS_TO=[
  {id:'zwift',ext:'zwo',name:()=>'Zwift',how:['wsend.zwift1'],mac:['wsend.zMac1','wsend.zMac2','wsend.zMac3'],win:['wsend.zWin1','wsend.zWin2','wsend.zWin3'],after:'wsend.zwift3'},
  {id:'rouvy',ext:'zwo',name:()=>'ROUVY',how:['wsend.rouvy1','wsend.rouvy2']},
  {id:'karoo',ext:'zwo',name:()=>'Hammerhead Karoo',how:['wsend.karoo1','wsend.karoo2']},
  {id:'mywhoosh',ext:'zwo',name:()=>'MyWhoosh',how:['wsend.mywhoosh1','wsend.mywhoosh2']},
  {id:'garmin',ext:'fit',name:()=>t('wsend.garmin'),how:['wsend.garmin1','wsend.garmin2','wsend.garmin3']}
];
const wsFor=sport=>sport==='bike'?WS_TO:sport==='run'||sport==='swim'?WS_TO.filter(p=>p.ext==='fit'):[];
/* The pool a swim is swum in: the watch counts its lengths. */
const wsPool=()=>WOF_POOLS.find(v=>v===+viewOf('send.pool',WOF_POOLS[0]))||WOF_POOLS[0];
/* What the other app itself writes on its buttons and folders stays as it is there: a page translator leaves it alone. */
const WS_THEIRS=/Zwift ID|Apple TV|iPad|iPhone|Custom Workouts|Open Logs Folder|Finder|Documents|Custom|Import from file|Hammerhead Dashboard|Export to MyWhoosh|Add Workout|%LocalAppData%|Workouts|NewFiles|Riders Portal/g;
const wsHow=k=>esc(t(k)).replace(WS_THEIRS,m=>'<span translate="no">'+m+'</span>');
/* Zwift support: "Files larger than 64 KB are only available on the computer used for import." */
const WS_ZWIFT_KB=64;
/* Zwift's own steps (Ivan, 29 Dec: «зробити дві кнопки»): a computer, its folder on a Mac and on Windows, then a restart.
   Sending straight into Zwift waits for its Training API, so that button stands, switched off, and says so (on the web). */
function wsZwift(){
  const ol=ks=>'<ol class="ws-how">'+ks.map(k=>'<li>'+wsHow(k)+'</li>').join('')+'</ol>';
  return'<p>'+wsHow('wsend.zwift1')+'</p>'+
    '<div class="k-group"><div class="k-sec">'+esc(t('wsend.zMac'))+'</div>'+ol(WS_TO[0].mac)+'</div>'+
    '<div class="k-group"><div class="k-sec">'+esc(t('wsend.zWin'))+'</div>'+ol(WS_TO[0].win)+'</div>'+
    '<p>'+wsHow(storeApp()==='android'?'wsend.zwift3o':'wsend.zwift3')+'</p>';   // the Android app names no Apple device (store review)
}
const wsZwiftKb=f=>{const kb=Math.max(1,Math.ceil(new Blob([f.data]).size/1024));return esc(t(kb>WS_ZWIFT_KB?'wsend.zBig':'wsend.zSize',{n:WS_ZWIFT_KB,v:kb}))+' '};
/* A Garmin that has its place under "Send to watch" (ui/watch-send.js wtCable) is not named here a second time. */
const wsHere=x=>wtCable(x)?wsFor(x.sport).filter(p=>p.id!=='garmin'):wsFor(x.sport);
function wsRow(x){
  const to=wsHere(x); if(!to.length)return'';
  return uiRow({raw:true,pic:uiPic('share'),label:esc(t('wsend.row')),sub:esc(to.length>1?'Zwift, ROUVY, Karoo, MyWhoosh'+(to.some(p=>p.id==='garmin')?', Garmin':''):t('wsend.rowSubG')),chev:true,onclick:'wsSheet('+calArg(x.id)+')'});
}
function wsSheet(id){
  const x=calGet(id); if(!x)return;
  const to=wsHere(x), last=viewOf('send.to','');
  if(!to.length)return wtSheet(id);   // its only place, a Garmin, is there
  if(to.length===1)return wsPlace(id,to[0].id);
  sheet('<h3>'+esc(t('wsend.title'))+'</h3>'+uiList(to.slice().sort((a,b)=>(b.id===last)-(a.id===last)).map(p=>
    uiRow({raw:true,label:esc(p.name()),sub:p.id===last?esc(t('wsend.last')):'',chev:true,onclick:'wsPlace('+calArg(id)+",'"+p.id+"')"}))));
}
/* {file, data, type} or {err, …} as domain/workout-file.js says it. */
function wsFile(x,p){
  const w={name:calName(x),sport:x.sport,steps:x.steps};
  const r=p.ext==='fit'?wofFit(w,x.date,{pool:wsPool()}):wofZwo(w,{date:x.date});
  return r.err?r:{file:r.file,data:r.text||r.bytes,type:p.ext==='fit'?'application/octet-stream':'application/xml',stairs:r.stairs};
}
/* A phone shares the file, a computer keeps it; a phone that cannot share this kind keeps it as well. */
function wsShares(f){
  if(!f.data||typeof File!=='function'||!navigator.share||!navigator.canShare||!matchMedia('(pointer:coarse)').matches)return null;
  const file=new File([f.data],f.file,{type:f.type});
  return navigator.canShare({files:[file]})?file:null;
}
/* from 'watch': opened from the sheet of ui/watch-send.js, and Back leads there. */
function wsPlace(id,pid,from){
  const x=calGet(id), p=WS_TO.find(q=>q.id===pid); if(!x||!p)return;
  WSAT=[id,from||''];
  const f=wsFile(x,p), many=wsFor(x.sport).length>1, thr=thrAt('power','bike',x.date), out=[];
  const back=from==='watch'?uiBtn(t('wsend.wBack'),'wtSheet('+calArg(id)+')','ghost'):many?uiBtn(t('wsend.back'),'wsSheet('+calArg(id)+')','ghost'):'';
  if(f.err){
    const un=f.steps||[], hr=un.some(s=>s.why==='hr'), dist=un.some(s=>s.why==='dist'), lap=un.some(s=>s.why==='lap'), why=f.err==='unfit'?(lap?hr||dist?'wsend.noSome':'wsend.noLap':hr&&dist?'wsend.noBoth':hr?'wsend.noHr':'wsend.noDist'):f.err==='thr'?'wsend.noThr':'wsend.bad';
    out.push('<p>'+esc(t(why))+'</p>');
    /* Which ones, as the list of steps names them; the same step inside a repeat once. */
    if(un.length)out.push('<p class="sm muted">'+esc(un.map(u=>stwFind(x.steps,u.id)).filter(Boolean).map(s=>t(SB_K[s.k]||SB_K.work)+' '+sbLen(s)).filter((l,i,a)=>a.indexOf(l)===i).join(' · '))+'</p>');
    if(f.err==='unfit')out.push(uiBtn(t('wsend.garmin'),'wsPlace('+calArg(id)+",'garmin')",'primary'));
    if(f.err==='thr')out.push(uiBtn(t('wsend.setThr'),"closeSheet();go('thrEdit',{kind:'"+safeId(f.need)+"',sc:'"+safeId(x.sport)+"'})",'primary'));
  }else{
    if(p.id==='zwift')out.push(wsZwift());
    else out.push('<ol class="ws-how">'+(x.sport==='swim'?p.how.slice(0,2).concat('wsend.garminSwim'):p.how).map(k=>'<li>'+wsHow(k)+'</li>').join('')+'</ol>');
    if(x.sport==='swim')out.push('<div class="k-group"><div class="k-sec">'+esc(t('wsend.pool'))+'</div>'+uiChips(WOF_POOLS.map(v=>[v,t('wsend.poolM',{v:v})]),wsPool(),'wsPoolSet')+'</div>');
    out.push('<p class="sm muted">'+(p.id==='zwift'?wsZwiftKb(f):'')+(p.ext==='zwo'?esc(thr?t('wsend.thr',{v:fmtNum(thr)}):t('wsend.thrNo'))+' ':'')+(f.stairs?esc(t('wsend.stairs'))+' ':'')+esc(t('wsend.copy'))+(p.id==='garmin'?' '+esc(t('wsend.garminMac')):'')+'</p>');
    out.push(uiBtn(t(p.id==='zwift'?wsShares(f)?'wsend.zShare':'wsend.zSave':wsShares(f)?'wsend.share':'wsend.save'),'wsGo('+calArg(id)+",'"+p.id+"')",'primary'));
    /* A store app promises nothing that is coming (App Store 2.3, Google Play): there the button waits unseen. */
    if(p.id==='zwift'&&!storeApp())out.push(uiBtn(t('wsend.zDirect'),'void(0)','ghost ws-soon',' disabled aria-disabled="true"'));
  }
  if(back)out.push(back);
  sheet('<h3>'+esc(p.name())+'</h3>'+uiStack(out.join('')));
}
let WSAT=null;
function wsPoolSet(v){viewSet('send.pool',+v);if(WSAT)wsPlace(WSAT[0],'garmin',WSAT[1])}
let WSBUSY=false;
async function wsGo(id,pid){
  if(WSBUSY)return;
  const x=calGet(id), p=WS_TO.find(q=>q.id===pid), f=x&&p?wsFile(x,p):null; if(!f||f.err)return;
  if(wsFor(x.sport).length>1)viewSet('send.to',pid);
  const file=wsShares(f);
  if(file){
    WSBUSY=true;
    try{await navigator.share({files:[file]});closeSheet();return}
    catch(e){if(e&&e.name==='AbortError')return}
    finally{WSBUSY=false}
  }
  const url=URL.createObjectURL(new Blob([f.data],{type:f.type})), a=document.createElement('a');
  a.href=url;a.download=f.file;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  toast(t('wsend.saved'),{kind:'ok'});
}
