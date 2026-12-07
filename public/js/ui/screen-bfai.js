/* OVERHUMAN — screen: body fat from photos, by AI, only with consent

   Off by default. The screen first says what is sent, to whom, what is kept
   and how rough the answer is, and asks once; nothing is sent until the
   person agrees. Then: a pose, the photo, optionally an earlier photo of the
   same pose to compare with, and one button. The answer is a range with its
   confidence — never one number — next to the tape estimate and the weight
   trend; with an earlier photo, whether the change is visible, or why the
   two cannot be compared. Under 18, or without the year of birth, there is
   nothing to turn on.

   Kept: numbers only, in ST.profile.bfAi (synced), each deletable, all
   deletable at once. The photos are read from the device, made smaller and
   sent for that one call (worker/body-ai.js keeps nothing of them).
   Layer rule: UI only. */

let BFAI={busy:false,err:'',refuse:''};       // the call in flight and its last outcome (not state: nothing to keep)
const bfaiList=()=>Array.isArray(ST.profile.bfAi)?ST.profile.bfAi:[];
const bfaiDays=pose=>bpList().filter(r=>bpHas(r,pose)).map(r=>r.date);      // newest first

/* What the screen shows, from the settings with defaults. A read only. */
function bfaiView(){
  const s=ST.settings, pose=BP_POSES.indexOf(s.bfAiPose)>=0?s.bfAiPose:'front';
  const days=bfaiDays(pose), now=days[0]||null;
  const prev=s.bfAiPrev==='none'?null:(days.indexOf(s.bfAiPrev)>0?s.bfAiPrev:(days[1]||null));
  return{on:s.bfAiOn===true,pose,now,prev,days};
}
function bfaiConfWord(c){return c==='high'?t('body.aiConfHigh'):c==='low'?t('body.aiConfLow'):t('body.aiConfMed')}
function bfaiNote(n){
  return n==='lighting_differs'?t('body.nLight'):n==='pose_differs'?t('body.nPose'):n==='distance_differs'?t('body.nDist'):
    n==='clothing_differs'?t('body.nCloth'):n==='blurry'?t('body.nBlur'):n==='partial_body'?t('body.nPart'):
    n==='heavy_clothing'?t('body.nHeavy'):t('body.nPump');
}
function bfaiTrend(r){
  const d=fmtD(r.prev);
  return r.trend==='leaner'?t('body.aiLeaner',{date:d}):r.trend==='same'?t('body.aiSame',{date:d}):
    r.trend==='fuller'?t('body.aiFuller',{date:d}):t('body.aiUnclear',{date:d});
}
/* DEXA is named on this screen, so it is explained here: a row that opens the (i) sheet. */
const bfaiDexaRow=()=>uiList([uiRow({label:t('body.dexaWhat'),pic:icon('info',18),chev:true,onclick:"abbrSheet('DEXA')"})]);
/* One estimate, read beside the tape and the weight. */
function bfaiResult(r){
  const sex=SEX(), bf=bfSummary(sex,HEIGHT(),ST.profile.ms), navy=bf.now!=null?bf.now:null, rd=pfRead(r,sex,navy);
  const one=v=>fmtNum(v,{minimumFractionDigits:1,maximumFractionDigits:1});
  let h='<div class="card bfaires" id="bfairesult"><b class="num bfairange">'+esc(t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)}))+'</b>'+
    '<p class="tiny dim">'+esc(t('body.aiVisual'))+'</p>'+
    '<p class="tiny dim">'+esc(t('body.aiConf',{c:bfaiConfWord(r.conf)}))+' · '+esc(fmtD(r.date))+'</p>';
  if(rd.low)h+='<p class="sm bfaiwarn">'+esc(t('body.aiLow',{floor:rd.floor}))+'</p>';
  if(r.prev){
    if(r.comparable)h+='<p class="sm"><b>'+esc(bfaiTrend(r))+'</b></p>';
    else h+='<p class="sm">'+esc(t('body.aiNotComp'))+' '+esc((r.notes.length?r.notes.map(bfaiNote):[t('body.nPose')]).join(', '))+'</p>';
  }
  if(navy!=null)h+='<p class="sm">'+esc(t('body.aiTape',{bf:one(navy)}))+'</p>';
  const wp=typeof weightPace==='function'?weightPace():null;
  if(wp)h+='<p class="sm">'+esc(t('body.aiWeight'))+': '+esc(tr(weightPaceText(wp)))+'</p>';
  if(rd.apart)h+='<p class="sm muted">'+esc(t('body.aiApart',{n:Math.round(rd.gap)}))+'</p>';
  return h+'</div>';
}
function viewBfAi(){
  const sex=SEX(), why=pfAllowed(sex,typeof ageNow==='function'?ageNow():null), v=bfaiView();
  if(why)return uiScreen({title:t('body.aiTitle'),body:'<p class="sm muted">'+esc(why==='minor'?t('body.aiMinor'):why==='sex'?t('body.aiNeedSex'):t('body.aiNeedBorn'))+'</p>'});
  if(!v.on)return uiScreen({title:t('body.aiTitle'),body:uiStack(
      '<p class="sm">'+esc(t('body.aiWhat'))+'</p>',
      '<p class="sm muted">'+esc(t('body.aiSends'))+'</p>',
      '<p class="sm muted">'+esc(t('body.aiKeeps'))+'</p>',
      '<p class="sm muted">'+esc(t('body.aiHonest'))+'</p>',
      bfaiDexaRow()),
    bar:uiBtn(t('body.aiAgree'),'bfaiAgree()','primary grow')});
  const mine=bfaiList().filter(r=>r.pose===v.pose);
  let state;
  if(BFAI.busy)state=uiWait(t('body.aiBusy'));
  else if(BFAI.refuse)state='<p class="sm bfaistate">'+esc(BFAI.refuse)+'</p>';
  else if(BFAI.err)state='<p class="sm bfaistate">'+esc(BFAI.err)+'</p>';
  else state=mine.length?bfaiResult(mine[0]):'';
  const body=uiStack(
      uiChips(BP_POSES.map(p=>[p,bpPoseName(p)]),v.pose,'bfaiSetPose'),
      v.now?uiList([
        uiRow({label:t('body.aiNow'),value:fmtD(v.now)}),
        uiRow({label:t('body.aiPrev'),value:v.prev?fmtD(v.prev):t('body.aiNone'),chev:v.days.length>1,onclick:v.days.length>1?'bfaiPickPrev()':''})])
        :'<p class="sm muted">'+esc(t('body.aiNoPhoto'))+'</p>',
      state,
      mine.length?bfaiDexaRow():'')+
    (mine.length>1?uiList(mine.slice(1,12).map(r=>uiRow({label:t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)}),
      sub:fmtD(r.date)+(r.prev&&r.comparable?' · '+bfaiTrend(r):''),
      end:'<button type="button" class="iconbtn plain bfaidel" aria-label="'+esc(t('body.aiDelOne'))+'" onclick="bfaiDelAsk(\''+r.id+'\')">'+icon('trash',18)+'</button>'})),t('body.aiHistory')):'')+
    uiStack(
      bfaiList().length?uiBtn(t('body.aiDelAll'),'bfaiDelAllAsk()','danger'):'',
      uiBtn(t('body.aiTurnOff'),'bfaiOff()',''),
      '<p class="tiny dim">'+esc(t('body.aiOncePerDay'))+' '+esc(t('body.aiHonest'))+'</p>');
  return uiScreen({title:t('body.aiTitle'),body:body,
    bar:v.now?uiBtn(t('body.aiRun'),'bfaiRun()','primary grow',BFAI.busy?' aria-busy="true" disabled':''):''});
}

/* ---------- choices (all through save()) ---------- */
function bfaiAgree(){ST.settings.bfAiOn=true;ST.settings.bfAiAt=Date.now();save();render()}
function bfaiOff(){ST.settings.bfAiOn=false;save();BFAI={busy:false,err:'',refuse:''};render()}
function bfaiSetPose(p){ST.settings.bfAiPose=p;BFAI={busy:false,err:'',refuse:''};save();render()}
function bfaiPickPrev(){
  const v=bfaiView();
  sheet('<h3>'+esc(t('body.aiPrev'))+'</h3><div class="menu">'+
    '<button aria-pressed="'+(!v.prev)+'" onclick="bfaiSetPrev(\'none\')"><span class="grow">'+esc(t('body.aiNone'))+'</span></button>'+
    v.days.slice(1).map(d=>'<button aria-pressed="'+(d===v.prev)+'" onclick="bfaiSetPrev(\''+d+'\')"><span class="grow">'+esc(fmtD(d))+'</span></button>').join('')+'</div>');
}
function bfaiSetPrev(d){ST.settings.bfAiPrev=d;save();closeSheet();render()}
function bfaiDelAsk(id){confirmSheet(t('body.aiDelOne'),t('body.aiDelBody'),t('body.del'),function(){
  dropRec('bfai',id);ST.profile.bfAi=bfaiList().filter(r=>r.id!==id);save();render()})}
function bfaiDelAllAsk(){confirmSheet(t('body.aiDelAsk'),t('body.aiDelBody'),t('body.del'),function(){
  bfaiList().forEach(r=>dropRec('bfai',r.id));ST.profile.bfAi=[];save();render()})}

/* ---------- the call ---------- */
/* A stored photo as base64 JPEG, at most 1024 px on its longest side. */
function bfaiPrep(blob){
  return new Promise(function(res,rej){
    const url=URL.createObjectURL(blob), img=new Image();
    img.onload=function(){
      const k=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)), c=document.createElement('canvas');
      c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg',0.82).split(',')[1]);
    };
    img.onerror=function(){URL.revokeObjectURL(url);rej(new Error('decode'))};
    img.src=url;
  });
}
async function bfaiRun(){
  const v=bfaiView(); if(BFAI.busy||!v.on||!v.now)return;
  if(!signedIn()){BFAI={busy:false,err:t('body.aiErrSign'),refuse:''};render();return}
  BFAI={busy:true,err:'',refuse:''};render();
  try{
    const nowB=await photoGet(bpId(v.now,v.pose)), prevB=v.prev?await photoGet(bpId(v.prev,v.pose)):null;
    if(!nowB)throw{code:'bodyai.photo'};
    const body={consent:true,sex:SEX(),born:BORN(),height:HEIGHT(),pose:v.pose,now:await bfaiPrep(nowB)};
    if(prevB)body.prev=await bfaiPrep(prevB);
    const r=await api('ai/bodyfat-photo',{method:'POST',body:body});
    if(r.off)throw{code:r.reason};
    if(r.refuse){BFAI={busy:false,err:'',refuse:r.refuse==='several_people'?t('body.aiRefMany'):r.refuse==='not_photo'?t('body.aiRefPhoto'):
      r.refuse==='minor'?t('body.aiRefMinor'):t('body.aiRefNoBody')};render();return}
    const rec=pfRecord(r,{id:'bfa'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),date:today(),pose:v.pose,prev:prevB?v.prev:null,at:Date.now()});
    if(!rec)throw{code:'bodyai.shape'};
    ST.profile.bfAi=[rec].concat(bfaiList());save();
    BFAI={busy:false,err:'',refuse:''};
  }catch(e){
    const c=(e&&(e.code||(e.data&&e.data.error)))||'bodyai.down';
    BFAI={busy:false,refuse:'',err:c==='bodyai.limit'?aiLimitText(e&&e.data):c==='bodyai.minor'?t('body.aiMinor'):c==='bodyai.shape'?t('body.aiErrShape'):t('body.aiErrDown')};
  }
  render();
}
