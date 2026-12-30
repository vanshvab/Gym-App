/* OVERHUMAN — the crew: feed, comments, friends, invite links, reporting and
   blocking, messages and joint sessions. Every request goes through api()
   (data/api.js). Moved out of data/api.js (audit D1).
*/

/* ============================================================
   SCREEN: crew
   ============================================================ */
let CREWDATA={}, CREWBUSY={}, CREWERR={}, CHAT=null;
/* Which of Feed / Chats / Friends / Together is open: a view choice, kept
   through viewOf / viewSet (core/view.js) so it is still the one open after
   iOS stops the app in the background (CLAUDE.md, State). Read with crewTab(),
   kept with crewSet() — setCrew() keeps it and opens it. */
const CREW_TABS=['feed','chats','friends','invites'];
function crewTab(){const v=viewOf('crew.tab','feed');return CREW_TABS.indexOf(v)>=0?v:'feed'}
function crewSet(k){return viewSet('crew.tab',CREW_TABS.indexOf(k)>=0?k:'feed')}
function viewCrew(){
  if(!signedIn())return'<div class="empty crewin"><b>'+esc(t('crew.needAccount'))+'</b>'+
    '<p class="sm">'+esc(t('crew.needAccountWhy'))+'</p>'+
    '<button class="btn primary" onclick="authSheet()">'+esc(t('crew.signIn'))+'</button></div>';
  const tab=crewTab();
  let h=crewSeg();
  h+=pushNudge();
  const d=CREWDATA[tab];
  if(d===undefined){
    if(!CREWBUSY[tab]){CREWBUSY[tab]=1;setTimeout(loadCrew,0)}
    return h+uiSkel(4);
  }
  /* Design audit V10: the reason, and a way to try again without leaving. */
  /* Ivan, 15 Dec, wifi on: «Чому я не бачу тренувань людей?» — every failure
     here said "No connection". Only a request that never reached the server
     says so; a server that answered with an error says what api() made of it
     (data/api.js: the server's problem, too slow, or its own refusal). */
  if(d===null){
    const e=CREWERR[tab]||{}, net=e.code==='offline'||(e.code==='unreachable'&&!e.status);
    return h+'<div class="empty crewoff" data-why="'+(net?'net':'server')+'"><p class="sm">'+
      esc(net?t('crew.offline'):(e.message||t('net.server')))+'</p>'+uiBtn(t('crew.retry'),'setCrew(crewTab())','primary')+'</div>';
  }
  /* The Clean look (ui/crew-look.js, Ivan 13 Dec). Feed and Together keep their content inside the
     look's root (its 44 px taps). */
  const wrap=function(x){return '<div class="cl-root cl-clean">'+x+'</div>'};
  /* The Feed: the server's copy of who sees your workouts kept in step, and the
     question asked the first time it opens (visFirstAsk, below). */
  if(tab==='feed'){visPush();visFirstAsk();return h+wrap(renderFeed(d))}
  if(tab==='friends')return h+clFriends(d);
  if(tab==='invites')return h+wrap(renderInvites(d));
  return h+clChats(d);
}
/* Feed / Chats / Friends / Together stays at the top while the list scrolls
   (Ivan, 21 Dec: «Оцей блок має закріплюватись при скролі»): the kit's pinned
   mode switch, the one Sport and Food use (uiScope; segDock docks it into the
   app bar), so it looks and moves as theirs do. Its tap is setCrew, as before.
   Each tab keeps its badge (pulse-ui.js), set after its name; .crewseg stays
   the switch's name for the tests and the probes. */
function crewSeg(){
  const tabs=[['feed','crew.tab.feed'],['chats','crew.tab.chats'],['friends','crew.tab.friends'],['invites','crew.tab.invites']];
  let h=uiScope({key:'crew.tab',id:'crew',items:tabs.map(function(x){return[x[0],t(x[1])]}),cur:crewTab(),label:t('crew.tabs'),act:'setCrew({v})'});
  h=h.replace('class="k-seg ','class="k-seg crewseg ');
  tabs.forEach(function(x){const b=badge(pulseOf(x[0]));
    if(b)h=h.replace('<span class="k-slb">'+esc(t(x[1]))+'</span></button>','<span class="k-slb">'+esc(t(x[1]))+'</span>'+b+'</button>')});
  return h;
}
function setCrew(k){k=crewSet(k);CREWDATA[k]=undefined;delete CREWBUSY[k];CHAT=null;if(k==='feed'&&!FIND.busy)FIND.data=undefined;render()}
/* Beside the title on the Feed: Find athletes (the person with a plus). */
function crewHeadRight(){
  if(!signedIn()||crewTab()!=='feed')return'';
  return'<button type="button" class="iconbtn fa-head" aria-label="'+esc(t('crew.find.title'))+'" onclick="findOpen()">'+icon('userPlus',22)+'</button>';
}
async function loadCrew(){
  const k=crewTab();
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{CREWDATA[k]=await api(route);CREWERR[k]=null;frKeep()}catch(e){CREWDATA[k]=null;CREWERR[k]=e}
  delete CREWBUSY[k];
  if(crewTab()===k)renderBg();
  if(CREWDATA[k])safNoticeCheck();
}

/* ---------- feed ----------
   A post as Hevy draws one (Ivan, 15 Dec: «Ці ок»; his screenshot of the old
   card: a big «you» pill, the programme as a huge pill, the movements as a
   run-on paragraph). Who and when, the title with its records, three numbers
   with their names over them, the first three movements as the mannequin with
   «5 сетів · Name», how many more, and the likes and comments in words beside
   the icons. The programme is a quiet line under the title. */
const FEED_EX=3;                          // movements drawn on a card; the rest are counted
function renderFeed(d){
  const f=d.feed||[];
  const strip=findStrip();
  if(!f.length)return strip+'<div class="empty"><b>'+esc(t('crew.feedEmpty'))+'</b>'+
    '<p class="sm">'+esc(t('crew.feedEmptyHow'))+'</p></div>';
  return'<div class="feed">'+strip+f.map(feedCard).join('')+'</div>';
}
/* "5h ago" while it is the day it was trained, then "Yesterday", then the date. */
function feedWhen(w){
  const at=+w.at||0, day=at?new Date(at):null;
  const same=day&&iso(day)===w.date;
  if(same){
    const s=Math.max(0,(Date.now()-at)/1000);
    if(s<90)return t('crew.ago.now');
    if(s<3600)return t('crew.ago.min',{n:Math.round(s/60)});
    if(s<86400)return t('crew.ago.h',{n:Math.floor(s/3600)});
  }
  if(w.date===addDays(today(),-1))return t('crew.ago.yday');
  return fmtD(w.date);
}
function feedDur(min){
  const m=Math.max(0,Math.round(+min||0));
  return m<60?t('crew.min',{n:m}):t('crew.hm',{h:Math.floor(m/60),m:m%60});
}
/* The poster's movement, read by the reader: the catalogue's own entry when the
   post carries its id (or names it exactly), so it is drawn as the mannequin and
   named in the reader's language; the name as it was sent otherwise. */
function feedEx(x){
  const id=x&&x.id, byId=id&&typeof exById==='function'?exById(id):null;
  const e=byId||(x&&x.name?CAT.find(function(c){return c.name===x.name||(hasOwn(EXN,c.id)&&EXN[c.id][0]===x.name)}):null);
  return{e:e,name:e?esc(exNameIn(e)):usr(x&&x.name||'')};
}
/* The face and the name on a post are one button that opens the person's profile: blocking lives there and not on
   the post (Ivan, 22 Dec), so it stays one tap away. On your own post they are not a button. */
function feedWho(w,inner){
  return w.mine?'<div class="fwho">'+inner+'</div>':
    '<button type="button" class="fwho" aria-label="'+esc(t('crewlook.prof.open',{name:clName(w)}))+'" onclick="feedProfile(\''+esc(w.id)+'\')">'+inner+'</button>';
}
/* A post by its id, from the feed or the post screen. */
function feedRow(id){
  return((CREWDATA.feed||{}).feed||[]).find(function(x){return x.id===id})||(POST&&POST.data&&POST.data.id===id?POST.data:null);
}
function feedProfile(id){
  const w=feedRow(id);
  if(w)clProfOpen(w.handle,{name:clName(w),follow:w.friend===false,chat:w.chat||''});
}
function feedCard(w){
  const ex=(w.exercises||[]), n=Math.max(+w.ex_n||0,ex.length), more=n-Math.min(FEED_EX,ex.length);
  const stat=function(k,v){return'<span class="fcol"><span>'+esc(t(k))+'</span><b class="num">'+esc(v)+'</b></span>'};
  const counts=[w.likes?t('crew.nLikes',{n:w.likes}):'',w.comments?t('crew.nComments',{n:w.comments}):''].filter(Boolean).join(' · ');
  const menu=w.mine?'':safMenu({handle:w.handle,name:clName(w),kind:'workout',id:w.id,friend:w.friend!==false},{cls:'fact fmenu'});
  return'<article class="card fcard" data-w="'+esc(w.id)+'">'+
    '<div class="fhead">'+feedWho(w,avaFor(w.handle,w.name,w.ava)+'<span class="grow">'+proName(w.handle,'<b class="fname">'+usr(clName(w))+'</b>')+
      '<span class="fwhen">'+esc(feedWhen(w))+'</span></span>')+menu+'</div>'+
    /* The body of the card is one button: it opens the post (Ivan, 15 Dec:
       «Екран 1, як у Hevy»). Spans only inside, so it stays valid in a button. */
    '<button type="button" class="fopen" aria-label="'+esc(t('crew.post.open',{title:w.title||t('crew.workout')}))+'" onclick="feedTap(event,\''+esc(w.id)+'\')">'+
    '<span class="ftrow"><span class="ftitle grow">'+(w.title?usr(w.title):esc(t('crew.workout')))+'</span>'+
      (w.prs>0?'<span class="fpr">'+icon('star',12)+esc(t('crew.nPrs',{n:w.prs}))+'</span>':'')+'</span>'+
    (w.meso?'<span class="fmeso">'+usr(w.meso)+(w.week?' · W'+(+w.week):'')+'</span>':'')+
    '<span class="fcols">'+stat('crew.stat.time',feedDur(w.duration_min))+
      stat('crew.stat.volume',t('crew.kg',{n:Math.round(w.volume_kg||0)}))+
      stat('crew.stat.sets',String(w.sets||0))+
      (w.stim!=null?stat('crew.stat.stim',String(w.stim)):'')+'</span>'+
    (ex.length?'<span class="fexl">'+ex.slice(0,FEED_EX).map(function(x){const r=feedEx(x);
      return'<span class="fexr">'+exPic(r.e||{name:x.name},36,{fig:1,place:'feed'})+'<span><b>'+esc(t('crew.nSets',{n:+x.sets||0}))+'</b> · '+r.name+'</span></span>'}).join('')+
      (more>0?'<span class="fmore">'+esc(t('crew.moreEx',{n:more}))+'</span>':'')+'</span>':'')+
    '</button>'+
    '<div class="ffoot"><span class="fcount">'+esc(counts)+'</span>'+feedActions(w)+'</div>'+
  '</article>';
}
/* ---------- the post screen (Ivan, 15 Dec: «Екран 1, як у Hevy. Моя порада - ок») ----------
   The whole workout as it was done: who, when, the programme on its own line,
   Time / Volume / Sets / Stim. reps, every movement as a short row that opens its sets
   (W D F in the logger's colours, a record marked), then who liked it and the
   comments. Each action stands by what it is for (Ivan, 27 Dec, of the row of
   three between the figures and the sets: «неправильна локація. Не логічно»):
   writing to the person beside their name, the heart beside the title of the
   workout it likes (his pick of three places the same evening: «3 краще все
   таки»), the comment in the field at the bottom. The server
   serves it only to whoever may see the workout (worker/index.js GET workout).
   The comments used to be a popup with a field; typing is a screen's now. */
let POST=null;                           // {id, data, comms, shut (only friends comment, and I am not one), err, toComms}
function postOpen(id,comms){
  POST={id:id,data:undefined,comms:undefined,toComms:!!comms};
  go('post',{id:id});
}
function postId(){const c=NAV.length?NAV[NAV.length-1]:null;return c&&c.screen==='post'&&c.params?String(c.params.id||''):''}
async function postLoad(id){
  try{
    const r=await Promise.all([api('workout?id='+encodeURIComponent(id)),api('comments?workout_id='+encodeURIComponent(id))]);
    if(!POST||POST.id!==id)return;
    POST.data=r[0].workout;POST.comms=r[1].comments||[];POST.shut=r[1].can_comment===false;POST.err=null;
  }catch(e){if(!POST||POST.id!==id)return;POST.data=null;POST.err=e}
  renderBg();
}
function postKind(k){return k==='w'?'W':k==='d'?'D':k==='f'?'F':''}
function postSetText(x,r){
  return(x.bw&&r.w?'+':x.asst&&r.w?'−':'')+(r.w?t('crew.kg',{n:(+r.w).toLocaleString(LOC())})+' × ':'')+(+r.r||0);
}
function postSetRows(x){
  let n=0;
  return(x.rows||[]).map(function(r){
    const k=r.k||'', mk=postKind(k)||String(++n);
    if(k==='d'||k==='f')n++;
    return'<div class="hsr'+(k?' '+k:'')+'"><span class="hsm">'+mk+'</span><span class="num grow">'+esc(postSetText(x,r))+'</span>'+
      (r.pr?'<span class="pd-pr">'+icon('star',11)+esc(t('crew.post.pr'))+'</span>':'')+'</div>';
  }).join('');
}
/* The best set of a movement, for its short row: the heaviest (the least help on an assisted machine), then the most
   reps; warm-ups never. */
function postBest(x){
  const load=function(r){return(x.asst?-1:1)*(+r.w||0)};
  const r=(x.rows||[]).filter(function(r){return r.k!=='w'&&+r.r}).sort(function(a,b){return load(b)-load(a)||b.r-a.r})[0];
  return r?postSetText(x,r):'';
}
/* A movement is one short row and its sets open under it at a tap (Ivan, 27 Dec: «їх треба показувати коротшими, не
   повністю, як це робить Heavy»); the first FEED_EX of them, as in the feed, and the rest behind «N more». A workout of
   one movement is short already and comes open. POST.open: what was tapped, by its place; POST.all: the rest shown. */
function postExOpen(i,n){const o=(POST&&POST.open)||{};return i in o?!!o[i]:n===1}
function postExFlip(i){
  if(!POST||!POST.data)return;
  const n=(POST.data.exercises||[]).length;
  POST.open=Object.assign({},POST.open,{[i]:!postExOpen(i,n)});render();
}
function postExAll(){if(POST){POST.all=true;render()}}
function postExCard(x,i,all){
  const r=feedEx(x), rows=postSetRows(x), open=!!rows&&postExOpen(i,all.length), best=postBest(x), pr=(x.rows||[]).some(function(s){return s.pr});
  const head=exPic(r.e||{name:x.name},40,{fig:1,place:'feed'})+
    '<span class="grow"><b>'+r.name+'</b><small>'+esc([t('crew.nSets',{n:+x.sets||0}),best&&!open?t('crew.post.best',{v:best}):''].filter(Boolean).join(' · '))+'</small></span>'+
    (pr&&!open?'<span class="pd-pr" role="img" aria-label="'+esc(t('crew.post.pr'))+'">'+icon('star',12)+'</span>':'');
  return'<section class="pd-ex">'+(rows?'<button type="button" class="pd-exh" aria-expanded="'+open+'" onclick="postExTap(event,'+i+')">'+head+'<span class="pd-chev" aria-hidden="true">'+icon('down',16)+'</span></button>':'<div class="pd-exh">'+head+'</div>')+
    (open?'<div class="pd-cols" aria-hidden="true"><span>'+esc(t('crew.post.set'))+'</span><span>'+esc(t('crew.post.wr'))+'</span></div><div class="hsl">'+rows+'</div>':'')+
  '</section>';
}
function postExs(ex){
  const show=POST&&POST.all?ex:ex.slice(0,FEED_EX), more=ex.length-show.length;
  return'<div class="pd-exs">'+show.map(function(x,i){return postExCard(x,i,ex)}).join('')+
    (more>0?'<button type="button" class="pd-more" onclick="postExAll()">'+esc(t('crew.moreEx',{n:more}))+'</button>':'')+'</div>';
}
/* Double tap anywhere on the workout likes it, all of it, so nobody reaches for the heart at the top (Ivan, 27 Dec). It
   only ever likes, as in the feed. The buttons, the comments and the field keep their own taps; a movement's row waits
   FEED_DBL_MS for a second tap before it opens. The heart may be scrolled away, so one shows under the finger too. */
/* Read off the pointer, not the click: on a touch screen the second tap of a pair on plain text sends no click at all.
   A drag, a pinch and a long press are not taps; a scroll ends in pointercancel. */
const POST_TAP={down:null,last:0,liked:0,flip:null};
const POST_TAP_MOVE=12, POST_TAP_HOLD=400;  // px and ms, the feel of a tap
function postDown(ev){POST_TAP.down=ev.isPrimary&&!ev.button?{x:ev.clientX,y:ev.clientY,at:ev.timeStamp}:null}
function postUp(ev){
  const d=POST_TAP.down; POST_TAP.down=null;
  if(!d||ev.timeStamp-d.at>POST_TAP_HOLD||Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>POST_TAP_MOVE)return;
  const c=ev.target.closest('button,a,input,textarea,[role="button"],.k-head,.k-bar,#pdcomms');
  if(c&&!c.classList.contains('pd-exh')){POST_TAP.last=0;return}
  if(POST_TAP.last&&d.at-POST_TAP.last<=FEED_DBL_MS){
    clearTimeout(POST_TAP.flip);POST_TAP.last=0;POST_TAP.liked=ev.timeStamp;postDblLike(ev);return;
  }
  POST_TAP.last=ev.timeStamp;
}
function postExTap(ev,i){
  const id=postId();
  if(!ev||!ev.detail){postExFlip(i);return}      // the keyboard, a switch: at once
  if(POST_TAP.liked&&ev.timeStamp-POST_TAP.liked<POST_TAP_HOLD)return;   // the click of the second tap
  clearTimeout(POST_TAP.flip);
  POST_TAP.flip=setTimeout(function(){if(postId()===id)postExFlip(i)},FEED_DBL_MS);
}
function postDblLike(ev){
  const w=POST&&POST.data; if(!w)return;
  haptic('ok');postHeartAt(ev.clientX,ev.clientY);
  if(w.liked||FEED_LIKING[w.id]){feedPop(w.id,true,document.querySelector('.pd .k-titler .fact'));return}
  postLike();
}
function postHeartAt(x,y){
  const h=document.createElement('span');
  h.className='pd-pop';h.setAttribute('aria-hidden','true');h.innerHTML=icon('heart',72);
  h.style.left=x+'px';h.style.top=y+'px';
  document.body.appendChild(h);
  setTimeout(function(){h.remove()},POST_POP_MS);
}
const POST_POP_MS=700;                    // as long as .pd-pop plays (index.html)
function postComms(list){
  if(!list.length)return'<p class="muted sm">'+esc(t(POST&&POST.shut?'crew.noCommentsYet':'crew.noComments'))+'</p>';
  return'<div class="pd-card pdcomms">'+list.map(function(m){
    return'<div class="pd-com">'+avaFor(m.handle,m.name,0)+'<div class="grow"><div class="nm">'+proName(m.handle,'<b>'+usr(clName(m))+'</b>')+'<small>'+esc(commWhen(m.at))+'</small></div>'+
      '<p>'+usr(m.body)+'</p></div>'+
      (m.mine?'<button class="fact" aria-label="'+esc(t('crew.delete'))+'" onclick="postDelComment(\''+m.id+'\')">'+icon('trash',17)+'</button>'
        :safMenu({handle:m.handle,kind:'comment',id:m.id},{cls:'fact',size:17}))+
    '</div>';
  }).join('')+'</div>';
}
function viewPost(){
  const id=postId();
  if(!POST||POST.id!==id)POST={id:id,data:undefined,comms:undefined};
  if(POST.data===undefined&&!POST.busy){POST.busy=true;setTimeout(function(){postLoad(id).then(function(){if(POST)POST.busy=false})},0)}
  const w=POST.data;
  if(w===undefined)return uiScreen({title:t('crew.workout'),body:uiWait(t('crew.loading'))});
  if(w===null)return uiScreen({title:t('crew.workout'),body:'<div class="empty"><p class="sm">'+esc(POST.err&&POST.err.status===404?t('crew.post.gone'):t('crew.noNet'))+'</p></div>'});
  const stat=function(k,v){return'<span class="fcol"><span>'+esc(t(k))+'</span><b class="num">'+esc(v)+'</b></span>'};
  const who='<div class="pd-who">'+feedWho(w,avaFor(w.handle,w.name,w.ava)+'<span class="grow">'+proName(w.handle,'<b class="fname">'+usr(clName(w))+
      (w.mine?'<span class="pd-you"> · '+esc(t('crew.you'))+'</span>':'')+'</b>')+
      '<span class="fwhen">'+esc(feedWhen(w))+'</span>'+
      (w.meso?'<span class="fwhen pd-meso">'+usr(w.meso)+(w.week?' · '+esc(t('crew.post.week',{n:+w.week})):'')+'</span>':'')+'</span>')+postSay(w)+'</div>';
  const cols='<div class="fcols">'+stat('crew.stat.time',feedDur(w.duration_min))+
      stat('crew.stat.volume',t('crew.kg',{n:Math.round(w.volume_kg||0)}))+stat('crew.stat.sets',String(w.sets||0))+
      (w.stim!=null?stat('crew.stat.stim',String(w.stim)):'')+'</div>';
  /* The words name other people only. The reader's own like is the heart in its colour: a line that came and went
     with it pushed the whole workout down and up under the finger (Ivan's recording, 27 Dec). */
  const lk=w.likers||[], others=Math.max(0,(+w.likes||0)-(w.liked?1:0)-1);
  const likes=lk.length?'<div class="pd-card pd-likes"><span class="pd-faces" aria-hidden="true">'+lk.map(function(p){return avaFor(p.handle,p.name,0)}).join('')+'</span>'+
      '<span class="grow">'+esc(others?t('crew.post.likedMore',{a:lk[0].name,n:others}):t('crew.post.liked',{a:lk[0].name}))+'</span></div>':'';
  const menu=w.mine?'':safMenu({handle:w.handle,name:clName(w),kind:'workout',id:w.id,friend:w.friend!==false},{size:22});
  const list=POST.comms||[];
  /* a long workout: straight down to what was written under it */
  const jump=list.length?'<button type="button" class="pd-jump" onclick="postToComments(false)">'+icon('comment',16)+'<span>'+esc(t('crew.nComments',{n:list.length}))+'</span></button>':'';
  return'<div class="pd">'+uiScreen({
    title:w.title||t('crew.workout'), right:menu, beside:feedAct(w.liked,'heart',0,t('crew.like'),'postLike()',true),
    body:'<div class="pd-sum">'+who+cols+jump+'</div>'+
      ((w.exercises||[]).length?'<div class="k-group"><div class="k-sec">'+esc(t('crew.workout'))+'</div>'+postExs(w.exercises)+'</div>':'')+likes+
      '<div class="k-group" id="pdcomms"><div class="k-sec">'+esc(t('crew.comments'))+(list.length?' · '+list.length:'')+'</div>'+postComms(list)+'</div>',
    bar:POST.shut?'<p class="pd-shut">'+esc(t('crew.onlyFriends'))+'</p>':'<div class="pd-in"><input type="text" id="pd_comm" maxlength="500" aria-label="'+esc(t('crew.writeComment'))+'" placeholder="'+esc(t('crew.writeComment'))+'" '+
      'onkeydown="if(event.key===\'Enter\')postSend()">'+
      '<button type="button" class="k-btn primary" aria-label="'+esc(t('crew.send'))+'" onclick="postSend(this)">'+icon('send',18)+'</button></div>'
  })+'</div>';
}
/* Writing to the person, beside their name: the same button as on a friend's card (ui/more-friends.js). Someone not
   asked yet gets the icon that asks, and a request on its way says so, as in the feed (feedChat). */
function postSay(w){
  const c=w.mine?'':w.chat||(w.friend===false?'':'friend');
  if(c!=='friend'&&c!=='ok')return feedChat(w);
  return'<button type="button" class="frsay" aria-label="'+esc(t('crewlook.messageTo',{name:clName(w)}))+'" onclick="openChat(\''+uiAttr(w.handle)+'\')">'+icon('comment',18)+'<span>'+esc(t('morefr.say'))+'</span></button>';
}
/* After each drawing: the field keeps what is typed (ui/form-draft.js), and a
   post opened from the comment icon scrolls to its comments once. */
function postDraftId(){return'cm:'+postId()}
function postAfterRender(){
  if(!postId()||!POST||!POST.data)return;
  if($('#pd_comm'))uiFormDraft(postDraftId(),'.k-bar');
  const pd=$('.pd'); if(pd&&!pd.__dbl){pd.__dbl=true;pd.addEventListener('pointerdown',postDown);pd.addEventListener('pointerup',postUp)}
  if(POST&&POST.toComms&&POST.data){POST.toComms=false;postToComms(false)}
}
function postToComms(focus){
  const g=$('#pdcomms'); if(g)g.scrollIntoView({block:'start'});
  if(focus){const f=$('#pd_comm');if(f)f.focus()}
}
/* The heart answers the tap itself, with the feed's motion; the server's answer redraws once that is over, and a like
   that did not go through goes back. The same guard as the feed's: one call at a time for a workout. */
async function postLike(){
  const w=POST&&POST.data; if(!w||FEED_LIKING[w.id])return;
  const on=!w.liked;
  FEED_LIKING[w.id]=1;
  const heart=function(v){return postId()===w.id?feedPop(w.id,v,document.querySelector('.pd .k-titler .fact')):null};
  let motion=heart(on);
  try{
    const r=await api('likes',{method:on?'POST':'DELETE',body:{workout_id:w.id}});
    const f=((CREWDATA.feed||{}).feed||[]).find(function(x){return x.id===w.id});
    if(f){f.liked=on;f.likes=r.likes}
    w.liked=on;w.likes=r.likes;
  }catch(e){motion=heart(!on);toast(e.message)}
  if(motion)await motion.finished.catch(function(){});
  delete FEED_LIKING[w.id];
  renderBg();
}
async function postSend(el){
  const w=POST&&POST.data; if(!w)return;
  const f=$('#pd_comm'), body=((f&&f.value)||'').trim();
  if(!body)return;
  try{
    const send=function(){return api('comments',{method:'POST',body:{workout_id:w.id,body:body}})};
    await(el?uiBusy(el,send):send());
    if(f)f.value='';
    uiFormDone(postDraftId());
    POST.comms=(await api('comments?workout_id='+encodeURIComponent(w.id))).comments||[];
    w.comments=POST.comms.length;commCount(w.id,POST.comms.length);
    renderBg();
  }catch(e){
    if(e.code==='comment.friends'){POST.shut=true;toast(t('crew.onlyFriends'));renderBg();return}   // no longer friends since the post was opened
    if(!safModErr(e))toast(e.message);
  }
}
async function postDelComment(cid){
  const w=POST&&POST.data; if(!w)return;
  try{
    await api('comments',{method:'DELETE',body:{workout_id:w.id,id:cid}});
    POST.comms=(POST.comms||[]).filter(function(m){return m.id!==cid});
    w.comments=POST.comms.length;commCount(w.id,POST.comms.length);
    render();
  }catch(e){toast(e.message)}
}
if(typeof uiFormDef==='function')uiFormDef('cm',{get title(){return t('crew.post.draftT')},open:function(f,id){const k=String(id||'').slice(3);if(k)postOpen(k)}});

/* ---------- Find athletes: the strip on the Feed, its screen, following ----------
   The server lists only open adults (worker/social.js); this side draws them and
   keeps the answer for the visit. Asked once per Feed visit and on the screen;
   arrives after an await, so it redraws with renderBg(). */
const FIND={data:undefined,busy:false,err:null};
const FIND_STRIP=10;                     // faces in the strip; the screen has the lists
function findCity(){const p=typeof locPlace==='function'?locPlace():null;return p&&+p.cityId>0?+p.cityId:0}
async function findLoad(){
  if(FIND.busy)return; FIND.busy=true;
  const c=findCity();
  try{FIND.data=await api('discover'+(c?'?city='+c:''));FIND.err=null}
  catch(e){FIND.data=null;FIND.err=e}
  FIND.busy=false;
  renderBg();
}
function findWant(){if(FIND.data===undefined&&!FIND.busy&&signedIn())setTimeout(findLoad,0)}
function findWhy(p){
  const w=p.why||{};
  if(w.k==='mutual')return t('crew.find.mutual',{n:w.n});
  if(w.k==='via')return t('crew.find.via',{name:w.name||''});
  if(w.k==='active')return t('crew.find.active',{n:w.n});
  if(w.k==='city'){const pl=typeof locPlace==='function'?locPlace():null;return t('crew.find.city',{city:pl?locCityLabel(pl):''})}
  return'';
}
/* Everyone the server suggested, once each: friends of friends, the same city, the most active. */
function findPeople(){
  const d=FIND.data||{}, seen={}, out=[];
  [].concat(d.know||[],d.near||[],d.active||[]).forEach(function(p){if(!seen[p.handle]){seen[p.handle]=1;out.push(p)}});
  return out;
}
function findBtn(p,cls){
  const on=p.rel==='accepted', req=p.rel==='pending';
  return uiBtn(t(on?'crew.find.following':req?'crew.find.requested':'crew.find.follow'),
    "findFollow('"+esc(p.handle)+"',this)",(on||req?'fa-sec':'primary')+(cls?' '+cls:''),' data-h="'+esc(p.handle)+'"');
}
function findStrip(){
  findWant();
  const ps=findPeople().slice(0,FIND_STRIP);
  if(!ps.length)return'';
  return'<section class="fa-grp"><div class="fa-sech"><h3>'+esc(t('crew.find.title'))+'</h3>'+
    '<button type="button" class="fa-all" onclick="findOpen()">'+esc(t('crew.find.all'))+'</button></div>'+
    '<div class="hstrip fa-strip">'+ps.map(function(p){
      return'<div class="fa-pcard">'+avaFor(p.handle,p.name,p.ava||0,'fa-ava')+'<b>'+usr(p.name)+'</b><small>'+esc(findWhy(p))+'</small>'+findBtn(p)+'</div>';
    }).join('')+'</div></section>';
}
function findOpen(){go('athletes')}
function findRow(p){
  return'<div class="fa-row">'+clOpenBtn(p,avaFor(p.handle,p.name,p.ava||0,'fa-ava')+'<span class="grow"><b>'+usr(p.name)+'</b><small>'+esc(findWhy(p)||'@'+p.handle)+'</small>'+(p.bio?'<small class="cl-bio">'+usr(p.bio)+'</small>':'')+'</span>','pv-findp')+findBtn(p)+
    safMenu({handle:p.handle,name:p.name,kind:'user'},{cls:'fa-more'})+'</div>';
}
function findList(title,ps){return ps.length?'<div class="k-group"><div class="k-sec">'+esc(title)+'</div><div class="k-list fa-list">'+ps.map(findRow).join('')+'</div></div>':''}
function viewAthletes(){
  findWant();
  const d=FIND.data, city=findCity();
  const bar='<button type="button" class="cl-search fa-search" onclick="openSearch(\'athletes\')">'+icon('search',18)+'<span>'+esc(t('crew.find.search'))+'</span></button>';
  let body;
  if(d===undefined)body=uiSkel(4);
  else if(d===null)body='<div class="empty"><p class="sm">'+esc(FIND.err&&FIND.err.status===429?t('crew.find.many'):t('crew.err.other'))+'</p>'+uiBtn(t('crew.retry'),'FIND.data=undefined;findLoad()','primary')+'</div>';
  else{
    /* Location: asked for once, on a card, until a city is set; then the same city instead. */
    const loc=city?findList(t('crew.find.near'),d.near||[]):
      '<section class="fa-ask"><h3>'+esc(t('crew.find.locT'))+'</h3><p>'+esc(t('crew.find.locSub'))+'</p>'+
      uiBtn(t('crew.find.locBtn'),"go('loc')",'primary')+'<p class="fa-note">'+esc(t('crew.find.locSafe'))+'</p></section>';
    const none=!(d.know||[]).length&&!(d.active||[]).length&&!(d.near||[]).length;
    body=uiStack(findList(t('crew.find.know'),d.know||[]),loc,findList(t('crew.find.activeT'),d.active||[]),
      none?'<p class="cl-quiet">'+esc(t('crew.find.none'))+'</p>':'');
  }
  return uiScreen({title:t('crew.find.title'),body:uiStack(bar,body)});
}
/* Follow, take a request back, unfollow: one button, its state from the server. */
async function findFollow(h,el){
  const all=findPeople().concat(Object.keys(CL_LOOK).map(function(k){return CL_LOOK[k]}));
  const p=all.find(function(x){return x&&x.handle===h})||{handle:h,rel:'none'};
  const was=p.rel||p.follow||'none';
  try{
    const r=await uiBusy(el,function(){return api('follow',{method:was==='none'?'POST':'DELETE',body:{handle:h}})});
    all.forEach(function(x){if(x&&x.handle===h){x.rel=r.status;x.follow=r.status}});
    /* their workouts join the feed: it is read again when it is next drawn */
    if(r.status==='accepted'||was==='accepted')CREWDATA.feed=undefined;
    const box=document.getElementById('slive'), u=CL_LOOK[h];
    if(box&&u)box.innerHTML=tr(findFound(u));
    render();
  }catch(e){toast(e.status===429?t('crew.find.many'):t('crew.err.other'),{kind:'warn'})}
}
/* ---------- who sees your workouts ----------
   Ivan: «Усі і по дефолту. Але людина може це змінити», «Ні, не при реєстрації.
   Коли відкриває цей екран. Або десь з налаштувань.» A decision, stored with `at`
   (SYNC_DECISIONS settings.feedVis): asked once, the first time the Feed opens
   with Everyone ready to confirm — the choice is shown, not made silently (GDPR
   Art. 25) — and kept in Settings → Privacy after that. Until it is confirmed
   the server keeps the account closed (worker/social.js).
   Under 18 (Ivan, 15 Dec, «Це ок», as on Instagram): one more answer, shown only
   then, stored in the same record with the same `at` — whether to appear among
   Active athletes (off until the person turns it on). The same-city list never
   shows an under-18, whatever is chosen; the server holds that. */
function visRec(){const v=ST.settings&&ST.settings.feedVis;return v&&typeof v==='object'&&(v.v==='all'||v.v==='approve')?v:null}
function visOf(){const r=visRec();return r?r.v:'all'}
function visAnswered(){const r=visRec();return!!(r&&r.at>0)}
function visTeen(){const r=visRec();return!!(r&&r.teen===true)}
function visMinor(){return typeof ageMinorNow==='function'&&ageMinorNow()}
function visSet(v,teen){
  ST.settings.feedVis={v:v==='approve'?'approve':'all',at:stampAt(),teen:teen==null?visTeen():teen===true};
  save();VISSENT=false;visPush();
}
/* The server holds its own copy, which decides who may follow: sent when the
   choice changes and once per visit to the Feed (another phone may have changed
   it, and the city follows the Location screen's "Visible" switch). */
let VISSENT=false, VISASKED=false, VISPICK='all', VISTEEN=false;
function visPush(){
  pvPush();                              // the profile others see goes the same way (data/profile-push.js)
  if(VISSENT||!signedIn()||!visAnswered())return;
  VISSENT=true;
  const r=visRec(), sh=typeof locShared==='function'?locShared():null, pl=typeof locPlace==='function'?locPlace():null;
  api('social/me',{method:'POST',body:{vis:r.v,teen:r.teen===true,at:r.at,city_id:sh&&pl&&+pl.cityId>0?+pl.cityId:null}}).catch(function(){VISSENT=false});
}
function visOpt(v,on,run){
  return'<button type="button" class="visopt'+(on?' on':'')+'" role="radio" aria-checked="'+on+'" onclick="'+run+'(\''+v+'\')">'+
    '<span class="visic">'+icon(v==='all'?'globe':'lock',20)+'</span>'+
    '<span class="grow"><b>'+esc(t(v==='all'?'crew.vis.all':'crew.vis.approve'))+'</b><small>'+esc(t(v==='all'?(visMinor()?'crew.vis.allSubTeen':'crew.vis.allSub'):'crew.vis.approveSub'))+'</small></span>'+
    '<span class="visradio" aria-hidden="true"></span></button>';
}
/* first: the one-time question on the Feed; otherwise the section of Settings. */
function visSheet(first){
  const cur=first?VISPICK:visOf(), run=first?'visPick':'visTap';
  let h=first?'':'<button class="backlink" onclick="setSheet()">‹ '+esc(t('crew.vis.settings'))+'</button>';
  h+='<h3 id="vissh">'+esc(t(first?'crew.vis.q':'crew.vis.title'))+'</h3>'+
    '<div class="visopts" role="radiogroup" aria-label="'+esc(t('crew.vis.title'))+'">'+visOpt('all',cur==='all',run)+visOpt('approve',cur==='approve',run)+'</div>';
  if(visMinor()&&cur==='all')h+='<div class="visteen">'+switchRow(t('crew.vis.teen'),first?VISTEEN:visTeen(),first?'visTeenPick':'visTeenTap',{sub:t('crew.vis.teenSub')})+'</div>';
  if(first)h+='<div class="visgo">'+uiBtn(t('crew.vis.confirm'),'visConfirm()','primary')+'<p class="fa-note">'+esc(t('crew.vis.later'))+'</p></div>';
  sheet(h);
}
function visPick(v){VISPICK=v==='approve'?'approve':'all';visSheet(true)}
function visConfirm(){visSet(VISPICK,VISPICK==='all'&&visMinor()&&VISTEEN);closeSheet();render()}
function visTap(v){visSet(v);visSheet(false)}
function visTeenPick(on){VISTEEN=on==='1';visSheet(true)}
function visTeenTap(on){visSet(visOf(),on==='1');visSheet(false)}
function visFirstAsk(){
  if(VISASKED||visAnswered()||!signedIn())return;
  VISASKED=true; VISPICK='all'; VISTEEN=false;
  visAskSoon(0);
}
/* The question waits for a sheet already open (the consents after signing in) rather than replacing it: replaced, one
   of the two was lost until the next start. Someone who left the Feed meanwhile is asked when they come back. */
function visAskSoon(n){
  setTimeout(function(){
    if(visAnswered())return;
    if(crewTab()!=='feed'||!document.querySelector('.crewseg')||(SHEET&&n>=20)){VISASKED=false;return}
    if(SHEET){visAskSoon(n+1);return}
    visSheet(true);
  },n?1500:0);
}
/* Settings → Privacy: one row that says the choice and opens it. */
function visRow(){
  if(!signedIn())return'';
  return'<div class="setsec">'+esc(t('crew.vis.privacy'))+'</div><button class="card idsum" id="p_vis" onclick="visSheet(false)"><span class="grow" style="min-width:0">'+
    '<b>'+esc(t('crew.vis.title'))+'</b><small>'+esc(t(visOf()==='approve'?'crew.vis.approve':'crew.vis.all'))+'</small></span>'+icon('fwd',16)+'</button>'+
    (typeof cpShareRow==='function'?cpShareRow():'');
}
/* People asking to follow, answered on the Friends tab. */
function followAsks(d){
  const a=(d&&d.follow_requests)||[];
  if(!a.length)return'';
  return'<div class="k-group fa-asks"><div class="k-sec">'+esc(t('crew.follow.asks'))+'</div><div class="k-list">'+a.map(function(p){
    return'<div class="cl-person cl-req">'+avaFor(p.handle,p.name,0,'cl-ava')+clWho(p)+
      '<span class="cl-reqacts">'+uiBtn(t('crewlook.accept'),"followRespond('"+esc(p.handle)+"',true,this)",'primary sm')+
      uiBtn(t('crewlook.decline'),"followRespond('"+esc(p.handle)+"',false,this)",'sm')+safMenu({handle:p.handle,name:p.name,kind:'user'})+'</span></div>';
  }).join('')+'</div></div>';
}
/* People asking to write to me, answered on the Friends tab. */
function chatAsks(d){
  const a=(d&&d.chat_requests)||[];
  if(!a.length)return'';
  return'<div class="k-group fa-asks"><div class="k-sec">'+esc(t('crew.chat.asks'))+'</div><div class="k-list">'+a.map(function(p){
    return'<div class="cl-person cl-req">'+avaFor(p.handle,p.name,0,'cl-ava')+clWho(p)+
      '<span class="cl-reqacts">'+uiBtn(t('crew.chat.allow'),"chatRespond('"+esc(p.handle)+"',true,this)",'primary sm')+
      uiBtn(t('crewlook.decline'),"chatRespond('"+esc(p.handle)+"',false,this)",'sm')+safMenu({handle:p.handle,name:p.name,kind:'user'})+'</span></div>';
  }).join('')+'</div></div>';
}
async function chatRespond(h,yes,el){
  try{
    await uiBusy(el,function(){return api('chat/respond',{method:'POST',body:{handle:h,allow:!!yes,at:Date.now()}})});
    if(yes)toast(t('crew.chat.allowed',{h:h}),{kind:'ok'});
    const d=CREWDATA.friends; if(d&&d.chat_requests)d.chat_requests=d.chat_requests.filter(function(x){return x.handle!==h});
    render();
  }catch(e){toast(t('crew.err.other'),{kind:'warn'})}
}
/* Take a yes back: new messages stop both ways, what is written stays. */
function chatStopAsk(h){
  SAF=null;
  confirmSheet(t('crew.chat.stopQ',{h:h}),t('crew.chat.stopWhat'),t('crew.chat.stopOk'),function(){chatStop(h)});
}
async function chatStop(h){
  try{
    await api('chat',{method:'DELETE',body:{handle:h,at:Date.now()}});
    if(CHAT&&CHAT.handle===h&&CHAT.data){CHAT.data.can_send=false;CHAT.data.revoke=false}
    render();
  }catch(e){toast(t('crew.err.other'),{kind:'warn'})}
}
/* Where new messages are closed, the field gives way to a line that says so. */
function chatClosed(){const d=CHAT&&CHAT.data;return!!(d&&d.can_send===false)}
function chatClosedNote(){return'<p class="muted sm center chatclosed">'+esc(t('crew.chat.closed'))+'</p>'}
async function followRespond(h,yes,el){
  try{
    await uiBusy(el,function(){return api('follow/respond',{method:'POST',body:{handle:h,accept:!!yes}})});
    if(yes)toast(t('crew.follow.ok',{h:h}),{kind:'ok'});
    const d=CREWDATA.friends; if(d&&d.follow_requests)d.follow_requests=d.follow_requests.filter(function(x){return x.handle!==h});
    render();
  }catch(e){toast(t('crew.err.other'),{kind:'warn'})}
}

/* The row under a workout. Icons, not worded buttons: three full-width
   buttons stacked under every card turned a feed into a column of calls to
   action, and a heart needs no label in any language. The count sits beside
   the glyph and is absent at zero, so an untouched card stays quiet.

   The liked heart is filled, in the liked colour, wherever a like stands (Ivan,
   27 Dec: «І сердечко лайк має заливатися повністю», which replaces the outline
   of 21 Dec): .fact.on.warm in index.html, the only filled glyph of the set. */
function feedAct(on,name,n,label,call,warm){
  return'<button class="fact'+(on?' on':'')+(on&&warm?' warm':'')+'" aria-pressed="'+(on?'true':'false')+'" '+
    'aria-label="'+esc(label)+'" onclick="'+call+'">'+
    icon(name,21,0,on)+(n?'<span class="num tiny">'+n+'</span>':'')+'</button>';
}
function feedActions(w){
  /* The counts are said in words on the left; the icons carry none. The ⋯
     moved up beside the name. A message (Ivan, 15 Dec: follow first, then the
     person allows it, then the chat): a friend, or someone who said yes — the icon opens
     the chat; someone followed who has not been asked — the icon asks; asked
     and waiting — «Request sent» in its place; otherwise nothing. */
  return'<div class="facts">'+
    feedAct(w.liked,'heart',0,t('crew.like'),'toggleLike(\''+w.id+'\','+(w.liked?'false':'true')+')',true)+
    feedAct(false,'comment',0,t('crew.comments'),'postOpen(\''+w.id+'\',true)')+
    feedChat(w)+
    '</div>';
}
function feedChat(w){
  if(w.mine)return'';
  const c=w.chat||(w.friend===false?'':'friend');
  if(c==='friend'||c==='ok')return feedAct(false,'send',0,t('crew.message'),'openChat(\''+esc(w.handle)+'\')');
  if(c==='ask')return feedAct(false,'send',0,t('crew.chat.ask'),'chatAsk(\''+esc(w.handle)+'\',this)');
  if(c==='pending')return'<span class="fsent tiny dim">'+esc(t('crew.chat.sent'))+'</span>';
  return'';
}
/* Ask someone I follow whether I may write: the feed's cards of that person say "sent" after. */
async function chatAsk(h,el){
  try{
    const r=await uiBusy(el,function(){return api('chat/ask',{method:'POST',body:{handle:h}})});
    ((CREWDATA.feed&&CREWDATA.feed.feed)||[]).forEach(function(w){if(w.handle===h)w.chat=r.chat});
    if(r.chat==='ok'||r.chat==='friend'){openChat(h);return}
    toast(t('crew.chat.sent'),{kind:'ok'});render();
  }catch(e){toast(t(e&&e.status===429?'crew.find.many':'crew.err.other'),{kind:'warn'})}
}
/* ---------- comments ---------- */
/* The comments live on the post screen now (Ivan, 15 Dec: «Екран 1, як у
   Hevy»): typing is a screen's, never a popup's. Anything that opened the
   comments opens the post at them. */
function openComments(id){postOpen(id,true)}
/* "just now / 14 min / 3 h", then the date. A clock time under every line in a
   thread of four is noise; the age is what the reader wants. */
function commWhen(ts){
  const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return t('crew.justNow');
  if(s<3600)return t('crew.min',{n:Math.round(s/60)});
  if(s<86400)return t('crew.hours',{n:Math.round(s/3600)});
  return fmtD(new Date(ts).toISOString().slice(0,10));
}
function commCount(id,n){
  const w=((CREWDATA.feed||{}).feed||[]).find(function(x){return x.id===id});
  if(w)w.comments=n;
}

/* Double tap to like (Ivan, 21 Dec: «Нам теж потрібно лайкати подвійним
   тапом.», as Hevy and Instagram do). A double tap on the card's body likes
   it and only ever likes: a second double tap on a liked post plays the heart
   again and changes nothing. The like itself is toggleLike, the same call the
   heart button makes, so the count, the server and the heart are one rule.

   The body is also the button that opens the post, and a tap that opens a
   screen cannot be taken back: the post would already be on screen when the
   second tap lands. So the body's single tap waits FEED_DBL_MS for a second
   one before it opens — the way iOS itself tells a tap from a double tap — and
   only there: the heart, comment, message, ⋯ and every other control answer at
   once. A tap from the keyboard or a switch (click detail 0) opens at once too.
   FEED_DBL_MS is a feel of the interface, not a number the logic decides with. */
const FEED_DBL_MS=250;
let FEED_TAP=null;                        // the body tap waiting for a second one: {id, timer}
const FEED_LIKING={};                     // ids whose like or unlike is on its way to the server
function feedTap(ev,id){
  const p=FEED_TAP;
  if(p&&p.id===id){clearTimeout(p.timer);FEED_TAP=null;feedDblLike(id);return}
  if(p)clearTimeout(p.timer);
  if(!ev||!ev.detail){FEED_TAP=null;postOpen(id);return}
  FEED_TAP={id:id,timer:setTimeout(function(){
    FEED_TAP=null;
    /* opened only while the feed it was tapped in is still the screen */
    if(feedHeartBtn(id))postOpen(id);
  },FEED_DBL_MS)};
}
function feedDblLike(id){
  if(typeof haptic==='function')haptic('ok');
  const w=((CREWDATA.feed||{}).feed||[]).find(function(f){return f.id===id});
  if(!w||w.liked||FEED_LIKING[id]){feedPop(id,true);return}
  toggleLike(id,true);
}
function feedHeartBtn(id){const w='[data-w="'+String(id).replace(/["\\]/g,'')+'"]';return document.querySelector('.fcard'+w+' .ffoot .fact,.frone'+w+' .fact')}
/* The like's motion (Ivan, 21 Dec, of the variants: «Давай лайк першим
   варіантом поки зробимо» — v2 «Pop»). Only the
   heart's own drawing moves, around its middle, and nothing is drawn around
   it; the liked heart is filled with the liked colour (27 Dec). A like: the colour
   turns at once, the heart grows to 1.25, dips to 0.95 and settles, 420 ms. An
   unlike: grey at once, a small press to 0.86 and back, 200 ms. With
   reduce-motion only the state changes. The colour and the pressed state are
   set on the button the moment it is tapped; the server's answer redraws the
   card once the motion is over, so the redraw does not cut it short. */
const FEED_POP={dur:420,kf:[
  {transform:'scale(1)',easing:'cubic-bezier(.2,.9,.3,1)'},
  {transform:'scale(1.25)',offset:.36,easing:'cubic-bezier(.45,0,.35,1)'},
  {transform:'scale(.95)',offset:.68,easing:'cubic-bezier(.45,0,.35,1)'},
  {transform:'scale(1)'}]};
const FEED_UNPOP={dur:200,kf:[
  {transform:'scale(1)',easing:'cubic-bezier(.4,0,.6,1)'},
  {transform:'scale(.86)',offset:.45,easing:'cubic-bezier(.3,0,.3,1)'},
  {transform:'scale(1)'}]};
function feedPop(id,on,btn){
  const b=btn||feedHeartBtn(id); if(!b)return null;
  b.classList.toggle('on',on);b.classList.toggle('warm',on);b.setAttribute('aria-pressed',on?'true':'false');
  const svg=b.querySelector('svg');
  svg.setAttribute('stroke-width',on?'2.25':'2');
  if(!svg.animate||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches))return null;
  svg.style.transformOrigin='50% 50%';
  const m=on?FEED_POP:FEED_UNPOP;
  return svg.animate(m.kf,{duration:m.dur});
}
async function toggleLike(id,on){
  if(FEED_LIKING[id])return;
  FEED_LIKING[id]=1;
  let motion=feedPop(id,on);
  try{
    await api('likes',{method:on?'POST':'DELETE',body:{workout_id:id}});
    const w=(CREWDATA.feed.feed||[]).find(x=>x.id===id);
    if(w){w.liked=on;w.likes=(w.likes||0)+(on?1:-1);if(w.likes<0)w.likes=0}
  }catch(e){motion=feedPop(id,!on);toast(e.message)}  // by hand: the redraw leaves a card whose markup did not change
  if(motion)await motion.finished.catch(function(){});
  delete FEED_LIKING[id];
  renderBg();                             // after an await: a redraw nobody tapped for (CLAUDE.md)
}

/* ---------- friends ---------- */
/* ---------- invite by link ----------
   "Share your link" gives the personal invite link (?inv=<token>, ui/crew-look.js
   clInvUrl): whoever opens it and says yes is a friend at once, with nothing
   for the inviter to accept (Ivan, 14 Dec: he shared his link, a friend signed
   up through it, and he still had to accept a request). The token is 128 random
   bits the person chose to send; a nickname link (?add=) can be guessed, so it
   stays a request the other side accepts, and is still opened. The token is
   fetched ahead (clInvPrefetch) so the system share sheet opens on the tap
   itself: iOS refuses one opened after a slow network wait. */
function inviteLink(handle){
  return location.origin+'/?add='+encodeURIComponent(handle||(CL().user||{}).handle||'');
}
async function shareInvite(){
  const h=(CL().user||{}).handle; if(!h)return;
  const tok=clInvKept()||await clInvToken();
  if(!tok){toast(t('crew.noNet'),{kind:'warn'});return}
  const url=clInvUrl(tok);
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
   reasons, then the thank-you with the offer to block. A post has a sheet of
   its own (safPost): useful things first, no block. Choices only, no
   typing. o = {handle, name?, kind: 'workout'|'comment'|'message'|'user', id?,
   friend?, back?} — a comment's actions open over the post screen, which
   stays where it was once the sheet closes.
   Reasons, their order and the owner's actions: domain/moderation.js (Ivan,
   15 Dec: «Мають бути репорти на людей. Якщо вони щось продають чи спамлять,
   чи пропагандою займаються, ображають інших і так далі»). */
let SAF=null;
/* code → key, each key written out whole (test/strings.test.js); the sheet's order is MOD_REASONS */
const SAF_WHY={spam:'crew.why.spam',selling:'crew.why.selling',abuse:'crew.why.abuse',hate:'crew.why.hate',propaganda:'crew.why.propaganda',
  sexual:'crew.why.sexual',violence:'crew.why.violence',impersonation:'crew.why.impersonation',minor:'crew.why.minor',other:'crew.why.other',
  bullying:'crew.why.bullying',selfharm:'crew.why.selfharm',harm:'crew.why.harm',restricted:'crew.why.restricted',fraud:'crew.why.fraud',falseinfo:'crew.why.falseinfo',ip:'crew.why.ip'};
const SAF_WHYD={spam:'crew.whyd.spam',selling:'crew.whyd.selling',abuse:'crew.whyd.abuse',hate:'crew.whyd.hate',propaganda:'crew.whyd.propaganda',
  sexual:'crew.whyd.sexual',violence:'crew.whyd.violence',impersonation:'crew.whyd.impersonation',minor:'crew.whyd.minor',other:'crew.whyd.other',
  bullying:'crew.whyd.bullying',selfharm:'crew.whyd.selfharm',harm:'crew.whyd.harm',restricted:'crew.whyd.restricted',fraud:'crew.whyd.fraud',falseinfo:'crew.whyd.falseinfo',ip:'crew.whyd.ip'};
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
  if(o.follow)q.follow=true;
  if(o.back)q.back=String(o.back);
  return'<button type="button" class="iconbtn plain safmenu'+(p.cls?' '+p.cls:'')+'" aria-label="'+esc(t('crew.more'))+'" '+
    'onclick="safMore('+esc(JSON.stringify(q))+')">'+icon('more',p.size||20)+'</button>';
}
/* "Back" and "Done" close the sheet: what is under it (the post screen, a chat) stays where it was. */
function safDone(){SAF=null;closeSheet()}
function safDraw(){
  const o=SAF; if(!o)return;
  if(o.kind==='workout'){safPost();return}
  const h=o.handle, rows=[], friend=o.friend||(o.kind==='user'&&safFriend(h));
  /* Their posts in my Feed, off and on again: only where there are any to see. */
  if(o.kind==='user'&&(friend||o.follow))rows.push(safMuteRow(h));
  const what={comment:t('crew.reportComment'),message:t('crew.reportMessage'),user:t('crew.reportUser',{h:h})}[o.kind];
  if(what)rows.push(uiRow({label:esc(what),raw:true,pic:uiPic('warn'),onclick:'safReasons()',cls:'safreport'}));
  /* In their conversation: one of the messages they sent, picked from the last few. */
  if(o.kind==='user'&&safTheirs(h).length)rows.push(uiRow({label:esc(t('crew.reportMessage')),raw:true,pic:uiPic('comment'),onclick:'safMsgPick()',cls:'safreportmsg'}));
  rows.push(uiRow({label:esc(t('crew.block',{h:h})),raw:true,pic:uiPic('close'),onclick:'safBlockAsk()',cls:'safblock'}));
  if(CHAT&&CHAT.data&&CHAT.data.revoke&&CHAT.data.with&&CHAT.data.with.handle===h)
    rows.push(uiRow({label:esc(t('crew.chat.stop',{h:h})),raw:true,pic:uiPic('lock'),onclick:"chatStopAsk('"+esc(h)+"')",cls:'safchat'}));
  if(o.kind==='user'&&o.follow&&!friend)rows.push(uiRow({label:esc(t('crew.unfollow')),raw:true,pic:uiPic('minus'),onclick:'safUnfollow(this)',cls:'safunfollow'}));
  if(friend)rows.push(uiRow({label:esc(t('crew.unfriend')),raw:true,pic:uiPic('trash'),onclick:"SAF=null;unfriend('"+esc(h)+"','"+esc(o.name||h).replace(/'/g,'')+"')",cls:'safunfriend'}));
  sheet('<div class="safsheet">'+uiStack('<h3>@'+usr(h)+'</h3>',uiList(rows),uiBtn(t(o.back?'crew.back':'crew.cancel'),'safDone()'))+'</div>');
}
function safFriend(h){return(((CREWDATA.friends||{}).friends)||[]).some(function(f){return f.handle===h&&f.status==='accepted'})}
/* ---------- the "⋯" of a post (Ivan, 22 Dec) ----------
   «Ти повинен заблокувати користувача, коли ти переходиш на нього, не з поста. Пост ти можеш або приховати, або не
   показувати і вибрати чому, але там повинно бути і дуже багато інших функцій… why am I seeing this, not interested,
   report.» Useful things first: their workout as my own programme, their profile (where Block, Report the person,
   Unfriend and Unfollow are). Then what I see: why this post is here, mute the person, not interested. Report last. */
function safPost(){
  const o=SAF; if(!o)return;
  const h=o.handle, w=feedRow(o.id);
  const useful=[];
  if(!w||(w.exercises||[]).length)useful.push(uiRow({label:esc(t('crew.pm.save')),raw:true,pic:uiPic('clipboardPlus'),onclick:'safSave(this)',cls:'safsave'}));
  useful.push(uiRow({label:esc(t('compete.vs.open')),raw:true,pic:uiPic('barbell'),onclick:'safCompare()',cls:'safcompare',chev:true}));
  useful.push(uiRow({label:esc(t('crew.pm.profile')),raw:true,pic:uiPic('me'),onclick:'safProfile()',cls:'safprofile',chev:true}));
  sheet('<div class="safsheet safpost">'+uiStack('<h3>@'+usr(h)+'</h3>',uiList(useful),uiList([
    uiRow({label:esc(t('crew.pm.why')),raw:true,pic:uiPic('info'),onclick:'safWhySeen()',cls:'safseen',chev:true}),
    safMuteRow(h),
    uiRow({label:esc(t('crew.pm.hide')),raw:true,pic:uiPic('eyeOff'),onclick:'safHide(this)',cls:'safhide'}),
    uiRow({label:esc(t('crew.reportPost')),raw:true,pic:uiPic('warn'),onclick:'safReasons()',cls:'safreport',chev:true})]),
    uiBtn(t('crew.cancel'),'safDone()'))+'</div>');
}
function safMuted(h){return((CREWDATA.feed||{}).muted||[]).indexOf(h)>=0}
function safMuteRow(h){
  const on=safMuted(h);
  return uiRow({label:esc(t(on?'crew.pm.unmute':'crew.pm.mute')),raw:true,pic:uiPic(on?'sound':'soundoff'),onclick:'safMute('+!on+',this)',cls:'safmute'});
}
/* The true reason a post is in the Feed: the server puts there only friends' posts and those of people you follow,
   by date (worker/index.js GET feed). */
function safWhySeen(){
  const o=SAF; if(!o)return;
  sheet('<div class="safsheet safwhyseen">'+uiStack('<h3>'+esc(t('crew.pm.why'))+'</h3>',
    '<p>'+esc(t(o.friend?'crew.pm.whyFriend':'crew.pm.whyFollow',{h:o.handle}))+'</p>',
    '<p class="sm muted">'+esc(t(o.friend?'crew.pm.whyHowFriend':'crew.pm.whyHowFollow'))+'</p>',
    uiList([uiRow({label:esc(t('crew.pm.profile')),raw:true,pic:uiPic('me'),onclick:'safProfile()',cls:'safprofile',chev:true}),safMuteRow(o.handle)]),
    uiBtn(t('crew.back'),'safDraw()'))+'</div>');
}
function safProfile(){
  const o=SAF; if(!o)return;
  const w=feedRow(o.id); SAF=null;
  clProfOpen(o.handle,{name:o.name||o.handle,follow:!o.friend,chat:w&&w.chat||''});
}
function safCompare(){const o=SAF; if(!o)return; safDone();cpVsOpen(o.handle)}
/* The post is put away: off its own screen, back to where it was opened from. */
function safLeavePost(id){
  const top=NAV.length?NAV[NAV.length-1]:null;
  if(top&&top.screen==='post'&&top.params&&String(top.params.id)===String(id))back();
}
/* Not interested: out of my Feed on every device (the server keeps it), the friendship stays, nobody is told. */
async function safHide(el){
  const o=SAF; if(!o)return;
  try{
    await uiBusy(el,()=>api('feed/hide',{method:'POST',body:{id:o.id}}));
    if(SAF===o)safDone();
    safHideLocal(o);safLeavePost(o.id);renderBg();
    toast(t('crew.pm.hidden'),{kind:'ok',icon:'eyeOff',action:{label:t('crew.pm.undo'),fn:function(){safFeedUndo('feed/hide',{id:o.id})}}});
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safMute(on,el){
  const o=SAF; if(!o)return;
  const h=o.handle;
  try{
    await uiBusy(el,()=>api('feed/mute',{method:on?'POST':'DELETE',body:{handle:h}}));
    if(SAF===o)safDone();
    if(!on){await safFeedAgain();toast(t('crew.pm.unmuted'),{kind:'ok',icon:'sound'});return}
    const d=CREWDATA.feed;
    if(d&&Array.isArray(d.feed)){d.feed=d.feed.filter(function(w){return w.handle!==h});d.muted=(d.muted||[]).filter(function(x){return x!==h}).concat(h)}
    if(o.kind==='workout')safLeavePost(o.id);
    renderBg();
    toast(t('crew.pm.muted'),{kind:'ok',icon:'soundoff',action:{label:t('crew.pm.undo'),fn:function(){safFeedUndo('feed/mute',{handle:h})}}});
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safFeedUndo(route,body){
  try{await api(route,{method:'DELETE',body:body});await safFeedAgain()}catch(e){toast(safErr(e),{kind:'warn'})}
}
/* The Feed read again in place: the old list stays until the new one is here. */
async function safFeedAgain(){CREWDATA.feed=await api('feed');renderBg()}
/* Their workout as a programme of my own: the movements I have in the catalogue, as many working sets as they did,
   the catalogue's repetitions — never their weights. Then the usual question of how to run it, as "Save as a program"
   asks of my own workout (ui/plan-switch.js freeSave). */
function safPostDay(w){
  const slots=[];
  (w.exercises||[]).forEach(function(x){
    const e=feedEx(x).e; if(!e)return;
    const rr=repRange(e);
    slots.push({exId:e.id,sets:clamp(+x.sets||1,1,SLOT_MAX),repLow:rr[0],repHigh:rr[1],note:'',rest:null});
  });
  return{name:t('plans.freeDay'),slots:slots};
}
async function safSave(el){
  const o=SAF; if(!o)return;
  try{
    const w=POST&&POST.id===o.id&&POST.data?POST.data:(await uiBusy(el,()=>api('workout?id='+encodeURIComponent(o.id)))).workout;
    if(SAF!==o)return;
    const day=safPostDay(w), left=(w.exercises||[]).length-day.slots.length;
    if(!day.slots.length){toast(t('crew.pm.saveNone'),{kind:'warn'});return}
    safDone();
    const name=w.title||t('crew.workout');
    runOpen(planState({name:name,src:name,days:[day],kind:'custom',tpl:null,focus:null}));
    if(left>0)toast(t('crew.pm.saveLeft',{n:left}),{kind:'info'});
  }catch(e){toast(e&&e.status===404?t('crew.post.gone'):t('crew.err.other'),{kind:'warn'})}
}
async function safUnfollow(el){
  const o=SAF; if(!o)return;
  try{
    const r=await uiBusy(el,()=>api('follow',{method:'DELETE',body:{handle:o.handle}}));
    if(SAF===o)safDone();
    CL_REL[o.handle]=r.status;FIND.data=undefined;
    await safFeedAgain();
    toast(t('crew.unfollowed',{h:o.handle}),{kind:'ok'});
  }catch(e){toast(safErr(e),{kind:'warn'})}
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
  if(o.kind==='workout'){safPostReasons();return}
  const order=typeof MOD_LIST!=='undefined'?MOD_LIST:Object.keys(SAF_WHY);
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.why'))+'</h3>',
    uiList(order.filter(k=>SAF_WHY[k]).map(k=>uiRow({label:esc(t(SAF_WHY[k])),raw:true,sub:esc(t(SAF_WHYD[k])),
      onclick:"safSend('"+k+"',this)",cls:'safwhy','attr':'data-why="'+k+'"'}))),
    uiBtn(t('crew.back'),o.from?'safBackFrom()':'safDraw()'))+'</div>');
}
/* The reasons for a post, as Ivan listed them (domain/moderation.js MOD_LIST_POST), one line each. "I just don't like
   it" breaks no rule: it hides the post instead of reporting anyone. */
function safPostReasons(){
  const row=(k,l,fn)=>uiRow({label:esc(l),raw:true,onclick:fn,cls:'safwhy',attr:'data-why="'+k+'"'});
  sheet('<div class="safsheet safpostwhy">'+uiStack('<h3>'+esc(t('crew.pm.reportQ'))+'</h3>','<p class="sm muted">'+esc(t('crew.pm.reportAnon'))+'</p>',
    uiList([row('dislike',t('crew.pm.dislike'),'safHide(this)')].concat(MOD_LIST_POST.map(k=>row(k,t(k==='sexual'?'crew.pm.nudity':SAF_WHY[k]),"safSend('"+k+"',this)")))),
    uiBtn(t('crew.back'),'safDraw()'))+'</div>');
}
/* Thanks for a report on a post: it is hidden from the reporter already. Words of support after a report about
   self-harm; the profile, where the person can be blocked, is offered and not pushed. */
function safPostThanks(reason){
  sheet('<div class="safsheet safthanks">'+uiStack('<h3>'+esc(t('crew.pm.thanks'))+'</h3>','<p class="sm">'+esc(t('crew.pm.reported'))+'</p>',
    reason==='selfharm'?'<p class="sm safcare">'+esc(t('crew.pm.care'))+'</p>':'',
    '<p class="sm muted">'+esc(t('crew.pm.thanksHow'))+'</p>',
    uiBtn(t('crew.pm.profile'),'safThanksGo(true)'),uiBtn(t('crew.done'),'safThanksGo(false)','primary'))+'</div>');
}
function safThanksGo(profile){
  const o=SAF; if(!o){closeSheet();return}
  safDone();safLeavePost(o.id);
  if(profile)clProfOpen(o.handle,{name:o.name||o.handle,follow:!o.friend});
}
/* Back from the reasons for a message picked out of a conversation: the person's sheet again. */
function safBackFrom(){if(SAF&&SAF.from)SAF=SAF.from;safDraw()}
/* What was reported leaves the reporter's screen at once; the server hides it from them too. */
function safHideLocal(o){
  if(o.kind==='comment'&&POST&&Array.isArray(POST.comms)){
    POST.comms=POST.comms.filter(function(m){return m.id!==o.id});
    if(POST.data)POST.data.comments=POST.comms.length;
    commCount(POST.id,POST.comms.length);
  }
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
    if((o.kind==='workout'&&crewTab()==='feed')||o.kind==='comment')renderBg();
    if(o.kind==='workout'){safPostThanks(reason);return}
    sheet('<div class="safsheet safthanks">'+uiStack('<h3>'+esc(t('crew.done'))+'</h3>','<p class="sm">'+esc(t('crew.reported'))+'</p>',
      uiBtn(t('crew.block',{h:o.handle}),'safBlockAsk()','danger'),uiBtn(t('crew.done'),'safDone()','primary'))+'</div>');
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
function safErr(e){
  const k={'report.own':'crew.err.report.own','report.gone':'crew.err.report.gone','feed.gone':'crew.err.report.gone','report.many':'crew.err.report.many',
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
    /* and off their profile and their post, back to what they were opened from */
    NAV=NAV.filter(function(x){const p=x.params||{};
      return!((x.screen==='friend'&&p.handle===h)||(x.screen==='post'&&POST&&POST.data&&POST.data.handle===h&&String(p.id)===String(POST.id)))});
    CREWDATA={};seenSet('friends',null);seenSet('feed',null);setCrew(crewTab());if(typeof pulse==='function')pulse();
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
    if(crewTab()==='friends')render();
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
    if(crewTab()==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
async function safResolve(id,action,el){
  try{
    const go=()=>api('reports/resolve',{method:'POST',body:{id:id,action:action}});
    await (el?uiBusy(el,go):go());
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safReports();
    if(crewTab()==='friends')render();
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
  }else{TAB='me';crewSet('chats');NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}]}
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
/* A conversation: a full screen of its own, drawn by the Clean look (ui/crew-look.js). */
function viewChat(){return clChat()}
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
  /* with no keyboard, down to the bottom of the screen: iOS keeps the visible part short for a while after one (vvFloor, kit.js) */
  const kb=root.classList.contains('kb');
  const top=vv&&kb?Math.round(vv.offsetTop):0, hgt=vv?(kb?Math.round(vv.height):vvFloor()):window.innerHeight;
  v.style.top=top+'px'; v.style.height=hgt+'px';
  v.classList.toggle('kb',!!vv&&kb);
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
function chatThread(){return clThread()}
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
    if(e&&e.code==='chat.ask')toast(t('crew.chat.err'));
    else if(!safModErr(e))toast(e.message);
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
