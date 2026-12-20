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

const BFAI0={busy:false,err:'',refuse:'',chk:null,limit:null};
let BFAI=Object.assign({},BFAI0);             // the call in flight and its last outcome (not state: nothing to keep)
const bfaiList=()=>Array.isArray(ST.profile.bfAi)?ST.profile.bfAi:[];
const bfaiPosesOf=r=>BP_POSES.filter(p=>bpHas(r,p));
const bfaiDays=()=>bpList().filter(r=>bfaiPosesOf(r).length).map(r=>r.date);      // newest first

/* What the screen shows, from the settings with defaults. A read only.
   `now` is the check-in being estimated (the newest unless one was picked),
   `prev` an older one to compare with (the one before it unless chosen). */
function bfaiView(){
  const s=ST.settings, days=bfaiDays();
  const now=days.indexOf(s.bfAiSrc)>=0?s.bfAiSrc:(days[0]||null);
  const older=now?days.slice(days.indexOf(now)+1):[];
  const prev=s.bfAiPrev==='none'?null:(older.indexOf(s.bfAiPrev)>=0?s.bfAiPrev:(older[0]||null));
  return{on:s.bfAiOn===true,now:now,prev:prev,days:days,older:older,poses:now?bfaiPosesOf(bpList().find(r=>r.date===now)):[]};
}
/* Is this set (with what it is compared with) still to be estimated? The saved
   records say it at once by day; the photos' fingerprint, worked out once in the
   background (bfaiVerify), catches a retake on the same day. */
const bfaiSig=v=>v.now+'|'+(v.prev||'');
const bfaiOf=v=>bfaiList().filter(r=>r.src===v.now&&(r.prev||null)===(v.prev||null));
function bfaiNeed(v){
  if(!v.now)return false;
  if(!bfaiOf(v).length)return true;
  return !!(BFAI.chk&&BFAI.chk.sig===bfaiSig(v)&&BFAI.chk.need);
}
/* The record that answers the set on screen, or null. */
function bfaiShown(v){
  if(bfaiNeed(v))return null;
  const k=BFAI.chk&&BFAI.chk.sig===bfaiSig(v)&&BFAI.chk.hit;
  return(k&&bfaiList().find(r=>r.id===k))||bfaiOf(v)[0]||null;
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
/* What would make the NEXT photos better: one plain line and one icon per code the model gave. */
const BFAI_TIPS={too_dark:['body.tipDark','lightEven'],harsh_light:['body.tipHarsh','lightEven'],too_close:['body.tipClose','frameFull'],
  tilted:['body.tipTilt','phoneUp'],busy_background:['body.tipBg','samePlace'],partial_body:['body.tipPart','frameFull'],
  blurry:['body.tipBlur','phoneUp'],heavy_clothing:['body.tipHeavy','clothesMin'],pump_or_flex:['body.tipPump','poseFront'],
  lighting_differs:['body.tipLight','lightEven'],pose_differs:['body.tipPose','poseFront'],distance_differs:['body.tipDist','frameFull'],
  clothing_differs:['body.tipCloth','clothesMin']};
const bfaiTips=r=>(r.notes||[]).filter(n=>BFAI_TIPS[n]);
function bfaiTipsBlock(r){
  const tips=bfaiTips(r); if(!tips.length)return'';
  return'<details class="bprulebox bfaitips"><summary>'+icon('camera',20)+'<span class="grow">'+esc(t('body.aiTipsTitle'))+'</span><span class="tiny dim">'+tips.length+'</span></summary>'+
    '<div class="bprules">'+tips.map(n=>'<div class="bprule">'+icon(BFAI_TIPS[n][1],22)+'<span>'+esc(t(BFAI_TIPS[n][0]))+'</span></div>').join('')+'</div></details>';
}
function bfaiTrend(r){
  const d=fmtD(r.prev);
  return r.trend==='leaner'?t('body.aiLeaner',{date:d}):r.trend==='same'?t('body.aiSame',{date:d}):
    r.trend==='fuller'?t('body.aiFuller',{date:d}):t('body.aiUnclear',{date:d});
}
const bfaiDexaRow=()=>uiList([uiRow({label:t('body.dexaWhat'),pic:uiInfoGlyph(),chev:true,onclick:"abbrSheet('DEXA')"})]);
const bfaiOne=v=>fmtNum(v,{minimumFractionDigits:1,maximumFractionDigits:1});
/* The estimate on a scale: the photo range as a bar, the best guess as a line, the tape as a ring.
   Drawn as one SVG (no positioning), the ends of the scale under it. */
function bfaiScale(r,navy){
  const pt=typeof r.pt==='number'?r.pt:(r.lo+r.hi)/2;
  const vals=[r.lo,r.hi].concat(navy!=null?[navy]:[]);
  let a=Math.max(0,Math.floor(Math.min.apply(null,vals)-3)), b=Math.ceil(Math.max.apply(null,vals)+3);
  if(b-a<12){a=Math.max(0,Math.floor((a+b)/2-6));b=a+12}
  const x=v=>Math.round((4+(v-a)/(b-a)*292)*10)/10;
  const label=t('body.aiLegRange')+' '+t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)})+', '+t('body.aiLegPoint')+' '+fmtNum(pt)+' %'+(navy!=null?', '+t('body.aiLegTape')+' '+bfaiOne(navy)+' %':'');
  return'<svg class="bfaiscale" viewBox="0 0 300 24" role="img" aria-label="'+esc(label)+'">'+
    '<rect class="bfaitrack" x="4" y="10" width="292" height="4" rx="2"/>'+
    '<rect class="bfaiband" x="'+x(r.lo)+'" y="6" width="'+Math.max(4,x(r.hi)-x(r.lo))+'" height="12" rx="6"/>'+
    '<line class="bfaipt" x1="'+x(pt)+'" x2="'+x(pt)+'" y1="6" y2="18"/>'+
    (navy!=null?'<circle class="bfaitape" cx="'+x(navy)+'" cy="12" r="5"/>':'')+'</svg>'+
    '<div class="bfaiticks tiny dim"><span>'+esc(fmtNum(a))+' %</span><span>'+esc(fmtNum(b))+' %</span></div>'+
    '<div class="bfaileg tiny"><span><i class="bfaikey band"></i>'+esc(t('body.aiLegRange'))+'</span><span><i class="bfaikey pt"></i>'+esc(t('body.aiLegPoint'))+' '+esc(fmtNum(pt))+' %</span>'+
    (navy!=null?'<span><i class="bfaikey tape"></i>'+esc(t('body.aiLegTape'))+' '+esc(bfaiOne(navy))+' %</span>':'')+'</div>';
}
/* One estimate, read beside the tape and the weight: the number first, then the scale, then what to do. */
function bfaiResult(r){
  const sex=SEX(), bf=bfSummary(sex,HEIGHT(),ST.profile.ms), navy=bf.now!=null?bf.now:null, rd=pfRead(r,sex,navy);
  let h='<div class="card bfaires" id="bfairesult"><b class="num bfairange">'+esc(t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)}))+'</b>'+
    '<div class="bfairow"><span class="bfaiconf '+esc(r.conf)+'">'+esc(t('body.aiConf',{c:bfaiConfWord(r.conf)}))+'</span>'+
    uiInfo({label:t('body.aiInfoLabel'),onclick:'bfaiInfo()'})+'</div>'+
    bfaiScale(r,navy);
  const used=pfPoses(r).length;
  if(used&&used<3)h+='<p class="sm muted">'+esc(t('body.aiFromN',{n:used}))+'</p>';
  if(rd.low)h+='<p class="sm bfaiwarn">'+esc(t('body.aiLow',{floor:rd.floor}))+'</p>';
  if(r.prev){
    if(r.comparable)h+='<p class="sm"><b>'+esc(bfaiTrend(r))+'</b></p>';
    else h+='<p class="sm">'+esc(t('body.aiNotComp'))+' '+esc((r.notes.length?r.notes.filter(n=>/_differs$|blurry|partial_body|heavy_clothing|pump_or_flex/.test(n)).map(bfaiNote):[t('body.nPose')]).join(', '))+'</p>';
  }
  const wp=typeof weightPace==='function'?weightPace():null;
  if(wp)h+='<p class="sm">'+esc(t('body.aiWeight'))+': '+esc(tr(weightPaceText(wp)))+'</p>';
  if(rd.apart)h+='<p class="sm muted">'+esc(t('body.aiApart',{n:Math.round(rd.gap)}))+'</p>';
  return h+bfaiTipsBlock(r)+'</div>';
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
  const list=bfaiList(), need=bfaiNeed(v), shown=bfaiShown(v);
  if(v.now&&!need&&!(BFAI.chk&&BFAI.chk.sig===bfaiSig(v)))setTimeout(function(){bfaiVerify(v)},0);   // once per set on screen
  let state;
  if(BFAI.busy)state=uiWait(t('body.aiBusy'));
  else if(BFAI.refuse)state=bfaiErrCard(BFAI.refuse);
  else if(BFAI.err)state=bfaiErrCard(BFAI.err);
  else if(shown)state=bfaiResult(shown);
  else if(v.now&&!bfaiBlocked())state='<div class="card bfaires bfaiempty"><b>'+esc(t('body.aiNotYet'))+'</b><p class="sm muted">'+esc(t('body.aiNotYetSub'))+'</p></div>';
  else state='';
  const limit=bfaiBlocked()?'<div class="bfailim" role="status">'+icon('warn',22)+'<div><b>'+esc(t('body.aiLimitTitle'))+'</b>'+
    '<p class="sm">'+esc(aiLimitText(BFAI.limit.data))+'</p></div></div>':'';
  const slots=v.now?'<div class="bpslots">'+BP_POSES.map(function(p){
    const has=v.poses.indexOf(p)>=0;
    return'<div class="bpslot bfaithumb'+(has?' has':'')+'">'+
      (has?'<img data-miss="'+esc(t('body.notHereShort'))+'" data-photo="'+bpId(v.now,p)+'" alt="">':icon('camera',22))+
      '<span>'+esc(bpPoseName(p))+'</span></div>';
  }).join('')+'</div>':'';
  const set=v.now?uiStack(slots,
      v.poses.length<3?'<p class="tiny dim">'+esc(t('body.aiPartial',{n:v.poses.length}))+'</p>':'',
      uiList([
        uiRow({label:t('body.aiSet'),value:fmtD(v.now),chev:v.days.length>1,onclick:v.days.length>1?'bfaiPickSrc()':''}),
        uiRow({label:t('body.aiPrev'),value:v.prev?fmtD(v.prev):t('body.aiNone'),chev:v.older.length>0,onclick:v.older.length?'bfaiPickPrev()':''})])):
    '<p class="sm muted">'+esc(t('body.aiNoPhoto'))+'</p>';
  const rest=list.filter(r=>r!==shown).slice(0,11);
  const body=uiStack(limit,set,state)+
    (rest.length?uiList(rest.map(r=>uiRow({label:t('body.aiRange',{lo:fmtNum(r.lo),hi:fmtNum(r.hi)}),
      sub:fmtD(r.src||r.date)+(r.prev&&r.comparable?' · '+bfaiTrend(r):''),
      end:'<button type="button" class="iconbtn plain bfaidel" aria-label="'+esc(t('body.aiDelOne'))+'" onclick="bfaiDelAsk(\''+r.id+'\')">'+icon('trash',18)+'</button>'})),t('body.aiHistory')):'');
  return uiScreen({title:t('body.aiTitle'),body:body,
    right:'<button type="button" class="iconbtn plain bfaimore" aria-label="'+esc(t('body.aiMore'))+'" onclick="bfaiMore()">'+icon('more',20)+'</button>',
    bar:BFAI.busy||need?uiBtn(t('body.aiRun'),'bfaiRun()','primary grow',BFAI.busy?' aria-busy="true" disabled':bfaiBlocked()?' disabled':''):''});
}
/* The fingerprint of the photos on screen, worked out once: a retake on the same day is a new set. */
async function bfaiVerify(v){
  const sig=bfaiSig(v); if(BFAI.busy||(BFAI.chk&&BFAI.chk.sig===sig))return;
  BFAI.chk={sig:sig,need:false,hit:null};
  try{
    const nowS=await bfaiBlobs(v.now,v.poses);
    const prevS=v.prev?await bfaiBlobs(v.prev,bfaiPosesOf(bpList().find(r=>r.date===v.prev)||{})):null;
    const key=await bfaiKey(nowS,prevS&&Object.keys(prevS).length?prevS:null), hit=bfaiList().find(r=>r.key===key);
    if(BFAI.chk&&BFAI.chk.sig===sig){BFAI.chk={sig:sig,need:!hit,hit:hit?hit.id:null};if(!hit)render()}
  }catch(e){}
}

/* ---------- choices (all through save()) ---------- */
/* The account keeps the same answer (worker/consent.js, kind bodyai): the
   estimate is refused there once it is withdrawn, so on and off both go to it.
   Off holds on this phone at once; the account follows when it can be reached
   (bfaiConsentSettle at the next start). */
function bfaiAgree(){ST.settings.bfAiOn=true;ST.settings.bfAiAt=Date.now();save();render();bfaiTell(true)}
function bfaiOff(){ST.settings.bfAiOn=false;save();BFAI=Object.assign({},BFAI0);render();bfaiTell(false)}
function bfaiTell(on){
  if(!signedIn()||typeof consentSet!=='function')return Promise.resolve();
  return consentSet('bodyai',on).catch(function(){if(!on)toast(t('consent.fail'),{kind:'warn'})});
}
/* After the account's answers are read (data/consent.js consentLoad): the
   later of the two answers stands. Turned off on another device after this
   one turned it on: off here too. Turned off here while the account could not
   be reached, or before the account was told at all: told now. A grant on the
   account never switches this phone on by itself — the setting itself syncs. */
function bfaiConsentSettle(){
  const c=CL().consent, a=c&&c.bodyai, s=ST.settings; if(!a||!signedIn())return;
  const mine=+((ST.stamps||{})['settings.bfAiOn'])||+s.bfAiAt||0;
  if(s.bfAiOn===true&&a.granted===false){
    if(a.at>mine){s.bfAiOn=false;save();renderBg()}else bfaiTell(true);
  }else if(s.bfAiOn===false&&a.granted===true&&!(mine>0&&a.at>mine))bfaiTell(false);
}
/* The ⋯ menu: the things that are not the point of the screen. */
function bfaiMore(){
  sheet('<h3>'+esc(t('body.aiMore'))+'</h3><div class="menu">'+
    '<button onclick="abbrSheet(\'DEXA\')">'+uiInfoGlyph()+'<span class="grow">'+esc(t('body.dexaWhat'))+'</span></button>'+
    (bfaiList().length?'<button onclick="bfaiDelAllAsk()">'+icon('trash',18)+'<span class="grow">'+esc(t('body.aiDelAll'))+'</span></button>':'')+
    '<button onclick="closeSheet();bfaiOff()">'+icon('close',18)+'<span class="grow">'+esc(t('body.aiTurnOff'))+'</span></button></div>');
}
/* The (i) beside the confidence: how rough this is, in plain words. */
function bfaiInfo(){
  sheet('<h3>'+esc(t('body.aiVisual'))+'</h3><p class="sm">'+esc(t('body.aiHonest'))+'</p><p class="sm muted">'+esc(t('body.aiOneSet'))+'</p>');
}
const bfaiPickMenu=(title,none,days,cur,fn)=>sheet('<h3>'+esc(title)+'</h3><div class="menu">'+
  (none?'<button aria-pressed="'+(cur==='none')+'" onclick="'+fn+'(\'none\')"><span class="grow">'+esc(t('body.aiNone'))+'</span></button>':'')+
  days.map(d=>'<button aria-pressed="'+(d===cur)+'" onclick="'+fn+'(\''+d+'\')"><span class="grow">'+esc(fmtD(d))+'</span></button>').join('')+'</div>');
function bfaiPickSrc(){const v=bfaiView();bfaiPickMenu(t('body.aiSet'),false,v.days,v.now,'bfaiSetSrc')}
function bfaiPickPrev(){const v=bfaiView();bfaiPickMenu(t('body.aiPrev'),true,v.older,v.prev||'none','bfaiSetPrev')}
function bfaiSetSrc(d){ST.settings.bfAiSrc=d;save();BFAI=Object.assign({},BFAI0);closeSheet();render()}
function bfaiSetPrev(d){ST.settings.bfAiPrev=d;save();BFAI=Object.assign({},BFAI0);closeSheet();render()}
function bfaiDelAsk(id){confirmSheet(t('body.aiDelOne'),t('body.aiDelBody'),t('body.del'),function(){
  dropRec('bfai',id);ST.profile.bfAi=bfaiList().filter(r=>r.id!==id);save();BFAI=Object.assign({},BFAI0);render()})}
function bfaiDelAllAsk(){confirmSheet(t('body.aiDelAsk'),t('body.aiDelBody'),t('body.del'),function(){
  bfaiList().forEach(r=>dropRec('bfai',r.id));ST.profile.bfAi=[];save();BFAI=Object.assign({},BFAI0);render()})}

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
  const txt='p'+PF_PROMPT+'|'+SEX()+'|'+BORN()+'|'+HEIGHT()+'|'+await part(now)+'|'+(prev?await part(prev):'');
  return bfaiHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt))).slice(0,32);
}
/* What goes beside the photos, numbers only: the weight and its weekly change, and the newest
   tape row. The model uses them to judge whether its reading is plausible, nothing more. */
function bfaiContext(){
  const wp=typeof weightPace==='function'?weightPace():null;
  const rows=(ST.profile.ms||[]).filter(r=>r&&r.date).slice().sort((a,b)=>a.date<b.date?1:-1), m=rows[0]||{};
  const n=v=>Number.isFinite(+v)&&+v>0?+v:undefined;
  return{kg:wp?Math.round(wp.kg*10)/10:undefined,kgWeek:wp?Math.round(wp.perWeek*100)/100:undefined,waist:n(m.waist),neck:n(m.neck),abdomen:n(m.abdomen),hips:n(m.hips)};
}
async function bfaiSend(set){
  const out={};
  for(const p of BP_POSES)if(set[p])out[p]=await bfaiPrep(set[p]);
  return out;
}
/* What went wrong, in words that say what to do. The code is the Worker's (bodyai.*) or api()'s own
   (offline, unreachable, timeout); a bare status is the fallback when the server gave no code. */
function bfaiErrText(e,c){
  const st=e&&e.status||0;
  if(c==='bodyai.minor')return t('body.aiMinor');
  if(c==='bodyai.shape'||c==='bodyai.unclear')return t('body.aiErrUnclear');
  if(c==='bodyai.photo')return t('body.aiErrPhoto');
  if(c==='offline')return t('body.aiErrOffline');
  if(c==='unreachable')return t('body.aiErrNet');
  if(c==='timeout')return t('body.aiErrSlow');
  if(st===401)return t('body.aiErrSession');
  if(st===413)return t('body.aiErrBig');
  if(st===429)return t('body.aiErrRate');
  return t('body.aiErrDown');
}
async function bfaiRun(){
  const v=bfaiView(); if(BFAI.busy||bfaiBlocked()||!v.on||!v.now)return;
  if(!signedIn()){BFAI=Object.assign({},BFAI0,{chk:{sig:bfaiSig(v),need:true,hit:null},err:t('body.aiErrSign')});render();return}
  BFAI=Object.assign({},BFAI0,{busy:true});render();
  const failed={chk:{sig:bfaiSig(v),need:true,hit:null}};        // a failed try leaves the set still to be estimated
  try{
    const nowS=await bfaiBlobs(v.now,v.poses);
    if(!Object.keys(nowS).length)throw{code:'bodyai.photo'};
    const prevS=v.prev?await bfaiBlobs(v.prev,bfaiPosesOf(bpList().find(r=>r.date===v.prev)||{})):null;
    const prevOk=prevS&&Object.keys(prevS).length?prevS:null;
    const key=await bfaiKey(nowS,prevOk), hit=bfaiList().find(r=>r.key===key);
    if(hit){BFAI=Object.assign({},BFAI0,{chk:{sig:bfaiSig(v),need:false,hit:hit.id}});render();return}          // the same photos: the saved estimate, nothing sent
    const body=Object.assign({consent:true,sex:SEX(),born:BORN(),height:HEIGHT(),now:await bfaiSend(nowS)},bfaiContext());
    if(prevOk)body.prev=await bfaiSend(prevOk);
    const r=await api('ai/bodyfat-photo',{method:'POST',body:body});
    if(r.off)throw{code:r.reason};
    if(r.refuse){BFAI=Object.assign({},BFAI0,failed,{refuse:r.refuse==='several_people'?t('body.aiRefMany'):r.refuse==='not_photo'?t('body.aiRefPhoto'):
      r.refuse==='minor'?t('body.aiRefMinor'):t('body.aiRefNoBody')});render();return}
    const rec=pfRecord(r,{id:'bfa'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),date:today(),src:v.now,
      poses:Object.keys(nowS),prev:prevOk?v.prev:null,key:key,at:Date.now()});
    if(!rec)throw{code:'bodyai.shape'};
    ST.profile.bfAi=[rec].concat(bfaiList());save();
    BFAI=Object.assign({},BFAI0,{chk:{sig:bfaiSig(v),need:false,hit:rec.id}});
  }catch(e){
    const c=(e&&(e.code||(e.data&&e.data.error)))||'bodyai.down';
    if(c==='bodyai.limit')BFAI=Object.assign({},BFAI0,failed,{limit:{data:e.data,until:Date.now()+Math.max(60000,+(e.data&&e.data.retry)||0)}});
    else BFAI=Object.assign({},BFAI0,failed,{err:bfaiErrText(e,c)});
  }
  render();
}
