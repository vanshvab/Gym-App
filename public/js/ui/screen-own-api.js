/* OVERHUMAN — "My API": the person's own keys to their own records (worker/own-api.js, docs/own-api.md)

   Three screens: the keys, a new one with a name, and the key itself, shown once. The key lives only in OAKEY while
   that last screen is open: never in the state, a draft, the address or the screen's saved place. The server decides
   everything that matters; without Pro the row leads to the Pro screen, unless a key already made is there to delete. */
let OASTAT=null, OAKEY=null, OASKED=false;
const OA_NAME_MAX=40;
async function ownApiLoad(){
  if(!signedIn()){OASTAT={signedOut:true};return}
  try{OASTAT=await api('own-api')}catch(e){OASTAT={error:e.message}}
}
const ownApiKeys=()=>OASTAT&&OASTAT.keys||[];
const ownApiShut=()=>!proHas('api')&&!(signedIn()&&ownApiKeys().length);
function ownApiOpen(){
  if(ownApiShut()){proOpen('api');return}
  OASTAT=null;OAKEY=null;go('ownapi');ownApiAsk();
}
function ownApiAsk(){return ownApiLoad().then(renderBg)}
/* The row of Import and export. */
function ownApiRow(){
  const n=signedIn()?ownApiKeys().length:0;
  return uiRow({pic:uiPic('key'),raw:true,label:esc(t('ownapi.title')),sub:esc(n?t('ownapi.rowN',{n:n}):t('ownapi.rowNone')),onclick:'ownApiOpen()',end:ownApiShut()?uiPro({in:true}):'',chev:true});
}
const oaP=(x,cls)=>'<p class="oa-p'+(cls?' '+cls:'')+'">'+esc(x)+'</p>';
const oaCode=(x,id)=>'<code class="oa-code"'+(id?' id="'+id+'"':'')+' translate="no">'+esc(x)+'</code>';
/* One example that works as it stands once the key is in it. */
const oaExample=(url,key)=>'curl -H "Authorization: Bearer '+key+'" '+url+'workouts';

function viewOwnApi(){
  const s=OASTAT; let body;
  if(ownApiShut()&&s)return uiScreen({title:t('ownapi.title'),body:uiStack(oaP(t('ownapi.what')),ownApiMark())});
  if(!s){body=uiWait(t('ownapi.title'));if(!OASKED){OASKED=true;ownApiAsk().finally(()=>{OASKED=false})}}
  else if(s.signedOut)body=uiStack(oaP(t('ownapi.what')),oaP(t('ownapi.signIn'),'dim'),uiBtn(t('crew.signIn'),'authSheet()','primary'));
  else if(s.error)body=uiStack(oaP(s.error,'dim'),uiBtn(t('food.retry'),'OASTAT=null;render()'));
  else{
    const keys=s.keys, full=keys.length>=s.max;
    const row=k=>uiRow({pic:uiPic('key'),raw:true,label:'<span translate="no">'+usr(k.name)+'</span>',
      sub:esc(k.used?t('ownapi.used',{when:cWhen(Date.parse(k.used))}):t('ownapi.notUsed'))+(k.health?'<br>'+esc(t('ownapi.health')):''),
      end:'<button type="button" class="iconbtn plain oa-del" aria-label="'+uiAttr(t('ownapi.drop',{name:usr(k.name)}))+'" onclick="ownApiDropAsk(\''+esc(k.id)+'\')">'+icon('trash',18)+'</button>'});
    body=uiStack(oaP(t('ownapi.what')),
      !proHas('api')?ownApiMark():full?oaP(t('ownapi.max',{n:s.max}),'dim'):uiBtn(t('ownapi.make'),"go('ownapiNew')",'primary'),
      keys.length?uiList(keys.map(row),t('ownapi.listT')):'',
      '<div class="k-stack oa-tell">'+oaP(t('ownapi.gives'))+oaP(t('ownapi.notGiven'))+'</div>',
      '<div class="oa-ex"><b>'+esc(t('ownapi.exT'))+'</b>'+oaCode(oaExample(s.url,t('ownapi.exKey')))+'</div>');
  }
  return uiScreen({title:t('ownapi.title'),body:body});
}
const ownApiMark=()=>uiList([uiRow({label:esc(t('pro.whyApi')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('api')"})]);

function viewOwnApiNew(){
  if(!proHas('api'))return uiScreen({title:t('ownapi.newT'),body:ownApiMark()});
  return uiScreen({title:t('ownapi.newT'),body:'<div class="k-stack" id="oa_form">'+
      '<label class="k-field"><span class="k-flabel">'+esc(t('ownapi.name'))+'</span><input type="text" id="oa_n" maxlength="'+OA_NAME_MAX+'" autocomplete="off" placeholder="'+uiAttr(esc(t('ownapi.namePh')))+'" oninput="uiDirty(this)"></label>'+
      '<div class="k-list oa-sw">'+uiHidden('oa_h','0')+switchRow(t('ownapi.hlT'),false,'ownApiHealth',{sub:t('ownapi.hlSub')})+'</div></div>',
    bar:uiBtn(t('ownapi.make'),'ownApiMake(this)','primary grow k-idle',' data-save')});
}
function ownApiHealth(v){const h=document.getElementById('oa_h');if(!h)return;h.value=v==='1'?'1':'0';oaPaint();uiFormKeep()}
function oaPaint(){
  const h=document.getElementById('oa_h'), b=document.querySelector('#oa_form .swrow'), on=!!h&&h.value==='1';
  if(b){b.setAttribute('aria-checked',on);b.setAttribute('onclick',"ownApiHealth('"+(on?'0':'1')+"')")}
}
const OA_ERR={'api.sync':'ownapi.errSync','api.age':'ownapi.errAge','api.many':'ownapi.errMany'};
async function ownApiMake(btn){
  const n=document.getElementById('oa_n'), name=(n&&n.value||'').trim(), health=(document.getElementById('oa_h')||{}).value==='1';
  if(!name){if(n)n.focus();return}
  try{
    const r=await uiBusy(btn,()=>api('own-api',{method:'POST',body:{name:name,health:health}}));
    uiFormDone('ownapi');OAKEY={name:name,key:r.key};OASTAT=null;
    haptic('success');
    if(NAV.length&&NAV[NAV.length-1].screen==='ownapiNew')NAV.pop();
    go('ownapiKey');
  }catch(e){
    if(e&&e.code==='api.pro'){await proLoad();proOpen('api');return}
    toast(e&&e.code==='api.max'?t('ownapi.max',{n:OASTAT&&OASTAT.max||3}):OA_ERR[e&&e.code]?t(OA_ERR[e.code]):e.message,{kind:'bad'});
  }
}

/* Opened again after the app was closed: the key is gone from here for good, so the keys are shown instead. */
function viewOwnApiKey(){
  if(!OAKEY)return viewOwnApi();
  return uiScreen({title:OAKEY.name,body:uiStack(oaP(t('ownapi.once')),oaCode(OAKEY.key,'oa_key'),
      uiBtn(t('ownapi.copy'),'ownApiCopy()','primary'),oaP(t('ownapi.secret'))),
    bar:uiBtn(t('ownapi.done'),'ownApiSeen()','grow')});
}
function ownApiSeen(){OAKEY=null;back()}
async function ownApiCopy(){
  if(!OAKEY)return;
  try{await navigator.clipboard.writeText(OAKEY.key);toast(t('ownapi.copied'),{kind:'ok'})}catch(e){toast(t('ownapi.copyHand'),{kind:'info'})}
}
function ownApiDropAsk(id){
  const k=ownApiKeys().find(x=>x.id===id);if(!k)return;
  confirmSheet(t('ownapi.dropQ'),t('ownapi.dropBody',{name:k.name}),t('ownapi.dropOk'),async function(){
    try{await api('own-api/drop',{method:'POST',body:{id:id}});toast(t('ownapi.dropDone'),{kind:'ok'})}catch(e){toast(e.message,{kind:'bad'})}
    await ownApiLoad();renderBg();
  });
}
/* After a draw: the name form keeps what is typed, the key is forgotten once its screen is left, and without Pro the
   row learns whether there is still a key to delete. */
function ownApiAfterRender(now){
  if(now==='ownapiNew'&&document.getElementById('oa_form')){uiFormDraft('ownapi','#oa_form');oaPaint()}
  if(OAKEY&&now!=='ownapiKey')OAKEY=null;
  if(now==='dataio'&&signedIn()&&!OASTAT&&!OASKED){OASKED=true;ownApiAsk().finally(()=>{OASKED=false})}
}
if(typeof uiFormDef==='function')uiFormDef('ownapi',{get title(){return t('ownapi.newT')},open:function(){TAB='me';NAV=[{screen:'dataio',params:{}},{screen:'ownapi',params:{}}];go('ownapiNew')}});
