/* OVERHUMAN — the one voice of the app (docs/team/specs/voice-coach.md). The voice coach, the turns of a route
   (ui/ride-route.js) and the ski run said aloud (ui/snow.js) all speak through voiceSay(), so two of them never talk at once.

     voiceSay(text, {prio, kind})  queue a sentence: prio 1 (a turn) is said at once and cuts off anything lower; the rest wait
                              their turn, highest first. A queued sentence of the same kind is replaced by the newer one
                              (the turn at 30 m replaces the one at 200 m still waiting; an old split is wrong news).
                              Anything that waited longer than VSAY_STALE ms is dropped, not said late.
     voiceHush()                silence, and the queue emptied (Finish, the switch turned off)
     voiceCan()                  this phone can speak
     voiceText(cue)           the words of a cue from domain/voice-cues.js, in the interface language

   The phone's own voice, on the phone: speechSynthesis in the web version, globalThis.OverhumanVoice in the store app
   (docs/team/handoffs/store-app.md › «Voice coach»). Nothing is sent anywhere. iOS lets a page speak only after a tap in
   it, so the first sentence follows the Start tap. A web page cannot speak with the screen locked.                 */
const VSAY_STALE=5000;
/* iOS Safari sometimes never ends an utterance after an interruption: then nothing would ever be said again. A sentence
   is taken as said after 2 s plus 120 ms a character (a voice says about 12 characters a second), whatever the engine says. */
const vsDog=text=>2000+String(text).length*120;
const VSAYQ={now:null,q:[]};
const vsNative=()=>typeof globalThis!=='undefined'&&globalThis.OverhumanVoice&&typeof globalThis.OverhumanVoice.speak==='function'?globalThis.OverhumanVoice:null;
const voiceCan=()=>!!vsNative()||typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';
const vsLang=()=>LOC();

function voiceHush(){
  VSAYQ.q=[]; VSAYQ.now=null;
  const n=vsNative(); try{if(n)n.stop();else if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel()}catch(e){}
}
function voiceSay(text,o){
  if(!text||!voiceCan())return false;
  const x={text:String(text),prio:(o&&o.prio)||5,kind:(o&&o.kind)||'',at:Date.now()};
  if(x.kind)VSAYQ.q=VSAYQ.q.filter(y=>y.kind!==x.kind);
  if(x.prio===1&&VSAYQ.now&&VSAYQ.now.prio>1){
    /* a turn does not wait: what was being said is cut off and not repeated */
    VSAYQ.now=null; const n=vsNative(); try{if(n)n.stop();else speechSynthesis.cancel()}catch(e){}
  }
  VSAYQ.q.push(x); VSAYQ.q.sort((a,b)=>a.prio-b.prio||a.at-b.at);
  vsNext(); return true;
}
function vsNext(){
  if(VSAYQ.now)return;
  const now=Date.now(); VSAYQ.q=VSAYQ.q.filter(y=>now-y.at<=VSAY_STALE);
  const x=VSAYQ.q.shift(); if(!x)return;
  VSAYQ.now=x;
  const end=()=>{if(x.dog)clearTimeout(x.dog);if(VSAYQ.now===x){VSAYQ.now=null;vsNext()}};
  if(typeof setTimeout==='function')x.dog=setTimeout(end,vsDog(x.text));
  const n=vsNative();
  try{
    if(n){Promise.resolve(n.speak(x.text,{lang:vsLang(),prio:x.prio})).then(end,end);return}
    const u=new SpeechSynthesisUtterance(x.text); u.lang=vsLang(); u.onend=end; u.onerror=end;
    speechSynthesis.speak(u);
  }catch(e){VSAYQ.now=null}
}

/* ---------- a cue in words ---------- */
const voicePaceSay=sec=>{const x=voicePaceParts(sec);return x?x.m+' '+(x.s<10?'0':'')+x.s:''};
function voiceDur(h,m,s){
  if(h>0)return t('voice.hours',{n:h})+(m?' '+t('voice.mins',{n:m}):'');
  return m?t('voice.mins',{n:m})+(s?' '+t('voice.secs',{n:s}):''):t('voice.secs',{n:s||0});
}
function voiceLen(len){
  if(!len)return'';
  if(len.m>0)return len.m>=1000&&len.m%100===0?t('voice.kms',{n:len.m/1000}):t('voice.metres',{n:Math.round(len.m)});
  if(len.s>0){const s=Math.round(len.s);return voiceDur(Math.floor(s/3600),Math.floor(s%3600/60),s%60)}
  return'';
}
function voiceTarget(p){
  if(!(p.lo>0)||!(p.hi>0))return'';
  if(p.unit==='pace')return t('voice.tgtPace',{a:voicePaceSay(p.lo),b:voicePaceSay(p.hi)});
  const k={kmh:'voice.tgtKmh',w:'voice.tgtW',hr:'voice.tgtHr'}[p.unit];
  return k?t(k,{a:Math.round(p.lo),b:Math.round(p.hi)}):'';
}
function voiceText(c){
  const p=c.p||{};
  if(c.k==='split'){
    const pace=p.pm!=null?voicePaceSay(p.pm*60+p.ps):'', v=p.kmh!=null?t('voice.kmh',{n:p.kmh}):'';
    return(c.parts||[]).map(function(k){
      if(k==='split')return pace?t('voice.split',{n:p.n,a:pace}):t('voice.splitOnly',{n:p.n});
      if(k==='splitOnly')return t('voice.splitOnly',{n:p.n});
      if(k==='splitRide')return v?t('voice.splitRide',{n:p.km,v:v}):t('voice.splitRideOnly',{n:p.km});
      if(k==='splitRideOnly')return t('voice.splitRideOnly',{n:p.km});
      if(k==='time')return t('voice.time',{d:voiceDur(p.h,p.min,p.h?0:p.sec)});
      if(k==='avg')return p.am!=null?t('voice.avg',{a:voicePaceSay(p.am*60+p.as)}):'';
      if(k==='avgRide')return p.avgKmh!=null?t('voice.avgRide',{v:t('voice.kmh',{n:p.avgKmh})}):'';
      if(k==='hr')return t('voice.hr',{n:p.hr});
      if(k==='power')return t('voice.power',{n:p.w});
      return'';
    }).filter(Boolean).join(' ');
  }
  if(c.k==='step'){
    const len=voiceLen(p.len)||t('voice.lenLap'), tg=p.work?voiceTarget(p):'';
    if(c.key==='voice.stepNext')return(p.work?t('voice.nextWork',{d:t('voice.secs',{n:p.left}),len:len}):t('voice.nextRest',{d:t('voice.secs',{n:p.left}),len:len}))+(tg?' '+tg:'');
    if(!p.work)return p.kind==='warm'?t('voice.stepWarm',{len:len}):p.kind==='cool'?t('voice.stepCool',{len:len}):t('voice.stepRest',{len:len});
    return(c.key==='voice.stepLast'?t('voice.stepLast',{len:len}):t('voice.stepNow',{i:p.i,n:p.n,len:len}))+(tg?' '+tg:'');
  }
  if(c.k==='alert'){const tg=voiceTarget(p);return t(c.key)+(tg?' '+tg:'')}
  if(c.k==='event')return c.key==='voice.done'?t('voice.done',{n:p.km}):t(c.key);
  return'';
}
