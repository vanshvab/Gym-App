/* OVERHUMAN — the partner programme: ideas by who you are, one idea with its steps, the ambassador page and a
   partner's own earnings. It stands behind PARTNER_ON (data/partner-terms.js), on since 25 Dec 2026.

   Which ideas and in what order is data/partner-tips.js. The application is a letter
   from the person's own mail. A partner's figures come in PARTNERDATA; before that the page shows an example and says so. */
const PT_KINDS=['shop','gym','coach','food','blog','club','work'];
const PT_KIND={                          // icon, name
  shop:['bag','partner.shop'], gym:['barbell','partner.gym'], coach:['me','partner.coach'], food:['food','partner.food'],
  blog:['camera','partner.blog'], club:['crew','partner.club'], work:['briefcase','partner.work']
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
  return'<article class="pt-tip"><img src="'+ptPic(k)+'" alt="" width="780" height="558" loading="lazy"><div class="pt-tx"><b>'+esc(t(title))+'</b><span>'+esc(t(sub))+'</span></div></article>';
}
const ptTipName=function(id){return'ptip.t.'+id}, ptTipLine=function(id){return'ptip.l.'+id};
const ptStepHead=function(id,i){return'ptip.h.'+PT_HEAD[id][i]}, ptMissing=function(k){return'forwork.no.'+k};
const ptIdeaPic=function(id){return ptPic(PT_PIC[id]||id)};
/* An idea in the slider: the picture, the name, one line. A tap opens its four steps. */
function ptIdea(id){
  return'<button type="button" class="pt-tip" onclick="'+uiAttr("go('partnerTip',{id:'"+id+"'})")+'"><img src="'+ptIdeaPic(id)+'" alt="" width="780" height="558" loading="lazy"><span class="pt-tx"><b>'+esc(t(ptTipName(id)))+'</b><span>'+esc(t(ptTipLine(id)))+'</span></span></button>';
}
function ptWide(id,go_){
  return'<button type="button" class="pt-wide" onclick="'+uiAttr(go_||"go('partnerTip',{id:'"+id+"'})")+'"><img src="'+ptIdeaPic(id)+'" alt="" loading="lazy"><span class="pt-tx"><b>'+esc(t(ptTipName(id)))+'</b><span>'+esc(t(ptTipLine(id)))+'</span></span>'+icon('fwd',16)+'</button>';
}
const ptStrip=function(cards,id){return'<div class="pt-strip"'+(id?' id="'+id+'"':'')+'>'+cards.join('')+'</div>'};
/* One idea: what it is and how to do it, 1-2-3-4. */
function viewPartnerTip(p){
  const known=Object.keys(PT_IDEAS).some(function(k){return partnerIdeas(k).indexOf((p||{}).id)>=0}), id=known?p.id:'mats';
  const steps=['ptip.s1.'+id,'ptip.s2.'+id,'ptip.s3.'+id,'ptip.s4.'+id];
  return uiScreen({title:t(ptTipName(id)),body:uiBlocks([
    uiStack('<img class="pt-hero" src="'+ptIdeaPic(id)+'" alt="" width="780" height="558">','<p class="pt-say">'+esc(t(ptTipLine(id)))+'</p>'),
    '<ol class="pt-how">'+steps.map(function(k,i){return'<li><i aria-hidden="true">'+(i+1)+'</i><div><b>'+esc(t(ptStepHead(id,i)))+'</b><span>'+esc(t(k))+'</span></div></li>'}).join('')+'</ol>',
    id==='miss'?uiStack('<a class="k-btn primary" href="'+esc(ptMail('partner.missMail'))+'">'+esc(t('partner.write'))+'</a>'):
      ptApply(PT_ORDER.indexOf(id)>=0?'partner.matsMail':'partner.applyMail',id)])});
}
const ptTitle=function(k){return'<h3 class="pt-h">'+esc(t(k))+'</h3>'};
/* What a partner is paid, in one figure and three lines. */
function ptLead(){
  const T=PARTNER_TERMS, L=T.levels;
  return '<div class="pt-lead"><b>'+L[0][1]+'–'+ptPct(L[L.length-1][1])+'</b><span>'+esc(t('partner.leadSub'))+'</span><span>'+
    esc(t('partner.leadThen',{n:T.months}))+'</span><span>'+esc(t('partner.howFree'))+'</span></div>';
}
/* The first two pictures of every kind, fetched once the page has been drawn: a tap on the switch shows them at once
   instead of an empty dark card. */
let PT_WARM='';
function ptWarm(){
  if(PT_WARM===LANGUAGE()||typeof Image!=='function')return; PT_WARM=LANGUAGE();
  setTimeout(function(){PT_KINDS.forEach(function(k){partnerIdeas(k).slice(0,2).forEach(function(id){const i=new Image();i.decoding='async';i.src=ptIdeaPic(id)})})},600);
}
/* What it pays, ideas for who you are, what already works, how the share grows, a look at a partner's page, and only
   then the application (Ivan, 25 Dec: «Немає рекомендацій. Немає перегляду. Відразу просить… відправити заявку»). */
function viewPartner(p){
  if((p||{}).k&&PT_KINDS.indexOf(p.k)>=0&&viewOf('partner.kind')==null)viewSet('partner.kind',p.k);
  const kind=scopeOf('partner.kind',PT_KINDS,'shop'), fw=FW_KINDS[kind]; ptWarm();
  return uiScreen({title:t('partner.row'),body:uiBlocks([
    uiStack(ptLead(),
      uiList([uiRow({raw:true,label:esc(t('partner.how')),onclick:'ptHow()',chev:true}),
        PARTNERDATA?uiRow({raw:true,label:esc(t('partner.cab')),onclick:"go('partnerHome')",chev:true}):
          uiRow({raw:true,label:esc(t('partner.look')),sub:esc(t('partner.lookSub')),onclick:"go('partnerHome')",chev:true})])),
    uiStack(uiSeg({items:PT_KINDS.map(function(k){return[k,t(PT_KIND[k][1]),PT_KIND[k][0]]}),cur:kind,key:'partner.kind',label:t('partner.who')}),
      ptStrip(partnerIdeas(kind).map(ptIdea),'ptideas-'+kind)),
    fw?uiStack(uiList(fw.map(function(r){return uiRow({pic:uiPic(r[0]),raw:true,cls:'cal-wrap',label:esc(t(r[1])),sub:esc(t(r[2])),onclick:FW_GO[r[3]],chev:true})}),t('partner.now')),'<p class="fw-none sm muted">'+esc(t('forwork.notYet'))+': '+esc(t(ptMissing(kind)))+'</p>'):'',
    uiStack(ptTitle('partner.grow'),ptLevels(PARTNERDATA?PARTNERDATA.started:0)),
    uiStack(ptTitle('partner.allT'),ptWide('amb',"go('ambassador')"),ptWide('ever'),ptWide('mats'),ptWide('miss')),
    ptApply('partner.applyMail')])});
}
/* The application is a letter in the person's own mail, with the lines to fill in: the app sends nothing and the server
   keeps nothing. Someone the app knows to be under 18 reads the page and is not offered it. */
function ptLetter(subject,id){
  const k=scopeOf('partner.kind',PT_KINDS,'shop'), body=[t('partner.bodyKind',{v:t(PT_KIND[k][1])}),id?t('partner.bodyIdea',{v:t(ptTipName(id))}):'',t('partner.bodyName'),t('partner.bodyPage'),t('partner.bodyAbout'),t('partner.bodyAge')].filter(Boolean);
  return ptMail(subject)+'&body='+encodeURIComponent(body.join('\r\n'));
}
function ptApply(subject,id){
  if(!fwMayApply())return'';
  return uiStack('<p class="pt-note">'+esc(t('partner.soonT'))+'</p>','<a class="k-btn primary" href="'+esc(ptLetter(subject,id))+'">'+esc(t(id&&PT_ORDER.indexOf(id)>=0?'partner.order':'partner.apply'))+'</a>','<p class="pt-note">'+esc(t('partner.applyNote'))+' <span translate="no">'+esc(SUPPORT_MAIL)+'</span></p>');
}
function ptHow(){
  const T=PARTNER_TERMS;
  sheet(uiStack('<h3>'+esc(t('partner.how'))+'</h3>',[t('partner.howNet'),t('partner.howYear',{p:ptPct(T.levels[0][1])}),t('partner.howHold',{n:T.hold}),t('partner.howPay',{n:T.payout})].map(function(x){return'<p>'+esc(x)+'</p>'}).join(''),
    uiBtn(t('partner.close'),'closeSheet()')));
}
function viewAmbassador(){
  const strip=function(a){return ptStrip(a.map(function(x){return ptTip(x[0],x[1],x[2])}))};
  return uiScreen({title:t('ptip.t.amb'),body:uiBlocks([
    uiStack('<img class="pt-hero" src="'+ptPic('amb')+'" alt="" width="780" height="558">'),
    uiStack(ptTitle('partner.do'),strip([['trans','partner.do1','partner.do1S'],['review','partner.do2','partner.do2S'],['mark','partner.do3','partner.do3S']])),
    uiStack(ptTitle('partner.get'),ptLead(),uiList([uiRow({raw:true,label:esc(t('partner.how')),onclick:'ptHow()',chev:true})])),
    uiStack(ptTitle('partner.grow'),ptLevels(PARTNERDATA?PARTNERDATA.started:0)),
    uiStack(ptTitle('partner.loyal'),strip([['yr1','partner.yr1','partner.yr1S'],['ever','partner.ever','partner.everS'],['yr3','partner.yr3','partner.yr3S']])),
    ptApply('partner.ambMail')])});
}
/* The share by how many people ever started paying, and how far the next step is. */
function ptLevels(started){
  const T=PARTNER_TERMS, lv=partnerLevel(started);
  return'<section class="pt-lv"><div class="pt-lvtop"><b>'+ptPct(lv.rate)+'</b><span>'+esc(t('partner.rateSub'))+'</span></div><ol class="pt-steps" aria-label="'+esc(t('partner.levelsA11y'))+'">'+
    T.levels.map(function(l,i){return'<li class="'+(i===lv.i?'now':i<lv.i?'on':'')+'" style="--n:'+i+'"><i>'+ptPct(l[1])+'</i><span>'+(l[0]||esc(t('partner.start')))+'</span></li>'}).join('')+
    '</ol><b>'+esc(lv.next?t('partner.left',{n:lv.left,p:ptPct(lv.next)}):t('partner.top'))+'</b></section>';
}
/* What someone who is not a partner sees there: made-up figures, said to be an example at the top. */
const PT_EXAMPLE={confirmed:320,waiting:178,paid:640,started:14,people:{week:{opened:18,joined:6,active:5,paying:2},month:{opened:64,joined:21,active:15,paying:8},all:{opened:140,joined:46,active:27,paying:14}}};
/* A partner's own page. PARTNERDATA: {confirmed, waiting, paid (kr), started (people who ever paid), link,
   people:{week|month|all:{opened,joined,active,paying}}} */
function viewPartnerHome(){
  const d=PARTNERDATA||PT_EXAMPLE, T=PARTNER_TERMS, kr=function(n){return t('partner.kr',{n:fmtNum(+n||0,{maximumFractionDigits:0})})};
  const sum=+d.confirmed||0, ready=sum>=T.payout, per=scopeOf('partner.per',['week','month','all'],'all');
  const p=(d.people||{})[per]||{}, top=Math.max(1,+p.opened||0,+p.joined||0);
  const money='<section class="pt-money"><span>'+esc(t(ready?'partner.toNext':+d.paid?'partner.toMore':'partner.toPay'))+'</span><div class="pt-sum"><b>'+fmtNum(Math.floor(sum))+'</b><span>'+
    esc(ready?t('partner.kr',{n:''}).trim():t('partner.ofKr',{n:T.payout}))+'</span></div><div class="pt-bar" aria-hidden="true"><i style="width:'+Math.min(100,sum/T.payout*100).toFixed(1)+'%"></i></div>'+
    '<div class="pt-two"><div><b>'+esc(kr(d.waiting))+'</b><span>'+esc(t('partner.waiting',{n:T.hold}))+'</span></div><div><b>'+esc(kr(d.paid))+'</b><span>'+esc(t('partner.paid'))+'</span></div></div></section>';
  const rows=PT_FUNNEL.map(function(r){const v=+p[r[0]]||0, few=r[0]==='active'&&v>0&&v<PT_FEW;
    return'<div class="'+(r[0]==='paying'?'last':'')+'"><span>'+esc(t(r[1]))+'</span>'+(few?'<span>'+esc(t('partner.few',{n:PT_FEW}))+'</span>':'<b>'+fmtNum(v)+'</b><span class="pt-bar" aria-hidden="true"><i style="width:'+(v/top*100).toFixed(1)+'%"></i></span>')+'</div>'}).join('');
  return uiScreen({title:t('partner.cab'),body:uiBlocks([
    PARTNERDATA?'':'<p class="pt-ex"><b>'+esc(t('partner.example'))+'</b><span>'+esc(t('partner.exampleS'))+'</span></p>',
    uiStack(money),
    d.link?uiStack(uiList([uiRow({raw:true,label:esc(t('partner.link')),sub:usr(d.link),end:'<button type="button" class="k-btn sm" aria-label="'+esc(t('partner.copy'))+'" onclick="ptCopy()">'+icon('copy',18)+'</button>'}),
      uiRow({raw:true,label:esc(t('partner.mats')),sub:esc(t('partner.matsSub')),onclick:"go('partnerMats')",chev:true}),
      uiRow({raw:true,label:esc(t('partner.tips')),onclick:"go('partner')",chev:true})])):'',
    uiStack(ptTitle('partner.grow'),ptLevels(d.started)),
    uiStack(ptTitle('partner.people'),uiSeg({items:PT_PERS.map(function(p){return[p[0],t(p[1])]}),cur:per,key:'partner.per',label:t('partner.people')}),
      d.people?'<section class="pt-fun">'+rows+'</section>':'<p class="cl-quiet">'+esc(t('partner.none'))+'</p>')])});
}
/* Materials: what can be printed or shown, then one of them in its designs. */
const PT_MATNAME={screen:'partner.mScreen',poster:'partner.mPoster',stand:'partner.mStand',stick:'partner.mStick',card:'partner.mCard',parcel:'partner.mParcel',set:'partner.mSet'};
const PT_UNIT={px:'partner.mPx',mm:'partner.mMm',m:'partner.mM'};
const ptLang=function(){return LANGUAGE()==='uk'?'uk':'en'};
const ptMatImg=function(id,n){return'img/partner/mat/'+id+'-'+n+'-'+ptLang()+'.webp'};
const ptMatSize=function(m){return m.unit?t(PT_UNIT[m.unit],{s:m.size}):m.size};
function viewPartnerMats(){
  return uiScreen({title:t('partner.mats'),body:uiBlocks([
    '<div class="pt-mats">'+Object.keys(PT_MATS).map(function(id,i){const m=PT_MATS[id];
      return'<button type="button" class="pt-mat'+(i?'':' big')+'" onclick="'+uiAttr("go('partnerMat',{id:'"+id+"'})")+'"><span class="pt-desk"><img src="'+ptMatImg(id,1)+'" alt="" width="'+m.w+'" height="'+m.h+'" loading="lazy"></span><b>'+esc(t(PT_MATNAME[id]))+'</b><span>'+esc(ptMatSize(m))+'</span></button>'}).join('')+'</div>'])});
}
function viewPartnerMat(p){
  const id=PT_MATS[(p||{}).id]?p.id:'screen', m=PT_MATS[id], name=t(PT_MATNAME[id]), all=[];
  for(let n=1;n<=m.n;n++)all.push('<figure class="pt-des"><img src="'+ptMatImg(id,n)+'" alt="'+esc(t('partner.mDesign',{name:name,n:n}))+'" width="'+m.w+'" height="'+m.h+'" loading="lazy">'+
    (m.file?'<a class="k-btn" download href="'+esc(m.file.replace('{n}',n).replace('{lang}',ptLang()))+'">'+icon('download',18)+esc(t('partner.download'))+'</a>':'')+'</figure>');
  return uiScreen({title:name,body:uiBlocks([
    '<p class="pt-size">'+esc(ptMatSize(m))+'</p>',
    '<div class="pt-designs'+(m.h>=m.w?' two':'')+'">'+all.join('')+'</div>',
    uiStack('<a class="k-btn primary" href="'+esc(ptMail('partner.printMail'))+'">'+esc(t('partner.print'))+'</a>')])});
}
async function ptCopy(){
  try{await navigator.clipboard.writeText(PARTNERDATA.link);toast(t('crew.linkCopied'),{kind:'ok'})}
  catch(e){toast(t('crewlook.copyNo'),{kind:'warn'})}
}
