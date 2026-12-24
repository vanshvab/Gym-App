/* OVERHUMAN — sending a program or a folder of them, and what the other person sees.

   Ivan, 23 Dec 2026: friends and a link, «потрібна змога просто переглянути та окремо кнопка додати», «також можливість
   скидати вск папками»; approved on the drawing («так»). Three places:
     progSendSheet   who to: friends, or a link that can be turned off
     shareCard       the card in the thread (drawn by crew-look.js clThread): View, and Add beside it
     viewShared      the page: every day and exercise; nothing is added until Add is tapped. The same page stands behind
                     a link, before an account (viewShareLand, reached through ST.invite — ui/crew-look.js) */
let PSEND=null;                    // the open sheet: {kind, id, notes, who, links, sent, step}
const SHARED={};                   // what was opened this visit: {<share id>: {pack, from} | {gone} | {err}}

/* ---------- sending ---------- */
function progSendSheet(kind,id){
  if(!sharePackOf(kind,id)){toast(t('progshare.empty'),{kind:'warn'});return}
  PSEND={kind:kind,id:id,notes:false,who:undefined,links:[],sent:{}};
  psDraw();psLoad();
}
const psOpen=s=>PSEND===s&&!!document.querySelector('#scrim .ps-sheet');
const psName=()=>PSEND.kind==='folder'?planFolderById(PSEND.id).name:tr(ST.mesos.find(m=>m.id===PSEND.id).name);   // a ready program's name is shown in the reader's language
const psPack=()=>sharePackOf(PSEND.kind,PSEND.id,PSEND.notes);
async function psLoad(){
  const s=PSEND; s.who=undefined;psDraw();
  try{
    const r=await Promise.all([api('messages'),api('share/link')]);
    s.who=r[0].threads||[];s.links=r[1].links||[];
  }catch(e){s.who=null}
  if(psOpen(s)&&!s.step)psDraw();
}
function psShow(title,body){sheet('<div class="ps-sheet"><div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(title)+'</h3></div>'+uiStack.apply(null,body.filter(Boolean))+'</div>')}
function psDraw(){
  const s=PSEND, pack=psPack(), link=shareLinkable(pack), out=pack.programs.length-link.length;
  s.step='';
  const who=s.who===undefined?uiWait(t('progshare.loading')):
    s.who===null?'<p class="muted sm">'+esc(t('progshare.loadBad'))+'</p>'+uiBtn(t('progshare.retry'),'psLoad()'):
    !s.who.length?'<p class="muted sm">'+esc(t('progshare.noFriends'))+'</p>':
    uiList(s.who.map((x,i)=>uiRow({raw:true,pic:avaFor(x.handle,x.name||x.handle,0,'cl-ava'),label:usr(x.name||x.handle),sub:'@'+usr(x.handle),
      value:s.sent[x.handle]?esc(t('progshare.sent')):'',chev:!s.sent[x.handle],attr:'data-to="'+esc(x.handle)+'"'+(s.sent[x.handle]?' disabled':''),onclick:'psAsk('+i+')'})),t('progshare.friends'));
  psShow(t('progshare.who'),['<p class="tiny muted">'+esc(psName())+'</p>',
    shareHasNotes(s.kind,s.id)?switchRow(t('progshare.notes'),s.notes,'psNotes',{sub:t('progshare.notesSub')}):'',who,
    uiList([uiRow({raw:true,cls:'wk-wrap',attr:'id="pslink"'+(link.length?'':' disabled'),pic:uiPic('send'),label:esc(t('progshare.link')),
      sub:esc(!link.length?t('progshare.linkNo'):out?t('progshare.linkSome',{n:out}):t('progshare.linkSub')),chev:!!link.length,onclick:'psAsk(-1)'})]
      .concat(s.links.length?[uiRow({raw:true,attr:'id="pslinks"',pic:uiPic('copy'),label:esc(t('progshare.links')),value:String(s.links.length),chev:true,onclick:'psLinks()'})]:[]))]);
}
function psNotes(v){PSEND.notes=v==='1';psDraw()}
/* A program that may be somebody else's is asked about first; i is the friend's place in the list, -1 the link. */
function psAsk(i){
  const s=PSEND, pack=psPack(), ask=shareAsk(i<0?{programs:shareLinkable(pack)}:pack);
  if(!ask.length||s.mine){psGo(i);return}
  s.step='ask';
  psShow(t(ask.length>1?'progshare.mineQn':'progshare.mineQ'),['<p class="sm" style="overflow-wrap:anywhere">'+esc(t('progshare.mineWhy',{names:ask.map(p=>'«'+tr(p.name)+'»').join(', ')}))+'</p>',
    uiBtn(t('progshare.mineYes'),'PSEND.mine=true;psGo('+i+',this)','primary',' id="psmine"'),uiBtn(t('progshare.back'),'psDraw()')]);
}
function psErr(e){
  const k={'chat.ask':'progshare.errAsk','share.big':'progshare.errBig','share.links':'progshare.errLinks','text.sexual':'progshare.errText','text.abuse':'progshare.errAbuse','social.many':'progshare.errMany'}[e&&e.code];
  if(k||!(typeof safModErr==='function'&&safModErr(e)))toast(t(k||'progshare.err'),{kind:'warn'});
}
async function psGo(i,el){
  if(PSEND.busy)return;
  const s=PSEND, to=i<0?null:s.who[i], pack=psPack(), name=psName();
  if(i<0){pack.programs=shareLinkable(pack)}
  const row=el||document.querySelector(to?'#scrim [data-to="'+to.handle+'"]':'#pslink');
  if(row)row.disabled=true;
  s.busy=true;
  try{
    if(to){
      await api('share/send',{method:'POST',body:{to:to.handle,pack:pack,body:t(pack.folder?'progshare.msgFolder':'progshare.msg',{name:name})}});
      s.sent[to.handle]=1;toast(t('progshare.sent'),{kind:'ok',sub:to.name||to.handle});
      if(psOpen(s))psDraw();
    }else{
      const r=await api('share/link',{method:'POST',body:{ref:s.id,pack:pack}}), had=s.links.find(x=>x.id===r.id);
      if(!had)s.links.unshift({id:r.id,token:r.token,meta:shareMeta(pack)});
      if(psOpen(s))psLink(r.id);
    }
  }catch(e){psErr(e);if(psOpen(s))psDraw()}
  s.busy=false;
}
/* ---------- a link of one's own ---------- */
const psUrl=l=>location.origin+'/?prog='+l.token;
const psLinkOf=id=>PSEND.links.find(x=>x.id===id);
function psLinks(){
  PSEND.step='links';
  psShow(t('progshare.links'),[uiList(PSEND.links.map(l=>uiRow({raw:true,pic:planTile(planIconOk(l.meta.icon)||(l.meta.folder?'folder':'meso'),planColorOk(l.meta.color)),
    label:usr(shareNm(l.meta)),sub:esc(shareSub(l.meta)),chev:true,onclick:"psLink('"+l.id+"')"}))),uiBtn(t('progshare.back'),'psDraw()')]);
}
function psLink(id){
  const l=psLinkOf(id); if(!l){psDraw();return}
  PSEND.step='link';
  psShow(t('progshare.linkT',{name:shareNm(l.meta)}),['<p class="sm muted">'+esc(t('progshare.linkWhat'))+'</p>','<p class="cl-link">'+esc(psUrl(l))+'</p>',
    '<div class="cl-invacts">'+uiBtn(t('progshare.shareIt'),"psShare('"+id+"')",'primary')+uiBtn(t('progshare.copy'),"psCopy('"+id+"')")+'</div>',
    uiBtn(t('progshare.off'),"psOffAsk('"+id+"')",'ghost sm',' id="psoff"')]);
}
async function psShare(id){
  const l=psLinkOf(id), data={title:'OVERHUMAN',text:t('progshare.shareText',{name:shareNm(l.meta)}),url:psUrl(l)};
  try{if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return}}
  catch(e){if(e&&e.name==='AbortError')return}
  psCopy(id);
}
async function psCopy(id){
  try{await navigator.clipboard.writeText(psUrl(psLinkOf(id)));toast(t('progshare.copied'),{kind:'ok'})}
  catch(e){toast(t('progshare.copyNo'),{kind:'warn'})}
}
/* The question is the next step in the same sheet, never a popup over a popup. */
function psOffAsk(id){
  PSEND.step='off';
  psShow(t('progshare.offQ'),['<p class="sm">'+esc(t('progshare.offWhat'))+'</p>',uiBtn(t('progshare.off'),"psOff('"+id+"',this)",'danger',' id="psoffyes"'),uiBtn(t('progshare.back'),"psLink('"+id+"')")]);
}
async function psOff(id,el){
  const s=PSEND;
  try{await uiBusy(el,()=>api('share/link',{method:'DELETE',body:{id:id}}))}catch(e){psErr(e);return}
  s.links=s.links.filter(x=>x.id!==id);toast(t('progshare.offDone'),{kind:'ok'});
  if(psOpen(s))psDraw();
}

/* ---------- the card in a thread ---------- */
/* A ready program is stored under its Ukrainian name: the person who gets it reads it in their own language. A folder's
   name was typed by somebody and stays. */
const shareNm=m=>m.folder?m.name:tr(m.name);
const shareSub=m=>m.folder?t('progshare.folderSub',{n:t('plans.entryN',{n:m.n})}):t('train.planSub',{days:m.days,ex:m.ex});
const shareTile=m=>planTile(planIconOk(m.icon)||(m.folder?'folder':'meso'),planColorOk(m.color));
/* Add is for the one who received it; the sender has the program already. */
function shareAddBtn(id,n,only,label,cls){
  const got=only==null?shareGotAll(id,n):shareGot(id,only);
  return uiBtn(got?t('progshare.added'):label,"shareAdd('"+id+"',"+(only==null?'null':only)+',this)',got?(cls||''):'primary'+(cls?' '+cls:''),' data-share="add"'+(got?' disabled':''));
}
function shareCard(m){
  const s=m.share, id=esc(String(s.id));
  return'<div class="sharecard">'+uiList([uiRow({raw:true,pic:shareTile(s),label:usr(shareNm(s)),sub:esc(shareSub(s))})])+
    '<div class="sharebtns">'+uiBtn(t('progshare.view'),"go('shared',{id:'"+id+"'})",'',' data-share="view"')+
    (m.mine?'':shareAddBtn(id,s.n,null,t('progshare.add')))+'</div></div>';
}
async function shareAdd(id,only,el){
  let d=SHARED[id];
  if(!d||!d.pack){
    try{d=await uiBusy(el,()=>api('share/get?id='+encodeURIComponent(id)))}
    catch(e){toast(t(e.status===404?'progshare.gone':'progshare.noNet'),{kind:'warn'});return}
    SHARED[id]=d;
  }
  if(!shareTake(d.pack,id,only).length)return;
  toast(t('progshare.added'),{kind:'ok',sub:t('progshare.addedSub')});
  const land=invPending();
  if(land&&land.k==='prog'&&(only==null||d.pack.programs.every((_,i)=>shareGot(id,i)))){
    ST.invite=null;save();
    if(!onboardStep()){TAB='train';NAV=[];go('plans');return}
  }
  render();
}

/* ---------- the page ---------- */
function shareLoad(key,path){
  if(SHARED[key])return SHARED[key];
  SHARED[key]={load:true};
  api(path).then(d=>{SHARED[key]=d;SHARED[d.id]=d},e=>{SHARED[key]=e&&(e.status===404||e.status===400)?{gone:true}:{err:true}}).then(()=>renderBg());
  return SHARED[key];
}
function shareWaitBody(d,key){
  if(d.gone)return'<div class="k-stack"><b>'+esc(t('progshare.gone'))+'</b><p class="muted sm">'+esc(t('progshare.goneWhat'))+'</p></div>';
  if(d.err)return'<p class="muted sm">'+esc(t('progshare.noNet'))+'</p>'+uiBtn(t('progshare.retry'),"delete SHARED['"+key+"'];render()",'primary');
  return uiWait(t('progshare.open'));
}
function shareSets(s){
  const n=s.wk?s.wk[0]:s.sets;
  return s.lo&&s.hi>1?t('progshare.sets',{n:n,r:s.lo===s.hi?s.lo:s.lo+'–'+s.hi}):t('progshare.setsOnly',{n:n});
}
function shareProgBody(p,from){
  const own={};p.own.forEach(e=>{own[e.id]=e});
  const m={folder:false,name:p.name,color:p.color,icon:p.icon,days:p.days.length,ex:p.days.reduce((a,d)=>a+d.slots.length,0)};
  return uiStack.apply(null,[uiList([uiRow({raw:true,cls:'wk-wrap',pic:shareTile(m),label:usr(tr(p.name)),sub:esc(t('progshare.from',{name:''}))+usr(from.name)+' · '+esc(shareSub(m))})]),
    p.note?'<p class="sm" style="overflow-wrap:anywhere">'+usr(p.note)+'</p>':'','<p class="muted sm">'+esc(t('progshare.about'))+'</p>'].filter(Boolean)
    .concat(p.days.map(d=>uiList(d.slots.map(s=>{
      const e=own[s.x]||exById(s.x)||{name:s.n};
      return uiRow({raw:true,cls:s.note?'wk-wrap':'',pic:exPic(e,40,{fig:1}),label:own[s.x]||!e.id?usr(exTitle(e)||s.n):esc(exTitle(e)),sub:s.note?usr(s.note):'',value:esc(shareSets(s))});
    }),d.name?tr(d.name):' '))));
}
/* What the page shows of a pack: the folder's list, or one program. `open` is how a folder's row opens. */
function sharePage(d,i,open){
  const F=d.pack.folder, one=F&&i==null?null:d.pack.programs[i||0];
  if(!one)return{title:usr(F.name),body:uiStack('<p class="muted sm">'+esc(t('progshare.from',{name:''}))+usr(d.from.name)+'. '+esc(t('progshare.folderHow'))+'</p>',
    uiList(d.pack.programs.map((p,k)=>uiRow({raw:true,attr:'data-prog="'+k+'"',pic:shareTile(p),label:usr(tr(p.name)),
      sub:esc(t('train.planSub',{days:p.days.length,ex:p.days.reduce((a,x)=>a+x.slots.length,0)})),value:shareGot(d.id,k)?esc(t('progshare.added')):'',chev:true,onclick:open(k)})))),
    add:()=>shareAddBtn(d.id,d.pack.programs.length,null,t('progshare.addAll'))};
  return{title:t('progshare.title'),body:shareProgBody(one,d.from),add:()=>shareAddBtn(d.id,1,i||0,t('progshare.add'))};
}
const shareMine=d=>String(d.from.handle).toLowerCase()===String((CL().user||{}).handle||'').toLowerCase();
function viewShared(p){
  const id=String(p&&p.id||''), d=shareLoad(id,'share/get?id='+encodeURIComponent(id));
  if(!d.pack)return uiScreen({title:t('progshare.title'),body:shareWaitBody(d,esc(id))});
  const v=sharePage(d,p.i==null?null:+p.i,k=>"go('shared',{id:'"+esc(id)+"',i:"+k+'})');
  return uiScreen({title:v.title,body:v.body,bar:shareMine(d)?'':v.add()});
}
/* Behind a link: the same page with no app around it. Signed out, the button leads to the sign-in and back here. */
let SHLAND=null;                   // the program of a folder that is open on the landing page
function viewShareLand(inv){
  const d=shareLoad(inv.v,'share/open?token='+inv.v), me=signedIn();
  const close=uiBtn(t('progshare.close'),'shareLandClose()');
  if(!d.pack)return uiScreen({back:'shareLandClose()',title:t('progshare.title'),body:uiStack(shareWaitBody(d,inv.v),d.gone?close:'')});
  const v=sharePage(d,d.pack.folder?SHLAND:0,k=>'SHLAND='+k+';render();scrollTo(0,0)');
  return uiScreen({back:SHLAND!=null&&d.pack.folder?'SHLAND=null;render()':'shareLandClose()',title:v.title,
    body:v.body+(!me&&invInApp()?'<p class="sm muted">'+esc(t('crewlook.landInApp'))+'</p>'+uiBtn(t('crewlook.copy'),'invCopy()'):''),
    bar:me?(shareMine(d)?close:v.add()):uiBtn(t('progshare.signIn'),'invSignIn()','primary',' id="shsignin"')});
}
function shareLandClose(){SHLAND=null;invDrop()}
