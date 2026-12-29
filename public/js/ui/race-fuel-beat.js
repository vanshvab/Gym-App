/* OVERHUMAN — reminders to eat and drink while a run or a ride records (domain/race-fuel.js rfRemind, RFGUT)
   The person's word (29 Dec 2026, voice): a plan of carbohydrate and water an hour for long sessions and starts, with
   reminders during the ride or the run; and a button that turns it off («натиснути кнопочку, і він зник»).

     rfBeat(now)   every 5 s while the page is in front: a reminder that is due shows as the island with a buzz, and is
                   said aloud when the voice coach is on (ui/voice-coach.js voiceOn, ui/voice-say.js voiceSay)

   The island carries «Turn off»: one tap and no more reminders, the same switch as on the race fuel screen. The beat
   keeps its own clock, so the recording screen (ui/play-tiles.js) needs no line for it. A web page cannot buzz or speak
   with the screen locked; the store app's part is in docs/team/handoffs/store-app.md. Nothing here is stored but the
   switch: the memory of what was said lives in RFB and goes with the recording. */
let RFB={id:0,mem:null,o:null};
const rfbSport=k=>{const d=typeof cardioDef==='function'?cardioDef(k):null;return d&&(d.mode==='bike'||d.mode==='run')?d.mode:''};
function rfbPlanned(sport,date){
  const x=(typeof calList==='function'?calList():[]).filter(e=>e&&e.date===date&&e.sport===sport&&!e.off&&+e.dur>0);
  return x.length?Math.max.apply(null,x.map(e=>+e.dur)):null;
}
const rfbText=c=>c.ml==null?t('rfuel.saySip',{g:c.g}):c.item?t('rfuel.sayItem',{g:c.g,ml:c.ml,name:c.item}):t('rfuel.say',{g:c.g,ml:c.ml});
function rfBeat(now){
  now=now||Date.now(); const r=typeof smoRun==='function'?smoRun():null;
  const sp=r&&r.c&&!r.t1?rfbSport(r.c.k):'';
  if(!sp){RFB={id:0,mem:null,o:null};return}
  const id=r.c.s0||r.t0, sec=(typeof plrMs==='function'?plrMs(r,now):Math.max(0,now-r.t0))/1000;
  if(RFB.id!==id){
    const o=rfRemindFor({sport:sp,min:rfbPlanned(sp,today()),date:today()});
    RFB={id:id,o:o,mem:o?rfRemindFrom(sec,o):null};
    return;
  }
  if(!RFB.o||r.tp||!rfRemindOn())return;                         // paused: the reminder waits for the move
  const x=rfRemind(RFB.mem,sec,RFB.o); RFB.mem=x.mem;
  if(!x.cue)return;
  const text=rfbText(x.cue);
  haptic('heavy');
  toast(t('rfuel.sayT'),{kind:'info',icon:'drop',sub:x.cue.ml==null?t('rfuel.saySubSip',{g:x.cue.g}):x.cue.item?t('rfuel.saySubItem',{g:x.cue.g,ml:x.cue.ml,name:x.cue.item}):t('rfuel.saySub',{g:x.cue.g,ml:x.cue.ml}),action:{label:t('rfuel.remindOff'),fn:function(){rfEdit({remind:false});toast(t('rfuel.remindOffDone'),{kind:'ok'})}}});
  if(typeof voiceOn==='function'&&voiceOn()&&typeof voiceCan==='function'&&voiceCan()&&typeof voiceSay==='function')voiceSay(text,{prio:3,kind:'fuel'});
}
if(typeof setInterval==='function')setInterval(function(){if(typeof document!=='undefined'&&!document.hidden)try{rfBeat()}catch(e){}},5000);
