/* OVERHUMAN — the owner's admin panel (docs/team/specs/admin-panel.md, worker/admin.js).

   Ivan, 14 Dec: «мені в профілі треба окрема адмін панель де я бачу все та всіх».
   The pictures he approved on 21 Dec («Все гарно, мені все подобається»):
   scratchpad admin-ui/admin-1..4 — overview, people, a person's card, the
   health-data reason screen, the access log.

   Who sees it: the row in Settings is drawn only after GET /api/me said
   owner:true in this page's life. The server checks again on every request
   and answers anyone else with the unknown-path 404, so nothing here is a
   lock — only a door that is not drawn for others.

   Nothing of the panel is kept on the phone (spec §4): answers live in ADMC
   for this page's life and are dropped on reload; nothing goes into ST, the
   sync or a form draft (the note on the reason screen included — it is a few
   words and the request it names is in the person's own mail). The one view
   choice, the people filter, goes through viewOf/viewSet like every screen.
   Every fetch is logged by the server, so a screen fetches when it is opened
   and at most once a minute while it stays open. */

let ADM_OWNER=null;          // null: not asked yet · false · {until, email} from /api/me
let ADM_ASKED=false;
let ADM_TOK=null;            // the session everything below was asked with
const ADMC={};               // route → {at, data} | {at, err}
const ADM_FRESH=60e3;
let ADMH=null;               // the last health summary {id, handle, data} — drawn and dropped
let ADMR={};                 // the reason screen: {reason} chosen, per person id
const ADM_FILTERS=['all','a7','new','gm','ai'];
const ADM_GARMIN='Garmin';   // a brand: written the same in both languages
/* The server's refusals, each its own sentence (worker/admin.js). */
const ADM_ERR={'admin.reason':()=>t('admin.err.admin.reason'),'admin.note':()=>t('admin.err.admin.note'),
  'admin.consent':()=>t('admin.err.admin.consent'),'admin.minor':()=>t('admin.err.admin.minor'),
  'admin.log':()=>t('admin.err.admin.log'),'admin.none':()=>t('admin.err.admin.none')};

/* Everything the panel knows belongs to one session: the owner flag, its hours, the answers, the
   health summary. Ivan, 21 Dec: signed out and in again on the same page, and the panel still asked
   him to sign in again — the 404 of the old session was cached, and so was "asked already". So the
   session token is the key: whenever it is not the one these were asked with (a sign-in, a sign-out,
   a session the server ended, a fresh code below), all of it is dropped and asked again. One check
   here covers every door the account changes through, and nothing of it is stored. */
function admAccount(){
  const k=typeof signedIn==='function'&&signedIn()?String(CL().token):'';
  if(k===ADM_TOK)return;
  ADM_TOK=k;ADM_OWNER=k?seenGet('owner'):null;ADM_ASKED=false;ADMH=null;ADMR={};
  Object.keys(ADMC).forEach(function(r){delete ADMC[r]});
}
/* Ask the server once per session whether this account is the owner. */
function admProbe(){
  admAccount();
  if(ADM_ASKED||typeof signedIn!=='function'||!signedIn())return;
  ADM_ASKED=true;
  const tok=ADM_TOK;
  api('me').then(function(r){
    if(tok!==ADM_TOK)return;                     // an answer for a session that is gone
    const was=JSON.stringify(ADM_OWNER);
    ADM_OWNER=r&&r.owner===true?{until:+r.owner_until||0,email:String(r.email||'')}:false;
    seenSet('owner',ADM_OWNER?{until:ADM_OWNER.until}:null);   // for drawing the row at the next start; the server checks the right every time
    if(ADM_OWNER||was!=='null')renderBg();
  }).catch(function(){setTimeout(function(){if(tok===ADM_TOK)ADM_ASKED=false},ADM_FRESH)});   // offline: asked again in a minute, not on every draw
}
/* Whole hours this session still opens the panel, or -1 once it no longer does. */
function admLeft(){
  const u=ADM_OWNER&&ADM_OWNER.until;
  return u&&u>Date.now()?Math.floor((u-Date.now())/36e5):-1;
}
/* Settings only. The subtitle shows how long this session still opens the panel. */
function adminItem(){
  admAccount();
  if(!ADM_ASKED)setTimeout(admProbe,0);
  if(!ADM_OWNER)return'';
  const h=admLeft();
  return uiRow({cls:'st-admin',label:t('admin.row'),rawSub:1,sub:t('admin.rowSub')+' · '+(h<0?t('admin.rowShut'):h<1?t('admin.rowSoon'):t('admin.rowOpen',{h:h})),
    pic:uiPic('shield'),chev:1,onclick:"go('admin')"});
}

/* One route's answer, fetched when missing or older than a minute. A refusal or
   a failure is not an answer: it is asked again after a few seconds, not a minute. */
const ADM_ERR_MS=5e3;
function admData(route){
  admAccount();
  const c=ADMC[route], age=c?Date.now()-c.at:Infinity, fresh=c&&(c.data?age<ADM_FRESH:age<ADM_ERR_MS);
  if(!fresh&&!(c&&c.busy)){
    const tok=ADM_TOK;
    ADMC[route]=Object.assign({},c||{},{busy:true});
    api('admin/'+route).then(function(d){if(tok===ADM_TOK)ADMC[route]={at:Date.now(),data:d}})
      .catch(function(e){const c=e&&e.code;if(tok===ADM_TOK)ADMC[route]={at:Date.now(),err:c==='admin.none'?'none':e&&e.status===404?'stale':'failed'}})
      .then(function(){renderBg()});
  }
  return c&&c.data?c.data:null;
}
function admRetry(route){delete ADMC[route];render()}
/* The address the code goes to: the one the server holds for the account. */
function admMail(){return(ADM_OWNER&&ADM_OWNER.email)||CL().email||''}
/* What stands where a section's numbers will be: loading, or why not. */
function admWait(route){
  const c=ADMC[route];
  /* The owner on a session older than 12 hours (A8): one step, a code to his own address, and this
     same session is swapped for a fresh one — no sign-out, no confirmation in between (Ivan, 21 Dec:
     «Я нажимаю sign in, воно пропонує sign out»). Anyone else keeps the plain answer. */
  if(c&&c.err==='stale'&&ADM_OWNER&&admMail())return uiStack('<p class="sm muted">'+esc(t('admin.staleCode',{email:admMail()}))+'</p>',
    uiBtn(t('admin.sendCode'),'admCodeSend(this)','primary'),'<p class="sm danger" id="adm_cerr" role="status" aria-live="polite"></p>');
  /* Signed out while the panel was open (a session the server ended): "Sign in again" opens the sign-in,
     never a Sign out for someone no longer signed in — that one lives on Profile alone. */
  if(c&&c.err==='stale')return uiStack('<p class="sm muted">'+esc(t('admin.stale'))+'</p>',
    uiBtn(t('admin.signAgain'),typeof signedIn==='function'&&signedIn()?'signOutAsk()':'authSheet()','ghost'));
  if(c&&c.err==='none')return'<p class="sm muted">'+esc(t('admin.err.admin.none'))+'</p>';
  if(c&&c.err)return uiStack('<p class="sm muted">'+esc(t('admin.failed'))+'</p>',uiBtn(t('admin.again'),"admRetry('"+route+"')",'ghost'));
  return uiWait(t('admin.loading'));
}

/* ---------- a fresh session for the panel, by a code to the owner's address ----------
   The 12-hour rule stays whole: the server still checks the age of the session on every
   request; this only gets a new one the ordinary way (auth/request, auth/verify) and puts it
   in place of the old, which is then ended. A code that signs into another account is given
   back unused. Typing is a screen of its own (ui/screen-erase.js does the same); a one-time
   code that dies in minutes is not kept as a draft. */
async function admCodeSend(btn,again){
  const err=$('#adm_cerr');
  if(err)err.textContent='';
  try{
    await uiBusy(btn,()=>api('auth/request',{method:'POST',body:{email:admMail(),lang:LANGUAGE()}}));
    if(again)toast(t('admin.codeSent'),{kind:'ok'});else go('adminCode');
  }catch(e){if(err)err.textContent=(e&&e.message?tr(e.message):'')||t('admin.failed')}
}
function viewAdminCode(){
  admAccount();
  return uiScreen({title:t('admin.codeTitle'),body:uiStack(
    '<p class="sm muted">'+esc(t('admin.codeLead',{email:admMail()||'…'}))+'</p>',
    uiField({id:'adm_code',label:t('admin.codeLabel'),mode:'numeric',place:'000000'}),
    '<p class="sm danger" id="adm_cerr" role="status" aria-live="polite"></p>',
    uiBtn(t('admin.codeAgain'),'admCodeSend(this,true)','ghost')),
    bar:uiBtn(t('admin.codeGo'),'admCodeCheck(this)','primary')});
}
async function admCodeCheck(btn){
  const f=$('#adm_code'), err=$('#adm_cerr'), code=f?String(f.value).replace(/\D/g,''):'';
  const say=m=>{if(err)err.textContent=m};
  say('');
  if(code.length!==6)return say(t('admin.codeSix'));
  const was=CL().token, me=CL().user;
  let r;
  try{r=await uiBusy(btn,()=>api('auth/verify',{method:'POST',body:{email:admMail(),code:code}}))}
  catch(e){return say((e&&e.message?tr(e.message):'')||t('admin.failed'))}
  const end=tok=>fetch('/api/auth/logout',{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:'{}'}).catch(function(){});
  if(!r||!r.token||!r.user||!me||String(r.user.id)!==String(me.id)){if(r&&r.token)end(r.token);return say(t('admin.codeOther'))}
  CL().token=r.token;CL().user=r.user;save();
  if(was)end(was);                               // the old session ends; this phone no longer holds it
  admAccount();                                  // a new session: the owner flag and every answer asked again
  toast(t('admin.codeDone'),{kind:'ok'});
  navBack();
}

/* ---------- small formatting ---------- */
const admUsd=v=>'$'+fmtFix(+v||0,2);
function admAgo(at){
  if(!at)return t('admin.never');
  const d=Date.now()-at;
  if(d<5*60e3)return t('admin.now');
  if(d<24*36e5)return t('admin.hAgo',{n:Math.max(1,Math.round(d/36e5))});
  if(d<14*864e5)return t('admin.dAgo',{n:Math.round(d/864e5)});
  return t('admin.wAgo',{n:Math.round(d/(7*864e5))});
}
const admDay=at=>at?fmtDate(at):'';
const admMb=b=>fmtFix((+b||0)/1048576,1);
function admTime(at){const d=new Date(at);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}

/* A city's name from the app's own list, loaded only when a screen needs it. */
function admCity(id){
  if(!LOC_CITIES&&!LOC_LOADERR&&typeof locLoad==='function')locLoad().then(function(){renderBg()});
  const c=(LOC_CITIES||[]).find(x=>x[0]===+id);
  return c?locRowName(c):t('admin.cityId',{id:id});
}

/* ---------- 1 · the overview ---------- */
function viewAdmin(){
  if(!ADM_ASKED)setTimeout(admProbe,0);
  const o=admData('overview'), g=admData('growth');
  let body;
  if(!o)body=admWait('overview');
  else{
    const weeks=g&&Array.isArray(g.weeks)?g.weeks.map(w=>w.n):null;
    const cum=weeks?weeks.reduce(function(a,n){a.push((a.length?a[a.length-1]:o.accounts-weeks.reduce((s,x)=>s+x,0))+n);return a},[]):null;
    const tiles=uiTileGrid([
      {id:'adm-acc',title:t('admin.accounts'),value:o.accounts,delta:{n:o.signups.week,of:t('admin.perWeek')},viz:cum?{spark:cum}:null,go:"go('adminPeople')"},
      /* the trend needs the daily totals the cron writes (admin_daily): until a week of them exists, the 30-day count */
      {id:'adm-act',title:t('admin.active7'),value:o.active.d7,
        delta:o.active.prev7!=null?{n:o.active.d7-o.active.prev7,of:t('admin.vsWeek')}:null,sub:t('admin.active30',{n:o.active.d30}),
        viz:(o.active.days||[]).length?{bars:o.active.days.concat(o.active.d7),hi:o.active.days.length}:null,go:"go('adminPeople')"},
      {id:'adm-sig',title:t('admin.signups'),value:o.signups.week,sub:t('admin.signupsSub',{n:o.signups.prev}),viz:weeks?{bars:weeks.slice(-8),hi:7}:null,go:"go('adminPeople')"},
      {id:'adm-ai',title:t('admin.aiToday'),value:admUsd(o.ai.today.usd),sub:o.ai.limit?t('admin.aiOf',{usd:admUsd(o.ai.limit)}):'',viz:o.ai.limit?{ring:Math.min(1,o.ai.today.usd/o.ai.limit)}:null,go:"go('adminSec',{s:'ai'})"},
      {id:'adm-stk',title:t('admin.stuck'),value:o.sync.stuck,sub:t('admin.stuckSub'),go:"go('adminSec',{s:'sync'})"},
      {id:'adm-rep',title:t('admin.reports'),value:o.reports.open,sub:t('admin.reportsSub'),go:'safReports()'}
    ],t('admin.overview'));
    const sec=uiList([
      uiRow({label:t('admin.people'),sub:t('admin.peopleSub'),pic:uiPic('crew'),value:fmtNum(o.accounts),chev:1,onclick:"go('adminPeople')"}),
      uiRow({label:t('give.title'),sub:t('give.sub'),pic:uiPic('key'),chev:1,onclick:"go('adminGive')"}),
      uiRow({label:t('admin.where'),sub:t('admin.whereSub'),pic:uiPic('globe'),chev:1,onclick:"go('adminSec',{s:'locations'})"}),
      uiRow({label:t('admin.sync'),sub:t('admin.syncSub'),pic:uiPic('repeat'),value:o.sync.stuck?fmtNum(o.sync.stuck):'',chev:1,onclick:"go('adminSec',{s:'sync'})"}),
      uiRow({label:t('admin.ai'),sub:t('admin.aiSub'),pic:uiPic('flash'),value:admUsd(o.ai.week.usd),chev:1,onclick:"go('adminSec',{s:'ai'})"}),
      uiRow({label:t('admin.pro'),sub:t('admin.proSub'),pic:uiPic('star'),chev:1,onclick:"go('adminPro')"}),
      uiRow({label:t('admin.vt'),sub:t('admin.vtSub'),pic:uiPic('mic'),chev:1,onclick:"go('adminVoice')"}),
      uiRow({label:ADM_GARMIN,sub:t('admin.garminSub'),pic:uiPic('clock'),value:fmtNum(o.garmin.active)+' / '+fmtNum(o.garmin.cap),chev:1,onclick:"go('adminSec',{s:'garmin'})"}),
      uiRow({label:t('admin.push'),sub:t('admin.pushSub'),pic:uiPic('bell'),value:fmtNum(o.push.accounts),chev:1,onclick:"go('adminSec',{s:'push'})"}),
      uiRow({label:t('admin.reports'),pic:uiPic('warn'),value:fmtNum(o.reports.open),chev:1,onclick:'safReports()'}),
      uiRow({label:t('admin.log'),sub:t('admin.logSub'),pic:uiPic('lock'),chev:1,onclick:"go('adminLog')"})
    ],t('admin.sections'));
    /* 18 and over (worker/age.js ageCounts): two bare numbers, once the server sends them. */
    const ages=g&&g.ages?uiList([uiRow({label:t('admin.under18'),sub:t('admin.under18Sub'),value:fmtNum(g.ages.under18)}),
      uiRow({label:t('admin.noDate'),sub:t('admin.noDateSub'),value:fmtNum(g.ages.nodate)})],t('admin.ages')):'';
    const left=admLeft();
    body=uiStack(tiles,sec,ages,'<p class="muted sm">'+esc(left>=0?t('admin.foot',{h:left}):t('admin.footOld'))+'</p>');
  }
  return uiScreen({title:t('admin.title'),body:body});
}

/* ---------- 2 · people ---------- */
function admFilter(){const f=viewOf('admin.people','all');return ADM_FILTERS.indexOf(f)>=0?f:'all'}
function admFilterSet(v){viewSet('admin.people',ADM_FILTERS.indexOf(v)>=0?v:'all');render()}
function admPersonRow(p){
  const flag=p.flags&&p.flags.garmin?'Garmin':p.flags&&p.flags.ai30>0?t('admin.fAi'):'';
  return uiRow({label:esc(p.name||p.handle),raw:1,sub:esc('@'+p.handle+' · '+t('admin.since',{d:admDay(p.created)})+' · '+admAgo(p.last_seen)),value:flag,chev:1,
    onclick:"go('adminPerson',{id:'"+String(p.id).replace(/[^\w-]/g,'')+"'})"});
}
function viewAdminPeople(){
  const d=admData('people'), o=ADMC.overview&&ADMC.overview.data;
  const f=admFilter(), now=Date.now();
  const keep=p=>f==='all'||(f==='a7'&&p.last_seen>now-7*864e5)||(f==='new'&&p.created>now-7*864e5)||(f==='gm'&&p.flags.garmin)||(f==='ai'&&p.flags.ai30>0);
  const srch=uiList([uiRow({label:t('admin.search'),pic:uiPic('search'),onclick:"openSearch('admin')",cls:'muted'})]);
  const chips=uiChips([['all',o?t('admin.all',{n:o.accounts}):t('admin.allNone')],['a7',t('admin.fActive')],['new',t('admin.fNew')],['gm',ADM_GARMIN],['ai',t('admin.fAi')]],f,'admFilterSet');
  let list;
  if(!d)list=admWait('people');
  else{
    const rows=(d.people||[]).filter(keep);
    list=rows.length?uiList(rows.map(admPersonRow),t('admin.newest')):'<p class="sm muted">'+esc(t('admin.nobody'))+'</p>';
  }
  return uiScreen({title:t('admin.people'),body:uiStack(srch,chips,list)});
}
searchDef('admin',{
  title:function(){return t('admin.people')},
  placeholder:function(){return t('admin.search')},
  focus:true,
  body:function(){return''},
  live:function(q,show){
    q=String(q||'').trim();
    if(q.length<2){show('',true);return}
    api('admin/people?q='+encodeURIComponent(q)).then(function(d){
      const rows=(d&&d.people)||[];
      show(rows.length?uiList(rows.map(admPersonRow)):'<p class="sm muted">'+esc(t('admin.nobody'))+'</p>');
    }).catch(function(){show('<p class="sm muted">'+esc(t('admin.failed'))+'</p>')});
  }
});

/* ---------- 3 · a person's card ---------- */
function viewAdminPerson(p){
  const id=String((p&&p.id)||'').replace(/[^\w-]/g,''), c=admData('people/'+id);
  if(!c)return uiScreen({title:t('admin.people'),body:admWait('people/'+id)});
  const go=(s,x)=>"go('"+s+"',{id:'"+id+"'"+(x||'')+"})";
  const tiles=uiTileGrid([
    {id:'adm-seen',title:t('admin.lastSeen'),value:admAgo(c.last_seen),sub:t('admin.since',{d:admDay(c.created)})},
    c.sync?{id:'adm-copy',title:t('admin.copy'),value:(+c.sync.bytes||0)/1048576,digits:1,unit:t('admin.mb'),sub:t('admin.copySub',{rev:c.sync.rev,when:admAgo(c.sync.updated_at)})}
      :{id:'adm-copy',title:t('admin.copy'),value:t('admin.no'),sub:t('admin.copyNone')},
    {id:'adm-ai30',title:t('admin.ai30'),value:admUsd(c.ai.d30.usd),sub:t('admin.ai30Sub',{n:c.ai.d30.calls})},
    {id:'adm-gm',title:ADM_GARMIN,value:c.garmin&&c.garmin.status==='active'?t('admin.yes'):t('admin.no'),sub:c.garmin&&c.garmin.status==='active'?[c.garmin.device,admAgo(c.garmin.last_push)].filter(Boolean).join(' · '):''}
  ],t('admin.short'));
  const cons=k=>(c.consents||[]).find(x=>x.kind===k);
  const consRow=(k,label)=>{const x=cons(k);return uiRow({label:label,rawSub:1,sub:x?t('admin.cWhen',{d:admDay(x.at),v:x.v}):'',value:x&&x.granted?t('admin.yes'):t('admin.no')})};
  const acc=uiList([
    uiRow({label:t('admin.email'),value:c.email||''}),
    uiRow({label:t('admin.signin'),value:(c.signin||[]).length?c.signin.map(s=>s.provider==='google'?'Google':s.provider).join(', '):t('admin.byCode')}),
    uiRow({label:t('admin.age'),value:c.under18?t('admin.under18'):t('admin.adult')}),
    uiRow({label:t('admin.city'),value:c.city_id?admCity(c.city_id):t('admin.cityNone')})
  ],t('admin.account'));
  const plan=c.plan?uiList([uiRow({label:t(c.plan.gift?'give.change':'give.title'),rawSub:1,sub:giveNow(c.plan),pic:uiPic('key'),chev:1,onclick:"giveOpen('"+id+"')"})],t('give.plan')):'';
  const feat=uiList([
    consRow('sync',t('admin.cSync')),
    consRow('ai',t('admin.cAi')),
    uiRow({label:t('admin.notes'),rawSub:1,sub:c.push.devices?t('admin.devices',{n:c.push.devices}):'',value:c.push.devices?t('admin.on'):t('admin.off')}),
    uiRow({label:t('admin.friends'),value:fmtNum(c.friends)}),
    uiRow({label:t('admin.reports'),rawSub:1,sub:t('admin.reportsBy',{by:c.reports.by,about:c.reports.about}),value:fmtNum(c.reports.about)}),
    uiRow({label:t('admin.claude'),value:c.claude.grants?t('admin.yes'):t('admin.no')})
  ],t('admin.consents'));
  const sup=uiList([
    uiRow({label:t('admin.health'),sub:t('admin.healthSub'),pic:uiPic('lock'),chev:1,onclick:go('adminWhy',",m:'health'")}),
    uiRow({label:t('admin.exportRow'),sub:t('admin.exportSub'),pic:uiPic('download'),chev:1,onclick:go('adminWhy',",m:'export'")}),
    uiRow({label:t('admin.whoOpened'),pic:uiPic('clock'),chev:1,onclick:"go('adminLog',{target:'"+id+"'})"})
  ],t('admin.support'));
  return uiScreen({title:c.name||c.handle,body:uiStack('<p class="muted sm">'+esc(t('admin.cardNote',{h:c.handle}))+'</p>',tiles,plan,acc,feat,sup)});
}

/* ---------- 4 · the reason, before health data or an export ---------- */
/* The reason and the note live in memory only, so a tap on a reason (a redraw) keeps what was typed;
   nothing of it is stored or synced, and it is gone with the page. */
function admWhyPick(id,r){ADMR[id]=Object.assign({},ADMR[id],{reason:r});render()}
function admWhyNote(id,el){ADMR[id]=Object.assign({},ADMR[id],{note:el.value})}
function viewAdminWhy(p){
  const id=String((p&&p.id)||'').replace(/[^\w-]/g,''), ex=p&&p.m==='export';
  const c=ADMC['people/'+id]&&ADMC['people/'+id].data, h=c?c.handle:'';
  const r=ex?'legal':((ADMR[id]||{}).reason||'');
  const mark=on=>on?'<span class="k-value" aria-hidden="true">'+icon('check',18)+'</span>':'';
  const why=uiList(ex?[
    uiRow({label:t('admin.rLegal'),sub:t('admin.rLegalSub'),end:mark(true)})
  ]:[
    uiRow({label:t('admin.rRequest'),sub:t('admin.rRequestSub'),end:mark(r==='request'),attr:'aria-pressed="'+(r==='request')+'"',onclick:"admWhyPick('"+id+"','request')"}),
    uiRow({label:t('admin.rLegal'),sub:t('admin.rLegalSub'),end:mark(r==='legal'),attr:'aria-pressed="'+(r==='legal')+'"',onclick:"admWhyPick('"+id+"','legal')"})
  ],t('admin.reason'));
  const note=uiField({id:'adm_note',label:t('admin.noteLabel'),place:t('admin.notePh'),value:(ADMR[id]||{}).note||'',oninput:"admWhyNote('"+id+"',this)"});
  const what=uiList([
    uiRow({label:t('admin.willShow'),sub:ex?t('admin.xShowSub'):t('admin.willShowSub')}),
    uiRow({label:t('admin.neverH'),sub:t('admin.neverSub')})
  ]);
  return uiScreen({title:ex?t('admin.xTitle'):t('admin.hTitle'),
    body:uiStack('<p class="muted sm">'+esc(t('admin.hLead',{h:h}))+'</p>',why,note,what,'<p class="sm danger" id="adm_err" role="status" aria-live="polite"></p>'),
    bar:uiBtn(ex?t('admin.xGo'):t('admin.openGo'),"admOpen(this,'"+id+"',"+(ex?'true':'false')+')','primary')});
}
async function admOpen(btn,id,ex){
  const err=$('#adm_err'), f=$('#adm_note');
  const reason=ex?'legal':((ADMR[id]||{}).reason||''), note=f?f.value.trim():'';
  const say=code=>{if(err)err.textContent=ADM_ERR[code]?ADM_ERR[code]():t('admin.failed')};
  if(err)err.textContent='';
  if(!reason)return say('admin.reason');
  if(!note)return say('admin.note');
  try{
    const d=await uiBusy(btn,()=>api('admin/people/'+id+(ex?'/export':'/health'),{method:'POST',body:{reason:reason,note:note}}));
    const c=ADMC['people/'+id]&&ADMC['people/'+id].data, h=c?c.handle:id;
    if(ex){
      const blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json'}), a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='overhuman-account-'+h+'-'+today()+'.json';
      document.body.appendChild(a);a.click();a.remove();
      toast(t('admin.xDone'),{kind:'ok'});
      return;
    }
    ADMH={id:id,handle:h,data:d};
    delete ADMR[id];
    go('adminData',{id:id});
  }catch(e){say(e&&(e.code||(e.data&&e.data.error)))}
}

/* ---------- the health summary, drawn from memory and dropped ---------- */
function viewAdminData(p){
  admAccount();
  const id=String((p&&p.id)||'');
  if(!ADMH||ADMH.id!==id)return uiScreen({title:t('admin.hTitle'),body:'<p class="sm muted">'+esc(t('admin.dGone'))+'</p>'});
  const d=ADMH.data;
  if(!d.copy)return uiScreen({title:t('admin.dTitle',{h:ADMH.handle}),body:'<p class="sm muted">'+esc(t('admin.dNoCopy'))+'</p>'});
  const L=d.lists||{}, span=x=>x&&x.first?t('admin.span',{a:fmtDate(x.first),b:fmtDate(x.last)}):'';
  const lrow=(k,label)=>uiRow({label:label,rawSub:1,sub:span(L[k]),value:fmtNum((L[k]||{}).n||0)});
  return uiScreen({title:t('admin.dTitle',{h:ADMH.handle}),body:uiStack(
    uiList([lrow('sessions',t('admin.lSessions')),lrow('food',t('admin.lFood')),lrow('weighins',t('admin.lWeighins')),lrow('measurements',t('admin.lMeasure')),
      lrow('activities',t('admin.lActs')),lrow('water',t('admin.lWater')),lrow('soreness',t('admin.lSore'))],t('admin.dLists')),
    (d.sessions||[]).length?uiList(d.sessions.map(s=>uiRow({label:s.name||'—',rawSub:1,sub:fmtDate(s.date),value:t('admin.sets',{n:s.sets})})),t('admin.dLatest')):'',
    (d.journal||[]).length?uiList(d.journal.map(j=>uiRow({label:admDay(j.at)+' '+admTime(j.at),rawSub:1,
      sub:Object.keys(j).filter(k=>k!=='at').map(k=>k+': '+(Array.isArray(j[k])?j[k].join(', '):j[k])).join(' · ')})),t('admin.dJournal')):'')});
}

/* ---------- 5 · the access log ---------- */
function admLogRow(r){
  const sc=String(r.scope||''), what=sc==='aggregate'?t('admin.sAggregate'):sc==='account'?t('admin.sAccount'):sc==='health'?t('admin.sHealth'):sc==='export'?t('admin.sExport'):/^health:session:/.test(sc)?t('admin.sSession'):sc;
  const route=String(r.route||''), sec={overview:'admin.overview',growth:'admin.overview',people:'admin.people',locations:'admin.where',sync:'admin.sync',ai:'admin.ai',garmin:'',push:'admin.push',access:'admin.log','pro/items':'admin.pro','pro/given':'give.title','pro/grant':'give.logGave','pro/revoke':'give.logBack'}[route];
  const who=r.handle?' · @'+r.handle:'';
  const label=route==='garmin'?ADM_GARMIN:sec?t(sec)+who:sc==='account'?t('admin.card')+who:sc==='export'?t('admin.lExport')+who:t('admin.lHealth')+who;
  const why=r.reason==='request'?t('admin.rReq'):r.reason==='legal'?t('admin.rLaw'):'';
  return uiRow({label:label,rawSub:1,sub:[admTime(r.at),what,why,route==='pro/grant'?giveLogSay(r.note):r.note||''].filter(Boolean).join(' · '),value:r.n>1?'×'+r.n:''});
}
function viewAdminLog(p){
  const target=String((p&&p.target)||'').replace(/[^\w-]/g,''), route='access'+(target?'?target='+target:'');
  const d=admData(route);
  if(!d)return uiScreen({title:t('admin.log'),body:admWait(route)});
  const days={};
  (d.rows||[]).forEach(r=>{const k=new Date(r.at).toDateString();(days[k]=days[k]||[]).push(r)});
  const now=new Date(), yest=new Date(Date.now()-864e5);
  const head=k=>k===now.toDateString()?t('admin.dToday'):k===yest.toDateString()?t('admin.dYesterday'):fmtDate(new Date(k));
  return uiScreen({title:t('admin.log'),body:uiStack('<p class="muted sm">'+esc(t('admin.logLead'))+'</p>',
    Object.keys(days).map(k=>uiList(days[k].map(admLogRow),head(k))).join('')||'<p class="sm muted">'+esc(t('admin.nobody'))+'</p>')});
}

/* ---------- what Pro contains ----------
   Ivan, 22 Dec: «Я буду бачити весь список, що входить в Pro, і якщо щось що не входить, я виключу звідти». The rows are
   the server's list (worker/billing.js PRO_ITEMS) and nothing else, so an item is never written down twice; here are
   only its words. On: only with Pro. Off: free for everybody, from the next request. */
const ADM_PRO={explain:()=>t('admin.itExplain'),weekly:()=>t('admin.itWeekly'),swap:()=>t('admin.itSwap'),draft:()=>t('admin.itDraft'),label:()=>t('admin.itLabel'),
  meal:()=>t('admin.itMeal'),voice:()=>t('admin.itVoice'),bodyfat:()=>t('admin.itFat'),mesocycles:()=>t('admin.itMeso'),programmes:()=>t('admin.itProg'),workouts:()=>t('admin.itStw'),exercises:()=>t('admin.itEx'),gyms:()=>t('admin.itGym'),recipes:()=>t('admin.itRec'),statsMonths:()=>t('admin.itStats'),periods:()=>t('admin.itPer'),year:()=>t('admin.itYear'),strength:()=>t('admin.itStr'),start:()=>t('admin.itStart'),startWeeks:()=>t('admin.itStartW'),api:()=>t('admin.itApi'),integrations:()=>t('admin.itConn')};
const ADM_PRO_UPTO=n=>t('admin.itProgN',{n:n});
const ADM_PRO_N={mesocycles:n=>t('admin.itMesoN',{n:n}),workouts:ADM_PRO_UPTO,exercises:ADM_PRO_UPTO,gyms:ADM_PRO_UPTO,recipes:ADM_PRO_UPTO,programmes:n=>t('admin.itProgN',{n:n}),statsMonths:n=>t('admin.itStatsN',{n:n}),startWeeks:n=>t('admin.itStartWN',{n:n}),integrations:n=>t('admin.itConnN',{n:n})};
function viewAdminPro(){
  const d=admData('pro/items');
  if(!d)return uiScreen({title:t('admin.pro'),body:admWait('pro/items')});
  const row=x=>switchRow(ADM_PRO[x.k]?ADM_PRO[x.k]():x.k,x.pro,"admProSet.bind(null,'"+String(x.k).replace(/\W/g,'')+"')",
    {sub:!x.pro?t('admin.itFree'):x.free&&ADM_PRO_N[x.k]?ADM_PRO_N[x.k](x.free):t('admin.itOnly')});
  const part=(num,h,foot)=>stGroup(h,(d.items||[]).filter(x=>!!x.free===num).map(row),foot);
  return uiScreen({title:t('admin.pro'),body:stPage([part(false,t('admin.proAi')),part(true,t('admin.proNum'),t('admin.proFoot'))])});
}
/* Drawn at once, put back when the server says no. */
async function admProSet(k,v){
  const c=ADMC['pro/items'], x=c&&c.data&&c.data.items.find(i=>i.k===k); if(!x)return;
  const was=x.pro; x.pro=v==='1'; render();
  try{const d=await api('admin/pro/switch',{method:'POST',body:{k:k,pro:x.pro}});ADMC['pro/items']={at:Date.now(),data:d};proLoad()}
  catch(e){x.pro=was;toast(t('admin.failed'),{kind:'bad'})}
  renderBg();
}

/* ---------- the other sections ---------- */
function viewAdminSec(p){
  const s=['locations','sync','ai','garmin','push'].indexOf(p&&p.s)>=0?p.s:'sync';
  const title={locations:'admin.where',sync:'admin.sync',ai:'admin.ai',garmin:'',push:'admin.push'}[s];
  const name=s==='garmin'?ADM_GARMIN:t(title);
  const d=admData(s);
  if(!d)return uiScreen({title:name,body:admWait(s)});
  const r=(l,v,sub)=>uiRow({label:l,value:v==null?'':String(v),rawSub:1,sub:sub||''});
  const person=x=>uiRow({label:'#'+String(x.id).slice(0,8),rawSub:1,sub:x.sub||'',value:x.value,chev:1,onclick:"go('adminPerson',{id:'"+String(x.id).replace(/[^\w-]/g,'')+"'})"});
  let body='';
  if(s==='sync')body=uiStack(uiList([r(t('admin.copies'),fmtNum(d.copies)),r(t('admin.size'),admMb(d.bytes)+' '+t('admin.mb')),r(t('admin.stuck'),fmtNum(d.stuck),t('admin.stuckSub'))]),
    (d.biggest||[]).length?uiList(d.biggest.map(x=>person({id:x.id,value:admMb(x.bytes)+' '+t('admin.mb'),sub:admAgo(x.updated_at)})),t('admin.biggest')):'');
  else if(s==='ai')body=uiStack(
    uiList([r(t('admin.sToday'),admUsd(d.spend.today.usd)),r(t('admin.s7'),admUsd(d.spend.d7.usd)),r(t('admin.s30'),admUsd(d.spend.d30.usd))],t('admin.spend')),
    (d.d30.kind||[]).length?uiList(d.d30.kind.map(k=>r(k.key||'—',admUsd(k.usd),fmtNum(k.calls))),t('admin.byFeature')):'',
    (d.top||[]).length?uiList(d.top.map(x=>person({id:x.id,value:admUsd(x.usd),sub:fmtNum(x.calls)})),t('admin.topAcc')):'',
    uiList(Object.keys(d.limits||{}).map(k=>r(k,fmtNum(d.limits[k]))),t('admin.limits')),
    r(t('admin.alerts'),fmtNum((d.alerts||[]).length)));
  else if(s==='garmin')body=uiStack(uiList([r(t('admin.connected'),fmtNum(d.active)+' / '+fmtNum(d.cap)),
      r(t('admin.waitlist'),fmtNum(d.waitlist.n),t('admin.invited',{n:d.waitlist.invited})),
      r(t('admin.waiting'),fmtNum(d.events.waiting)),r(t('admin.failedEv'),fmtNum(d.events.failed)),r(t('admin.purges'),fmtNum(d.purges))]),
    (d.events.errors||[]).length?uiList(d.events.errors.map(e=>r(e.kind,'',admAgo(e.at)+' · '+e.error)),t('admin.errors')):'');
  else if(s==='push')body=uiList([r(t('admin.pAccounts'),fmtNum(d.accounts)),r(t('admin.pDevices'),fmtNum(d.devices)),
      r(t('admin.reminders'),fmtNum(Object.values(d.reminders||{}).reduce((a,b)=>a+b,0)),Object.keys(d.reminders||{}).map(k=>k+' '+d.reminders[k]).join(' · ')),
      r(t('admin.plans'),fmtNum(Object.values(d.plans||{}).reduce((a,b)=>a+b,0)),Object.keys(d.plans||{}).map(k=>k+' '+d.plans[k]).join(' · ')),
      r(t('admin.supps'),fmtNum(d.supps)),r(t('admin.weekly'),fmtNum(d.weekly))]);
  else body=admPlaces(d);
  return uiScreen({title:name,body:body});
}
/* Cities by name from the app's own list (loaded on demand); countries are
   the sums of the cities shown, so no country under five is ever named either. */
function admPlaces(d){
  if(typeof locLoad==='function'&&!LOC_CITIES&&!LOC_LOADERR)locLoad().then(function(){renderBg()});
  const by={};(LOC_CITIES||[]).forEach(c=>{by[c[0]]=c});
  const cities=(d.cities||[]).map(c=>{const x=by[c.city_id];return{name:x?locRowName(x):t('admin.cityId',{id:c.city_id}),cc:x?x[4]:'',n:c.n}});
  const cc={};cities.forEach(c=>{if(c.cc)cc[c.cc]=(cc[c.cc]||0)+c.n});
  const ccRows=Object.keys(cc).filter(k=>cc[k]>=(d.k||5)).sort((a,b)=>cc[b]-cc[a]).map(k=>uiRow({label:locCountryName(k)||k,value:fmtNum(cc[k])}));
  return uiStack(
    ccRows.length?uiList(ccRows,t('admin.countries')):'',
    uiList(cities.map(c=>uiRow({label:c.name,value:fmtNum(c.n)})).concat(
      d.other?[uiRow({label:t('admin.otherCities'),value:fmtNum(d.other)})]:[],
      [uiRow({label:t('admin.notSet'),value:fmtNum(d.unset)})]),t('admin.cities')));
}
