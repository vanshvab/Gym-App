/* OVERHUMAN — the crew: feed, comments, friends, invite links, reporting and
   blocking, messages and joint sessions. Every request goes through api()
   (data/api.js). Moved out of data/api.js (audit D1).
*/

/* ============================================================
   SCREEN: crew
   ============================================================ */
let CREW='feed', CREWDATA={}, CREWBUSY={}, CHAT=null;
function viewCrew(){
  if(!signedIn())return'<div class="empty"><b>Потрібен акаунт</b>'+
    '<p class="sm">Тренування пишуться й без нього. Акаунт потрібен для друзів, стрічки, '+
    'повідомлень і спільних тренувань.</p>'+
    '<button class="btn primary" style="margin-top:16px" onclick="authSheet()">Увійти поштою</button></div>';
  let h='<div class="seg crewseg">'+
    [['feed','Стрічка'],['chats','Чати'],['friends','Друзі'],['invites','Разом']].map(([k,l])=>
    '<button aria-pressed="'+(CREW===k)+'" onclick="setCrew(\''+k+'\')">'+tr(l)+badge(pulseOf(k))+'</button>').join('')+'</div>';
  h+=pushNudge();
  const d=CREWDATA[CREW];
  if(d===undefined){
    if(!CREWBUSY[CREW]){CREWBUSY[CREW]=1;setTimeout(loadCrew,0)}
    return h+uiSkel(4);
  }
  /* Design audit V10: the reason, and a way to try again without leaving. */
  if(d===null)return h+'<div class="empty crewoff"><p class="sm">'+esc(t('crew.offline'))+'</p>'+uiBtn(t('crew.retry'),'setCrew(CREW)','primary')+'</div>';
  if(CREW==='feed')return h+renderFeed(d);
  if(CREW==='friends')return h+renderFriends(d);
  if(CREW==='invites')return h+renderInvites(d);
  return h+renderChats(d);
}
function setCrew(k){CREW=k;CREWDATA[k]=undefined;delete CREWBUSY[k];CHAT=null;render()}
async function loadCrew(){
  const k=CREW;
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{CREWDATA[k]=await api(route)}catch(e){CREWDATA[k]=null}
  delete CREWBUSY[k];
  if(CREW===k)renderBg();
}

/* ---------- feed ---------- */
function renderFeed(d){
  const f=d.feed||[];
  if(!f.length)return'<div class="empty"><b>Стрічка порожня</b>'+
    '<p class="sm">Тут зʼявляться твої тренування й тренування друзів. Додай когось у вкладці «Друзі».</p></div>';
  return f.map(w=>
    '<div class="card" style="margin-bottom:12px">'+
      '<div class="spread"><div class="favrow">'+avaFor(w.handle,w.name,w.ava)+'<div><b class="sm">'+esc(w.name)+'</b>'+
      (w.mine?' <span class="pill">ти</span>':'')+
      '<div class="tiny dim">@'+esc(w.handle)+' · '+fmtD(w.date)+'</div></div></div>'+
      (w.meso?'<span class="pill cool">'+esc(w.meso)+(w.week?' W'+w.week:'')+'</span>':'')+'</div>'+
      '<div style="font-family:var(--font-display);font-weight:800;font-size:17px;margin-top:10px">'+esc(w.title||'Тренування')+'</div>'+
      '<div class="row tiny muted" style="gap:18px;margin-top:8px">'+
      '<span>Час <b class="num">'+(w.duration_min||0)+' хв</b></span>'+
      '<span>Сети <b class="num">'+(w.sets||0)+'</b></span>'+
      (w.stim!=null?'<span>Стим. повт. <b class="num">'+w.stim+'</b></span>'
        :'<span>Обʼєм <b class="num">'+Math.round(w.volume_kg||0)+' кг</b></span>')+'</div>'+
      (w.exercises&&w.exercises.length?'<div class="tiny dim" style="margin-top:8px">'+
        w.exercises.map(e=>esc(e.sets+' × '+e.name)).join(' · ')+'</div>':'')+
      feedActions(w)+
      '</div>').join('');
}
/* The row under a workout. Icons, not worded buttons: three full-width
   buttons stacked under every card turned a feed into a column of calls to
   action, and a heart needs no label in any language. The count sits beside
   the glyph and is absent at zero, so an untouched card stays quiet.

   The liked heart is not filled. Nothing in this icon set is (see ui/icons.js):
   a filled glyph beside outlined ones reads as another family, so the pressed
   state is carried the same way the live tab carries it — full colour and a
   heavier stroke. */
function feedAct(on,name,n,label,call,colour){
  return'<button class="fact'+(on?' on':'')+'" aria-pressed="'+(on?'true':'false')+'" '+
    'aria-label="'+esc(tr(label))+'" onclick="'+call+'"'+
    (on&&colour?' style="color:'+colour+'"':'')+'>'+
    icon(name,21,0,on)+(n?'<span class="num tiny">'+n+'</span>':'')+'</button>';
}
function feedActions(w){
  return'<div class="facts">'+
    feedAct(w.liked,'heart',w.likes,'Лайк','toggleLike(\''+w.id+'\','+(w.liked?'false':'true')+')','var(--bad)')+
    feedAct(false,'comment',w.comments,'Коментарі','openComments(\''+w.id+'\')')+
    (w.mine?'':feedAct(false,'send',0,'Написати','openChat(\''+esc(w.handle)+'\')'))+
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
  let h='<h3>Коментарі</h3>';
  if(c.list===undefined)h+=uiWait('Завантажую…');
  else if(c.list===null)h+='<p class="muted sm center" style="padding:20px">'+esc(c.err||'Немає звʼязку.')+'</p>';
  else if(!c.list.length)h+='<p class="muted sm" style="margin:10px 0 0">Ще нічого не написано. Будь першим.</p>';
  else h+='<div class="stack" style="margin-top:12px;gap:14px">'+c.list.map(function(m){
    return'<div class="spread" style="align-items:flex-start;gap:10px"><div class="grow">'+
      '<b class="sm">'+usr(m.name)+'</b>'+(m.mine?' <span class="pill">ти</span>':'')+
      '<div class="tiny dim" style="margin-top:1px">@'+usr(m.handle)+' · '+esc(commWhen(m.at))+'</div>'+
      '<div class="sm" style="margin-top:5px;white-space:pre-wrap">'+usr(m.body)+'</div></div>'+
      (m.mine?'<button class="fact" aria-label="'+esc(tr('Видалити'))+'" onclick="delComment(\''+m.id+'\')">'+icon('trash',17)+'</button>'
        :'<button class="fact" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(m.handle)+'\',kind:\'comment\',id:\''+esc(m.id)+'\',back:\'comments\'})">'+icon('more',17)+'</button>')+
    '</div>';
  }).join('')+'</div>';
  /* The field is live even while the list loads: there is nothing to read
     first before you can write, and a disabled box would only say "wait". */
  h+='<div class="row" style="margin-top:16px">'+
    '<input type="text" id="comm_in" class="grow" maxlength="500" placeholder="'+esc(tr('Написати коментар'))+'" '+
    'value="'+esc(c.draft||'')+'" oninput="if(COMM)COMM.draft=this.value" '+
    'onkeydown="if(event.key===\'Enter\')sendComment()">'+
    '<button class="btn primary send" aria-label="'+esc(tr('Надіслати'))+'" onclick="sendComment()">'+icon('send',18)+'</button></div>';
  sheet(h);
}
/* "щойно / 14 хв / 3 год", then the date. A clock time under every line in a
   thread of four is noise; the age is what the reader wants. */
function commWhen(ts){
  const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return'щойно';
  if(s<3600)return Math.round(s/60)+' хв';
  if(s<86400)return Math.round(s/3600)+' год';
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
  }catch(e){c.draft=body;toast(e.message)}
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
    '<div class="tiny dim">Твій нікнейм</div><b class="sm">@'+esc(CL().user.handle)+'</b></div>'+
    '<button class="btn sm fadd" onclick="addFriendPrompt()">'+esc(t('crew.addFriend'))+'</button></div>'+
    '<button class="btn block" style="margin-top:12px" onclick="shareInvite()">'+icon('send',18)+'Поділитися лінком</button>'+
    '<p class="tiny muted" style="margin:10px 0 0">Лінк відкриє застосунок із уже вписаним нікнеймом. '+
    'Списку людей і пошуку в застосунку немає — інакше тебе не знайти.</p></div>';
  /* A person is one kit row: avatar, name and @handle that shorten with an ellipsis, and the actions on the
     right that never shrink or cover the text (a long name or code used to run under "Message"). Only the name
     and handle are ever drawn - never an email (test/friends-privacy.test.js). */
  const who=f=>({pic:avaFor(f.handle,f.name,f.ava,'fava-lg'),label:esc(f.name),sub:'@'+esc(f.handle),raw:true,cls:'crewrow'});
  const more=(f,friend)=>'<button class="iconbtn" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(f.handle)+'\','+
    (friend?'name:\''+esc(f.name).replace(/'/g,'')+'\',':'')+'kind:\'user\''+(friend?',friend:true':'')+'})">'+icon('more',16)+'</button>';
  if(inc.length)h+='<div class="sectitle" style="margin-top:18px">'+esc(t('crew.requestsIn'))+'</div>'+uiList(inc.map(f=>uiRow(Object.assign(who(f),{cls:'crewrow req',
    end:more(f,false)+'<span class="reqact"><button class="btn sm primary" onclick="respondFriend(\''+esc(f.handle)+'\',true)">'+esc(t('crew.accept'))+'</button>'+
      '<button class="btn sm ghost" onclick="respondFriend(\''+esc(f.handle)+'\',false)">'+esc(t('crew.decline'))+'</button></span>'}))));
  if(ok.length)h+='<div class="sectitle" style="margin-top:18px">'+esc(t('crew.friendsTitle'))+'</div>'+uiList(ok.map(f=>uiRow(Object.assign(who(f),{
    end:'<button class="btn sm" onclick="openChat(\''+esc(f.handle)+'\')">'+esc(t('crew.message'))+'</button>'+more(f,true)}))));
  if(out.length)h+='<div class="sectitle" style="margin-top:18px">'+esc(t('crew.requestsOut'))+'</div>'+uiList(out.map(f=>uiRow(Object.assign(who(f),{
    end:'<span class="pill">'+esc(t('crew.waiting'))+'</span>'}))));
  if(!fr.length)h+='<div class="empty"><b>Друзів ще немає</b><p class="sm">Додай когось за нікнеймом.</p></div>';
  /* Who is blocked, behind a tap; and, for the owner only, the reports to act on. */
  const extra=[];
  if(d.reports!=null)extra.push(uiRow({label:esc(t('crew.reports')),raw:true,value:String(d.reports),chev:true,onclick:'safReports()',cls:'safreports'}));
  if(d.blocked)extra.push(uiRow({label:esc(t('crew.blockedList')),raw:true,value:String(d.blocked),chev:true,onclick:'safBlockedSheet()',cls:'safblocked'}));
  if(extra.length)h+='<div class="safrows">'+uiList(extra)+'</div>';
  return h;
}
function addFriendPrompt(pre){
  sheet('<h3>Додати друга</h3><label class="field"><span>Нікнейм</span>'+
    '<input type="text" id="fr_h" placeholder="нікнейм" autocapitalize="off" value="'+esc(pre||'')+'"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="addFriend()">Надіслати запит</button>'+
    '<div id="fr_msg" class="tiny muted center" style="margin-top:10px"></div>');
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
  const data={title:'OVERHUMAN',text:tr('Додай мене в OVERHUMAN: @')+h,url:url};
  /* The system sheet where there is one: it reaches the messenger the two of
     them actually use, which no in-app list could guess. Clipboard otherwise,
     and the link shown in plain text if even that is refused, so the invite
     is never a button that silently does nothing. */
  try{ if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return} }
  catch(e){ if(e&&e.name==='AbortError')return }
  try{ await navigator.clipboard.writeText(url); toast('Лінк скопійовано'); return }catch(e){}
  sheet('<h3>Твій лінк</h3><p class="sm muted">Скопіюй і передай другові.</p>'+
    '<input type="text" class="block" readonly onclick="this.select()" value="'+esc(url)+'" style="margin-top:12px">');
}
/* A link opened on this device: ?add=handle. Consumed once and stripped from
   the URL, so a reload does not reopen the sheet, and held until there is an
   account to send the request from. */
let ADDWANT=null;
function inviteFromUrl(){
  const m=/[?&]add=([^&]+)/.exec(location.search||'');
  if(!m)return;
  let h=''; try{h=decodeURIComponent(m[1])}catch(e){h=m[1]}
  h=String(h).trim().replace(/^@/,'').toLowerCase();
  history.replaceState(null,'',location.pathname+location.hash);
  if(!/^[a-z0-9_.-]{2,32}$/.test(h))return;
  ADDWANT=h;
}
/* Called from the render loop: the sheet needs an account, and that may only
   arrive after the sign-in round trip. */
function inviteFlush(){
  if(!ADDWANT||!CL().token||!CL().user)return;
  const h=ADDWANT; ADDWANT=null;
  if(h===(CL().user.handle||'').toLowerCase()){toast('Це твій власний лінк');return}
  TAB='me';setCrew('friends');addFriendPrompt(h);
}
async function addFriend(){
  try{
    const r=await api('friends/request',{method:'POST',body:{handle:$('#fr_h').value}});
    closeSheet();
    toast(r.status==='accepted'?'Тепер ви друзі':r.status==='pending'?'Запит надіслано':'Ви вже друзі');
    setCrew('friends');pulse();
  }catch(e){$('#fr_msg').textContent=e.code==='block.first'?t('crew.blockFirst'):tr(e.message)}
}
async function respondFriend(handle,accept){
  try{
    const r=await api('friends/respond',{method:'POST',body:{handle,accept}});
    if(accept&&r.status==='accepted')toast(tr('Тепер ви друзі'));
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
  confirmSheet(tr('Видалити з друзів?'),'@'+handle+' · '+tr('Листування закриється. Додати знову можна новим запитом.'),'Видалити',function(){removeFriend(handle)});
}

/* ---------- reporting and blocking (worker/safety.js, App Store 1.2) ----------
   One sheet of actions for a person or something of theirs, then the next
   step drawn into the same sheet (a popup never opens over another): the
   reasons, then the thank-you with the offer to block. Choices only, no
   typing. o = {handle, name?, kind: 'workout'|'comment'|'user', id?,
   friend?, back?} — back:'comments' returns to the comments sheet once the
   report is sent. */
let SAF=null;
/* code → key, each key written out whole (test/strings.test.js) */
const SAF_WHY={spam:'crew.why.spam',abuse:'crew.why.abuse',sexual:'crew.why.sexual',hate:'crew.why.hate',violence:'crew.why.violence',other:'crew.why.other'};
const SAF_KIND={comment:'crew.kind.comment',message:'crew.kind.message',workout:'crew.kind.workout',user:'crew.kind.user'};
function safMore(o){SAF=o;safDraw()}
/* Where "Back" and "Done" return to: the comments sheet this came from, or nowhere. */
function safDone(){const o=SAF;SAF=null;if(o&&o.back==='comments'&&COMM)commDraw();else closeSheet()}
function safDraw(){
  const o=SAF; if(!o)return;
  const h=o.handle, rows=[];
  const what={workout:t('crew.reportPost'),comment:t('crew.reportComment'),user:t('crew.reportUser',{h:h})}[o.kind];
  if(what)rows.push(uiRow({label:esc(what),raw:true,pic:uiPic('warn'),onclick:'safReasons()',cls:'safreport'}));
  rows.push(uiRow({label:esc(t('crew.block',{h:h})),raw:true,pic:uiPic('close'),onclick:'safBlockAsk()',cls:'safblock'}));
  if(o.friend)rows.push(uiRow({label:esc(t('crew.unfriend')),raw:true,pic:uiPic('trash'),onclick:"SAF=null;unfriend('"+esc(h)+"','"+esc(o.name||h).replace(/'/g,'')+"')",cls:'safunfriend'}));
  sheet('<div class="safsheet">'+uiStack('<h3>@'+usr(h)+'</h3>',uiList(rows),uiBtn(o.back?'Назад':'Скасувати','safDone()'))+'</div>');
}
function safReasons(){
  const o=SAF; if(!o)return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.why'))+'</h3>',
    uiList(Object.keys(SAF_WHY).map(k=>uiRow({label:esc(t(SAF_WHY[k])),raw:true,onclick:"safSend('"+k+"',this)",cls:'safwhy','attr':'data-why="'+k+'"'}))),
    uiBtn('Назад','safDraw()'))+'</div>');
}
async function safSend(reason,el){
  const o=SAF; if(!o)return;
  try{
    await uiBusy(el,()=>api('reports',{method:'POST',body:{kind:o.kind,id:o.kind==='user'?o.handle:o.id,reason:reason}}));
    if(SAF!==o)return;
    sheet('<div class="safsheet safthanks">'+uiStack('<h3>'+esc(t('crew.done'))+'</h3>','<p class="sm">'+esc(t('crew.reported'))+'</p>',
      uiBtn(t('crew.block',{h:o.handle}),'safBlockAsk()','danger'),uiBtn(t('crew.done'),'safDone()','primary'))+'</div>');
  }catch(e){toast(safErr(e),{kind:'warn'})}
}
function safErr(e){
  const k={'report.own':'crew.err.report.own','report.gone':'crew.err.report.gone','report.many':'crew.err.report.many'}[e&&e.code];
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
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.blockedList'))+'</h3>',uiWait('Завантажую…'))+'</div>');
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
   it kept when it was reported. Remove takes the content; dismiss closes. */
async function safReports(){
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',uiWait('Завантажую…'))+'</div>');
  let list=null;
  try{list=(await api('reports')).reports||[]}catch(e){toast(safErr(e),{kind:'warn'});return}
  if(!$('#scrim .safsheet'))return;
  sheet('<div class="safsheet">'+uiStack('<h3>'+esc(t('crew.reports'))+'</h3>',
    list.length?list.map(r=>'<div class="card safrep">'+uiStack(
      '<b class="sm">'+esc(t(SAF_KIND[r.kind]||SAF_KIND.user))+'</b>',
      '<span class="tiny dim">'+esc(t('crew.reportBy',{by:r.by||'—',about:r.about||'—',why:t(SAF_WHY[r.reason]||SAF_WHY.other)}))+'</span>',
      '<p class="sm safcopy">'+usr(r.content||'')+'</p>',
      '<div class="k-chips">'+(r.kind==='user'?'':uiBtn(t('crew.remove'),"safResolve('"+esc(r.id)+"','remove',this)",'danger sm'))+
        uiBtn(t('crew.dismiss'),"safResolve('"+esc(r.id)+"','dismiss',this)",'sm')+'</div>')+'</div>').join('')
      :'<p class="sm muted">'+esc(t('crew.reportsNone'))+'</p>',
    uiBtn(t('crew.done'),'closeSheet()'))+'</div>');
}
async function safResolve(id,action,el){
  try{
    await uiBusy(el,()=>api('reports/resolve',{method:'POST',body:{id:id,action:action}}));
    CREWDATA.friends=undefined;delete CREWBUSY.friends;
    safReports();
    if(CREW==='friends')render();
  }catch(e){toast(safErr(e),{kind:'warn'})}
}

/* ---------- messages ---------- */
function renderChats(d){
  const t=(d.threads||[]).filter(x=>x.last_at||true);
  if(!t.length)return'<div class="empty"><b>Нема з ким листуватись</b><p class="sm">Додай друзів.</p></div>';
  return'<div class="card">'+t.map(x=>
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="openChat(\''+esc(x.handle)+'\')">'+
    '<span class="nm sm">'+esc(x.name||x.handle)+'</span>'+
    '<div class="tiny dim">'+(x.last_body?esc(String(x.last_body).slice(0,52)):'—')+'</div></button>'+
    badge(x.unread)+'</div>').join('')+'</div>';
}
async function openChat(handle){
  CHAT={handle,data:undefined};TAB='me';CREW='chats';
  NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}];render();
  try{CHAT.data=await api('messages?with='+encodeURIComponent(handle))}catch(e){CHAT.data=null}
  render();chatToEnd(false);
  if(typeof pulse==='function')pulse();
}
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
  const d=new Date(ts), t=new Date(), y=new Date(Date.now()-86400000);
  const same=(a,b)=>a.toDateString()===b.toDateString();
  if(same(d,t))return'Сьогодні';
  if(same(d,y))return'Вчора';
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
  const d=CHAT.data;
  /* A conversation is a full screen of its own, like every messenger's: its
     own header with Back, the thread scrolling in the middle and the field on
     the bottom edge — directly over the keyboard when it is open. It is
     pinned to the VISIBLE part of the screen (chatFit), so iOS opening the
     keyboard cannot push the field into the middle of the page with the tab
     bar floating over a black gap, which is what a page-flow chat did. */
  let h='<div class="chatv" id="chatv"><div class="chathead">'+
    '<button class="iconbtn plain chatback" aria-label="'+esc(tr('Чати'))+'" onclick="back()">'+icon('back',22)+'</button>';
  if(d===undefined)return h+'</div>'+uiWait('Завантажую…')+'</div>';
  if(d===null)return h+'</div><p class="muted sm center" style="padding:20px">Немає звʼязку.</p></div>';
  h+='<div class="grow chatwho"><b>'+usr(d.with.name)+'</b><span>@'+usr(d.with.handle)+'</span></div>'+
    '<button class="iconbtn plain" aria-label="'+esc(t('crew.more'))+'" onclick="safMore({handle:\''+esc(d.with.handle)+'\',kind:\'user\'})">'+icon('more',22)+'</button></div>';
  /* Messages still on their way out are shown in place, greyed, so the thread
     answers immediately and a slow network is visible rather than silent. */
  h+='<div class="thread" id="thread">'+chatThread()+'</div>';
  h+='<div class="composer"><textarea id="msg_in" rows="1" maxlength="2000" aria-label="'+esc(t('a11y.message'))+'" '+
     'placeholder="'+esc(tr('Напиши повідомлення'))+'" oninput="chatGrow(this)" '+
     'onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();sendMsg()}">'+
     esc(CHAT.draft||'')+'</textarea>'+
     '<button class="btn primary send" aria-label="'+esc(tr('Надіслати'))+'" onpointerdown="event.preventDefault()" onclick="sendMsg()">'+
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
  if(!v){root.classList.remove('chat-open');return}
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
  let h='';
  const d=CHAT.data, all=(d.messages||[]).concat(CHAT.pending||[]);
  if(!all.length)h+='<p class="muted sm center" style="padding:24px 0">Поки тиша.</p>';
  chatRuns(all).forEach(function(r){
    if(r.day)h+='<div class="bubt">'+esc(tr(r.day))+'</div>';
    const side=r.m.mine?'me':'you';
    const pos=r.first&&r.last?'solo':(r.first?'top':(r.last?'end':'mid'));
    h+='<div class="bub '+side+' '+pos+(r.first?' first':'')+(r.last?' tail':'')+'"'+
      (r.m.pending?' style="opacity:.55"':'')+'>'+usr(r.m.body)+'</div>';
    if(r.last)h+='<div class="bubw'+(r.m.mine?'':' you')+(r.m.pending?' pend':'')+'">'+
      (r.m.pending?uiWaitIn('Надсилаю…'):esc(chatWhen(r.m.at)))+'</div>';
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
function chatRedraw(){const t=$('#thread');if(t)t.innerHTML=tr(chatThread());else render()}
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
    toast(e.message);
  }
}

/* ---------- joint sessions ---------- */
function renderInvites(d){
  const inv=d.invites||[];
  let h='<button class="btn block primary" onclick="newInvite()">Покликати на тренування</button>';
  if(!inv.length)return h+'<div class="empty"><b>Запрошень немає</b>'+
    '<p class="sm">Признач час, місце — і поклич друзів. Кожен відповідає окремо.</p></div>';
  h+='<div style="height:16px"></div>';
  inv.forEach(i=>{
    const dt=new Date(i.starts_at);
    const when=dt.toLocaleDateString(LOC(),{weekday:'short',day:'2-digit',month:'short'})+
      ' · '+dt.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
    const going=i.guests.filter(g=>g.status==='going');
    h+='<div class="card" style="margin-bottom:12px">'+
      '<div class="spread"><div><div class="tiny dim">'+(i.is_host?'Ти кличеш':'Кличе @'+esc(i.host))+'</div>'+
      '<div style="font-family:var(--font-display);font-weight:800;font-size:17px;margin-top:4px">'+esc(when)+'</div></div>'+
      (i.my_status==='going'?'<span class="pill ok">йду</span>':
       i.my_status==='declined'?'<span class="pill bad">не йду</span>':
       i.is_host?'<span class="pill cool">host</span>':'<span class="pill warn">чекає</span>')+'</div>'+
      (i.place?'<div class="sm" style="margin-top:8px">'+esc(i.place)+'</div>':'')+
      (i.note?'<p class="tiny muted" style="margin:6px 0 0">'+esc(i.note)+'</p>':'')+
      '<div class="tiny dim" style="margin-top:9px">'+
        (going.length?'Йдуть: '+going.map(g=>esc(g.name||g.handle)).join(', '):'Поки ніхто не підтвердив')+
        ' · запрошено '+i.guests.length+'</div>';
    if(i.is_host)h+='<button class="btn sm ghost danger" style="margin-top:10px" onclick="cancelInvite(\''+i.id+'\')">Скасувати</button>';
    else h+='<div class="row" style="margin-top:10px">'+
      '<button class="btn sm primary grow" onclick="respondInvite(this,\''+i.id+'\',\'going\')">Йду</button>'+
      '<button class="btn sm grow" onclick="respondInvite(this,\''+i.id+'\',\'declined\')">Не зможу</button></div>';
    h+='</div>';
  });
  return h;
}
async function newInvite(){
  if(!CREWDATA.friends){try{CREWDATA.friends=await api('friends')}catch(e){}}
  const fr=((CREWDATA.friends||{}).friends||[]).filter(f=>f.status==='accepted');
  if(!fr.length){toast('Спочатку додай друзів');setCrew('friends');return}
  const d=new Date(Date.now()+86400000); d.setMinutes(0,0,0);
  const local=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  sheet('<h3>Спільне тренування</h3>'+
    '<label class="field"><span>Коли</span><input type="datetime-local" id="iv_at" value="'+local+'"></label>'+
    '<label class="field" style="margin-top:10px"><span>Де</span><input type="text" id="iv_pl" placeholder="Назва залу"></label>'+
    '<label class="field" style="margin-top:10px"><span>Нотатка</span><input type="text" id="iv_nt" placeholder="Що тренуємо"></label>'+
    '<div class="sectitle" style="margin-top:16px">Кого кличеш</div><div id="iv_g">'+
    fr.map(f=>'<div class="lrow"><button class="chk" id="g_'+esc(f.handle)+'" aria-checked="false" '+
      'onclick="var b=this;b.setAttribute(\'aria-checked\',b.getAttribute(\'aria-checked\')===\'true\'?\'false\':\'true\')">✓</button>'+
      '<span class="grow sm">'+esc(f.name||f.handle)+' <span class="dim">@'+esc(f.handle)+'</span></span></div>').join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="createInvite()">Надіслати запрошення</button>'+
    '<div id="iv_msg" class="tiny muted center" style="margin-top:10px"></div>');
}
async function createInvite(){
  const at=$('#iv_at').value; if(!at){toast('Обери час');return}
  const guests=[];
  Array.prototype.forEach.call($('#iv_g').querySelectorAll('.chk'),b=>{
    if(b.getAttribute('aria-checked')==='true')guests.push(b.id.slice(2));
  });
  if(!guests.length){$('#iv_msg').textContent=tr('Обери хоча б одного');return}
  try{
    await api('invites',{method:'POST',body:{starts_at:new Date(at).getTime(),
      place:$('#iv_pl').value,note:$('#iv_nt').value,guests}});
    closeSheet();toast('Запрошення надіслано');setCrew('invites');
  }catch(e){$('#iv_msg').textContent=tr(e.message)}
}
/* The answer is said either way: the button turns while it is sent, a toast
   confirms it, and a refusal or a lost connection is a toast with the reason. */
async function respondInvite(btn,id,status){
  try{
    await uiBusy(btn,()=>api('invites/respond',{method:'POST',body:{id,status}}));
    toast(status==='going'?'Відповідь надіслано: йду':'Відповідь надіслано: не зможу',{kind:'ok'});
    setCrew('invites');
  }catch(e){toast(e.message||apiSay('net.failed',{n:0}),{kind:'bad'})}
}
function cancelInvite(id){
  confirmSheet('Скасувати тренування?','Запрошені побачать, що його більше немає.','Скасувати',async function(){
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
  inviteFromUrl();
  if(ADDWANT&&typeof render==='function')setTimeout(function(){inviteFlush();render()},0);
});
