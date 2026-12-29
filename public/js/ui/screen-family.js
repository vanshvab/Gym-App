/* OVERHUMAN — a family and its one shopping list: the screens (Ivan, 28 Dec: «створити сімʼю в нашому Overhuman і
   бачити там, умовно, свою дружину, що вона хоче купити»; «цей список покупок має бути професійний, як найкращих апок»).
   The three pictures he approved that day: project files family-shop-2026-12-28/1-create-join, 2-shared-list,
   3-remove-leave-v2. Every person is their profile photo or our animal, never letters (12:32: «Реальні фото людей,
   або наші тварини мають підтягуватись»); a family is up to five people (08:33).

   The list on screen is Food › Shopping (ui/screen-recipes.js viewRcpShopTab), which hands over to viewFamShopTab here
   while the person is in a family. The person's own list stays in ST as it was, for the day they leave.
     'family'    who is in it, what it sees and never sees, invite, remove, leave
     'faminvite' friends to invite, or a link for one person
     'famlog'    what changed in 30 days, with Put back
     'famitem'   one line: how much the person needs, who added it, take it off
   Data: data/family.js (network), core/family-keep.js (this phone's copy and the changes waiting). */
const famMe=()=>CL().user&&CL().user.handle||'';
function famAva(h,cls){const p=famPerson(h)||{};return avaFor(h,p.name||h,p.ava||0,cls)}
function famName(h){if(!h)return'';if(h===famMe())return t('family.you');const p=famPerson(h);return p?p.name:h}
/* A person's name and what someone typed are never translated (the page's translator, and the test of the Ukrainian
   screens): famU wraps one, famT writes a sentence with its names wrapped. Both return HTML. */
const famU=v=>'<span translate="no">'+esc(v)+'</span>';
function famT(k,p){
  const q={},m=[];Object.keys(p||{}).forEach(function(x){if(typeof p[x]==='string'){q[x]='\u0001'+m.length+'\u0002';m.push(p[x])}else q[x]=p[x]});
  return esc(t(k,q)).replace(/\u0001(\d+)\u0002/g,function(_,i){return famU(m[+i])});
}
const famTo=it=>({key:it.id,base:it.b||null,own:it.f||null,txt:it.t||'',g:+it.g||0,n:+it.n||0,from:[]});
function famOpen(){TAB='food';NAV=[];viewSet('food.scope','shop');go('family')}
let FAMSEEN=0;
/* Fetched when a family screen is drawn, at most every few seconds; the answer redraws in the background. */
function famFresh(){const now=Date.now();if(now-FAMSEEN<4000)return;FAMSEEN=now;setTimeout(famLoad,0)}

/* ---------- on the list, before a family: the way in, and an invitation that came ---------- */
function famEntry(){
  if(typeof signedIn!=='function'||!signedIn())return'';
  famFresh();
  const k=famKeep(), inc=(k.incoming||[])[0];
  if(k.out){famKeepSet({out:0});setTimeout(function(){toast(t('family.outNote'),{kind:'info'})},0)}   // taken out on another phone: told once
  if(inc)return famCard(inc);   // the card says it all; the way in comes back once it is answered
  const row=uiList([uiRow({raw:true,cls:'fam-entry',pic:uiPic('crew'),label:esc(t('family.share')),sub:esc(t('family.shareSub',{n:k.max||5})),onclick:"go('family')",chev:true})]);
  return row;
}
function famCard(inc){
  const mine=recipeShopItems().filter(function(it){return!recipeGot(it.key)}).length;
  return'<div class="k-card fam-card" role="group" aria-labelledby="fam_ct">'+
    '<div class="fam-avas" aria-hidden="true">'+avaFor(famMe(),famMe(),0)+'<span class="fam-plus">'+icon('plus',14)+'</span>'+avaFor(inc.from.handle,inc.from.name,inc.from.ava||0)+'</div>'+
    '<h3 class="fam-ct" id="fam_ct">'+famT('family.card',{name:inc.from.name})+'</h3>'+
    '<p class="sm muted fam-cs">'+esc(t('family.cardSub'))+'</p>'+
    (mine?uiList([uiRow({raw:true,cls:'fam-mine rcp-wrap',label:esc(t('family.cardMine',{n:mine})),
      end:'<button type="button" class="pp-sw" id="fam_mine" role="switch" aria-checked="'+(viewOf('fam.mine',1)===1)+'" aria-label="'+esc(t('family.cardMine',{n:mine}))+'" onclick="famMineSet()"><i class="sw" aria-hidden="true"></i></button>'})],t('family.cardMineT')):'')+
    '<div class="k-stack">'+uiBtn(t('family.join'),"famJoinTap(this,'"+esc(inc.id)+"')",'primary')+uiBtn(t('family.notNow'),"famNoTap(this,'"+esc(inc.id)+"')",'')+'</div></div>';
}
function famMineSet(){viewSet('fam.mine',viewOf('fam.mine',1)===1?0:1);haptic('tap');render()}
function famErr(e){
  const c=e&&(e.code||e.data&&e.data.error);
  toast(c==='family.have'?t('family.haveOne'):c==='family.gone'?t('family.gone'):c==='family.full'?t('family.isFull',{n:famKeep().max||5}):t('family.failed'),{kind:'warn'});
}
function famJoinTap(el,id){
  uiBusy(el,async function(){
    try{await famRespond(id,true,viewOf('fam.mine',1)===1);haptic('success');toast(t('family.joined'),{kind:'ok'})}catch(e){famErr(e)}
    render();
  });
}
function famNoTap(el,id){uiBusy(el,async function(){try{await famRespond(id,false)}catch(e){famErr(e)}render()})}

/* ---------- the shared list ---------- */
function viewFamShopTab(){
  famFresh(); famPollSync(true); setTimeout(rcpWakeSync,0);
  const k=famKeep(), lines=famLines().filter(function(x){return x.on}), me=famMe();
  const others=((k.fam&&k.fam.members)||[]).filter(function(m){return!m.me});
  const left=lines.filter(function(x){return!x.got}), bag=lines.filter(function(x){return x.got});
  const head='<button type="button" class="k-card fam-head" onclick="go(\'family\')" aria-label="'+esc(t('family.openFam'))+'">'+
    '<span class="fam-avas" aria-hidden="true">'+((k.fam&&k.fam.members)||[]).slice(0,5).map(function(m){return avaFor(m.handle,m.name,m.ava||0)}).join('')+'</span>'+
    '<span class="k-main"><span class="k-label">'+esc(t('family.title'))+'</span>'+
      '<span class="k-sub">'+(others.length?others.map(function(m){return famU(m.name)}).join(', '):esc(t('family.sharedAlone')))+' · '+esc(t('family.inBag',{got:bag.length,all:lines.length}))+'</span></span>'+icon('fwd',14)+
    (lines.length?'<span class="fam-bar" aria-hidden="true"><i style="--p:'+Math.round(100*bag.length/lines.length)+'%"></i></span>':'')+'</button>';
  const off=FAMOFF||(typeof navigator!=='undefined'&&navigator.onLine===false);
  const note=off?'<div class="k-card fam-off" role="status">'+uiPic('warn')+'<p class="sm">'+esc(t('family.offline'))+'</p></div>':'';
  const add='<button type="button" class="rcp-shopadd" onclick="rcpShopFind()">'+icon('plus',20)+'<span>'+esc(t('recipes.shopAddOwn'))+'</span></button>';
  const groups=RCP_GRPS.map(function(g){return[g,left.filter(function(x){return rcpShopGrp(famTo(x))===g})]}).filter(function(x){return x[1].length});
  const log=uiList([uiRow({raw:true,pic:uiPic('clock'),label:esc(t('family.changes')),onclick:"go('famlog')",chev:true})]);
  if(!lines.length)return uiBlocks([head,note,add,'<div class="rcp-none"><p class="sm muted">'+esc(t('recipes.shopEmpty'))+'</p>'+uiBtn(t('recipes.shopToRecipes'),'rcpShopRecipes()','')+'</div>',rcpShopAgainBlock(),log]);
  return uiBlocks([head,note,add].concat(
    groups.map(function(x){return'<div class="rcp-block"><h3 class="sectitle">'+esc(t(RCP_GRP_T[x[0]]))+'</h3>'+uiList(x[1].map(famRow))+'</div>'}),
    bag.length?['<div class="rcp-block rcp-bag"><h3 class="sectitle">'+esc(t('recipes.shopBagT',{n:bag.length}))+'</h3>'+uiList(bag.map(famRow))+'</div>']:[],
    [log,'<div class="k-stack endact">'+uiBtn(t('recipes.shopClear'),'famNewList()','')+'</div>']));
}
/* One line: what, how much, and whose; the person's own lines carry no name (the picture of step 2: «Твоє без підпису»). */
function famRow(x){
  const it=famTo(x), a=rcpShopAmt(it), me=famMe(), on=!!x.got;
  let who='';
  if(on)who=x.also?famT('family.inBagBoth',{a:famName(x.gotBy),b:famName(x.also)}):famT('family.inBagBy',{name:famName(x.gotBy)});
  else if(x.by&&x.by!==me&&x.by!=='erased')who=famT('family.addedBy',{name:famName(x.by)});
  const face=on?x.gotBy:x.by!==me?x.by:'';
  const sub=(x.wait?'<span class="fam-wait">'+icon('clock',12)+esc(t('family.pending'))+'</span>':'')+
    (who?'<span class="fam-who">'+(face&&face!=='erased'?famAva(face,'fam-mini'):'')+who+'</span>':'')+
    (x.rc&&x.rc.length&&!on?'<span>'+esc(x.rc.join(' · '))+'</span>':'');
  return'<div class="k-row rcp-ing rcp-ck rcp-shrow'+(on?' on':'')+'">'+
    '<button type="button" class="rcp-tick" translate="no" aria-pressed="'+on+'" aria-label="'+esc(t('family.gotLabel',{name:rcpShopName(it),amount:a||'—'}))+'" onclick="famGot('+esc(JSON.stringify(x.id))+')"><span class="rcp-box" aria-hidden="true">'+(on?icon('check',16):'')+'</span></button>'+
    '<button type="button" class="rcp-shopit" onclick="go(\'famitem\',{k:'+esc(JSON.stringify(x.id))+'})">'+
      '<span class="k-pic">'+rcpShopPic(it)+'</span>'+
      '<span class="k-main"><span class="k-label">'+(it.txt?'<span translate="no">'+usr(it.txt)+'</span>':fName(rcpShopFood(it)))+'</span>'+(sub?'<span class="k-sub fam-sub">'+sub+'</span>':'')+'</span>'+
      (a?'<b class="rcp-g num">'+esc(a)+'</b>':'')+'</button></div>';
}
const famLine=id=>famLines().find(function(x){return x.id===id});
/* A tick: in the bag for everyone, with an Undo, as a tap by mistake is easy in a shop. */
function famGot(id){
  const x=famLine(id); if(!x)return;
  const on=!x.got; famDo({op:'got',id:id,on:on?1:0}); haptic('tap'); render();
  if(on)toast(t('recipes.shopInBag',{name:rcpShopName(famTo(x))}),{action:{label:t('recipes.shopUndo'),fn:function(){famDo({op:'got',id:id,on:0});render()}}});
}
function famNewList(){confirmSheet(t('family.newQ'),t('family.newBody'),t('recipes.shopClearOk'),function(){famDo({op:'new'});render()})}
/* What goes on the list while in a family goes on the family's; the person's own list is not touched. */
function famPut(f,g){
  const k=shopKeyOf(f), base=k.indexOf('own:')!==0, x=famLine(k);
  famDo({op:'put',id:k,data:{b:base?k:undefined,f:base?undefined:foodCore(f),name:baseName(f)},g:g>0?Math.round(g):(x&&x.mine)||0,n:x&&x.n||0});
  return k;
}
function famPutText(s){
  const v=String(s||'').trim().replace(/\s+/g,' ').slice(0,60); if(!v)return'';
  const k=shopTxtKey(v); famDo({op:'put',id:k,data:{t:v,name:v}}); return k;
}
/* A recipe put on the list: each of its ingredients, with what the person's portions need on top of what they had. */
function famPutRecipe(id,n){
  const r=recipeNow(recipeById(id)); if(!r)return;
  r.items.forEach(function(x){
    if(!x[2]&&x[0]==='water')return;
    const own=x[2]||null, k=own?'own:'+foodKey(own):x[0], was=famLine(k), g=Math.round(x[1]*n)+((was&&was.on&&!was.got&&was.mine)||0);
    famDo({op:'put',id:k,data:{b:own?undefined:x[0],f:own||undefined,name:baseName(own||baseById(x[0])),rc:[rcpName(id)]},g:g});
  });
}

/* ---------- one line ---------- */
function viewFamItem(){
  const p=NAV[NAV.length-1].params||{}, x=famLine(p.k);
  if(!x||!x.on)return navDropDead(/^famitem$/);
  const it=famTo(x), pcs=!!x.n, mine=pcs?x.n:x.mine, rest=(+x.g||0)-(+x.mine||0);
  const who=[x.by&&x.by!=='erased'?uiRow({raw:true,pic:famAva(x.by),label:famT('family.addedBy',{name:famName(x.by)})}):'',
    x.got&&x.gotBy?uiRow({raw:true,pic:famAva(x.gotBy),label:x.also?famT('family.inBagBoth',{a:famName(x.gotBy),b:famName(x.also)}):famT('family.inBagBy',{name:famName(x.gotBy)})}):''].filter(Boolean);
  const body='<div class="k-stack">'+(who.length?uiList(who):'')+
    (rest>0&&!pcs?'<p class="sm muted rcp-p">'+esc(t('recipes.shopFromRcp',{g:fmtNum(Math.round(rest))}))+'</p>':'')+
    fdPadField('fi_q',t(rest>0&&!pcs?'recipes.shopMore':'recipes.shopHowMuch'),mine?fmtNum(mine):'','uiDirty(this)')+uiHidden('fi_u',pcs?'n':'g')+
    uiChips([['g',t('recipes.shopUnitG')],['n',t('recipes.shopUnitN')]],pcs?'n':'g','famUnit')+
    uiList([uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('trash'),label:esc(t('recipes.shopOff')),onclick:'famOff('+esc(JSON.stringify(x.id))+')'})])+'</div>';
  setTimeout(function(){uiFormDraft('famitem:'+x.id,'#view')},0);
  return uiScreen({title:rcpShopName(it),compact:true,body:body,bar:'<button type="button" class="k-btn primary k-idle" data-save onclick="famItemSave()">'+esc(t('recipes.shopSave'))+'</button>'});
}
function famUnit(u){
  const h=$('#fi_u'); if(!h)return; h.value=u;
  [].forEach.call(document.querySelectorAll('#view .k-chips .k-chip'),function(c,i){const on=(i===0?'g':'n')===u;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)});
  uiDirty(h);
}
function famItemSave(){
  const id=(NAV[NAV.length-1].params||{}).k, x=famLine(id); if(!x)return;
  const q=decNum(($('#fi_q')||{}).value)||0, u=($('#fi_u')||{}).value==='n'?'n':'g';
  famDo({op:'put',id:id,data:{b:x.b,f:x.f,t:x.t,name:x.name||x.t||''},g:u==='g'&&q>0?Math.round(q):0,n:u==='n'&&q>0?Math.round(q):0});
  uiFormDone('famitem:'+id);haptic('success');navBack();
}
function famOff(id){
  confirmSheet(t('recipes.shopOffQ'),'',t('recipes.shopDropOk'),function(){famDo({op:'off',id:id});uiFormDone('famitem:'+id);navBack()});
}

/* ---------- the family ---------- */
function viewFamily(){
  famFresh();
  const k=famKeep(), f=k.fam, max=k.max||5;
  if(!f){
    const inc=(k.incoming||[])[0];
    return uiScreen({title:t('family.title'),body:uiBlocks([inc?famCard(inc):'',
      uiList([uiRow({raw:true,cls:'rcp-wrap',pic:famAva(famMe()),label:esc(t('family.you')),sub:esc(t('family.createSub'))})]),
      '<div class="k-stack">'+uiBtn(t('family.create'),'famCreateTap(this)','primary')+'</div>',famSees()])});
  }
  const mem=(f.members||[]).map(function(m){
    const sub=m.me?(m.runs?t('family.youRun'):''):m.runs?t('family.runs'):'';
    return uiRow({raw:true,cls:'fam-mem',pic:avaFor(m.handle,m.name,m.ava||0),label:m.me?esc(t('family.you')):famU(m.name),sub:sub?esc(sub):'',
      end:f.mine&&!m.me?'<button type="button" class="iconbtn plain" translate="no" aria-label="'+esc(t('family.remove',{name:m.name}))+'" onclick="famRemoveAsk('+esc(JSON.stringify(m.handle))+')">'+icon('trash',20)+'</button>':''});
  }).concat((f.sent||[]).map(function(s){
    return uiRow({raw:true,cls:'fam-mem',pic:s.link?uiPic('share'):avaFor(s.handle,s.name,s.ava||0),label:s.link?esc(t('family.linkT')):famU(s.name),sub:esc(s.link?t('family.linkWaiting'):t('family.waiting')),
      end:f.mine?'<button type="button" class="iconbtn plain"'+(s.link?'':' translate="no"')+' aria-label="'+esc(s.link?t('family.cancelLink'):t('family.cancelInv',{name:s.name}))+'" onclick="famCancelTap(this,'+esc(JSON.stringify(s.id))+')">'+icon('close',20)+'</button>':''});
  }));
  const n=(f.members||[]).length+(f.sent||[]).length;
  return uiScreen({title:t('family.title'),body:uiBlocks([
    uiList(mem,t('family.people',{n:(f.members||[]).length,max:max})),
    f.mine?(n<max?'<div class="k-stack">'+uiBtn(t('family.invite'),"go('faminvite')",'primary')+'</div>':'<p class="sm muted">'+esc(t('family.full',{n:max}))+'</p>'):'',
    famShared(),
    famSees(),
    '<div class="k-stack endact">'+uiBtn(t('family.leave'),'famLeaveAsk()','')+'</div>'])});
}
/* What the family shares, the way iPhone's Family Sharing lists its features: today the shopping list, opened by a tap.
   The page is reached from Settings and from Friends too (Ivan, 28 Dec: «має бути сімʼя, сімейний доступ. Як в айфоні
   плюс-мінус»), so it says what is shared without the list around it. */
function famShared(){
  const lines=famLines().filter(function(x){return x.on}), bag=lines.filter(function(x){return x.got});
  return uiList([uiRow({raw:true,cls:'fam-shop',pic:uiPic('bag'),label:esc(t('family.shopRow')),
    sub:esc(lines.length?t('family.inBag',{got:bag.length,all:lines.length}):t('family.shopEmpty')),onclick:'famShopGo()',chev:true,attr:'id="fam_shop"'})].concat(typeof liveFamRows==='function'?liveFamRows():[]),t('family.sharedT'));  // where you are, while LIVE_UI (ui/live-share.js)
}
/* To the list: Back when the family page was opened from it, otherwise Food › Shopping as its own tab. */
function famShopGo(){
  if(TAB==='food'&&NAV.length===1&&viewOf('food.scope','')==='shop'){navBack();return}
  viewSet('food.scope','shop');setTab('food');
}
/* The row on Settings and on Friends: the family's faces when there is one, and how many of five. */
function famRowValue(){
  const k=famKeep(), f=k.fam;
  return f?t('family.people',{n:(f.members||[]).length,max:k.max||5}):t('family.setUp');
}
function famSettingsRow(){
  if(typeof signedIn!=='function'||!signedIn())return'';
  famFresh();
  return stRow({ic:'crew',label:t('family.title'),value:famRowValue(),onclick:"go('family')",attr:'id="p_fam"'});
}
function famFriendsRow(){
  famFresh();
  return uiRow({label:esc(t('family.title')),raw:true,pic:uiPic('crew'),end:'<span class="k-value">'+esc(famRowValue())+'</span>',onclick:"go('family')",chev:true,attr:'id="cl_fam"'});
}
function famSees(){
  return'<div class="k-stack">'+uiList([t('family.sees1'),t('family.sees2')].map(function(s){return uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('check'),label:esc(s)})}),t('family.seesT'))+
    uiList([uiRow({raw:true,cls:'rcp-wrap',pic:uiPic('lock'),label:esc(t('family.never1'))})],t('family.neverT'))+'</div>';
}
function famCreateTap(el){uiBusy(el,async function(){try{await famCreate();haptic('success')}catch(e){famErr(e)}render()})}
function famCancelTap(el,id){uiBusy(el,async function(){try{await famCancel(id)}catch(e){famErr(e)}render()})}
function famRemoveAsk(h){
  const m=((famKeep().fam||{}).members||[]).find(function(x){return x.handle===h}); if(!m)return;
  confirmSheet(t('family.removeQ',{name:m.name}),t('family.removeBody',{name:m.name}),t('family.removeOk'),async function(){
    try{await famRemove(h);haptic('success');toast(t('family.removed',{name:m.name}),{kind:'ok'})}catch(e){famErr(e)}render();
  });
}
/* Leaving: the one who runs it names who runs it next (a short choice, so a sheet); anyone else confirms. */
function famLeaveAsk(){
  const f=famKeep().fam; if(!f)return;
  const rest=(f.members||[]).filter(function(m){return!m.me});
  if(f.mine&&rest.length>1){
    window.__famTo=function(h){closeSheet();famLeaveDo(h)};
    sheet('<h3>'+esc(t('family.leaveTo'))+'</h3><p class="muted sm">'+esc(t('family.leaveBody'))+'</p>'+
      uiList(rest.map(function(m){return uiRow({raw:true,pic:avaFor(m.handle,m.name,m.ava||0),label:famU(m.name),onclick:'window.__famTo('+esc(JSON.stringify(m.handle))+')',chev:true})})));
    return;
  }
  confirmSheet(t('family.leaveQ'),rest.length?t('family.leaveBody'):t('family.leaveLast'),t('family.leaveOk'),function(){famLeaveDo(rest[0]&&rest[0].handle)});
}
async function famLeaveDo(to){
  try{await famLeave(to);haptic('success');toast(t('family.left'),{kind:'ok'})}catch(e){famErr(e)}
  NAV=[];render();
}

/* ---------- inviting ---------- */
let FAMFRIENDS=null;
function viewFamInvite(){
  const f=famKeep().fam; if(!f)return navDropDead(/^faminvite$/);
  if(FAMFRIENDS===null){FAMFRIENDS=[];api('friends').then(function(r){FAMFRIENDS=(r&&r.friends||[]).filter(function(x){return x.status==='accepted'});renderBg()}).catch(function(){})}
  const inF={}, sent={}; (f.members||[]).forEach(function(m){inF[m.handle]=1}); (f.sent||[]).forEach(function(s){if(s.handle)sent[s.handle]=1});
  const rows=FAMFRIENDS.map(function(x){
    const end=inF[x.handle]?'<span class="k-value">'+esc(t('family.inFam'))+'</span>':sent[x.handle]?'<span class="k-value fam-sent">'+icon('check',16)+esc(t('family.invited'))+'</span>':
      '<button type="button" class="k-btn fam-sm" translate="no" aria-label="'+esc(t('family.inviteName',{name:x.name}))+'" onclick="famInviteTap(this,'+esc(JSON.stringify(x.handle))+','+esc(JSON.stringify(x.name))+')">'+esc(t('family.invite'))+'</button>';
    return uiRow({raw:true,pic:avaFor(x.handle,x.name,x.ava||0),label:famU(x.name),sub:famU('@'+x.handle),end:end});
  });
  return uiScreen({title:t('family.inviteT'),compact:true,body:uiBlocks([
    rows.length?uiList(rows,t('family.friendsT')):'<p class="sm muted">'+esc(t('family.noFriends'))+'</p>',
    uiList([uiRow({raw:true,pic:uiPic('share'),label:esc(t('family.linkT')),sub:esc(t('family.linkSub')),onclick:'famLinkTap(this)',chev:true})],t('family.notYetT')),
    '<p class="sm muted">'+esc(t('family.linkNote'))+'</p>'])});
}
function famInviteTap(el,h,name){uiBusy(el,async function(){try{await famInvite(h);haptic('success');toast(t('family.sentTo',{name:name}),{kind:'ok'})}catch(e){famErr(e)}render()})}
function famLinkTap(el){
  uiBusy(el,async function(){
    let tok=null; try{tok=await famLinkMake()}catch(e){famErr(e);return}
    if(!tok)return;
    const url=location.origin+'/?family='+tok, text=t('family.linkShare');
    try{if(navigator.share){await navigator.share({text:text,url:url});return}}catch(e){if(e&&e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(text+' '+url);toast(t('family.linkCopied'),{kind:'ok'})}catch(e){toast(url)}
  });
}

/* ---------- what changed ---------- */
const FAM_LOG={add:'family.log.add',qty:'family.log.qty',got:'family.log.got',ungot:'family.log.ungot',off:'family.log.off',back:'family.log.back',
  new:'family.log.new',join:'family.log.join',left:'family.log.left',out:'family.log.out'};
function viewFamLog(){
  famFresh();
  const k=famKeep(), log=Array.isArray(k.log)?k.log:[], lines=famLines(), now=new Date();
  const day=ts=>{const d=new Date(ts),z=n=>(n<10?'0':'')+n;return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())};
  const td=day(now), yd=day(new Date(now.getTime()-864e5)), by={}, order=[];
  log.forEach(function(l){const d=day(l.at);if(!by[d]){by[d]=[];order.push(d)}by[d].push(l)});
  const lists=order.map(function(d){
    const head=d===td?t('family.today'):d===yd?t('family.yesterday'):fmtD(d);
    return uiList(by[d].map(function(l){
      const who=l.who?famName(l.who):t('family.erased'), x=l.id?lines.find(function(y){return y.id===l.id}):null;
      const back=l.kind==='off'&&x&&!x.on;
      return uiRow({raw:true,cls:'rcp-wrap',pic:l.who?famAva(l.who):uiPic('me'),label:famT(FAM_LOG[l.kind]||'family.log.qty',{item:l.name||'',name:who}),
        end:back?'<button type="button" class="k-btn fam-sm" translate="no" aria-label="'+esc(t('family.putBackName',{item:l.name||''}))+'" onclick="famBack('+esc(JSON.stringify(l.id))+','+esc(JSON.stringify(l.name||''))+')">'+esc(t('family.putBack'))+'</button>':
          '<span class="k-value num">'+esc(new Date(l.at).toTimeString().slice(0,5))+'</span>'});
    }),head);
  });
  return uiScreen({title:t('family.logT'),compact:true,body:lists.length?uiBlocks(lists):'<p class="sm muted">'+esc(t('family.logNone'))+'</p>'});
}
function famBack(id,name){famDo({op:'back',id:id});haptic('success');render();toast(t('family.wasBack',{item:name}),{kind:'ok'})}

/* While the list is on screen: fetched now and then, and at once when the connection comes back. */
let FAMPOLL=null;
function famPollSync(on){
  if(on&&!FAMPOLL&&famIn())FAMPOLL=setInterval(function(){if(!document.hidden)famLoad()},FAMILY_POLL_MS);
  if(!on&&FAMPOLL){clearInterval(FAMPOLL);FAMPOLL=null}
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('online',function(){if(famIn())famSend(true).then(famRedraw)});
  window.addEventListener('load',function(){
    const m=/[?&]family=([A-Za-z0-9]{16,80})/.exec(location.search||'');
    if(m){famLinkKeep(m[1]);history.replaceState(null,'',location.pathname+location.hash)}
    setTimeout(function(){if(signedIn())famJoinKept().then(function(r){if(r&&!r.error&&typeof famOpen==='function')famOpen();famLoad()})},400);
  });
}
