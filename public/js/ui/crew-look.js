/* OVERHUMAN — the crew's new look: three concepts for Ivan to choose from
   (🎨F, 11 Dec; queue «📸 Friends & social», items 2 and 3).

   Beta only, behind a view choice: viewOf('crew.look') is 'today', 'a', 'b'
   or 'c'. With 'today', and always in the classic design, screen-crew.js
   draws exactly what it drew before. The picker sits on top of Friends and
   Chats in the beta, so Ivan can switch on his own phone with his own friends.

     A  Clean    monochrome and calm: black and white bubbles, the kit's lists,
                 a 56 px avatar and an icon to write.
     B  Warm     the Warm Glass direction (design/style-direction-warm-glass.md):
                 a dotted page, glass header and composer, a copper bubble for
                 one's own words; friends as cards with a large avatar.
     C  Pattern  a messenger with a drawn background: square-cornered bubbles
                 with the time and the ticks inside, the other person's avatar
                 beside each run; friends as big rows, the whole row opens the chat.

   All three share the same parts: the other person's avatar and name in the
   header and beside their messages, runs grouped by time (chatRuns), the day
   named once, the read status under one's last message, replying by swiping a
   message to the right, a chat background of our own (CSS only, nothing
   fetched or licensed) and the field above the keyboard (chatFit / vvSync).
   Report and block stay where they were (safMore).

   THE SEAM. screen-crew.js is being changed by 🧩3 (the friends-list bug,
   a10dce3), so this file does not edit it: it takes over five of its
   functions when it loads and hands back to the originals for 'today'. Once
   a10dce3 is in main the hand-over becomes one `if(crewLook()!=='today')` line
   in each of them and the wrapping at the bottom goes.

   WHAT THE SERVER DOES NOT KEEP YET (spec for 📸 in claude/handoff/design-f.md):
   a reply (POST messages {reply_to}; GET returns reply {id, body, mine}), the
   read time of one's own messages (GET returns read_at) and a short bio
   (friends returns bio, item 4 with its legal check). Until then a quote, a
   read line or a bio is drawn only where the data carries it — nothing is
   guessed. A reply sent now shows its quote for this visit only.
*/

const CREWLOOKS=['today','a','b','c'];
const CHATBGS=['plain','dots','lines','plates','dusk'];
const CHATBG_DEF={a:'plain',b:'dots',c:'plates'};
/* background → its name, each key written out whole (test/strings.test.js) */
const CHATBG_NAME={plain:'crewlook.bg.plain',dots:'crewlook.bg.dots',lines:'crewlook.bg.lines',plates:'crewlook.bg.plates',dusk:'crewlook.bg.dusk'};
const CL_SWIPE=56;                       // px a message travels before it becomes a reply

/* The look on screen. Not the beta, or a value this build does not know: today's. */
function crewLook(){
  if(typeof ndOn!=='function'||!ndOn())return'today';
  const v=viewOf('crew.look','today');
  return CREWLOOKS.indexOf(v)>=0?v:'today';
}
function chatBg(look){
  const v=viewOf('chat.bg',CHATBG_DEF[look]||'plain');
  return CHATBGS.indexOf(v)>=0?v:'plain';
}
function crewLookPick(){
  if(typeof ndOn!=='function'||!ndOn())return'';
  /* a value picker, so the plain form of the one switch (kit uiSeg), not the pinned mode switch */
  return'<div class="cl-pick">'+uiSeg({key:'crew.look',cur:crewLook(),label:t('crewlook.pick'),
    items:[['today',t('crewlook.today'),'clock'],['a',t('crewlook.name.a'),'comment'],['b',t('crewlook.name.b'),'flame'],['c',t('crewlook.name.c'),'image']]})+'</div>';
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
function clName(p){return p.name||p.handle}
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
/* One friend, in the look's own shape. */
function clPerson(p,look){
  const ava=avaFor(p.handle,clName(p),p.ava,'cl-ava');
  if(look==='b')return'<div class="cl-card">'+ava+clWho(p)+
    '<div class="cl-cardacts">'+uiBtn(t('crewlook.message'),'openChat(\''+esc(p.handle)+'\')','primary cl-cardmsg')+clMore(p,true)+'</div></div>';
  if(look==='c')return'<div class="cl-person cl-big">'+
    '<button type="button" class="cl-open" aria-label="'+esc(t('crewlook.messageTo',{name:clName(p)}))+'" onclick="openChat(\''+esc(p.handle)+'\')">'+
      ava+clWho(p)+icon('fwd',16)+'</button>'+clMore(p,true)+'</div>';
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
function clFriends(d,look){
  const fr=d.friends||[];
  const inc=fr.filter(function(f){return f.status==='pending'&&f.incoming});
  const out=fr.filter(function(f){return f.status==='pending'&&!f.incoming});
  const ok=fr.filter(function(f){return f.status==='accepted'});
  const me=(CL().user||{}).handle||'';
  const blocks=[];
  blocks.push('<div class="k-group">'+uiList([
    uiRow({label:esc(t('crewlook.yourHandle')),raw:true,end:'<span class="cl-mine">@'+usr(me)+'</span>'}),
    uiRow({label:esc(t('crewlook.add')),raw:true,pic:uiPic('plus'),onclick:'addFriendPrompt()',chev:true}),
    uiRow({label:esc(t('crewlook.share')),raw:true,pic:uiPic('share'),onclick:'shareInvite()',chev:true})])+
    '<p class="cl-note">'+esc(t('crewlook.shareWhy'))+'</p></div>');
  if(inc.length)blocks.push(clGroup(t('crewlook.incoming'),'<div class="k-list">'+inc.map(clAsk).join('')+'</div>'));
  if(ok.length)blocks.push(clGroup(t('crewlook.friends'),look==='b'
    ?'<div class="cl-cards">'+ok.map(function(f){return clPerson(f,look)}).join('')+'</div>'
    :'<div class="k-list">'+ok.map(function(f){return clPerson(f,look)}).join('')+'</div>'));
  if(out.length)blocks.push(clGroup(t('crewlook.sent'),'<div class="k-list">'+out.map(clSent).join('')+'</div>'));
  if(!fr.length)blocks.push('<div class="empty"><b>'+esc(t('crewlook.none'))+'</b><p class="sm">'+esc(t('crewlook.noneHow'))+'</p></div>');
  const extra=[];
  if(d.reports!=null)extra.push(uiRow({label:esc(t('crew.reports')),raw:true,value:String(d.reports),chev:true,onclick:'safReports()',cls:'safreports'}));
  if(d.blocked)extra.push(uiRow({label:esc(t('crew.blockedList')),raw:true,value:String(d.blocked),chev:true,onclick:'safBlockedSheet()',cls:'safblocked'}));
  if(extra.length)blocks.push('<div class="safrows">'+uiList(extra)+'</div>');
  return'<div class="cl-root cl-'+look+'">'+uiBlocks(blocks)+'</div>';
}
function clGroup(title,body){return'<div class="k-group"><div class="k-sec">'+esc(title)+'</div>'+body+'</div>'}

/* ---------- the list of conversations ---------- */
function clWhenShort(ts){
  if(!ts)return'';
  const d=new Date(ts), now=new Date();
  return d.toDateString()===now.toDateString()
    ?d.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})
    :d.toLocaleDateString(LOC(),{day:'numeric',month:'short'});
}
function clChats(d,look){
  const th=d.threads||[];
  if(!th.length)return'<div class="cl-root cl-'+look+'"><div class="empty"><b>'+esc(t('crewlook.noChats'))+'</b><p class="sm">'+esc(t('crewlook.noChatsHow'))+'</p></div></div>';
  return'<div class="cl-root cl-'+look+'"><div class="k-list">'+th.map(function(x){
    const p={handle:x.handle,name:x.name,ava:clAvaV(x.handle)};
    return'<button type="button" class="cl-thrd'+(x.unread?' unread':'')+'" onclick="openChat(\''+esc(x.handle)+'\')">'+
      avaFor(p.handle,clName(p),p.ava,'cl-ava')+
      '<span class="cl-who"><span class="cl-top"><b class="cl-nm">'+usr(clName(p))+'</b><span class="cl-at">'+esc(clWhenShort(x.last_at))+'</span></span>'+
      '<span class="cl-last">'+(x.last_body?usr(x.last_body):esc(t('crewlook.noMessage')))+'</span></span>'+
      (x.unread?'<span class="cl-unread">'+(+x.unread)+'</span>':'')+'</button>';
  }).join('')+'</div></div>';
}

/* ---------- a conversation ---------- */
function clDay(ts){
  const d=new Date(ts), now=new Date(), y=new Date(Date.now()-86400000);
  if(d.toDateString()===now.toDateString())return t('crewlook.day.today');
  if(d.toDateString()===y.toDateString())return t('crewlook.day.yesterday');
  return d.toLocaleDateString(LOC(),{day:'numeric',month:'long'});
}
function clTime(ts){return new Date(ts).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})}
function clChat(look){
  const d=CHAT.data;
  let h='<div class="chatv cl-chat cl-'+look+' clbg-'+chatBg(look)+'" id="chatv"><div class="chathead cl-head'+(look==='b'?' k-glass':'')+'">'+
    '<button class="iconbtn plain chatback" aria-label="'+esc(t('crewlook.back'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait(t('crewlook.loading'))+'</div>';
  if(d===null)return h+'</div><p class="muted sm center cl-off">'+esc(t('crew.offline'))+'</p></div>';
  const w=d.with;
  h+=avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava cl-headava')+
    '<div class="grow chatwho"><b>'+usr(clName(w))+'</b><span>@'+usr(w.handle)+'</span></div>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crewlook.bg'))+'" onclick="clBgSheet()">'+icon('image',22)+'</button>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(w.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  h+='<div class="thread" id="thread">'+clThread(look)+'</div>';
  h+='<div class="cl-compose'+(look==='b'?' k-glass':'')+'"><div id="clreply">'+clReplyBar()+'</div>'+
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
function clQuote(m){
  const r=m.reply; if(!r)return'';
  const who=r.mine?t('crewlook.you'):clName((CHAT.data||{}).with||{});
  return'<span class="cl-quote"><b>'+usr(who)+'</b><span>'+usr(String(r.body||'').slice(0,140))+'</span></span>';
}
/* Runs of one person's messages, from chatRuns (screen-crew.js), closed at a new day too. */
function clThread(look){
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
    const inside=look==='c'&&!m.pending?'<span class="cl-in">'+esc(clTime(m.at))+(m.mine&&st?icon(st.read?'checks':'check',14):'')+'</span>':'';
    h+='<div class="clb '+side+' '+pos+(last?' tail':'')+(m.pending?' pend':'')+'" data-mid="'+esc(String(m.id))+'">'+
      clQuote(m)+'<span class="cl-txt">'+usr(m.body)+'</span>'+inside+'</div>';
    if(last){
      if(m.pending)h+='<div class="cl-meta">'+uiWaitIn(t('crewlook.sending'))+'</div>';
      else if(look!=='c')h+='<div class="cl-meta">'+esc(clTime(m.at))+(st?' · '+esc(st.text):'')+'</div>';
      else if(st&&st.read)h+='<div class="cl-meta">'+esc(st.text)+'</div>';
      h+='</div></div>';
    }
  });
  return h;
}

/* ---------- replying ---------- */
function clReplyBar(){
  const r=CHAT&&CHAT.reply; if(!r)return'';
  const who=r.mine?t('crewlook.you'):clName((CHAT.data||{}).with||{});
  return'<div class="cl-replybar"><span class="cl-quote"><b>'+esc(t('crewlook.replyTo',{name:who}))+'</b><span>'+usr(String(r.body).slice(0,140))+'</span></span>'+
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t('crewlook.replyCancel'))+'" onclick="clReplyTo(null)">'+icon('close',18)+'</button></div>';
}
/* The bar is redrawn alone, so the keyboard stays up. */
function clReplyTo(id){
  if(!CHAT)return;
  const all=((CHAT.data||{}).messages)||[];
  const m=id==null?null:all.find(function(x){return String(x.id)===String(id)});
  CHAT.reply=m?{id:m.id,body:m.body,mine:!!m.mine}:null;
  const box=document.getElementById('clreply'); if(box)box.innerHTML=tr(clReplyBar());
  const el=document.getElementById('msg_in'); if(m&&el)el.focus();
  if(m&&typeof haptic==='function')haptic('light');
}
/* Sending, as sendMsg does, with the reply it answers. The server keeps
   reply_to once 📸 adds it; until then the quote is kept for this visit. */
const CLREPLIES=[];                      // {body, at, reply} sent this visit
async function clSend(){
  if(!CHAT)return;
  const el=$('#msg_in'), body=((el&&el.value)||CHAT.draft||'').trim();
  if(!body)return;
  const rep=CHAT.reply||null;
  const tmp={id:'p'+Date.now(),mine:true,body:body,at:Date.now(),pending:true,reply:rep};
  CHAT.pending=(CHAT.pending||[]).concat([tmp]);CHAT.reply=null;
  const box=document.getElementById('clreply'); if(box)box.innerHTML='';
  CHAT.draft='';if(el){el.value='';chatGrow(el)}
  chatRedraw();chatToEnd(true);
  try{
    await api('messages',{method:'POST',body:rep?{to:CHAT.handle,body:body,reply_to:rep.id}:{to:CHAT.handle,body:body}});
    if(rep)CLREPLIES.push({body:body,at:tmp.at,reply:rep});
    const fresh=await api('messages?with='+encodeURIComponent(CHAT.handle));
    clKeepReplies(fresh);
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.data=fresh;chatRedraw();chatToEnd(true);
  }catch(e){
    CHAT.pending=(CHAT.pending||[]).filter(function(x){return x.id!==tmp.id});
    CHAT.draft=body;CHAT.reply=rep;if(el){el.value=body;chatGrow(el)}
    if(box)box.innerHTML=tr(clReplyBar());
    chatRedraw();toast(e.message);
  }
}
/* A message the server returned without its reply gets the one sent with it
   this visit: one's own, the same words, within a minute of sending. */
function clKeepReplies(d){
  ((d&&d.messages)||[]).forEach(function(m){
    if(!m.mine||m.reply)return;
    const k=CLREPLIES.find(function(x){return x.body===m.body&&Math.abs(x.at-m.at)<60000});
    if(k)m.reply=k.reply;
  });
}
/* Swipe a message to the right: it follows the finger up to CL_SWIPE and,
   let go past it, becomes the reply. Up and down stay the thread's scroll. */
let CLSW=null;
function clSwipeStart(e){
  const b=e.target&&e.target.closest&&e.target.closest('#thread .clb');
  if(!b||b.classList.contains('pend'))return;
  CLSW={b:b,x:e.clientX,y:e.clientY,dx:0,on:false,id:e.pointerId};
}
function clSwipeMove(e){
  const s=CLSW; if(!s||e.pointerId!==s.id)return;
  const dx=e.clientX-s.x, dy=e.clientY-s.y;
  if(!s.on){if(Math.abs(dy)>10){CLSW=null;return}if(dx<10)return;s.on=true}
  s.dx=Math.max(0,Math.min(CL_SWIPE+16,dx));
  s.b.classList.add('sw');
  s.b.style.transform='translateX('+s.dx+'px)';
  s.b.classList.toggle('arm',s.dx>=CL_SWIPE);
}
function clSwipeEnd(e){
  const s=CLSW; if(!s||e.pointerId!==s.id)return;
  CLSW=null;
  s.b.style.transform='';s.b.classList.remove('arm','sw');
  if(s.on&&s.dx>=CL_SWIPE)clReplyTo(s.b.getAttribute('data-mid'));
}
if(typeof document!=='undefined'){
  document.addEventListener('pointerdown',clSwipeStart,{passive:true});
  document.addEventListener('pointermove',clSwipeMove,{passive:true});
  document.addEventListener('pointerup',clSwipeEnd,{passive:true});
  document.addEventListener('pointercancel',clSwipeEnd,{passive:true});
}

/* ---------- the background: a short choice, so a sheet ---------- */
function clBgSheet(){
  const look=crewLook(), cur=chatBg(look);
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

/* ---------- the hand-over (see THE SEAM above) ---------- */
(function(){
  if(typeof renderFriends!=='function')return;
  const was={friends:renderFriends,chats:renderChats,chat:viewChat,thread:chatThread};
  renderFriends=function(d){const l=crewLook();return crewLookPick()+(l==='today'?was.friends(d):clFriends(d,l))};
  renderChats=function(d){const l=crewLook();return crewLookPick()+(l==='today'?was.chats(d):clChats(d,l))};
  viewChat=function(){const l=crewLook();return l==='today'?was.chat():clChat(l)};
  chatThread=function(){const l=crewLook();return l==='today'?was.thread():clThread(l)};
})();
