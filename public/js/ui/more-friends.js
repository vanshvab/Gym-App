/* OVERHUMAN — Friends on More: what is live in there, and Bring a friend.

   Ivan, 22 Dec: «Friends можна виділити якимось певним кольором… Зробити його
   привабливішим, зрозумілішим, що туди треба заходити»; of the two pictures he
   chose variant 2: faces, the latest friend's workout, a request accepted on
   the card, and with no friends yet three reasons and «Привести друга».
   «Привести друга» stands high up, where the owner also has Admin.

   Nothing new is asked of the server: the two answers the Friends screens
   already read (GET friends, GET feed), kept where they keep them (CREWDATA).
   The server leaves out whoever is blocked either way and whatever a person
   does not share, so this file only narrows further: a face is an accepted
   friend's, a workout is a friend's (never one's own, nor of someone only
   followed). A load that fails says nothing: the card stays a door. */
const FR_FRESH=60e3, FR_RETRY=5e3;
let FRM={tok:null,at:0,busy:false};
/* Asked when More is drawn, at most once a minute; sooner when the pulse counts a request the list lacks. */
function frLoad(){
  if(!signedIn())return;
  const tok=String(CL().token);
  if(FRM.tok!==tok){                       // another account: nothing of the one before is drawn
    if(FRM.tok!==null)CREWDATA={};
    FRM={tok:tok,at:0,busy:false};
    /* the last answers this account had, until the new ones come (core/last-seen.js) */
    ['friends','feed'].forEach(function(k){const s=seenGet(k);if(s&&CREWDATA[k]===undefined)CREWDATA[k]=s});
  }
  const known=CREWDATA.friends&&CREWDATA.feed, age=Date.now()-FRM.at;
  const behind=known&&frAsks().length<pulseOf('friends');
  if(FRM.busy||age<(behind?FR_RETRY:FR_FRESH))return;
  const mine=FRM; mine.busy=true; mine.at=Date.now();
  setTimeout(async function(){
    const get=function(r){return api(r).catch(function(){return null})};
    const r=await Promise.all([get('friends'),get('feed')]);
    mine.busy=false;
    if(FRM!==mine||!signedIn()||String(CL().token)!==tok)return;
    const was=JSON.stringify([CREWDATA.friends,CREWDATA.feed]);
    if(r[0])CREWDATA.friends=r[0];
    if(r[1])CREWDATA.feed=r[1];
    frKeep();
    const held=!mine.none&&!CREWDATA.friends; mine.none=!CREWDATA.friends;   // no answer: the held place is given back
    if(TAB==='me'&&!NAV.length&&(held||JSON.stringify([CREWDATA.friends,CREWDATA.feed])!==was))renderBg();
  },0);
}
/* What the card needs next time: the friends, and each one's latest workout, not the whole feed. */
function frKeep(){
  if(CREWDATA.friends)seenSet('friends',CREWDATA.friends);
  const f=CREWDATA.feed, had={};
  if(f&&f.feed)seenSet('feed',{feed:f.feed.filter(function(w){if(w.mine||w.friend===false||w.handle in had)return false;had[w.handle]=1;return true}).slice(0,FR_CARDS)});
}
const frList=function(){return((CREWDATA.friends||{}).friends)||[]};
const frAsks=function(){return frList().filter(function(f){return f.status==='pending'&&f.incoming})};
/* Friends, those who trained last first (the feed's own order). */
function frOk(){
  const o={}; (((CREWDATA.feed||{}).feed)||[]).forEach(function(w,i){if(!(w.handle in o))o[w.handle]=i});
  const at=function(f){return f.handle in o?o[f.handle]:1e6};
  return frList().filter(function(f){return f.status==='accepted'}).sort(function(a,b){return at(a)-at(b)});
}
/* The card already holds every waiting request, so «Needs you» need not repeat it. */
function frShowsAsks(){return signedIn()&&frAsks().length>0&&frAsks().length>=pulseOf('friends')}

/* The upper area of More: one list — Admin (the owner only), Bring a friend, For trainers and partners — then Friends. With no
   friends yet the card itself carries the invitation, so there is one door to it, not two. */
function frTop(){
  frLoad();
  const admin=typeof adminItem==='function'?adminItem():'', known=!!CREWDATA.friends, in_=signedIn();
  const bring=in_&&(!known||frOk().length)?uiRow({pic:uiPic('userPlus'),raw:true,label:esc(t('morefr.bring')),sub:esc(t('morefr.bringSub')),onclick:'bringOpen()',chev:true}):'';
  const forwork=fwItem(), partner=PARTNER_ON&&in_?partnerItem():'';
  return uiBlocks([admin||bring||forwork||partner?uiStack(uiList([admin,bring,forwork,partner].filter(Boolean))):'',proTesterCard(),frCard(in_,known)]);
}
/* One card per friend, whoever trained last first (Ivan, 23 Dec, variant 1: «Мені подобається варіант 1»): the face
   leads to the profile, the workout with the mannequin to the post, «Message» to the chat, the heart likes the workout
   and «⋯» holds the rest (Ivan, 23 Dec, of three pictures: «3 + лайк»). A friend with no workout in the feed gets a
   narrow card with the face, «Message» and «⋯». */
const FR_CARDS=8;
function frStrip(ok){
  const last={}; (((CREWDATA.feed||{}).feed)||[]).forEach(function(w){if(!w.mine&&w.friend!==false&&!(w.handle in last))last[w.handle]=w});
  return'<div class="frstrip" id="frstrip">'+ok.slice(0,FR_CARDS).map(function(f){return frOne(f,last[f.handle])}).join('')+'</div>';
}
function frOne(f,w){
  const who=clOpenBtn(f,avaFor(f.handle,clName(f),f.ava)+'<span class="frt">'+proName(f.handle,'<b>'+usr(clName(f))+'</b>')+(w?'<span>'+esc(feedWhen(w))+'</span>':'')+'</span>','frwho');
  const say='<button type="button" class="frsay" aria-label="'+esc(t('crewlook.messageTo',{name:clName(f)}))+'" onclick="clProfChat(\''+uiAttr(f.handle)+'\')">'+icon('comment',18)+'<span>'+esc(t('morefr.say'))+'</span></button>';
  const more='<button type="button" class="fact frmore" aria-label="'+esc(t('morefr.more',{name:clName(f)}))+'" onclick="frMore(\''+uiAttr(f.handle)+'\')">'+icon('more',20)+'</button>';
  const acts=function(like){return'<div class="fracts">'+say+like+more+'</div>'};
  if(!w)return'<article class="frone slim">'+who+acts('')+'</article>';
  const title=frTitle(w), bits=[w.duration_min?feedDur(w.duration_min):'',w.sets?t('crew.nSets',{n:w.sets}):''].filter(Boolean);
  const like=feedAct(w.liked,'heart',0,t('crew.like'),"toggleLike('"+uiAttr(w.id)+"',"+(w.liked?'false':'true')+')',true);
  return'<article class="frone" data-w="'+uiAttr(w.id)+'">'+who+
    '<button type="button" class="frwk" aria-label="'+esc(t('crew.post.open',{title:title}))+'" onclick="postOpen(\''+uiAttr(w.id)+'\')">'+
      '<span class="frt"><b>'+usr(title)+'</b><span>'+esc(bits.join(' · '))+'</span></span>'+frFig(w)+'</button>'+acts(like)+'</article>';
}
/* «⋯» on a friend's card: what the app already does with a friend, one tap from here. */
function frMore(h){
  const f=frOk().find(function(x){return x.handle===h}), w=(((CREWDATA.feed||{}).feed)||[]).find(function(x){return x.handle===h&&!x.mine&&x.friend!==false});
  if(!f)return;
  SAF={kind:'post',handle:h,name:clName(f),friend:true,id:w?w.id:''};
  const rows=[uiRow({label:esc(t('compete.vs.open')),raw:true,pic:uiPic('barbell'),onclick:'safCompare()',cls:'safcompare',chev:true})];
  if(w&&(w.exercises||[]).length)rows.push(uiRow({label:esc(t('crew.pm.save')),raw:true,pic:uiPic('clipboardPlus'),onclick:'safSave(this)',cls:'safsave'}));
  rows.push(uiRow({label:esc(t('crew.pm.profile')),raw:true,pic:uiPic('me'),onclick:'safProfile()',cls:'safprofile',chev:true}));
  sheet('<div class="safsheet frmoresheet">'+uiStack('<h3>'+usr(clName(f))+'</h3>',uiList(rows),uiBtn(t('crew.cancel'),'safDone()'))+'</div>');
}
/* The name of the workout. An unnamed one is stored as «Workout · 21 Dec» in its owner's language: here it is just
   «Training» in the reader's, for the date stands beside the friend's name. */
function frTitle(w){
  const all=(w.title||'').split(' · '), own=Object.values(STR['train.emptyTitle']).map(function(x){return x.split(' · ')[0]});
  return!w.title||(all.length===2&&own.indexOf(all[0])>=0&&/\d/.test(all[1]))?t('crew.workout'):w.title;
}
/* What the workout trained, on the friend's own mannequin; while the profile does not say whose, on the reader's. */
function frFig(w){
  const lit=bodyForSets((w.exercises||[]).map(function(x){return{exId:x.id}})), s=w.fig||'', data=bodyData(s), side=bodyBestSide(data,lit);
  return'<span class="frfig" aria-hidden="true">'+bplOr(bplKind(lit),bplFig(side,lit,s,'still'),function(){return bplFig(side,lit,s)},s)+'</span>';
}
function frCard(in_,known){
  const ok=in_?frOk():[], none=!in_||(known&&!ok.length), asks=in_?frAsks():[];
  const sub=!in_?t('morefr.signIn'):none?t('morefr.none'):ok.length?'':t('morefr.what');
  const head='<button type="button" class="frtap frhead" onclick="'+(in_?"go('crew')":'authSheet()')+'">'+
    '<span class="fric" aria-hidden="true">'+icon('crew',22)+'</span>'+
    '<span class="frt"><b>'+esc(t('morefr.title'))+'</b>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</span>'+icon('fwd',14)+'</button>';
  if(ok.length)return'<section class="frsec">'+head+(asks.length?'<div class="frcard">'+frAskRows(asks)+'</div>':'')+frStrip(ok)+'</section>';
  /* the first start of an account on this phone: nothing is known yet, so the place of the cards is held */
  const wait=in_&&!known&&!FRM.none;
  let h='<div class="frcard'+(wait?' frhold':'')+'">'+head+(asks.length?frAskRows(asks):'');
  if(none){
    h+='<ul class="frpts">'+[['train',t('morefr.get1')],['target',t('morefr.get2')],['comment',t('morefr.get3')]].map(function(p){
      return'<li><span class="fric" aria-hidden="true">'+icon(p[0],18)+'</span>'+esc(p[1])+'</li>'}).join('')+'</ul>';
    if(in_)h+=uiBtn(t('morefr.bring'),'bringOpen()','primary');
  }
  return h+'</div>';
}
/* The requests: the first one answered right here, the rest behind one row. */
function frAskRows(asks){
  let h='';
  const a=asks[0], go="setCrew('friends');go('crew')", one=frShowsAsks()&&asks.length===1;
  h+='<div class="frrow"><button type="button" class="frtap" onclick="'+go+'"'+(one?' data-need="friends"':'')+'>'+avaFor(a.handle,clName(a),0)+
    '<span class="frt"><b>'+usr(clName(a))+'</b><span>'+esc(t('morefr.asks'))+'</span></span>'+(one?badge(1):'')+'</button>'+
    uiBtn(t('morefr.accept'),"frAccept('"+uiAttr(a.handle)+"',this)",'primary sm',' aria-label="'+esc(t('morefr.acceptOne',{name:clName(a)}))+'"')+'</div>';
  if(asks.length>1)h+='<div class="frrow"><button type="button" class="frtap" onclick="'+go+'"'+(frShowsAsks()?' data-need="friends"':'')+'>'+
    '<span class="frt"><b>'+esc(t('morefr.allAsks'))+'</b></span>'+badge(asks.length)+icon('fwd',14)+'</button></div>';
  return h;
}
/* Yes to a request, right on the card. The list is changed at once and then read again. */
async function frAccept(h,el){
  try{
    const r=await uiBusy(el,function(){return api('friends/respond',{method:'POST',body:{handle:h,accept:true}})});
    if(r&&r.status==='accepted'){
      toast(t('crew.nowFriends'),{kind:'ok'});
      frList().forEach(function(f){if(f.handle===h){f.status='accepted';f.incoming=false}});
      PULSE.requests=Math.max(0,PULSE.requests-1);
    }
    FRM.at=0;
    if(typeof pulse==='function')pulse();
    try{renderTabs()}catch(e){}
    appBadge();
    if(TAB==='me'&&!NAV.length)renderBg();
  }catch(e){toast(t('crew.err.other'),{kind:'warn'})}
}
