/* OVERHUMAN — the partner programme: the page with ideas by who you are, the ambassador page and a partner's own
   earnings. Everything here stands behind PARTNER_ON (data/partner-terms.js), off: no row on More, no route.

   The ideas: shop and gym are Ivan's own pick of 23 Dec, in his order; coach and creator wait for his word. A line in
   PT_IDEAS is one tile: its picture in img/partner, its name, one line under it. Until the application form exists in the
   app, Apply writes to our mailbox. A partner's figures come in PARTNERDATA; with no answer they are honest zeros. */
const PT_IDEAS={
  shop:[
    ['parcel','partner.parcel','partner.parcelS'],
    ['gift','partner.gift','partner.giftS'],
    ['till','partner.till','partner.tillS'],
    ['shaker','partner.shaker','partner.shakerS']],
  gym:[
    ['tv','partner.tv','partner.tvS'],
    ['abon','partner.abon','partner.abonS'],
    ['deskp','partner.deskp','partner.deskpS'],
    ['machine','partner.machine','partner.machineS']],
  coach:[
    ['scan','partner.scan','partner.scanS'],
    ['msg','partner.msg','partner.msgS'],
    ['vcard','partner.vcard','partner.vcardS'],
    ['tech','partner.tech','partner.techS'],
    ['case','partner.case','partner.caseS'],
    ['opentr','partner.opentr','partner.opentrS']],
  creator:[
    ['review','partner.review','partner.reviewS'],
    ['trans','partner.trans','partner.transS'],
    ['foodday','partner.foodday','partner.fooddayS'],
    ['chal','partner.chal','partner.chalS'],
    ['pack','partner.pack','partner.packS'],
    ['finish','partner.finish','partner.finishS']]
};
const PT_KINDS=['shop','gym','coach','creator'];
const PT_KIND={                          // icon, name, the heading over its ideas
  shop:['bag','partner.shop','partner.shopT'], gym:['barbell','partner.gym','partner.gymT'],
  coach:['me','partner.coach','partner.coachT'], creator:['camera','partner.creator','partner.creatorT']
};
const PT_PERS=[['week','partner.week'],['month','partner.month'],['all','partner.all']];
const PT_FUNNEL=[['opened','partner.opened'],['joined','partner.joined'],['active','partner.active'],['paying','partner.paying']];
const PT_FEW=5;                          // fewer active people than this are not counted out loud
let PARTNERDATA=null;
const ptPct=function(n){return fmtNum(n/100,{style:'percent',maximumFractionDigits:0})};
const ptPic=function(k){return'img/partner/'+k+'-'+(LANGUAGE()==='uk'?'uk':'en')+'.webp'};
const ptMail=function(k){return'mailto:'+SUPPORT_MAIL+'?subject='+encodeURIComponent(t(k))};
function partnerItem(){return uiRow({pic:uiPic('bag'),raw:true,label:esc(t('partner.row')),sub:esc(t('partner.rowSub')),onclick:"go('partner')",chev:true})}
function ptTip(k,title,sub){
  return'<article class="pt-tip"><img src="'+ptPic(k)+'" alt="" width="520" height="372" loading="lazy"><div class="pt-tx"><b>'+esc(t(title))+'</b><span>'+esc(t(sub))+'</span></div></article>';
}
const ptIdea=function(x){return ptTip(x[0],x[1],x[2])};
function ptWide(k,title,sub,attr,tag){
  return'<'+tag+' class="pt-wide" '+attr+'><img src="'+ptPic(k)+'" alt="" loading="lazy"><span class="pt-tx"><b>'+esc(t(title))+'</b><span>'+esc(t(sub))+'</span></span>'+icon('fwd',16)+'</'+tag+'>';
}
const ptTitle=function(k){return'<h3 class="pt-h">'+esc(t(k))+'</h3>'};
function viewPartner(){
  const kind=scopeOf('partner.kind',PT_KINDS,'shop'), T=PARTNER_TERMS, L=T.levels;
  return uiScreen({title:t('partner.row'),body:uiBlocks([
    uiStack('<div class="pt-lead"><b>'+ptPct(T.first)+'</b><span>'+esc(t('partner.leadSub'))+'</span><span>'+
      esc(t('partner.leadThen',{from:L[0][1],to:ptPct(L[L.length-1][1]),n:T.months}))+'</span><span>'+esc(t('partner.howFree'))+'</span></div>',
      uiList([PARTNERDATA?uiRow({raw:true,label:esc(t('partner.cab')),onclick:"go('partnerHome')",chev:true}):'',uiRow({raw:true,label:esc(t('partner.how')),onclick:'ptHow()',chev:true})].filter(Boolean))),
    uiStack(uiSeg({items:PT_KINDS.map(function(k){return[k,t(PT_KIND[k][1]),PT_KIND[k][0]]}),cur:kind,key:'partner.kind',label:t('partner.who')}),
      ptTitle(PT_KIND[kind][2]),'<div class="pt-grid">'+PT_IDEAS[kind].map(ptIdea).join('')+'</div>'),
    uiStack(ptWide('mats','partner.mats','partner.matsS','href="'+esc(ptMail('partner.matsMail'))+'"','a'),
      kind==='coach'||kind==='creator'?ptWide('amb','partner.amb','partner.ambS','type="button" onclick="go(\'ambassador\')"','button'):''),
    ptApply('partner.applyMail')])});
}
function ptApply(subject){
  return uiStack('<a class="k-btn primary" href="'+esc(ptMail(subject))+'">'+esc(t('partner.apply'))+'</a>','<p class="pt-note">'+esc(t('partner.applyNote'))+'</p>');
}
function ptHow(){
  const T=PARTNER_TERMS;
  sheet(uiStack('<h3>'+esc(t('partner.how'))+'</h3>',[t('partner.howNet'),t('partner.howYear',{p:ptPct(T.levels[0][1])}),t('partner.howHold',{n:T.hold}),t('partner.howPay',{n:T.payout})].map(function(x){return'<p>'+esc(x)+'</p>'}).join(''),
    uiBtn(t('partner.close'),'closeSheet()')));
}
/* A picture with the figures on it, one per theme and language; the words are its name for VoiceOver. */
function ptPoster(k,alt){
  const l=LANGUAGE()==='uk'?'uk':'en';
  return['dark','light'].map(function(th){return'<img class="pt-pic '+(th==='dark'?'pic-dk':'pic-lt')+'" src="img/partner/'+k+'-'+th+'-'+l+'.webp" alt="'+esc(alt)+'" width="700" height="'+(k==='rate'?892:1104)+'" loading="lazy">'}).join('');
}
function viewAmbassador(){
  const strip=function(a){return'<div class="pt-strip">'+a.map(ptIdea).join('')+'</div>'};
  return uiScreen({title:t('partner.amb'),body:uiBlocks([
    uiStack('<img class="pt-hero" src="'+ptPic('amb')+'" alt="" width="780" height="558">'),
    uiStack(ptTitle('partner.do'),strip([['trans','partner.do1','partner.do1S'],['review','partner.do2','partner.do2S'],['mark','partner.do3','partner.do3S']])),
    uiStack(ptTitle('partner.get'),ptPoster('rate',t('partner.rateAlt')),uiList([uiRow({raw:true,label:esc(t('partner.how')),onclick:'ptHow()',chev:true})])),
    uiStack(ptTitle('partner.grow'),ptPoster('steps',t('partner.growAlt'))),
    uiStack(ptTitle('partner.loyal'),strip([['yr1','partner.yr1','partner.yr1S'],['ever','partner.ever','partner.everS'],['yr3','partner.yr3','partner.yr3S']])),
    ptApply('partner.ambMail')])});
}
/* A partner's own page. PARTNERDATA: {confirmed, waiting, paid (kr), started (people who ever paid), link,
   people:{week|month|all:{opened,joined,active,paying}}} */
function viewPartnerHome(){
  const d=PARTNERDATA||{}, T=PARTNER_TERMS, kr=function(n){return t('partner.kr',{n:fmtNum(+n||0,{maximumFractionDigits:0})})};
  const sum=+d.confirmed||0, ready=sum>=T.payout, lv=partnerLevel(d.started), per=scopeOf('partner.per',['week','month','all'],'all');
  const p=(d.people||{})[per]||{}, top=Math.max(1,+p.opened||0,+p.joined||0);
  const money='<section class="pt-money"><span>'+esc(t(ready?'partner.toNext':'partner.toPay'))+'</span><div class="pt-sum"><b>'+fmtNum(Math.floor(sum))+'</b><span>'+
    esc(ready?t('partner.kr',{n:''}).trim():t('partner.ofKr',{n:T.payout}))+'</span></div><div class="pt-bar" aria-hidden="true"><i style="width:'+Math.min(100,sum/T.payout*100).toFixed(1)+'%"></i></div>'+
    '<div class="pt-two"><div><b>'+esc(kr(d.waiting))+'</b><span>'+esc(t('partner.waiting',{n:T.hold}))+'</span></div><div><b>'+esc(kr(d.paid))+'</b><span>'+esc(t('partner.paid'))+'</span></div></div></section>';
  const levels='<section class="pt-lv"><div class="pt-lvtop"><b>'+ptPct(lv.rate)+'</b><span>'+esc(t('partner.rateSub'))+'</span></div><ol class="pt-steps" aria-label="'+esc(t('partner.levelsA11y'))+'">'+
    T.levels.map(function(l,i){return'<li class="'+(i===lv.i?'now':i<lv.i?'on':'')+'" style="--n:'+i+'"><i>'+ptPct(l[1])+'</i><span>'+(l[0]||esc(t('partner.start')))+'</span></li>'}).join('')+
    '</ol><b>'+esc(lv.next?t('partner.left',{n:lv.left,p:ptPct(lv.next)}):t('partner.top'))+'</b></section>';
  const rows=PT_FUNNEL.map(function(r){const v=+p[r[0]]||0, few=r[0]==='active'&&v>0&&v<PT_FEW;
    return'<div class="'+(r[0]==='paying'?'last':'')+'"><span>'+esc(t(r[1]))+'</span>'+(few?'<span>'+esc(t('partner.few',{n:PT_FEW}))+'</span>':'<b>'+fmtNum(v)+'</b><span class="pt-bar" aria-hidden="true"><i style="width:'+(v/top*100).toFixed(1)+'%"></i></span>')+'</div>'}).join('');
  return uiScreen({title:t('partner.cab'),body:uiBlocks([
    uiStack(money),
    d.link?uiStack(uiList([uiRow({raw:true,label:esc(t('partner.link')),sub:usr(d.link),end:'<button type="button" class="k-btn sm" aria-label="'+esc(t('partner.copy'))+'" onclick="ptCopy()">'+icon('copy',18)+'</button>'}),
      uiRow({raw:true,label:esc(t('partner.tips')),onclick:"go('partner')",chev:true})])):'',
    uiStack(ptTitle('partner.grow'),levels),
    uiStack(ptTitle('partner.people'),uiSeg({items:PT_PERS.map(function(p){return[p[0],t(p[1])]}),cur:per,key:'partner.per',label:t('partner.people')}),
      d.people?'<section class="pt-fun">'+rows+'</section>':'<p class="cl-quiet">'+esc(t('partner.none'))+'</p>')])});
}
async function ptCopy(){
  try{await navigator.clipboard.writeText(PARTNERDATA.link);toast(t('crew.linkCopied'),{kind:'ok'})}
  catch(e){toast(t('crewlook.copyNo'),{kind:'warn'})}
}
