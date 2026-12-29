/* OVERHUMAN — the one camera

   Every camera in the app goes through here: the food scanner (barcode and
   label) and the body-photo camera. It holds AT MOST ONE stream.

   Why: Ivan closed the scanner and minutes later, on other tabs, the Dynamic
   Island still showed the red camera. Closing the sheet with its × never
   stopped the stream, and every reopening started another one on top
   (test/camera.test.js counted ten live cameras after one session).

   The rules:
     - camOpen() stops whatever is running before asking for a new stream.
     - An answer that comes back after the camera was closed or replaced (the
       person left while the phone was still asking) is stopped at once.
     - The camera belongs to an element: 'scan' to #scanvideo, 'bpcam' to
       #bpvid. camGuard() runs after every draw of a screen and of a sheet,
       and closes the camera the moment its element is gone — whichever way
       the person left: the ×, a swipe, another sheet, another tab, Back, go().
     - The app going to the background (visibilitychange, pagehide) closes it.
       Coming back to the same open scanner or camera screen starts it again.
     - Closing stops every track and takes the stream off every <video>
       (srcObject = null), so nothing keeps a reference to a live camera.
*/
const CAM_OWNERS={scan:'scanvideo',bpcam:'bpvid',meal:'sy_vid'};
let CAM={stream:null,owner:null,gen:0,videos:[],paused:null};

function camStopStream(s){try{if(s)s.getTracks().forEach(function(t){t.stop()})}catch(e){}}
/* Off, now. `keepOwner` is for the background pause: the camera is off, but
   remembers whose it was so coming back can start it again. */
function camClose(keepOwner){
  CAM.gen++;
  camStopStream(CAM.stream);
  CAM.videos.forEach(function(v){try{v.pause();v.srcObject=null}catch(e){}});
  CAM.paused=keepOwner?CAM.owner:null;
  CAM.stream=null;CAM.owner=null;CAM.videos=[];
}
/* A stream for `owner`, or null when the camera was closed or taken over
   while the phone was still asking. Rejects with the browser's error when
   the person refused or there is no camera. */
function camOpen(owner,video){
  camClose();
  const gen=CAM.gen;
  CAM.owner=owner;
  return navigator.mediaDevices.getUserMedia({video:video,audio:false}).then(function(s){
    if(gen!==CAM.gen){camStopStream(s);return null}      // the person left, or another camera took over
    CAM.stream=s;
    return s;
  },function(e){if(gen===CAM.gen)CAM.owner=null;throw e});
}
/* Put the stream on a <video> and remember it, so closing can take it off. */
function camShow(v,s){
  s=s||CAM.stream; if(!v||!s)return;
  if(v.srcObject!==s)v.srcObject=s;
  if(CAM.videos.indexOf(v)<0)CAM.videos.push(v);
  const p=v.play&&v.play(); if(p&&p.catch)p.catch(function(){});
}
const camStream=function(owner){return CAM.owner===owner?CAM.stream:null};
/* After every draw: is the camera's element still on screen? */
function camGuard(){
  const id=CAM.owner&&CAM_OWNERS[CAM.owner];
  if(id&&!document.getElementById(id))camClose();
}
/* Coming back: start the camera again only if its screen is still the one
   open. The scanner and the body camera each know how to start themselves. */
function camResume(){
  const was=CAM.paused; CAM.paused=null;
  if(!was||!document.getElementById(CAM_OWNERS[was]))return;
  if(was==='scan'&&typeof startScan==='function')startScan();
  if(was==='meal'&&typeof sayCamOn==='function')sayCamOn();
  if(was==='bpcam'&&typeof render==='function')render();
}
if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',function(){if(document.hidden){if(CAM.owner)camClose(true)}else camResume()});
  window.addEventListener('pagehide',function(){camClose()});
}
