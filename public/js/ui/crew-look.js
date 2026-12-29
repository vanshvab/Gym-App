/* OVERHUMAN — the crew: the Clean look.

   Ivan chose it on the live screen, 13 Dec 21:31 ("keep Clean, remove the
   rest"): the Warm and Pattern concepts and their switch are gone. Friends,
   Chats, Feed, Together and a conversation are drawn here (one design since
   Ivan, 15 Dec: «Тут повинен бути просто один дизайн»).

   Clean: monochrome and calm — black and white bubbles with the iMessage tail,
   kit list rows with a 56 px avatar, name / @nickname / bio and the actions in a
   column of their own, so a long name never sits under a button. Shared parts:
   the other person's face and name in the header and beside each of their runs,
   runs grouped by time with the day named once, the read status under one's
   last message, a reply by swiping a message right, a chat background of our
   own (drawn by CSS, or by scripts/chat-backgrounds.py), the field above the keyboard (chatFit / vvSync); Report and
   Block stay (safMore).

   WHAT THE SERVER DOES NOT KEEP YET (spec for 📸 in claude/handoff/design-f.md):
   a reply (POST messages {reply_to}; GET returns reply {id, body, mine}), the
   read time of one's own messages (GET returns read_at) and a short bio
   (friends returns bio, with its legal check). Until then a quote, a read line
   or a bio is drawn only where the data carries it — nothing is guessed. A reply
   sent now shows its quote for this visit only.
*/

/* The chat's backgrounds, in the picker's order. One more is one line here, its name in data/strings/crewlook.js and its
   files (scripts/chat-backgrounds.py). `in` is its group, `pic` a picture in public/img/chatbg/ (-d dark, -l light, -w a computer's,
   -s the picker's small one), `over` a pattern laid on it; without `pic` it is drawn by CSS (.clbg-<id>). A line never
   leaves the list and an id never changes: people have chosen it (viewSet 'chat.bg'). Names are keys written out whole
   (test/strings.test.js). */
const CHATBGS=[
  {id:'plain',in:'light',name:'crewlook.bg.plain'},
  {id:'glow-violet',in:'light',name:'crewlook.bg.glowViolet',pic:'glow-violet'},
  {id:'glow-dawn',in:'light',name:'crewlook.bg.glowDawn',pic:'glow-dawn'},
  {id:'glow-sunset',in:'light',name:'crewlook.bg.glowSunset',pic:'glow-sunset'},
  {id:'glow-rose',in:'light',name:'crewlook.bg.glowRose',pic:'glow-rose'},
  {id:'glow-ocean',in:'light',name:'crewlook.bg.glowOcean',pic:'glow-ocean'},
  {id:'glow-aurora',in:'light',name:'crewlook.bg.glowAurora',pic:'glow-aurora'},
  {id:'glow-forest',in:'light',name:'crewlook.bg.glowForest',pic:'glow-forest'},
  {id:'dusk',in:'light',name:'crewlook.bg.dusk'},
  {id:'silk-violet',in:'silk',name:'crewlook.bg.silkViolet',pic:'silk-violet'},
  {id:'silk-deep',in:'silk',name:'crewlook.bg.silkDeep',pic:'silk-deep'},
  {id:'silk-graphite',in:'silk',name:'crewlook.bg.silkGraphite',pic:'silk-graphite'},
  {id:'silk-sunset',in:'silk',name:'crewlook.bg.silkSunset',pic:'silk-sunset'},
  {id:'silk-aurora',in:'silk',name:'crewlook.bg.silkAurora',pic:'silk-aurora'},
  {id:'silk-rose',in:'silk',name:'crewlook.bg.silkRose',pic:'silk-rose'},
  {id:'pattern',in:'pattern',name:'crewlook.bg.pattern',pic:'glow-violet',over:'pattern'},
  {id:'dots',in:'pattern',name:'crewlook.bg.dots'},
  {id:'lines',in:'pattern',name:'crewlook.bg.lines'},
  {id:'plates',in:'pattern',name:'crewlook.bg.plates'}];
const CHATBG_IN=[['light','crewlook.bgIn.light'],['silk','crewlook.bgIn.silk'],['pattern','crewlook.bgIn.pattern']];   // the picker's groups (Ivan, 24 Dec), in order
const CL_SWIPE=56;                       // px a message travels before it becomes a reply

function chatBg(){
  const v=viewOf('chat.bg','plain');
  return chatBgOf(v)?v:'plain';
}
const chatBgOf=k=>CHATBGS.find(function(b){return b.id===k});
/* What the layer wears: its class, and for a picture where its files are. The theme and the width choose among them in
   index.html (.clbg-pic), so only the one on screen is fetched. */
const chatBgClass=k=>'clbg-'+(chatBgOf(k).pic?'pic':k);
function chatBgStyle(k,small){
  const b=chatBgOf(k), u=function(f){return'url(/img/chatbg/'+f+')'}; if(!b.pic)return'';
  return(small?['d','l'].map(function(t){return'--cb-'+t+':'+u(b.pic+'-'+t+'-s.webp')})
    :['d','l'].map(function(t){return'--cb-'+t+':'+u(b.pic+'-'+t+'.webp')+';--cb-'+t+'w:'+u(b.pic+'-'+t+'-w.webp')}))
    .concat(b.over?['d','l'].map(function(t){return'--cp-'+t+':'+u(b.over+'-'+t+'.svg')}):[]).join(';');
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
   generated nickname ("taras0417b9e2c5d8"): that is an id, not a name, so the
   letters before the hex tail are shown instead ("Taras"). */
function clName(p){
  const v=String(p.name||'').trim()||String(p.handle||'');
  const m=/^([a-z]+)[._-]?[0-9a-f]{6,}$/i.exec(v);
  return m?m[1].charAt(0).toUpperCase()+m[1].slice(1):v;
}
/* Whether this person has Pro, for the violet frame around the face and the label beside the name (Ivan, 25 Dec). One's
   own is the plan itself; anyone else's is the server's yes or no, sent only of people whose profile may be seen
   (worker/billing.js proAmong). Nothing said is no. It is read off the last answers, so it goes when Pro ends. */
/* 'max', 'pro' or false: the label says which plan (Ivan, 29 Dec: people given Max still showed Pro). */
function proOf(h){
  if(!h||!proShown()||!signedIn())return false;
  if(CL().user&&CL().user.handle===h)return proOwn()&&proTier();
  const lv=x=>x.pro===true?(x.max===true?'max':'pro'):false;
  const f=(((CREWDATA.friends||{}).friends)||[]).find(function(x){return x.handle===h&&x.status==='accepted'});
  if(f)return lv(f);
  const of=[((CREWDATA.feed||{}).feed),((CREWDATA.chats||{}).threads),CHAT&&CHAT.data?[CHAT.data.with]:null,POST&&POST.data?[POST.data]:null];
  for(const l of of)for(const x of l||[])if(x&&x.handle===h&&x.pro===true)return lv(x);
  return false;
}
/* A name with the label right of it; the name alone where there is no Pro. */
function proName(h,html){const p=proOf(h);return p?'<span class="k-named">'+html+uiPro({in:true,max:p==='max'})+'</span>':html}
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
  return safMenu({handle:p.handle,name:clName(p),kind:'user',friend:!!friend},{cls:'cl-more'});
}
/* Name, then the nickname, then the bio when there is one. Every line keeps to
   its own box (ellipsis, or two lines for a bio): the actions have a column of
   their own, so nothing can sit over the words. */
function clWho(p,o){
  return'<span class="cl-who">'+proName(p.handle,'<b class="cl-nm">'+usr(clName(p))+'</b>')+
    '<span class="cl-h">@'+usr(p.handle)+'</span>'+
    (p.bio?'<span class="cl-bio">'+usr(p.bio)+'</span>':'')+
    (o&&o.extra||'')+'</span>';
}
function clChatBtn(p){
  return'<button type="button" class="iconbtn cl-msg" aria-label="'+esc(t('crewlook.messageTo',{name:clName(p)}))+'" '+
    'onclick="openChat(\''+esc(p.handle)+'\')">'+icon('comment',20)+'</button>';
}
/* One friend: avatar, words, then the actions in their own column. The face
   and the words are one button that opens the friend's profile (Ivan, 15 Dec:
   «Я також чомусь не можу перейти на профіль друга»). */
function clPerson(p){
  const ava=avaFor(p.handle,clName(p),p.ava,'cl-ava');
  return'<div class="cl-person">'+clOpenBtn(p,ava+clWho(p),'cl-popen')+'<span class="cl-acts">'+clChatBtn(p)+clMore(p,true)+'</span></div>';
}
/* A button around whatever names a friend (their face, their name) that opens their profile. */
function clOpenBtn(p,inner,cls){
  return'<button type="button" class="'+cls+'" aria-label="'+esc(t('crewlook.prof.open',{name:clName(p)}))+'" '+
    'onclick="clProfOpen(\''+esc(p.handle)+'\')">'+inner+'</button>';
}
/* o: what the post it was opened from says of a person who is not a friend — {name, follow, chat}. */
function clProfOpen(h,o){if(SHEET)closeSheet();go('friend',Object.assign({handle:String(h)},o&&o.follow?{name:String(o.name||h),follow:true,chat:String(o.chat||'')}:o&&o.name?{name:String(o.name)}:{}))}
const CL_REL={};                         // nickname → my follow, changed on a profile this visit

/* ---------- a friend's profile ----------
   A screen of its own (Back returns where it was opened: the chat, the
   friends list). Only what the server serves: the face, the name, the
   nickname, online now, since when you are friends, and the workouts they
   shared, out of the feed. Message, a joint session, and More (report, block,
   unfriend: the safety sheet as everywhere else). */
let CLFEEDWANT=false;
function clFeedList(){
  const d=CREWDATA.feed;
  if(d===undefined&&!CREWBUSY.feed&&!CLFEEDWANT){
    CLFEEDWANT=true;
    setTimeout(async function(){
      try{const r=await api('feed');if(CREWDATA.feed===undefined)CREWDATA.feed=r}catch(e){}
      CLFEEDWANT=false;
      if(CREWDATA.feed!==undefined&&NAV.length&&NAV[NAV.length-1].screen==='friend')renderBg();
    },0);
  }
  return d===undefined?null:((d||{}).feed||[]);
}
function clProfWho(h,name){
  const f=clFriendsList().find(function(x){return x.handle===h});
  if(f)return f;
  const w=CHAT&&CHAT.handle===h&&CHAT.data&&CHAT.data.with;
  return w?{handle:w.handle,name:w.name}:{handle:h,name:name||h};
}
/* Drawn from the blocks one's own preview has (ui/profile-view.js; Ivan, 27 Dec: «Гарно»). */
function viewFriend(p){return pvPage(p)}
/* Under the name of someone I follow: write (they said yes), ask to write, or follow again after unfollowing here. */
function clFollowActs(h,rel,chat){
  if(rel==='none')return uiBtn(t('crew.find.follow'),"clFollow('"+esc(h)+"',this)",'primary');
  if(rel==='pending'||chat==='pending')return'<p class="cl-quiet">'+esc(t('crew.chat.sent'))+'</p>';
  if(chat==='ok'||chat==='friend')return uiBtn(t('crewlook.message'),"clProfChat('"+esc(h)+"')",'primary');
  if(chat==='ask')return uiBtn(t('crew.chat.ask'),"chatAsk('"+esc(h)+"',this)",'primary');
  return'';
}
async function clFollow(h,el){
  try{
    const r=await uiBusy(el,function(){return api('follow',{method:'POST',body:{handle:h}})});
    CL_REL[h]=r.status; pvAgain(h); await safFeedAgain();
  }catch(e){toast(e.status===429?t('crew.find.many'):t('crew.err.other'),{kind:'warn'})}
}
/* Message: back to the thread when the profile was opened from it, otherwise the thread opens over the profile. */
function clProfChat(h){
  const under=NAV.length>1?NAV[NAV.length-2]:null;
  if(under&&under.screen==='chat'&&CHAT&&CHAT.handle===h){navBack();return}
  openChat(h,true);
}
/* A request to answer: the two answers under the name, never beside it. */
function clAsk(p){
  return'<div class="cl-person cl-req">'+clOpenBtn(p,avaFor(p.handle,clName(p),p.ava,'cl-ava')+clWho(p),'cl-pask')+clMore(p,false)+
    '<span class="cl-reqacts">'+uiBtn(t('crewlook.accept'),'respondFriend(\''+esc(p.handle)+'\',true)','primary sm')+
    uiBtn(t('crewlook.decline'),'respondFriend(\''+esc(p.handle)+'\',false)','sm')+'</span></div>';
}
function clSent(p){
  return'<div class="cl-person">'+clOpenBtn(p,avaFor(p.handle,clName(p),p.ava,'cl-ava')+clWho(p),'cl-pask')+
    '<span class="pill cl-wait">'+esc(t('crewlook.waiting'))+'</span></div>';
}
function clFriends(d){
  const fr=d.friends||[];
  const inc=fr.filter(function(f){return f.status==='pending'&&f.incoming});
  const out=fr.filter(function(f){return f.status==='pending'&&!f.incoming});
  const ok=fr.filter(function(f){return f.status==='accepted'});
  const me=(CL().user||{}).handle||'';
  clInvPrefetch();
  const blocks=[];
  blocks.push('<div class="k-group">'+uiList([
    uiRow({label:esc(t('crewlook.yourHandle')),raw:true,end:'<span class="cl-mine">@'+usr(me)+'</span>'}),
    uiRow({label:esc(t('profvis.title')),raw:true,pic:uiPic('eye'),onclick:"go('profVis')",chev:true,attr:'id="cl_profvis"'}),
    typeof famFriendsRow==='function'?famFriendsRow():'',   // the family page (ui/screen-family.js; Ivan, 28 Dec)
    uiRow({label:esc(t('crewlook.add')),raw:true,pic:uiPic('plus'),onclick:'clAddOpen()',chev:true}),
    uiRow({label:esc(t('crewlook.share')),raw:true,pic:uiPic('share'),onclick:'shareInvite()',chev:true})])+
    '<p class="cl-note">'+esc(t('crewlook.shareWhy'))+'</p></div>');
  /* people asking to follow (ui/screen-crew.js followAsks) */
  if(typeof followAsks==='function'&&followAsks(d))blocks.push(followAsks(d));
  /* people asking to write (ui/screen-crew.js chatAsks) */
  if(typeof chatAsks==='function'&&chatAsks(d))blocks.push(chatAsks(d));
  if(inc.length)blocks.push(clGroup(t('crewlook.incoming'),'<div class="k-list">'+inc.map(clAsk).join('')+'</div>'));
  /* friend competitions (ui/screen-compete.js; Ivan, 20 Dec) */
  if(ok.length)blocks.push(uiList([uiRow({label:esc(t('compete.open')),raw:true,sub:esc(t('compete.openSub')),pic:uiPic('star'),onclick:'cpOpen()',chev:true,cls:'cp-entry'})]));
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
    '<span class="cl-who"><span class="cl-top">'+proName(p.handle,'<b class="cl-nm">'+usr(clName(p))+'</b>')+'<span class="cl-at">'+esc(clWhenShort(x.last_at))+'</span></span>'+
    '<span class="cl-last">'+(x.last_body?usr(x.last_body):esc(t('crewlook.noMessage')))+'</span></span>'+
    (x.unread?'<span class="cl-unread">'+(+x.unread)+'</span>':'')+'</button>';
}
function clChats(d){
  const th=d.threads||[];
  const parts=[clSearchBar(),clStrip(th)];
  if(!th.length){clInvPrefetch();parts.push('<div class="empty"><b>'+esc(t('crewlook.noChats'))+'</b><p class="sm">'+esc(t('crewlook.noChatsHow'))+'</p>'+
    uiBtn(t('crewlook.invite'),'shareInvite()','primary')+'</div>')}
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
  let h='<div class="chatv cl-chat cl-clean '+chatBgClass(chatBg())+'" style="'+chatBgStyle(chatBg())+'" id="chatv"><div class="chathead cl-head">'+
    '<button class="chatback k-glass" aria-label="'+esc(t('crewlook.back'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait(t('crewlook.loading'))+'</div>';
  if(d===null)return h+'</div><p class="muted sm center cl-off">'+esc(t('crew.offline'))+'</p></div>';
  const w=d.with;
  h+=clOpenBtn(w,avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava cl-headava')+
    '<span class="grow chatwho">'+proName(w.handle,'<b>'+usr(clName(w))+'</b>')+'<span>@'+usr(w.handle)+'</span></span>','cl-headbtn grow')+
    '<button class="iconbtn plain" aria-label="'+esc(t('crewlook.bg'))+'" onclick="clBgSheet()">'+icon('image',22)+'</button>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(w.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  h+='<div class="thread" id="thread">'+clThread()+'</div>';
  if(typeof chatClosed==='function'&&chatClosed())return h+chatClosedNote()+'</div>';
  h+='<div class="cl-compose"><div id="clreply">'+clBarHtml()+'</div>'+
    '<div class="composer"><textarea id="msg_in" rows="1" maxlength="2000" aria-label="'+esc(t('a11y.message'))+'" '+
    'placeholder="'+esc(t('crewlook.write'))+'" oninput="chatGrow(this)" '+
    'onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();clSend()}">'+esc(CHAT.draft||'')+'</textarea>'+
    clSendBtn()+'</div></div></div>';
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
  const words=r.body==null?'<span class="cl-gone">'+esc(t('crewlook.msg.gone'))+'</span>':'<span>'+usr(String(r.body).slice(0,140))+'</span>';
  return'<span class="cl-quote"><b>'+usr(who)+'</b>'+words+'</span>';
}
/* Runs of one person's messages, from chatRuns (screen-crew.js), closed at a new day too. */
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
    if(first)h+='<div class="cl-run '+side+'">'+(side==='you'?clOpenBtn(w,avaFor(w.handle,clName(w),clAvaV(w.handle),'cl-ava'),'cl-runava'):'')+'<div class="cl-bubs">';
    const pos=first&&last?'solo':first?'top':last?'end':'mid';
    const st=i===lastMine?clStatus(m):null;
    const rx=clRxOf(m);
    h+='<div class="clb '+side+' '+pos+(m.share?' shr':'')+(last?' tail':'')+(m.pending?' pend':'')+(rx.length?' rx':'')+'" data-mid="'+esc(String(m.id))+'">'+
      clQuote(m)+(m.share?shareCard(m):'<span class="cl-txt">'+usr(m.body)+(m.edited_at?'<span class="cl-ed">'+esc(t('crewlook.msg.edited'))+'</span>':'')+'</span>')+clRxBadge(m,rx)+'</div>';
    if(last){
      if(m.pending)h+='<div class="cl-meta">'+uiWaitIn(t('crewlook.sending'))+'</div>';
      else h+='<div class="cl-meta">'+esc(clTime(m.at))+(st?' · '+esc(st.text):'')+'</div>';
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
  if(m&&CHAT.edit)clEditEnd();
  CHAT.reply=m?{id:m.id,body:m.body,mine:!!m.mine}:null;
  const box=document.getElementById('clreply'); if(box)box.innerHTML=tr(clBarHtml());
  const el=document.getElementById('msg_in'); if(m&&el)el.focus();
  if(m&&typeof haptic==='function')haptic('light');
}
/* Sending, as sendMsg does, with the reply it answers. The server keeps
   reply_to (worker/messages.js, 27 Dec); the quote kept for this visit only
   covers an answer from an older server that did not return it. */
const CLREPLIES=[];                      // {body, at, reply} sent this visit
async function clSend(){
  if(!CHAT)return;
  if(CHAT.edit)return clEditSave();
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
    if(box)box.innerHTML=tr(clBarHtml());
    chatRedraw();if(!safModErr(e))toast(e.message);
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
  /* No class for "following the finger": .sw is the settings switch (a 51x31
     pill, index.html), and on a bubble it squeezed the message into a column
     of letters the moment a swipe began (Ivan, 15 Dec). Inline, like the
     transform it goes with, it cannot meet another screen's rule. */
  s.b.style.transition='none';
  s.b.style.transform='translateX('+s.dx+'px)';
  s.b.classList.toggle('arm',s.dx>=CL_SWIPE);
}
function clSwipeEnd(e){
  const s=CLSW; if(!s||e.pointerId!==s.id)return;
  CLSW=null;
  s.b.style.transform='';s.b.style.transition='';s.b.classList.remove('arm');
  if(s.on&&s.dx>=CL_SWIPE)clReplyTo(s.b.getAttribute('data-mid'));
}
/* ---------- reactions (Ivan, 15 Dec: «реакції на повідомлення смайлами, як у
   iMessage»; the design approved: «всі дизайни круті») ----------
   Press and hold a message, or tap it twice: a bar of six quick emoji and +
   for more stands over it, the rest of the thread dimmed. One reaction per
   person: the same emoji again takes it back. The badge on the corner shows
   them; a tap on it lists who reacted, and one's own row takes it back.
   The server keeps the decision with its time (worker/reactions.js). */
const CL_RX=['❤️','👍','😂','💪','🔥','😮'];
const CL_RXMORE=['🙏','👏','🙌','🤝','😍','🥳','😎','🤯','😅','🤣','😢','😤','🤔','👀','💯','✅','⚡','💥','🏆','🥇','🎉','👌','🫡','🧠','💤','🥩','🍗','🥦','✌️','👎'];
const CL_HOLD=450;                       // ms a finger rests on a message before the bar opens
/* One's own choices on their way to the server, by message id: shown over
   whatever a live redraw brings until the server has answered, so a reaction
   never blinks out because a thread fetched a moment before it arrived. */
const CLRXP={};
function clRxOf(m){
  let a=((m&&m.reactions)||[]).filter(function(x){return x&&x.emoji});
  const p=m&&CLRXP[String(m.id)];
  if(p){a=a.filter(function(x){return!x.mine});if(p.emoji)a=a.concat([{handle:p.handle,emoji:p.emoji,at:p.at,mine:true}])}
  return a;
}
function clRxBadge(m,rx){
  if(!rx.length)return'';
  const kinds=[]; rx.forEach(function(x){if(kinds.indexOf(x.emoji)<0)kinds.push(x.emoji)});
  const mine=rx.some(function(x){return x.mine});
  return'<button type="button" class="cl-rxb'+(mine?' mine':'')+'" aria-label="'+esc(t('crewlook.rx.count',{n:rx.length})+' '+kinds.join(' '))+'" '+
    'onclick="clRxWho(\''+esc(String(m.id))+'\')"><span class="cl-rxpill">'+esc(kinds.slice(0,3).join(''))+
    (rx.length>1?'<b>'+rx.length+'</b>':'')+'</span></button>';
}
function clMsg(id){return(((CHAT||{}).data||{}).messages||[]).find(function(x){return String(x.id)===String(id)})||null}
/* The bar over the message held. A layer of the conversation, not a sheet: the
   message stays where it is, lifted above the dimmed thread. */
function clRxOpen(id){
  const m=clMsg(id), b=document.querySelector('#thread .clb[data-mid="'+String(id).replace(/"/g,'')+'"]'), v=document.getElementById('chatv');
  if(!m||!b||!v||SHEET)return;
  clRxClose();
  const r=b.getBoundingClientRect(), vr=v.getBoundingClientRect();
  const mine=(clRxOf(m).find(function(x){return x.mine})||{}).emoji||'';
  /* The message, the emoji over it and what can be done with it under it, all
     on screen: like iOS, the message moves up or down to make room (CL_BARH, CL_ACTH). */
  const acts=clActs(m), aH=acts.n*CL_ACTH+8, room=vr.height-CL_BARH-aH-40;
  const side=m.mine?'right:'+Math.round(Math.max(8,vr.right-r.right))+'px':'left:'+Math.round(Math.max(8,r.left-vr.left-8))+'px';
  const lift=b.cloneNode(true); lift.classList.remove('sw','arm','rxheld'); lift.style.transform='';
  const btns=CL_RX.map(function(e){return'<button type="button" class="cl-rxe'+(e===mine?' on':'')+'" aria-pressed="'+(e===mine)+'" aria-label="'+esc(t('crewlook.rx.give',{e:e}))+'" onclick="clReact(\''+esc(String(id))+'\',\''+e+'\')">'+e+'</button>'}).join('');
  v.insertAdjacentHTML('beforeend','<div class="cl-rx" id="clrx"><button type="button" class="cl-rxdim" aria-label="'+esc(t('crewlook.rx.close'))+'" onclick="clRxClose()"></button>'+
    '<div class="cl-rxlift '+(m.mine?'me':'you')+'" style="left:'+Math.floor(r.left-vr.left)+'px;width:'+Math.ceil(r.width+1)+'px;max-height:'+Math.round(room)+'px"></div>'+
    '<div class="cl-rxbar" role="group" aria-label="'+esc(t('crewlook.rx.title'))+'" style="'+side+'">'+btns+
    '<button type="button" class="cl-rxe cl-rxmore" aria-label="'+esc(t('crewlook.rx.more'))+'" onclick="clRxMore(\''+esc(String(id))+'\')">'+icon('plus',20)+'</button></div>'+
    '<div class="cl-menu" role="menu" aria-label="'+esc(t('crewlook.msg.menu'))+'" style="'+side+'">'+acts.html+'</div></div>');
  const lw=document.querySelector('#clrx .cl-rxlift'); lw.appendChild(lift);
  /* the copy as it stands, then the three placed around it */
  const hb=Math.min(lw.getBoundingClientRect().height,room);
  let top=r.top-vr.top;
  top=Math.max(top,CL_BARH+16);
  top=Math.min(top,vr.height-aH-hb-16);
  lw.style.top=Math.round(top)+'px';
  document.querySelector('#clrx .cl-rxbar').style.top=Math.round(top-CL_BARH)+'px';
  document.querySelector('#clrx .cl-menu').style.top=Math.round(top+hb+8)+'px';
  b.classList.add('rxheld');                       // the lifted copy stands in its place
  /* never past the screen's edge: the bar and the menu slide in from the side they would leave */
  document.querySelectorAll('#clrx .cl-rxbar,#clrx .cl-menu').forEach(function(bar){
    const br=bar.getBoundingClientRect();
    if(br.right>vr.right-8){bar.style.left='';bar.style.right='8px'}
    else if(br.left<vr.left+8){bar.style.right='';bar.style.left='8px'}
  });
  if(typeof haptic==='function')haptic('light');
}
function clRxClose(){
  const x=document.getElementById('clrx');if(x)x.remove();
  document.querySelectorAll('#thread .clb.rxheld').forEach(function(b){b.classList.remove('rxheld')});
}
/* + : more emoji, a short choice with no typing, so a sheet (the bar closes first: one popup at a time). */
function clRxMore(id){
  clRxClose();
  sheet('<div class="cl-rxsheet">'+uiStack('<h3>'+esc(t('crewlook.rx.title'))+'</h3>',
    '<div class="cl-rxgrid">'+CL_RX.concat(CL_RXMORE).map(function(e){
      return'<button type="button" class="cl-rxe" aria-label="'+esc(t('crewlook.rx.give',{e:e}))+'" onclick="closeSheet();clReact(\''+esc(String(id))+'\',\''+e+'\')">'+e+'</button>'}).join('')+'</div>')+'</div>');
}
/* Choose, change or take back (the same emoji again): shown at once, sent with
   the moment it was chosen, put back as it was if the server says no. */
async function clReact(id,e){
  clRxClose();
  const m=clMsg(id); if(!m||!CHAT)return;
  const me=(CL().user||{}).handle||'', key=String(m.id), h=CHAT.handle;
  const cur=(clRxOf(m).find(function(x){return x.mine})||{}).emoji||'';
  const p={handle:me,emoji:cur===e?'':e,at:Date.now()};
  CLRXP[key]=p;
  clRxDraw();
  if(typeof haptic==='function')haptic('light');
  let ok=true;
  try{await api('messages/react',{method:'POST',body:{id:m.id,emoji:p.emoji,at:p.at}})}catch(err){ok=false}
  if(CLRXP[key]!==p)return;                       // chosen again meanwhile: that answer decides
  if(ok){try{const fresh=await api('messages?with='+encodeURIComponent(h));if(CHAT&&CHAT.handle===h)CHAT.data=fresh}catch(err){}}
  if(CLRXP[key]!==p)return;
  delete CLRXP[key];
  if(CHAT&&CHAT.handle===h)clRxDraw();
  if(!ok)toast(t('crewlook.rx.failed'),{kind:'warn'});
}
/* ---------- what can be done with a message (Ivan, 27 Dec: «Виправляй все, що
   виглядає на ок, а працює на ок», of reply, edit and delete) ----------
   Under the held message, like iOS: Reply and Copy for any message; Edit and
   Delete for one's own within CL_EDIT of sending (Ivan, 27 Dec: an hour, then
   it stays), Delete for both sides only, after a question. The server holds the same rules (worker/messages.js). */
const CL_EDIT=60*60*1000;                // one's own message can be changed or deleted this long (worker/messages.js EDIT_WINDOW)
const CL_BARH=60, CL_ACTH=44;            // px: the emoji bar with its gap, one row of the menu
function clCanDel(m){return!!(m&&m.mine&&!m.pending&&Date.now()-m.at<CL_EDIT)}
function clCanEdit(m){return clCanDel(m)&&!m.share}
function clActs(m){
  const id=esc(String(m.id)), rows=[];
  const row=function(ic,label,fn,cls){rows.push('<button type="button" role="menuitem" class="cl-mi'+(cls?' '+cls:'')+'" onclick="'+fn+'">'+
    '<span class="grow">'+esc(t(label))+'</span>'+icon(ic,20)+'</button>')};
  if(typeof chatClosed!=='function'||!chatClosed())row('undo','crewlook.msg.reply',"clRxClose();clReplyTo('"+id+"')");
  if(!m.share&&m.body)row('copy','crewlook.msg.copy',"clCopy('"+id+"')");
  if(clCanEdit(m)&&(typeof chatClosed!=='function'||!chatClosed()))row('edit','crewlook.msg.edit',"clEditStart('"+id+"')");
  if(clCanDel(m))row('trash','crewlook.msg.del',"clDelAsk('"+id+"')",'bad');
  return{n:rows.length,html:rows.join('')};
}
async function clCopy(id){
  const m=clMsg(id); clRxClose(); if(!m)return;
  try{await navigator.clipboard.writeText(String(m.body||''));toast(t('crewlook.msg.copied'),{kind:'ok'});if(typeof haptic==='function')haptic('light')}
  catch(e){toast(t('crewlook.msg.copyNo'),{kind:'warn'})}
}
/* Editing: the words go back into the field, a bar over it says so, and the
   send button becomes a tick. Unchanged words just close it. */
function clEditStart(id){
  const m=clMsg(id); clRxClose();
  if(!CHAT||!clCanEdit(m))return;
  CHAT.reply=null;
  CHAT.edit={id:m.id,body:m.body,was:CHAT.draft||''};
  const el=document.getElementById('msg_in');
  if(el){el.value=m.body;chatGrow(el);el.focus();try{el.setSelectionRange(el.value.length,el.value.length)}catch(e){}}
  else CHAT.draft=m.body;
  clComposeDraw();
  if(typeof haptic==='function')haptic('light');
}
/* Leaving the edit puts back what was being typed before it. */
function clEditEnd(){
  if(!CHAT||!CHAT.edit)return;
  const was=CHAT.edit.was||''; CHAT.edit=null;
  const el=document.getElementById('msg_in'); if(el){el.value=was;chatGrow(el)}else CHAT.draft=was;
  clComposeDraw();
}
function clComposeDraw(){
  const box=document.getElementById('clreply'); if(box)box.innerHTML=tr(clBarHtml());
  const b=document.querySelector('#chatv .composer .send'); if(b)b.outerHTML=clSendBtn();
}
function clBarHtml(){return CHAT&&CHAT.edit?clEditBar():clReplyBar()}
function clEditBar(){
  const e=CHAT.edit;
  return'<div class="cl-replybar"><span class="cl-quote"><b>'+esc(t('crewlook.msg.editing'))+'</b><span>'+usr(String(e.body).slice(0,140))+'</span></span>'+
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t('crewlook.msg.editCancel'))+'" onclick="clEditEnd()">'+icon('close',18)+'</button></div>';
}
function clSendBtn(){
  const ed=!!(CHAT&&CHAT.edit);
  return'<button class="btn primary send" aria-label="'+esc(t(ed?'crewlook.msg.save':'crewlook.send'))+'" onpointerdown="event.preventDefault()" onclick="clSend()">'+icon(ed?'check':'send',18)+'</button>';
}
/* Shown at once, sent, and put back as it was if the server says no. */
async function clEditSave(){
  const e=CHAT&&CHAT.edit; if(!e)return;
  const el=document.getElementById('msg_in'), body=((el&&el.value)||'').trim();
  const m=clMsg(e.id);
  if(!body||!m||body===String(m.body).trim()){clEditEnd();return}
  const old={body:m.body,edited_at:m.edited_at}, h=CHAT.handle;
  m.body=body;m.edited_at=Date.now();
  CHAT.edit=null;CHAT.draft=e.was||'';if(el){el.value=CHAT.draft;chatGrow(el)}
  clComposeDraw();clRxDraw();
  try{
    await api('messages/edit',{method:'POST',body:{id:m.id,body:body}});
    const fresh=await api('messages?with='+encodeURIComponent(h));
    if(CHAT&&CHAT.handle===h){CHAT.data=fresh;clRxDraw()}
  }catch(err){
    m.body=old.body;m.edited_at=old.edited_at;
    if(CHAT&&CHAT.handle===h)clRxDraw();
    if(!safModErr(err))toast(t(err&&err.code==='msg.late'?'crewlook.msg.late':'crewlook.msg.editNo'),{kind:'warn'});
  }
}
/* Delete asks first (CLAUDE.md: always), and says it goes for both. */
function clDelAsk(id){
  const m=clMsg(id); clRxClose(); if(!clCanDel(m))return;
  const w=((CHAT||{}).data||{}).with||{};
  confirmSheet(t('crewlook.msg.delQ'),t('crewlook.msg.delWhat',{name:clName(w)}),t('crewlook.msg.del'),function(){clDelete(id)});
}
async function clDelete(id){
  const m=clMsg(id); if(!m||!CHAT)return;
  const h=CHAT.handle, d=CHAT.data, at=(d.messages||[]).indexOf(m);
  d.messages=(d.messages||[]).filter(function(x){return x!==m});
  if(CHAT.reply&&String(CHAT.reply.id)===String(id)){CHAT.reply=null;clComposeDraw()}
  if(CHAT.edit&&String(CHAT.edit.id)===String(id))clEditEnd();
  clRxDraw();
  if(typeof haptic==='function')haptic('light');
  try{
    await api('messages/delete',{method:'POST',body:{id:m.id}});
    const fresh=await api('messages?with='+encodeURIComponent(h));
    if(CHAT&&CHAT.handle===h){CHAT.data=fresh;clRxDraw()}
  }catch(err){
    if(CHAT&&CHAT.handle===h&&CHAT.data===d&&err&&err.code!=='msg.gone'){d.messages.splice(Math.max(0,at),0,m);clRxDraw()}
    if(!err||err.code!=='msg.gone')toast(t(err&&err.code==='msg.late'?'crewlook.msg.late':'crewlook.msg.delNo'),{kind:'warn'});
  }
}
function clRxDraw(){const th=document.getElementById('thread'),y=th?th.scrollTop:0;chatRedraw();if(th)th.scrollTop=y}
/* Who reacted: a short list, so a sheet. One's own row takes it back. */
function clRxWho(id){
  const m=clMsg(id); if(!m)return;
  clRxClose();
  const w=((CHAT||{}).data||{}).with||{}, me=CL().user||{};
  const rows=clRxOf(m).map(function(x){
    const p=x.mine?{handle:me.handle,name:me.name||me.handle}:{handle:x.handle,name:clName(w.handle===x.handle?w:{handle:x.handle})};
    return uiRow({label:x.mine?esc(t('crewlook.you')):usr(p.name),raw:true,sub:x.mine?esc(t('crewlook.rx.tapRemove')):'',pic:avaFor(p.handle,p.name,x.mine?0:clAvaV(x.handle),'cl-ava cl-rxava'),
      end:'<span class="cl-rxone" aria-hidden="true">'+esc(x.emoji)+'</span>',
      onclick:x.mine?"closeSheet();clReact('"+esc(String(m.id))+"','"+x.emoji+"')":null});
  });
  sheet('<div class="cl-rxsheet">'+uiStack('<h3>'+esc(t('crewlook.rx.title'))+'</h3>',uiList(rows),uiBtn(t('crewlook.bgDone'),'closeSheet()'))+'</div>');
}
/* Press and hold: the bar opens once the finger has rested CL_HOLD without moving. */
let CLHOLD=null;
function clHoldStart(e){
  const b=e.target&&e.target.closest&&e.target.closest('#thread .clb');
  if(!b||b.classList.contains('pend')||(e.target.closest&&e.target.closest('.cl-rxb')))return;
  clHoldEnd();
  CLHOLD={x:e.clientX,y:e.clientY,id:e.pointerId,t:setTimeout(function(){
    const mid=b.getAttribute('data-mid'); CLHOLD=null; CLSW=null;
    b.style.transform='';b.classList.remove('arm','sw');
    clRxOpen(mid);
  },CL_HOLD)};
}
function clHoldMove(e){const h=CLHOLD;if(h&&e.pointerId===h.id&&Math.hypot(e.clientX-h.x,e.clientY-h.y)>8)clHoldEnd()}
function clHoldEnd(){if(CLHOLD){clearTimeout(CLHOLD.t);CLHOLD=null}}
function clDouble(e){
  const b=e.target&&e.target.closest&&e.target.closest('#thread .clb');
  if(!b||b.classList.contains('pend')||(e.target.closest&&e.target.closest('.cl-rxb')))return;
  clRxOpen(b.getAttribute('data-mid'));
}
/* What a redraw of the open thread must notice: a new message, or a reaction given, changed or taken back. */
function chatSig(d){
  return((d&&d.messages)||[]).map(function(m){return m.id+':'+(m.edited_at||'')+':'+clRxOf(m).map(function(x){return x.handle+x.emoji}).join(',')}).join('|');
}
if(typeof document!=='undefined'){
  document.addEventListener('pointerdown',clHoldStart,{passive:true});
  document.addEventListener('pointermove',clHoldMove,{passive:true});
  document.addEventListener('pointerup',clHoldEnd,{passive:true});
  document.addEventListener('pointercancel',clHoldEnd,{passive:true});
  document.addEventListener('dblclick',clDouble);
  document.addEventListener('pointerdown',clSwipeStart,{passive:true});
  document.addEventListener('pointermove',clSwipeMove,{passive:true});
  document.addEventListener('pointerup',clSwipeEnd,{passive:true});
  document.addEventListener('pointercancel',clSwipeEnd,{passive:true});
}

/* ---------- the background: a short choice, so a sheet ----------
   The sheet leaves the conversation above it clear and in focus (index.html, .cl-bgsheet): a tap changes the
   background behind it at once, and «Put it back» returns the one it opened with. */
let CLBG_WAS=null;
/* Two lines of this very conversation, the last of each side, or an example where there are none yet. */
function clBgSay(mine){
  const m=((CHAT&&CHAT.data&&CHAT.data.messages)||[]).filter(function(x){return!!x.mine===mine&&!x.share&&x.body}).pop();
  return m?usr(String(m.body).slice(0,60)):esc(t(mine?'crewlook.bg.sayMe':'crewlook.bg.sayYou'));
}
function clBgHtml(){
  const cur=chatBg(), say='<span class="cl-bgsay you">'+clBgSay(false)+'</span><span class="cl-bgsay me">'+clBgSay(true)+'</span>';
  return'<div class="cl-bgsheet">'+uiStack('<h3>'+esc(t('crewlook.bg'))+'</h3>',
    uiSeg({id:'chatbg',label:t('crewlook.bg'),cur:chatBgOf(cur).in,act:'clBgGo({v})',items:CHATBG_IN.map(function(g){return[g[0],t(g[1])]})}),
    '<div class="cl-bgs hstrip" onscroll="clBgSeen(this)">'+CHATBGS.map(function(b){
      const on=b.id===cur;
      return'<button type="button" class="cl-bgopt'+(on?' on':'')+'" data-bg="'+b.id+'" data-in="'+b.in+'" aria-label="'+esc(t(b.name))+'" aria-pressed="'+on+'" onclick="clBgSet(\''+b.id+'\')">'+
        '<span class="cl-sw '+chatBgClass(b.id)+'" style="'+chatBgStyle(b.id,true)+'" aria-hidden="true">'+say+'<span class="cl-bgtick">'+icon('check',16)+'</span></span>'+
        '<span class="cl-bgname" aria-hidden="true">'+esc(t(b.name))+'</span></button>';
    }).join('')+'</div>',
    '<div class="cl-bgend">'+uiBtn(t('crewlook.bgBack'),'clBgSet(CLBG_WAS)','',CLBG_WAS===cur?' hidden':'')+uiBtn(t('crewlook.bgDone'),'closeSheet()','primary')+'</div>')+'</div>';
}
function clBgSheet(){
  CLBG_WAS=chatBg();sheet(clBgHtml());
  const on=document.querySelector('.cl-bgopt.on'), row=on&&on.parentNode;
  if(row)row.scrollLeft=on.offsetLeft-(row.clientWidth-on.offsetWidth)/2;
}
/* The groups stand in one row: a tap on a group's name brings its first one to the edge, and the switch follows the
   finger that slides the row. */
let CLBG_GO=0;
function clBgGo(g){
  const row=document.querySelector('.cl-bgs'), o=row&&row.querySelector('[data-in="'+g+'"]'); if(!o)return;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  CLBG_GO=Date.now()+(calm?0:600);clBgMark(g);
  row.scrollTo({left:o.offsetLeft-row.querySelector('.cl-bgopt').offsetLeft,behavior:calm?'auto':'smooth'});
}
function clBgSeen(row){
  if(Date.now()<CLBG_GO)return;                        // on its way to the group that was tapped
  const mid=row.scrollLeft+row.clientWidth/2, all=Array.from(row.querySelectorAll('.cl-bgopt'));
  const o=all.filter(function(x){return x.offsetLeft<=mid}).pop()||all[0];
  if(o)clBgMark(o.dataset.in);
}
function clBgMark(g){
  const r=document.querySelector('#seg-chatbg .k-segrow'); if(!r||r.dataset.cur===g)return;
  r.dataset.cur=g;
  r.querySelectorAll('[role=tab]').forEach(function(b){const on=b.dataset.v===g;b.setAttribute('aria-selected',on);if(on)r.querySelector('.k-segpill').style.gridColumn=b.style.gridColumn});
}
/* The sheet is not drawn again: the row stays where the finger left it and no picture blinks. */
function clBgSet(k){
  const b=chatBgOf(k); if(!b)return;
  viewSet('chat.bg',k);
  const v=document.getElementById('chatv');
  if(v){v.className=v.className.replace(/\bclbg-[a-z]+/,chatBgClass(k));v.style.cssText=v.style.cssText.replace(/--c[bp]-[a-z]+:[^;]*;?/g,'')+';'+chatBgStyle(k)}
  document.querySelectorAll('.cl-bgopt').forEach(function(o){const on=o.dataset.bg===k;o.classList.toggle('on',on);o.setAttribute('aria-pressed',on)});
  const back=document.querySelector('.cl-bgend .k-btn'); if(back)back.hidden=k===CLBG_WAS;
  if(SHEET&&document.querySelector('.cl-bgsheet'))SHEET=clBgHtml();
  /* the other theme's picture too, so the phone has both when the theme turns with no signal */
  if(b.pic){const w=matchMedia('(min-width:768px)').matches?'-w':'';['d','l'].forEach(function(t){new Image().src='/img/chatbg/'+b.pic+'-'+t+w+'.webp';if(b.over)new Image().src='/img/chatbg/'+b.over+'-'+t+'.svg'})}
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
  return'<div class="k-list"><div class="cl-person">'+clOpenBtn(u,avaFor(u.handle,clName(u),u.ava||0,'cl-ava')+clWho(u),'cl-popen')+
    '<span class="cl-acts">'+clRelBtn(u)+safMenu({handle:u.handle,name:clName(u),kind:'user',friend:u.relation==='friends'},{cls:'cl-more'})+'</span></div></div>';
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
    return uiList([uiRow({label:esc(t('crewlook.invite')),raw:true,sub:esc(t('crewlook.inviteSub')),pic:uiPic('share'),onclick:'bringOpen()',chev:true,cls:'cl-invrow'})]);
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

/* The search on Find athletes (ui/screen-crew.js viewAthletes), here because
   screen-search.js loads after screen-crew.js: the shared full-screen search, an exact nickname
   (the server finds nobody by a few letters, worker/invite.js). */
function findFound(u){
  return'<div class="k-list fa-list">'+findRow(Object.assign({},u,{rel:u.follow||'none',why:null}))+'</div>';
}
searchDef('athletes',{
  get placeholder(){return t('crew.find.search')},
  label:function(){return t('crew.find.search')},
  body:function(q){
    const h=String(q||'').trim().replace(/^@/,'').toLowerCase();
    return h.length<2?'<p class="cl-quiet">'+esc(t('crewlook.nickHow'))+'</p>':'<p class="cl-quiet">'+uiWaitIn(t('crewlook.looking'))+'</p>';
  },
  live:async function(q,show){
    const st=document.getElementById('sstat'); if(st)st.innerHTML='';
    const h=String(q||'').trim().replace(/^@/,'').toLowerCase();
    if(!/^[a-z0-9_.-]{2,32}$/.test(h))return;
    const put=function(html){const loc=document.getElementById('slocal');if(loc)loc.innerHTML='';show(html)};
    let r=null; try{r=await api('users/lookup?handle='+encodeURIComponent(h))}catch(e){put('<p class="cl-quiet">'+esc(t('crew.err.other'))+'</p>');return}
    const u=r&&r.user;
    if(!u){put('<p class="cl-quiet">'+esc(t('crewlook.nobody',{h:h}))+'</p>');return}
    CL_LOOK[u.handle]=u; put(findFound(u));
  }
});

/* ---------- the invite link; its page with the QR code is ui/screen-bring.js ---------- */
/* The person's own link stays on this phone (Ivan, 23 Dec), so the code opens without a connection. It is kept beside the
   session, never synced, and under whose it is: another account signed into here never shows it, and a reply that
   lands after the account changed is dropped. The server is still asked on every opening: the link may have been
   replaced from another device. */
let CLINVWANT=false;
function clInvWho(){const u=CL().user||{};return String(u.id!=null?u.id:u.handle||'')}
function clInvKept(){const k=CL().inv;return k&&k.tok&&k.who&&k.who===clInvWho()?k.tok:null}
function clInvKeep(tok,who){
  if(!tok||!who||who!==clInvWho())return;
  const k=CL().inv; if(!(k&&k.tok===tok&&k.who===who)){CL().inv={who:who,tok:tok};save()}
}
async function clInvToken(){
  const who=clInvWho();
  try{clInvKeep((await api('invite/link')).token,who)}catch(e){}
  return who===clInvWho()?clInvKept():null;
}
/* Fetched when a screen with "Share your link" is drawn, so the tap itself has it. */
function clInvPrefetch(){
  if(clInvKept()||CLINVWANT||!signedIn())return;
  CLINVWANT=true;
  clInvToken().then(function(){CLINVWANT=false});
}
const clInvUrl=function(tok){return location.origin+'/?inv='+tok};

/* ---------- a link that invites: ?add=<nickname> or ?inv=<token>, or shows a program: ?prog=<token> ----------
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
function invShown(){return!!invPending()}      // said yes to and still signed out: the sign-in screen (gateOn, ui/screen-signin.js)
function invFromUrl(){
  /* The token kept by yesterday's version, moved once to where it lives now. */
  if(ST.settings&&ST.settings.invTok){if(!ST.invite)ST.invite={k:'inv',v:ST.settings.invTok,at:stampAt(),go:false};ST.settings.invTok='';save()}
  const q=new URLSearchParams(location.search||''), add=q.get('add'), inv=q.get('inv'), prog=q.get('prog');
  if(add==null&&inv==null&&prog==null)return;
  q.delete('add');q.delete('inv');q.delete('prog');
  const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(inv!=null||prog!=null){
    const v=prog!=null?prog:inv;
    if(!/^[0-9a-f]{32}$/.test(v)){toast(t(prog!=null?'progshare.gone':'crewlook.invBroken'),{kind:'warn'});return}
    ST.invite={k:prog!=null?'prog':'inv',v:v,at:stampAt(),go:false};
  }else{
    const h=String(add).trim().replace(/^@/,'').toLowerCase();
    if(!INV_HANDLE.test(h)){toast(t('crewlook.invBroken'),{kind:'warn'});return}
    ST.invite={k:'add',v:h,at:stampAt(),go:false};
  }
  INVWHO=null;save();
}
/* The link again, for "open it in Safari". */
function invUrl(p){return location.origin+'/?'+(p.k==='add'?'add=':p.k+'=')+encodeURIComponent(p.v)}
/* Telegram, Instagram, Facebook and friends open links in a browser of their
   own, with storage of their own: the account from Safari is not there. */
function invInApp(){
  if(storeApp())return false;      // our own store app is a web view too
  const ua=navigator.userAgent||'';
  return!!(window.TelegramWebviewProxy||window.TelegramWebview)||/Telegram|Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|; wv\)/i.test(ua);
}
/* Whose link it is. A nickname needs no question (it is in the link); a token
   is asked once per visit, without an account (invite/who).
   A question that failed for a reason other than "no such link" (no
   connection, a server error) is asked again, up to INV_TRIES times
   INV_RETRY apart: it used to be kept for the whole visit, and one failed
   answer left the invitation nameless — "someone invited you" — until the
   app was opened again (crew-invite.test.js, CI 15 Dec). An answer that
   arrives for a link no longer on screen (dropped, or replaced by another)
   is thrown away rather than written over the current one. */
const INV_RETRY=2500, INV_TRIES=3;
function invWho(p){
  if(p.k==='add')return{who:{handle:p.v,name:p.v},gone:false};
  const had=INVWHO&&INVWHO.v===p.v?INVWHO:null;
  if(had&&!(had.err&&had.tries<INV_TRIES&&Date.now()-had.at>=INV_RETRY))return had;
  const v=p.v, tries=(had&&had.tries||0)+1;
  INVWHO={v:v,who:had&&had.who||null,gone:false,load:true,tries:tries};
  const mine=function(){return INVWHO&&INVWHO.v===v};
  api('invite/who?token='+v).then(function(r){if(mine())INVWHO={v:v,who:r,gone:false}},function(e){
    if(!mine())return;
    const gone=!!(e&&(e.status===404||e.status===400));
    /* No connection: the landing stays generic for now and the link is kept. */
    INVWHO={v:v,who:null,gone:gone,err:!gone,tries:tries,at:Date.now()};
    if(!gone&&tries<INV_TRIES)setTimeout(function(){if(mine()&&invPending())renderBg()},INV_RETRY);
  }).then(function(){renderBg()});
  return INVWHO;
}
function viewInvite(){
  const p=invPending();
  if(p.k==='prog')return viewShareLand(p);         // ui/program-send.js
  const w=invWho(p), me=signedIn();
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
  if(p.k==='prog'){if(p.go){p.go=false;save()}return}   // a program is only shown; adding it is a tap of its own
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
