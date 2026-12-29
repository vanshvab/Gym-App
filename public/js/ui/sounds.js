/* OVERHUMAN — sounds: the end of a rest, the start of a workout, and the
   "time for the gym" reminder.

   Each of the three moments has its sound, chosen in one sheet (Profile →
   Training → Sounds): a few made here — a beep, a bell, a gong, synthesised
   with Web Audio at the moment they play, no file — the app's own
   "We go gym!" (public/sounds/wego.m4a, made for this app; how and under
   what licence in docs/sounds.md), the lifter's own file, or none.

   The choice is a setting and travels with the account (settings.sounds).
   The lifter's own file does not: it stays on this device, in IndexedDB
   (mp3 / m4a / wav, up to 1 MB and 10 s), and a device without it plays the
   beep. Nothing of it is sent anywhere.

   The honest limits, said in the sheet in one line: a push's own sound is
   the system's and cannot be changed by a web app; these sounds play while
   the app is open, or once it is opened from the reminder — iOS lets a page
   make sound only after a tap in it, so when that tap has not come yet the
   reminder's sound waits for the first one.

   Layer rule: UI only. */
/* 'water': a quiet plop on adding water, on by default (forwarded by Ivan, 15 Dec: «І якийсь звук можливо легенький
   «пуньк» коли додаєш випиті мл?»; Ivan, of the proposal: «Це ок»). Switched on the water screen behind the gear. */
const SND_EVENTS=['rest','start','gym','water'];
const SND_KINDS=['beep','bell','gong','plop','wego','custom','none'];
const SND_DEFAULT={rest:'beep',start:'none',gym:'wego',water:'plop'};
const SND_MAX_BYTES=1024*1024, SND_MAX_SEC=10;
let SNDAC=null, SNDWAIT=null;

function sndChoice(ev){
  const s=ST.settings.sounds, v=s&&s[ev];
  return SND_KINDS.indexOf(v)>=0?v:SND_DEFAULT[ev];
}
/* What kind of sound the page makes (navigator.audioSession, Safari 16.4+). 'ambient' is the rule: a signal mixes
   with whatever is playing and is silent with the ring/silent switch on. 'playback' is for a sound the person chose
   to listen to, the breathing (ui/breath.js): heard with the switch on silent too, and other audio pauses for it.
   Whoever asks for 'playback' gives it back: sndType('ambient'). */
let SNDTYPE='ambient', SNDMIC=false;
function sndType(type){
  SNDTYPE=type; if(SNDMIC)return;
  try{const s=navigator.audioSession; if(s&&s.type!==type)s.type=type}catch(e){}
}
/* The microphone (ui/voice-mic.js): Safari refuses it, and ends it, while the page is 'ambient' or 'playback'. So while it
   is on the page is 'play-and-record' whatever sounds meanwhile; off, it goes back to what was asked for last. */
function sndMic(on){
  if(on===SNDMIC)return;
  SNDMIC=false; const was=SNDTYPE; sndType(on?'play-and-record':was); SNDTYPE=was; SNDMIC=on;
}
/* The one audio context, made and resumed inside a tap. iOS leaves it 'suspended' until a tap and 'interrupted'
   after a call, Siri or a while in the background: both are woken the same way. */
function sndCtx(){
  try{
    sndType(SNDTYPE);
    const C=window.AudioContext||window.webkitAudioContext; if(!C)return null;
    if(!SNDAC)SNDAC=new C();
    if(SNDAC.state!=='running'&&SNDAC.state!=='closed'&&SNDAC.resume){const p=SNDAC.resume();if(p&&p.catch)p.catch(function(){})}
    return SNDAC;
  }catch(e){return null}
}
/* A tone with an envelope: f Hz, d seconds, starting at `at`, partials as
   [ratio, gain] for the bell and the gong. */
function sndTone(a,f,d,at,partials,peak){
  (partials||[[1,1]]).forEach(function(p){
    const o=a.createOscillator(), g=a.createGain();
    o.type='sine'; o.frequency.setValueAtTime(f*p[0],at);
    g.gain.setValueAtTime(0.0001,at); g.gain.exponentialRampToValueAtTime((peak||0.25)*p[1],at+0.01);
    g.gain.exponentialRampToValueAtTime(0.0001,at+d);
    o.connect(g); g.connect(a.destination); o.start(at); o.stop(at+d+0.02);
  });
}
const SND_SYNTH={
  beep:function(a,t){sndTone(a,988,0.6,t)},
  bell:function(a,t){sndTone(a,1318,1.6,t,[[1,1],[2.76,0.35],[5.4,0.15]],0.22)},
  gong:function(a,t){sndTone(a,196,2.6,t,[[1,1],[1.48,0.5],[2.15,0.3],[3.9,0.12]],0.3)},
  /* a drop: one sine swept up 420 → 1100 Hz in 60 ms, in at 5 ms to 0.16, gone by 140 ms */
  plop:function(a,t){
    const o=a.createOscillator(), g=a.createGain();
    o.type='sine'; o.frequency.setValueAtTime(420,t); o.frequency.exponentialRampToValueAtTime(1100,t+0.06);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.16,t+0.005); g.gain.exponentialRampToValueAtTime(0.0001,t+0.14);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t+0.16);
  }
};
const SNDBUF={};
async function sndBuffer(kind){
  if(SNDBUF[kind])return SNDBUF[kind];
  const a=sndCtx(); if(!a)return null;
  let bytes=null;
  if(kind==='wego'){const r=await fetch('/sounds/wego.m4a');if(!r.ok)return null;bytes=await r.arrayBuffer()}
  else{const rec=await sndGet(SNDKEY);bytes=rec&&rec.bytes}
  if(!bytes)return null;
  const buf=await new Promise(function(ok,no){a.decodeAudioData(bytes.slice(0),ok,no)});
  if(kind==='wego')SNDBUF[kind]=buf;
  return buf;
}
/* Play the sound of a moment (or a kind, for the preview). Returns whether
   it could start now; when iOS has not been tapped yet, the reminder's sound
   waits for the first tap (SNDWAIT). */
async function sndPlay(ev,kind){
  kind=kind||sndChoice(ev);
  if(kind==='none')return true;
  const a=sndCtx();
  if(!a||a.state!=='running'){SNDWAIT={ev,kind};return false}
  try{
    if(SND_SYNTH[kind]){SND_SYNTH[kind](a,a.currentTime);return true}
    const buf=await sndBuffer(kind);
    if(!buf){SND_SYNTH.beep(a,a.currentTime);return true}
    const s=a.createBufferSource(); s.buffer=buf; s.connect(a.destination); s.start();
    return true;
  }catch(e){try{SND_SYNTH.beep(a,a.currentTime)}catch(x){}return false}
}
/* A planned workout (ui/step-play.js): a short beep in each of the last seconds of a step, and the sound of the rest's end when
   the next one begins; whoever silenced the rest hears neither. Played now or not at all: one kept for the next tap would come
   in the middle of another step. */
function sndStep(begins){
  if(sndChoice('rest')==='none')return;
  const a=sndCtx(); if(!a||a.state!=='running')return;
  if(begins)sndPlay('rest');else sndTone(a,660,0.12,a.currentTime,null,0.18);
}
if(typeof document!=='undefined'&&document.addEventListener)
  document.addEventListener('pointerdown',function(){if(SNDWAIT){const w=SNDWAIT;SNDWAIT=null;sndCtx();setTimeout(function(){sndPlay(w.ev,w.kind)},30)}},true);

/* ---------- the lifter's own file, on this device only ---------- */
const SNDKEY='own';
function sndDb(){
  return new Promise(function(ok,no){
    if(typeof indexedDB==='undefined'){no(new Error('no idb'));return}
    const r=indexedDB.open('overhuman-sounds',1);
    r.onupgradeneeded=function(){r.result.createObjectStore('s')};
    r.onsuccess=function(){ok(r.result)}; r.onerror=function(){no(r.error)};
  });
}
async function sndGet(k){
  try{const db=await sndDb();return await new Promise(function(ok){const q=db.transaction('s').objectStore('s').get(k);q.onsuccess=function(){ok(q.result||null)};q.onerror=function(){ok(null)}})}
  catch(e){return null}
}
async function sndPut(k,v){
  const db=await sndDb();
  await new Promise(function(ok,no){const tx=db.transaction('s','readwrite');tx.objectStore('s').put(v,k);tx.oncomplete=ok;tx.onerror=function(){no(tx.error)}});
}
/* Checked before it is kept: a sound file, not too big, not too long. */
async function sndTake(file){
  if(!file)return;
  if(!/^audio\//.test(file.type||'')&&!/\.(mp3|m4a|aac|wav)$/i.test(file.name||'')){toast(t('snd.notAudio'),{kind:'warn'});return}
  if(file.size>SND_MAX_BYTES){toast(t('snd.tooBig'),{kind:'warn'});return}
  const bytes=await file.arrayBuffer(), a=sndCtx();
  let sec=0;
  try{const b=await new Promise(function(ok,no){a.decodeAudioData(bytes.slice(0),ok,no)});sec=b.duration}
  catch(e){toast(t('snd.notAudio'),{kind:'warn'});return}
  if(sec>SND_MAX_SEC+0.5){toast(t('snd.tooLong'),{kind:'warn'});return}
  await sndPut(SNDKEY,{name:String(file.name||'').slice(0,80),bytes,sec});
  SNDOWN={name:String(file.name||'').slice(0,80),sec};
  toast(t('snd.saved'),{kind:'ok'});
  if(SNDPICK)sndPick(SNDPICK,'custom');else soundsSheet();
}
let SNDOWN=null, SNDPICK=null;
/* The system's file picker, from a button: no field in the sheet (a popup
   takes no typing), the chosen file handed straight to sndTake. */
function sndFile(){
  const i=document.createElement('input');i.type='file';i.accept='audio/*,.mp3,.m4a,.wav';
  i.onchange=function(){sndTake(i.files&&i.files[0])};i.click();
}
/* "Erase data" (data/wipe.js): the person's own sound file leaves the phone. */
async function sndWipe(){
  SNDOWN=null; if(!await sndGet(SNDKEY))return;
  const db=await sndDb();
  await new Promise(function(ok,no){const tx=db.transaction('s','readwrite');tx.objectStore('s').clear();tx.oncomplete=ok;tx.onerror=function(){no(tx.error)}});
}
async function sndOwnLoad(){const r=await sndGet(SNDKEY);SNDOWN=r?{name:r.name,sec:r.sec}:null;return SNDOWN}

/* ---------- the sheet ---------- */
const SND_NAME={beep:()=>t('snd.k_beep'),bell:()=>t('snd.k_bell'),gong:()=>t('snd.k_gong'),plop:()=>t('snd.k_plop'),wego:()=>t('snd.k_wego'),custom:()=>t('snd.k_custom'),none:()=>t('snd.k_none')};
const SND_EVNAME={rest:()=>t('snd.ev_rest'),start:()=>t('snd.ev_start'),gym:()=>t('snd.ev_gym'),water:()=>t('snd.ev_water')};
function sndName(kind){return(SND_NAME[kind]||SND_NAME.beep)()}
function soundsSheet(){
  SNDPICK=null;
  sheet('<h3>'+esc(t('snd.title'))+'</h3>'+
    uiList(SND_EVENTS.map(function(ev){
      const k=sndChoice(ev), own=k==='custom'&&!SNDOWN;
      return uiRow({label:esc(SND_EVNAME[ev]()),raw:true,chev:true,value:own?t('snd.k_beep'):sndName(k),onclick:"sndEvent('"+ev+"')"});
    }))+
    '<p class="tiny dim">'+esc(t('snd.limit'))+'</p>');
}
/* One moment's choices, in the same sheet. A tap plays it and picks it. */
function sndEvent(ev){
  SNDPICK=ev; sndCtx();
  const cur=sndChoice(ev);
  sheet('<h3>'+esc(SND_EVNAME[ev]())+'</h3>'+
    uiList(SND_KINDS.map(function(k){
      const sub=k==='custom'?(SNDOWN?SNDOWN.name+' · '+Math.round(SNDOWN.sec*10)/10+' '+t('snd.sec'):t('snd.ownNone')):'';
      return uiRow({label:esc(sndName(k)),sub:esc(sub),raw:true,value:k===cur?'✓':'',onclick:"sndPick('"+ev+"','"+k+"')"});
    }))+
    uiBtn(t('snd.ownPick'),'sndFile()')+
    '<p class="tiny dim">'+esc(t('snd.ownRule'))+'</p>'+
    uiBtn(t('snd.back'),'soundsSheet()'));
}
function sndPick(ev,k){
  if(k==='custom'&&!SNDOWN){toast(t('snd.ownNone'),{kind:'warn'});return}
  const s=Object.assign({},ST.settings.sounds||{}); s[ev]=k; ST.settings.sounds=s; save();
  sndPlay(ev,k);
  sndEvent(ev);
}
/* The profile's row for it. */
function soundsRow(){
  return '<div class="setrow2"><span>'+esc(t('snd.title'))+'</span><button class="btn sm" onclick="sndOwnLoad().then(soundsSheet)">'+esc(sndName(sndChoice('rest')))+'</button></div>';
}
