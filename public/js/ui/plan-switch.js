/* OVERHUMAN — switching to another programme asks first, when it has to.

   Every way a programme is switched on comes through planSwitch(): Continue
   on a plan in the list, a programme from the library, one built by hand,
   one brought over from another app, a plan started over. Switching used to
   be silent: the block that was on simply stopped being on, mid-climb, and
   nothing said so.

   What it asks depends on the plan that is on (domain/plan-status.js,
   planLeaveCheck):
     a workout is open   finish or discard it first — always, whatever is on
     'free'              nothing to lose (no plan, a plan with no block, a
                         finished block, a block never trained): just go
     'stop'              the block would be left unfinished — the facts, and
                         three ways on: stay, one workout off plan, stop
     'finish'            only its last week or deload is left — the same, but
                         the block is closed as finished instead

   "One workout off plan" is the answer to the commonest reason for switching
   that is not one: a different gym this week, a day borrowed from another
   programme. It is a workout in the history that belongs to no plan, so the
   block neither stops nor moves on; the week's volume still counts it
   (domain/coach.js reads every session of the week).

   One sheet, its content replaced step by step — never a popup over a popup. */

let PSW=null;   // {go, off, cur} while the question is open

/* o.go()   does the switch; called once the lifter chose to.
   o.off    {name, days:[{name,n}], begin(i)} — what one workout off plan
            would be taken from, or null when there is nothing to take. */
function planSwitch(o){
  if(ST.draft){planDraftFirst();return}
  const cur=ST.mesos.find(m=>m.active), c=planLeaveCheck(cur);
  if(c.kind==='free'){PSW=null;o.go();return}
  PSW={go:o.go,off:o.off||null,cur:cur.id};
  planSwitchSheet();
}
/* A workout is open: it belongs to the plan that is on. */
function planDraftFirst(){
  sheet('<h3>'+esc(t('plans.draftQ'))+'</h3><p class="muted sm">'+esc(t('plans.draftBody'))+'</p>'+
    '<button class="btn block primary" id="pswdraft" style="margin-top:14px" onclick="closeSheet();openLog()">'+esc(t('plans.draftOpen'))+'</button>');
}
function planSwitchSheet(){
  const cur=PSW&&ST.mesos.find(m=>m.id===PSW.cur), c=planLeaveCheck(cur);
  if(!cur||c.kind==='free'){closeSheet();return}
  const fin=c.kind==='finish';
  const fact=(label,value)=>'<div class="pswfact"><dt class="tiny muted">'+esc(label)+'</dt><dd class="sm">'+esc(value)+'</dd></div>';
  const facts=fin?
    fact(t('plans.leftL'),c.left==='deload'?t('plans.leftDeload'):t('plans.leftLast',{done:c.day,days:c.days}))+
    fact(t('plans.finL'),t('plans.finV'))+fact(t('plans.mindL'),t('plans.mindV')):
    fact(t('plans.whereL'),t('plans.whereV',{w:c.week,of:c.weeks,done:c.day,days:c.days}))+
    fact(t('plans.loseL'),t('plans.loseV'))+fact(t('plans.keepL'),t('plans.keepV'));
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(fin?t('plans.finTitle',{name:cur.name}):t('plans.stopTitle',{name:cur.name}))+'</h3>'+
    '<div class="pswbody">'+
      (PSW.off?'<p class="muted sm" id="pswlead">'+esc(t('plans.oneOffLead'))+'</p>':'')+
      '<dl class="pswfacts" id="pswfacts" data-kind="'+c.kind+'">'+facts+'</dl>'+
    '</div>'+
    /* The three ways on stand on the sheet's bottom edge whatever the phone:
       on a short screen the facts scroll under them, the choice never does. */
    '<div class="pswacts" id="pswacts">'+
      '<button class="btn block primary" id="pswstay" onclick="planSwitchStay()">'+esc(t('plans.stay'))+'</button>'+
      (PSW.off?'<button class="btn block" id="pswoff" onclick="planOffSheet()">'+esc(t('plans.oneOff'))+'</button>':'')+
      '<button class="btn block ghost'+(fin?'':' danger')+'" id="pswgo" onclick="planSwitchGo()">'+
        esc(fin?t('plans.finGo'):t('plans.stopGo'))+'</button>'+
    '</div>');
}
function planSwitchStay(){PSW=null;closeSheet()}
function planSwitchGo(){
  const o=PSW, cur=o&&ST.mesos.find(m=>m.id===o.cur); PSW=null;
  if(!o||!cur){closeSheet();return}
  const c=planLeaveCheck(cur);
  closeSheet();
  /* Closed as finished before the other one goes on; a block left unfinished
     is marked by the switch itself (meso.js, activateMeso). */
  if(c.kind==='finish')planFinishEarly(cur);
  o.go();
  if(c.kind==='finish')toast(t('plans.finToast',{name:cur.name}),{kind:'event'});
  else if(c.kind==='stop')toast(t('plans.stoppedToast',{name:cur.name,w:c.week}),{kind:'info',sub:t('plans.stoppedToastSub')});
}

/* ---------- one workout off plan ---------- */
/* What an off-plan workout can be taken from: a plan the lifter has… */
function planOffOf(m){
  if(!m||!m.days.some(d=>d.slots.length))return null;
  /* The week the plan stands in, never its deload: a borrowed day is a
     working day. */
  const w=Math.min(mesoWeek(m),m.weeks);
  return{name:m.name,days:m.days.map(d=>({name:dayBare(d.name),n:d.slots.length})),
    begin:function(i){beginDay(m,i,w,true)}};
}
/* …or days not made into a plan yet (a library programme, the builder, an
   import, on the "how to run it" screen): a plan built for the workout alone
   and never stored. */
function planOffOfDays(name,days){
  const live=(days||[]).filter(d=>d&&d.slots&&d.slots.length);
  if(!live.length)return null;
  const tmp=newMeso({name:String(name||'').trim(),days:live});
  return{name:tmp.name,days:tmp.days.map(d=>({name:dayBare(d.name),n:d.slots.length})),
    begin:function(i){beginDay(tmp,i,1,true)}};
}
function planOffSheet(){
  const off=PSW&&PSW.off; if(!off){closeSheet();return}
  sheet('<h3>'+esc(t('plans.oneOff'))+'</h3>'+
    '<p class="muted sm">'+esc(t('plans.offLead',{name:off.name}))+'</p>'+
    '<div class="menu emenu" id="pswdays">'+off.days.map((d,i)=>d.n?
      '<button data-day="'+i+'" onclick="planOffBegin('+i+')"><span class="grow">'+esc(d.name)+'<small>'+esc(t('plans.offDaySub',{n:d.n}))+'</small></span></button>':'').join('')+
    '</div>');
}
function planOffBegin(i){
  const off=PSW&&PSW.off; PSW=null;
  closeSheet();
  if(off)off.begin(i);
}
