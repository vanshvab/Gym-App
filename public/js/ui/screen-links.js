/* OVERHUMAN — Wahoo, Polar, Hammerhead: the rows in Connections and the screen of one service.
   The same parts as Garmin's (ui/screen-garmin.js). A service whose keys are not set on the server is not shown. */
const LINK_IC={wahoo:'bike',polar:'watch',hammerhead:'bike'};       // our own neutral icons, never the services' logos
const linkRowSub=x=>t(x.lost?'links.rowLost':x.on?'links.rowOn':'links.rowOff');
const linkP=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
function linkOpen(p){go('link',{p:p});proLoad()}
const linkTop=()=>{const top=NAV.length?NAV[NAV.length-1]:null;return top&&(top.screen==='link'||top.screen==='connect')};
/* Drawn with no status after the app was stopped and started again: the draw only asks, the answer draws. */
function linkWant(){
  if(LINKSTAT||LINKLOAD)return;
  setTimeout(function(){if(!LINKSTAT)linksFetch().then(function(){if(linkTop())renderBg()})},0);
}
function viewLink(params){
  const p=params&&params.p, x=linkOf(p), s=LINKSTAT; let body;
  if(!s){body=uiWait(t('nd.conn'));linkWant()}
  else if(s.signedOut)body=uiStack(linkP(t('links.signIn',{name:linkName(p)})),uiBtn(t('account.in.go'),'authSheet()','primary'));
  else if(s.error||!x)body=uiStack(linkP(s.error||t('links.back_error',{name:linkName(p)}),'sm muted'),uiBtn(t('food.retry'),'linkAgain()'));
  else if(x.on){
    const held=(LINKHOLD[p]||[]).length;
    body=uiStack('<div class="card" id="ln_on">'+uiStack('<b class="sm">'+esc(t('links.rowOn'))+'</b>',linkP(t('links.onHow',{name:x.name}),'sm muted'),
        LINKBAD[p]?linkP(t('links.bad',{n:LINKBAD[p]}),'sm muted'):'')+'</div>',
      held?'<div class="card" id="ln_held">'+uiStack('<b class="sm">'+esc(t('links.heldT',{n:held}))+'</b>',linkP(t('links.heldBody'),'sm muted'),uiBtn(t('links.heldLook'),"linkHeld('"+x.id+"')"))+'</div>':'',
      uiBtn(t('links.disconnect'),"linkOffAsk('"+x.id+"')",'ghost'));
  }else body=uiStack(linkP(x.lost&&LINK_DROPS[p]&&x.lostAt?t('links.lostDrop',{name:x.name,date:fmtDate(new Date(x.lostAt+LINK_LOST_KEEP).toISOString().slice(0,10),{day:'numeric',month:'long'})}):t(x.lost?'links.lost':'links.intro',{name:x.name})),x.lost?'':linkP(p==='polar'?t('links.noBefore',{name:x.name}):t('links.before',{name:x.name}),'sm muted')   /* docs/links.md */,x.lost&&linkGear(p)?linkP(linkGear(p),'sm muted'):'',linkP(t('links.privacy'),'tiny dim'),linkP(t('links.noAi',{name:x.name}),'tiny dim'),LINK_DROPS[p]&&!x.lost?linkP(t('links.dropNote',{name:x.name}),'tiny dim'):'',
    uiBtn(t('links.connect',{name:x.name}),"linkConnect(this,'"+x.id+"')",'primary'));
  return uiScreen({title:linkName(p),body:body});
}
const LINK_NAMES={wahoo:'Wahoo',polar:'Polar',hammerhead:'Hammerhead'};
const linkName=p=>LINK_NAMES[p]||'';
function linkAgain(){LINKSTAT=null;render()}
async function linkConnect(btn,p){
  const x=linkOf(p);
  if(!(x&&(x.lost||x.free))&&!connRoom(linkName(p))){proOpen('integrations');return}      // one that dropped us is not one more
  try{const r=await uiBusy(btn,()=>api('links/'+p+'/connect',{method:'POST',body:{}}));location.href=r.url}
  catch(e){
    if(e&&e.code==='links.plan'){await Promise.all([linksFetch(),proLoad()]);proOpen('integrations');return}
    toast(/^links\./.test(e.message)?t('links.back_error',{name:linkName(p)}):e.message,{kind:'bad'})}
}
/* What the gear loses with the workouts, said before they go (domain/gear.js gearLoses); nothing while Gear is closed. */
function linkGear(p){
  const l=LINK_DROPS[p]&&GEAR_OPEN?gearLoses(p):[]; if(!l.length)return'';
  const s=l.slice(0,3).map(function(o){const x=gearGet(o.id), m=grMain(x.kind,gearUsed(o.id));return t('gear.loseOne',{name:x.name,v:o[m]?grSay(o[m],m):o.n?grSay(o.n,'n'):grSay(o.km||o.h,o.km?'km':'h')})}).join(', ');
  return t('gear.loses',{list:l.length>3?t('gear.loseMore',{list:s,n:l.length-3}):s});
}
function linkOffAsk(p){
  confirmSheet(t('links.discQ',{name:linkName(p)}),LINK_DROPS[p]?t('links.discDrop',{name:linkName(p),n:linkActs(p).filter(a=>a.via===p).length})+(linkGear(p)?' '+linkGear(p):''):t('links.discBody',{name:linkName(p)}),t('links.disconnect'),async function(){
    try{await api('links/'+p+'/disconnect',{method:'POST',body:{}});LINKHOLD[p]=[];LINKBAD[p]=0;toast(t('links.discDone',{name:linkName(p)}),{kind:'ok'})}
    catch(e){toast(e.message,{kind:'bad'})}
    await linksFetch();renderBg();
  });
}
/* The workouts that might be doubles go through the importer's own preview, where that question already lives. */
function linkHeld(p){
  const held=(LINKHOLD[p]||[]).slice(); if(!held.length)return;
  IMP={files:rideGather(held.map(h=>h.f)),choices:{},done:function(){
    LINKHOLD[p]=(LINKHOLD[p]||[]).filter(h=>held.indexOf(h)<0);
    Promise.resolve(linkTaken(p,held.map(h=>h.id))).catch(function(){});
  }};
  importPreviewSheet();
}
function linksBring(force){return linksSync(force).then(function(n){if(n)toast(t('links.came',{n:n}),{kind:'ok'});if(n||linkTop())renderBg()})}
/* Back from the service's page: ?link=<service>&s=connected|denied|expired|taken|plan|error. */
function linkBack(){
  const q=new URLSearchParams(location.search||''), p=q.get('link'), s=q.get('s'); if(!p||!linkName(p))return;
  history.replaceState(null,'',location.pathname+location.hash);
  const name={name:linkName(p)}, said={connected:t('links.back_connected',name),denied:t('links.back_denied',name),expired:t('links.back_expired'),taken:t('links.back_taken',name),error:t('links.back_error',name)};
  if(s!=='plan')toast(said[s]||said.error,{kind:s==='connected'?'ok':'bad'});
  TAB='me';NAV=[{screen:'connect',params:{}},{screen:'link',params:{p:p}}];LINKSTAT=null;
  if(s==='plan'){Promise.all([linksFetch(),proLoad()]).then(function(){proOpen('integrations')});return}
  linksFetch().then(function(){renderBg();if(s==='connected')linksBring(true)});
}
if(typeof window!=='undefined'){
  window.addEventListener('load',function(){setTimeout(function(){try{linkBack()}catch(e){}linksBring().catch(function(){})},900)});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)linksBring().catch(function(){})});
}
