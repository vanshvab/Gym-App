/* OVERHUMAN — Bring a friend: the personal link as a code to scan, Share and a small Copy.

   Ivan, 23 Dec: raccoons carrying a fridge under «Разом легше», the code, and what a friend brings; one button,
   «Поділитися», and a small one to copy. Was a sheet; it is a page of its own now, so Back returns where it was opened.
   The code is drawn here, on the phone, by the vendored qrcode-generator (MIT): the link leaves the device only
   when the person sends it. What is promised for it stands behind INVITE_REWARD (data/partner-terms.js), off:
   there is no Pro to give yet. Nothing is said of who came through the link either, for the server does not
   answer that; whoever says yes is among Friends. */
const BR_QR='js/vendor/qrcode-generator-2.0.4.js';
/* Ten posters: each opening of the page shows the next one, so a friend shown the code twice sees another animal. */
const BR_POSTERS=[['raccoons',748,560],['penguins',760,390],['cat',568,560],['kangaroo',470,560],['tortoise',638,560],['hamster',472,560],['bear',254,560],['elephant',448,560],['geese',760,450],['octopus',457,560]];
let CLINV=null;                          // {token, fail, plain} while the page is open
/* Which one is this phone's own count, kept beside the session: a poster turned over is not news for the sync. */
function brPoster(){return BR_POSTERS[((CL().poster||1)-1)%BR_POSTERS.length]}
function bringOpen(){CLINV=null;CL().poster=(CL().poster||0)%BR_POSTERS.length+1;save();go('bring')}
/* The other nine are fetched once the page is up, so the next opening has its picture without a connection too. */
let BRWARM=false;
function brWarm(){
  if(BRWARM||navigator.onLine===false||(navigator.connection&&navigator.connection.saveData))return;
  BRWARM=true;
  setTimeout(function(){BR_POSTERS.forEach(function(p){new Image().src='img/bring/'+p[0]+'.webp'})},1500);
}
function brLoad(){
  if(CLINV)return;
  const mine=CLINV={token:null,fail:false,plain:false};
  setTimeout(async function(){
    try{await loadScript(BR_QR,'qrcode')}catch(e){}
    const put=function(tok,done){
      if(CLINV!==mine||(tok===mine.token&&!done))return;
      mine.token=tok; mine.fail=done&&!tok;
      const top=NAV[NAV.length-1]; if(top&&top.screen==='bring')renderBg();
    };
    const kept=clInvKept();              // the code this phone holds is shown at once; the server's word follows
    if(kept)put(kept,false);
    const tok=await clInvToken();
    if(tok!==mine.token||!tok)put(tok,true);
    if(CLINV===mine)brWarm();
  },0);
}
function brAgain(){CLINV=null;render()}
function viewBring(){
  brLoad();
  const tok=CLINV.token, url=tok?clInvUrl(tok):'', qr=tok?brQrSvg(url):'';
  const box=CLINV.fail?'<div class="empty"><b>'+esc(t('bring.fail'))+'</b><p class="sm">'+esc(t('bring.offline'))+'</p>'+uiBtn(t('bring.again'),'brAgain()')+'</div>':
    !tok?uiWait(t('crewlook.loading')):qr||'<p class="cl-link">'+esc(url)+'</p>';
  const pic=brPoster(), head='bring.h.'+pic[0];
  const say=INVITE_REWARD?['bring.reward','bring.rewardSub']:['bring.scan','bring.scanSub'];
  return'<div class="cl-root br-root">'+uiScreen({title:t('bring.title'),body:uiStack(
    '<div class="br-card"><h3 class="br-head">'+esc(t(head))+'</h3><img class="br-pic" src="img/bring/'+pic[0]+'.webp" width="'+pic[1]+'" height="'+pic[2]+'" alt="" onerror="this.style.visibility=\'hidden\'"><div class="br-qrbox">'+box+'</div>'+
      '<div class="br-say"><b>'+esc(t(say[0]))+'</b><span>'+esc(t(say[1]))+'</span></div></div>',
    tok?'<div class="br-acts">'+uiBtn(t('crewlook.shareBtn'),'clInviteShare()','primary')+
      '<button type="button" class="k-btn br-copy" aria-label="'+esc(t('crewlook.copy'))+'" onclick="clInviteCopy()">'+icon('copy',20)+'</button></div>':'',
    tok&&CLINV.plain?'<p class="cl-link">'+esc(url)+'</p>':'',
    tok?uiBtn(t('crewlook.newLink'),'clInviteRevokeAsk()','ghost sm'):'')})+'</div>';
}
/* The code: level Q (a quarter may be lost), so the app's sign may cover the few squares in the middle. Neighbouring
   squares run together with round outer corners; the three corner eyes are drawn whole. */
function brQrSvg(text){
  if(typeof qrcode!=='function')return'';
  const q=qrcode(0,'Q'); q.addData(text); q.make();
  const n=q.getModuleCount(), m=2, w=n+2*m, k=7, c0=(n-k)/2, r=.42;
  const eye=function(y,x){return(y<7&&(x<7||x>=n-7))||(y>=n-7&&x<7)};
  const mid=function(y,x){return y>=c0&&y<c0+k&&x>=c0&&x<c0+k};
  const on=function(y,x){return y>=0&&x>=0&&y<n&&x<n&&!eye(y,x)&&!mid(y,x)&&q.isDark(y,x)};
  let d='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(on(y,x)){
    const u=on(y-1,x),b=on(y+1,x),l=on(y,x-1),g=on(y,x+1), a=u||l?0:r, e=u||g?0:r, f=b||g?0:r, h=b||l?0:r, X=x+m, Y=y+m;
    d+='M'+(X+a)+' '+Y+'H'+(X+1-e)+(e?'a'+e+' '+e+' 0 0 1 '+e+' '+e:'')+'V'+(Y+1-f)+(f?'a'+f+' '+f+' 0 0 1 -'+f+' '+f:'')+
      'H'+(X+h)+(h?'a'+h+' '+h+' 0 0 1 -'+h+' -'+h:'')+'V'+(Y+a)+(a?'a'+a+' '+a+' 0 0 1 '+a+' -'+a:'')+'z';
  }
  const eyes=[[0,0],[n-7,0],[0,n-7]].map(function(p){const X=p[0]+m,Y=p[1]+m;
    return'<rect x="'+(X+.5)+'" y="'+(Y+.5)+'" width="6" height="6" rx="1.7" fill="none" stroke="#111" stroke-width="1"/><rect x="'+(X+2)+'" y="'+(Y+2)+'" width="3" height="3" rx=".8" fill="#5B35C9"/>'}).join('');
  const s=k-1.4, at=w/2-s/2;
  return'<svg class="br-qr" viewBox="0 0 '+w+' '+w+'" role="img" aria-label="'+esc(t('crewlook.qr'))+'"><rect width="100%" height="100%" fill="#fff"/>'+
    '<path d="'+d+'" fill="#111"/>'+eyes+'<clipPath id="brsign"><rect x="'+at+'" y="'+at+'" width="'+s+'" height="'+s+'" rx="1.3"/></clipPath>'+
    '<image href="icon-180.png" x="'+at+'" y="'+at+'" width="'+s+'" height="'+s+'" clip-path="url(#brsign)"/></svg>';
}
async function clInviteShare(){
  const url=clInvUrl(CLINV.token), me=(CL().user||{}).handle||'';
  const data={title:'OVERHUMAN',text:t('crew.inviteText',{h:me}),url:url};
  try{if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return}}
  catch(e){if(e&&e.name==='AbortError')return}
  clInviteCopy();
}
/* A phone that refuses to copy gets the link in plain text, to press and hold. */
async function clInviteCopy(){
  try{await navigator.clipboard.writeText(clInvUrl(CLINV.token));toast(t('crew.linkCopied'),{kind:'ok'})}
  catch(e){if(CLINV)CLINV.plain=true;renderBg();toast(t('crewlook.copyNo'),{kind:'warn'})}
}
function clInviteRevokeAsk(){
  sheet('<div class="cl-invsheet">'+uiStack('<h3>'+esc(t('crewlook.newLinkQ'))+'</h3>','<p class="sm">'+esc(t('crewlook.newLinkWhat'))+'</p>',
    uiBtn(t('crewlook.newLink'),'clInviteRevoke(this)','danger'),uiBtn(t('crew.back'),'closeSheet()'))+'</div>');
}
async function clInviteRevoke(el){
  try{
    const r=await uiBusy(el,function(){return api('invite/link',{method:'POST',body:{revoke:true}})});
    clInvKeep(r.token,clInvWho()); if(CLINV)CLINV.token=r.token;
    toast(t('crewlook.newLinkDone'),{kind:'ok'});
  }catch(e){toast(t('crew.err.other'),{kind:'warn'})}
  closeSheet(); renderBg();
}
