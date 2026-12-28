/* OVERHUMAN — giving Pro to a friend or to an email, and opening a gift (Ivan, 28 Dec: «подарувати про другу … день
   народження, Різдво … Новий рік … та і без причини … на будь-який період часу … обрати друга з списку друзів або дати
   емейл», «все має бути професійно», «в додатку має дуже гарно відкриватися. З гарною анімацією»).

   One screen, 'gift', in steps (its params carry the order so far, so Back walks the steps back as they were):
     start   who it is for: a friend, or an email; my gifts
     who     the friends list; a tap picks one
     mail    the address, typed (a screen of its own: typing is never in a popup)
     len     how long, with the price of each length (domain/gift.js; the server decides it, worker/gift.js)
     card    the occasion, a few words, when to hand it over
     check   everything once more, and Pay
     mine    the gifts I gave
     open    a gift handed to me: the box opens (the look Ivan chose, 28 Dec 06:54: «Клас, мені подобається»)
   The box is one for every occasion: the occasion is the greeting only (Ivan, 06:26: no candles, sparklers or fir
   on it). Nothing is sold until payments are connected: Pay asks the server, which checks the whole order and
   answers gift.soon (worker/gift.js). The Pro page draws proGiftRow() when it is defined (ui/screen-pro.js). */

const GIFTS={inbox:null,busy:false,err:null,at:0};
const GIFT_OCS=[['bday','gift.ocBday','gift.hiBday'],['xmas','gift.ocXmas','gift.hiXmas'],['ny','gift.ocNy','gift.hiNy'],['any','gift.ocAny','gift.hiAny']];
const GIFT_LENS=[1,3,6,12];
const GIFT_MORE=[2,4,9,18,24];

/* The gifts handed to me and the ones I gave, asked in the background; drawn again when they arrive. */
function giftLoad(force){
  if(!signedIn()||GIFTS.busy||(!force&&GIFTS.inbox&&Date.now()-GIFTS.at<60000))return;
  GIFTS.busy=true;
  api('gift/inbox').then(function(r){GIFTS.inbox=r||{got:[],gave:[]};GIFTS.err=null}).catch(function(e){GIFTS.err=e})
    .then(function(){GIFTS.busy=false;GIFTS.at=Date.now();renderBg()});
}
const giftGot=()=>GIFTS.inbox&&GIFTS.inbox.got||[];
const giftName=u=>u?(u.name||u.handle||''):'';
const giftMoney=minor=>t('pro.money',{n:Math.round((minor||0)/100)});
const giftPrices=()=>{const m=typeof proState==='function'&&proState();return m&&m.prices&&m.prices.month>0?m.prices:{month:12900,year:99000}};
const giftLen=n=>n===12?t('gift.year'):n===24?t('gift.twoYears'):t('gift.months',{n:n});
const giftOc=k=>GIFT_OCS.find(o=>o[0]===k)||GIFT_OCS[3];
/* The current step's params: a choice on a step is written into them, so Back and a redraw keep it. */
const giftHere=()=>{const e=NAV[NAV.length-1];return e&&e.screen==='gift'?(e.params=e.params||{}):{}};
const giftNext=(step,more)=>go('gift',Object.assign({},giftHere(),{step:step},more||{}));

/* The door on the Pro page: a gift waiting for me first, then giving one. */
function proGiftRow(){
  if(!signedIn())return'';
  giftLoad();
  const got=giftGot()[0];
  return uiList([
    got?uiRow({label:t('gift.rowGot'),sub:t('gift.rowGotSub',{name:giftName(got.from)}),pic:uiPic('gift'),chev:1,onclick:"go('gift',{step:'open',id:'"+esc(got.id)+"'})",attr:'data-gift="got"'}):'',
    uiRow({label:t('gift.row'),sub:t('gift.rowSub'),pic:uiPic('gift'),chev:1,onclick:"go('gift',{step:'start'})",attr:'data-gift="give"'})].filter(Boolean));
}
/* The button on a friend's profile (ui/profile-view.js): straight to the length, the friend already chosen. */
function giftAct(p){
  return'<button type="button" class="pv-act" data-gift="act" aria-label="'+uiAttr(t('gift.actFull',{name:p.name||p.handle}))+'" onclick="'+
    uiAttr("go('gift',{step:'len',to:{handle:'"+esc(p.handle)+"',name:'"+esc(String(p.name||p.handle).replace(/'/g,''))+"'}})")+'">'+icon('gift',22)+'<span>'+esc(t('gift.act'))+'</span></button>';
}

function viewGift(q){
  q=q||{};
  const f={start:gfStart,who:gfWho,mail:gfMail,len:gfLen,card:gfCard,check:gfCheck,mine:gfMine,open:gfOpen}[q.step]||gfStart;
  return'<div class="gf" data-step="'+esc(q.step||'start')+'">'+f(q)+'</div>';
}

function gfStart(){
  giftLoad();
  const gave=GIFTS.inbox&&GIFTS.inbox.gave||[];
  return uiScreen({title:t('gift.title'),body:
    '<figure class="gf-hero"><img src="img/gift/give.webp" alt="" width="720" height="971"><figcaption><b>'+esc(t('gift.heroT'))+'</b><span>'+esc(t('gift.heroS'))+'</span></figcaption></figure>'+
    uiList([uiRow({label:t('gift.toFriend'),sub:t('gift.toFriendS'),pic:uiPic('crew'),chev:1,onclick:"giftNext('who')"}),
      uiRow({label:t('gift.toMail'),sub:t('gift.toMailS'),pic:uiPic('send'),chev:1,onclick:"giftNext('mail')"})],t('gift.who'))+
    (gave.length?uiList([uiRow({label:t('gift.mine'),sub:t('gift.mineS',{n:gave.length}),pic:uiPic('gift'),chev:1,onclick:"giftNext('mine')"})]):'')});
}

function gfWho(){
  const d=typeof CREWDATA!=='undefined'?CREWDATA.friends:undefined;
  if(d===undefined&&!GIFTS.fr){GIFTS.fr=1;api('friends').then(function(r){CREWDATA.friends=r;GIFTS.frErr=null}).catch(function(e){GIFTS.frErr=e}).then(function(){GIFTS.fr=0;renderBg()})}
  const list=d&&(d.friends||[]).filter(x=>x.status==='accepted');
  let body;
  if(!d)body=GIFTS.frErr?uiStack('<p class="gf-fine" role="status">'+esc(t('gift.loadErr'))+'</p>',uiBtn(t('gift.retry'),"GIFTS.frErr=null;render()")):uiSkel(4);
  else if(!list.length)body=uiStack('<p class="gf-lead">'+esc(t('gift.noFriends'))+'</p>',uiBtn(t('gift.toMail'),"giftNext('mail')"));
  else body=uiList(list.map(function(x){
    const nm=x.name||x.handle;
    return uiRow({raw:1,label:esc(nm)+(x.pro?' '+uiPro({in:true}):''),sub:esc(x.pro?t('gift.hasPro'):'@'+x.handle),pic:'<span class="gf-ava" aria-hidden="true">'+esc(String(nm).trim().charAt(0).toUpperCase())+'</span>',chev:1,
      onclick:"giftNext('len',{to:{handle:'"+esc(x.handle)+"',name:'"+esc(String(nm).replace(/'/g,''))+"'}})"});
  }),t('gift.friends'));
  return uiScreen({title:t('gift.who'),body:body});
}

function gfMail(q){
  const r=uiScreen({title:t('gift.mailT'),bar:uiBtn(t('gift.next'),'giftMailNext()','primary'),body:
    uiField({id:'gf_mail',type:'email',mode:'email',label:t('gift.mailL'),place:'name@example.com',value:q.to&&q.to.email||''})+
    '<p class="gf-fine" id="gf_mailsay" role="status">'+esc(q.bad?t('gift.mailBad'):t('gift.mailHint'))+'</p>'});
  setTimeout(function(){uiFormDraft('gift:mail','#view')},0);
  return r;
}
function giftMailNext(){
  const el=document.getElementById('gf_mail'), v=String(el&&el.value||'').trim();
  if(!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/.test(v)){const s=document.getElementById('gf_mailsay');if(s)s.textContent=t('gift.mailBad');haptic('warn');return}
  giftHere().to={email:v};
  giftNext('len',{to:{email:v}});
}

function gfLen(q){
  const P=giftPrices(), n=q.months||3, price=giftTotal(n,P);
  const opt=function(m){
    const p=giftTotal(m,P), off=giftSaving(m,P);
    return'<button type="button" class="gf-opt'+(m===n?' on':'')+'" aria-pressed="'+(m===n)+'" onclick="giftMonths('+m+')"><span class="m"><b>'+esc(giftLen(m))+'</b><span>'+
      esc(m===1?t('gift.same'):t('gift.perMonth',{price:giftMoney(p/m)}))+'</span></span><span class="p"><b>'+esc(giftMoney(p))+'</b>'+(off?'<span class="gf-save">'+esc(t('gift.save',{n:off}))+'</span>':'')+'</span></button>';
  };
  return uiScreen({title:t('gift.lenT'),bar:uiBtn(t('gift.nextPrice',{price:giftMoney(price)}),"giftNext('card')",'primary'),body:
    '<p class="gf-lead">'+esc(t('gift.lenLead'))+'</p>'+
    '<div class="gf-len" role="group" aria-label="'+uiAttr(t('gift.lenT'))+'">'+GIFT_LENS.map(opt).join('')+'</div>'+
    '<div class="k-group"><div class="k-sec">'+esc(t('gift.other'))+'</div>'+
      uiSeg({items:GIFT_MORE.map(m=>[String(m),giftLen(m)]),cur:String(n),act:'giftMonthsChip({v})',id:'gift-more',start:1,label:t('gift.other')})+'</div>'});
}
function giftMonths(m){giftHere().months=m;render()}
function giftMonthsChip(v){giftMonths(Number(v))}

/* The card as the friend will see it: the box, the greeting, the length, who it is from (face and name, large), and
   the giver's own words. While they have written nothing the card says so in the field's grey example, marked as an
   example (.ph): it is never sent as their words (giftCardNext reads only the field). */
const GIFT_WORDS=140;
function giftFrom(u){return'<div class="gf-from">'+avaFor(u.handle,giftName(u),0,'gf-ava')+'<span><b>'+esc(giftName(u))+'</b>'+(u.handle?'<span>@'+esc(u.handle)+'</span>':'')+'</span></div>'}
function giftCardHtml(q,words,ph){
  const me=CL().user||{}, oc=giftOc(q.oc||'bday');
  return'<div class="gf-card"><img src="img/gift/closed.webp" alt="" width="720" height="720"><div class="tx"><div class="oc">'+esc(t(oc[2]))+'</div>'+
    '<div class="t">'+uiPro({in:true})+' · '+esc(giftLen(q.months||3))+'</div>'+
    '<div class="gf-note">'+giftFrom(me)+(words||ph?'<div class="msg'+(words?'':' ph')+'" id="gf_cardmsg">'+esc(words||ph)+'</div>':'')+'</div></div></div>';
}
function gfCard(q){
  const r=uiScreen({title:t('gift.cardT'),bar:uiBtn(t('gift.next'),'giftCardNext()','primary'),body:
    giftCardHtml(q,q.words,t('gift.wordsPh'))+
    '<div class="k-group"><div class="k-sec">'+esc(t('gift.occasion'))+'</div>'+
      uiSeg({items:GIFT_OCS.map(o=>[o[0],t(o[1])]),cur:q.oc||'bday',act:'giftOcPick({v})',id:'gift-oc',start:1,label:t('gift.occasion')})+'</div>'+
    uiField({id:'gf_words',rows:3,max:GIFT_WORDS,label:t('gift.words'),place:t('gift.wordsPh'),value:q.words||'',oninput:'giftWordsIn(this)'})+
    uiField({id:'gf_when',type:'date',label:t('gift.when'),value:q.when||''})});
  setTimeout(function(){uiFormDraft('gift:card:'+giftWho(q),'#view')},0);
  return r;
}
/* The card follows the typing; empty, it shows the grey example again. */
function giftWordsIn(el){
  const m=document.getElementById('gf_cardmsg'), v=el.value.trim();
  if(m){m.textContent=v||t('gift.wordsPh');m.classList.toggle('ph',!v)}
}
const giftWho=q=>q.to?(q.to.handle||q.to.email||''):'';
const giftField=id=>{const el=document.getElementById(id);return el?String(el.value||''):null};
function giftOcPick(v){const h=giftHere(), w=giftField('gf_words');if(w!=null)h.words=w;const d=giftField('gf_when');if(d!=null)h.when=d;h.oc=v;render()}
function giftCardNext(){
  const h=giftHere();h.words=(giftField('gf_words')||'').trim().slice(0,GIFT_WORDS);h.when=giftField('gf_when')||'';
  giftNext('check');
}

/* When it is handed over: the morning of the day picked, 9:00 there, or now. */
function giftWhen(q){
  if(!q.when)return null;
  const d=new Date(q.when+'T09:00:00');
  return isNaN(d)||d.getTime()<=Date.now()?null:d.getTime();
}
function gfCheck(q){
  const P=giftPrices(), price=giftTotal(q.months||3,P), at=giftWhen(q);
  const toName=q.to?(q.to.name||q.to.email||''):'';
  return uiScreen({title:t('gift.checkT'),bar:uiBtn(t('gift.pay',{price:giftMoney(price)}),'giftPay(this)','primary'),body:
    (q.soon?'<p class="gf-soon" role="status">'+esc(t('gift.soon'))+'</p>':'')+giftCardHtml(q,q.words,'')+
    uiList([uiRow({label:t('gift.to'),value:toName}),uiRow({label:t('gift.length'),value:giftLen(q.months||3)}),
      uiRow({label:t('gift.handed'),value:at?fmtDate(new Date(at),{day:'numeric',month:'short'}):t('gift.now')}),
      uiRow({raw:1,label:'<b>'+esc(t('gift.total'))+'</b>',value:giftMoney(price)})])+
    '<p class="gf-fine">'+esc(t('gift.fine1'))+' '+esc(t('gift.fine2'))+' '+esc(t('gift.fine3'))+'</p>'});
}
async function giftPay(el){
  const q=giftHere();
  try{
    await uiBusy(el,function(){return api('gift/create',{method:'POST',body:{to:q.to,months:q.months||3,occasion:q.oc||'bday',words:q.words||'',send_at:giftWhen(q),lang:LANGUAGE()}})});
  }catch(e){
    if(e&&(e.code==='gift.soon'||e.data&&e.data.error==='gift.soon')){q.soon=1;haptic('warn');render();return}
    toast(t('gift.sendErr'),{kind:'bad'});
  }
}

function gfMine(){
  giftLoad();
  const gave=GIFTS.inbox&&GIFTS.inbox.gave;
  const st={opened:'gift.stOpened',paid:'gift.stWaits',refunded:'gift.stBack',expired:'gift.stGone'};
  return uiScreen({title:t('gift.mineT'),body:!gave?uiSkel(3):!gave.length?'<p class="gf-lead">'+esc(t('gift.mineNone'))+'</p>':
    uiList(gave.map(g=>uiRow({label:g.to.mail?t('gift.toMailed'):giftName(g.to),sub:giftLen(g.months)+' · '+t(st[g.status]||'gift.stWaits'),pic:uiPic('gift')})))});
}

/* ---------- opening ---------- */
/* The box sits closed, with light at the lid's seam. A tap: it squats, the lid lifts off, light blooms from inside,
   a Pro card rises out of the box and comes forward, and the words and the button follow. The box's rim hides the
   card's lower part while it is still inside (.gf-clip). With reduce-motion the box fades and the card is simply there. */
function gfOpen(q){
  const g=giftGot().find(x=>x.id===q.id)||GIFTS.opened&&GIFTS.opened.g;
  if(!g){giftLoad();return uiScreen({title:'',body:GIFTS.inbox?'<p class="gf-lead">'+esc(t('gift.gone'))+'</p>':uiWait(t('pro.load'),{start:true})})}
  const who=giftName(g.from), done=GIFTS.opened&&GIFTS.opened.id===g.id?GIFTS.opened:null;
  const until=done?proDay(done.until):null, oc=giftOc(g.occasion);
  return uiScreen({title:'',body:
    '<div class="gf-open'+(done?' open done':'')+'" id="gf_open">'+
      '<div class="gf-hint">'+(g.from?avaFor(g.from.handle,who,0,'gf-ava'):'')+'<b>'+esc(t('gift.openT',{name:who}))+'</b><span>'+esc(t('gift.tap'))+'</span></div>'+
      '<div class="gf-sc"><div class="gf-floor"></div><div class="gf-rays"></div>'+
        '<div class="gf-boxl"><div class="gf-seam"></div><img class="gf-closed" src="img/gift/closed.webp" alt=""><img class="gf-base" src="img/gift/open.webp" alt="">'+
          '<div class="gf-inner"></div><div class="gf-bloom"></div><div class="gf-lid"><img src="img/gift/lid.webp" alt=""></div></div>'+
        '<div class="gf-clip"><div class="gf-beam"></div><canvas id="gf_dust"></canvas>'+
          '<div class="gf-pass" aria-hidden="true"><div class="wm" translate="no">OVERHUMAN</div><div class="big" translate="no">Pro</div><div class="len">'+esc(giftLen(g.months))+'</div>'+
          '<div class="bt"><span>'+esc(t('gift.fromName',{name:who}))+'</span><span>'+(until?esc(t('gift.until',{date:until})):'')+'</span></div></div></div>'+
        '<button type="button" class="gf-tap" aria-label="'+uiAttr(t('gift.openA11y'))+'" onclick="giftUnwrap()"></button></div>'+
      '<div class="gf-words"><div class="oc">'+esc(t(oc[2]))+'</div>'+
        '<div class="gf-note">'+(g.from?giftFrom(g.from):'')+(g.words?'<div class="msg">'+esc(g.words)+'</div>':'')+'</div></div>'+
      '<div class="gf-after">'+
        (done?'<p class="gf-fine" role="status"><b>'+esc(t('gift.accepted',{date:until}))+'</b><br>'+esc(t('gift.endsSub'))+'</p>':'<p class="gf-fine">'+esc(t('gift.endsSub'))+'</p>')+
        (done?'':uiBtn(t('gift.accept'),"giftAccept('"+esc(g.id)+"',this)",'primary'))+
        (g.from?uiBtn(t('gift.thank',{name:who}),"giftThank('"+esc(g.from.handle)+"')"):'')+
      '</div></div>'});
}
function giftUnwrap(){
  const el=document.getElementById('gf_open');if(!el||el.classList.contains('open'))return;
  el.classList.add('open');
  setTimeout(function(){haptic('ok')},420);
  setTimeout(giftDust,520);
}
async function giftAccept(id,el){
  const g=giftGot().find(x=>x.id===id);
  try{
    const r=await uiBusy(el,function(){return api('gift/open',{method:'POST',body:{id:id}})});
    GIFTS.opened={id:id,g:g,until:r.until};
    if(GIFTS.inbox)GIFTS.inbox.got=GIFTS.inbox.got.filter(x=>x.id!==id);
    haptic('ok');
    if(typeof proLoad==='function')proLoad().then(function(){renderBg()});
    render();
  }catch(e){toast(t(e&&e.status===404?'gift.gone':'gift.openErr'),{kind:'bad'})}
}
/* Thank the giver: their chat, with the words ready (ui/crew-look.js clProfChat opens it). */
function giftThank(h){if(typeof clProfChat==='function')clProfChat(h);else go('friend',{handle:h})}

/* Light dust rising out of the open box: small rounded squares, violet and white. */
let GIFT_RAF=0;
function giftDust(){
  const c=document.getElementById('gf_dust');
  if(!c||(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches))return;
  const d=window.devicePixelRatio||1, W=c.offsetWidth, H=c.offsetHeight;c.width=W*d;c.height=H*d;
  const x=c.getContext('2d');x.scale(d,d);
  const sx=v=>(v+0.2)/1.4*W, sy=v=>(v+1.2)/1.8*H, col=['rgba(201,184,255,','rgba(245,245,247,','rgba(150,120,255,'], P=[], t0=performance.now();
  cancelAnimationFrame(GIFT_RAF);
  (function f(now){
    const el=now-t0;x.clearRect(0,0,W,H);
    if(el<1500)for(let k=0;k<3;k++)P.push({x:sx(.2+Math.random()*.6),y:sy(.45+Math.random()*.14),vx:(Math.random()-.5)*.25,vy:-(.6+Math.random()*1.4),s:2+Math.random()*3,l:0,L:70+Math.random()*60,c:col[Math.random()*3|0]});
    for(const p of P){p.l++;p.x+=p.vx;p.y+=p.vy;p.vy*=.993;const a=Math.sin(Math.PI*Math.min(1,p.l/p.L))*.9;if(a<=0)continue;
      x.fillStyle=p.c+a+')';x.beginPath();if(x.roundRect)x.roundRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s,p.s*.3);else x.rect(p.x-p.s/2,p.y-p.s/2,p.s,p.s);x.fill()}
    if(el<3200&&document.getElementById('gf_dust')===c)GIFT_RAF=requestAnimationFrame(f);else x.clearRect(0,0,W,H);
  })(t0);
}

/* The letter's link, /?gift=<token>: the gift becomes this account's and opens. Read once at load and taken out of
   the address; asked once the person is signed in. */
const GIFT_LINK=(function(){
  try{const u=new URL(location.href), k=u.searchParams.get('gift');if(!k||!/^[0-9a-f]{32,128}$/.test(k))return null;
    u.searchParams.delete('gift');history.replaceState(history.state,'',u.pathname+u.search+u.hash);return{token:k}}catch(e){return null}
})();
function giftClaim(){
  if(!GIFT_LINK||GIFT_LINK.done||!signedIn())return;
  GIFT_LINK.done=1;
  api('gift/claim',{method:'POST',body:{token:GIFT_LINK.token}}).then(function(r){GIFTS.at=0;giftLoad(true);go('gift',{step:'open',id:r.id})})
    .catch(function(){toast(t('gift.gone'),{kind:'bad'})});
}
if(GIFT_LINK)setTimeout(function wait(){if(signedIn())giftClaim();else if(!GIFT_LINK.done)setTimeout(wait,1500)},800);
/* A half-written address or card comes back after iOS stopped the app (ui/form-draft.js): the draft is named after
   who the card is for, so two cards never fill each other in. */
if(typeof uiFormDef==='function')uiFormDef('gift',{get title(){return t('gift.title')},open:function(f,id){
  const p=String(id||'').split(':'), who=p.slice(2).join(':');
  if(p[1]!=='card'||!who)return go('gift',{step:'mail'});
  go('gift',{step:'card',to:who.indexOf('@')>0?{email:who}:{handle:who,name:who}});
}});
