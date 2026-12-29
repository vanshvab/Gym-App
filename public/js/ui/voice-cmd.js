/* OVERHUMAN — commands by voice: a set in the gym, and pause, lap, next, how far and finish while a sport records.
   Ivan, 29 Dec 2026: «Роби все одночасно» — of the gaps left, among them speaking to the app in the gym and on the move.

   One tap on the microphone (the logger's bar, the recording's header), one sentence, then the phone does it and says
   so aloud. The same microphone, recogniser, switch and question as food by voice (ui/voice-mic.js, worker/voice.js,
   aiFeatOn('voice')): the privacy page's Voice paragraph covers it word for word, nothing new leaves the phone. The words
   are read on the phone (domain/voice-cmd.js); a command is never sent anywhere else.
   Only the tap starts listening: the page never listens by itself (a web page cannot do that with the screen off either).

     vcmdCan()            whether the microphone is offered here (voice on for this account, a microphone in this browser)
     vcmdBtn(where)       the icon button, 'gym' | 'sport'
     vcmdListen(where)    in the tap: listen, read, do                                                                  */
let VCMD=null;          // {where, on:'wait'|'hear'|'work'|'done'|'err', said, msg, ok}: the sheet now; never kept
let VCMDLAST=null;      // the set the voice ticked last {en, s}: what «скасуй» takes back
const vcmdCan=()=>typeof voiceShown==='function'&&voiceShown()&&typeof micCan==='function'&&micCan();
const vcmdBtn=where=>!vcmdCan()?'':'<button type="button" class="iconbtn plain vcmic" id="vc_mic_'+where+'" aria-label="'+esc(t(where==='gym'?'vcmd.gymMic':'vcmd.sportMic'))+'" onclick="vcmdListen(\''+where+'\')">'+icon('mic',22)+'</button>';
const vcmdSpeak=()=>typeof sayLang==='function'?sayLang():LANGUAGE()==='uk'?'uk':'en';

/* ---------- the sheet ---------- */
function vcmdHtml(){
  const v=VCMD, gym=v.where==='gym', hear=v.on==='wait'||v.on==='hear'||v.on==='work';
  const st=hear?uiWaitIn(t(v.on==='wait'?'say.starting':v.on==='hear'?'say.listening':'say.working')):
    '<p class="vcsay">'+(v.said?'<span class="sm muted">'+esc(t('vcmd.heard',{text:v.said}))+'</span>':'')+
      '<b class="'+(v.ok?'vcok':'vcno')+'">'+(v.ok?icon('check',18):'')+esc(v.msg||'')+'</b></p>';
  return'<div class="vcs k-stack" id="vc_sheet" data-on="'+v.on+'"><h3>'+esc(t(gym?'vcmd.gymT':'vcmd.sportT'))+'</h3>'+
    /* the answer stands under the title: a toast that comes with it (a new best) covers only the quiet wave */
    (hear?'':'<div class="vcst" role="status">'+st+'</div>')+
    '<div class="syhear small'+(v.on==='hear'?' on':'')+'">'+micBars()+'</div>'+
    (hear?'<div class="vcst" role="status">'+st+'</div>':'')+
    (v.ok?'':'<p class="tiny muted">'+esc(t(gym?'vcmd.gymEx':'vcmd.sportEx'))+'</p>')+
    (hear?uiBtn(t('vcmd.stop'),'vcmdStop()','',' id="vc_stop"'):v.ok?'':uiStack(uiBtn(t('vcmd.again'),"vcmdListen('"+v.where+"')",'primary',' id="vc_again"')))+'</div>';
}
function vcmdPaint(){
  if(!VCMD)return;
  const b=$('#vc_sheet');
  if(b)b.outerHTML=tr(vcmdHtml());else sheet(vcmdHtml());
  micRun();
}
/* The sentence is over now (a pause ends it by itself). */
function vcmdStop(){if(MIC&&VCMD&&VCMD.on==='hear')micEnd();else{micStop();VCMD=null;closeSheet()}}
function vcmdEnd(msg,ok,said){
  const v=VCMD; if(!v)return;
  v.on=ok?'done':'err';v.msg=msg;v.ok=!!ok;v.said=said||'';vcmdPaint();
  if(ok){haptic('success');setTimeout(function(){if(VCMD===v&&$('#vc_sheet')){VCMD=null;closeSheet()}},1400)}
  else haptic('bad');
}

/* ---------- listening ---------- */
function vcmdListen(where){
  micStop();
  const no=!signedIn()?t('say.errSign'):aiAllOff()?t('say.aiConsent'):navigator.onLine===false?t('say.errNet'):'';
  VCMD={where:where,on:'wait'};
  if(no){vcmdEnd(no,false);return}
  /* the same question as food by voice, once: a yes there is a yes here */
  if(!aiFeatOn('voice')){VCMD=null;sayAsk('voice',function(){vcmdListen(where)});return}
  const me=VCMD, lang=vcmdSpeak(), mine=function(fn){return function(a,b){if(VCMD===me)fn(a,b)}};
  vcmdPaint();
  micStart({
    live:mine(function(){me.on='hear';vcmdPaint()}),
    level:mine(function(v){micLevel(v)}),
    done:mine(function(rec){if(rec)vcmdSend(me,rec,lang);else vcmdEnd(t('say.errQuiet'),false)}),
    fail:mine(function(k){vcmdEnd(t(k),false)})
  });
}
async function vcmdSend(me,rec,lang){
  me.on='work';vcmdPaint();
  if(typeof SAYUP!=='undefined'&&SAYUP){await SAYUP;SAYUP=null}
  const r=await voiceSend(rec,lang,{kind:me.where});
  if(VCMD!==me)return;
  if(r.off){vcmdEnd(voiceWhy(r),false);return}
  const said=String(r.text||'').replace(/[.\s]+$/,'');
  if(!said){vcmdEnd(t('say.errQuiet'),false);return}
  const x=me.where==='gym'?vcmdGymDo(said,lang):vcmdSportDo(said,lang);
  if(x.quiet){VCMD=null;return}
  vcmdEnd(x.msg,x.ok,said);
  if(x.ok&&x.say&&typeof voiceSay==='function')voiceSay(x.say,{prio:3,kind:'vcmd'});
}

/* ---------- the gym ---------- */
/* The set the lifter is at: the first one not ticked, in the order of the workout. */
function vcmdGymAt(){
  const d=ST.draft; if(!d)return null;
  for(let ei=0;ei<d.entries.length;ei++){const si=d.entries[ei].sets.findIndex(s=>!s.done);if(si>=0)return{ei:ei,si:si}}
  return null;
}
const vcmdKg=n=>fmtNum(n);
function vcmdGymDo(said,lang){
  const d=ST.draft; if(!d)return{ok:false,msg:t('vcmd.noWorkout')};
  let at=vcmdGymAt();
  const en0=at?d.entries[at.ei]:null, g0=en0?setGuess(en0,at.si):null;
  const ref=g0&&g0.w!==''&&g0.reps!==''?{w:+wShow(g0.w,en0.exId),reps:+g0.reps}:null;
  const r=vcmdGym(said,lang,{track:en0?exTrack(exById(en0.exId)):'',ref:ref});
  if(!r)return{ok:false,msg:t('vcmd.notGym')};
  if(r.cmd==='undo'){
    const l=VCMDLAST, ei=l?d.entries.indexOf(l.en):-1, si=ei>=0?l.en.sets.indexOf(l.s):-1;
    if(si<0||!l.s.done)return{ok:false,msg:t('vcmd.nothingUndo')};
    VCMDLAST=null;doneSet(ei,si);return{ok:true,msg:t('vcmd.undone'),say:t('vcmd.undone')};
  }
  /* every set ticked: a new one after the last set ticked, as «+ підхід» would add it */
  if(r.cmd==='addSet'||!at){
    const ei=at&&r.cmd==='addSet'?at.ei:vcmdLastEi(d);
    if(ei<0)return{ok:false,msg:t('vcmd.noWorkout')};
    addSet(ei);
    if(r.cmd==='addSet')return{ok:true,msg:t('vcmd.added'),say:t('vcmd.added')};
    at={ei:ei,si:d.entries[ei].sets.length-1};
  }
  const en=d.entries[at.ei], s=en.sets[at.si], tk=exTrack(exById(en.exId));
  if(tk!=='wr'&&tk!=='reps')return{ok:false,msg:t('vcmd.byHand')};
  if(r.w!=null&&tk==='wr')setVal(at.ei,at.si,'w',String(r.w));
  if(r.reps!=null)setVal(at.ei,at.si,'reps',String(r.reps));
  if(r.rir!=null){s.rir=r.rir;s.fail=r.rir===0}
  if(!s.done)doneSet(at.ei,at.si);
  /* the tick asked something of its own (one dumbbell or both): that question is on the screen now, not ours */
  if(!s.done)return $('#vc_sheet')?{ok:false,msg:t('vcmd.notGym')}:{quiet:true};
  VCMDLAST={en:en,s:s};
  save();render();
  const w=tk==='wr'&&s.w!==''?vcmdKg(wShow(s.w,en.exId)):'', n=+s.reps;
  const fig=(w?t('vcmd.figWR',{w:w,n:n}):t('vcmd.figR',{n:n}))+(s.rir!==''&&s.rir!=null?' · '+t('vcmd.figRir',{n:s.rir}):'');
  return{ok:true,msg:t('vcmd.logged',{what:fig}),say:w?t('vcmd.saidWR',{w:w,n:n}):t('vcmd.saidR',{n:n})};
}
function vcmdLastEi(d){let ei=-1;d.entries.forEach((en,i)=>{if(en.sets.some(s=>s.done))ei=i});return ei<0&&d.entries.length?d.entries.length-1:ei}

/* ---------- a sport while it records ---------- */
function vcmdSportDo(said,lang){
  const r=smoRun(), x=vcmdSport(said,lang);
  if(!r||!r.c||r.t1)return{ok:false,msg:t('vcmd.noRun')};
  if(!x)return{ok:false,msg:t('vcmd.notSport')};
  const plan=typeof plrNow==='function'?plrNow():null;
  switch(x.cmd){
    case'pause':if(r.tp)return{ok:true,msg:t('vcmd.already')};cardioTurn();return{ok:true,msg:t('vcmd.paused'),say:t('voice.pause')};
    case'go':if(!r.tp)return{ok:true,msg:t('vcmd.goingOn')};cardioTurn();return{ok:true,msg:t('vcmd.resumed'),say:t('voice.resume')};
    case'lap':if(plan&&!plan.pos.end){plrStep(1);return{ok:true,msg:t('vcmd.next'),say:t('vcmd.next')}}
      {const n=(r.c.laps||[]).length;pltLap();const r2=smoRun();
        return r2&&r2.c&&(r2.c.laps||[]).length>n?{ok:true,msg:t('vcmd.lap'),say:t('vcmd.lap')}:{ok:false,msg:t('vcmd.lapNo')}}
    case'next':case'prev':if(!plan||plan.pos.end)return{ok:false,msg:t('vcmd.noSteps')};
      plrStep(x.cmd==='next'?1:-1);return{ok:true,msg:t(x.cmd==='next'?'vcmd.next':'vcmd.prev'),say:t(x.cmd==='next'?'vcmd.next':'vcmd.prev')};
    case'status':{const s=vcmdStatus(r);return{ok:true,msg:s,say:s}}
    case'finish':
      /* Finish ends the recording: it is asked on the screen, and the ride stands still meanwhile, so nothing is lost */
      if(!r.tp)cardioTurn();
      setTimeout(vcmdFinishAsk,0);
      return{ok:true,msg:t('vcmd.paused')};
  }
  return{ok:false,msg:t('vcmd.notSport')};
}
function vcmdStatus(r){
  const sec=Math.max(0,Math.floor(((r.tp||Date.now())-r.t0)/1000)), m=pltSrc(r,null).live.m||0;
  const time=t('voice.time',{d:voiceDur(Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60)});
  return m>=100?t('voice.splitRideOnly',{n:Math.round(m/100)/10})+' '+time:time;
}
function vcmdFinishAsk(){
  VCMD=null;
  sheet('<div class="vcs k-stack" id="vc_fin"><h3>'+esc(t('vcmd.finishQ'))+'</h3><p class="sm muted">'+esc(t('vcmd.finishB'))+'</p>'+
    uiStack(uiBtn(t('cardio.finish'),'closeSheet();smoStopNow()','primary',' id="vc_finyes"'),uiBtn(t('vcmd.keep'),'vcmdKeep()','ghost',' id="vc_finno"'))+'</div>');
}
function vcmdKeep(){closeSheet();const r=smoRun();if(r&&r.tp&&!r.t1)cardioTurn()}
