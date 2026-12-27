/* OVERHUMAN — a person's profile as others see it (Ivan, 27 Dec, of the picture «maket-6»: «Гарно»).

   One set of blocks for three places: a friend's profile (viewFriend, ui/crew-look.js, draws through pvPage), someone
   found in the search, and one's own as a preview with the eyes (ui/screen-profvis.js). Each block is drawn from what
   the server served (worker/profile.js) and is absent where nothing came: the screen never says that something is
   hidden. Until the answer arrives, or with no connection, the profile is what the friends list and the feed on this
   phone already say, as before. */
const PROFV={};                    // nickname → {data, at, busy, err}
const PV_FRESH=60*1000;
/* What was read belongs to the account that read it: another one signed in on this phone starts from nothing. */
let PVTOK='';
function pvAccount(){
  const now=(CL().token||'');if(now===PVTOK)return;
  PVTOK=now;Object.keys(PROFV).forEach(function(h){delete PROFV[h]});PVW={h:'',rows:null,total:0,busy:false,err:false};
}

function pvLoad(h){
  pvAccount();
  const c=PROFV[h]||(PROFV[h]={});
  if(c.busy||(c.at&&Date.now()-c.at<PV_FRESH)||!signedIn()||!h)return c;
  c.busy=true;
  setTimeout(async function(){
    try{c.data=(await api('profile?handle='+encodeURIComponent(h))).profile||null;c.err=null}
    catch(e){c.err=e;if(e&&e.status===404)c.data=null}
    c.at=Date.now();c.busy=false;
    const top=NAV.length?NAV[NAV.length-1]:null;
    if(top&&(top.screen==='friend'||top.screen==='friendProg')&&String((top.params||{}).handle||'')===h)renderBg();
  },0);
  return c;
}
/* The friendship or the follow has changed: asked again at once. */
function pvAgain(h){if(PROFV[h])PROFV[h].at=0}

/* ---------- the blocks ---------- */
const PV_NAMES={stats:'profvis.stats',program:'profvis.prog',prog:'profvis.prog',sports:'profvis.sports',history:'profvis.hist',hist:'profvis.hist',photo:'profvis.k.photo',bio:'profvis.k.bio',
  pron:'profvis.k.pron',online:'profvis.k.online',city:'profvis.k.city',fig:'profvis.k.fig',compare:'profvis.k.compare',plan:'profvis.k.plan',pdays:'profvis.k.pdays',pweek:'profvis.k.pweek',
  padd:'profvis.k.padd',wex:'profvis.k.wex',wsets:'profvis.k.wsets',wpr:'profvis.k.wpr',wtime:'profvis.k.wtime',wprog:'profvis.k.wprog'};
/* A form chosen from the list travels as its key and is read in the reader's own language; one's own words stay as written. */
const PV_PRON_NAMES={she:'profvis.pron.she',he:'profvis.pron.he',they:'profvis.pron.they',shethey:'profvis.pron.shethey',hethey:'profvis.pron.hethey'};
function pvPronText(v){return PV_PRON_NAMES[v]?t(PV_PRON_NAMES[v]):String(v||'').replace(/^~/,'')}
/* The top of a profile takes the colour of the first sport it shows, with up to three of them standing on it (Ivan,
   27 Dec: «Додати трошки більше дизайну, кольорів і зробити це цікавішим»). No sport shown: the gym's colour, no figure. */
function pvCover(sp){
  return'<div class="pv-cover" aria-hidden="true">'+sp.slice().reverse().map(k=>'<img src="'+sportBigSrc(k)+'" alt="" decoding="async"'+sportAttr(k)+'>').join('')+'</div>';
}
function pvHero(p){
  const on=clOnline(p.handle)||(p.last_seen&&Date.now()-p.last_seen<CL_ONLINE);
  const since=p.since?t('crewlook.prof.since',{date:new Date(p.since).toLocaleDateString(LOC(),{day:'numeric',month:'short',year:'numeric'})}):'';
  const city=p.city?(p.city.city?t('location.place',{city:locCityLabel(p.city),country:locCountryName(p.city.country)}):locCountryName(p.city.country)):'';
  const name='<b class="cl-pname">'+usr(clName(p))+'</b>';
  const sp=(p.sports||[]).filter(k=>k!=='other'&&sportBigSrc(k)).slice(0,3);
  return'<div class="cl-phero pv-hero"'+sportAttr(sp[0]||'gym')+'>'+pvCover(sp)+avaFor(p.handle,clName(p),p.ava!=null?p.ava:p.known?clAvaV(p.handle):0,'cl-ava cl-pava')+
    '<div class="pv-who">'+(p.pro?'<span class="k-named">'+name+uiPro({in:true})+'</span>':proName(p.handle,name))+
      '<span class="cl-h">@'+usr(p.handle)+'</span>'+
      (p.pron||city?'<span class="pv-tags">'+(p.pron?'<span class="pv-pron">'+usr(pvPronText(p.pron))+'</span>':'')+(city?'<span class="pv-city" translate="no">'+icon('pin',14)+esc(city)+'</span>':'')+'</span>':'')+
      (on?'<span class="cl-pstat"><span class="cl-pdot" aria-hidden="true"></span>'+esc(t('crewlook.online'))+'</span>':'')+(since?'<span class="cl-pstat">'+esc(since)+'</span>':'')+
    '</div>'+(p.bio?'<p class="pv-bio">'+usr(p.bio)+'</p>':'')+'</div>';
}
function pvAct(ic,label,full,js,main,cls){
  return'<button type="button" class="pv-act'+(main?' primary':'')+(cls?' '+cls:'')+'" aria-label="'+uiAttr(full)+'" onclick="'+uiAttr(js)+'">'+icon(ic,22)+'<span>'+esc(label)+'</span></button>';
}
function pvSec(k,body,o){
  o=o||{};
  return'<section class="pv-sec" data-k="'+k+'"><div class="pv-sh"><h3>'+esc(t(PV_NAMES[k]))+'</h3>'+(o.right||'')+'</div>'+
    (o.dim?'<div class="pv-dim">'+body+'</div>':body)+'</section>';
}
function pvStatsHtml(s){
  const c=(n,k,ic,hue)=>'<div class="pv-c-'+hue+'"><i class="pv-ci" aria-hidden="true">'+icon(ic,20)+'</i><b>'+n+'</b><span>'+esc(t(k,{n:n}).replace(String(n),'').trim())+'</span></div>';
  return'<div class="pv-st">'+c(s.n,'profvis.st.n','barbell','n')+(s.prs!=null?c(s.prs,'profvis.st.prs','star','prs'):'')+c(s.weeks,'profvis.st.weeks','flame','weeks')+'</div>';
}
function pvProgHtml(g,btns){
  const w=g.week&&g.week.of?g.week:null; let bar='';
  if(w)for(let i=1;i<=w.of;i++)bar+='<i><b style="width:'+(i<w.w?100:i===w.w?w.pct:0)+'%"></b></i>';
  return'<div class="pv-prog"><div class="pv-ph">'+shareTile({name:g.name,color:g.color,icon:g.icon})+'<div><b>'+usr(tr(g.name))+'</b>'+
    (g.goal?'<span>'+esc(t('plans.goalIs',{goal:''}))+usr(g.goal)+'</span>':'')+'<span>'+esc(t('plans.perWeek',{n:g.days}))+'</span></div></div>'+
    (w?'<div class="pv-pw"><span class="plwks" aria-hidden="true">'+bar+'</span><span>'+esc(t('profvis.prog.week',{w:w.w,of:w.of}))+'</span></div>':'')+
    (btns?'<div class="pv-pb">'+btns+'</div>':'')+'</div>';
}
function pvSportsHtml(list){
  return'<div class="frstrip pv-strip">'+list.filter(k=>k!=='other'&&(k==='gym'||smoDef(k))).map(k=>
    '<div class="pv-sp"'+sportAttr(k)+'><img src="'+sportBigSrc(k)+'" alt="" loading="lazy"><b>'+esc(smoName(k))+'</b></div>').join('')+'</div>';
}
/* A workout: when, what, which muscles, how much, on its owner's mannequin. A tap opens the post, where it may. */
function pvWork(w,open){
  const ex=w.exercises||[], mus=[];
  ex.forEach(x=>{const e=x.id&&exById(x.id);((e&&e.pri)||[]).slice(0,1).forEach(k=>{if(MUS[k]&&mus.indexOf(k)<0)mus.push(k)})});
  const bits=[w.duration_min?feedDur(w.duration_min):'',w.sets?t('crew.nSets',{n:w.sets}):'',w.volume_kg?t('crew.kg',{n:Math.round(w.volume_kg).toLocaleString(LOC())}):''].filter(Boolean);
  const title=frTitle(w), body='<span class="pv-hx"><span>'+esc(fmtD(w.date))+(w.meso?' · '+usr(tr(w.meso)):'')+'</span><b>'+usr(title)+'</b>'+
    (mus.length?'<span>'+esc(mus.slice(0,3).map(mn).join(', '))+'</span>':'')+(bits.length?'<span>'+esc(bits.join(' · '))+'</span>':'')+
    (w.prs?'<span class="pv-pr">'+icon('star',16)+esc(t('profvis.prs',{n:w.prs}))+'</span>':'')+'</span>'+(ex.length?frFig(w):'');
  const cls='pv-h'+(ex.length?'':' plain');
  return open?'<button type="button" class="'+cls+'" data-w="'+uiAttr(w.id)+'" aria-label="'+uiAttr(t('crew.post.open',{title:title}))+'" onclick="postOpen(\''+uiAttr(w.id)+'\')">'+body+'</button>':
    '<article class="'+cls+'">'+body+'</article>';
}
const pvHistHtml=(rows,open)=>'<div class="frstrip pv-strip">'+rows.map(w=>pvWork(w,open)).join('')+'</div>';

/* ---------- somebody's profile ---------- */
/* What this phone knows without asking: the friends list and the feed. */
function pvKnown(h,q){
  const f=clProfWho(h,q.name), friend=f.status==='accepted', feed=clFeedList(), mine=feed?feed.filter(w=>w.handle===h):null;
  const known=friend||!!q.follow;
  return Object.assign({},f,{known:known,rel:friend?'friend':q.follow?'follower':'',follow:q.follow?'accepted':'none',
    chat:friend?'friend':mine&&mine[0]?mine[0].chat:q.chat||'',compare:known,history:mine?{rows:mine.slice(0,10),total:mine.length}:null,waits:mine===null});
}
function pvPage(q){
  const h=String((q||{}).handle||''), c=pvLoad(h), d=c.data;
  if(d===null&&!pvKnown(h,q||{}).known)return'<div class="cl-root cl-clean cl-prof">'+uiScreen({body:'<p class="cl-quiet">'+esc(t('profvis.gone'))+'</p>'})+'</div>';
  const p=d?Object.assign({known:d.rel!=='stranger',status:d.rel==='friend'?'accepted':''},d):pvKnown(h,q||{}), friend=p.rel==='friend', B=[pvHero(p)];
  if(!d&&!p.rel){
    B.push(c.err?uiStack('<p class="cl-quiet">'+esc(t(c.err.status===429?'profvis.many':'profvis.loadErr'))+'</p>',uiBtn(t('profvis.retry'),"pvAgain('"+esc(h)+"');render()")):uiSkel(2));
  }else B.push(pvActs(p));
  const muted=typeof safMuted==='function'&&safMuted(h);
  if(p.stats)B.push(pvSec('stats',pvStatsHtml(p.stats)));
  if(p.program)B.push(pvSec('prog',pvProgHtml(p.program,p.program.pack?pvProgBtns(p):'')));
  if(p.sports&&p.sports.length)B.push(pvSec('sports',pvSportsHtml(p.sports)));
  if(p.known||p.history){
    const H=p.history, n=H?H.total:0;
    B.push(pvSec('hist',muted?uiStack('<p class="cl-quiet cl-muted">'+esc(t('crewlook.prof.muted'))+'</p>',uiBtn(t('crewlook.prof.unmute'),"SAF={handle:'"+esc(h)+"',kind:'user'};safMute(false,this)")):
      !H&&(p.waits||(!d&&c.busy))?uiSkel(2):!H||!H.rows.length?'<p class="cl-quiet">'+esc(t('crewlook.prof.noWorkouts'))+'</p>':pvHistHtml(H.rows,p.known),
      {right:d&&n>1&&!muted?'<button type="button" class="pv-all" onclick="go(\'friendWork\',{handle:\''+esc(h)+'\'})">'+esc(t('profvis.hist.all',{n:n}))+icon('fwd',14)+'</button>':''}));
  }
  if(p.limited)B.push('<p class="cl-quiet">'+esc(t('profvis.limited'))+'</p>');
  const rel=CL_REL[h]||p.follow;
  return'<div class="cl-root cl-clean cl-prof">'+uiScreen({right:friend?clMore(p,true):safMenu({handle:h,name:clName(p),kind:'user',follow:rel==='accepted'||rel==='pending'},{cls:'cl-more'}),
    body:'<div class="pv-page">'+B.filter(Boolean).join('')+'</div>'})+'</div>';
}
/* A friend: write, invite, compare. Anyone else: add as a friend first, and what the follow allows. */
function pvActs(p){
  const h=esc(p.handle), cmp=p.compare?pvAct('barbell',t('profvis.vs'),t('compete.vs.open'),"cpVsOpen('"+h+"')",false,'cp-vsentry'):'';
  if(p.rel==='friend')return'<div class="pv-acts">'+pvAct('comment',t('crewlook.message'),t('crewlook.message'),"clProfChat('"+h+"')",true)+
    pvAct('calendar',t('profvis.call'),t('crewlook.prof.call'),"newInvite('"+h+"')")+cmp+'</div>';
  const rel=CL_REL[p.handle]||p.follow||'none', r=p.relation;
  return uiStack(r==='incoming'?uiBtn(t('profvis.accept'),"pvFriend('"+h+"',true,this)",'primary'):r==='sent'?'<p class="cl-quiet">'+esc(t('profvis.sent'))+'</p>':
      r==='none'?uiBtn(t('profvis.add'),"pvFriend('"+h+"',false,this)",'primary'):'',
    rel==='none'?uiBtn(t('crew.find.follow'),"clFollow('"+h+"',this)",r?'':'primary'):clFollowActs(p.handle,rel,p.chat).replace('k-btn primary',r==='none'||r==='incoming'?'k-btn':'k-btn primary'),
    rel==='accepted'?'<div class="pv-acts one">'+cmp+'</div>':'');
}
async function pvFriend(h,yes,el){
  try{
    const r=await uiBusy(el,function(){return yes?api('friends/respond',{method:'POST',body:{handle:h,accept:true}}):api('friends/request',{method:'POST',body:{handle:h}})});
    const now=yes||r.status==='accepted', c=PROFV[h], u=typeof CL_LOOK!=='undefined'&&CL_LOOK[h];
    if(c&&c.data)c.data.relation=now?'friends':'sent';
    if(u)u.relation=now?'friends':'sent';
    if(now){CREWDATA.friends=undefined;CREWDATA.feed=undefined;pvAgain(h)}
    toast(t(now?'crew.nowFriends':'crew.requestSent'),{kind:'ok'});render();
  }catch(e){toast(e.code==='block.first'?t('crew.blockFirst'):t('crew.err.other'),{kind:'warn'})}
}

/* ---------- the programme of a friend ----------
   The page a sent programme has (ui/program-send.js), under an id made of the person and the programme itself: once
   they change it, it can be added again. */
function pvProgId(h,pack){return'pf_'+h+'_'+pvSig(pack).replace('.','_')}
function pvProgHold(p){const id=pvProgId(p.handle,p.program.pack);SHARED[id]={id:id,pack:p.program.pack,from:{handle:p.handle,name:clName(p)}};return id}
function pvProgBtns(p){
  const id=pvProgHold(p);
  return uiBtn(t('profvis.prog.view'),"go('friendProg',{handle:'"+esc(p.handle)+"'})")+(p.program.add?shareAddBtn(id,1,0,t('profvis.prog.add')).replace('k-btn primary','k-btn'):'');
}
function viewFriendProg(q){
  const h=String((q||{}).handle||''), d=pvLoad(h).data, g=d&&d.program;
  if(!g||!g.pack)return uiScreen({title:t('progshare.title'),body:d===undefined?uiWait(t('progshare.open')):'<p class="muted sm">'+esc(t('profvis.gone'))+'</p>'});
  const id=pvProgHold(d);
  return uiScreen({title:t('progshare.title'),body:shareProgBody(g.pack.programs[0],SHARED[id].from),bar:g.add?shareAddBtn(id,1,0,t('profvis.prog.add')):''});
}

/* ---------- every workout ---------- */
let PVW={h:'',rows:null,total:0,busy:false,err:false};
async function pvWorkLoad(){
  const s=PVW; if(s.busy)return; s.busy=true;s.err=false;
  try{
    const r=await api('profile/history?handle='+encodeURIComponent(s.h)+'&from='+(s.rows||[]).length), had={};
    (s.rows||[]).forEach(w=>{had[w.id]=1});
    s.rows=(s.rows||[]).concat((r.rows||[]).filter(w=>!had[w.id]));s.total=r.rows&&r.rows.length?r.total:s.rows.length;
  }catch(e){s.err=true}
  s.busy=false;if(PVW===s)renderBg();
}
function viewFriendWork(q){
  pvAccount();
  const h=String((q||{}).handle||''), d=(PROFV[h]||{}).data;
  if(PVW.h!==h||(!PVW.rows&&!PVW.busy&&!PVW.err)){PVW={h:h,rows:null,total:0,busy:false,err:false};setTimeout(pvWorkLoad,0)}
  const s=PVW, open=!d||d.rel!=='stranger';
  return'<div class="cl-root cl-clean">'+uiScreen({title:t('profvis.hist'),body:uiStack(
    s.rows?'<div class="pv-list">'+s.rows.map(w=>pvWork(w,open)).join('')+'</div>':s.err?'':uiSkel(4),
    s.err?uiStack('<p class="cl-quiet">'+esc(t('profvis.loadErr'))+'</p>',uiBtn(t('profvis.retry'),'pvWorkLoad();render()')):
    s.rows&&s.rows.length<s.total?uiBtn(t('profvis.hist.more'),'uiBusy(this,pvWorkLoad)'):'')})+'</div>';
}
