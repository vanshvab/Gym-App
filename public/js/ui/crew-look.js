/* OVERHUMAN — the crew in the new design (beta): the Clean look.

   Ivan chose it on the live screen, 13 Dec 21:31 ("keep Clean, remove the
   rest"): the Warm and Pattern concepts and their switch are gone. In the beta
   Friends, Chats, Feed, Together and a conversation are drawn here; the classic
   design keeps screen-crew.js's own screens (crewLook() is 'today' there).

   Clean: monochrome and calm — black and white bubbles with the iMessage tail,
   kit list rows with a 56 px avatar, name / @nickname / bio and the actions in a
   column of their own, so a long name never sits under a button. Shared parts:
   the other person's face and name in the header and beside each of their runs,
   runs grouped by time with the day named once, the read status under one's
   last message, a reply by swiping a message right, a chat background of our
   own (CSS only), the field above the keyboard (chatFit / vvSync); Report and
   Block stay (safMore).

   WHAT THE SERVER DOES NOT KEEP YET (spec for 📸 in claude/handoff/design-f.md):
   a reply (POST messages {reply_to}; GET returns reply {id, body, mine}), the
   read time of one's own messages (GET returns read_at) and a short bio
   (friends returns bio, with its legal check). Until then a quote, a read line
   or a bio is drawn only where the data carries it — nothing is guessed. A reply
   sent now shows its quote for this visit only.
*/

const CHATBGS=['plain','dots','lines','plates','dusk'];
/* background → its name, each key written out whole (test/strings.test.js) */
const CHATBG_NAME={plain:'crewlook.bg.plain',dots:'crewlook.bg.dots',lines:'crewlook.bg.lines',plates:'crewlook.bg.plates',dusk:'crewlook.bg.dusk'};
const CL_SWIPE=56;                       // px a message travels before it becomes a reply

/* The look on screen: Clean in the beta, today's screens in the classic design. */
function crewLook(){return typeof ndOn==='function'&&ndOn()?'clean':'today'}
function chatBg(){
  const v=viewOf('chat.bg','plain');
  return CHATBGS.indexOf(v)>=0?v:'plain';
}

/* ---------- people ---------- */
/* Photos come with the friends list. The Chats tab and a conversation can be
   opened without it, so it is fetched once, after the draw, and the screen is
   redrawn in the background (renderBg keeps whatever is being typed). */
let CLFRWANT=false;
function clFriendsList(){
  const d=CREWDATA.friends;
  if(d===undefined&&!CREWBUSY.friends&&!CLFRWANT){
    CLFRWANT=true;
    setTimeout(async function(){
      try{const r=await api('friends');if(CREWDATA.friends===undefined)CREWDATA.friends=r}catch(e){}
      CLFRWANT=false;
      if(CREWDATA.friends!==undefined)clPhotosArrived();
    },0);
  }
  return((d||{}).friends)||[];
}
function clAvaV(handle){const f=clFriendsList().find(function(x){return x.handle===handle});return f?f.ava:0}
/* In a conversation only the faces change: the thread keeps its scroll and
   the field its focus. Anywhere else the screen is drawn again. */
function clPhotosArrived(){
  if(!document.getElementById('chatv')||!CHAT||!CHAT.data){renderBg();return}
  const th=document.getElementById('thread'), y=th?th.scrollTop:0, w=CHAT.data.with;
  chatRedraw(); if(th)th.scrollTop=y;
  const hv=document.querySelector('#chatv .cl-headava');
  if(hv&&w)hv.outerHTML=avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava cl-headava');
  if(typeof hydrateAvas==='function')hydrateAvas();
}
/* The name a person reads. An account with no name of its own has a
   generated nickname ("masha15069916e66a"): that is an id, not a name, so the
   letters before the hex tail are shown instead ("Masha"). */
function clName(p){
  const v=String(p.name||'').trim()||String(p.handle||'');
  const m=/^([a-z]+)[._-]?[0-9a-f]{6,}$/i.exec(v);
  return m?m[1].charAt(0).toUpperCase()+m[1].slice(1):v;
}
/* Online now: the server saw them in the last five minutes (users.last_seen). */
const CL_ONLINE=5*60*1000;
function clOnline(handle){
  const f=clFriendsList().find(function(x){return x.handle===handle});
  return!!(f&&f.last_seen&&Date.now()-f.last_seen<CL_ONLINE);
}
/* An avatar with the online dot laid over its corner (one grid cell, no absolute positioning). */
function clFace(p,cls){
  return'<span class="cl-face">'+avaFor(p.handle,clName(p),p.ava!=null?p.ava:clAvaV(p.handle),'cl-ava'+(cls?' '+cls:''))+
    (clOnline(p.handle)?'<span class="cl-dot" role="img" aria-label="'+esc(t('crewlook.online'))+'"></span>':'')+'</span>';
}
function clMore(p,friend){
  return'<button type="button" class="iconbtn plain cl-more" aria-label="'+esc(t('crew.more'))+'" '+
    'onclick="safMore({handle:\''+esc(p.handle)+'\',name:\''+esc(clName(p)).replace(/'/g,'')+'\',kind:\'user\''+(friend?',friend:true':'')+'})">'+icon('more',20)+'</button>';
}
/* Name, then the nickname, then the bio when there is one. Every line keeps to
   its own box (ellipsis, or two lines for a bio): the actions have a column of
   their own, so nothing can sit over the words. */
function clWho(p,o){
  return'<span class="cl-who"><b class="cl-nm">'+usr(clName(p))+'</b>'+
    '<span class="cl-h">@'+usr(p.handle)+'</span>'+
    (p.bio?'<span class="cl-bio">'+usr(p.bio)+'</span>':'')+
    (o&&o.extra||'')+'</span>';
}
function clChatBtn(p){
  return'<button type="button" class="iconbtn cl-msg" aria-label="'+esc(t('crewlook.messageTo',{name:clName(p)}))+'" '+
    'onclick="openChat(\''+esc(p.handle)+'\')">'+icon('comment',20)+'</button>';
}
/* One friend: avatar, words, then the actions in their own column. */
function clPerson(p){
  const ava=avaFor(p.handle,clName(p),p.ava,'cl-ava');
  return'<div class="cl-person">'+ava+clWho(p)+'<span class="cl-acts">'+clChatBtn(p)+clMore(p,true)+'</span></div>';
}
/* A request to answer: the two answers under the name, never beside it. */
function clAsk(p){
  return'<div class="cl-person cl-req">'+avaFor(p.handle,clName(p),p.ava,'cl-ava')+clWho(p)+clMore(p,false)+
    '<span class="cl-reqacts">'+uiBtn(t('crewlook.accept'),'respondFriend(\''+esc(p.handle)+'\',true)','primary sm')+
    uiBtn(t('crewlook.decline'),'respondFriend(\''+esc(p.handle)+'\',false)','sm')+'</span></div>';
}
function clSent(p){
  return'<div class="cl-person">'+avaFor(p.handle,clName(p),p.ava,'cl-ava')+clWho(p)+
    '<span class="pill cl-wait">'+esc(t('crewlook.waiting'))+'</span></div>';
}
function clFriends(d){
  const fr=d.friends||[];
  const inc=fr.filter(function(f){return f.status==='pending'&&f.incoming});
  const out=fr.filter(function(f){return f.status==='pending'&&!f.incoming});
  const ok=fr.filter(function(f){return f.status==='accepted'});
  const me=(CL().user||{}).handle||'';
  const blocks=[];
  blocks.push('<div class="k-group">'+uiList([
    uiRow({label:esc(t('crewlook.yourHandle')),raw:true,end:'<span class="cl-mine">@'+usr(me)+'</span>'}),
    uiRow({label:esc(t('crewlook.add')),raw:true,pic:uiPic('plus'),onclick:'clAddOpen()',chev:true}),
    uiRow({label:esc(t('crewlook.share')),raw:true,pic:uiPic('share'),onclick:'shareInvite()',chev:true})])+
    '<p class="cl-note">'+esc(t('crewlook.shareWhy'))+'</p></div>');
  if(inc.length)blocks.push(clGroup(t('crewlook.incoming'),'<div class="k-list">'+inc.map(clAsk).join('')+'</div>'));
  if(ok.length)blocks.push(clGroup(t('crewlook.friends'),'<div class="k-list">'+ok.map(clPerson).join('')+'</div>'));
  if(out.length)blocks.push(clGroup(t('crewlook.sent'),'<div class="k-list">'+out.map(clSent).join('')+'</div>'));
  if(!fr.length)blocks.push('<div class="empty"><b>'+esc(t('crewlook.none'))+'</b><p class="sm">'+esc(t('crewlook.noneHow'))+'</p></div>');
  const extra=[];
  if(d.reports!=null)extra.push(uiRow({label:esc(t('crew.reports')),raw:true,value:String(d.reports),chev:true,onclick:'safReports()',cls:'safreports'}));
  if(d.blocked)extra.push(uiRow({label:esc(t('crew.blockedList')),raw:true,value:String(d.blocked),chev:true,onclick:'safBlockedSheet()',cls:'safblocked'}));
  if(extra.length)blocks.push('<div class="safrows">'+uiList(extra)+'</div>');
  return'<div class="cl-root cl-clean">'+uiBlocks(blocks)+'</div>';
}
function clGroup(title,body){return'<div class="k-group"><div class="k-sec">'+esc(title)+'</div>'+body+'</div>'}

/* ---------- the list of conversations ----------
   Like a messenger's (Ivan's reference, 13 Dec): a search field that opens the
   full-screen search, a strip of faces (Add first, then friends by their last
   chat), and one row per conversation with the last line and its time. */
function clWhenShort(ts){
  if(!ts)return'';
  const d=new Date(ts), now=new Date(), y=new Date(Date.now()-86400000);
  if(Date.now()-ts<60000)return t('crewlook.justNow');
  if(d.toDateString()===now.toDateString())return d.toLocaleTimeString(LOC(),{hour:'numeric',minute:'2-digit'});
  if(d.toDateString()===y.toDateString())return t('crewlook.day.yesterday');
  return d.toLocaleDateString(LOC(),{day:'numeric',month:'short'});
}
function clSearchBar(){
  return'<button type="button" class="cl-search" onclick="clSearchOpen()">'+icon('search',18)+
    '<span>'+esc(t('crewlook.searchPh'))+'</span></button>';
}
/* Friends, the ones written to most recently first, then by name. */
function clByLastChat(threads){
  const at={}; (threads||[]).forEach(function(x){at[x.handle]=x.last_at||0});
  return clFriendsList().filter(function(f){return f.status==='accepted'}).slice().sort(function(a,b){
    return(at[b.handle]||0)-(at[a.handle]||0)||clName(a).localeCompare(clName(b));
  });
}
function clStrip(threads){
  const add='<button type="button" class="cl-chip cl-add" onclick="clAddOpen()" aria-label="'+esc(t('crewlook.add'))+'">'+
    '<span class="cl-plus">'+icon('plus',22)+'</span><span class="cl-chipnm">'+esc(t('crewlook.addShort'))+'</span></button>';
  return'<div class="hstrip cl-strip">'+add+clByLastChat(threads).map(function(f){
    return'<button type="button" class="cl-chip" onclick="openChat(\''+esc(f.handle)+'\')" aria-label="'+esc(t('crewlook.messageTo',{name:clName(f)}))+'">'+
      clFace(f)+'<span class="cl-chipnm">'+usr(clName(f).split(/\s+/)[0])+'</span></button>';
  }).join('')+'</div>';
}
function clThreadRow(x){
  const p={handle:x.handle,name:x.name};
  return'<button type="button" class="cl-thrd'+(x.unread?' unread':'')+'" onclick="openChat(\''+esc(x.handle)+'\')">'+
    clFace(p)+
    '<span class="cl-who"><span class="cl-top"><b class="cl-nm">'+usr(clName(p))+'</b><span class="cl-at">'+esc(clWhenShort(x.last_at))+'</span></span>'+
    '<span class="cl-last">'+(x.last_body?usr(x.last_body):esc(t('crewlook.noMessage')))+'</span></span>'+
    (x.unread?'<span class="cl-unread">'+(+x.unread)+'</span>':'')+'</button>';
}
function clChats(d){
  const th=d.threads||[];
  const parts=[clSearchBar(),clStrip(th)];
  if(!th.length)parts.push('<div class="empty"><b>'+esc(t('crewlook.noChats'))+'</b><p class="sm">'+esc(t('crewlook.noChatsHow'))+'</p>'+
    uiBtn(t('crewlook.invite'),'shareInvite()','primary')+'</div>');
  else parts.push('<div class="k-list">'+th.map(clThreadRow).join('')+'</div>');
  return'<div class="cl-root cl-clean">'+uiStack.apply(null,parts)+'</div>';
}
/* The full-screen search behind the field (ui/screen-search.js): friends by
   name or nickname, from the list this phone already has. */
function clSearchOpen(){openSearch('crew')}
searchDef('crew',{
  get placeholder(){return t('crewlook.searchPh')},
  label:function(){return t('crewlook.searchPh')},
  body:function(q){
    const s=String(q||'').trim().toLowerCase(), th=((CREWDATA.chats||{}).threads)||[];
    const hit=clByLastChat(th).filter(function(f){return!s||clName(f).toLowerCase().indexOf(s)>=0||String(f.handle).toLowerCase().indexOf(s)>=0});
    if(!hit.length)return'<p class="cl-quiet">'+esc(t(s?'crewlook.noMatch':'crewlook.none'))+'</p>';
    return'<div class="cl-root cl-clean"><div class="k-list">'+hit.map(function(f){
      const x=th.find(function(z){return z.handle===f.handle})||{handle:f.handle,name:f.name};
      return clThreadRow(x);
    }).join('')+'</div></div>';
  }
});

/* ---------- a conversation ---------- */
function clDay(ts){
  const d=new Date(ts), now=new Date(), y=new Date(Date.now()-86400000);
  if(d.toDateString()===now.toDateString())return t('crewlook.day.today');
  if(d.toDateString()===y.toDateString())return t('crewlook.day.yesterday');
  return d.toLocaleDateString(LOC(),{day:'numeric',month:'long'});
}
function clTime(ts){return new Date(ts).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})}
function clChat(){
  const d=CHAT.data;
  let h='<div class="chatv cl-chat cl-clean clbg-'+chatBg()+'" id="chatv"><div class="chathead cl-head">'+
    '<button class="iconbtn plain chatback" aria-label="'+esc(t('crewlook.back'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait(t('crewlook.loading'))+'</div>';
  if(d===null)return h+'</div><p class="muted sm center cl-off">'+esc(t('crew.offline'))+'</p></div>';
  const w=d.with;
  h+=avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava cl-headava')+
    '<div class="grow chatwho"><b>'+usr(clName(w))+'</b><span>@'+usr(w.handle)+'</span></div>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crewlook.bg'))+'" onclick="clBgSheet()">'+icon('image',22)+'</button>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(w.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  h+='<div class="thread" id="thread">'+clThread()+'</div>';
  h+='<div class="cl-compose"><div id="clreply">'+clReplyBar()+'</div>'+
    '<div class="composer"><textarea id="msg_in" rows="1" maxlength="2000" aria-label="'+esc(t('a11y.message'))+'" '+
    'placeholder="'+esc(t('crewlook.write'))+'" oninput="chatGrow(this)" '+
    'onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();clSend()}">'+esc(CHAT.draft||'')+'</textarea>'+
    '<button class="btn primary send" aria-label="'+esc(t('crewlook.send'))+'" onpointerdown="event.preventDefault()" onclick="clSend()">'+icon('send',18)+'</button></div></div></div>';
  return h;
}
/* The status of one's last message, if the server says it: read, with when, or delivered. */
function clStatus(m){
  if(!m||!Object.prototype.hasOwnProperty.call(m,'read_at'))return null;
  return m.read_at?{read:true,text:t('crewlook.read',{time:clTime(m.read_at)})}:{read:false,text:t('crewlook.delivered')};
}
/* The message a reply answers, quoted inside the bubble. Tapping it goes to
   the original; a deleted original says so. */
function clQuote(m){
  const r=m.reply; if(!r)return'';
  const who=r.mine?t('crewlook.you'):clName((CHAT.data||{}).with||{});
  const words=r.body==null?'<i>'+esc(t('crewlook.deleted'))+'</i>':usr(String(r.body).slice(0,140));
  return'<button type="button" class="cl-quote" data-to="'+esc(String(r.id))+'"><b>'+usr(who)+'</b><span>'+words+'</span></button>';
}
/* Runs of one person's messages, from chatRuns (screen-crew.js), closed at a new day too. */
/* Motion (Ivan, 14 Dec: "no animations"). A message drawn for the first time
   while the thread is open arrives: hers slides up and fades in, one's own
   rises from the field. The first drawing of a thread shows everything as
   it is, so opening a chat is not a cascade. Only transform and opacity move
   (index.html), so nothing around a bubble shifts; with reduce-motion there
   is none. CLSEEN is what this visit has drawn — view memory, never state. */
let CLSEEN={handle:null,ids:new Set()};
function clMotion(m,all){
  if(CLSEEN.handle!==CHAT.handle){CLSEEN={handle:CHAT.handle,ids:new Set(all.map(function(x){return String(x.id)}))};return''}
  const k=String(m.id); if(CLSEEN.ids.has(k))return'';
  CLSEEN.ids.add(k);
  return m.mine?' out':' in';
}
/* The message the server confirms is the one already on screen as pending:
   it takes its place without arriving a second time. */
function clSeenMine(fresh){
  ((fresh&&fresh.messages)||[]).forEach(function(m){if(m.mine)CLSEEN.ids.add(String(m.id))});
}
function clThread(){
  const d=CHAT.data, all=(d.messages||[]).concat(CHAT.pending||[]);
  if(!all.length)return'<p class="cl-quiet">'+esc(t('crewlook.quiet'))+'</p>';
  const rs=chatRuns(all), w=d.with||{};
  let lastMine=-1; all.forEach(function(m,i){if(m.mine&&!m.pending)lastMine=i});
  let h='';
  rs.forEach(function(r,i){
    const m=r.m, side=m.mine?'me':'you', nx=rs[i+1];
    const first=r.first||!!r.day, last=r.last||!!(nx&&nx.day);
    if(r.day)h+='<div class="cl-day"><span>'+esc(clDay(m.at))+'</span></div>';
    if(first)h+='<div class="cl-run '+side+'">'+(side==='you'?'<span class="cl-runava">'+avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava')+'</span>':'')+'<div class="cl-bubs">';
    const pos=first&&last?'solo':first?'top':last?'end':'mid';
    const st=i===lastMine?clStatus(m):null;
    h+='<div class="clb '+side+' '+pos+(last?' tail':'')+(m.pending?' pend':'')+clMotion(m,all)+'" data-mid="'+esc(String(m.id))+'">'+
      clQuote(m)+'<span class="cl-txt">'+usr(m.body)+'</span>'+
      (m.edited_at?'<span class="cl-ed">'+esc(t('crewlook.edited'))+'</span>':'')+'</div>';
    if(last){
      if(m.pending)h+='<div class="cl-meta">'+uiWaitIn(t('crewlook.sending'))+'</div>';
      else h+='<div class="cl-meta">'+esc(clTime(m.at))+(st?' · '+esc(st.text):'')+'</div>';
      h+='</div></div>';
    }
  });
  return h;
}
function clMsg(id){
  const all=((CHAT&&CHAT.data||{}).messages)||[];
  return all.find(function(x){return String(x.id)===String(id)})||null;
}
/* Words the server answered with (msg.* codes) into a sentence. */
const CL_ERR={'msg.empty':'crewlook.err.empty','msg.long':'crewlook.err.long','msg.late':'crewlook.err.late',
  'msg.gone':'crewlook.err.gone','msg.many':'crewlook.err.many','msg.friends':'crewlook.err.friends','msg.reply':'crewlook.err.reply'};
function clErr(e){
  const k=e&&CL_ERR[e.code];
  return k?t(k):(e&&e.status===0?t('crew.noNet'):t('crewlook.err.other'));
}

/* ---------- above the field: a reply, or the message being edited ---------- */
function clReplyBar(){
  const r=CHAT&&CHAT.reply, ed=CHAT&&CHAT.edit;
  if(!r&&!ed)return'';
  const who=ed?t('crewlook.editing'):t('crewlook.replyTo',{name:r.mine?t('crewlook.you'):clName((CHAT.data||{}).with||{})});
  const words=ed?ed.was:r.body;
  return'<div class="cl-replybar"><span class="cl-quote"><b>'+esc(who)+'</b><span>'+usr(String(words).slice(0,140))+'</span></span>'+
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t(ed?'crewlook.editCancel':'crewlook.replyCancel'))+'" onclick="'+(ed?'clEditOff()':'clReplyTo(null)')+'">'+icon('close',18)+'</button></div>';
}
function clBarDraw(){
  const box=document.getElementById('clreply'); if(!box)return;
  const was=!!box.firstElementChild;
  box.innerHTML=tr(clReplyBar());
  const bar=box.firstElementChild; if(bar&&!was)bar.classList.add('in');   // the bar rises when it appears, not when its words change
}
/* The bar is redrawn alone, so the keyboard stays up. */
function clReplyTo(id){
  if(!CHAT)return;
  const m=id==null?null:clMsg(id);
  if(m&&CHAT.edit)clEditOff();
  CHAT.reply=m?{id:m.id,body:m.body,mine:!!m.mine}:null;
  clBarDraw();
  const el=document.getElementById('msg_in'); if(m&&el)el.focus();
  if(m&&typeof haptic==='function')haptic('light');
}
function clEditOn(id){
  const m=clMsg(id); if(!m||!m.mine||!clCanEdit(m))return;
  closeSheet();
  CHAT.reply=null;CHAT.edit={id:m.id,was:m.body,draft:CHAT.draft||''};
  const el=document.getElementById('msg_in');
  CHAT.draft=m.body;if(el){el.value=m.body;chatGrow(el);el.focus()}
  clBarDraw();
}
function clEditOff(){
  if(!CHAT||!CHAT.edit)return;
  const keep=CHAT.edit.draft;CHAT.edit=null;
  const el=document.getElementById('msg_in');
  CHAT.draft=keep;if(el){el.value=keep;chatGrow(el)}
  clBarDraw();
}
const clCanEdit=function(m){return!!(m&&m.mine&&!m.pending&&Date.now()-m.at<CL_EDIT)};
const CL_EDIT=15*60*1000;                 // the server's EDIT_WINDOW (worker/messages.js)

/* Sending, as sendMsg does, with the message it answers — or, while one of
   one's own is being edited, its new words. */
async function clSend(){
  if(!CHAT)return;
  const el=$('#msg_in'), body=((el&&el.value)||CHAT.draft||'').trim();
  if(!body)return;
  if(CHAT.edit)return clSaveEdit(body);
  const rep=CHAT.reply||null;
  const tmp={id:'p'+Date.now(),mine:true,body:body,at:Date.now(),pending:true,reply:rep};
  CHAT.pending=(CHAT.pending||[]).concat([tmp]);CHAT.reply=null;clBarDraw();
  CHAT.draft='';if(el){el.value='';chatGrow(el)}
  chatRedraw();chatToEnd(true);
  try{
    await api('messages',{method:'POST',body:rep?{to:CHAT.handle,body:body,reply_to:rep.id}:{to:CHAT.handle,body:body}});
    const fresh=await api('messages?with='+encodeURIComponent(CHAT.handle));
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    clSeenMine(fresh);CHAT.data=fresh;chatRedraw();chatToEnd(true);
  }catch(e){
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.draft=body;CHAT.reply=rep;if(el){el.value=body;chatGrow(el)}
    clBarDraw();chatRedraw();toast(clErr(e),{kind:'warn'});
  }
}
async function clSaveEdit(body){
  const ed=CHAT.edit, m=clMsg(ed.id), el=$('#msg_in');
  if(!m){clEditOff();return}
  if(body===m.body){clEditOff();return}
  const was=m.body;
  m.body=body;m.edited_at=Date.now();chatRedraw();
  CHAT.edit=null;CHAT.draft=ed.draft;if(el){el.value=ed.draft;chatGrow(el)}clBarDraw();
  try{const r=await api('messages/edit',{method:'POST',body:{id:m.id,body:body}});m.edited_at=r.edited_at;chatRedraw()}
  catch(e){m.body=was;m.edited_at=null;chatRedraw();toast(clErr(e),{kind:'warn'})}
}

/* ---------- a message held down: one short sheet ---------- */
function clMenu(id){
  const m=clMsg(id); if(!m||!CHAT)return;
  if(typeof haptic==='function')haptic('light');
  const rows=[uiRow({label:esc(t('crewlook.reply')),raw:true,pic:uiPic('reply'),onclick:'closeSheet();clReplyTo(\''+esc(String(m.id))+'\')'}),
    uiRow({label:esc(t('crewlook.copyMsg')),raw:true,pic:uiPic('copy'),onclick:'clCopyMsg(\''+esc(String(m.id))+'\')'})];
  if(clCanEdit(m))rows.push(uiRow({label:esc(t('crewlook.edit')),raw:true,pic:uiPic('edit'),onclick:'clEditOn(\''+esc(String(m.id))+'\')'}));
  if(m.mine)rows.push(uiRow({label:esc(t('crewlook.delete')),raw:true,cls:'danger',pic:uiPic('trash'),onclick:'clDelAsk(\''+esc(String(m.id))+'\')'}));
  sheet('<div class="cl-msgmenu">'+uiStack('<p class="cl-menuq">'+usr(String(m.body).slice(0,140))+'</p>',uiList(rows))+'</div>');
}
async function clCopyMsg(id){
  const m=clMsg(id); closeSheet(); if(!m)return;
  try{await navigator.clipboard.writeText(m.body);toast(t('crewlook.copied'),{kind:'ok'})}catch(e){toast(t('crewlook.copyNo'),{kind:'warn'})}
}
/* The next step in the same sheet (rule 11): the question, then the answer. */
function clDelAsk(id){
  sheet('<div class="cl-msgmenu">'+uiStack('<h3>'+esc(t('crewlook.delQ'))+'</h3>','<p class="sm">'+esc(t('crewlook.delWhat'))+'</p>',
    uiBtn(t('crewlook.delete'),'clDel(\''+esc(String(id))+'\',this)','danger'),uiBtn(t('crew.cancel'),'closeSheet()'))+'</div>');
}
async function clDel(id,el){
  try{await uiBusy(el,function(){return api('messages/delete',{method:'POST',body:{id:id}})})}
  catch(e){closeSheet();toast(clErr(e),{kind:'warn'});return}
  closeSheet();
  const d=CHAT&&CHAT.data; if(!d)return;
  /* It shrinks away where it stood, then the thread closes the gap. */
  const b=document.querySelector('#thread .clb[data-mid="'+(window.CSS&&CSS.escape?CSS.escape(String(id)):String(id))+'"]');
  if(b&&!clStill()){b.classList.add('gone');await new Promise(function(r){setTimeout(r,180)})}
  d.messages=(d.messages||[]).filter(function(x){return String(x.id)!==String(id)});
  d.messages.forEach(function(x){if(x.reply&&String(x.reply.id)===String(id))x.reply.body=null});
  if(CHAT.reply&&String(CHAT.reply.id)===String(id))CHAT.reply=null;
  if(CHAT.edit&&String(CHAT.edit.id)===String(id))clEditOff();
  clBarDraw();chatRedraw();toast(t('crewlook.deletedDone'),{kind:'ok'});
}
function clStill(){return!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}
/* A quote tapped: the thread goes to the message it answers and lights it up. */
function clJump(id){
  const b=document.querySelector('#thread .clb[data-mid="'+(window.CSS&&CSS.escape?CSS.escape(String(id)):String(id))+'"]');
  if(!b){toast(t('crewlook.notLoaded'));return}
  b.scrollIntoView({block:'center',behavior:clStill()?'auto':'smooth'});
  b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash');
}

/* ---------- touch on a message ----------
   Swipe right: it follows the finger up to CL_SWIPE and, let go past it,
   becomes the reply. Held still for CL_HOLD: the sheet (Reply, Copy, and for
   one's own Edit and Delete). Up and down stay the thread's scroll: the
   bubble takes only sideways moves (touch-action: pan-y, index.html). A right
   click or a long press the browser reports itself (contextmenu) opens the
   same sheet. A tap on a quote goes to its original. */
const CL_HOLD=450;                        // ms held still before the sheet, as iOS does
let CLSW=null;
function clSwipeStart(e){
  const b=e.target&&e.target.closest&&e.target.closest('#thread .clb');
  if(!b||b.classList.contains('pend')||e.button>0)return;
  const s={b:b,x:e.clientX,y:e.clientY,dx:0,on:false,id:e.pointerId,held:false};
  s.timer=setTimeout(function(){if(CLSW===s&&!s.on){s.held=true;b.classList.remove('press');clMenu(b.getAttribute('data-mid'))}},CL_HOLD);
  s.press=setTimeout(function(){if(CLSW===s&&!s.on)b.classList.add('press')},120);     // the bubble gives under the finger, as iOS does
  CLSW=s;
}
function clSwipeMove(e){
  const s=CLSW; if(!s||e.pointerId!==s.id)return;
  const dx=e.clientX-s.x, dy=e.clientY-s.y;
  if(!s.on){
    if(Math.abs(dy)>10||Math.abs(dx)>8){clearTimeout(s.timer);clearTimeout(s.press);s.b.classList.remove('press')}
    if(Math.abs(dy)>10){CLSW=null;return}
    if(dx<10)return;s.on=true;
  }
  s.dx=Math.max(0,Math.min(CL_SWIPE+16,dx));
  s.b.classList.add('clsw');
  s.b.style.transform='translateX('+s.dx+'px)';
  s.b.style.setProperty('--sw',Math.min(1,s.dx/CL_SWIPE).toFixed(2));   // the reply arrow behind it comes up with the drag
  s.b.classList.toggle('arm',s.dx>=CL_SWIPE);
}
function clSwipeEnd(e){
  const s=CLSW; if(!s||e.pointerId!==s.id)return;
  CLSW=null;clearTimeout(s.timer);clearTimeout(s.press);
  s.b.style.transform='';s.b.style.removeProperty('--sw');s.b.classList.remove('arm','clsw','press');   // springs back (index.html)
  /* The finger lifted after the hold must not land on the sheet it opened. */
  if(s.held){const eat=function(ev){ev.preventDefault();ev.stopPropagation();document.removeEventListener('click',eat,true)};
    document.addEventListener('click',eat,true);setTimeout(function(){document.removeEventListener('click',eat,true)},400)}
  if(s.on&&s.dx>=CL_SWIPE)clReplyTo(s.b.getAttribute('data-mid'));
}
function clContext(e){
  const b=e.target&&e.target.closest&&e.target.closest('#thread .clb');
  if(!b||b.classList.contains('pend'))return;
  e.preventDefault();
  if(CLSW&&CLSW.held)return;               // the hold has already opened it
  clMenu(b.getAttribute('data-mid'));
}
function clQuoteTap(e){
  const q=e.target&&e.target.closest&&e.target.closest('#thread .clb .cl-quote[data-to]');
  if(q){e.preventDefault();clJump(q.getAttribute('data-to'))}
}
if(typeof document!=='undefined'){
  document.addEventListener('pointerdown',clSwipeStart,{passive:true});
  document.addEventListener('pointermove',clSwipeMove,{passive:true});
  document.addEventListener('pointerup',clSwipeEnd,{passive:true});
  document.addEventListener('pointercancel',clSwipeEnd,{passive:true});
  document.addEventListener('contextmenu',clContext);
  document.addEventListener('click',clQuoteTap);
}

/* ---------- the background: a short choice, so a sheet ---------- */
function clBgSheet(){
  const cur=chatBg();
  sheet('<div class="cl-bgsheet">'+uiStack('<h3>'+esc(t('crewlook.bg'))+'</h3>',
    '<div class="cl-bgs">'+CHATBGS.map(function(k){
      return'<button type="button" class="cl-bgopt'+(k===cur?' on':'')+'" aria-pressed="'+(k===cur)+'" onclick="clBgSet(\''+k+'\')">'+
        '<span class="cl-sw clbg-'+k+'"></span><span class="cl-bgname">'+esc(t(CHATBG_NAME[k]))+'</span></button>';
    }).join('')+'</div>',
    uiBtn(t('crewlook.bgDone'),'closeSheet()','primary'))+'</div>');
}
function clBgSet(k){
  if(CHATBGS.indexOf(k)<0)return;
  viewSet('chat.bg',k);
  const v=document.getElementById('chatv');
  if(v){CHATBGS.forEach(function(b){v.classList.remove('clbg-'+b)});v.classList.add('clbg-'+k)}
  clBgSheet();
}

/* ---------- Add a friend: a full-screen page (rule 9/11) ----------
   The field takes an exact nickname (there is no list of people to browse —
   the lookup answers only a whole nickname, worker/invite.js); above the
   results, Invite: a personal link to share, copy or show as a QR code. */
function clAddOpen(){openSearch('crewAdd')}
const CL_LOOK={};                        // nickname → the server's answer, this visit
function clRelBtn(u){
  const h=esc(u.handle);
  if(u.relation==='friends')return uiBtn(t('crewlook.message'),"openChat('"+h+"')",'sm');
  if(u.relation==='sent')return'<span class="pill">'+esc(t('crewlook.waiting'))+'</span>';
  if(u.relation==='incoming')return uiBtn(t('crewlook.accept'),"clAddAct('"+h+"','accept',this)",'primary sm');
  return uiBtn(t('crewlook.addShort'),"clAddAct('"+h+"','request',this)",'primary sm');
}
function clFoundRow(u){
  return'<div class="k-list"><div class="cl-person">'+avaFor(u.handle,clName(u),0,'cl-ava')+clWho(u)+
    '<span class="cl-acts">'+clRelBtn(u)+'</span></div></div>';
}
async function clAddAct(h,what,el){
  try{
    await uiBusy(el,function(){return what==='accept'
      ?api('friends/respond',{method:'POST',body:{handle:h,accept:true}})
      :api('friends/request',{method:'POST',body:{handle:h}})});
    const u=CL_LOOK[h]; if(u)u.relation=what==='accept'?'friends':'sent';
    toast(t(what==='accept'?'crew.nowFriends':'crew.requestSent'),{kind:'ok'});
    CREWDATA.friends=undefined;
    const box=document.getElementById('slive'); if(box&&u)box.innerHTML=tr(clFoundRow(u));
  }catch(e){toast(e.code==='block.first'?t('crew.blockFirst'):t('crew.err.other'),{kind:'warn'})}
}
searchDef('crewAdd',{
  get placeholder(){return t('crewlook.nickPh')},
  label:function(){return t('crewlook.nickPh')},
  head:function(){
    return uiList([uiRow({label:esc(t('crewlook.invite')),raw:true,sub:esc(t('crewlook.inviteSub')),pic:uiPic('share'),onclick:'clInviteSheet()',chev:true,cls:'cl-invrow'})]);
  },
  body:function(q){
    const h=String(q||'').trim().replace(/^@/,'').toLowerCase();
    return h.length<2?'<p class="cl-quiet">'+esc(t('crewlook.nickHow'))+'</p>':'<p class="cl-quiet">'+uiWaitIn(t('crewlook.looking'))+'</p>';
  },
  /* The search's own status line speaks of the shop database; this one says
     its own wait in the body slot, so the status is cleared, and the answer
     takes the body's place when it comes. */
  live:async function(q,show){
    const st=document.getElementById('sstat'); if(st)st.innerHTML='';
    const h=String(q||'').trim().replace(/^@/,'').toLowerCase();
    if(!/^[a-z0-9_.-]{2,32}$/.test(h))return;
    const put=function(html){const loc=document.getElementById('slocal');if(loc)loc.innerHTML='';show(html)};
    let r=null; try{r=await api('users/lookup?handle='+encodeURIComponent(h))}catch(e){put('<p class="cl-quiet">'+esc(t('crew.err.other'))+'</p>');return}
    const u=r&&r.user;
    if(!u){put('<p class="cl-quiet">'+esc(t('crewlook.nobody',{h:h}))+'</p>');return}
    CL_LOOK[u.handle]=u; put(clFoundRow(u));
  }
});

/* ---------- the invite link: share, copy, QR, a new link ---------- */
let CLINV=null;                          // {token} while the sheet is open
const CL_QR='js/vendor/qrcode-generator-2.0.4.js';
const clInvUrl=function(tok){return location.origin+'/?inv='+tok};
async function clInviteSheet(){
  CLINV={token:null};
  sheet('<div class="cl-invsheet">'+uiStack('<h3>'+esc(t('crewlook.invite'))+'</h3>',uiWait(t('crewlook.loading')))+'</div>');
  try{CLINV.token=(await api('invite/link')).token}catch(e){toast(t('crew.err.other'),{kind:'warn'});closeSheet();return}
  clInviteDraw();
}
function clQrSvg(text){
  if(typeof qrcode!=='function')return'';
  const q=qrcode(0,'M'); q.addData(text); q.make();
  const n=q.getModuleCount(), m=2; let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+(c+m)+' '+(r+m)+'h1v1h-1z';
  return'<svg class="cl-qr" viewBox="0 0 '+(n+2*m)+' '+(n+2*m)+'" role="img" aria-label="'+esc(t('crewlook.qr'))+'" shape-rendering="crispEdges">'+
    '<rect width="100%" height="100%" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>';
}
async function clInviteDraw(){
  if(!CLINV||!CLINV.token||!document.querySelector('#scrim .cl-invsheet'))return;
  try{await loadScript(CL_QR,'qrcode')}catch(e){}
  if(!CLINV||!document.querySelector('#scrim .cl-invsheet'))return;
  const url=clInvUrl(CLINV.token);
  sheet('<div class="cl-invsheet">'+uiStack('<h3>'+esc(t('crewlook.invite'))+'</h3>',
    '<p class="sm muted">'+esc(t('crewlook.inviteHow'))+'</p>',
    clQrSvg(url),
    '<p class="cl-link">'+esc(url)+'</p>',
    '<div class="cl-invacts">'+uiBtn(t('crewlook.shareBtn'),'clInviteShare(this)','primary')+uiBtn(t('crewlook.copy'),'clInviteCopy()')+'</div>',
    uiBtn(t('crewlook.newLink'),'clInviteRevokeAsk()','ghost sm'))+'</div>');
}
async function clInviteShare(el){
  const url=clInvUrl(CLINV.token), me=(CL().user||{}).handle||'';
  const data={title:'OVERHUMAN',text:t('crew.inviteText',{h:me}),url:url};
  try{if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return}}
  catch(e){if(e&&e.name==='AbortError')return}
  clInviteCopy();
}
async function clInviteCopy(){
  try{await navigator.clipboard.writeText(clInvUrl(CLINV.token));toast(t('crew.linkCopied'),{kind:'ok'})}
  catch(e){toast(t('crewlook.copyNo'),{kind:'warn'})}
}
/* A new link is the next step in the same sheet (no popup over a popup). */
function clInviteRevokeAsk(){
  sheet('<div class="cl-invsheet">'+uiStack('<h3>'+esc(t('crewlook.newLinkQ'))+'</h3>','<p class="sm">'+esc(t('crewlook.newLinkWhat'))+'</p>',
    uiBtn(t('crewlook.newLink'),'clInviteRevoke(this)','danger'),uiBtn(t('crew.back'),'clInviteDraw()'))+'</div>');
}
async function clInviteRevoke(el){
  try{const r=await uiBusy(el,function(){return api('invite/link',{method:'POST',body:{revoke:true}})});CLINV.token=r.token;toast(t('crewlook.newLinkDone'),{kind:'ok'})}
  catch(e){toast(t('crew.err.other'),{kind:'warn'})}
  clInviteDraw();
}

/* ---------- a link that invites: ?add=<nickname> or ?inv=<token> ----------
   Ivan, 14 Dec: he opened his own ?add= link in Telegram, which has a browser
   of its own and no account in it, and the app showed the first run and forgot
   the invite — it lived in a variable, and the sign-in round trip reloads.

   So the pending invite is kept in ST.invite through save() — {k:'add'|'inv',
   v, at, go} — for INV_KEEP, across a reload, the e-mail code and Google. It is
   not synced (data/sync.js SYNC_SKIP): an invite not yet answered belongs to
   the phone that opened it. While it waits, the invitation is the first screen,
   before the first run. Signing in from there (go) sends the request by itself;
   someone already signed in confirms with one tap. Then the rest of the app. */
const INV_KEEP=7*864e5;
const INV_HANDLE=/^[a-z0-9_.-]{2,32}$/;
let INVWHO=null, INVBUSY=false;          // the inviter behind a token, for this visit: {v, who, gone}
function invPending(){
  const p=ST.invite;
  return p&&typeof p==='object'&&p.v&&Date.now()-(+p.at||0)<INV_KEEP?p:null;
}
function invShown(){return!!invPending()}
function invFromUrl(){
  /* The token kept by yesterday's version, moved once to where it lives now. */
  if(ST.settings&&ST.settings.invTok){if(!ST.invite)ST.invite={k:'inv',v:ST.settings.invTok,at:Date.now(),go:false};ST.settings.invTok='';save()}
  const q=new URLSearchParams(location.search||''), add=q.get('add'), inv=q.get('inv');
  if(add==null&&inv==null)return;
  q.delete('add');q.delete('inv');
  const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(inv!=null){
    if(!/^[0-9a-f]{32}$/.test(inv)){toast(t('crewlook.invBroken'),{kind:'warn'});return}
    ST.invite={k:'inv',v:inv,at:Date.now(),go:false};
  }else{
    const h=String(add).trim().replace(/^@/,'').toLowerCase();
    if(!INV_HANDLE.test(h)){toast(t('crewlook.invBroken'),{kind:'warn'});return}
    ST.invite={k:'add',v:h,at:Date.now(),go:false};
  }
  INVWHO=null;save();
}
/* The link again, for "open it in Safari". */
function invUrl(p){return location.origin+'/?'+(p.k==='inv'?'inv=':'add=')+encodeURIComponent(p.v)}
/* Telegram, Instagram, Facebook and friends open links in a browser of their
   own, with storage of their own: the account from Safari is not there. */
function invInApp(){
  const ua=navigator.userAgent||'';
  return!!(window.TelegramWebviewProxy||window.TelegramWebview)||/Telegram|Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|; wv\)/i.test(ua);
}
/* Whose link it is. A nickname needs no question (it is in the link); a token
   is asked once per visit, without an account (invite/who). */
function invWho(p){
  if(p.k==='add')return{who:{handle:p.v,name:p.v},gone:false};
  if(INVWHO&&INVWHO.v===p.v)return INVWHO;
  INVWHO={v:p.v,who:null,gone:false,load:true};
  api('invite/who?token='+p.v).then(function(r){INVWHO={v:p.v,who:r,gone:false}},function(e){
    /* No connection: the landing stays generic and the link is kept. */
    INVWHO={v:p.v,who:null,gone:!!(e&&(e.status===404||e.status===400))};
  }).then(function(){renderBg()});
  return INVWHO;
}
function viewInvite(){
  const p=invPending(), w=invWho(p), me=signedIn();
  const mine=me&&w.who&&String(w.who.handle).toLowerCase()===String(CL().user.handle||'').toLowerCase();
  if(w.gone||mine)return'<div class="cl-root cl-clean cl-land">'+uiStack(brandBlock(),
    '<h2 class="k-title">'+esc(t(mine?'crewlook.landOwn':'crewlook.landGone'))+'</h2>',
    '<p class="sm muted">'+esc(t(mine?'crewlook.landOwnWhat':'crewlook.invGone'))+'</p>',
    uiBtn(t('crewlook.landOn'),'invDrop()','primary'))+'</div>';
  const nm=w.who?(p.k==='add'?'@'+p.v:clName(w.who)):'';
  const title=nm?t('crewlook.landTitle',{name:nm}):t('crewlook.landTitleSome');
  const act=me?uiBtn(p.k==='add'?t('crewlook.landAdd',{h:'@'+p.v}):t('crewlook.invYes'),'invSend(this)','primary'+(INVBUSY?' busy':''))
    :uiBtn(t('crewlook.landSignIn'),'invSignIn()','primary');
  return'<div class="cl-root cl-clean cl-land">'+uiStack(
    w.who?'<div class="cl-landface">'+avaFor(w.who.handle,clName(w.who),0,'cl-ava lg')+'</div>':brandBlock(),
    '<h2 class="k-title">'+esc(title)+'</h2>',
    '<p class="sm muted">'+esc(t(me?'crewlook.landSubIn':'crewlook.landSubOut'))+'</p>',
    act, uiBtn(t('crewlook.invNo'),'invDrop()','ghost'),
    !me&&invInApp()?'<p class="sm muted">'+esc(t('crewlook.landInApp'))+'</p>'+uiBtn(t('crewlook.copy'),'invCopy()','ghost sm'):'')+'</div>';
}
function invSignIn(){const p=invPending();if(!p)return;p.go=true;save();authSheet()}
async function invCopy(){
  const p=invPending();if(!p)return;
  try{await navigator.clipboard.writeText(invUrl(p));toast(t('crew.linkCopied'),{kind:'ok'})}catch(e){toast(t('crewlook.copyNo'),{kind:'warn'})}
}
function invDrop(){ST.invite=null;INVWHO=null;save();render()}
/* Signed in now: what was opened goes on. Called after every sign-in
   (authLanded) and at start. Asked first unless the person already said yes by
   signing in from the invitation. */
function inviteFlush(){
  const p=invPending();
  if(!p){if(ST.invite){ST.invite=null;save()}return}
  if(!signedIn())return;
  if(p.go)invSend(null);
}
async function invSend(el){
  const p=invPending();
  if(!p||!signedIn()||INVBUSY)return;
  const meH=String(CL().user.handle||'').toLowerCase();
  if(p.k==='add'&&p.v===meH){ST.invite=null;save();toast(t('crew.ownLink'));render();return}
  INVBUSY=true;
  /* A nickname is looked up first: already friends is said as such (the
     request would answer "accepted" for that and for a fresh yes alike). */
  const run=async function(){
    if(p.k==='inv')return api('invite/accept',{method:'POST',body:{token:p.v}});
    const l=await api('users/lookup?handle='+encodeURIComponent(p.v));
    if(!l.user){const e=new Error('nobody');e.status=404;throw e}
    if(l.user.relation==='friends')return{status:'friends'};
    return api('friends/request',{method:'POST',body:{handle:p.v}});
  };
  let r=null, err=null;
  try{r=await(el?uiBusy(el,run):run())}catch(e){err=e}
  INVBUSY=false;
  /* No connection or too many tries: kept, and the invitation stays up. */
  if(err&&(err.status===0||err.status===429)){p.go=false;save();toast(t(err.status===429?'crewlook.invLater':'crew.noNet'),{kind:'warn'});render();return}
  ST.invite=null;INVWHO=null;save();
  if(err){
    toast(err.code==='block.first'?t('crew.blockFirst'):p.k==='inv'?t('crewlook.invGone'):t('crewlook.nobody',{h:p.v}),{kind:'warn'});
    render();return;
  }
  const who=p.k==='inv'?r.handle:p.v;
  const friends=p.k==='inv'||r.status==='accepted'||r.status==='friends';
  toast(t(r.status==='friends'?'crew.alreadyFriends':friends?'crew.nowFriends':'crew.requestSent'),{kind:'ok'});
  CREWDATA={};if(typeof pulse==='function')pulse();
  /* Friends: straight to the conversation. A request: the friends list,
     where it waits. Whatever the first run still asks comes first. */
  if(onboardStep())render();
  else if(friends)openChat(who);
  else{TAB='me';setCrew('friends');go('crew')}
}
