/* OVERHUMAN — Claude: the connector screen and the "allow Claude?" step (worker/mcp.js)

   Claude (claude.ai, Desktop, mobile, Claude Code) reads this account through
   the MCP server at /mcp, read only. Adding it happens in Claude: the person
   pastes the address there, Claude sends the browser to our sign-in, and the
   server hands the request to this app as /?claude=<id>. Here the signed-in
   person sees who asks and where the answer goes, and allows or refuses.
   The server decides everything that matters — which account, what is read,
   whether a connection still counts; this screen only asks and lists. */
let CSTAT=null, CASK=null;
const CLAUDE_NAME='Claude';
async function claudeLoad(){
  if(!signedIn()){CSTAT={signedOut:true};return}
  try{CSTAT=await api('claude/grants');CONNS=CSTAT.services||[]}catch(e){CSTAT={error:e.message}}
}
/* The old answer goes before the screen is drawn: opened again, it showed the list as it was last time, with no
   wait line, until both answers were back. */
function claudeOpen(){CSTAT=null;go('claude');Promise.all([claudeLoad(),proLoad()]).then(render)}
function claudeRowSub(){
  if(!CSTAT||!CSTAT.grants)return'';
  return CSTAT.grants.length?t('claude.rowOn'):t('claude.rowOff');
}
/* The free plan holds a number of services connected (core/pro.js); connecting again one that is connected is not one
   more. The list is the server's, which decides for itself when the person allows (worker/mcp.js mcpDecide). */
const connHeld=()=>signedIn()?CONNS:[];
function connRoom(name){
  const n=proLimit('integrations'), held=connHeld();
  return n==null||held.length<n||(!!name&&held.indexOf(name.toLowerCase())>=0);
}
const cWhen=ms=>ms?fmtDate(new Date(ms).toISOString().slice(0,10),{day:'numeric',month:'short'}):'—';
function viewClaude(params){
  if(params&&params.ask)return viewClaudeAsk(params.ask);
  const s=CSTAT, p=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
  let body;
  if(!s)body=uiWait(CLAUDE_NAME);
  else if(s.signedOut)body=uiStack(p(t('claude.intro')),p(t('claude.signIn'),'sm muted'),uiBtn(tr('Увійти поштою'),'authSheet()','primary'));
  else if(s.error)body=uiStack(p(s.error,'sm muted'),uiBtn(t('food.retry'),'claudeOpen()'));
  else{
    body=uiStack(p(t('claude.intro')),p(t('claude.readOnly'),'sm muted'),
      uiBtn(t('claude.connect'),'claudeConnect()','primary'),p(t('claude.connectHint'),'tiny dim'),
      '<div class="card" id="c_how">'+uiStack('<b class="sm">'+esc(t('claude.manualT'))+'</b>',
        '<code id="c_url" translate="no" style="word-break:break-all">'+esc(s.url)+'</code>',
        uiBtn(t('claude.copy'),'claudeCopy()'))+'</div>',
      p(t('claude.synced'),'tiny dim'),
      s.grants.length?'<div class="card" id="c_list">'+uiStack('<b class="sm">'+esc(t('claude.listT'))+'</b>',
        s.grants.map(g=>'<div class="k-stack">'+p((g.name||CLAUDE_NAME)+' · '+t('claude.since',{when:cWhen(g.since)}))+
          p(g.used?t('claude.used',{when:cWhen(g.used)}):t('claude.notUsed'),'tiny dim')+
          uiBtn(t('claude.disconnect'),"claudeRevokeAsk('"+esc(g.id)+"')",'ghost')+'</div>').join(''))+'</div>'
        :p(t('claude.none'),'sm muted'));
  }
  return uiScreen({title:CLAUDE_NAME,body:body});
}
/* Claude's install link opens its "Add custom connector" dialog with the
   name and address filled in (claude.com/docs/connectors/building/directory-vs-custom);
   Claude still asks the person to confirm, and then sends them here to allow. */
function claudeConnect(){
  const u=CSTAT&&CSTAT.url; if(!u)return;
  if(!connRoom(CLAUDE_NAME)){proOpen('integrations');return}
  window.open('https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OVERHUMAN&connectorUrl='+encodeURIComponent(u),'_blank','noopener');
}
async function claudeCopy(){
  const u=CSTAT&&CSTAT.url; if(!u)return;
  try{await navigator.clipboard.writeText(u);toast(t('claude.copied'),{kind:'ok'})}catch(e){toast(u,{kind:'info'})}
}
function claudeRevokeAsk(id){
  confirmSheet(t('claude.discQ'),t('claude.discBody'),t('claude.disconnect'),async function(){
    try{await api('claude/revoke',{method:'POST',body:{id:id}});toast(t('claude.discDone'),{kind:'ok'})}catch(e){toast(e.message,{kind:'bad'})}
    await claudeLoad();render();
  });
}

/* ---------- the request from Claude ---------- */
function viewClaudeAsk(id){
  const p=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
  let body;
  if(!signedIn())body=uiStack(p(t('claude.askSignIn')),uiBtn(tr('Увійти поштою'),'authSheet()','primary'));
  else if(!CASK||CASK.id!==id){body=uiWait(CLAUDE_NAME);claudeAskLoad(id)}
  else if(CASK.error)body=uiStack(p(t('claude.expired'),'sm muted'),uiBtn(t('claude.toList'),'claudeOpen()'));
  else body=uiStack('<b>'+esc(t('claude.askT',{name:CASK.client||CLAUDE_NAME}))+'</b>',
    p(t('claude.askWhat')),p(t('claude.readOnly'),'sm muted'),
    p(t('claude.askBack',{host:CASK.host}),'sm'),
    CASK.local?p(t('claude.askLocal'),'sm warn'):'',
    uiBtn(t('claude.allow'),"claudeDecide(this,'"+esc(id)+"',true)",'primary'),
    uiBtn(t('claude.deny'),"claudeDecide(this,'"+esc(id)+"',false)",'ghost'));
  return uiScreen({title:CLAUDE_NAME,body:body});
}
let CASKING=false;
async function claudeAskLoad(id){
  if(CASKING)return; CASKING=true;
  try{const r=await api('claude/request?id='+encodeURIComponent(id));CASK=Object.assign({id:id},r)}
  catch(e){CASK={id:id,error:true}}
  finally{CASKING=false}
  render();
}
async function claudeDecide(btn,id,allow){
  try{const r=await uiBusy(btn,()=>api('claude/decide',{method:'POST',body:{id:id,allow:allow}}));
    if(allow)haptic('success');
    location.href=r.redirect}
  catch(e){
    /* no room on the free plan: the request is still good, and Back from the Pro screen returns to it */
    if(e&&e.code==='claude.plan'){await Promise.all([claudeLoad(),proLoad()]);proOpen('integrations');return}
    CASK={id:id,error:true};render()}
}
/* Claude's sign-in hands over as /?claude=<id>. A person not signed in yet may leave for Google's or Apple's page, or
   open the link in the letter: the app then starts anew as /?signin=…, so the id waits on this phone for as long as the
   server keeps the request (worker/mcp.js MCP_REQ_TTL) and is asked after that sign-in, once. */
const CLAUDE_KEY='overhuman.claudeask', CLAUDE_ASK_MS=10*60*1000;
const CLAUDE_SIGNED=typeof location==='object'&&/[?&]signin=/.test(location.search||'');   // read before authLanding() cleans the address
function claudeKeep(id){try{if(id)localStorage.setItem(CLAUDE_KEY,JSON.stringify({id:id,at:Date.now()}));else localStorage.removeItem(CLAUDE_KEY)}catch(e){}}
function claudeKept(){
  let o=null;try{o=JSON.parse(localStorage.getItem(CLAUDE_KEY))}catch(e){}
  claudeKeep('');
  const age=o?Date.now()-o.at:-1;
  return o&&/^[0-9a-f]{8,64}$/.test(o.id)&&age>=0&&age<CLAUDE_ASK_MS?o.id:'';
}
function claudeBack(){
  const m=/[?&]claude=([0-9a-f]{8,64})/.exec(location.search||''), id=m?m[1]:CLAUDE_SIGNED?claudeKept():''; if(!id)return;
  if(m){history.replaceState(null,'',location.pathname+location.hash);claudeKeep(signedIn()?'':id)}
  TAB='me';NAV=[{screen:'claude',params:{ask:id}}];CASK=null;render();
}
if(typeof window!=='undefined')window.addEventListener('load',function(){setTimeout(function(){try{claudeBack()}catch(e){}},300)});
