/* OVERHUMAN — screens: progress photos (compare two days, take the three)

   Compare: one pose at a time, two days, either next to each other or one
   over the other with a slider that wipes from "before" to "after". Which
   pose, which days, which view and where the slider was are settings, so the
   screen opens the way it was left on this phone and on the next one.

   Camera: the three poses in a row with the phone's camera inside the app,
   so a guide can sit over the picture — the last photo of the same pose,
   faint, and for front and back the outline of a body. Standing where you
   stood last time is most of what makes two photos comparable. Where the
   browser has no camera (or it was refused) the gallery is the way in.

   The pictures themselves never leave the device (data/photos.js); the list
   of which days have which poses is ordinary state.
   Layer rule: UI only. */

const bpPoseName=p=>p==='side'?t('body.side'):p==='back'?t('body.back'):t('body.front');
const BP_POSE_ICON={front:'poseFront',side:'poseSide',back:'poseBack'};
const bpPoseIcon=(p,size)=>icon(BP_POSE_ICON[p]||'poseFront',size||24);
const bpPoseTip=p=>p==='side'?t('body.camTipSide'):p==='back'?t('body.camTipBack'):t('body.camTipFront');
/* The rules for photos that can be compared, each with its own icon. The first
   time they are open; after that they are one line to tap. Shown in the photo
   menu (screen-body.js); bpRulesDone() is what the menu's buttons call first. */
const BP_RULES=[['repeat','body.rulePose'],['frameFull','body.ruleFrame'],['phoneUp','body.rulePhone'],
  ['lightEven','body.ruleLight'],['samePlace','body.rulePlace'],['clothesMin','body.ruleClothes']];
function bpRules(){
  return'<details class="bprulebox"'+(ST.settings.bpRulesSeen!==true?' open':'')+'><summary>'+uiInfoGlyph()+'<span class="grow">'+esc(t('body.ruleTitle'))+'</span></summary>'+
    '<div class="bprules">'+BP_RULES.map(r=>'<div class="bprule">'+icon(r[0],22)+'<span>'+esc(t(r[1]))+'</span></div>').join('')+'</div></details>';
}
function bpRulesDone(){if(ST.settings.bpRulesSeen!==true){ST.settings.bpRulesSeen=true;save()}}
/* An outline of a standing person, head to feet, for the camera when the
   body figure is not there (side view; no body data yet). */
function bpSilSvg(pose){
  const body=pose==='side'
    ?'<path d="M126 80q24-12 48 0l4 70q0 40-10 56l-4 166h-22l4-110h-4l-8 110h-22l18-166q-12-16-12-56z"/><path d="M150 92l6 96"/>'
    :'<path d="M118 78q32-12 64 0l18 12 14 98-14 4-14-72v78l-4 176h-26l-6-130-6 130h-26l-4-176v-78l-14 72-14-4 14-98z"/>'+
      (pose==='back'?'<path d="M150 74v112" stroke-dasharray="3 6"/>':'');
  return'<svg viewBox="0 0 300 400" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="8 6" stroke-linejoin="round" aria-hidden="true">'+
    '<circle cx="150" cy="46" r="21"/>'+body+'</svg>';
}
const bpHas=(r,p)=>!!(r&&r.poses&&r.poses.indexOf(p)>=0);

/* ---------- compare ---------- */

/* What the screen shows, read from the settings with defaults filled in.
   A read only: nothing is written here (test/reads-dont-write.test.js). */
function bpView(){
  const s=ST.settings, dates=bpList().map(r=>r.date);
  const pose=BP_POSES.indexOf(s.bpPose)>=0?s.bpPose:'front';
  const mode=s.bpMode==='slide'?'slide':'side';
  let b=dates.indexOf(s.bpAfter)>=0?s.bpAfter:(dates[0]||null);
  let a=dates.indexOf(s.bpBefore)>=0&&s.bpBefore!==b?s.bpBefore:(dates.filter(d=>d!==b).pop()||null);
  if(a&&b&&a>b){const x=a;a=b;b=x}                      // "before" is always the earlier day
  const cut=typeof s.bpCut==='number'&&s.bpCut>=0&&s.bpCut<=100?s.bpCut:50;
  return {pose,mode,a,b,cut};
}
function bpImg(d,pose){
  const r=bpList().find(x=>x.date===d);
  if(!bpHas(r,pose))return'<span class="bpnone">'+esc(t('body.noPose',{date:fmtD(d)}))+'</span>';
  return'<img class="bpimg" data-miss="'+esc(t('body.notHere'))+'" data-photo="'+bpId(d,pose)+'" alt="'+esc(bpPoseName(pose)+' · '+fmtD(d))+'" onclick="bpOpen(\''+d+'\',\''+pose+'\')">';
}
function viewBpCmp(){
  const l=bpList(), v=bpView();
  if(l.length<2||!v.a||!v.b)return uiScreen({title:t('body.cmpTitle'),body:uiStack(
    '<p class="sm muted">'+esc(t('body.needTwo'))+'</p>',
    uiBtn(t('body.camTitle'),"go('bpCam')",'primary'))});
  let stage;
  if(v.mode==='slide'){
    stage='<div class="bpstage bpslide" id="bpstage" style="--cut:'+v.cut+'%">'+bpImg(v.a,v.pose)+
        '<span class="bptop">'+bpImg(v.b,v.pose)+'</span><span class="bpline"></span></div>'+
      '<input type="range" class="bprange" min="0" max="100" step="1" value="'+v.cut+'" aria-label="'+esc(t('body.slideHint'))+'"'+
        ' oninput="bpSlide(this.value)" onchange="bpSlideSave(this.value)">';
  }else stage='<div class="bpstage bppairs">'+bpImg(v.a,v.pose)+bpImg(v.b,v.pose)+'</div>';
  const body=uiStack(
    uiChips(BP_POSES.map(p=>[p,bpPoseName(p)]),v.pose,'bpSetPose'),
    stage,
    '<div class="bpdates"><span>'+esc(t('body.before'))+' · '+esc(fmtD(v.a))+'</span><span>'+esc(t('body.after'))+' · '+esc(fmtD(v.b))+'</span></div>')+
    uiStack(
      uiChips([['side',t('body.sideBySide')],['slide',t('body.slider')]],v.mode,'bpSetMode'),
      uiList([
        uiRow({label:t('body.before'),value:fmtD(v.a),chev:true,onclick:"bpPickDay('a')"}),
        uiRow({label:t('body.after'),value:fmtD(v.b),chev:true,onclick:"bpPickDay('b')"})]),
      '<p class="tiny dim">'+esc(ST.settings.bfAiOn===true?t('body.onDeviceAi'):t('body.onDevice'))+'</p>');
  return uiScreen({title:t('body.cmpTitle'),body:body});
}
function bpSetPose(p){ST.settings.bpPose=p;save();render()}
function bpSetMode(m){ST.settings.bpMode=m==='slide'?'slide':'side';save();render()}
/* Dragging moves the wipe without a redraw; letting go keeps where it was. */
function bpSlide(v){const s=$('#bpstage');if(s)s.style.setProperty('--cut',clamp(+v||0,0,100)+'%')}
function bpSlideSave(v){ST.settings.bpCut=clamp(Math.round(+v||0),0,100);save()}
function bpPickDay(which){
  const v=bpView(), other=which==='a'?v.b:v.a, cur=which==='a'?v.a:v.b;
  sheet('<h3>'+esc(which==='a'?t('body.before'):t('body.after'))+'</h3><div class="menu">'+bpList().filter(r=>r.date!==other).map(r=>
    '<button aria-pressed="'+(r.date===cur)+'" onclick="bpSetDay(\''+which+'\',\''+r.date+'\')"><span class="grow">'+esc(fmtD(r.date))+'</span>'+
      '<span class="dim">'+r.poses.map(bpPoseName).map(esc).join(' · ')+'</span></button>').join('')+'</div>');
}
function bpSetDay(which,d){
  const v=bpView();
  /* Both ends are written, so the pair is the one on screen and not a
     default the other device might fill in differently. */
  if(which==='a'){ST.settings.bpBefore=d;ST.settings.bpAfter=v.b}else{ST.settings.bpAfter=d;ST.settings.bpBefore=v.a}
  save();closeSheet();render();
}

/* ---------- camera ---------- */
let BPCAM=null;                 // {stream, facing} while the camera is open
let BPTICK=null;                // the self-timer, while it counts down
/* The camera was refused (or there is none) in this run of the app. The screen
   is then drawn without it from its first frame: the shutter and the flip are
   not there, the gallery is the main button. Asked again only once the
   permission changes. Drawing it with the camera and taking it away a moment
   later slid the gallery button 68 px across the bar (Ivan, 15 Dec: «екрани не
   повинні стрибати ніде ніяк»). */
let BPCAM_NO=false;
if(typeof navigator!=='undefined'&&navigator.permissions&&navigator.permissions.query){
  try{navigator.permissions.query({name:'camera'}).then(function(p){
    const set=function(){BPCAM_NO=p.state==='denied';const c=NAV[NAV.length-1];if(c&&c.screen==='bpCam'&&typeof renderBg==='function')renderBg()};
    BPCAM_NO=p.state==='denied';p.onchange=set;
  }).catch(function(){})}catch(e){}
}
const bpCamSet=()=>{const s=ST.settings;return{
  ghost:s.bpGhost!==false, timer:[0,3,10].indexOf(s.bpTimer)>=0?s.bpTimer:0, facing:s.bpFacing==='user'?'user':'environment'}};
/* The pose to take next: the one asked for, else the first one today lacks. */
/* The day the photos go to: the check-in's own date when the camera was opened
   from one (never in the future), else today. */
const bpCamDay=p=>p&&typeof p.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(p.date)&&p.date<=today()?p.date:today();
function bpNextPose(want,day){
  if(BP_POSES.indexOf(want)>=0)return want;
  const r=bpList().find(x=>x.date===(day||today()));
  return BP_POSES.find(p=>!bpHas(r,p))||'front';
}
/* The guide: the newest earlier photo of this pose. */
function bpGuideId(pose,day){
  const r=bpList().find(x=>x.date<(day||today())&&bpHas(x,pose));
  return r?bpId(r.date,pose):null;
}
function viewBpCam(params){
  const day=bpCamDay(params), pose=bpNextPose(params&&params.pose,day), cs=bpCamSet(), gid=cs.ghost?bpGuideId(pose,day):null;
  const hasCam=!!(typeof navigator!=='undefined'&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
  const okCam=hasCam&&!BPCAM_NO, denied=hasCam&&BPCAM_NO;
  const done=(bpList().find(x=>x.date===day)||{poses:[]}).poses.length;
  const shoot=t('body.shoot');
  const fig=(pose!=='side'&&typeof bodyFig==='function')?bodyFig(bodyData(),pose==='back'?'b':'f',null):'';
  /* The frame: four corners that mark what must fit, over the head and feet lines. */
  const frame='<span class="bpframe"><svg viewBox="0 0 300 400" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">'+
    '<path d="M14 56V14h42M244 14h42v42M286 344v42h-42M56 386H14v-42"/></svg></span>';
  const stage='<div class="bpcam'+(cs.facing==='user'?' mirror':'')+'" id="bpcam" data-pose="'+pose+'">'+
    (okCam?'<video id="bpvid" playsinline muted autoplay></video>':'<span class="bpnone">'+esc(t(denied?'body.camDenied':'body.noCam'))+'</span>')+
    (denied?'':(gid?'<img class="bpghost" data-photo="'+gid+'" alt="">':'<span class="bpfig'+(fig?'':' bpsil')+'">'+(fig||bpSilSvg(pose))+'</span>')+
    frame+'<span class="bpguide"></span>')+'</div>';
  const body=uiStack(
    uiChips(BP_POSES.map(p=>[p,bpPoseName(p)+(bpHas(bpList().find(x=>x.date===day),p)?' ✓':'')]),pose,'bpCamPose'),
    stage,
    '<p class="sm bpposetip">'+bpPoseIcon(pose,26)+'<span>'+esc(bpPoseTip(pose))+'</span></p>',
    '<p class="tiny dim" id="bpcammsg">'+esc(done&&!denied?t('body.saved',{done:done}):t('body.camTip'))+'</p>')+
    uiStack(
      uiList([
        switchRow(t('body.ghost'),cs.ghost,'bpCamGhost'),
        uiRow({label:t('body.timer'),end:uiChips([['0',t('body.timerOff')],['3',t('body.seconds',{n:3})],['10',t('body.seconds',{n:10})]],String(cs.timer),'bpCamTimer')})]),
      '<p class="tiny dim">'+esc(ST.settings.bfAiOn===true?t('body.onDeviceAi'):t('body.onDevice'))+'</p>');
  const bar=(okCam?'<button type="button" class="k-btn" aria-label="'+esc(t('body.flip'))+'" onclick="bpCamFlip()">'+icon('repeat',20)+'</button>':'')+
    /* With a camera the gallery is the second way in, an icon; without one it is the only way, and says so. */
    '<label class="k-btn'+(okCam?'':' primary grow')+'"'+(okCam?' aria-label="'+esc(t('body.gallery'))+'"':'')+'>'+icon('upload',18)+(okCam?'':esc(t('body.gallery')))+
      '<input type="file" accept="image/*" multiple class="bpfile" onchange="bpCamFile(this,\''+pose+'\')"></label>'+
    (okCam?'<button type="button" class="k-btn primary grow" id="bpshoot" onclick="bpShoot(\''+pose+'\')">'+icon('camera',18)+esc(shoot)+'</button>':'');
  return uiScreen({title:t('body.camTitle'),body:body,bar:bar});
}
function bpCamPose(p){bpTickStop();const c=NAV[NAV.length-1];c.params={pose:p,date:bpCamDay(c.params)};render()}
function bpCamGhost(v){ST.settings.bpGhost=v==='1';save();render()}
function bpCamTimer(v){ST.settings.bpTimer=+v===3||+v===10?+v:0;save();render()}
function bpCamFlip(){ST.settings.bpFacing=bpCamSet().facing==='user'?'environment':'user';save();bpCamStop();render()}

/* Called after every render (app.js): the camera runs only while its screen
   is the one on top, and a redraw hands the same stream to the new <video>. */
function bpCamSync(screen){
  if(screen!=='bpCam'){bpTickStop();bpCamStop();return}
  const v=document.getElementById('bpvid'); if(!v||BPCAM_NO)return;
  const facing=bpCamSet().facing, live=camStream('bpcam');
  /* A redraw hands the same stream to the new <video>; one camera for the
     app (ui/camera.js), so a flip stops the old stream before the new one. */
  if(live&&BPCAM&&BPCAM.facing===facing){camShow(v,live);return}
  if(BPCAM&&BPCAM.facing===facing&&BPCAM.asking)return;
  BPCAM={facing:facing,asking:true};
  camOpen('bpcam',{facingMode:facing,width:{ideal:1920},height:{ideal:1440}}).then(function(st){
    if(!st)return;
    if(!BPCAM||BPCAM.facing!==facing){camClose();return}
    BPCAM.asking=false;
    const vv=document.getElementById('bpvid'); if(vv)camShow(vv,st); else camClose();
  }).catch(function(){
    BPCAM=null;
    bpCamRefused();
  });
}
/* The camera was refused: the viewfinder says why, the shutter goes, and the
   gallery becomes the main button (design audit D11). The screen is drawn
   again as it is without a camera, the bar in one piece fading in: nothing on
   it slides to its new place. */
function bpCamRefused(){
  BPCAM_NO=true;
  const c=NAV[NAV.length-1]; if(!c||c.screen!=='bpCam')return;
  if(typeof renderBg==='function')renderBg();
  /* The buttons fade in, not the bar: its backing stays solid over the page. */
  if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  document.querySelectorAll('.k-bar>*').forEach(function(e){if(e.animate)e.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'})});
}
function bpCamStop(){
  if(CAM.owner==='bpcam'||CAM.paused==='bpcam')camClose();
  BPCAM=null;
}
function bpTickStop(){if(BPTICK){clearInterval(BPTICK.id);BPTICK=null}}

/* The shutter: straight away, or after the self-timer counts down on the
   button itself. A second tap while it counts cancels it. */
function bpShoot(pose){
  const sh=document.getElementById('bpshoot');
  if(BPTICK){bpTickStop();render();return}
  const n=bpCamSet().timer;
  if(!n)return bpGrab(pose);
  let left=n;
  if(sh)sh.textContent=String(left);
  BPTICK={id:setInterval(function(){
    left--;
    const b=document.getElementById('bpshoot');
    if(left>0){if(b)b.textContent=String(left);return}
    bpTickStop();bpGrab(pose);
  },1000)};
}
/* One frame off the video, as the picture the sensor gave (never mirrored). */
function bpGrab(pose){
  const v=document.getElementById('bpvid');
  if(!v||!v.videoWidth){toast(t('body.saveFail'));return}
  const c=document.createElement('canvas');
  const k=Math.min(1,PHOTO_EDGE/Math.max(v.videoWidth,v.videoHeight));
  c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);
  c.getContext('2d').drawImage(v,0,0,c.width,c.height);
  const day=bpCamDay(NAV[NAV.length-1]&&NAV[NAV.length-1].params);
  c.toBlob(function(b){if(!b){toast(t('body.saveFail'));return}bpKeep(day,pose,b)},'image/jpeg',PHOTO_Q);
}
/* From the library, here too: several at once go to the sorting screen;
   one goes to this pose, on the day it was taken if that is known. */
async function bpCamFile(input,pose){
  const files=Array.prototype.slice.call(input.files||[]); if(!files.length)return;
  const day=bpCamDay(NAV[NAV.length-1]&&NAV[NAV.length-1].params);
  if(files.length>1){bpTickStop();bpCamStop();NAV.pop();bpSortOpen(files,day,pose);return}
  const shot=await photoFileDate(files[0]);
  if(shot&&shot!==day){NAV.pop();bpSortOpen(files,day,pose);return}
  try{bpKeep(day,pose,await photoShrink(files[0]))}catch(e){toast(t('body.saveFail'))}
}
/* Store the picture, mark the pose as taken that day, and move on to the
   next pose — or back, once all three are in. */
async function bpKeep(d,pose,blob){
  try{await bpStore(d,pose,blob)}catch(e){toast(t('body.saveFail'));return}
  const r=bpList().find(x=>x.date===d), left=BP_POSES.filter(p=>!bpHas(r,p));
  if(!left.length){toast(t('body.allSaved'));back();return}
  NAV[NAV.length-1].params={pose:left[0],date:d};render();
}

/* ---------- sorting pictures picked from the library ----------
   Several photos at once: each gets a pose and a day. The day is the one in
   its EXIF when there is one, else the check-in's; a photo whose EXIF day
   differs offers both, so an old progress photo can land on its own day.
   The files themselves are only held until Save (they cannot be stored as
   they are), so this screen lives in a variable and is left if it is lost. */
let BPSORT=null;               // {files:[{f,url,exif}], base, rows:[{pose,day}]}
async function bpSortOpen(files,base,pose){
  const list=files.slice(0,9);
  const ex=await Promise.all(list.map(photoFileDate));
  const start=Math.max(0,BP_POSES.indexOf(pose));
  BPSORT={base:base,files:list.map((f,i)=>({f:f,url:URL.createObjectURL(f),exif:ex[i]})),
    rows:list.map((f,i)=>({pose:i<3?BP_POSES[(start+i)%3]:'skip',day:ex[i]||base}))};
  go('bpSort');
}
function viewBpSort(){
  if(!BPSORT)return uiScreen({title:t('body.sortTitle'),body:'<p class="sm muted">'+esc(t('body.sortGone'))+'</p>'});
  const clash=bpSortClash();
  const rows=BPSORT.files.map(function(x,i){
    const r=BPSORT.rows[i];
    const days=x.exif&&x.exif!==BPSORT.base?[[x.exif,fmtD(x.exif)],[BPSORT.base,fmtD(BPSORT.base)]]:null;
    return'<div class="card bpsortrow"><img class="bpsortimg" src="'+x.url+'" alt="">'+
      '<div class="bpsortctl">'+uiChips(BP_POSES.map(p=>[p,bpPoseName(p)]).concat([['skip',t('body.skip')]]),r.pose,'bpSortPose'+i)+
      (days?'<p class="tiny dim">'+esc(t('body.takenOn',{date:fmtD(x.exif)}))+'</p>'+uiChips(days,r.day,'bpSortDay'+i)
           :'<p class="tiny dim">'+esc(fmtD(r.day))+'</p>')+'</div></div>';
  }).join('');
  return uiScreen({title:t('body.sortTitle'),body:uiStack(rows,clash?'<p class="sm bfaiwarn">'+esc(t('body.sortClash'))+'</p>':''),
    bar:uiBtn(t('body.sortSave'),'bpSortSave()','primary grow',clash?' disabled':'')});
}
/* uiChips calls fn(value): one tiny handler per row, made on demand. */
function bpSortSet(i,k,v){if(!BPSORT||!BPSORT.rows[i])return;BPSORT.rows[i][k]=v;render()}
for(let i=0;i<9;i++){window['bpSortPose'+i]=v=>bpSortSet(i,'pose',v);window['bpSortDay'+i]=v=>bpSortSet(i,'day',v)}
/* Two photos for the same pose on the same day: the second would replace the first. */
function bpSortClash(){
  const seen={};
  return BPSORT.rows.some(r=>{if(r.pose==='skip')return false;const k=r.day+'|'+r.pose;if(seen[k])return true;seen[k]=1;return false});
}
async function bpSortSave(){
  if(!BPSORT||bpSortClash())return;
  const job=BPSORT; let n=0;
  for(let i=0;i<job.files.length;i++){
    const r=job.rows[i]; if(r.pose==='skip')continue;
    try{await bpStore(r.day,r.pose,await photoShrink(job.files[i].f));n++}catch(e){toast(t('body.saveFail'))}
  }
  job.files.forEach(x=>URL.revokeObjectURL(x.url));
  BPSORT=null;
  if(n)toast(t('body.sortSaved',{n:n}));
  back();
}
