/* OVERHUMAN — coach accounts in the app (worker/coaching.js, docs/team/specs/coach-accounts.md, the pictures approved
   on 28 Dec: coach-screens-2026-12-28/1-athletes, 2-athlete, 3-feedback, 4-my-coach v2; nutri-screens-2026-12-28/1, 2).

   Two sides of one link. The athlete: Coaching (the coaches, Add a coach) and My coach (seven switches, photos one by
   one, what is never seen, the coach's views, End). The coach: Athletes (the week at a glance), one athlete (the new
   workout, the week by day, 1RM over eight weeks, sets per muscle, calories and protein, weight) and one workout with the
   answer (a word per exercise, three levels, a general word). A nutritionist is a coach an athlete opened Nutrition and
   Weight to: the same screens show those cards first when Training is not open.

   Nothing of another person is kept: what the server answers lives in CG while the screens are open and is never put in
   the state, a draft or the address. The server decides who sees what (coachGate); these screens only draw its answers. */
let CG={me:null,links:null,athletes:null,one:{},sess:{},log:{},peek:null,inv:null,grade:{},ask:{}};
const CG_CATS=['training','progress','nutrition','body','supps','recovery','city'];
const CG_ICON={training:'barbell',progress:'trendUp',nutrition:'food',body:'weight',supps:'pill',recovery:'sleep',city:'pin'};
const CG_CONSENT_V=1, CG_TERMS_V=1;
const CG_ERR={'coach.limit':'coaching.limit','coach.coaches':'coaching.coaches','coach.linked':'coaching.linked','coach.age':'coaching.age'};
const cgErr=e=>e&&CG_ERR[e.code]?t(CG_ERR[e.code]):e&&e.code==='offline'?t('coaching.offline'):(e&&e.message)||t('coaching.offline');

/* ---------- loading: each answer once per visit, redrawn with renderBg after the await ---------- */
function cgAsk(key,path,put){
  if(CG.ask[key])return;
  CG.ask[key]=true;
  api(path).then(put,function(e){put({error:cgErr(e),code:e&&e.code})}).finally(function(){CG.ask[key]=false;renderBg()});
}
const cgWk=()=>weekStart(today());
function cgMe(){if(!CG.me)cgAsk('me','coach/me',function(r){CG.me=r});return CG.me}
function cgLinks(){if(!CG.links)cgAsk('links','coach/links',function(r){CG.links=r});return CG.links}
function cgAthletes(){if(!CG.athletes)cgAsk('ath','coach/athletes?wk='+cgWk()+'&today='+today(),function(r){CG.athletes=r});return CG.athletes}
function cgOne(id){
  if(!CG.one[id])cgAsk('one'+id,'coach/athletes/'+encodeURIComponent(id)+'/summary?wk='+cgWk()+'&today='+today(),function(r){
    CG.one[id]=r;
    /* weight sits behind its own category and its own range: four weeks to today */
    if(r&&r.grants&&r.grants.body)cgAsk('body'+id,'coach/athletes/'+encodeURIComponent(id)+'/body?from='+addDays(today(),-27)+'&to='+today(),function(b){CG.one[id]=Object.assign({},CG.one[id],{body:b})});
  });
  return CG.one[id];
}
function cgSess(id,sid){const k=id+'/'+sid;if(!CG.sess[k])cgAsk('s'+k,'coach/athletes/'+encodeURIComponent(id)+'/sessions/'+encodeURIComponent(sid),function(r){CG.sess[k]=r});return CG.sess[k]}
function cgLogOf(id){if(!CG.log[id])cgAsk('log'+id,'coach/links/'+encodeURIComponent(id)+'/log',function(r){CG.log[id]=r});return CG.log[id]}
function cgFresh(){CG={me:null,links:null,athletes:null,one:{},sess:{},log:{},peek:null,inv:CG.inv,grade:CG.grade,ask:{}}}

const cgP=(x,cls)=>'<p class="cg-p'+(cls?' '+cls:'')+'">'+esc(x)+'</p>';
const cgWait=title=>uiScreen({title:title,body:uiWait(title)});
const cgFail=(title,r)=>uiScreen({title:title,body:uiStack(cgP(r.error,'dim'),uiBtn(t('food.retry'),'cgFresh();render()'))});
const cgWho=w=>w&&(w.name||w.handle)||'—';
const cgAva=w=>avaFor(w&&w.handle,cgWho(w),0,'cl-ava');
const cgDay=d=>fmtDate(d,{weekday:'short'}).replace(/\.$/,'');
const cgDate=d=>fmtDate(d,{day:'numeric',month:'short'}).replace(/\.(?=,|$)/g,'');
const cgWhen=ms=>ms?cgDate(new Date(ms).toISOString().slice(0,10)):'—';
const cgKg=v=>fmtNum(v,{maximumFractionDigits:1});

/* ---------- the entry: one row in Settings, under the person ---------- */
function coachingRow(){
  const l=signedIn()?CG.links:null, n=l&&l.coaches?l.coaches.length:0;
  return stRow({ic:'crew',label:t('coaching.row'),value:n?t('coaching.rowSubN',{n:n}):'',onclick:"go('coaching')",attr:'id="p_coaching"'});
}

/* The athlete's Coaching: the coaches, Add a coach; and for a coach, the athletes and the role. */
function viewCoaching(){
  const T=t('coaching.hubT');
  if(!signedIn())return uiScreen({title:T,body:uiStack(cgP(t('coaching.signIn')),uiBtn(t('crew.signIn'),'authSheet()','primary'))});
  const me=cgMe(), l=cgLinks();
  if(!me||!l)return cgWait(T);
  if(me.error)return cgFail(T,me);
  if(l.error)return cgFail(T,l);
  const coaches=(l.coaches||[]).map(function(c){
    return uiRow({raw:true,pic:cgAva(c.who),label:usr(cgWho(c.who)),sub:esc(t('coaching.since',{date:cgWhen(c.since)})),onclick:"go('coachLink',{id:'"+esc(c.link)+"'})",chev:true});
  });
  const full=(l.coaches||[]).length>=(me.coachesMax||3);
  const add=full?'':uiRow({raw:true,pic:uiPic('userPlus'),label:esc(t('coaching.add')),sub:esc(t('coaching.addSub')),onclick:"go('coachAdd')",chev:true});
  const coach=me.role
    ?uiList([uiRow({raw:true,pic:uiPic('crew'),label:esc(t('coaching.athletesRow')),value:esc(String(me.athletes||0)),onclick:"go('coachAthletes')",chev:true}),
        uiRow({raw:true,pic:uiPic('share'),label:esc(t('coaching.inviteT')),onclick:"go('coachInvite')",chev:true}),
        uiRow({raw:true,label:esc(t('coaching.roleOff')),onclick:'cgRoleOff()'})])
    :me.adult?uiList([uiRow({raw:true,pic:uiPic('barbell'),label:esc(t('coaching.roleOn')),sub:esc(t('coaching.roleOnSub')),onclick:"go('coachTerms')",chev:true})]):'';
  return uiScreen({title:T,body:uiBlocks([
    uiStack(uiList(coaches.concat(add?[add]:[]),t('coaching.myCoaches')),full?cgP(t('coaching.coaches'),'dim'):''),
    coach])});
}

/* ---------- Add a coach: the link or the code, who it is, Accept ---------- */
function cgToken(s){const m=String(s||'').match(/[0-9a-f]{32}/i);return m?m[0].toLowerCase():''}
function viewCoachAdd(){
  const p=CG.peek, T=t('coaching.addT');
  const field=uiField({id:'cg_tok',label:t('coaching.addField'),place:t('coaching.addPh'),value:p&&p.raw||''});
  let found='';
  if(p&&p.who)found=uiStack(uiList([uiRow({raw:true,pic:cgAva(p.who),label:usr(cgWho(p.who)),sub:esc(t('coaching.addWho',{name:cgWho(p.who)}))})]),
    p.bio?cgP(p.bio):'',cgP(t('coaching.addLead'),'dim'));
  else if(p&&p.none)found=cgP(t('coaching.addNone'),'dim');
  return uiScreen({title:T,body:uiStack('<div class="k-stack" id="cg_add">'+field+'</div>',found),
    bar:p&&p.who?uiBtn(t('coaching.addAccept'),'cgAccept(this)','primary grow'):uiBtn(t('coaching.addFind'),'cgPeek(this)','primary grow')});
}
async function cgPeek(btn){
  const f=document.getElementById('cg_tok'), raw=(f&&f.value||CG.peek&&CG.peek.raw||'').trim(), tok=cgToken(raw);
  if(!tok){CG.peek={raw:raw,none:true};render();return}
  try{const ask=()=>api('coach/invite/peek?token='+tok), r=await(btn?uiBusy(btn,ask):ask());CG.peek=Object.assign({raw:raw,tok:tok},r.as==='coach'?r:{none:true})}
  catch(e){CG.peek={raw:raw,none:true}}
  renderBg();
}
async function cgAccept(btn){
  const p=CG.peek; if(!p||!p.tok)return;
  try{
    const r=await uiBusy(btn,()=>api('coach/invite/accept',{method:'POST',body:{token:p.tok}}));
    CG.peek=null;CG.links=null;CG.me=null;haptic('success');
    if(NAV.length&&NAV[NAV.length-1].screen==='coachAdd')NAV.pop();
    go('coachLink',{id:r.link});
  }catch(e){toast(cgErr(e),{kind:'bad'})}
}

/* Opened from a coach's link (?coach=<code>): the address is cleaned first, so the code does not stay in the history,
   and Add a coach opens with it filled in; nothing is accepted until the person taps Accept. */
function coachingLanding(){
  const q=new URLSearchParams(location.search), tok=cgToken(q.get('coach'));
  if(!q.has('coach'))return;
  q.delete('coach');const rest=q.toString();
  history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash);
  if(!tok)return;
  CG.peek={raw:tok};TAB='me';NAV=[{screen:'settings',params:{}},{screen:'coaching',params:{}}];go('coachAdd');
  if(signedIn())cgPeek(null);
}
/* ---------- My coach (approved 28 Dec, 4-my-coach v2) ---------- */
function viewCoachLink(p){
  const T=t('coaching.row'), l=cgLinks();
  if(!l)return cgWait(T);
  if(l.error)return cgFail(T,l);
  const c=(l.coaches||[]).find(function(x){return x.link===(p||{}).id});
  if(!c)return viewCoaching();
  const g=c.grants||{}, on=CG_CATS.filter(function(k){return g[k]}).length;
  const head='<section class="cg-coach">'+cgAva(c.who)+'<div><b>'+usr(cgWho(c.who))+'</b><span>'+esc(t('coaching.since',{date:cgWhen(c.since)}))+'</span></div></section>';
  const sw=CG_CATS.map(function(k){return switchRow(t('coaching.cat.'+k),!!g[k],"cgGrant.bind(null,'"+esc(c.link)+"','"+k+"')",{sub:t('coaching.cat.'+k+'S'),icon:CG_ICON[k]})}).join('');
  const last=c.lastRead;
  return uiScreen({title:T,body:uiBlocks([
    uiStack(head,c.bio?cgP(c.bio):''),
    '<div class="k-group"><div class="k-sec cg-sec"><span>'+esc(t('coaching.seesT'))+'</span><span>'+esc(t('coaching.seesN',{n:on,of:CG_CATS.length}))+'</span></div><div class="k-list cg-sw">'+sw+'</div></div>',
    uiList([
      uiRow({raw:true,pic:uiPic('image'),label:esc(t('coaching.photosT')),sub:esc(t('coaching.photosS',{n:0})),onclick:'cgPhotos()',chev:true}),
      uiRow({raw:true,pic:uiPic('lock'),label:esc(t('coaching.neverT')),sub:esc(t('coaching.neverS')),onclick:'cgNever()',chev:true}),
      uiRow({raw:true,pic:uiPic('clock'),label:esc(t('coaching.logT')),sub:esc(last?t('coaching.logLast',{when:cgWhen(last.at),what:t('coaching.cat.'+last.cat)}):t('coaching.logNone')),onclick:"go('coachLog',{id:'"+esc(c.link)+"'})",chev:true})]),
    uiBtn(t('coaching.end'),"cgEnd('"+esc(c.link)+"')",'danger')])});
}
/* A switch is one answer, sent at once and stamped on the server with the wording it was given to (coach_grant_log). */
async function cgGrant(link,cat,v){
  const c=(CG.links&&CG.links.coaches||[]).find(function(x){return x.link===link}); if(!c)return;
  const was=!!c.grants[cat], on=v==='1';
  c.grants=Object.assign({},c.grants,{[cat]:on});render();haptic('tap');
  try{const r=await api('coach/links/'+encodeURIComponent(link)+'/grants',{method:'POST',body:{cats:{[cat]:on},v:CG_CONSENT_V,lang:LANGUAGE()}});c.grants=r.grants}
  catch(e){c.grants=Object.assign({},c.grants,{[cat]:was});toast(cgErr(e),{kind:'bad'})}
  renderBg();
}
function cgNever(){
  sheet(uiStack('<h3>'+esc(t('coaching.neverT'))+'</h3>',['never1','never2','never3','never4'].map(function(k){return cgP(t('coaching.'+k))}).join(''),uiBtn(t('partner.close'),'closeSheet()')));
}
function cgPhotos(){
  sheet(uiStack('<h3>'+esc(t('coaching.photosT'))+'</h3>',cgP(t('coaching.photosSoon')),uiBtn(t('partner.close'),'closeSheet()')));
}
function cgEnd(link){
  const c=(CG.links&&CG.links.coaches||[]).find(function(x){return x.link===link});
  confirmSheet(t('coaching.endQ'),t('coaching.endBody',{name:cgWho(c&&c.who)}),t('coaching.end'),async function(){
    try{await api('coach/links/'+encodeURIComponent(link)+'/end',{method:'POST',body:{lang:LANGUAGE()}});toast(t('coaching.endDone'),{kind:'ok'});cgFresh();back()}
    catch(e){toast(cgErr(e),{kind:'bad'})}
    renderBg();
  });
}
function viewCoachLog(p){
  const T=t('coaching.logT'), id=(p||{}).id, r=id?cgLogOf(id):null;
  if(!r)return cgWait(T);
  if(r.error)return cgFail(T,r);
  const rows=(r.rows||[]).map(function(x){return uiRow({raw:true,pic:uiPic(CG_ICON[x.cat]||'clock'),label:esc(t('coaching.cat.'+x.cat)),sub:esc(cgWhen(x.at))})});
  return uiScreen({title:T,body:rows.length?uiList(rows):cgP(t('coaching.logEmpty'),'dim')});
}

/* ---------- becoming a coach: the agreement, then the role ---------- */
function viewCoachTerms(){
  const me=cgMe(), T=t('coaching.termsT');
  if(!me)return cgWait(T);
  if(!me.adult)return uiScreen({title:T,body:cgP(t('coaching.ageCoach'))});
  return uiScreen({title:T,body:uiStack(cgP(t('coaching.termsLead')),'<ol class="cg-terms">'+['terms1','terms2','terms3','terms4'].map(function(k){return'<li>'+esc(t('coaching.'+k))+'</li>'}).join('')+'</ol>'),
    bar:uiBtn(t('coaching.termsOk'),'cgRoleOn(this)','primary grow')});
}
async function cgRoleOn(btn){
  try{await uiBusy(btn,()=>api('coach/role',{method:'POST',body:{on:true,terms:CG_TERMS_V}}));haptic('success');cgFresh();
    if(NAV.length&&NAV[NAV.length-1].screen==='coachTerms')NAV.pop();go('coachInvite')}
  catch(e){toast(e&&e.code==='coach.age'?t('coaching.ageCoach'):cgErr(e),{kind:'bad'})}
}
function cgRoleOff(){
  confirmSheet(t('coaching.roleOffQ'),t('coaching.roleOffBody'),t('coaching.roleOff'),async function(){
    try{await api('coach/role',{method:'POST',body:{on:false}});cgFresh()}
    catch(e){toast(e&&e.code==='coach.role.links'?t('coaching.roleLinks'):cgErr(e),{kind:'bad'})}
    renderBg();
  });
}

/* ---------- the coach's link: reusable until a new one is made (spec 1.2) ---------- */
const cgInviteUrl=tok=>location.origin+'/?coach='+tok;
function viewCoachInvite(){
  const T=t('coaching.inviteT'), i=CG.inv;
  return uiScreen({title:T,body:uiStack(cgP(t('coaching.inviteLead')),
      i?'<code class="cg-code" id="cg_link" translate="no">'+esc(cgInviteUrl(i))+'</code>':'',
      i?'<div class="k-row2">'+uiBtn(t('coaching.copy'),'cgCopy()','grow')+(navigator.share?uiBtn(t('coaching.share'),'cgShare()','grow'):'')+'</div>':''),
    bar:uiBtn(t(i?'coaching.inviteNew':'coaching.inviteMake'),'cgInvite(this)',(i?'':'primary ')+'grow')});
}
async function cgInvite(btn){
  try{const r=await uiBusy(btn,()=>api('coach/invite',{method:'POST',body:{as:'coach',cats:['training','progress']}}));CG.inv=r.token;renderBg()}
  catch(e){toast(cgErr(e),{kind:'bad'})}
}
async function cgCopy(){try{await navigator.clipboard.writeText(cgInviteUrl(CG.inv));toast(t('coaching.copied'),{kind:'ok'})}catch(e){toast(t('coaching.copyHand'),{kind:'info'})}}
function cgShare(){navigator.share({url:cgInviteUrl(CG.inv)}).catch(function(){})}

/* ---------- Athletes (approved 28 Dec, 1-athletes) ---------- */
/* Which line an athlete's row says, by the rules alone: missed first, then a workout not answered yet, then a long
   silence, then what comes next. today is this phone's day. */
function cgStatus(a,now){
  const w=a.week, g=a.grants||{};
  if(!g.training&&g.nutrition)return cgFoodStatus(a.food,now);
  if(!g.training)return{look:false,text:t('coaching.stClosed'),cls:'dim'};
  if(!w)return{look:false,text:t('coaching.stSync'),cls:'dim'};
  const m=w.missed&&w.missed[w.missed.length-1];
  if(m)return{look:true,cls:'bad',text:m.name?t('coaching.stMissed',{name:m.name,day:cgDay(m.date)}):t('coaching.stMissedD',{day:cgDay(m.date)})};
  if(w.report)return{look:true,cls:'new',text:t('coaching.stReport',{name:w.report.name||t('coaching.workout')})};
  if(!w.last)return{look:false,cls:'dim',text:t('coaching.stQuiet0')};
  if(w.last<addDays(now,-7))return{look:true,cls:'dim',text:t('coaching.stQuiet',{date:cgDate(w.last)})};
  if(w.next)return{look:false,cls:'',text:w.next.date===now?t('coaching.stToday',{name:w.next.name||t('coaching.workout')}):t('coaching.stNext',{day:cgDay(w.next.date),name:w.next.name||t('coaching.workout')})};
  return{look:false,cls:'',text:t('coaching.stQuiet',{date:cgDate(w.last)})};
}
/* A nutritionist's client (approved 28 Dec, nutri 1-clients): three days with nothing logged, then protein under four
   fifths of the goal, ask for a look; calories within a tenth of the goal say so. Display rules, not advice. */
const CG_FOOD_QUIET=3, CG_PROT_LOW=0.8, CG_KCAL_NEAR=0.1;
function cgFoodStatus(f,now){
  if(!f)return{look:false,text:t('coaching.stSync'),cls:'dim'};
  if(!f.last)return{look:true,cls:'dim',text:t('coaching.stFood0')};
  if(f.last<=addDays(now,-CG_FOOD_QUIET))return{look:true,cls:'dim',text:t('coaching.stFoodQuiet',{date:cgDate(f.last)})};
  const tg=f.target||{};
  if(f.protein_g!=null&&tg.protein_g&&f.protein_g<tg.protein_g*CG_PROT_LOW)return{look:true,cls:'warn',text:t('coaching.stProt',{p:Math.round(f.protein_g/tg.protein_g*100)})};
  if(f.kcal!=null&&tg.kcal&&Math.abs(f.kcal-tg.kcal)<=tg.kcal*CG_KCAL_NEAR)return{look:false,cls:'',text:t('coaching.stKcalOk')};
  if(f.kcal!=null)return{look:false,cls:'',text:t('coaching.kcalAvg',{v:fmtNum(f.kcal)})};
  return{look:false,cls:'dim',text:t('coaching.stFood0')};
}
/* One segment per planned workout of the week, filled for each one done. */
function cgSegs(done,planned){
  const n=Math.max(planned||0,done||0); if(!n)return'';
  let s='';for(let i=0;i<n;i++)s+='<i class="'+(i<done?'on':'')+'"></i>';
  return'<span class="cg-segs" aria-hidden="true">'+s+'</span>';
}
function viewCoachAthletes(){
  const T=t('coaching.athletesT'), r=cgAthletes();
  if(!r)return cgWait(T);
  if(r.error)return cgFail(T,r);
  const list=r.athletes||[], now=today();
  if(!list.length)return uiScreen({title:T,body:uiStack(cgP(t('coaching.noAthletes'),'dim'),uiBtn(t('coaching.inviteT'),"go('coachInvite')",'primary'))});
  /* the week card counts workouts; where no athlete opened Training it counts the days food was logged */
  const food=!list.some(function(a){return a.grants&&a.grants.training})&&list.some(function(a){return a.grants&&a.grants.nutrition});
  let done=0,plan=0,miss=0;
  list.forEach(function(a){
    if(food){if(a.grants.nutrition){done+=a.food?a.food.days:0;plan+=7;if(!a.food||!a.food.days)miss++}}
    else if(a.week){done+=a.week.done;plan+=a.week.planned||0;miss+=(a.week.missed||[]).length}});
  const card='<section class="cg-week"><span class="cg-k">'+esc(t('coaching.weekT'))+'</span><b>'+esc(t(food?'coaching.ofDays':'coaching.ofWorkouts',{d:done,n:plan}))+'</b>'+
    '<span class="cg-bar" aria-hidden="true"><i style="width:'+(plan?Math.min(100,Math.round(done/plan*100)):0)+'%"></i></span>'+
    (miss?'<span class="cg-miss">'+esc(t(food?'coaching.noLogsN':'coaching.missedN',{n:miss}))+'</span>':'')+'</section>';
  const row=function(a){const s=cgStatus(a,now), w=a.grants&&a.grants.training?a.week:null, f=!w&&a.grants&&a.grants.nutrition?a.food:null;
    return uiRow({raw:true,pic:cgAva(a.who),label:usr(cgWho(a.who)),sub:'<span class="cg-st '+s.cls+'">'+esc(s.text)+'</span>',
      end:w&&w.planned?'<span class="cg-cnt"><span>'+esc(t('coaching.seesN',{n:w.done,of:w.planned}))+'</span>'+cgSegs(w.done,w.planned)+'</span>':
        f?'<span class="cg-cnt"><span>'+esc(t('coaching.seesN',{n:f.days,of:7}))+'</span>'+cgSegs(f.days,7)+'</span>':'',
      onclick:"go('coachAthlete',{id:'"+esc(a.link)+"'})",chev:true})};
  const look=list.filter(function(a){return cgStatus(a,now).look}), rest=list.filter(function(a){return!cgStatus(a,now).look});
  return uiScreen({title:food?t('coaching.clientsT'):T,right:'<button type="button" class="iconbtn plain" aria-label="'+uiAttr(t('coaching.inviteT'))+'" onclick="go(\'coachInvite\')">'+icon('userPlus',20)+'</button>',
    body:uiBlocks([card,look.length?uiList(look.map(row),t('coaching.lookNow')):'',rest.length?uiList(rest.map(row),t('coaching.onPlan')):''])});
}

/* ---------- one athlete (approved 28 Dec, 2-athlete; the nutrition cards from nutri 2-client) ---------- */
function cgWeekTiles(w){
  const wk=cgWk(), now=today(), done=new Set(w.days||[]), plan=new Set(w.plannedDays||[]);
  let s='';
  for(let i=0;i<7;i++){const d=addDays(wk,i), cls=done.has(d)?'done':plan.has(d)?(d<now?'miss':'plan'):'';
    s+='<li class="'+cls+(d===now?' now':'')+'"><span>'+esc(cgDay(d))+'</span><i>'+(done.has(d)?icon('check',16):'')+'</i></li>'}
  return'<ol class="cg-days" aria-label="'+uiAttr(t('coaching.weekT'))+'">'+s+'</ol>';
}
/* A plain line through the weekly bests: no axes, the first and the last figure in words beside it. */
function cgLine(pts){
  if(pts.length<2)return'';
  const lo=Math.min.apply(null,pts), hi=Math.max.apply(null,pts), span=hi-lo||1, W=300, H=64;
  const xy=pts.map(function(v,i){return[Math.round(i/(pts.length-1)*W),Math.round(H-4-(v-lo)/span*(H-8))]});
  return'<svg class="cg-line" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+xy.map(function(p){return p.join(',')}).join(' ')+'"/></svg>';
}
function cgLift(p){
  const l=p&&p.lift; if(!l||!l.weeks.length)return'';
  const kg=l.weeks.map(function(w){return w.kg}), last=kg[kg.length-1], ch=Math.round((last-kg[0])*10)/10;
  return'<section class="cg-card"><div class="cg-ct"><span>'+esc(t('coaching.liftT',{name:l.name}))+abbrInfo('1RM')+'</span><span class="dim">'+esc(t('coaching.weeksN',{n:kg.length}))+'</span></div>'+
    '<div class="cg-big"><b>'+esc(t('coaching.kg',{v:cgKg(last)}))+'</b>'+(ch?'<span class="'+(ch>0?'ok':'dim')+'">'+esc(t(ch>0?'coaching.kgUp':'coaching.kgDown',{v:cgKg(Math.abs(ch))}))+'</span>':'')+'</div>'+cgLine(kg)+'</section>';
}
function cgMuscles(p){
  const m=p&&p.muscles||[]; if(!m.length)return'';
  const top=m[0].sets||1;
  return'<section class="cg-card"><div class="cg-ct"><span>'+esc(t('coaching.setsWeekT'))+'</span></div><ul class="cg-mus">'+m.slice(0,8).map(function(x){
    return'<li><span>'+esc(mnIn(x.m))+'</span><i aria-hidden="true"><b style="width:'+Math.round(x.sets/top*100)+'%"></b></i><span>'+esc(fmtNum(x.sets))+'</span></li>'}).join('')+'</ul></section>';
}
function cgFood(n){
  if(!n)return'';
  const list=n.list||[], goal=n.target&&n.target.kcal, pg=n.target&&n.target.protein_g;
  const avg=list.length?Math.round(list.reduce(function(s,d){return s+d.kcal},0)/list.length):0, pav=list.length?Math.round(list.reduce(function(s,d){return s+d.protein_g},0)/list.length):0;
  const wk=cgWk(), by={}; list.forEach(function(d){by[d.date]=d});
  const top=Math.max(goal||0,...list.map(function(d){return d.kcal}))*1.08||1, H=80, bw=24, step=300/7;
  let bars='',days='';
  for(let i=0;i<7;i++){const d=addDays(wk,i), x=by[d], h=x?Math.round(x.kcal/top*H):0;
    if(h)bars+='<rect x="'+Math.round(i*step+(step-bw)/2)+'" y="'+(H-h)+'" width="'+bw+'" height="'+h+'" rx="4"/>';
    days+='<span>'+esc(cgDay(d))+'</span>'}
  const gy=goal?Math.round(H-goal/top*H):null;
  const pct=pg&&pav?Math.min(100,Math.round(pav/pg*100)):0;
  return'<section class="cg-card"><div class="cg-ct"><span>'+esc(t('coaching.foodT'))+'</span><span class="dim">'+esc(t('coaching.foodSub0',{n:n.days}))+'</span></div>'+
    (list.length?'<div class="cg-big"><b>'+esc(t('coaching.kcalAvg',{v:fmtNum(avg)}))+'</b>'+(goal?'<span class="dim">'+esc(t('coaching.kcalGoal',{v:fmtNum(goal)}))+'</span>':'')+'</div>':'')+
    '<svg class="cg-kcal" viewBox="0 0 300 '+H+'" preserveAspectRatio="none" aria-hidden="true">'+bars+(gy!=null?'<line x1="0" x2="300" y1="'+gy+'" y2="'+gy+'"/>':'')+'</svg><div class="cg-kd" aria-hidden="true">'+days+'</div>'+
    (pav?'<div class="cg-prot"><span>'+esc(pg?t('coaching.protOf',{v:fmtNum(pav),of:fmtNum(pg)}):t('coaching.protAvg',{v:fmtNum(pav)}))+'</span>'+(pg?'<i aria-hidden="true"><b class="'+(pct<80?'warn':'ok')+'" style="width:'+pct+'%"></b></i>':'')+'</div>':'')+'</section>';
}
function cgBody(b){
  const w=b&&b.weighins||[]; if(!w.length)return'';
  const last=w[0], old=w.find(function(x){return x.date<=addDays(last.date,-7)}), ch=old?Math.round((last.kg-old.kg)*10)/10:null;
  return'<section class="cg-card"><div class="cg-ct"><span>'+esc(t('coaching.cat.body'))+'</span><span class="dim">'+esc(cgDate(last.date))+'</span></div>'+
    '<div class="cg-big"><b>'+esc(t('coaching.kg',{v:cgKg(last.kg)}))+'</b>'+(ch?'<span class="dim">'+esc(t(ch>0?'coaching.kgUp':'coaching.kgDown',{v:cgKg(Math.abs(ch))}))+'</span>':'')+'</div>'+
    cgLine(w.slice().reverse().map(function(x){return x.kg}))+'</section>';
}
function viewCoachAthlete(p){
  const id=(p||{}).id, r=id?cgOne(id):null, T=t('coaching.athletesT');
  if(!r)return cgWait(T);
  if(r.error)return cgFail(T,r);
  if(r.none)return uiScreen({title:T,body:cgP(t('coaching.stSync'),'dim')});
  const g=r.grants||{}, w=r.week, rep=w&&w.report;
  const report=rep?'<section class="cg-card cg-rep"><div><b>'+esc(t('coaching.report',{name:rep.name||t('coaching.workout')}))+'</b><span>'+esc(t('coaching.reportSub',{when:cgDate(rep.date),n:rep.done,of:rep.sets}))+'</span></div>'+
    uiBtn(t('coaching.look'),"go('coachSession',{id:'"+esc(id)+"',sid:'"+esc(rep.id)+"'})",'primary')+'</section>':'';
  const week=w?'<section class="cg-card"><div class="cg-ct"><span>'+esc(t('coaching.weekT'))+'</span><span class="dim">'+esc(w.planned?t('coaching.ofWorkouts',{d:w.done,n:w.planned}):'')+'</span></div>'+cgWeekTiles(w)+'</section>':'';
  const shut=CG_CATS.filter(function(k){return!g[k]}).map(function(k){return t('coaching.cat.'+k)});
  /* a nutritionist's athlete (food and weight open, training shut) reads food first */
  const food=[cgFood(r.nutrition),cgBody(r.body)], train=[report,week,cgLift(r.progress),cgMuscles(r.progress)];
  const parts=g.training?train.concat(food):food.concat(train);
  return uiScreen({title:cgWho(r.who),body:uiBlocks(parts.concat([shut.length?cgP(t('coaching.closedCats',{list:shut.join(', ')}),'dim'):'']))});
}

/* ---------- one workout and the answer (approved 28 Dec, 3-feedback) ---------- */
const cgRange=pl=>pl&&pl.lo&&pl.hi&&pl.lo!==pl.hi?pl.lo+'–'+pl.hi:pl&&(pl.lo||pl.hi)?String(pl.lo||pl.hi):'';
function cgExercise(x,i,mine){
  const pl=x.plan, rg=cgRange(pl), sets=x.sets||[], under=[];
  const tiles=sets.map(function(s,j){
    if(s.missed){under.push(t('coaching.missedSet',{n:j+1}));return'<li class="miss"><b>—</b></li>'}
    const low=pl&&pl.lo&&s.reps<pl.lo; if(low)under.push(t('coaching.under',{n:j+1,reps:s.reps,range:rg}));
    return'<li class="'+(low?'low':'')+'"><b>'+esc(fmtNum(s.reps))+'</b><span>'+esc(cgKg(s.kg))+'</span></li>'}).join('');
  const planLine=rg?(pl.rir!=null?t('coaching.planRir',{sets:sets.length,reps:rg,rir:pl.rir}):t('coaching.plan',{sets:sets.length,reps:rg})):'';
  return'<section class="cg-card cg-ex"><div class="cg-ct"><b>'+esc(x.name)+'</b>'+(planLine?'<span class="dim">'+esc(planLine)+'</span>':'')+'</div>'+
    '<ol class="cg-sets">'+tiles+'</ol>'+under.map(function(u){return'<p class="cg-rem">'+esc(u)+'</p>'}).join('')+
    (x.note?cgP(t('coaching.athleteNote',{text:x.note}),'dim'):'')+(mine?cgP(t('coaching.you',{text:mine}),'cg-you'):'')+
    uiField({id:'cg_e'+i,aria:t('coaching.exNoteA',{name:x.name}),place:t('coaching.exNote'),oninput:'uiDirty(this)'})+'</section>';
}
function viewCoachSession(p){
  const id=(p||{}).id, sid=(p||{}).sid, s=id&&sid?cgSess(id,sid):null, T=t('coaching.workout');
  if(!s)return cgWait(T);
  if(s.error)return cgFail(T,s);
  const notes=s.notes||[], mine={}; let sent=null;
  notes.forEach(function(n){if(n.target.sub)mine[n.target.sub.slice(1)]=mine[n.target.sub.slice(1)]||n.body;else if(!sent)sent=n});
  const rem=(s.exercises||[]).reduce(function(c,x){const pl=x.plan;return c+(x.sets||[]).filter(function(z){return z.missed||(pl&&pl.lo&&z.reps<pl.lo)}).length},0);
  const head='<section class="cg-card cg-sum"><b>'+esc(t('coaching.setsOf',{n:s.done,of:s.sets}))+'</b>'+(rem?'<span class="warn">'+esc(t('coaching.remarksN',{n:rem}))+'</span>':'')+
    '<span class="dim">'+esc(cgDate(s.date)+(s.name?' · '+s.name:''))+'</span></section>';
  const g=CG.grade[sid]||'';
  const verdict=uiStack(uiHidden('cg_grade_v',''),uiSeg({items:['plan','work','off'].map(function(k){return[k,t('coaching.grade.'+k)]}),id:'cg_grade',cur:g,fit:true,act:"cgGrade('"+esc(sid)+"',{v})",label:t('coaching.gradeA')}),
    sent&&sent.body?cgP(t('coaching.you',{text:sent.body}),'cg-you'):'',
    sent?cgP(t('coaching.sentBefore',{when:cgWhen(sent.at)}),'dim'):'',
    uiField({id:'cg_body',rows:3,aria:t('coaching.comment'),place:t('coaching.comment'),oninput:'uiDirty(this)'}));
  return uiScreen({title:s.name||T,body:'<div class="k-blocks" id="cg_fb"><div class="k-blk">'+head+'</div>'+
      (s.exercises||[]).map(function(x){return'<div class="k-blk">'+cgExercise(x,x.i,mine[x.i])+'</div>'}).join('')+
      '<div class="k-blk"><div class="k-sec">'+esc(t('coaching.overall'))+'</div>'+verdict+'</div></div>',
    bar:uiBtn(t('coaching.send'),"cgSend(this,'"+esc(id)+"','"+esc(sid)+"')",'primary grow k-idle',' data-save')});
}
/* The verdict is part of the answer being written: kept with it in the form's draft (a hidden field), never in the state. */
function cgGrade(sid,v){CG.grade[sid]=v;const h=document.getElementById('cg_grade_v');if(h){h.value=v;uiDirty(h);uiFormKeep()}render()}
async function cgSend(btn,id,sid){
  const s=CG.sess[id+'/'+sid]; if(!s)return;
  const ex={}; (s.exercises||[]).forEach(function(x){const f=document.getElementById('cg_e'+x.i);if(f&&f.value.trim())ex[x.i]=f.value.trim()});
  const f=document.getElementById('cg_body'), body=f?f.value.trim():'', grade=CG.grade[sid]||null;
  if(!grade&&!body&&!Object.keys(ex).length)return;
  try{
    await uiBusy(btn,()=>api('coach/athletes/'+encodeURIComponent(id)+'/notes',{method:'POST',body:{sid:sid,grade:grade,body:body,ex:ex}}));
    uiFormDone('cgfb:'+sid);delete CG.grade[sid];haptic('success');toast(t('coaching.sent'),{kind:'ok'});
    delete CG.sess[id+'/'+sid];delete CG.one[id];CG.athletes=null;back();
  }catch(e){toast(cgErr(e),{kind:'bad'})}
  renderBg();
}
/* After a draw: the answer being typed is kept as it is typed, named after the workout it answers. */
function coachingAfterRender(now){
  const cur=NAV.length?NAV[NAV.length-1]:null;
  if(now==='coachSession'&&cur&&document.getElementById('cg_fb')){
    const sid=cur.params.sid, h=document.getElementById('cg_grade_v');
    if(h&&CG.grade[sid])h.value=CG.grade[sid];
    uiFormDraft('cgfb:'+sid,'#cg_fb');
    /* back after a restart: the verdict comes out of the draft and the switch is drawn with it */
    if(h&&h.value&&!CG.grade[sid]){CG.grade[sid]=h.value;render()}
  }
  if(now==='coachAdd'&&document.getElementById('cg_add'))uiFormDraft('cgadd','#cg_add');
}
if(typeof uiFormDef==='function'){
  uiFormDef('cgfb',{get title(){return t('coaching.workout')}});
  uiFormDef('cgadd',{get title(){return t('coaching.addT')}});
}
