/* OVERHUMAN — the crew: feed, comments, friends, invite links, reporting and
   blocking, messages and joint sessions. Every request goes through api()
   (data/api.js). Moved out of data/api.js (audit D1).
*/

/* ============================================================
   SCREEN: crew
   ============================================================ */
let CREW='feed', CREWDATA={}, CREWBUSY={}, CREWERR={}, CHAT=null;
function viewCrew(){
  if(!signedIn())return'<div class="empty crewin"><b>'+esc(t('crew.needAccount'))+'</b>'+
    '<p class="sm">'+esc(t('crew.needAccountWhy'))+'</p>'+
    '<button class="btn primary" onclick="authSheet()">'+esc(t('crew.signIn'))+'</button></div>';
  let h='<div class="seg crewseg">'+
    [['feed','crew.tab.feed'],['chats','crew.tab.chats'],['friends','crew.tab.friends'],['invites','crew.tab.invites']].map(([k,l])=>
    '<button aria-pressed="'+(CREW===k)+'" onclick="setCrew(\''+k+'\')">'+esc(t(l))+badge(pulseOf(k))+'</button>').join('')+'</div>';
  h+=pushNudge();
  const d=CREWDATA[CREW];
  if(d===undefined){
    if(!CREWBUSY[CREW]){CREWBUSY[CREW]=1;setTimeout(loadCrew,0)}
    return h+uiSkel(4);
  }
  /* Design audit V10: the reason, and a way to try again without leaving. */
  /* Ivan, 15 Dec, wifi on: «Чому я не бачу тренувань людей?» — every failure
     here said "No connection". Only a request that never reached the server
     says so; a server that answered with an error says what api() made of it
     (data/api.js: the server's problem, too slow, or its own refusal). */
  if(d===null){
    const e=CREWERR[CREW]||{}, net=e.code==='offline'||(e.code==='unreachable'&&!e.status);
    return h+'<div class="empty crewoff" data-why="'+(net?'net':'server')+'"><p class="sm">'+
      esc(net?t('crew.offline'):(e.message||t('net.server')))+'</p>'+uiBtn(t('crew.retry'),'setCrew(CREW)','primary')+'</div>';
  }
  /* The beta draws the Clean look (ui/crew-look.js, Ivan 13 Dec); the classic design draws these.
     Feed and Together keep their content inside the look's root (its 44 px taps). */
  const clean=crewLook()==='clean', wrap=function(x){return clean?'<div class="cl-root cl-clean">'+x+'</div>':x};
  if(CREW==='feed')return h+wrap(renderFeed(d));
  if(CREW==='friends')return h+(clean?clFriends(d):renderFriends(d));
  if(CREW==='invites')return h+wrap(renderInvites(d));
  return h+(clean?clChats(d):renderChats(d));
}
function setCrew(k){CREW=k;CREWDATA[k]=undefined;delete CREWBUSY[k];CHAT=null;render()}
async function loadCrew(){
  const k=CREW;
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{CREWDATA[k]=await api(route);CREWERR[k]=null}catch(e){CREWDATA[k]=null;CREWERR[k]=e}
  delete CREWBUSY[k];
  if(CREW===k)renderBg();
  if(CREWDATA[k])safNoticeCheck();
}

/* ---------- feed ---------- */
function renderFeed(d){
  const f=d.feed||[];
  if(!f.length)return'<div class="empty"><b>'+esc(t('crew.feedEmpty'))+'</b>'+
    '<p class="sm">'+esc(t('crew.feedEmptyHow'))+'</p></div>';
  return'<div class="feed">'+f.map(w=>
    '<div class="card fcard">'+
      '<div class="spread"><div class="favrow">'+avaFor(w.handle,w.name,w.ava)+'<div><b class="sm">'+esc(w.name)+'</b>'+
      (w.mine?' <span class="pill">'+esc(t('crew.you'))+'</span>':'')+
      '<div class="tiny dim">@'+esc(w.handle)+' · '+fmtD(w.date)+'</div></div></div>'+
      (w.meso?'<span class="pill cool">'+esc(w.meso)+(w.week?' W'+w.week:'')+'</span>':'')+'</div>'+
      '<div class="ftitle">'+(w.title?usr(w.title):esc(t('crew.workout')))+'</div>'+
      '<div class="row tiny muted fstats">'+
      '<span>'+esc(t('crew.stat.time'))+' <b class="num">'+esc(t('crew.min',{n:w.duration_min||0}))+'</b></span>'+
      '<span>'+esc(t('crew.stat.sets'))+' <b class="num">'+(w.sets||0)+'</b></span>'+
      (w.stim!=null?'<span>'+esc(t('crew.stat.stim'))+' <b class="num">'+w.stim+'</b></span>'
        :'<span>'+esc(t('crew.stat.volume'))+' <b class="num">'+esc(t('crew.kg',{n:Math.round(w.volume_kg||0)}))+'</b></span>')+'</div>'+
      (w.exercises&&w.exercises.length?'<div class="tiny dim fexs">'+
        w.exercises.map(e=>esc(e.sets+' × ')+usr(e.name)).join(' · ')+'</div>':'')+
      feedActions(w)+
      '</div>').join('')+'</div>';
}
/* The row under a workout. Icons, not worded buttons: three full-width
   buttons stacked under every card turned a feed into a column of calls to
   action, and a heart needs no label in any language. The count sits beside
   the glyph and is absent at zero, so an untouched card stays quiet.

   The liked heart is not filled. Nothing in this icon set is (see ui/icons.js):
   a filled glyph beside outlined ones reads as another family, so the pressed
   state is carried the same way the live tab carries it — full colour and a
   heavier stroke. */
function feedAct(on,name,n,label,call,warm){
  return'<button class="fact'+(on?' on':'')+(on&&warm?' warm':'')+'" aria-pressed="'+(on?'true':'false')+'" '+
    'aria-label="'+esc(label)+'" onclick="'+call+'">'+
    icon(name,21,0,on)+(n?'<span class="num tiny">'+n+'</span>':'')+'</button>';
}
function feedActions(w){
  return'<div class="facts">'+
    feedAct(w.liked,'heart',w.likes,t('crew.like'),'toggleLike(\''+w.id+'\','+(w.liked?'false':'true')+')',true)+
    feedAct(false,'comment',w.comments,t('crew.comments'),'openComments(\''+w.id+'\')')+
    (w.mine?'':feedAct(false,'send',0,t('crew.message'),'openChat(\''+esc(w.handle)+'\')'))+
    (w.mine?'':feedAct(false,'more',0,t('crew.more'),'safMore({handle:\''+esc(w.handle)+'\',kind:\'workout\',id:\''+esc(w.id)+'\',friend:true})'))+
    '</div>';
}
/* ---------- comments ---------- */
/* Held open while the sheet is: the list is fetched once per opening and the
   sheet redraws from COMM, so typing does not re-request. */
let COMM=null;
async function openComments(id){
  COMM={id,list:undefined,draft:''};
  commDraw();
  try{COMM.list=(await api('comments?workout_id='+encodeURIComponent(id))).comments||[]}
  catch(e){COMM.list=null;COMM.err=e.message}
  if(COMM&&COMM.id===id)commDraw();
}
function commDraw(){
  const c=COMM; if(!c)return;
  let h='<h3>'+esc(t('crew.comments'))+'</h3>';
  if(c.list===undefined)h+=uiWait(t('crew.loading'));
  else if(c.list===null)h+='<p class="muted sm center commoff">'+esc(c.err||t('crew.noNet'))+'</p>';
  else if(!c.list.length)h+='<p class="muted sm">'+esc(t('crew.noComments'))+'</p>';
  else h+='<div class="stack commlist">'+c.list.map(function(m){
    return'<div class="spread comm"><div class="grow">'+
      '<b class="sm">'+usr(m.name)+'</b>'+(m.mine?' <span class="pill">'+esc(t('crew.you'))+'</span>':'')+
      '<div class="tiny dim">@'+usr(m.handle)+' · '+esc(commWhen(m.at))+'</div>'+
      '<div class="sm commbody">'+usr(m.body)+'</div></div>'+
      (m.mine?'<button class="fact" aria-label="'+esc(t('crew.delete'))+'" onclick="delComment(\''+m.id+'\')">'+icon('trash',17)+'</button>'
        :'<button class="fact" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(m.handle)+'\',kind:\'comment\',id:\''+esc(m.id)+'\',back:\'comments\'})">'+icon('more',17)+'</button>')+
    '</div>';
  }).join('')+'</div>';
  /* The field is live even while the list loads: there is nothing to read
     first before you can write, and a disabled box would only say "wait". */
  h+='<div class="row commin">'+
    '<input type="text" id="comm_in" class="grow" maxlength="500" aria-label="'+esc(t('crew.writeComment'))+'" placeholder="'+esc(t('crew.writeComment'))+'" '+
    'value="'+esc(c.draft||'')+'" oninput="if(COMM)COMM.draft=this.value" '+
    'onkeydown="if(event.key===\'Enter\')sendComment()">'+
    '<button class="btn primary send" aria-label="'+esc(t('crew.send'))+'" onclick="sendComment()">'+icon('send',18)+'</button></div>';
  sheet(h);
}
/* "just now / 14 min / 3 h", then the date. A clock time under every line in a
   thread of four is noise; the age is what the reader wants. */
function commWhen(ts){
  const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return t('crew.justNow');
  if(s<3600)return t('crew.min',{n:Math.round(s/60)});
  if(s<86400)return t('crew.hours',{n:Math.round(s/3600)});
  return fmtD(new Date(ts).toISOString().slice(0,10));
}
async function sendComment(){
  const c=COMM; if(!c)return;
  const el=$('#comm_in'), body=((el&&el.value)||c.draft||'').trim();
  if(!body)return;
  c.draft='';if(el)el.value='';
  try{
    await api('comments',{method:'POST',body:{workout_id:c.id,body:body}});
    c.list=(await api('comments?workout_id='+encodeURIComponent(c.id))).comments||[];
    commCount(c.id,c.list.length);
    commDraw();render();
  }catch(e){c.draft=body;if(!safModErr(e))toast(e.message)}
}
async function delComment(cid){
  const c=COMM; if(!c)return;
  try{
    await api('comments',{method:'DELETE',body:{workout_id:c.id,id:cid}});
    c.list=(c.list||[]).filter(function(m){return m.id!==cid});
    commCount(c.id,c.list.length);
    commDraw();render();
  }catch(e){toast(e.message)}
}
/* Keep the number under the card in step with the sheet without refetching
   the whole feed for one word. */
function commCount(id,n){
  const w=((CREWDATA.feed||{}).feed||[]).find(function(x){return x.id===id});
  if(w)w.comments=n;
}

async function toggleLike(id,on){
  try{
    await api('likes',{method:on?'POST':'DELETE',body:{workout_id:id}});
    const w=(CREWDATA.feed.feed||[]).find(x=>x.id===id);
    if(w){w.liked=on;w.likes=(w.likes||0)+(on?1:-1);if(w.likes<0)w.likes=0}
    render();
  }catch(e){toast(e.message)}
}

/* ---------- friends ---------- */
function renderFriends(d){
  const fr=d.friends||[];
  const inc=fr.filter(f=>f.status==='pending'&&f.incoming);
  const out=fr.filter(f=>f.status==='pending'&&!f.incoming);
  const ok=fr.filter(f=>f.status==='accepted');
  let h='<div class="card"><div class="spread"><div class="grow">'+
    '<div class="tiny dim">'+esc(t('crew.yourHandle'))+'</div><b class="sm">@'+esc(CL().user.handle)+'</b></div>'+
    '<button class="btn sm fadd" onclick="addFriendPrompt()">'+esc(t('crew.addFriend'))+'</button></div>'+
    '<button class="btn block frshare" onclick="shareInvite()">'+icon('send',18)+esc(t('crew.shareLink'))+'</button>'+
    '<p class="tiny muted frnote">'+esc(t('crew.shareWhy'))+'</p></div>';
  /* A person is one kit row: avatar, name and @handle that shorten with an ellipsis, and the actions on the
     right that never shrink or cover the text (a long name or code used to run under "Message"). Only the name
     and handle are ever drawn - never an email (test/friends-privacy.test.js). */
  const who=f=>({pic:avaFor(f.handle,f.name,f.ava,'fava-lg'),label:esc(f.name),sub:'@'+esc(f.handle),raw:true,cls:'crewrow'});
  const more=(f,friend)=>'<button class="iconbtn" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(f.handle)+'\','+
    (friend?'name:\''+esc(f.name).replace(/'/g,'')+'\',':'')+'kind:\'user\''+(friend?',friend:true':'')+'})">'+icon('more',16)+'</button>';
  if(inc.length)h+='<div class="sectitle frsec">'+esc(t('crew.requestsIn'))+'</div>'+uiList(inc.map(f=>uiRow(Object.assign(who(f),{cls:'crewrow req',
    end:more(f,false)+'<span class="reqact"><button class="btn sm primary" onclick="respondFriend(\''+esc(f.handle)+'\',true)">'+esc(t('crew.accept'))+'</button>'+
      '<button class="btn sm ghost" onclick="respondFriend(\''+esc(f.handle)+'\',false)">'+esc(t('crew.decline'))+'</button></span>'}))));
  if(ok.length)h+='<div class="sectitle frsec">'+esc(t('crew.friendsTitle'))+'</div>'+uiList(ok.map(f=>uiRow(Object.assign(who(f),{
    end:'<button class="btn sm" onclick="openChat(\''+esc(f.handle)+'\')">'+esc(t('crew.message'))+'</button>'+more(f,true)}))));
  if(out.length)h+='<div class="sectitle frsec">'+esc(t('crew.requestsOut'))+'</div>'+uiList(out.map(f=>uiRow(Object.assign(who(f),{
    end:'<span class="pill">'+esc(t('crew.waiting'))+'</span>'}))));
  if(!fr.length)h+='<div class="empty"><b>'+esc(t('crew.noFriends'))+'</b><p class="sm">'+esc(t('crew.noFriendsHow'))+'</p></div>';
  /* Who is blocked, behind a tap; and, for the owner only, the reports to act on. */
  const extra=[];
  if(d.reports!=null)extra.push(uiRow({label:esc(t('crew.reports')),raw:true,value:String(d.reports),chev:true,onclick:'safReports()',cls:'safreports'}));
  if(d.blocked)extra.push(uiRow({label:esc(t('crew.blockedList')),raw:true,value:String(d.blocked),chev:true,onclick:'safBlockedSheet()',cls:'safblocked'}));
  if(extra.length)h+='<div class="safrows">'+uiList(extra)+'</div>';
  return h;
}
function addFriendPrompt(pre){
  sheet('<h3>'+esc(t('crew.addTitle'))+'</h3><label class="field"><span>'+esc(t('crew.handle'))+'</span>'+
    '<input type="text" id="fr_h" placeholder="'+esc(t('crew.handlePh'))+'" autocapitalize="off" value="'+esc(pre||'')+'"></label>'+
    '<button class="btn block primary" onclick="addFriend()">'+esc(t('crew.sendRequest'))+'</button>'+
    '<div id="fr_msg" class="tiny muted center"></div>');
}
/* ---------- invite by link ----------
   A nickname typed from memory is one letter away from a request sent to a
   stranger. A link carries it exactly, and opens the app on the request with
   the field already filled. */
function inviteLink(handle){
  return location.origin+'/?add='+encodeURIComponent(handle||(CL().user||{}).handle||'');
}
async function shareInvite(){
  const h=(CL().user||{}).handle; if(!h)return;
  const url=inviteLink(h);
  const data={title:'OVERHUMAN',text:t('crew.inviteText',{h:h}),url:url};
  /* The system sheet where there is one: it reaches the messenger the two of
     them actually use, which no in-app list could guess. Clipboard otherwise,
     and the link shown in plain text if even that is refused, so the invite
     is never a button that silently does nothing. */
  try{ if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return} }
  catch(e){ if(e&&e.name==='AbortError')return }
  try{ await navigator.clipboard.writeText(url); toast(t('crew.linkCopied')); return }catch(e){}
  sheet('<h3>'+esc(t('crew.yourLink'))+'</h3><p class="sm muted">'+esc(t('crew.yourLinkHow'))+'</p>'+
    '<input type="text" class="block" readonly aria-label="'+esc(t('crew.yourLink'))+'" onclick="this.select()" value="'+esc(url)+'">');
}
/* A link opened on this device (?add=<nickname>, ?inv=<token>) is kept and
   answered in ui/crew-look.js: invFromUrl, viewInvite, inviteFlush. */
async function addFriend(){
  try{
    const r=await api('friends/request',{method:'POST',body:{handle:$('#fr_h').value}});
    closeSheet();
    toast(t(r.status==='accepted'?'crew.nowFriends':r.status==='pending'?'crew.requestSent':'crew.alreadyFriends'));
    setCrew('friends');pulse();
  }catch(e){$('#fr_msg').textContent=e.code==='block.first'?t('crew.blockFirst'):tr(e.message)}
}
async function respondFriend(handle,accept){
  try{
    const r=await api('friends/respond',{method:'POST',body:{handle,accept}});
    if(accept&&r.status==='accepted')toast(t('crew.nowFriends'));
    crewQuiet('friends');pulse();
  }catch(e){toast(tr(e.message))}
}
/* Ending a friendship is its own route: "declining" only answers a request
   that is still pending, and the server refuses it for an accepted one. */
async function removeFriend(handle){
  try{await api('friends',{method:'DELETE',body:{handle}});crewQuiet('friends');pulse()}
  catch(e){toast(tr(e.message))}
}
function unfriend(handle,name){
  confirmSheet(t('crew.unfriendQ'),'@'+handle+' · '+t('crew.unfriendWhat'),t('crew.delete'),function(){removeFriend(handle)});
}

/* ---------- reporting and blocking (worker/safety.js, App Store 1.2) ----------
   One sheet of actions for a person or something of theirs, then the next
   step drawn into the same sheet (a popup never opens over another): the
   reasons, then the thank-you with the offer to block. Choices only, no
   typing. o = {handle, name?, kind: 'workout'|'comment'|'message'|'user', id?,
   friend?, back?} — back:'comments' returns to the comments sheet once the
   report is sent.
   Reasons, their order and the owner's actions: domain/moderation.js (Ivan,
   15 Dec: «Мають бути репорти на людей. Якщо вони щось продають чи спамлять,
   чи пропагандою займаються, ображають інших і так далі»). */
let SAF=null;
/* code → key, each key written out whole (test/strings.test.js); the sheet's order is MOD_REASONS */
const SAF_WHY={spam:'crew.why.spam',selling:'crew.why.selling',abuse:'crew.why.abuse',hate:'crew.why.hate',propaganda:'crew.why.propaganda',
  sexual:'crew.why.sexual',violence:'crew.why.violence',impersonation:'crew.why.impersonation',minor:'crew.why.minor',other:'crew.why.other'};
const SAF_WHYD={spam:'crew.whyd.spam',selling:'crew.whyd.selling',abuse:'crew.whyd.abuse',hate:'crew.whyd.hate',propaganda:'crew.whyd.propaganda',
  sexual:'crew.whyd.sexual',violence:'crew.whyd.violence',impersonation:'crew.whyd.impersonation',minor:'crew.whyd.minor',other:'crew.whyd.other'};
const SAF_KIND={comment:'crew.kind.comment',message:'crew.kind.message',workout:'crew.kind.workout',user:'crew.kind.user'};
function safMore(o){SAF=o;safDraw()}
/* The one "⋯" for a person or something of theirs, wherever they appear —
   a feed card, a comment, a chat, a request, a row of people found. Opens the
   same sheet: report, block, and unfriend for a friend.
   o as safMore's; opt {size, cls}. */
function safMenu(o,opt){
  const p=opt||{}, q={handle:String(o.handle||''),kind:o.kind||'user'};
  if(o.id!=null)q.id=String(o.id);
  if(o.name)q.name=String(o.name).replace(/['"<>]/g,'');
  if(o.friend)q.friend=true;
  if(o.back)q.back=String(o.back);
  return'<button type="button" class="iconbtn plain safmenu'+(p.cls?' '+p.cls:'')+'" aria-label="'+esc(t('crew.more'))+'" '+
    'onclick="safMore('+esc(JSON.stringify(q))+')">'+icon('more',p.size||20)+'</button>';
}
/* Where "Back" and "Done" return to: the comments sheet this came from, or nowhere. */
function safDone(){const o=SAF;SAF=null;if(o&&o.back==='comments'&&COMM)commDraw();else closeSheet()}
function safDraw(){
  const o=SAF; if(!o)return;
  const h=o.handle, rows=[];
  const what={workout:t('crew.reportPost'),comment:t('crew.reportComment'),message:t('crew.reportMessage'),user:t('crew.reportUser',{h:h})}[o.kind];
  if(what)rows.push(uiRow({label:esc(what),raw:true,pic:uiPic('warn'),onclick:'safReasons()',cls:'safreport'}));
  /* In their conversation: one of the messages they sent, picked from the last few. */
  if(o.kind==='user'&&safTheirs(h).length)rows.push(uiRow({label:esc(t('crew.reportMessage')),raw:true,pic:uiPic('comment'),onclick:'safMsgPick()',cls:'safreportmsg'}));
  rows.push(uiRow({label:esc(t('crew.block',{h:h})),raw:true,pic:uiPic('close'),onclick:'safBlockAsk()',cls:'safblock'}));
  if(o.friend)rows.push(uiRow({label:esc(t('crew.unfriend')),raw:true,pic:uiPic('trash'),onclick:"SAF=null;unfriend('"+esc(h)+"','"+esc(o.name||h).replace(/'/g,'')+"')",cls:'safunfriend'}));
  sheet('<div class="safsheet">'+uiStack('<h3>@'+usr(h)+'</h3>',uiList(rows),uiBtn(t(o.back?'crew.back':'crew.cancel'),'safDone()'))+'</div>');
}
/* The messages the other person sent in the open conversation, newest first. */
function safTheirs(h){
  const d=CHAT&&CHAT.handle===h&&CHAT.data;
  return d&&Array.isArray(d.messages)?d.messages.filter(function(m){return!m.mine&&!m.pending}).slice(-8).reverse():[];
}
function safMsgPick(){
  const o=SAF; if(!o)return;
  const list=safTheirs(o.handle);
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.pickMessage'))+'</h3>',
    uiList(list.map(m=>uiRow({label:usr(String(m.body||'').slice(0,120)),raw:true,sub:esc(commWhen(m.at)),
      onclick:"safMsgSet('"+esc(String(m.id))+"')",cls:'safmsg'}))),
    uiBtn(t('crew.back'),'safDraw()'))+'</div>');
}
function safMsgSet(id){
  const o=SAF; if(!o)return;
  SAF=Object.assign({},o,{kind:'message',id:id,from:o});
  safReasons();
}
function safReasons(){
  const o=SAF; if(!o)return;
  const order=typeof MOD_REASONS!=='undefined'?MOD_REASONS:Object.keys(SAF_WHY);
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.why'))+'</h3>',
    uiList(order.filter(k=>SAF_WHY[k]).map(k=>uiRow({label:esc(t(SAF_WHY[k])),raw:true,sub:esc(t(SAF_WHYD[k])),
      onclick:"safSend('"+k+"',this)",cls:'safwhy','attr':'data-why="'+k+'"'}))),
    uiBtn(t('crew.back'),o.from?'safBackFrom()':'safDraw()'))+'</div>');
}
/* Back from the reasons for a message picked out of a conversation: the person's sheet again. */
function safBackFrom(){if(SAF&&SAF.from)SAF=SAF.from;safDraw()}
/* What was reported leaves the reporter's screen at once; the server hides it from them too. */
function safHideLocal(o){
  if(o.kind==='comment'&&COMM&&Array.isArray(COMM.list)){COMM.list=COMM.list.filter(function(m){return m.id!==o.id});commCount(COMM.id,COMM.list.length)}
  if(o.kind==='workout'&&CREWDATA.feed&&Array.isArray(CREWDATA.feed.feed))CREWDATA.feed.feed=CREWDATA.feed.feed.filter(function(w){return w.id!==o.id});
  if(o.kind==='message'&&CHAT&&CHAT.data&&Array.isArray(CHAT.data.messages)){
    CHAT.data.messages=CHAT.data.messages.filter(function(m){return String(m.id)!==String(o.id)});
    if(document.getElementById('thread'))chatRedraw();
  }
}
async function safSend(reason,el){
  const o=SAF; if(!o)return;
  try{
    await uiBusy(el,()=>api('reports',{method:'POST',body:{kind:o.kind,id:o.kind==='user'?o.handle:o.id,reason:reason}}));
    if(SAF!==o)return;
    safHideLocal(o);
    if(o.kind==='workout'&&CREW==='feed')renderBg();
    sheet('<div class="safsheet safthanks">'+uiStack('<h3>'+esc(t('crew.done'))+'</h3>','<p class="sm">'+esc(t('crew.reported'))+'</p>',
      uiBtn(t('crew.block',{h:o.handle}),'safBlockAsk()','danger'),uiBtn(t('crew.done'),'safDone()','primary'))+'</div>');
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
function safErr(e){
  const k={'report.own':'crew.err.report.own','report.gone':'crew.err.report.gone','report.many':'crew.err.report.many',
    'mod.suspended':'crew.err.mod.suspended','mod.banned':'crew.err.mod.banned'}[e&&e.code];
  return t(k||'crew.err.other');
}
function safBlockAsk(){
  const o=SAF; if(!o)return;
  const h=o.handle;
  confirmSheet(t('crew.blockQ',{h:h}),t('crew.blockWhat'),t('crew.blockOk'),function(){safBlock(h)});
}
async function safBlock(h){
  SAF=null;
  try{
    await api('blocks',{method:'POST',body:{handle:h}});
    toast(t('crew.blocked',{h:h}));
    if(typeof haptic==='function')haptic('ok');
    /* Out of their conversation, and every list redrawn without them. */
    if(CHAT&&CHAT.handle===h){CHAT=null;NAV=[];}
    CREWDATA={};setCrew(CREW);if(typeof pulse==='function')pulse();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safBlockedSheet(){
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.blockedList'))+'</h3>',uiWait(t('crew.loading')))+'</div>');
  let list=null;
  try{list=(await api('blocks')).blocked||[]}catch(e){toast(safErr(e),{kind:'warn'});return}
  if(!$('#scrim .safsheet'))return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.blockedList'))+'</h3>',
    list.length?uiList(list.map(b=>uiRow({label:usr(b.name),raw:true,sub:'@'+usr(b.handle),
      end:uiBtn(t('crew.unblock'),"safUnblock('"+esc(b.handle)+"',this)",'sm')}))):'<p class="sm muted">'+esc(t('crew.blockedNone'))+'</p>',
    uiBtn(t('crew.done'),'closeSheet()'))+'</div>');
}
async function safUnblock(h,el){
  try{
    await uiBusy(el,()=>api('blocks',{method:'DELETE',body:{handle:h}}));
    toast(t('crew.unblocked',{h:h}));
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safBlockedSheet();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
/* The owner's queue: what was reported, by whom, about whom, and the copy of
   it kept when it was reported. Urgent first (a minor's safety, or hidden from
   everyone after several reports). Remove takes the content; warn, suspend and
   ban take it too and tell the person why, with where to appeal; dismiss closes. */
async function safReports(){
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',uiWait(t('crew.loading')))+'</div>');
  let list=null, photos=[];
  try{const d=await api('reports');list=d.reports||[];photos=d.photos||[]}catch(e){toast(safErr(e),{kind:'warn'});return}
  if(!$('#scrim .safsheet'))return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',
    safPhotos(photos),
    list.length||photos.length?list.map(r=>'<div class="card safrep'+(r.urgent?' urgent':'')+'" data-rid="'+esc(r.id)+'">'+uiStack(
      '<b class="sm">'+(r.urgent?'<span class="pill bad safurgent">'+esc(t('crew.urgent'))+'</span> ':'')+esc(t(SAF_KIND[r.kind]||SAF_KIND.user))+'</b>',
      '<span class="tiny dim">'+esc(t('crew.reportBy',{by:r.by||'—',about:r.about||'—',why:t(SAF_WHY[r.reason]||SAF_WHY.other)}))+
        (r.people>1?' · '+esc(t('crew.people',{n:r.people})):'')+(r.held?' · '+esc(t('crew.held')):'')+'</span>',
      '<p class="sm safcopy">'+usr(r.content||'')+'</p>',
      '<div class="k-chips">'+(r.kind==='user'?'':uiBtn(t('crew.remove'),"safResolve('"+esc(r.id)+"','remove',this)",'danger sm'))+
        uiBtn(t('crew.warn'),"safResolve('"+esc(r.id)+"','warn',this)",'sm')+
        uiBtn(t('crew.suspend',{n:MOD_SUSPEND_DAYS}),"safResolveAsk('"+esc(r.id)+"','suspend','"+esc(r.about||'')+"')",'danger sm')+
        uiBtn(t('crew.ban'),"safResolveAsk('"+esc(r.id)+"','ban','"+esc(r.about||'')+"')",'danger sm')+
        uiBtn(t('crew.dismiss'),"safResolve('"+esc(r.id)+"','dismiss',this)",'sm')+'</div>')+'</div>').join('')
      :'<p class="sm muted">'+esc(t('crew.reportsNone'))+'</p>',
    uiBtn(t('crew.done'),'closeSheet()'))+'</div>');
}
/* Suspend and ban ask first: they take away posting, comments and messages. */
function safResolveAsk(id,action,h){
  confirmSheet(t(action==='ban'?'crew.banQ':'crew.suspendQ',{h:h||'—'}),
    t(action==='ban'?'crew.banWhat':'crew.suspendWhat',{n:MOD_SUSPEND_DAYS}),t(action==='ban'?'crew.ban':'crew.suspend',{n:MOD_SUSPEND_DAYS}),
    function(){safResolve(id,action,null)});
}
/* Photos the 18+ check held for a person (worker/moderation.js): the picture,
   whose and where, what the check leaned to; Allow publishes, Remove takes it. */
const SAF_HELD={unsure:'crew.mod.unsure',mixed:'crew.mod.unsure'};
const SAF_CAT={nudity:'crew.mod.cat.nudity',sexual:'crew.mod.cat.sexual',sexual_minor:'crew.mod.cat.sexual_minor',fitness_skin:'crew.mod.cat.fitness_skin',none:'crew.mod.cat.none'};
function safPhotos(list){
  if(!list.length)return'';
  return'<div class="sectitle">'+esc(t('crew.mod.photos'))+'</div>'+list.map(p=>{
    const k=esc(p.kind)+"','"+esc(p.ref);
    return'<div class="card safrep safphoto">'+uiStack(
      '<img class="safpic" alt="'+esc(t('crew.mod.alt'))+'" src="data:image/jpeg;base64,'+esc(p.data)+'">',
      '<b class="sm">'+esc(t(p.kind==='workout'?'crew.mod.workout':'crew.mod.avatar',{h:p.about||'—'}))+'</b>',
      '<span class="tiny dim">'+esc(t(SAF_HELD[p.why]||'crew.mod.notrun'))+(SAF_CAT[p.category]?' · '+esc(t(SAF_CAT[p.category])):'')+'</span>',
      '<div class="k-chips">'+uiBtn(t('crew.remove'),"safPhoto('"+k+"','remove',this)",'danger sm')+
        uiBtn(t('crew.mod.allow'),"safPhoto('"+k+"','allow',this)",'sm')+'</div>')+'</div>';
  }).join('');
}
async function safPhoto(kind,ref,action,el){
  try{
    await uiBusy(el,()=>api('reports/photo',{method:'POST',body:{kind:kind,ref:ref,action:action}}));
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safReports();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safResolve(id,action,el){
  try{
    const go=()=>api('reports/resolve',{method:'POST',body:{id:id,action:action}});
    await (el?uiBusy(el,go):go());
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safReports();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}

/* ---------- what the owner decided about me (DSA Art. 17) ----------
   A decision about a person comes with its reasons: what was decided, on which
   rule, about what, when, whether a person or the app decided it, until when,
   and where to appeal. It never says who reported. Asked for once a visit when
   the crew opens, and again when the server refuses a post, comment or message
   because the account is suspended or banned. */
let SAFNOTE=null;                      // {notices, restricted, appeal} while the sheet is open
let SAFNOTE_ASKED=false;
async function safNoticeCheck(force){
  if(!force&&SAFNOTE_ASKED)return;
  SAFNOTE_ASKED=true;
  let r=null; try{r=await api('mod/notice')}catch(e){return}
  if(!r||(!(r.notices||[]).length&&!(force&&r.restricted)))return;
  /* A popup never opens over another: wait for the next visit if one is up. */
  if(!force&&document.querySelector('#scrim .sheetc'))return;
  SAFNOTE=r;safNoticeDraw();
}
function safNoticeOne(n,appeal){
  const until=n.until?fmtD(new Date(n.until).toISOString().slice(0,10)):'';
  const head={hold:'crew.mod.hold',remove:'crew.mod.remove',warn:'crew.mod.warn',suspend:'crew.mod.suspend',ban:'crew.mod.ban'}[n.action]||'crew.mod.remove';
  const body={hold:'crew.mod.holdWhat',remove:'crew.mod.removeWhat',warn:'crew.mod.warnWhat',suspend:'crew.mod.suspendWhat',ban:'crew.mod.banWhat'}[n.action]||'crew.mod.removeWhat';
  const when=fmtD(new Date(n.at||Date.now()).toISOString().slice(0,10));
  return'<div class="card safnote" data-act="'+esc(n.action)+'">'+uiStack(
    '<h3>'+esc(t(head,{date:until}))+'</h3>',
    '<p class="sm">'+esc(t(body))+'</p>',
    '<p class="sm safrule"><b>'+esc(t('crew.mod.rule',{rule:t(SAF_WHY[n.reason]||SAF_WHY.other)}))+'</b><br>'+esc(t(SAF_WHYD[n.reason]||SAF_WHYD.other))+'</p>',
    n.kind?'<p class="tiny dim">'+esc(t('crew.mod.about',{kind:t(SAF_KIND[n.kind]||SAF_KIND.user)}))+'</p>':'',
    n.content?'<p class="sm safcopy">'+usr(n.content)+'</p>':'',
    '<p class="tiny dim">'+esc(t(n.action==='hold'?'crew.mod.auto':'crew.mod.person',{date:when}))+'</p>',
    '<p class="sm safappeal">'+esc(t('crew.mod.appeal',{mail:appeal}))+'</p>')+'</div>';
}
function safNoticeDraw(){
  const r=SAFNOTE; if(!r)return;
  const appeal=r.appeal||MOD_APPEAL, list=(r.notices||[]).slice();
  /* Refused while suspended, with the notice already read: the decision in force, again. */
  if(!list.length&&r.restricted)list.push({action:r.restricted.action,reason:r.restricted.reason,until:r.restricted.until,at:null});
  sheet('<div class="safsheet safnotice">'+uiStack(list.map(n=>safNoticeOne(n,appeal)).join(''),
    '<a class="btn safmail" href="mailto:'+esc(appeal)+'">'+esc(t('crew.mod.write'))+'</a>',
    uiBtn(t('crew.mod.ok'),'safNoticeRead()','primary'))+'</div>');
}
async function safNoticeRead(){
  const r=SAFNOTE; SAFNOTE=null; closeSheet();
  if(!r)return;
  for(const n of (r.notices||[]))if(n.id){try{await api('mod/notice',{method:'POST',body:{id:n.id}})}catch(e){}}
}
/* A refusal because the account is suspended or banned: the reasons, not a bare error. */
function safModErr(e){
  if(!e||(e.code!=='mod.suspended'&&e.code!=='mod.banned'))return false;
  toast(safErr(e),{kind:'warn'});
  safNoticeCheck(true);
  return true;
}

/* ---------- messages ---------- */
function renderChats(d){
  const th=d.threads||[];
  if(!th.length)return'<div class="empty"><b>'+esc(t('crew.noChats'))+'</b><p class="sm">'+esc(t('crew.noChatsHow'))+'</p></div>';
  return'<div class="card">'+th.map(x=>
    '<div class="lrow"><button class="grow thrbtn" onclick="openChat(\''+esc(x.handle)+'\')">'+
    '<span class="nm sm">'+usr(x.name||x.handle)+'</span>'+
    '<div class="tiny dim">'+(x.last_body?usr(String(x.last_body).slice(0,52)):'—')+'</div></button>'+
    badge(x.unread)+'</div>').join('')+'</div>';
}
/* A thread. From the list, or from a link that started the app, it opens over
   the chat list, so Back is the list. From a notice tapped while the app was
   somewhere (`over`: the push, the banner inside the app) it opens over that
   place and Back returns there as it was — a thread already on top is
   replaced, never stacked (Ivan, 15 Dec: «я натисну на нього, я відразу в
   чаті з людиною»). Opening it marks it read on the server; the pulse after
   takes the badges down. */
async function openChat(handle,over){
  /* that very thread already on screen: it is only brought up to date, what is typed stays */
  if(over&&CHAT&&CHAT.handle===handle&&NAV.length&&NAV[NAV.length-1].screen==='chat'){if(typeof chatTick==='function')chatTick();return}
  const c={handle,data:undefined};CHAT=c;
  if(over){
    if(NAV.length&&NAV[NAV.length-1].screen==='chat')NAV.pop();
    NAV.push(typeof navEntry==='function'?navEntry('chat',{}):{screen:'chat',params:{}});
  }else{TAB='me';CREW='chats';NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}]}
  render();
  try{c.data=await api('messages?with='+encodeURIComponent(handle))}catch(e){c.data=null}
  if(CHAT!==c)return;                  // left, or another thread opened, while this one loaded
  renderBg();chatToEnd(false);
  if(typeof pulse==='function')pulse();
}
/* A thread that is no longer on the stack is closed: Back from one opened
   over another tab lands there, not on the crew screen that used to clear it. */
function chatGone(){if(CHAT&&!NAV.some(function(x){return x.screen==='chat'}))CHAT=null}
function closeChat(){back()}
/* ---------- a thread ----------
   Drawn the way a phone draws one: a run of messages from one person is one
   block with a single tail, a time appears where a run ends rather than
   under every line, and the day is named once above the first message of it.
   Anything else turns four words into four cards. */
function chatWhen(ts){
  return new Date(ts).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
}
function chatDay(ts){
  const d=new Date(ts), now=new Date(), y=new Date(Date.now()-86400000);
  const same=(a,b)=>a.toDateString()===b.toDateString();
  if(same(d,now))return t('crew.today');
  if(same(d,y))return t('crew.yesterday');
  return d.toLocaleDateString(LOC(),{day:'numeric',month:'long'});
}
/* Two messages belong to the same run when the same person sent them close
   enough together that a second timestamp would say nothing. */
const CHAT_RUN=5*60*1000;
function chatRuns(ms){
  return ms.map(function(m,i){
    const pv=ms[i-1], nx=ms[i+1];
    const openerOf=function(a,b){return!a||a.mine!==b.mine||(b.at-a.at)>CHAT_RUN};
    const first=openerOf(pv,m), last=!nx||openerOf(m,nx);
    return{m:m,first:first,last:last,
      day:(!pv||new Date(pv.at).toDateString()!==new Date(m.at).toDateString())?chatDay(m.at):null};
  });
}
function viewChat(){
  if(crewLook()==='clean')return clChat();
  const d=CHAT.data;
  /* A conversation is a full screen of its own, like every messenger's: its
     own header with Back, the thread scrolling in the middle and the field on
     the bottom edge — directly over the keyboard when it is open. It is
     pinned to the VISIBLE part of the screen (chatFit), so iOS opening the
     keyboard cannot push the field into the middle of the page with the tab
     bar floating over a black gap, which is what a page-flow chat did. */
  let h='<div class="chatv" id="chatv"><div class="chathead">'+
    '<button class="iconbtn plain chatback" aria-label="'+esc(t('crew.tab.chats'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait(t('crew.loading'))+'</div>';
  if(d===null)return h+'</div><p class="muted sm center commoff">'+esc(t('crew.noNet'))+'</p></div>';
  h+='<div class="grow chatwho"><b>'+usr(d.with.name)+'</b><span>@'+usr(d.with.handle)+'</span></div>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(d.with.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  /* Messages still on their way out are shown in place, greyed, so the thread
     answers immediately and a slow network is visible rather than silent. */
  h+='<div class="thread" id="thread">'+chatThread()+'</div>';
  h+='<div class="composer"><textarea id="msg_in" rows="1" maxlength="2000" aria-label="'+esc(t('a11y.message'))+'" '+
     'placeholder="'+esc(t('crew.writeMessage'))+'" oninput="chatGrow(this)" '+
     'onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();sendMsg()}">'+
     esc(CHAT.draft||'')+'</textarea>'+
     '<button class="btn primary send" aria-label="'+esc(t('crew.send'))+'" onpointerdown="event.preventDefault()" onclick="sendMsg()">'+
     icon('send',18)+'</button></div></div>';
  return h;
}
/* Pin the conversation to what is actually visible. On an iPhone the keyboard
   shrinks the visual viewport and scrolls it; the layout viewport (which a
   fixed element follows) stays put. So the box takes the visible rectangle's
   top and height, the page behind is locked, and the tab bar is covered —
   a conversation has Back, not tabs. Called after every render and on every
   viewport change; off the chat it only undoes itself. */
function chatFit(){
  const v=document.getElementById('chatv'), root=document.documentElement;
  if(!v){root.classList.remove('chat-open');chatGone();return}
  root.classList.add('chat-open');
  const vv=window.visualViewport;
  const top=vv?Math.round(vv.offsetTop):0, hgt=vv?Math.round(vv.height):window.innerHeight;
  v.style.top=top+'px'; v.style.height=hgt+'px';
  /* The keyboard is up when the visible height is well short of the window. */
  v.classList.toggle('kb',!!vv&&window.innerHeight-hgt>120);
}
/* Called by vvSync() in kit.js, the one keyboard listener: refit the open
   chat, and keep the last message in sight if it was in sight. */
function chatRefit(){
  if(!document.getElementById('chatv'))return;
  const t=document.getElementById('thread'), end=t&&t.scrollHeight-t.scrollTop-t.clientHeight<80;
  chatFit(); if(end)chatToEnd(false);
}
/* The messages alone, so a live update can redraw them without touching the
   box being typed into. */
function chatThread(){
  if(crewLook()==='clean')return clThread();
  let h='';
  const d=CHAT.data, all=(d.messages||[]).concat(CHAT.pending||[]);
  if(!all.length)h+='<p class="muted sm center chatquiet">'+esc(t('crew.quiet'))+'</p>';
  chatRuns(all).forEach(function(r){
    if(r.day)h+='<div class="bubt">'+esc(r.day)+'</div>';
    const side=r.m.mine?'me':'you';
    const pos=r.first&&r.last?'solo':(r.first?'top':(r.last?'end':'mid'));
    h+='<div class="bub '+side+' '+pos+(r.first?' first':'')+(r.last?' tail':'')+'"'+
      (r.m.pending?' data-pend="1"':'')+'>'+usr(r.m.body)+'</div>';
    if(r.last)h+='<div class="bubw'+(r.m.mine?'':' you')+(r.m.pending?' pend':'')+'">'+
      (r.m.pending?uiWaitIn(t('crew.sending')):esc(chatWhen(r.m.at)))+'</div>';
  });
  return h;
}
/* The box grows with the text instead of scrolling a single line. */
function chatGrow(el){
  if(CHAT)CHAT.draft=el.value;
  el.style.height='auto';
  el.style.height=Math.min(120,el.scrollHeight)+'px';
}
/* A thread opens at its end, the way every messenger does. Called after the
   render that drew it; `instant` on open, smooth once the thread is on screen. */
function chatToEnd(smooth){
  const t=$('#thread'); if(!t)return;
  /* The thread scrolls inside the conversation, not the page. */
  const go=function(){t.scrollTo({top:t.scrollHeight,behavior:smooth?'smooth':'auto'})};
  go(); requestAnimationFrame(go);
}
/* Only the thread is redrawn around a send: replacing the box would close
   the keyboard after every message. */
/* tr() also takes off the marks usr() puts round what a person typed, so it stays on this path too. */
function chatRedraw(){const th=$('#thread');if(th)th.innerHTML=tr(chatThread());else render()}
async function sendMsg(){
  if(!CHAT)return;
  const el=$('#msg_in'), body=((el&&el.value)||CHAT.draft||'').trim();
  if(!body)return;
  /* Shown before the round trip, and taken back if the send fails: the draft
     returns to the box rather than the words being lost. */
  const tmp={id:'p'+Date.now(),mine:true,body:body,at:Date.now(),pending:true};
  CHAT.pending=(CHAT.pending||[]).concat([tmp]);
  CHAT.draft='';if(el){el.value='';chatGrow(el)}
  chatRedraw();chatToEnd(true);
  try{
    await api('messages',{method:'POST',body:{to:CHAT.handle,body:body}});
    const fresh=await api('messages?with='+encodeURIComponent(CHAT.handle));
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.data=fresh;chatRedraw();chatToEnd(true);
  }catch(e){
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.draft=body;if(el){el.value=body;chatGrow(el)}chatRedraw();
    if(!safModErr(e))toast(e.message);
  }
}

/* ---------- joint sessions ---------- */
function renderInvites(d){
  const inv=d.invites||[];
  let h='<div class="invs"><button class="btn block primary" onclick="newInvite()">'+esc(t('crew.callSession'))+'</button>';
  if(!inv.length)return h+'<div class="empty"><b>'+esc(t('crew.noInvites'))+'</b>'+
    '<p class="sm">'+esc(t('crew.noInvitesHow'))+'</p></div></div>';
  inv.forEach(i=>{
    const dt=new Date(i.starts_at);
    const when=dt.toLocaleDateString(LOC(),{weekday:'short',day:'2-digit',month:'short'})+
      ' · '+dt.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
    const going=i.guests.filter(g=>g.status==='going');
    h+='<div class="card inv">'+
      '<div class="spread"><div><div class="tiny dim">'+(i.is_host?esc(t('crew.youCall')):esc(t('crew.calledBy',{h:i.host})))+'</div>'+
      '<div class="invwhen">'+esc(when)+'</div></div>'+
      (i.my_status==='going'?'<span class="pill ok">'+esc(t('crew.going'))+'</span>':
       i.my_status==='declined'?'<span class="pill bad">'+esc(t('crew.notGoing'))+'</span>':
       i.is_host?'<span class="pill cool">'+esc(t('crew.host'))+'</span>':'<span class="pill warn">'+esc(t('crew.pending'))+'</span>')+'</div>'+
      (i.place?'<div class="sm">'+usr(i.place)+'</div>':'')+
      (i.note?'<p class="tiny muted">'+usr(i.note)+'</p>':'')+
      '<div class="tiny dim">'+
        esc(going.length?t('crew.goingList',{names:going.map(g=>g.name||g.handle).join(', '),n:i.guests.length})
          :t('crew.noneGoing',{n:i.guests.length}))+'</div>';
    if(i.is_host)h+='<button class="btn sm ghost danger invcancel" onclick="cancelInvite(\''+i.id+'\')">'+esc(t('crew.cancel'))+'</button>';
    else h+='<div class="row">'+
      '<button class="btn sm primary grow" onclick="respondInvite(this,\''+i.id+'\',\'going\')">'+esc(t('crew.goingBtn'))+'</button>'+
      '<button class="btn sm grow" onclick="respondInvite(this,\''+i.id+'\',\'declined\')">'+esc(t('crew.cantMakeIt'))+'</button></div>';
    h+='</div>';
  });
  return h+'</div>';
}
/* pre: the nickname already ticked (from a friend's profile). */
async function newInvite(pre){
  if(!CREWDATA.friends){try{CREWDATA.friends=await api('friends')}catch(e){}}
  const fr=((CREWDATA.friends||{}).friends||[]).filter(f=>f.status==='accepted');
  if(!fr.length){toast(t('crew.addFirst'));setCrew('friends');return}
  const d=new Date(Date.now()+86400000); d.setMinutes(0,0,0);
  const local=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  sheet('<h3>'+esc(t('crew.joint'))+'</h3>'+
    '<label class="field"><span>'+esc(t('crew.when'))+'</span><input type="datetime-local" id="iv_at" value="'+local+'"></label>'+
    '<label class="field"><span>'+esc(t('crew.where'))+'</span><input type="text" id="iv_pl" placeholder="'+esc(t('crew.wherePh'))+'"></label>'+
    '<label class="field"><span>'+esc(t('crew.note'))+'</span><input type="text" id="iv_nt" placeholder="'+esc(t('crew.notePh'))+'"></label>'+
    '<div class="sectitle">'+esc(t('crew.whoCall'))+'</div><div id="iv_g">'+
    fr.map(f=>'<div class="lrow"><button class="chk" id="g_'+esc(f.handle)+'" aria-checked="'+(f.handle===pre)+'" '+
      'onclick="var b=this;b.setAttribute(\'aria-checked\',b.getAttribute(\'aria-checked\')===\'true\'?\'false\':\'true\')">✓</button>'+
      '<span class="grow sm">'+usr(f.name||f.handle)+' <span class="dim">@'+esc(f.handle)+'</span></span></div>').join('')+'</div>'+
    '<button class="btn block primary" onclick="createInvite()">'+esc(t('crew.sendInvite'))+'</button>'+
    '<div id="iv_msg" class="tiny muted center"></div>');
}
async function createInvite(){
  const at=$('#iv_at').value; if(!at){toast(t('crew.pickTime'));return}
  const guests=[];
  Array.prototype.forEach.call($('#iv_g').querySelectorAll('.chk'),b=>{
    if(b.getAttribute('aria-checked')==='true')guests.push(b.id.slice(2));
  });
  if(!guests.length){$('#iv_msg').textContent=t('crew.pickOne');return}
  try{
    await api('invites',{method:'POST',body:{starts_at:new Date(at).getTime(),
      place:$('#iv_pl').value,note:$('#iv_nt').value,guests}});
    closeSheet();toast(t('crew.inviteSent'));setCrew('invites');
  }catch(e){$('#iv_msg').textContent=tr(e.message)}
}
/* The answer is said either way: the button turns while it is sent, a toast
   confirms it, and a refusal or a lost connection is a toast with the reason. */
async function respondInvite(btn,id,status){
  try{
    await uiBusy(btn,()=>api('invites/respond',{method:'POST',body:{id,status}}));
    toast(t(status==='going'?'crew.sentGoing':'crew.sentCant'),{kind:'ok'});
    setCrew('invites');
  }catch(e){toast(e.message||apiSay('net.failed',{n:0}),{kind:'bad'})}
}
function cancelInvite(id){
  confirmSheet(t('crew.cancelQ'),t('crew.cancelWhat'),t('crew.cancel'),async function(){
    try{await api('invites/cancel',{method:'POST',body:{id}});setCrew('invites')}catch(e){toast(e.message)}
  });
}

/* ---------- links that arrive with something to do ----------
   Signing in from the letter's /login page now comes back as ?signin=<one-time
   code>, the same as Google, and authLanding() trades it. An old #t= link (a
   session token in the address, which is no longer issued) is only wiped from
   the address bar, never used. */
document.addEventListener('DOMContentLoaded',function(){
  if(/^#t=/.test(location.hash||''))history.replaceState(null,'',location.pathname+location.search);
  invFromUrl();
  if(ST.invite&&typeof render==='function')setTimeout(function(){inviteFlush();render()},0);
});
