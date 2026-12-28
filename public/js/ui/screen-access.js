/* OVERHUMAN — Settings › Access and privacy: every permission in one place.

   Ivan, 20 Dec: «Треба зробити… всюди, де людина дає доступ, зручне місце, в
   налаштуваннях… одне місце, де людина може це все вирішити з поясненнями, на що
   воно впливає… Так само і AI… категорії, підкатегорії, все дуже зручно і якісно
   розбито.» And: «Вона все має вибирати самостійно.» Of the pictures, the iOS
   Settings look, variant B, then «Прямо-печі теж»; of B, 21 Dec: the colour only on the
   rows that name an area — Access and privacy and its rows stay grey (ui/shell.js stRow).

   A collector, not an owner: each row reads the decision where it already lives
   (the account's consents, data/consent.js; ST.settings.aiFeat, data/ai-feat.js;
   the shared patterns, data/research.js; who sees your workouts, ui/screen-crew.js;
   the city, domain/geo.js; notifications, data/pulse.js; Garmin and Claude) and
   changes it through that owner's own writer. Every switch also stays where it is
   used (Nothing goes). Three screens, all go() screens with Back:
     access          the list, in groups, one line per row: tile, name, value, chevron
     accAi           «Усі функції AI» (the account's `ai` consent) and each feature
     accDet {k}      one decision: its switch, what it does, what is sent, to whom,
                     what stays, and when it was decided
   A row that already has a screen or a sheet of its own (who sees your workouts,
   the city, notifications, Garmin, Claude) opens that one. */

const accOnOff=on=>t(on?'access.v.on':'access.v.off');
/* An account consent's value: not read yet (nothing shown), never answered, on, off. */
function accConsentV(kind){
  const c=typeof consentOf==='function'?consentOf(kind):undefined;
  if(c===undefined)return{value:''};
  if(c===null)return{value:t('access.v.undecided'),ask:true};
  return{value:accOnOff(!!c.granted)};
}
/* The phone's own answers (camera, location), read once per visit: not state, nothing to keep. */
const ACC_PERM={geo:null,cam:null};
function accPermLoad(){
  if(typeof navigator==='undefined'||!navigator.permissions||!navigator.permissions.query)return;
  [['geo','geolocation'],['cam','camera']].forEach(function(x){
    navigator.permissions.query({name:x[1]}).then(function(s){if(ACC_PERM[x[0]]!==s.state){ACC_PERM[x[0]]=s.state;renderBg()}},function(){});
  });
}
function accPermV(k){
  const s=ACC_PERM[k];
  return s==='granted'?t('access.v.allowed'):s==='denied'?t('access.v.blocked'):t('access.v.notAsked');
}
/* The AI features, in their groups (data/ai-feat.js AI_FEATS) and the body-fat estimate. */
const ACC_AI=[['access.g.train',['explain','weekly','swap','draft']],
  ['access.g.food',['label','supp','say','voice']],['access.g.import',['import']]];
/* Each one's texts, as whole keys (test/strings.test.js reads them off the code). */
const ACC_TXT={
  explain:{ic:'comment',title:'access.f.explain',foot:'access.explain.foot',sent:'access.explain.sent'},
  weekly:{ic:'calendar',title:'access.f.weekly',foot:'access.weekly.foot',sent:'access.weekly.sent'},
  swap:{ic:'repeat',title:'access.f.swap',foot:'access.swap.foot',sent:'access.swap.sent'},
  draft:{ic:'meso',title:'access.f.draft',foot:'access.draft.foot',sent:'access.draft.sent'},
  label:{ic:'scan',title:'access.f.label',foot:'access.label.foot',sent:'access.label.sent'},
  supp:{ic:'pill',title:'access.f.supp',foot:'access.supp.foot',sent:'access.supp.sent'},
  say:{ic:'mic',title:'access.f.say',foot:'access.say.foot',sent:'access.say.sent'},
  voice:{ic:'mic',title:'access.f.voice',foot:'access.voice.foot',sent:'access.voice.sent',to:'access.voice.to',kept:'access.voice.kept'},
  import:{ic:'download',title:'access.f.import',foot:'access.import.foot',sent:'access.import.sent'}};
/* Speech has its row once the server has it on, or somebody already answered its question. */
const accFeats=()=>AI_FEATS.filter(function(k){return k!=='voice'||voiceShown()||!!aiFeatRec('voice')});
const accAllOff=()=>typeof aiAllOff==='function'&&aiAllOff();
function accBfOn(){return!!(ST.settings&&ST.settings.bfAiOn===true)}
/* How many of the eight are on, for the row on the list. */
function accAiCount(){return accFeats().filter(accFeatOn).length+(accBfOn()?1:0)}
/* What a feature's switch shows. Reading programs with AI is asked before its first use and
   shares its record with Settings › Private (data/ai-feat.js): unanswered, both show it off. */
function accFeatOn(k){if(k!=='import')return aiFeatOn(k);const r=aiFeatRec(k);return!!(r&&r.on)}
/* Questions still waiting for an answer: the account's two consents and who sees your workouts. */
function accWaiting(){
  if(!signedIn())return 0;
  let n=0;
  ['sync','ai'].forEach(function(k){if(typeof consentOf==='function'&&consentOf(k)===null)n++});
  if(typeof visAnswered==='function'&&!visAnswered())n++;
  return n;
}
/* The row in Settings that leads here. */
function accSettingsRow(){
  const n=accWaiting();
  return stRow({ic:'lock',label:t('access.row'),value:n?t('access.v.waiting',{n:n}):'',ask:!!n,onclick:"accOpen()",attr:'id="p_access"'});
}
function accOpen(){if(SHEET)closeSheet();go('access')}

function viewAccess(){
  accPermLoad();
  const s=signedIn(), g=[];
  const data=[];
  if(s)data.push(stRow(Object.assign({ic:'upload',label:t('access.sync'),onclick:"go('accDet',{k:'sync'})"},accConsentV('sync'))));
  /* The cycle's own consent (#222), moved here from the old Privacy panel with the rest of it: shown once
     there is a copy and a cycle to keep in it (or it was given); off asks first (consentCycleS). */
  if(s&&typeof consentCycleS==='function'&&consentOk('sync')&&(consentOk('cycle')||(typeof hasPrivate==='function'&&hasPrivate())))
    data.push(switchRow(t('consent.row.cycle'),consentOk('cycle'),'consentCycleS',{sub:t('consent.row.cycleSub')}));
  const gearSw=s&&typeof consentGearRow==='function'?consentGearRow():''; if(gearSw)data.push(gearSw);
  data.push(stRow({ic:'crew',label:t('access.research'),value:accOnOff(researchOn()),onclick:"go('accDet',{k:'research'})"}));
  g.push(stGroup(t('access.g.data'),data,t('access.f.data')));
  g.push(stGroup(t('access.g.ai'),[accAiSettingsRow()]));
  if(s){
    const fr=[stRow({ic:'eye',label:t('profvis.title'),value:pvRowValue(),onclick:"go('profVis')",attr:'id="acc_profvis"'})];
    if(typeof visOf==='function')fr.push(stRow({ic:'person',label:t('access.vis'),
      value:typeof visAnswered==='function'&&!visAnswered()?t('access.v.undecided'):t(visOf()==='approve'?'access.v.approve':'access.v.everyone'),
      ask:typeof visAnswered==='function'&&!visAnswered(),onclick:'visSheet(false)',attr:'id="acc_vis"'}));
    /* My weekly plan for friends (ui/screen-compete.js): its own sheet, the answer stamped there. */
    if(typeof cpShareRec==='function')fr.push(stRow({ic:'calendar',label:t('compete.set.title'),
      value:cpShareRec()?accOnOff(cpShareOn()):t('access.v.undecided'),onclick:'cpShareSheet()',attr:'id="acc_plan"'}));
    if(typeof locShared==='function')fr.push(stRow({ic:'pin',label:t('access.city'),value:accOnOff(!!locShared()),onclick:"go('loc')"}));
    if(fr.length)g.push(stGroup(t('access.g.friends'),fr));
  }
  const ph=[];
  if(s&&typeof pushState==='function')ph.push(stRow({ic:'bell',label:t('access.notif'),value:accOnOff(pushState()==='on'),onclick:'notifSheet()'}));
  ph.push(stRow({ic:'locate',label:t('access.geo'),value:accPermV('geo'),onclick:"go('accDet',{k:'geo'})"}));
  ph.push(stRow({ic:'camera',label:t('access.cam'),value:accPermV('cam'),onclick:"go('accDet',{k:'cam'})"}));
  g.push(stGroup(t(osKind()==='iphone'?'access.g.phone':'access.g.device'),ph,t(ACC_OS[osKind()][0])));
  const cn=[];
  if(typeof garminOpen==='function'&&garminOffered())cn.push(stRow({ic:'run',label:t('access.garmin'),value:typeof garminRowSub==='function'?garminRowSub():'',onclick:'garminOpen()'}));
  if(s&&typeof claudeOpen==='function')cn.push(stRow({ic:'comment',label:CLAUDE_NAME,value:typeof claudeRowSub==='function'?claudeRowSub():'',onclick:'claudeOpen()'}));
  if(cn.length)g.push(stGroup(t('access.g.conn'),cn));
  g.push(stGroup(t('access.g.health'),[stRow({ic:'image',label:t('access.photos'),value:t('access.v.onlyHere'),onclick:"go('accDet',{k:'photos'})"})]));
  return uiScreen({title:t('access.title'),body:stPage(g)});
}

/* One feature: its name opens what it sends and to whom, the switch beside it answers here and now
   (Ivan, 23 Dec: «свічі на кожну фічу»). With everything off, or a feature the person may not have, the
   switch is shown and held; the name still opens the explanation. */
function accAiRow(k,ic,label,on,held){
  return'<div class="k-row acc-ai" data-feat="'+k+'"><button type="button" class="acc-aib" onclick="go(\'accDet\',{k:\''+k+'\'})">'+stTile(ic)+
    '<span class="k-main"><span class="k-label">'+esc(label)+'</span></span></button>'+
    '<button type="button" class="acc-ais" role="switch" aria-checked="'+(!!on)+'" aria-label="'+esc(label)+'"'+(held?' disabled':'')+' onclick="accAiFlip(\''+k+'\','+(!on)+')"><i class="sw" aria-hidden="true"></i></button></div>';
}
/* Three of them have a consent of their own that explains what is sent, so a switch in a list never gives it unread:
   reading programs and the words of a said meal ask with a sheet of their own, the body-photo estimate opens its page. Turning off is always one tap. */
function accAiFlip(k,on){
  if(k==='bodyfat'){if(on)go('accDet',{k:'bodyfat'});else bfaiOff();return}
  if(k==='import'&&on){piConsent(accAiImportOn);return}
  if(k==='say'&&on){sayAiAsk('');return}   // ui/screen-say.js
  aiFeatSet(k,on);render();
}
function accAiImportOn(){aiFeatSet('import',true);render()}
/* Turning everything off asks once (Ivan, 23 Dec: «застереження та рекомендації, де варто лишити… і потім вимкнути
   усюди і лишити рекомендовані»). Recommended are the three whose work is done by hand without AI: reading a program or
   a file, a label, a supplement's name. The rest have the app's own rules behind them. */
const ACC_AI_KEEP=['import','label','supp'];
function accAiOffSheet(){
  sheet('<h3>'+esc(t('access.off.q'))+'</h3>'+uiStack('<p class="sm">'+esc(t('access.off.what'))+'</p>',
    uiList(ACC_AI_KEEP.map(k=>uiRow({raw:true,cls:'wk-wrap',pic:stTile(ACC_TXT[k].ic),label:esc(t(ACC_TXT[k].title)),sub:esc(t({import:'access.off.import',label:'access.off.label',supp:'access.off.supp'}[k]))})),t('access.off.keepT')),
    '<p class="sm muted">'+esc(t('access.off.rest'))+'</p>',
    uiBtn(t('access.off.keep'),'accAiKeep()','',' id="aikeep"'),uiBtn(t('access.off.all'),'accAiOffAll()','',' id="aioff"')));
}
function accAiOffAll(){closeSheet();accConsent('ai',false)}
/* Only the three stay on, each a decision of its own; the account's consent stays given. Reading programs, when it was
   never allowed, is asked for in the same sheet by its own question. */
async function accAiKeep(){
  if(accBfOn())bfaiOff();
  const ask=!accFeatOn('import');
  const done=Promise.all(AI_FEATS.filter(k=>k!=='import').map(k=>aiFeatSet(k,ACC_AI_KEEP.indexOf(k)>=0)));
  if(ask)piConsent(accAiImportOn);else closeSheet();
  render();await done;if(!ask)toast(t('consent.saved'),{kind:'ok'});
}
/* The row in Settings: AI has a place of its own there, as well as under Access and privacy. */
function accAiSettingsRow(){
  return stRow({ic:'flash',label:t('access.ai'),value:signedIn()&&accAllOff()?t('access.v.off'):t('access.v.ofN',{n:accAiCount(),all:accFeats().length+1}),onclick:"go('accAi')",attr:'id="p_ai"'});
}

function viewAccAi(){
  const s=signedIn(), off=s&&accAllOff(), g=[];
  if(s){
    const c=typeof consentOf==='function'?consentOf('ai'):undefined;
    g.push(stGroup('',[switchRow(t('access.aiAll'),!!(c&&c.granted),'accAiAllS')],t(off?'access.aiAllOff':'access.aiAllOn')));
  }
  ACC_AI.forEach(function(gr){
    g.push(stGroup(t(gr[0]),gr[1].filter(function(f){return accFeats().indexOf(f)>=0}).map(function(f){
      return accAiRow(f,ACC_TXT[f].ic,t(ACC_TXT[f].title),!off&&accFeatOn(f),off);
    }),'',off?'st-dim':''));
  });
  g.push(stGroup(t('access.g.body'),[accAiRow('bodyfat','poseFront',t('access.f.bodyfat'),!off&&accBfOn(),off||(!!accDef('bodyfat').why&&!accBfOn()))],
    t('access.f.body'),off?'st-dim':''));
  return uiScreen({title:t('access.g.ai'),body:stPage(g)});
}

/* ---------- one decision ---------- */
/* What each detail screen shows: its title, the switch (its value and its writer),
   when it was decided, and its texts. A key with no switch is the phone's own (camera,
   location) or a fact (photos): it explains, and says where it is changed. */
function accDef(k){
  if(AI_FEATS.indexOf(k)>=0){const r=aiFeatRec(k);
    return{title:ACC_TXT[k].title,on:accFeatOn(k),fn:'accFeatS',at:r&&r.at,foot:ACC_TXT[k].foot,sent:ACC_TXT[k].sent,to:ACC_TXT[k].to||'access.ai.to',kept:ACC_TXT[k].kept||'access.ai.kept',dim:signedIn()&&accAllOff()}}
  if(k==='sync'){const c=typeof consentOf==='function'?consentOf('sync'):null;
    return{title:'access.sync',on:!!(c&&c.granted),fn:'accSyncS',at:c&&c.at,decided:!!c,foot:'access.sync.foot',sent:'access.sync.sent',to:'access.sync.to',kept:'access.sync.kept'}}
  if(k==='research'){const r=typeof researchRec==='function'?researchRec():null;
    return{title:'access.research',on:researchOn(),fn:'accResearchS',at:r&&r.at,foot:'access.research.foot',sent:'access.research.sent',to:'access.research.to',kept:'access.research.kept'}}
  if(k==='bodyfat'){
    const why=typeof pfAllowed==='function'?pfAllowed(SEX(),typeof ageNow==='function'?ageNow():null):null;
    return{title:'access.f.bodyfat',on:accBfOn(),fn:why?null:'accBfS',why:why,at:ST.settings.bfAiAt,foot:'access.bodyfat.foot',sent:'access.bodyfat.sent',to:'access.bodyfat.to',kept:'access.bodyfat.kept',
      where:t('access.g.body')+' › '+t('access.f.bodyfat'),dim:signedIn()&&accAllOff()}}
  if(k==='geo')return{title:'access.geo',os:true,foot:'access.geo.foot',value:accPermV(k)};
  if(k==='cam')return{title:'access.cam',os:true,foot:'access.cam.foot',value:accPermV(k)};
  if(k==='photos')return{title:'access.photos',foot:'access.photos.foot',value:t('access.v.onlyHere')};
  return null;
}
const accCurK=()=>{const c=NAV[NAV.length-1];return c&&c.params?c.params.k:null};
/* where these answers are changed: core/store-app.js osKind */
const ACC_OS={iphone:['access.f.phone','access.d.osNote'],dev:['access.f.dev','access.d.osNoteDev'],browser:['access.f.browser','access.d.osNoteWeb']};
function viewAccDet(params){
  const k=params&&params.k, d=accDef(k);
  if(!d)return uiScreen({title:t('access.title'),body:''});
  const g=[];
  if(d.fn)g.push(stGroup('',[switchRow(t(d.title),d.on,d.fn)],t(d.foot)+(d.dim?' '+t('access.aiAllOff'):''),d.dim?'st-dim':''));
  else if(d.why)g.push(stGroup('',[stRow({label:t(d.title),value:t('access.v.off')})],
    t(d.why==='minor'?'body.aiMinor':d.why==='sex'?'body.aiNeedSex':'body.aiNeedBorn')));
  else g.push(stGroup('',[stRow({label:t(d.title),value:d.value})],t(d.foot)+(d.os?' '+t(ACC_OS[osKind()][1]):'')));
  if(d.sent){
    const two=(ic,lk,tk)=>uiRow({pic:stTile(ic),label:esc(t(lk)),sub:esc(t(tk)),raw:true,cls:'st-two'});
    g.push(stGroup(t('access.d.when'),[two('upload','access.d.sent',d.sent),two('globe','access.d.to',d.to),two('archive','access.d.kept',d.kept)]));
  }
  if(d.fn||d.why){
    const when=d.at>0?fmtDate(new Date(d.at).toISOString().slice(0,10),{day:'numeric',month:'short',year:'numeric'}):null;
    g.push(stGroup(t('access.d.history'),[when?stRow({label:when,value:accOnOff(d.on)}):stRow({label:t('access.d.never')})]));
  }
  if(d.where)g.push(stGroup(t('access.d.where'),[stRow({label:d.where,onclick:"go('bfAi')"})]));
  return uiScreen({title:t(d.title),body:stPage(g)});
}

/* ---------- the writers: each through its owner ---------- */
async function accConsent(kind,on){
  try{
    await consentSet(kind,on);
    toast(t('consent.saved'),{kind:'ok'});
    if(kind==='sync'&&on&&typeof syncNow==='function')syncNow(true);
  }catch(e){toast(t('consent.fail'),{kind:'warn'})}
  render();
}
function accAiAllS(v){if(v==='1')accConsent('ai',true);else accAiOffSheet()}
function accSyncS(v){
  if(v==='1'){accConsent('sync',true);return}
  /* Off deletes the account's copy: asked first, said plainly (as Settings › Private asks). */
  confirmSheet(t('consent.off.q'),t('consent.off.body'),t('consent.off.ok'),function(){accConsent('sync',false)});
}
function accFeatS(v){const k=accCurK();if(AI_FEATS.indexOf(k)<0)return;aiFeatSet(k,v==='1');render()}
/* The shared patterns' own writers redraw Settings (data/research.js); here the answer is
   written the same way, stamped, and this screen is drawn again where it is. */
function accResearchS(v){
  if(v==='1'){ST.settings.research={v:'yes',at:stampAt()};ST.settings.researchAt=today();save();researchSend(true)}
  else researchRevoke().then(render);
  render();
}
function accBfS(v){if(v==='1')bfaiAgree();else bfaiOff()}
