/* OVERHUMAN — the owner gives a plan (worker/give.js; the panel around it: ui/screen-admin.js).

   Ivan, 28 Dec: «Я ще в адмінпанелі хочу мати можливість надавати безкоштовний або там на кілька місяців або лайфтайм
   доступ до певним людям за поштою чи за пошуком … обрати період і надавати Pro або Max», then of its first look: «Має
   бути більш привабливий дизайн цієї сторінки … І періоди маю вибирати слайдером».

   Two screens. adminGive: the search and who has a gift now. adminGiveTo {id}: the plan's figure, the person, two cards, a
   slider of whole months whose last stop is for good, one button. A gift can be taken back, so it is given at one tap and
   the toast offers Undo; taking it away asks. While it is being chosen the page is not drawn again: giveDraw writes the
   words in their places, so the figures cross over and nothing jumps. The same page opens from a person's card.

   As everywhere in the panel, nothing is kept on the phone: what is being chosen lives in GIVEN_ for this page's life,
   the typed note with it. An address with no account is held there too, never in the screen's params. */
let GIVEN_={};                 // person id (or 'mail') → {tier, per, date, note} as chosen
let GIVEMAIL='';               // the address a gift is being left for
const GIVE_TOP=13, GIVE_MARKS=[1,3,6,12,GIVE_TOP], GIVE_SOON=14, GIVE_MAIL=/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/;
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
const givePill=tier=>'<span class="gv-pill" translate="no">'+giveN(tier)+'</span>';
/* What is left of a gift: whole months, and under two of them days. */
function giveLeft(u){
  if(u==null)return t('give.always');
  const d=Math.max(1,Math.ceil((u-Date.now())/864e5)), m=Math.round(d/30.44);
  return m>=2?t('give.leftM',{n:m}):t('give.leftD',{n:d});
}

/* ---------- 1 · who has it, and the search ---------- */
let GIVEQ='', GIVEHITS=null, GIVET=0;
function giveTile(r){
  const soon=r.until!=null&&r.until-Date.now()<GIVE_SOON*864e5, all=r.until==null?1:Math.max(.02,Math.min(1,(r.until-Date.now())/Math.max(r.until-r.since,1)));
  return'<button type="button" class="gv-tile'+(soon?' soon':'')+'" onclick="giveOpen(\''+giveId(r.id)+'\')">'+avaFor(r.handle,r.name)+
    '<span class="who"><b>'+usr(r.name)+'</b><small>@'+usr(r.handle)+'</small></span>'+givePill(r.tier)+
    '<span class="left">'+(r.until==null?'':'<i aria-hidden="true"><i style="width:'+Math.round(all*100)+'%"></i></i>')+'<em>'+esc(giveLeft(r.until))+'</em></span></button>';
}
/* Those that end within two weeks first, then by the day they end; the ones for good last. */
const giveSort=l=>l.slice().sort((a,b)=>(a.until==null?Infinity:a.until)-(b.until==null?Infinity:b.until)||0);
function giveHit(p){
  const g=((ADMC['pro/given']&&ADMC['pro/given'].data||{}).rows||[]).find(r=>r.id===p.id), x=p.plan, tier=x&&x.pro&&x.status!=='open'?x.tier||(g&&g.tier)||'pro':g&&g.tier;
  return'<button type="button" class="gv-tile" onclick="giveOpen(\''+giveId(p.id)+'\')">'+avaFor(p.handle,p.name)+
    '<span class="who"><b>'+usr(p.name||p.handle)+'</b><small>@'+usr(p.handle)+'</small></span>'+(tier?givePill(tier):'<span class="gv-free">'+esc(t('give.free'))+'</span>')+'</button>';
}
function giveFound(){
  const say=x=>'<p class="sm muted">'+esc(x)+'</p>', q=GIVEQ.trim(), d=admData('pro/given');
  if(q.length>=2){
    if(!GIVEHITS)return uiWait(t('admin.loading'));
    if(GIVEHITS.err)return say(t('admin.failed'));
    if(GIVEHITS.length)return GIVEHITS.map(giveHit).join('');
    const mail=GIVE_MAIL.test(q);
    if(mail&&d&&d.waits)return say(t('give.noMailWait'))+uiList([uiRow({label:t('give.leave'),sub:t('give.leaveSub'),pic:uiPic('clock'),chev:1,onclick:"giveMail()"})]);
    return say(t(mail?'give.noMail':'give.nobody'));
  }
  if(!d)return admWait('pro/given');
  return(d.rows.length?giveSort(d.rows).map(giveTile).join(''):say(t('give.none')))+
    (d.waits&&d.waits.length?uiList(d.waits.map(w=>uiRow({raw:1,label:esc(w.note||t('give.waitName')),sub:esc(giveN(w.tier)+' · '+(w.months?t('give.months',{n:w.months}):giveWhen(w.until))),
      end:icon('trash',18),attr:'aria-label="'+uiAttr(t('give.back')+': '+(w.note||t('give.waitName')))+'"',onclick:"giveBackWait('"+giveId(w.id)+"')"})),t('give.waiting')):'');
}
function viewAdminGive(){
  return'<div class="gv">'+uiScreen({title:t('give.title'),beside:uiInfo({label:t('give.about'),onclick:'giveAbout()'}),
    body:'<div class="gv-find">'+icon('search',20)+uiField({id:'give_q',type:'search',place:t('admin.search'),aria:t('admin.search'),value:GIVEQ,oninput:'giveType(this)'})+'</div><div class="gv-list" id="give_list">'+giveFound()+'</div>'})+'</div>';
}
/* The rows under the field change, the field itself is never drawn again while it is typed in. */
function giveType(el){
  GIVEQ=el.value;GIVEHITS=GIVEHITS&&GIVEQ.trim().length>=2?GIVEHITS:null;clearTimeout(GIVET);
  const q=GIVEQ.trim(), put=()=>{const b=$('#give_list');if(b)b.innerHTML=giveFound().replace(/[\u0001\u0002]/g,'')};
  put(); if(q.length<2)return;
  GIVET=setTimeout(()=>api('admin/people?plan=1&q='+encodeURIComponent(q)).then(d=>d&&d.people||[],()=>Object.assign([],{err:1})).then(r=>{if(GIVEQ.trim()===q){GIVEHITS=r;put()}}),250);
}
function giveAbout(){sheet('<h3>'+esc(t('give.title'))+'</h3><p>'+esc(t('give.lead'))+'</p><p>'+esc(t('give.onePlan'))+'</p>'+uiStack(uiBtn(t('give.ok'),'closeSheet()','primary')))}
function giveMail(){GIVEMAIL=GIVEQ.trim().toLowerCase();giveOpen('mail')}
/* A page opened anew starts from what is there now, not from what was chosen and left. */
function giveOpen(id){delete GIVEN_[id];go('adminGiveTo',{id:id})}

/* ---------- 2 · the plan and the time ---------- */
/* per: '1'…'12' months from today, 'good', 'date' (then date), or '' — the gift as it is, untouched. */
function giveSel(id,gift){
  return GIVEN_[id]||(GIVEN_[id]={tier:gift?gift.tier:'max',per:gift?'':'6',date:'',note:gift?gift.note:'',open:false});
}
/* The end of what is chosen: a moment, or null for good. The last day is a whole day. */
function giveEnd(s,gift){
  if(s.per==='good')return null;
  if(!s.per)return gift?gift.until:undefined;
  let d;
  if(s.per==='date'){const p=s.date.split('-');d=new Date(+p[0],+p[1]-1,+p[2])}else d=proAfter('month',Date.now(),+s.per);
  d.setHours(23,59,59,0);
  return d.getTime();
}
function giveMoved(s,gift){return !gift||s.tier!==gift.tier||!!s.per&&giveEnd(s,gift)!==gift.until||s.note.trim()!==gift.note}
/* The person behind the page: their card, or the address a gift is left for. */
function giveWho(id){
  if(id==='mail')return GIVEMAIL?{name:GIVEMAIL,plan:null}:null;
  const c=ADMC['people/'+id]; return c&&c.data||null;
}
/* Every word and place that depends on the choice, in one answer. */
function giveLook(id){
  const c=giveWho(id), plan=c.plan, gift=plan&&plan.gift, s=giveSel(id,gift), end=giveEnd(s,gift), n=+s.per, plan2=giveN(s.tier), mail=id==='mail';
  const at=n||(end==null?GIVE_TOP:Math.max(1,Math.min(12,Math.round((end-Date.now())/864e5/30.44))));
  const free=plan&&plan.pro&&plan.until&&['tester','early','trial'].indexOf(plan.source)>=0;
  return{c,s,gift,end,at,plan:plan2,
    big:end==null?t('give.good'):n?t('give.months',{n:n}):s.per==='date'?t('give.own'):giveLeft(end),
    day:end==null?t('give.till'):mail&&n?t('give.fromIn'):giveWhen(end),
    go:end==null?t('give.goGood',{plan:plan2}):n?t('give.goFor',{plan:plan2,n:n}):t('give.goDay',{plan:plan2,date:proDay(end)}),
    mind:plan&&plan.source==='paid'?t('give.pays',{plan:giveN(plan.tier||'pro')}):free&&end&&end<plan.until?t('give.shorter',{date:proDay(plan.until)}):'',
    moved:giveMoved(s,gift)};
}
const givePct=v=>Math.round((v-1)/(GIVE_TOP-1)*1000)/10, giveEdge=v=>'calc('+givePct(v)+'% + '+(12-givePct(v)*.24).toFixed(1)+'px)';
function giveDraw(id){
  const L=giveLook(id), box=$('#give_to'); if(!box)return;
  box.dataset.tier=L.s.tier;
  box.querySelectorAll('.gv-plan').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.tier===L.s.tier)));
  $('#give_big').textContent=L.big;$('#give_day_t').textContent=L.day;$('#give_dayb').setAttribute('aria-label',L.day+', '+t('give.own'));
  const r=$('#give_r');r.value=L.at;r.style.setProperty('--at',givePct(L.at)+'%');r.setAttribute('aria-valuetext',L.big+', '+L.day);
  box.querySelectorAll('.gv-marks i').forEach(b=>b.classList.toggle('on',+b.dataset.v===L.at));
  const m=$('#give_mind');m.textContent=L.mind;m.hidden=!L.mind;
  const g=$('#give_go');g.classList.toggle('k-idle',!L.moved);g.textContent=L.go;
}
function givePick(id,k,v){giveSel(id)[k]=v;haptic('tap');giveDraw(id)}
/* One tick for each stop passed, not for each move of the finger. */
function giveSlide(id,v){v=+v;const p=v>=GIVE_TOP?'good':String(v);if(giveSel(id).per!==p)givePick(id,'per',p)}
function giveNote(id,el){giveSel(id).note=el.value;giveDraw(id)}
function giveNoteOpen(id){giveSel(id).open=true;$('#give_noteb').hidden=true;$('#give_notef').hidden=false;$('#give_note').focus()}
/* A day of one's own, behind the date under the figure. */
function giveDate(id){
  const L=giveLook(id), v=L.end==null?addDays(today(),365):iso(new Date(L.end));
  sheet('<h3>'+esc(t('give.ownDay'))+'</h3>'+dtField('give_day',{kind:'date',value:v,min:addDays(today(),1),max:addDays(today(),3650),label:t('give.ownDay'),
    onpick:d=>{closeSheet();giveSel(id).date=d;givePick(id,'per','date')}}));
  dtOpen('give_day');
}
function viewAdminGiveTo(p){
  admAccount();
  const id=giveId(p&&p.id), mail=id==='mail', c=mail?giveWho(id):admData('people/'+id);
  if(!c)return uiScreen({title:t('give.title'),body:mail?'<p class="sm muted">'+esc(t('give.nobody'))+'</p>':admWait('people/'+id)});
  const L=giveLook(id), s=L.s, A="'"+id+"'", now=L.gift&&c.plan.source==='grant'?t('give.nowShort',{plan:giveN(L.gift.tier)}):c.plan?giveNow(c.plan):'';
  const card=(k,sub)=>'<button type="button" role="radio" class="gv-plan" data-tier="'+k+'" aria-checked="'+(s.tier===k)+'" onclick="givePick('+A+",'tier','"+k+'\')"><b translate="no">'+giveN(k)+'</b><small>'+esc(t(sub))+'</small></button>';
  return'<div class="gv gv-to" id="give_to" data-tier="'+s.tier+'">'+uiScreen({
    body:'<div class="gv-hero" aria-hidden="true"><span class="pro">'+proImg('have')+'</span><img class="max" src="/img/pro/plan-start.webp" alt=""></div>'+
      '<div class="gv-who">'+(mail?'<span class="k-ic">'+icon('mail',22)+'</span>':avaFor(c.handle,c.name))+'<div><h2>'+usr(c.name||c.handle)+'</h2><p>'+(mail?'':'@'+usr(c.handle))+(now?'<span>'+esc(now)+'</span>':'')+'</p></div></div>'+
      '<div class="gv-plans" role="radiogroup" aria-label="'+esc(t('give.plan'))+'">'+card('pro','give.proSub')+card('max','give.maxSub')+'</div>'+
      '<section class="gv-time" aria-label="'+esc(t('give.long'))+'"><b class="gv-big" id="give_big">'+esc(L.big)+'</b>'+
        '<button type="button" class="gv-day" id="give_dayb" aria-label="'+uiAttr(L.day+', '+t('give.own'))+'" onclick="giveDate('+A+')"><span id="give_day_t">'+esc(L.day)+'</span>'+icon('calendar',16)+'</button>'+
        '<div class="gv-tr"><input type="range" class="spw-r" id="give_r" data-nodraft min="1" max="'+GIVE_TOP+'" step="1" value="'+L.at+'" style="--at:'+givePct(L.at)+'%" aria-label="'+esc(t('give.long'))+'" aria-valuetext="'+esc(L.big+', '+L.day)+'" oninput="giveSlide('+A+',this.value)"></div>'+
        '<div class="gv-marks" aria-hidden="true">'+GIVE_MARKS.map(v=>'<i data-v="'+v+'"'+(v===L.at?' class="on"':'')+' style="left:'+giveEdge(v)+'">'+(v===GIVE_TOP?'∞':v)+'</i>').join('')+'</div>'+
        '<p class="gv-mind" id="give_mind"'+(L.mind?'':' hidden')+'>'+esc(L.mind)+'</p></section>'+
      '<div class="gv-more"><button type="button" class="gv-row" id="give_noteb"'+(s.open?' hidden':'')+' onclick="giveNoteOpen('+A+')">'+icon('edit',18)+'<span>'+esc(s.note||t('give.note'))+'</span></button>'+
        '<div id="give_notef"'+(s.open?'':' hidden')+'>'+uiField({id:'give_note',aria:t('give.note'),place:t('give.notePh'),value:s.note,oninput:'giveNote('+A+',this)'})+'<p class="gv-mind">'+esc(t('give.noteWho'))+'</p></div>'+
        (L.gift?'<button type="button" class="gv-row bad" onclick="giveBack('+A+')">'+icon('trash',18)+'<span>'+esc(t('give.back'))+'</span></button>':'')+'</div>',
    bar:uiBtn(L.go,'giveDo(this,'+A+')','primary grow'+(L.moved?'':' k-idle'),' id="give_go"')})+'</div>';
}

/* ---------- 3 · given, and taken back ---------- */
/* The answer carries the list and the person's plan as they now are, so the next screen is drawn right at once. */
function giveTake(r,id){
  if(r.given)ADMC['pro/given']={at:Date.now(),data:r.given};
  const c=id&&ADMC['people/'+id]; if(c&&c.data&&r.plan)c.data=Object.assign({},c.data,{plan:r.plan});
  delete ADMC.access;delete GIVEN_[id];
}
const giveSay=e=>{const c=e&&(e.code||e.data&&e.data.error);return c==='admin.until'?t('give.errUntil'):c==='admin.mail'?t('give.errMail'):ADM_ERR[c]?ADM_ERR[c]():t('admin.failed')};
/* Back to where the person was found: their card, or the list with the search done with. */
function giveLeave(){closeSheet();GIVEQ='';GIVEHITS=null;navBack()}
async function giveDo(btn,id){
  const L=giveWho(id)&&giveLook(id); if(!L||L.end===undefined)return;
  const s=L.s, was=L.gift, name=L.c.name||L.c.handle, mail=id==='mail';
  const body=Object.assign({tier:s.tier,reason:s.note.trim()},mail?{email:GIVEMAIL}:{user_id:id},mail&&+s.per?{months:+s.per}:{until:L.end});
  try{
    const r=await uiBusy(btn,()=>api('admin/pro/grant',{method:'POST',body:body}));
    giveTake(r,id);if(mail)GIVEMAIL='';giveLeave();
    toast(r.waiting?t('give.left'):t(L.end==null?'give.doneGood':'give.doneDay',{name:name,plan:L.plan,date:L.end==null?'':proDay(L.end)}),
      r.waiting?{kind:'ok'}:{kind:'ok',action:{label:t('give.undo'),fn:()=>giveUndo(id,was)}});
  }catch(e){toast(giveSay(e),{kind:'bad'})}
}
/* As it was: the gift of before, or none. */
async function giveUndo(id,was){
  const old=was&&(was.until==null||was.until>Date.now());
  try{const r=await api('admin/pro/'+(old?'grant':'revoke'),{method:'POST',body:old?{user_id:id,tier:was.tier,until:was.until,reason:was.note}:{user_id:id}});giveTake(r,id);renderBg();toast(t('give.undone'),{kind:'ok'})}
  catch(e){toast(giveSay(e),{kind:'bad'})}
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
