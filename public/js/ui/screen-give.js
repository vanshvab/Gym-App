/* OVERHUMAN — the owner gives a plan (worker/give.js; the panel around it: ui/screen-admin.js).

   Ivan, 28 Dec: «Я ще в адмінпанелі хочу мати можливість надавати безкоштовний або там на кілька місяців або лайфтайм
   доступ до певним людям за поштою чи за пошуком … обрати період і надавати Pro або Max».

   Three steps: adminGive (whom it is given to now, and the search), adminGiveTo {id} (plan, time, a note; the same page
   changes, extends and takes back), and a sheet that says it all once more before anything is done. The same page opens
   from a person's card.

   As everywhere in the panel, nothing is kept on the phone: what is being chosen lives in GIVEN_ for this page's life,
   the typed note with it. An address with no account is held there too, never in the screen's params. */
let GIVEN_={};                 // person id (or 'mail') → {tier, per, date, note} as chosen
let GIVEMAIL='';               // the address a gift is being left for
const GIVE_MONTHS=[1,3,6,12], GIVE_MAIL=/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/;
const giveN=tier=>tier==='pro'?'Pro':'Max';        // brand names, the same in every language
const giveId=x=>String(x||'').replace(/[^\w-]/g,'');

/* What a person has now, in one line. p: the card's plan (worker/give.js planOfPerson). */
function giveNow(p){
  if(!p)return'';
  const plan=p.tier==='max'?'Max':p.source==='grant'&&p.gift?giveN(p.gift.tier):'Pro', d={plan:plan,date:p.until?proDay(p.until):''};
  if(p.status==='open')return t('give.nowOpen');
  if(!p.pro)return t('give.nowFree');
  if(p.source==='paid')return t(p.renews?'give.nowRenews':'give.nowPays',d);
  if(p.source==='grant'||p.source==='friend')return t(p.until?'give.nowGift':p.gift||p.source==='friend'?'give.nowGood':'give.nowHas',d);
  return t(p.until?'give.nowTime':'give.nowHas',d);
}
const giveWhen=u=>u==null?t('give.always'):t('give.toDay',{date:proDay(u)});

/* ---------- 1 · whom it is given to ---------- */
function viewAdminGive(){
  const d=admData('pro/given');
  const find=stGroup('',[uiRow({label:t('give.find'),sub:t('give.findSub'),pic:uiPic('search'),chev:1,onclick:"openSearch('adminGive')"})],t('give.lead'));
  let list;
  if(!d)list=admWait('pro/given');
  else list=uiStack(
    d.rows.length?uiList(d.rows.map(r=>uiRow({raw:1,label:esc(r.name),sub:esc('@'+r.handle+' · '+giveWhen(r.until)),value:giveN(r.tier),chev:1,
      onclick:"giveOpen('"+giveId(r.id)+"')"})),t('give.who')):'<p class="sm muted">'+esc(t('give.none'))+'</p>',
    d.waits&&d.waits.length?uiList(d.waits.map(w=>uiRow({raw:1,label:esc(w.note||t('give.waitName')),sub:esc(giveN(w.tier)+' · '+(w.months?t('give.months',{n:w.months}):giveWhen(w.until))),
      end:icon('trash',18),attr:'aria-label="'+uiAttr(t('give.back')+': '+(w.note||t('give.waitName')))+'"',onclick:"giveBackWait('"+giveId(w.id)+"')"})),t('give.waiting')):'');
  return uiScreen({title:t('give.title'),body:uiStack(find,list)});
}
searchDef('adminGive',{
  title:function(){return t('give.find')},
  placeholder:function(){return t('admin.search')},
  focus:true,
  body:function(){return''},
  live:function(q,show){
    q=String(q||'').trim();
    if(q.length<2){show('');return}
    const say=x=>'<p class="sm muted">'+esc(x)+'</p>';
    api('admin/people?q='+encodeURIComponent(q)).then(function(d){
      const rows=(d&&d.people)||[], g=ADMC['pro/given']&&ADMC['pro/given'].data, mail=GIVE_MAIL.test(q);
      if(rows.length)return show(uiList(rows.map(p=>uiRow({raw:1,label:esc(p.name||p.handle),sub:esc('@'+p.handle+' · '+t('admin.since',{d:admDay(p.created)})+' · '+admAgo(p.last_seen)),chev:1,
        onclick:"giveOpen('"+giveId(p.id)+"')"}))));
      if(mail&&g&&g.waits){GIVEMAIL=q.toLowerCase();return show(uiStack(say(t('give.noMailWait')),
        uiList([uiRow({label:t('give.leave'),sub:t('give.leaveSub'),pic:uiPic('clock'),chev:1,onclick:"giveOpen('mail')"})])))}
      show(say(t(mail?'give.noMail':'give.nobody')));
    }).catch(function(){show(say(t('admin.failed')))});
  }
});
/* A page opened anew starts from what is there now, not from what was chosen and left. */
function giveOpen(id){delete GIVEN_[id];go('adminGiveTo',{id:id})}

/* ---------- 2 · the plan and the time ---------- */
function giveSel(id,gift){
  return GIVEN_[id]||(GIVEN_[id]={tier:gift?gift.tier:'max',per:'',date:'',note:gift?gift.note:''});
}
/* The end of what is chosen: a moment, null for good, undefined while nothing is chosen. Months are counted from the end
   of the gift that runs, else from today, and the last day is a whole day. */
function giveEnd(s,gift){
  if(s.per==='good')return null;
  let d;
  if(s.per==='date'){if(!s.date)return undefined;const p=s.date.split('-');d=new Date(+p[0],+p[1]-1,+p[2])}
  else if(s.per)d=proAfter('month',gift&&gift.until>Date.now()?gift.until:Date.now(),+s.per);
  else return gift?gift.until:undefined;
  d.setHours(23,59,59,0);
  return d.getTime();
}
function giveMoved(s,gift){return gift?s.tier!==gift.tier||!!s.per&&giveEnd(s,gift)!==undefined&&giveEnd(s,gift)!==gift.until||s.note.trim()!==gift.note:giveEnd(s,gift)!==undefined}
/* The person behind the page: their card, or the address a gift is left for. */
function giveWho(id){
  if(id==='mail')return GIVEMAIL?{name:GIVEMAIL,plan:null}:null;
  const c=ADMC['people/'+id]; return c&&c.data||null;
}
function givePick(id,k,v){
  const c=giveWho(id), s=giveSel(id,c&&c.plan&&c.plan.gift); s[k]=v;
  if(k==='per'&&v==='date'&&!s.date)s.date=addDays(today(),30);
  haptic('tap');render();
}
function giveNote(id,el){
  const c=giveWho(id), g=c&&c.plan&&c.plan.gift, s=giveSel(id,g), b=$('#give_go'); s.note=el.value;
  if(b)b.classList.toggle('k-idle',!giveMoved(s,g));
}
function viewAdminGiveTo(p){
  admAccount();
  const id=giveId(p&&p.id), mail=id==='mail', c=mail?giveWho(id):admData('people/'+id);
  if(!c)return uiScreen({title:t('give.title'),body:mail?'<p class="sm muted">'+esc(t('give.nobody'))+'</p>':admWait('people/'+id)});
  const plan=c.plan, gift=plan&&plan.gift, s=giveSel(id,gift), end=giveEnd(s,gift), run=gift&&gift.until, A="'"+id+"'";
  const who=uiList([uiRow({raw:1,label:esc(c.name||c.handle),sub:mail?'':esc('@'+c.handle)}),plan?uiRow({label:t('give.now'),rawSub:1,sub:giveNow(plan)}):''].filter(Boolean));
  const tier='<div class="k-group"><div class="k-sec">'+esc(t('give.plan'))+'</div>'+
    uiSeg({id:'give_tier',label:t('give.plan'),cur:s.tier,act:"givePick("+A+",'tier',{v})",items:[['pro',giveN('pro')],['max',giveN('max')]]})+giveTierSay(s.tier)+'</div>';
  const free=plan&&plan.pro&&plan.until&&['tester','early','trial'].indexOf(plan.source)>=0;
  const mind=plan&&plan.source==='paid'?t('give.pays',{plan:giveN(plan.tier||'pro')}):free&&end&&end<plan.until?t('give.shorter',{date:proDay(plan.until)}):'';
  const per='<div class="k-group"><div class="k-sec">'+esc(t(run?'give.more':'give.long'))+'</div>'+
    uiChips(GIVE_MONTHS.map(n=>[String(n),t(run?'give.plus':'give.months',{n:n})]).concat([['date',t('give.own')],['good',t('give.good')]]),s.per||(gift&&gift.until==null?'good':''),'givePick.bind(null,'+A+",'per')")+
    (s.per==='date'?dtField('give_day',{kind:'date',value:s.date,min:addDays(today(),1),max:addDays(today(),3650),label:t('give.ownDay'),onpick:v=>givePick(id,'date',v)}):'')+
    (end===undefined?'':'<p class="st-foot" id="give_say" role="status">'+esc(mail&&+s.per?t('give.fromIn',{n:+s.per}):end===null?t('give.forGood'):t('give.untilDay',{date:proDay(end)}))+'</p>')+(mind?'<p class="st-foot" id="give_mind">'+esc(mind)+'</p>':'')+'</div>';
  return uiScreen({title:t(gift?'give.change':'give.title'),body:uiStack(who,tier,per,
      '<div class="k-group">'+uiField({id:'give_note',label:t('give.note'),place:t('give.notePh'),value:s.note,oninput:'giveNote('+A+',this)'})+'<p class="st-foot">'+esc(t('give.noteWho'))+'</p></div>',
      gift?uiList([stAct(t('give.back'),'giveBack('+A+')',true)]):''),
    bar:uiBtn(t('give.next'),'giveAsk('+A+')','primary grow'+(giveMoved(s,gift)?'':' k-idle'),' id="give_go"')});
}
function giveTierSay(){return'<p class="st-foot">'+esc(t('give.onePlan'))+'</p>'}

/* ---------- 3 · said once more, then done ---------- */
function giveAsk(id){
  const w=$('#dtw_give_day'); if(w&&!w.hidden)dtDone('give_day');      // the wheel still open: what stands on it is the day
  const c=giveWho(id), gift=c&&c.plan&&c.plan.gift, s=c&&giveSel(id,gift), end=s&&giveEnd(s,gift); if(!c||end===undefined)return;
  const when=id==='mail'&&+s.per?t('give.months',{n:+s.per}):giveWhen(end), pays=c.plan&&c.plan.source==='paid';
  sheet('<h3>'+esc(t(gift?'give.askChange':'give.ask'))+'</h3>'+uiStack(
    uiList([uiRow({raw:1,label:esc(t('give.person')),value:c.name||c.handle}),uiRow({label:t('give.plan'),value:giveN(s.tier)}),uiRow({label:t('give.time'),value:when})]),
    pays?'<p class="sm muted">'+esc(t('give.pays',{plan:giveN(c.plan.tier||'pro')}))+'</p>':'','<p class="sm danger" id="give_err" role="status" aria-live="polite"></p>',
    uiBtn(t(gift?'give.yesChange':'give.yes'),"giveDo(this,'"+id+"')",'primary',' id="give_yes"'),uiBtn(t('give.no'),'closeSheet()','ghost')));
}
/* The answer carries the list and the person's plan as they now are, so the next screen is drawn right at once. */
function giveTake(r,id){
  if(r.given)ADMC['pro/given']={at:Date.now(),data:r.given};
  const c=id&&ADMC['people/'+id]; if(c&&c.data&&r.plan)c.data=Object.assign({},c.data,{plan:r.plan});
  delete ADMC.access;delete GIVEN_[id];
}
const giveSay=e=>{const c=e&&(e.code||e.data&&e.data.error);return c==='admin.until'?t('give.errUntil'):c==='admin.mail'?t('give.errMail'):ADM_ERR[c]?ADM_ERR[c]():t('admin.failed')};
/* Back to where the person was found: their card, or the list (the search between is done with). */
function giveLeave(){closeSheet();NAV=NAV.filter(e=>!(e.screen==='search'&&(e.params||{}).id==='adminGive'));delete SEARCHQ.adminGive;navBack()}
async function giveDo(btn,id){
  const c=giveWho(id), gift=c&&c.plan&&c.plan.gift, s=c&&giveSel(id,gift), end=s&&giveEnd(s,gift), err=$('#give_err'); if(!c||end===undefined)return;
  const body=Object.assign({tier:s.tier,reason:s.note.trim()},id==='mail'?{email:GIVEMAIL}:{user_id:id},id==='mail'&&+s.per?{months:+s.per}:{until:end});
  if(err)err.textContent='';
  try{
    const r=await uiBusy(btn,()=>api('admin/pro/grant',{method:'POST',body:body}));
    giveTake(r,id);if(id==='mail')GIVEMAIL='';
    giveLeave();toast(t(r.waiting?'give.left':gift?'give.changed':'give.done'),{kind:'ok'});
  }catch(e){if(err)err.textContent=giveSay(e)}
}
function giveBack(id){
  const c=giveWho(id), g=c&&c.plan&&c.plan.gift; if(!g)return;
  confirmSheet(t('give.backAsk'),t('give.backSay',{plan:giveN(g.tier),name:c.name||c.handle}),t('give.back'),()=>giveBackDo({user_id:id},id));
}
function giveBackWait(w){confirmSheet(t('give.backAsk'),t('give.backWait'),t('give.back'),()=>giveBackDo({wait:w},null))}
async function giveBackDo(body,id){
  try{const r=await api('admin/pro/revoke',{method:'POST',body:body});giveTake(r,id);if(id)giveLeave();else renderBg();toast(t('give.backDone'),{kind:'ok'})}
  catch(e){toast(giveSay(e),{kind:'bad'})}
}
/* A line of the access log about a gift: "Max · until 28 March 2027" from the log's own 'max:2027-03-28'. */
function giveLogSay(note){
  const m=/^(pro|max):(good|(\d+)m|(\d{4}-\d{2}-\d{2}))$/.exec(note||'');
  return m?giveN(m[1])+' · '+(m[3]?t('give.months',{n:+m[3]}):m[4]?t('give.toDay',{date:proDay(m[4])}):t('give.always')):note||'';
}
