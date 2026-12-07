/* OVERHUMAN — screen: body fat from photos, by AI, only with consent

   Off by default. The screen first says what is sent, to whom, what is kept
   and how rough the answer is, and asks once; nothing is sent until the
   person agrees. Then: the three photos of the newest check-in (front, side,
   back) go together in ONE request — more accurate than three guesses — and
   a missing angle is simply left out, said on the screen. "Compare with" is
   an earlier check-in. The answer is the main block of the screen: a range
   with its confidence, never one number, next to the tape estimate and the
   weight trend; with an earlier set, whether the change is visible, or why
   the two cannot be compared. Under 18, or without the year of birth, there
   is nothing to turn on.

   One estimate per set of photos: the set is fingerprinted (the photos'
   bytes, with sex, year of birth and height) and kept with the numbers, so
   the same photos asked again show the saved estimate and send nothing; new
   photos are a new estimate. The only ceiling is the shared strong-model
   allowance; when it is reached a warning card says when to come back and
   Estimate is off until then.

   Kept: numbers only, in ST.profile.bfAi (synced), each deletable, all
   deletable at once (from the ⋯ menu, with Turn off). The photos are read
   from the device, made smaller and sent for that one call
   (worker/body-ai.js keeps nothing of them).
   Layer rule: UI only. */

const BFAI0={busy:false,err:'',refuse:'',cached:null,limit:null};
let BFAI=Object.assign({},BFAI0);             // the call in flight and its last outcome (not state: nothing to keep)
const bfaiList=()=>Array.isArray(ST.profile.bfAi)?ST.profile.bfAi:[];
const bfaiPosesOf=r=>BP_POSES.filter(p=>bpHas(r,p));
const bfaiDays=()=>bpList().filter(r=>bfaiPosesOf(r).length).map(r=>r.date);      // newest first

/* What the screen shows, from the settings with defaults. A read only. */
function bfaiView(){
  const s=ST.settings, days=bfaiDays(), now=days[0]||null;
  const prev=s.bfAiPrev==='none'?null:(days.indexOf(s.bfAiPrev)>0?s.bfAiPrev:(days[1]||null));
  return{on:s.bfAiOn===true,now:now,prev:prev,days:days,poses:now?bfaiPosesOf(bpList().find(r=>r.date===now)):[]};
}
/* A failure said in plain words with what to do, in a card, and a way to try again. */
const bfaiErrCard=text=>'<div class="bfailim bfaierr" role="alert">'+icon('warn',22)+'<div><b>'+esc(t('body.aiErrTitle'))+'</b><p class="sm">'+esc(text)+'</p>'+
  uiBtn(t('body.aiRetry'),'bfaiRun()','')+'</div></div>';
const bfaiBlocked=()=>!!(BFAI.limit&&Date.now()<BFAI.limit.until);
function bfaiConfWord(c){return c==='high'?t('body.aiConfHigh'):c==='low'?t('body.aiConfLow'):t('body.aiConfMed')}
function bfaiNote(n){
  return n==='lighting_differs'?t('body.nLight'):n==='pose_differs'?t('body.nPose'):n==='distance_differs'?t('body.nDist'):
    n==='clothing_differs'?t('body.nCloth'):n==='blurry'?t('body.nBlur'):n==='partial_body'?t('body.nPart'):
    n==='heavy_clothing'?t('body.nHeavy'):t('body.nPump');
}
/* What would make the NEXT photos better: one plain line per code the model gave. */
const BFAI_TIPS={too_dark:'body.tipDark',harsh_light:'body.tipHarsh',too_close:'body.tipClose',tilted:'body.tipTilt',busy_background:'body.tipBg',
  partial_body:'body.tipPart',blurry:'body.tipBlur',heavy_clothing:'body.tipHeavy',pump_or_flex:'body.tipPump',
  lighting_differs:'body.tipLight',pose_differs:'body.tipPose',distance_differs:'body.tipDist',clothing_differs:'body.tipCloth'};
const bfaiTips=r=>(r.notes||[]).filter(n=>BFAI_TIPS[n]).map(n=>t(BFAI_TIPS[n]));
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
  const used=pfPoses(r).length;
  if(used&&used<3)h+='<p class="sm muted">'+esc(t('body.aiFromN',{n:used}))+'</p>';
  if(rd.low)h+='<p class="sm bfaiwarn">'+esc(t('body.aiLow',{floor:rd.floor}))+'</p>';
  if(r.prev){
    if(r.comparable)h+='<p class="sm"><b>'+esc(bfaiTrend(r))+'</b></p>';
    else h+='<p class="sm">'+esc(t('body.aiNotComp'))+' '+esc((r.notes.length?r.notes.map(bfaiNote):[t('body.nPose')]).join(', '))+'</p>';
  }
  if(navy!=null)h+='<p class="sm">'+esc(t('body.aiTape',{bf:one(navy)}))+'</p>';
  const tips=bfaiTips(r);
  if(tips.length)h+='<div class="bfaitips"><b class="sm">'+esc(t('body.aiTipsTitle'))+'</b>'+tips.map(x=>'<p class="sm muted">'+esc(x)+'</p>').join('')+'</div>';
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
  const list=bfaiList(), last=(BFAI.cached&&list.find(r=>r.id===BFAI.cached))||list[0];
  let state;
  if(BFAI.busy)state=uiWait(t('body.aiBusy'));
  else if(BFAI.refuse)state=bfaiErrCard(BFAI.refuse);
  else if(BFAI.err)state=bfaiErrCard(BFAI.err);
  else state=last?bfaiResult(last):'';
  const limit=bfaiBlocked()?'<div class="bfailim" role="status">'+icon('warn',22)+'<div><b>'+esc(t('body.aiLimitTitle'))+'</b>'+
    '<p class="sm">'+esc(aiLimitText(BFAI.limit.data))+'</p></div></div>':'';
  const same=BFAI.cached&&!BFAI.busy?'<p class="tiny dim">'+esc(t('body.aiSameSet'))+'</p>':'';
  const slots=v.now?'<div class="bpslots">'+BP_POSES.map(function(p){
    const has=v.poses.indexOf(p)>=0;
    return'<div class="bpslot bfaithumb'+(has?' has':'')+'">'+
      (has?'<img data-miss="'+esc(t('body.notHereShort'))+'" data-photo="'+bpId(v.now,p)+'" alt="">':icon('camera',22))+
      '<span>'+esc(bpPoseName(p))+'</span></div>';
  }).join('')+'</div>':'';
  const set=v.now?uiStack(slots,
      v.poses.length<3?'<p class="tiny dim">'+esc(t('body.aiPartial',{n:v.poses.length}))+'</p>':'',
      uiList([
        uiRow({label:t('body.aiSet'),value:fmtD(v.now)}),
        uiRow({label:t('body.aiPrev'),value:v.prev?fmtD(v.prev):t('body.aiNone'),chev:v.days.length>1,onclick:v.days.length>1?'bfaiPickPrev()':''})])):
    '<p class="sm muted">'+esc(t('body.aiNoPhoto'))+'</p>';
  const body=uiStack(limit,state,same,set,last?bfaiDexaRow():'')+
    (list.length>1?uiList(list.filter(r=>r!==last).slice(0,11).map(r=>uiRow({label:t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)}),
      sub:fmtD(r.date)+(r.prev&&r.comparable?' · '+bfaiTrend(r):''),
      end:'<button type="button" class="iconbtn plain bfaidel" aria-label="'+esc(t('body.aiDelOne'))+'" onclick="bfaiDelAsk(\''+r.id+'\')">'+icon('trash',18)+'</button>'})),t('body.aiHistory')):'')+
    uiStack('<p class="tiny dim">'+esc(t('body.aiOneSet'))+' '+esc(t('body.aiHonest'))+'</p>');
  return uiScreen({title:t('body.aiTitle'),body:body,
    right:'<button type="button" class="iconbtn plain bfaimore" aria-label="'+esc(t('body.aiMore'))+'" onclick="bfaiMore()">'+icon('more',20)+'</button>',
    bar:v.now?uiBtn(t('body.aiRun'),'bfaiRun()','primary grow',BFAI.busy?' aria-busy="true" disabled':bfaiBlocked()?' disabled':''):''});
}

/* ---------- choices (all through save()) ---------- */
function bfaiAgree(){ST.settings.bfAiOn=true;ST.settings.bfAiAt=Date.now();save();render()}
function bfaiOff(){ST.settings.bfAiOn=false;save();BFAI=Object.assign({},BFAI0);render()}
/* The ⋯ menu: the two things that are not the point of the screen. */
function bfaiMore(){
  sheet('<h3>'+esc(t('body.aiMore'))+'</h3><div class="menu">'+
    (bfaiList().length?'<button onclick="bfaiDelAllAsk()">'+icon('trash',18)+'<span class="grow">'+esc(t('body.aiDelAll'))+'</span></button>':'')+
    '<button onclick="closeSheet();bfaiOff()">'+icon('close',18)+'<span class="grow">'+esc(t('body.aiTurnOff'))+'</span></button></div>');
}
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
/* The photos of one check-in that this phone has: {front:blob,…}. */
async function bfaiBlobs(day,poses){
  const out={};
  for(const p of poses){const b=await photoGet(bpId(day,p));if(b)out[p]=b}
  return out;
}
const bfaiHex=buf=>Array.prototype.map.call(new Uint8Array(buf),b=>('0'+b.toString(16)).slice(-2)).join('');
/* A fingerprint of exactly what is asked: the bytes of each photo and the three
   things sent with them. The same photos and the same person give the same key. */
async function bfaiKey(now,prev){
  const part=async function(set){
    const out=[];
    for(const p of BP_POSES)if(set&&set[p])out.push(p+':'+bfaiHex(await crypto.subtle.digest('SHA-256',await set[p].arrayBuffer())));
    return out.join(',');
  };
  const txt='v1|'+SEX()+'|'+BORN()+'|'+HEIGHT()+'|'+await part(now)+'|'+(prev?await part(prev):'');
  return bfaiHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt))).slice(0,32);
}
async function bfaiSend(set){
  const out={};
  for(const p of BP_POSES)if(set[p])out[p]=await bfaiPrep(set[p]);
  return out;
}
async function bfaiRun(){
  const v=bfaiView(); if(BFAI.busy||bfaiBlocked()||!v.on||!v.now)return;
  if(!signedIn()){BFAI=Object.assign({},BFAI0,{err:t('body.aiErrSign')});render();return}
  BFAI=Object.assign({},BFAI0,{busy:true});render();
  try{
    const nowS=await bfaiBlobs(v.now,v.poses);
    if(!Object.keys(nowS).length)throw{code:'bodyai.photo'};
    const prevS=v.prev?await bfaiBlobs(v.prev,bfaiPosesOf(bpList().find(r=>r.date===v.prev)||{})):null;
    const prevOk=prevS&&Object.keys(prevS).length?prevS:null;
    const key=await bfaiKey(nowS,prevOk), hit=bfaiList().find(r=>r.key===key);
    if(hit){BFAI=Object.assign({},BFAI0,{cached:hit.id});render();return}          // the same photos: the saved estimate, nothing sent
    const body={consent:true,sex:SEX(),born:BORN(),height:HEIGHT(),now:await bfaiSend(nowS)};
    if(prevOk)body.prev=await bfaiSend(prevOk);
    const r=await api('ai/bodyfat-photo',{method:'POST',body:body});
    if(r.off)throw{code:r.reason};
    if(r.refuse){BFAI=Object.assign({},BFAI0,{refuse:r.refuse==='several_people'?t('body.aiRefMany'):r.refuse==='not_photo'?t('body.aiRefPhoto'):
      r.refuse==='minor'?t('body.aiRefMinor'):t('body.aiRefNoBody')});render();return}
    const rec=pfRecord(r,{id:'bfa'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),date:today(),src:v.now,
      poses:Object.keys(nowS),prev:prevOk?v.prev:null,key:key,at:Date.now()});
    if(!rec)throw{code:'bodyai.shape'};
    ST.profile.bfAi=[rec].concat(bfaiList());save();
    BFAI=Object.assign({},BFAI0);
  }catch(e){
    const c=(e&&(e.code||(e.data&&e.data.error)))||'bodyai.down';
    if(c==='bodyai.limit')BFAI=Object.assign({},BFAI0,{limit:{data:e.data,until:Date.now()+Math.max(60000,+(e.data&&e.data.retry)||0)}});
    else BFAI=Object.assign({},BFAI0,{err:c==='bodyai.minor'?t('body.aiMinor'):c==='bodyai.shape'||c==='bodyai.unclear'?t('body.aiErrUnclear'):c==='bodyai.photo'?t('body.aiErrPhoto'):t('body.aiErrDown')});
  }
  render();
}
