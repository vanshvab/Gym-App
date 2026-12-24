/* OVERHUMAN — For trainers and partners: who you are, what already works for you, what is not there yet, and an
   application by letter.

   Ivan, 24 Dec: «Для тренерів і партнерів: сторінка з'являється в «Інше» для всіх, заявки йдуть листом на
   hello@overhuman.app. Відсотки й виплати лишаються вимкненими.» It has a switch of its own; the partner programme
   (ui/screen-partner.js) stays behind PARTNER_ON, and no word of it is said here.

   Every row opens the function it names, as it is today. The letter is written on the phone and shown whole before
   the person sends it from their own mail: the app sends nothing and the server keeps nothing. */
const FORWORK_ON=true;
const FW_KINDS={                         // icon, what works today: [icon, name, line, where it leads]
  coach:['me',[['send','forwork.link','forwork.link_coach','plans'],['clipboardPlus','forwork.file','forwork.fileS','file'],['comment','forwork.chat','forwork.chatS','code']]],
  food:['food',[['food','forwork.rcp','forwork.rcpS','recipes'],['search','forwork.diary','forwork.diaryS','diary'],['download','forwork.table','forwork.tableS','table'],['comment','forwork.chat','forwork.chatS','code']]],
  gym:['barbell',[['send','forwork.link','forwork.link_gym','plans'],['barbell','forwork.eq','forwork.eq_gym','gear'],['crew','forwork.comp','forwork.compS','compete']]],
  shop:['bag',[['send','forwork.link','forwork.link_shop','plans'],['barbell','forwork.eq','forwork.eq_shop','gear']]],
  club:['crew',[['send','forwork.link','forwork.link_club','plans'],['crew','forwork.comp','forwork.compS','compete'],['userPlus','forwork.code','forwork.codeS','code']]],
  blog:['camera',[['camera','forwork.pic','forwork.picS','recap'],['send','forwork.link','forwork.link_blog','plans'],['userPlus','forwork.code','forwork.codeS','code']]]
};
const FW_GO={plans:"go('plans')",file:"go('progImport')",recipes:"go('recipes')",diary:'addAt(null)',table:'exportTablesSheet()',
  gear:'gymSheet()',compete:"go('compete')",recap:"go('recapList')",code:'fwCode()'};
const FW_KEY={k:function(k){return'forwork.k.'+k},t:function(k){return'forwork.t.'+k},s:function(k){return'forwork.s.'+k},no:function(k){return'forwork.no.'+k}};   // the name, the title, the line, what is missing
const fwKind=function(p){const k=(p||{}).k;return Object.prototype.hasOwnProperty.call(FW_KINDS,k)?k:'coach'};
/* The code is the account's own, so it needs one. */
function fwCode(){if(signedIn())bringOpen();else authSheet()}
/* Someone the app knows to be under 18 reads the page; the application is for adults. */
const fwMayApply=function(){return !ageMinorNow()};
function fwItem(){return FORWORK_ON?uiRow({pic:uiPic('briefcase'),raw:true,label:esc(t('forwork.row')),sub:esc(t('forwork.rowSub')),onclick:"go('forwork')",chev:true}):''}
function viewForwork(){
  return uiScreen({title:t('forwork.row'),body:uiBlocks([uiList(Object.keys(FW_KINDS).map(function(k){
    return uiRow({pic:uiPic(FW_KINDS[k][0]),raw:true,cls:'cal-wrap',label:esc(t(FW_KEY.k(k))),sub:esc(t(FW_KEY.s(k))),onclick:"go('forworkKind',{k:'"+k+"'})",chev:true})}),t('forwork.who'))])});
}
function viewForworkKind(p){
  const k=fwKind(p);
  return uiScreen({title:t(FW_KEY.t(k)),body:uiBlocks([
    uiList(FW_KINDS[k][1].map(function(r){return uiRow({pic:uiPic(r[0]),raw:true,cls:'cal-wrap',label:esc(t(r[1])),sub:esc(t(r[2])),onclick:FW_GO[r[3]],chev:true})}),t('forwork.now')),
    '<div class="k-group"><div class="k-sec">'+esc(t('forwork.notYet'))+'</div><p class="fw-none sm muted">'+esc(t(FW_KEY.no(k)))+'</p></div>',
    uiStack(fwMayApply()?uiBtn(t('forwork.apply'),"go('forworkAsk',{k:'"+k+"'})",'primary'):'','<p class="pt-note">'+esc(t('forwork.terms'))+'</p>')])});
}

/* ---------- the application ---------- */
let FWNOW=null;                          // {who, k, name, page, about, adult}: what is in the form on screen
const fwDraft=function(k){return'fwask:'+k};
function fwForm(k){
  const who=(CL().user||{}).handle||'';
  if(!FWNOW||FWNOW.k!==k||FWNOW.who!==who){
    const f=(formDraftOf(fwDraft(k))||{}).f||{};
    FWNOW={who:who,k:k,name:f.fw_name||'',page:f.fw_page||'',about:f.fw_about||'',adult:!!f.fw_adult};
  }
  return FWNOW;
}
const fwReady=function(f){return !!(f.name.trim()&&f.adult)};
/* The one text: the screen shows it, the mail opens with it, Copy takes it. */
function fwLetter(f){
  const line=function(k,v){return v?t('forwork.line',{k:t(k),v:v}):''};
  return{to:SUPPORT_MAIL,subject:t('forwork.subjV',{k:t(FW_KEY.k(f.k)).toLowerCase()}),
    lines:[line('forwork.l_kind',t(FW_KEY.k(f.k))),line('forwork.l_name',f.name.trim()),line('forwork.l_page',f.page.trim()),line('forwork.l_about',f.about.trim()),f.adult?t('forwork.adultLine'):''].filter(Boolean)};
}
const fwMailto=function(L){return'mailto:'+L.to+'?subject='+encodeURIComponent(L.subject)+'&body='+encodeURIComponent(L.lines.join('\r\n'))};
const fwLines=function(f){return fwLetter(f).lines.map(function(x){return'<span>'+esc(x)+'</span>'}).join('')};
function fwEnd(f){
  return fwReady(f)?uiStack(uiBtn(t('forwork.open'),'fwMail()','primary'),uiBtn(t('forwork.copy'),'fwCopy()')):'<p class="st-foot">'+esc(t('forwork.need'))+'</p>';
}
function viewForworkAsk(p){
  const k=fwKind(p); if(!fwMayApply())return viewForworkKind(p);
  const f=fwForm(k), L=fwLetter(f), field=function(id,key){return uiField({id:'fw_'+id,label:t(key),value:f[id],oninput:'fwTyped()'})};
  return uiScreen({title:t('forwork.aT'),body:uiBlocks([
    uiStack(field('name','forwork.name'),field('page','forwork.page'),field('about','forwork.about'),
      '<div class="k-list">'+stSwitch(t('forwork.adult'),f.adult,'fwAdult')+'<input type="checkbox" id="fw_adult" hidden'+(f.adult?' checked':'')+'></div>'),
    '<div class="k-group"><div class="k-sec">'+esc(t('forwork.letter'))+'</div><div class="k-list">'+
      uiRow({raw:true,cls:'cal-wrap',label:esc(t('forwork.to')),sub:'<span translate="no">'+esc(L.to)+'</span>'})+
      uiRow({raw:true,cls:'cal-wrap',label:esc(t('forwork.subj')),sub:esc(L.subject)})+
      '<div class="k-row"><div class="k-main fw-letter" id="fw_letter">'+fwLines(f)+'</div></div></div><p class="st-foot">'+esc(t('forwork.foot'))+'</p></div>',
    '<div id="fw_end">'+fwEnd(f)+'</div>'])});
}
/* Each key: the letter under the form is the letter that would be sent. The form itself is not drawn again. */
function fwTyped(){
  const f=FWNOW; if(!f)return;
  ['name','page','about'].forEach(function(x){const e=$('#fw_'+x);if(e)f[x]=e.value});
  const l=$('#fw_letter'), e=$('#fw_end'), had=e&&!!e.querySelector('.k-btn');
  if(l)l.innerHTML=fwLines(f);
  if(e&&had!==fwReady(f))e.innerHTML=fwEnd(f);
}
function fwAdult(v){
  fwTyped(); FWNOW.adult=v==='1';
  const c=$('#fw_adult'); if(c)c.checked=FWNOW.adult;
  uiFormKeep(); render();
}
/* Handed over to the mail: nothing is left to carry on with, and the form still holds it if the mail did not open. */
function fwMail(){
  fwTyped(); if(!fwReady(FWNOW))return;
  uiFormDone(fwDraft(FWNOW.k)); location.href=fwMailto(fwLetter(FWNOW)); render();
}
async function fwCopy(){
  fwTyped(); const L=fwLetter(FWNOW);
  try{await navigator.clipboard.writeText([t('forwork.line',{k:t('forwork.to'),v:L.to}),t('forwork.line',{k:t('forwork.subj'),v:L.subject}),''].concat(L.lines).join('\n'));toast(t('forwork.copied'),{kind:'ok'})}
  catch(e){toast(t('forwork.copyNo'),{kind:'warn'})}
}
/* After a draw (app.js): the form keeps what is typed. */
function fwAfterRender(now){if(now==='forworkAsk'&&$('#fw_name'))uiFormDraft(fwDraft(FWNOW.k),'.k-screen')}
uiFormDef('fwask',{get title(){return t('forwork.draft')},open:function(f,id){go('forworkAsk',{k:String(id||'').split(':')[1]})}});
