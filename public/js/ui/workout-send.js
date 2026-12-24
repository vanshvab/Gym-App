/* OVERHUMAN — "Send to…": a planned workout as a file for another app or device (Ivan, 22 Dec: «давай додамо»)
   The person picks the place, never the format. The files themselves are domain/workout-file.js; this file asks,
   says what to do with the file there, and hands it over. Spec: docs/team/specs/bike.md 2.7.
   Where the instructions come from (read 23 Dec 2026): Zwift support "Custom Workouts" (its Windows folder moved, the
   forum says, so both are named); ROUVY support "Workouts in ROUVY"; Hammerhead support, workouts in the Dashboard.
   MyWhoosh and the Garmin folder: guides of other people, no page of their makers was found. */
/* Names of products are the same in every language. */
const WS_TO=[
  {id:'zwift',ext:'zwo',name:()=>'Zwift',how:['wsend.zwift1','wsend.zwift2','wsend.zwift3']},
  {id:'rouvy',ext:'zwo',name:()=>'ROUVY',how:['wsend.rouvy1','wsend.rouvy2']},
  {id:'karoo',ext:'zwo',name:()=>'Hammerhead Karoo',how:['wsend.karoo1','wsend.karoo2']},
  {id:'mywhoosh',ext:'zwo',name:()=>'MyWhoosh',how:['wsend.mywhoosh1','wsend.mywhoosh2']},
  {id:'garmin',ext:'fit',name:()=>t('wsend.garmin'),how:['wsend.garmin1','wsend.garmin2','wsend.garmin3']}
];
/* A calendar at a service, first in the list while it is connected (data/links.js planPost). */
const wsNet=()=>linksShown().filter(l=>l.on&&l.sends).map(l=>({id:l.id,net:true,name:()=>l.name}));
const wsFor=sport=>sport==='bike'?wsNet().concat(WS_TO):sport==='run'?wsNet().concat(WS_TO.filter(p=>p.ext==='fit')):[];
/* What the other app itself writes on its buttons and folders stays as it is there: a page translator leaves it alone. */
const WS_THEIRS=/Custom Workouts|Import from file|Hammerhead Dashboard|Export to MyWhoosh|Add Workout|%LocalAppData%|Workouts|NewFiles|Riders Portal/g;
const wsHow=k=>esc(t(k)).replace(WS_THEIRS,m=>'<span translate="no">'+m+'</span>');
function wsRow(x){
  const to=wsFor(x.sport); if(!to.length)return'';
  return uiRow({raw:true,pic:uiPic('share'),label:esc(t('wsend.row')),sub:esc(to.length>1?'Zwift, ROUVY, Karoo, MyWhoosh, Garmin':t('wsend.rowSubG')),chev:true,onclick:'wsSheet('+calArg(x.id)+')'});
}
function wsSheet(id){
  const x=calGet(id); if(!x)return;
  const to=wsFor(x.sport), last=viewOf('send.to','');
  if(to.length===1)return wsPlace(id,to[0].id);
  sheet('<h3>'+esc(t('wsend.title'))+'</h3>'+uiList(to.slice().sort((a,b)=>(b.id===last)-(a.id===last)).map(p=>
    uiRow({raw:true,label:esc(p.name()),sub:p.id===last?esc(t('wsend.last')):'',chev:true,onclick:'wsPlace('+calArg(id)+",'"+p.id+"')"}))));
}
/* {file, data, type} or {err, …} as domain/workout-file.js says it. */
function wsFile(x,p){
  const w={name:calName(x),sport:x.sport,steps:x.steps};
  const r=p.ext==='fit'?wofFit(w,x.date):wofZwo(w);
  return r.err?r:{file:r.file,data:r.text||r.bytes,type:p.ext==='fit'?'application/octet-stream':'application/xml'};
}
/* A phone shares the file, a computer keeps it; a phone that cannot share this kind keeps it as well. */
function wsShares(f){
  if(!f.data||typeof File!=='function'||!navigator.share||!navigator.canShare||!matchMedia('(pointer:coarse)').matches)return null;
  const file=new File([f.data],f.file,{type:f.type});
  return navigator.canShare({files:[file]})?file:null;
}
function wsPlace(id,pid){
  const x=calGet(id), p=wsFor((x||{}).sport).find(q=>q.id===pid); if(!x||!p)return;
  const f=p.net?planFile(x):wsFile(x,p), many=wsFor(x.sport).length>1, thr=thrAt('power','bike',x.date), out=[];
  const back=many?uiBtn(t('wsend.back'),'wsSheet('+calArg(id)+')','ghost'):'';
  if(p.net&&!f.err){
    const l=linkOf(p.id), there=l&&l.sent&&l.sent[id];
    out.push('<p>'+esc(t(there?'wsend.netThere':'wsend.net',{name:p.name(),date:fmtDate(x.date,{day:'numeric',month:'long'})}))+'</p>');
    out.push('<p class="sm muted">'+esc(t('wsend.netFollow'))+'</p>');
    if(!there||x.at>there)out.push(uiBtn(t('wsend.netGo'),"wsNetGo(this,"+calArg(id)+",'"+p.id+"')",'primary'));
    else out.push(uiBtn(t('wsend.netOff',{name:p.name()}),"wsNetGo(this,"+calArg(id)+",'"+p.id+"',1)",'ghost'));
  }else if(f.err){
    const un=f.steps||[], hr=un.some(s=>s.why==='hr'), dist=un.some(s=>s.why==='dist'), why=f.err==='unfit'?(hr&&dist?'wsend.noBoth':hr?'wsend.noHr':'wsend.noDist'):f.err==='thr'?'wsend.noThr':'wsend.bad';
    out.push('<p>'+esc(t(why))+'</p>');
    /* Which ones, as the list of steps names them; the same step inside a repeat once. */
    if(un.length)out.push('<p class="sm muted">'+esc(un.map(u=>stwFind(x.steps,u.id)).filter(Boolean).map(s=>t(SB_K[s.k]||SB_K.work)+' '+sbLen(s)).filter((l,i,a)=>a.indexOf(l)===i).join(' · '))+'</p>');
    if(f.err==='unfit'&&!p.net)out.push(uiBtn(t('wsend.garmin'),'wsPlace('+calArg(id)+",'garmin')",'primary'));
    if(f.err==='thr')out.push(uiBtn(t('wsend.setThr'),"closeSheet();go('thrEdit',{kind:'"+safeId(f.need)+"',sc:'"+safeId(x.sport)+"'})",'primary'));
  }else{
    out.push('<ol class="ws-how">'+p.how.map(k=>'<li>'+wsHow(k)+'</li>').join('')+'</ol>');
    out.push('<p class="sm muted">'+(p.ext==='zwo'?esc(thr?t('wsend.thr',{v:fmtNum(thr)}):t('wsend.thrNo'))+' ':'')+esc(t('wsend.copy'))+'</p>');
    out.push(uiBtn(t(wsShares(f)?'wsend.share':'wsend.save'),'wsGo('+calArg(id)+",'"+p.id+"')",'primary'));
  }
  if(back)out.push(back);
  sheet('<h3>'+esc(p.name())+'</h3>'+uiStack(out.join('')));
}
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
/* Into the calendar at a service, or out of it. */
async function wsNetGo(btn,id,pid,off){
  const x=calGet(id), l=linkOf(pid), it=x&&!off?planItem(x):null; if(!x||!l||(!off&&!it))return;
  try{
    await uiBusy(btn,()=>planPost(l,off?{del:[{id:id,at:x.at}]}:{put:[it]}));
    if(!off)viewSet('send.to',pid);
    toast(t(off?'wsend.netGone':'wsend.netDone',{name:l.name}),{kind:'ok'});closeSheet();
  }catch(e){
    const c=e&&e.code; if(c==='links.off'){l.on=false;l.lost=true}
    toast(t(c==='links.off'?'links.sendLost':c==='links.busy'?'wsend.netBusy':'wsend.netFail',{name:l.name}),{kind:'bad'});
  }
}
