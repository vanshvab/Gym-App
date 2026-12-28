/* OVERHUMAN — Admin › Voice check: ten sentences read aloud, and what the recogniser made of them

   For the owner alone, before anybody else sees the microphone (worker/voice.js VOICE_ON): one button, the words as
   they came, the foods found in them, and Right or Wrong by his own ear. When a second recogniser is set up on the
   server, the same recording goes to both and the two texts stand one above the other.

   Nothing of it is logged: the words live on this screen until the next sentence. Kept on this phone, never synced:
   which sentence was marked right or wrong (core/last-seen.js 'voiceten'). */
let VT=null;   // {n: which sentence, on: '' | 'wait' | 'hear' | 'work', ask, err, r: the server's answer}
const vtLang=()=>viewOf('voice.lang',LANGUAGE());
const vtMarks=()=>seenGet('voiceten')||{};
const vtNow=()=>VT||(VT={n:0,on:'',ask:false,err:'',r:null});
function vtHush(){micStop();if(VT)VT.on=''}
function vtDraw(){const b=$('#vt_box');if(b&&NAV.length&&NAV[NAV.length-1].screen==='adminVoice')b.innerHTML=tr(vtBox())}
function vtLangSet(l){vtHush();VT=null;viewSet('voice.lang',l);render()}
function vtPick(n){vtHush();VT=Object.assign(vtNow(),{n:n,err:'',r:null,ask:false});render()}
function vtGo(){
  const v=vtNow(), me={}; vtHush();
  Object.assign(v,{err:'',r:null,ask:false});
  if(aiAllOff()){v.err=t('say.aiConsent');vtDraw();return}
  if(!aiFeatOn('voice')){v.ask=true;vtDraw();return}
  v.on='wait';v.me=me;vtDraw();
  const mine=function(fn){return function(a){if(VT===v&&v.me===me&&v.on)fn(a)}}, end=function(e){v.on='';v.err=e;haptic(e?'bad':'ok');vtDraw()};
  micStart({live:mine(function(){v.on='hear';vtDraw()}),level:mine(micLevel),fail:mine(function(k){end(t(k))}),
    done:mine(async function(rec){
      if(!rec){end(t('say.errQuiet'));return}
      v.on='work';vtDraw();
      if(v.up){await v.up;v.up=null}
      const r=await voiceSend(rec,vtLang(),{try:true});
      if(VT!==v||v.me!==me||!v.on)return;
      if(r.off){end(voiceWhy(r));return}
      v.r=r;end('');
    })});
}
function vtYes(){vtNow().up=aiFeatSet('voice',true);vtGo()}
function vtStop(){if(vtNow().on==='hear')micEnd();else{vtHush();vtDraw()}}
/* Right or wrong, per recogniser: {uk: {Whisper: {0: 1, 3: 0}}} */
function vtMark(by,ok){
  const v=vtNow(), m=vtMarks(), l=m[vtLang()]||(m[vtLang()]={});
  (l[by]||(l[by]={}))[v.n]=ok?1:0;seenSet('voiceten',m);
  haptic('ok');render();
}
function vtClear(){const m=vtMarks();delete m[vtLang()];seenSet('voiceten',Object.keys(m).length?m:null);render()}
function vtScore(by){const m=(vtMarks()[vtLang()]||{})[by]||{}, k=Object.keys(m);return{n:k.length,ok:k.filter(function(i){return m[i]}).length}}
function vtFoods(text){
  const L=text?sayRead(text,[vtLang()]).lines:[];
  return L.length?L.map(function(l){return l.state==='ok'?bzName(l.o)+', '+bzAmt(l.o,l.q):'«'+l.said+'» '+t(l.state==='ask'?'admin.vtAsks':'admin.vtNot')}).join(' · '):t('admin.vtNoFood');
}
function vtText(by,raw,text){
  const m=((vtMarks()[vtLang()]||{})[by]||{})[vtNow().n];
  const b=function(ok,k){return'<button type="button" class="k-chip'+(m===ok?' on':'')+'" aria-pressed="'+(m===ok)+'" onclick="vtMark(\''+by+'\','+(ok?'true':'false')+')">'+icon(ok?'check':'close',16)+'<span>'+esc(t(k))+'</span></button>'};
  return'<div class="vtres"><b>'+usr(by)+'</b><p class="vtraw">'+usr(raw||'')+(raw?'':esc(t('admin.vtEmpty')))+'</p>'+(raw&&!text?'<p class="sm muted">'+esc(t('admin.vtCut'))+'</p>':'')+
    '<p class="sm muted">'+esc(vtFoods(text))+'</p><div class="k-chips">'+b(1,'admin.vtRight')+b(0,'admin.vtWrong')+'</div></div>';
}
function vtBox(){
  const v=vtNow(), r=v.r;
  if(v.ask)return uiStack(voiceAskHtml(),uiBtn(t('say.vAskYes'),'vtYes()','primary'));
  return uiStack('<div class="vtlive"><span class="mcbars'+(v.on==='hear'?' on':'')+'">'+micBars().replace(/^<span[^>]*>|<\/span>$/g,'')+'</span></div>',
    v.on?uiBtn(t(v.on==='work'?'say.cancel':'say.stop'),'vtStop()',v.on==='work'?'ghost':'primary'):
      '<button type="button" class="k-btn primary" id="vt_go" onclick="vtGo()">'+icon('mic',20)+'<span>'+esc(t('say.speak'))+'</span></button>',
    '<div class="vtout" role="status">'+(v.on?uiWaitIn(t(v.on==='wait'?'say.starting':v.on==='hear'?'say.listening':'say.working')):v.err?'<p class="synote">'+esc(v.err)+'</p>':
      r?vtText(r.by,r.raw,r.text)+(r.other?r.other.off?'<p class="sm muted">'+usr(r.other.by)+': '+esc(t('say.errDown'))+'</p>':vtText(r.other.by,r.other.text,r.other.text):''):'')+'</div>');
}
function viewAdminVoice(){
  if(!ADM_OWNER)return uiScreen({title:t('admin.vt'),body:'<p class="sm muted">'+esc(t('admin.err.admin.none'))+'</p>'});
  const v=vtNow(), l=vtLang(), ten=VOICE_TEN[l], done=(vtMarks()[l]||{}).Whisper||{}, all=Object.keys(vtMarks()[l]||{});
  foodMoreLoad();
  return'<div class="syscr">'+uiScreen({title:t('admin.vt'),body:uiStack(
    uiChips([['uk',SAY_NAME.uk],['en',SAY_NAME.en]],l,'vtLangSet'),
    '<div class="vtsay"><span class="sm muted">'+esc(t('admin.vtRead',{n:v.n+1,all:ten.length}))+'</span><p>'+usr('«'+ten[v.n]+'»')+'</p></div>',
    '<div id="vt_box">'+vtBox()+'</div>',
    uiList(ten.map(function(p,i){return uiRow({raw:true,cls:'wk-wrap',label:usr(p),onclick:'vtPick('+i+')',attr:'aria-current="'+(i===v.n)+'"',
      value:done[i]==null?'':t(done[i]?'admin.vtRight':'admin.vtWrong')})}),t('admin.vtTen')),
    all.map(function(by){const s=vtScore(by);return'<p class="sm">'+usr(by)+': '+esc(t('admin.vtScore',{ok:s.ok,n:s.n}))+'</p>'}).join(''),
    all.length?uiBtn(t('admin.vtClear'),'vtClear()','ghost'):'',
    uiList([uiRow({pic:uiPic('mic'),label:t('admin.vtWhole'),sub:t('admin.vtWholeSub'),chev:1,onclick:'sayOpen()'})]),
    '<p class="sm muted">'+esc(t('admin.vtFoot'))+'</p>')})+'</div>';
}
