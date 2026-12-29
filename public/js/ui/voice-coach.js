/* OVERHUMAN — the voice coach on a run or a ride (docs/team/specs/voice-coach.md; Ivan, 29 Dec 2026: «Ой, давай зробимо»).

     voiceRow(k)     the switch «Voice coach» and, while on, the row «What it says · Every 1 km», before the start and mid-ride; '' where it has no use
     voiceSheet(k)   its sheet: the voice on or off, how often, what it says, the workout's steps and alerts, an example to hear
     voiceBeat(now)  once a second while a run or a ride records: what domain/voice-cues.js finds due is said by ui/voice-say.js

   Only for what moves over ground: a run, a walk, a hike (their pace) and a ride (its speed); not a swim (no phone in the pool),
   not snow (ui/snow.js says each run). The choices are view choices (core/view.js) and travel to the other phone like the rest.
   'ride.voice' is also the switch of the route's turns (ui/ride-route.js): off means silence everywhere.
   The beat keeps its own clock, so the recording screen (ui/play-tiles.js) needs no line for it, and it runs only while the
   page is in front: a web page cannot speak with the screen locked (the store app's part: docs/team/handoffs/store-app.md). */
const VC_EVERY={run:[500,1000,2000,5000],ride:[1000,5000,10000]}, VC_DEF={run:1000,ride:5000};
const vcMode=k=>{const m=typeof cardioDef==='function'&&cardioDef(k)?cardioDef(k).mode:'';return m==='bike'?'ride':m==='run'||m==='walk'||m==='hike'?'run':''};
const voiceOn=()=>viewOf('ride.voice','1')!=='0';
const vcSays=w=>viewOf('voice.'+w,'1')!=='0';
function vcEvery(k){const md=vcMode(k)||'run',v=+viewOf('voice.every.'+plfKey(k),VC_DEF[md]);return VC_EVERY[md].indexOf(v)>=0?v:VC_DEF[md]}
const vcKm=m=>t('voice.km',{n:m/1000});

/* One tap turns it off, before the start or mid-ride (Ivan, 29 Dec: «натиснути кнопочку, і він зник»): the switch stops
   what is being said, and its settings row goes with it until the switch is on again. */
function voiceRow(k){
  if(!vcMode(k))return'';
  const on=voiceOn();
  return'<div class="vc-row" id="vc_row">'+switchRow(t('voice.title'),on,'vcRowSet',{sub:on?t('voice.onSub'):t('voice.off')})+'</div>'+
    (on?uiRow({label:t('voice.says'),value:t('voice.everyKm',{n:vcEvery(k)/1000}),onclick:"voiceSheet('"+uiAttr(k)+"')",chev:true,cls:'vc-more'}):'');
}
function vcRowSet(v){viewSet('ride.voice',v);if(v==='0')voiceHush();haptic('tap');render()}

let VCK='run';
function voiceSheet(k){
  VCK=k||VCK; const md=vcMode(VCK)||'run', on=voiceOn(), can=voiceCan();
  const sw=(w,label)=>switchRow(label,vcSays(w),"vcSet.bind(null,'"+w+"')");
  sheet('<div class="k-stack vc-sheet" id="vc_sheet"><h3>'+esc(t('voice.title'))+'</h3>'+
    uiList([switchRow(t('voice.on'),on,'vcOnSet',{sub:can?t('voice.onSub'):t('voice.noVoice')})])+
    (on?'<div class="k-group"><div class="k-sec">'+esc(t('voice.every'))+'</div>'+
      uiSeg({id:'vc_every',label:t('voice.every'),items:VC_EVERY[md].map(m=>[String(m),vcKm(m)]),cur:String(vcEvery(VCK)),act:'vcEveryBy({v})',fit:true})+'</div>'+
      uiList([sw('pace',t(md==='ride'?'voice.sSpeed':'voice.sPace')),sw('time',t('voice.sTime')),sw('hr',t('voice.sHr'))].concat(md==='ride'?[sw('power',t('voice.sPower'))]:[],
        [sw('steps',t('voice.sSteps')),sw('alerts',t('voice.sAlerts')),sw('events',t('voice.sEvents'))]),t('voice.says'))+
      (can?uiBtn(t('voice.listen'),'voiceSample()','','id="vc_listen"'):''):'')+
    '</div>');
}
function vcOnSet(v){viewSet('ride.voice',v);if(v==='0')voiceHush();haptic('tap');voiceSheet(VCK);if(typeof renderBg==='function')renderBg()}
function vcSet(w,v){viewSet('voice.'+w,v);haptic('tap');voiceSheet(VCK)}
function vcEveryBy(v){viewSet('voice.every.'+plfKey(VCK),+v);haptic('tap');voiceSheet(VCK);if(typeof renderBg==='function')renderBg()}
/* What the first split sounds like with the switches as they stand: at 5:42 a km on foot, at 28 km/h on a bike, 152 bpm, 210 W. */
function voiceSample(){
  const ride=vcMode(VCK)==='ride', parts=[];
  if(vcSays('pace'))parts.push(ride?'splitRide':'split');else parts.push(ride?'splitRideOnly':'splitOnly');
  if(vcSays('time'))parts.push('time'); if(vcSays('hr'))parts.push('hr'); if(ride&&vcSays('power'))parts.push('power');
  const km=vcEvery(VCK)/1000, sec=ride?Math.round(km/28*3600):Math.round(342*km);
  const p=Object.assign(ride?{n:1,km:km,kmh:28,hr:152,w:210}:{n:1,km:km,pm:5,ps:42,hr:152},{h:Math.floor(sec/3600),min:Math.floor(sec%3600/60),sec:sec%60});
  voiceHush(); voiceSay(voiceText({k:'split',parts:parts,p:p}),{prio:4,kind:'sample'});
}

/* ---------- while it records ---------- */
let VC={id:0,mem:null};
/* The beat's snapshot of the recording, in the shape domain/voice-cues.js reads. */
function vcSnap(r,now){
  const live=typeof pltSrc==='function'?pltSrc(r,null,now).live:{}, ms=typeof plrMs==='function'?plrMs(r,now):Math.max(0,(r.tp||now)-r.t0);
  const s={t:ms/1000,m:+live.m||0,hr:live.hr>0?live.hr:0,w:live.w>0?live.w:0,kmh:live.kmh>0?live.kmh:0,
    state:r.t1?'done':r.tp?(r.c.auto?'auto':'pause'):'go',now:{}};
  if(live.kmh>0){s.now.kmh=live.kmh;s.now.pace=3600/live.kmh} if(live.w>0)s.now.w=live.w; if(live.hr>0)s.now.hr=live.hr;
  const o=typeof plrNow==='function'&&!r.t1?plrNow(now):null;
  if(o&&!o.pos.end){
    const work=o.flat.map((x,i)=>x.s.k==='work'?i:-1).filter(i=>i>=0), step=(x,i)=>{
      const d=x.s.dur||{}, g=x.s.tgt?plrTgt(x.s.tgt,o.load):null, a=g&&!stwOpenLo(g)&&!stwOpenHi(g)?stwAbs(g,vcMode(r.c.k)==='ride'?'bike':'run',today()):null;
      const y={id:i+':'+((r.c.go||{}).at||0),work:x.s.k==='work',kind:x.s.k,len:d.t==='time'?{s:d.v}:d.t==='dist'?{m:d.v}:null};
      if(a){if(a.unit==='m/s'){y.unit='pace';y.lo=1000/a.hi;y.hi=1000/a.lo}else if(a.unit==='W'){y.unit='w';y.lo=a.lo;y.hi=a.hi}else{y.unit='hr';y.lo=a.lo;y.hi=a.hi}}
      return y;
    };
    const cur=step(o.flat[o.pos.i],o.pos.i), wi=work.indexOf(o.pos.i);
    s.step=Object.assign(cur,{i:wi+1,n:work.length,left:o.pos.left==null?-1:o.pos.left,last:wi>=0&&wi===work.length-1&&work.length>1});
    const nx=o.flat[o.pos.i+1]; if(nx)s.next=step(nx,o.pos.i+1);
  }
  return s;
}
function voiceBeat(now){
  now=now||Date.now(); const r=smoRun();
  if(!r||!r.c||!vcMode(r.c.k)){VC={id:0,mem:null};return}
  const snap=vcSnap(r,now), o={mode:vcMode(r.c.k),every:{m:vcEvery(r.c.k)},say:{pace:vcSays('pace'),time:vcSays('time'),hr:vcSays('hr'),power:vcSays('power')},
    steps:vcSays('steps'),alerts:vcSays('alerts'),events:vcSays('events')};
  const id=r.c.s0||r.t0;
  if(VC.id!==id){
    /* opened again in the middle of a run: nothing old is said; only a run that has just begun says that it began */
    const x=voiceStep(null,snap,o); VC={id:id,mem:x.mem}; if(snap.t>5||!voiceOn())return;
    x.cues.forEach(c=>voiceSay(voiceText(c),{prio:c.prio,kind:c.k}));return;
  }
  if(VC.mem&&VC.mem.state==='done')return;
  const x=voiceStep(VC.mem,snap,o); VC.mem=x.mem;
  if(!voiceOn()||!voiceCan())return;
  x.cues.forEach(c=>voiceSay(voiceText(c),{prio:c.prio,kind:c.k}));
}
if(typeof setInterval==='function')setInterval(function(){if(typeof document!=='undefined'&&!document.hidden)try{voiceBeat()}catch(e){}},1000);
