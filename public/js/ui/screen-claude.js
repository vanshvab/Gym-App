/* OVERHUMAN — Claude: the connector screen and the "allow Claude?" step (worker/mcp.js)

   Claude (claude.ai, Desktop, mobile, Claude Code) reads this account through
   the MCP server at /mcp, and adds to it when the person allows changes; what
   it added stands here with Undo (data/claude-changes.js). Adding it happens in Claude: the person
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
    body=uiStack(p(t('claude.intro')),p(t('claude.ownRule'),'sm muted'),
      uiBtn(t('claude.connect'),'claudeConnect()','primary'),p(t('claude.connectHint'),'tiny dim'),
      '<div class="card" id="c_how">'+uiStack('<b class="sm">'+esc(t('claude.manualT'))+'</b>',
        '<code id="c_url" translate="no" style="word-break:break-all">'+esc(s.url)+'</code>',
        uiBtn(t('claude.copy'),'claudeCopy()'))+'</div>',
      p(t('claude.synced'),'tiny dim'),
      s.grants.length?'<div class="card" id="c_list">'+uiStack('<b class="sm">'+esc(t('claude.listT'))+'</b>',
        s.grants.map(g=>'<div class="k-stack">'+p((g.name||CLAUDE_NAME)+' · '+t('claude.since',{when:cWhen(g.since)}))+
          p(g.used?t('claude.used',{when:cWhen(g.used)}):t('claude.notUsed'),'tiny dim')+
          (g.old?p(t('claude.old'),'tiny dim'):stSwitch(t('claude.write'),g.write,"claudeWrite.bind(null,'"+esc(g.id)+"')")+
            (g.cycle||claudeCycle()?stSwitch(t('claude.cycle'),g.cycle,"claudeCycleSet.bind(null,'"+esc(g.id)+"')")+p(t('claude.cycleFoot'),'tiny dim'):''))+
          uiBtn(t('claude.disconnect'),"claudeRevokeAsk('"+esc(g.id)+"')",'ghost')+'</div>').join(''))+'</div>'
        :p(t('claude.none'),'sm muted'),
      claudeMadeList());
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

/* Offered only to who tracks a cycle and keeps it in the account: Claude reads the account's copy, nothing else. */
const claudeCycle=()=>hasCycle()&&!privLocal();
const claudeCycleSet=(id,v)=>claudeWrite(id,v,'claude/cycle');
async function claudeWrite(id,v,path){
  try{await api(path||'claude/write',{method:'POST',body:{id:id,on:v==='1'}})}catch(e){toast(t(e&&e.code==='claude.again'?'claude.old':'claude.failed'),{kind:'bad'})}
  await claudeLoad();render();
}
/* What Claude added in the last month, each with Undo. */
function claudeMadeName(r){
  const x=r.x;
  return r.kind==='food'?t('claude.mFood',{name:x.name,kcal:fmtNum(Math.round((+x.per.kcal||0)*x.g/100))})
    :r.kind==='water'?t('claude.mWater',{ml:fmtNum(x.ml)})
    :r.kind==='weight'?t('claude.mWeight',{kg:fmtNum(x.kg,{maximumFractionDigits:1})})
    :r.kind==='program'?t('claude.mProgram',{name:x.name}):t('claude.mWorkout',{name:x.dayName});
}
function claudeMadeList(){
  const l=claudeRecent(); if(!l.length)return'';
  return stGroup(t('claude.madeT'),l.map(r=>uiRow({cls:'clrow',raw:true,label:esc(claudeMadeName(r)),sub:esc(fmtD(r.x.date||iso(new Date(r.at)))),
    end:'<button type="button" class="btn sm ghost" aria-label="'+esc(t('claude.undoOne',{what:claudeMadeName(r)}))+'" onclick="claudeUndoAsk(\''+r.kind+'\',\''+esc(r.id)+'\')">'+esc(t('claude.undo'))+'</button>'})),t('claude.madeFoot'));
}
function claudeUndoAsk(kind,id){
  const r=claudeRecent().find(x=>x.kind===kind&&x.id===id); if(!r){render();return}
  confirmSheet(t('claude.undoQ'),claudeMadeName(r),t('claude.undo'),function(){
    const ok=claudeUndo(kind,id);toast(t(ok?'claude.undone':'claude.undoNo'),{kind:ok?'ok':'warn'});render();
  });
}
onData('claude',function(p){
  toast(p.made.length===1?t('claude.added',{what:claudeMadeName({kind:p.made[0].kind,x:claudeMadeX(p.made[0])})}):t('claude.addedN',{n:p.made.length}),
    {kind:'info',action:{label:t('claude.see'),fn:claudeOpen}});
  renderBg();
});
const claudeMadeX=c=>{const o=c.body;return c.kind==='program'?o.p:c.kind==='workout'?{dayName:o.name}:o};

/* ---------- the request from Claude ---------- */
function viewClaudeAsk(id){
  const p=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
  let body;
  if(!signedIn())body=uiStack(p(t('claude.askSignIn')),uiBtn(tr('Увійти поштою'),'authSheet()','primary'));
  else if(!CASK||CASK.id!==id){body=uiWait(CLAUDE_NAME);claudeAskLoad(id)}
  else if(CASK.age)body=uiStack(p(t(CASK.age==='claude.born'?'claude.born':'claude.age'),'sm muted'),
    CASK.age==='claude.born'?uiBtn(t('claude.toProfile'),'idSheet()','primary'):'');
  else if(CASK.error)body=uiStack(p(t('claude.expired'),'sm muted'),uiBtn(t('claude.toList'),'claudeOpen()'));
  else body=uiStack('<b>'+esc(t('claude.askT',{name:CASK.client||CLAUDE_NAME}))+'</b>',
    stGroup(t('claude.sees'),[[t('claude.seeTrain'),t('claude.seeTrainS')],[t('claude.seeFood'),t('claude.seeFoodS')],[t('claude.seeBody'),t('claude.seeBodyS')],
      [t('claude.seeRec'),t('claude.seeRecS')],[t('claude.seeTips'),t('claude.seeTipsS')]].map(r=>uiRow({cls:'clrow',raw:true,label:esc(r[0]),sub:esc(r[1])})),t('claude.never')),
    stGroup(t('claude.canT'),[stSwitch(t('claude.write'),CWRITE,'claudeAskWrite')],t('claude.canFoot')),
    hasCycle()?stGroup(t('claude.cycleT'),[claudeCycle()?stSwitch(t('claude.cycle'),CCYCLE,'claudeAskCycle'):uiRow({cls:'clrow',raw:true,label:esc(t('claude.cyclePhone'))})],claudeCycle()?t('claude.cycleFoot'):''):'',
    p(t('claude.askBack',{host:CASK.host}),'tiny dim'),
    CASK.local?p(t('claude.askLocal'),'sm warn'):'',
    uiBtn(t('claude.allow'),"claudeDecide(this,'"+esc(id)+"',true)",'primary'),
    uiBtn(t('claude.deny'),"claudeDecide(this,'"+esc(id)+"',false)",'ghost'));
  return uiScreen({title:CLAUDE_NAME,body:body});
}
/* Off until the person turns it on for this very request. */
let CWRITE=false, CCYCLE=false;
function claudeAskCycle(v){CCYCLE=v==='1';render()}
function claudeAskWrite(v){CWRITE=v==='1';render()}
let CASKING=false;
async function claudeAskLoad(id){
  if(CASKING)return; CASKING=true; CWRITE=false;CCYCLE=false;
  try{const r=await api('claude/request?id='+encodeURIComponent(id));CASK=Object.assign({id:id},r)}
  catch(e){CASK={id:id,error:true}}
  finally{CASKING=false}
  render();
}
async function claudeDecide(btn,id,allow){
  try{const r=await uiBusy(btn,()=>api('claude/decide',{method:'POST',body:{id:id,allow:allow,write:allow&&CWRITE,cycle:allow&&CCYCLE&&claudeCycle(),terms:2}}));
    if(allow)haptic('success');
    location.href=r.redirect}
  catch(e){
    /* no room on the free plan: the request is still good, and Back from the Pro screen returns to it */
    if(e&&e.code==='claude.plan'){await Promise.all([claudeLoad(),proLoad()]);proOpen('integrations');return}
    if(e&&(e.code==='claude.age'||e.code==='claude.born')){CASK=Object.assign({},CASK,{age:e.code});render();return}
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
