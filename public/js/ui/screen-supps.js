/* OVERHUMAN — supplements on the food screen
   One card: today's stack in time order, a tap to tick each one. Choosing,
   timing and patterns live in sheets behind it, so the card stays a list of
   what to take today and nothing else.                                     */

function suppCard(){
  const mine=suppMine();
  if(!mine.length)
    return'<div class="sectitle">'+esc(tr('Добавки'))+'</div><button class="card spempty" onclick="suppPick()">'+
      '<span class="metic">'+icon('pill',20)+'</span><span class="grow"><b class="sm">'+esc(tr('Креатин, вітамін D, магній…'))+'</b>'+
      '<span class="tiny dim">'+esc(tr('Обери, що приймаєш — підкажу ідеальний час і нагадаю'))+'</span></span><i>›</i></button>';
  /* The screen's open day (screen-food.js): yesterday's ticks go on
     yesterday. A day ahead shows its plan, with nothing to tick yet. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), isNow=d===today();
  const list=suppToday(d), done=list.filter(x=>suppTaken(x.id,d)===true).length, now=new Date().getHours()*60+new Date().getMinutes();
  /* "1 / 3" is a tally of the ticks. A past day with nothing ticked at all
     has no tally: nobody wrote it down, and "0 / 3" would read as three
     skipped. Today and a day ahead show the count as it stands. */
  const marked=list.some(x=>suppTaken(x.id,d)!=null);
  const tally=!list.length?'':(d<today()&&!marked?esc(t('food.suppUnmarked')):done+' / '+list.length);
  let h='<div class="sectitle">'+esc(tr('Добавки'))+(tally?' <span class="sxready">'+tally+'</span>':'')+'</div><div class="card spcard">';
  if(!list.length)h+='<p class="tiny dim" style="margin:0">'+esc(isNow?tr('Сьогодні нічого — лише дні тренувань.'):t('food.suppNoneDay'))+'</p>';
  list.forEach(function(x){
    const def=suppDef(x.id), tk=suppTaken(x.id,d), late=isNow&&tk==null&&hm(x.time)!=null&&now>hm(x.time)+60, off=ahead?' disabled':'';
    h+='<div class="sprow'+(tk===true?' on':'')+'">'+
      '<span class="sptime num'+(late?' late':'')+'">'+esc(x.time)+'</span>'+
      '<button class="spname" onclick="suppDetail(\''+x.id+'\')"><b>'+esc(def.custom?def.n:tr(def.n))+'</b><span>'+esc(suppCardSub(x,d))+'</span></button>'+
      /* Skipped | Taken as one segmented pair; only the answer given lights up
         (Ivan, 20 Dec, variant B: «мені подобається він»). */
      '<div class="spseg" role="group" aria-label="'+esc(t('supp.card.answer'))+'">'+
      '<button class="spno" aria-label="'+esc(t('supp.card.skip'))+'" aria-pressed="'+(tk===false)+'" onclick="suppTick(\''+x.id+'\',false)"'+off+'>'+icon('close',16)+'</button>'+
      '<button class="spck" aria-label="'+esc(t('supp.card.taken'))+'" aria-pressed="'+(tk===true)+'" onclick="suppTick(\''+x.id+'\',true)"'+off+'>'+icon('check',16)+'</button></div></div>';
  });
  /* what runs out, and where the next injection goes */
  suppCustom().forEach(function(c){
    const st=suppStock(c.id); if(!st||(!st.low&&st.left>0))return;
    h+='<button class="spwarn" onclick="suppOwn(\''+c.id+'\')">'+icon('warn',14)+'<span>'+
      esc(st.left<=0?t('supp.card.out',{name:c.n}):t('supp.card.low',{name:c.n,d:st.days}))+'</span></button>';
  });
  /* a red-flag symptom ticked today, two of a kind, losing weight fast */
  suppCustom().forEach(function(c){
    if(suppFxRed(c.id,d).length)h+='<button class="spwarn" onclick="suppOwn(\''+c.id+'\')">'+icon('warn',14)+'<span>'+esc(t('supp.card.red',{name:c.n}))+'</span></button>';
  });
  suppStackNotes().forEach(function(n){
    h+='<div class="spwarn">'+icon('warn',14)+'<span>'+esc(t(n.k==='dupGlp1'?'supp.stack.dupGlp1':'supp.stack.hypoMix',{names:n.names.join(', ')}))+'</span></div>';
  });
  const fast=suppFastLoss();
  if(fast)h+='<div class="spnote"><b class="sm">'+esc(t('supp.fast.t',{pct:fmtNum(fast.pct,{maximumFractionDigits:1})}))+'</b><span class="tiny dim">'+
    esc(fast.protein?t('supp.fast.p',{g:fast.protein}):t('supp.fast.p0'))+'</span></div>';
  const notes=suppNotes().filter(n=>n.k==='warn');
  if(notes.length)h+='<button class="spwarn" onclick="suppPick()">'+icon('warn',14)+'<span>'+esc(tr(notes[0].t))+(notes.length>1?' · +'+(notes.length-1):'')+'</span></button>';
  h+='<div class="spfoot"><button class="btn sm grow" onclick="suppPatterns()">'+icon('trendUp',16)+esc(tr('Закономірності'))+'</button>'+
    '<button class="btn sm grow" onclick="suppPick()">'+icon('settings',16)+esc(tr('Налаштувати'))+'</button></div>';
  return h+'</div>';
}
/* Under the name: the dose, how many of today's doses are in, and for an
   injection that rotates, the site the next one goes to. */
function suppCardSub(x,d){
  const id=x.id, k=suppSlots(x).length, parts=[suppDoseText(id)];
  if(k>1)parts.push(t('supp.card.of',{done:suppDoneCount(id,d),n:k}));
  const site=suppNextSite(id); if(site&&suppTaken(id,d)!==true)parts.push(t('supp.card.site',{s:t(SO_K.site[site])}));
  return parts.filter(Boolean).join(' · ');
}
/* Taken, not taken, or back to unanswered when the same is tapped again.
   Several doses a day: the check adds one and the cross takes one back. */
function suppTick(id,v){
  const d=typeof foodDay==='function'?foodDay():today();
  if(d>today())return;                       // nothing is taken on a day that has not come
  if(suppMulti(id)){suppMark(id,d,v);save();render();suppSync();return}
  const cur=suppTaken(id,d);
  suppMark(id,d,cur===v?null:v);save();render();suppSync();
}

/* ---------- choosing ---------- */
function suppPick(){
  const s=suppState(), mine=suppMine();
  let h='<h3>'+esc(tr('Добавки'))+'</h3><p class="muted sm" style="margin:0 0 6px">'+esc(tr('Лише те, що має докази. Обери своє — решти на екрані не буде.'))+'</p>';
  const notes=suppNotes();
  if(notes.length)h+='<div class="spnotes">'+notes.map(n=>'<div class="spnote '+n.k+'"><b>'+esc(tr(n.t))+'</b><span>'+esc(tr(n.p))+'</span></div>').join('')+'</div>';
  SUPP_G.forEach(function(g){
    h+='<div class="setsec">'+esc(tr(g[1]))+'</div><div class="menu">';
    SUPPS.filter(x=>x.g===g[0]).forEach(function(x){
      const on=suppHas(x.id);
      h+='<div class="sppick"><button class="grow spinfo" onclick="suppAbout(\''+x.id+'\')"><b>'+esc(tr(x.n))+'</b><span>'+esc(tr(suppTx(x.dose)))+' · '+esc(tr(SUPP_ON[x.on]))+'</span></button>'+
        '<button class="sptog" aria-pressed="'+on+'" aria-label="'+esc(tr(on?'Прибрати':'Додати'))+'" onclick="suppToggle(\''+x.id+'\')">'+icon(on?'check':'plus',18)+'</button></div>';
    });
    h+='</div>';
  });
  /* The person's own: anything else, a prescription, a peptide. */
  h+='<div class="setsec">'+esc(tr('Своє'))+'</div><div class="menu">'+
    suppCustom().map(x=>'<div class="sppick"><button class="grow spinfo" onclick="suppOwn(\''+x.id+'\')"><b>'+esc(x.n)+'</b><span>'+esc([suppDoseText(x.id),suppSchedText(x.id)].filter(Boolean).join(' · '))+'</span></button>'+
      '<button class="sptog" aria-pressed="true" aria-label="'+esc(tr('Видалити'))+'" onclick="suppDropAsk(\''+x.id+'\')">'+icon('trash',16)+'</button></div>').join('')+
    '<button class="spadd" onclick="suppOwn()">'+icon('plus',16)+esc(tr('Додати своє'))+'</button></div>';
  /* The hours are My day's (Settings → My day); here only a summary that
     leads there, and this list's own switch. */
  h+=dayLinkRow()+'<div class="card setcard">'+
    switchRow('Нагадування',!!s.remind,'suppRemindS')+
    '<p class="tiny dim" style="margin:4px 0 8px">'+esc(tr('Час «до тренування» і «перед сном» рахується від цих годин. На телефон — коли ввімкнені сповіщення.'))+'</p></div>'+
    suppMedNote();
  sheet(h);
}
function suppToggle(id){if(suppHas(id))suppRemove(id);else suppAdd(id);save();suppPick();render();suppSync()}
function suppAnchor(k,v){if(hm(v)==null)return;suppState()[k]=v;suppReanchor();save();suppPick();render();suppSync()}
function suppRemindS(v){suppState().remind=v==='1';save();suppPick();suppSync()}
function suppDropAsk(id){const d=suppDef(id);confirmSheet(tr('Видалити')+' «'+(d?d.n:'')+'»?',tr('Позначки за минулі дні теж зникнуть із закономірностей.'),'Видалити',function(){suppDropCustom(id);save();suppPick();render();suppSync()})}

/* What it is, before choosing it. */
function suppAbout(id){
  const d=suppDef(id); if(!d)return;
  const on=suppHas(id);
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    '<div class="spfacts"><div><span>'+esc(tr('Доза'))+'</span><b>'+esc(tr(suppTx(d.dose)))+'</b></div><div><span>'+esc(tr('Ідеальний час'))+'</span><b class="num">'+suppIdeal(id)+'</b></div>'+
    '<div><span>'+esc(tr('Ефект'))+'</span><b>'+esc(tr(d.effect==='acute'?'того ж дня':'за тижні'))+'</b></div></div>'+
    '<p class="sm" style="margin:14px 0 0;color:var(--fg-2)">'+esc(tr(suppTx(d.why)))+'</p>'+
    '<p class="tiny dim" style="margin:8px 0 0">'+esc(tr(suppTx(d.tip)))+'</p>'+
    '<button class="btn block '+(on?'':'primary')+'" style="margin-top:16px" onclick="suppToggle(\''+id+'\')">'+esc(tr(on?'Прибрати':'Додати'))+'</button>'+
    '<button class="linkbtn" style="display:block;margin:12px auto 0" onclick="suppPick()">'+esc(tr('Назад'))+'</button>'+
    suppMedNote());
}
/* Not medical advice — the same sentence wherever a dose is shown or typed. */
function suppMedNote(){return'<p class="tiny dim spmed">'+esc(t('supp.note.medical'))+'</p>'}
/* One of mine: time, dose, which days. */
function suppDetail(id){
  const d=suppDef(id), x=suppMine().find(y=>y.id===id); if(!d||!x)return;
  if(d.custom){suppOwn(id);return}
  const ideal=suppIdeal(id);
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    (d.why?'<p class="sm" style="margin:0 0 6px;color:var(--fg-2)">'+esc(tr(suppTx(d.why)))+'</p>':
      '<p class="tiny dim" style="margin:0 0 6px">'+esc(tr('Своє: доза й час — твої. Застосунок нічого не радить і цілей через це не міняє, лише показує закономірності.'))+'</p>')+
    '<div class="card setcard" style="margin-top:10px">'+
    dtField('sp_time',{kind:'time',value:x.time,label:'Час',onpick:v=>{suppSet(id,{time:v});save();render();suppSync()}})+
    (ideal?'<p class="tiny dim" style="margin:-4px 0 8px">'+esc(tr('Ідеально'))+': <b class="num">'+ideal+'</b> — '+esc(tr(suppTx(d.tip)))+
      (x.auto===false&&x.time!==ideal?' <button class="linkbtn" onclick="suppSet(\''+id+'\',{auto:true});save();suppDetail(\''+id+'\');render();suppSync()">'+esc(tr('Повернути'))+'</button>':'')+'</p>':'')+
    '<label class="setrow2 setinline"><span>'+esc(tr('Доза'))+'</span><input type="text" class="sptimein" value="'+esc(suppTx(x.dose||''))+'" onchange="suppSet(\''+id+'\',{dose:this.value});save();render()"></label>'+
    pillRow('Коли',[['all','Щодня'],['train','Дні тренувань']],x.days,'suppDaysS_'+id.replace(/[^a-z0-9_]/gi,''))+
    '</div><button class="btn block" style="margin-top:14px" onclick="closeSheet()">'+esc(tr('Готово'))+'</button>');
  window['suppDaysS_'+id.replace(/[^a-z0-9_]/gi,'')]=function(v){suppSet(id,{days:v});save();suppDetail(id);render();suppSync()};
}
/* ---------- something of the person's own ----------
   A screen of its own (it takes typing — CLAUDE.md, Search and sheets), built
   from the kit. Choices are radio buttons and checkboxes dressed as chips, so
   the Save button (uiDirty) and the draft layer (uiFormDraft) read them like
   any field. What depends on the kind of schedule is shown or hidden, never
   added or removed, so a draft brought back after a reload finds every field.
   The model and its rules are in domain/supplements.js. */
const SO_TIMES=4;
/* code → key, each key written out whole (test/strings.test.js) */
const SO_K={
  unit:{mg:'supp.unit.mg',mcg:'supp.unit.mcg',g:'supp.unit.g',iu:'supp.unit.iu',ml:'supp.unit.ml',caps:'supp.unit.caps',tabs:'supp.unit.tabs',drops:'supp.unit.drops',scoops:'supp.unit.scoops'},
  form:{capsule:'supp.form.capsule',tablet:'supp.form.tablet',powder:'supp.form.powder',liquid:'supp.form.liquid',injection:'supp.form.injection',drops:'supp.form.drops',other:'supp.form.other'},
  kind:{daily:'supp.kind.daily',every:'supp.kind.every',weekdays:'supp.kind.weekdays',cycle:'supp.kind.cycle',train:'supp.kind.train',prn:'supp.kind.prn'},
  site:{abdL:'supp.site.abdL',abdR:'supp.site.abdR',thighL:'supp.site.thighL',thighR:'supp.site.thighR',armL:'supp.site.armL',armR:'supp.site.armR'},
  sched:{daily:'supp.sched.daily',train:'supp.sched.train',prn:'supp.sched.prn'},
  err:{name:'supp.err.name',amount:'supp.err.amount',every:'supp.err.every',days:'supp.err.days',cycle:'supp.err.cycle',times:'supp.err.times',stock:'supp.err.stock',caf:'supp.err.caf'}};
let SO_ID=null;                    // the record being edited, or null for a new one
function suppOwn(id){
  SO_ID=id||null;SO_INFO=null;
  if(SHEET)closeSheet();
  go('suppOwn',{id:SO_ID});
  uiFormDraft('so:'+(SO_ID||'new'),'.k-screen');
  soSync();
}
/* Carried on from the start-up question: the same opener, so the draft is
   filled in and watched again. */
uiFormDef('so',{title:'Своє',open:function(f,id){const k=String(id||'').split(':')[1];suppOwn(k&&k!=='new'?k:null)}});
/* ---------- what it is, and what to watch for ----------
   "Look it up" beside the name. A known name (domain/supp-safety.js) is
   recognised at once, without the network or an account; with an account the
   AI adds a sentence of what it is, the evidence and the usual form
   (worker/supp-lookup.js). The answer sits in one place under the name —
   working, nothing found and the answer share it (CLAUDE.md, the kit's
   states). What is filled in: the form, and for a supplement that it is
   taken daily or weekly. For anything a doctor prescribes or nobody approved:
   the form only, and the dose field says it comes from the doctor. */
let SO_INFO=null;                  // {cls,status,what,evidence,side,src:'known'|'ai'} for the form on screen
function soLookHtml(name,info,state){
  if(state==='busy')return uiWaitIn(t('supp.look.busy'));
  if(state==='off')return'<p class="tiny dim somsg">'+esc(t('supp.look.off'))+'</p>';
  if(state==='none')return'<p class="tiny dim somsg">'+esc(t('supp.look.none'))+'</p>';
  if(!info)return'<p class="tiny dim somsg">'+esc(t('supp.look.why'))+'</p>';
  const ST_K={supplement:'supp.st.supplement',otc:'supp.st.otc',rx:'supp.st.rx',investigational:'supp.st.investigational',unapproved:'supp.st.unapproved',unknown:'supp.st.unknown'};
  const EV_K={strong:'supp.ev.strong',moderate:'supp.ev.moderate',weak:'supp.ev.weak',none:'supp.ev.none'};
  const warn=info.status==='investigational'||info.status==='unapproved';
  let h='<div class="solook">'+
    '<div class="sobadges"><span class="sobadge'+(warn?' warn':'')+'">'+esc(t(ST_K[info.status]||ST_K.unknown))+'</span>'+
      (info.evidence?'<span class="sobadge">'+esc(t(EV_K[info.evidence]))+'</span>':'')+'</div>'+
    (info.what?'<p class="sm sowhat">'+usr(info.what)+'</p>':'')+
    (info.side&&info.side.length?'<p class="tiny dim somsg">'+esc(t('supp.look.side'))+': '+info.side.map(usr).join(', ')+'</p>':'')+
    '<p class="tiny dim somsg">'+esc(t(info.src==='ai'?'supp.look.ai':'supp.look.known'))+'</p>'+
    '</div>';
  return h+soSafetyHtml(name,info);
}
/* The safety block: red flags first, then what to raise with the doctor,
   what is common, the grey-market line, the sources. Facts from the labels,
   the same for everyone; the only action is the doctor. */
function soSafetyHtml(name,info){
  const c=info&&SUPP_CLASSES[info.cls], grey=suppGrey(info);
  if(!c&&!grey&&!(info&&(info.status==='rx'||info.status==='investigational')))return'';
  const RED={abdpain:'supp.red.abdpain',vomit:'supp.red.vomit',hypo:'supp.red.hypo',gall:'supp.red.gall',neck:'supp.red.neck',allergy:'supp.red.allergy',jaund:'supp.red.jaund',chest:'supp.red.chest'};
  const CON={mtc:'supp.contra.mtc',pancr:'supp.contra.pancr',preg:'supp.contra.preg',anaest:'supp.contra.anaest'};
  const COM={nausea:'supp.com.nausea',diarr:'supp.com.diarr',constip:'supp.com.constip',appetite:'supp.com.appetite'};
  const SRC={dailymed:'supp.src.dailymed',trials:'supp.src.trials',fda:'supp.src.fda',lillyReta:'supp.src.lillyReta',drugsReta:'supp.src.drugsReta'};
  const list=(title,codes,keys,cls)=>codes&&codes.length?'<div class="sosafe-'+cls+'"><b class="sm">'+esc(t(title))+'</b><ul>'+codes.map(k=>'<li>'+esc(t(keys[k]))+'</li>').join('')+'</ul></div>':'';
  let h='<div class="sosafe" role="note"><span class="k-flabel">'+esc(t('supp.safe.title'))+'</span>';
  if(c)h+=list('supp.safe.red',c.red,RED,'red')+'<p class="tiny somsg">'+esc(t('supp.safe.emerg'))+'</p>'+
    list('supp.safe.contra',c.contra,CON,'contra')+list('supp.safe.common',c.common,COM,'common');
  if(grey)h+='<p class="sm sogrey">'+icon('warn',14)+'<span>'+esc(t('supp.safe.grey'))+'</span></p>';
  h+='<div class="sosrc"><b class="tiny">'+esc(t('supp.safe.src'))+'</b>'+suppSources(name,info).map(s=>
    '<a href="'+esc(s.u)+'" target="_blank" rel="noopener">'+esc(t(SRC[s.k]))+'</a>').join('')+
    '<span class="tiny dim">'+esc(t('supp.safe.asof',{d:fmtDate(SUPP_SAFETY_ASOF)}))+'</span></div>'+
    '<p class="tiny dim somsg">'+esc(t('supp.safe.disc'))+'</p></div>';
  return h;
}

/* Tap "Look it up": the known list at once; then the AI with an account. */
async function soLook(btn){
  const box=document.querySelector('#so_look'), name=(document.querySelector('#so_n')||{}).value||'';
  if(!box||!name.trim()){toast(t('supp.err.name'),{kind:'warn'});return}
  const k=suppKnown(name);
  let info=k?{cls:k.cls,status:k.status,form:k.form,src:'known'}:null;
  if(info)soApply(name,info);
  if(!signedIn()){if(!info)box.innerHTML='<p class="tiny dim somsg">'+esc(t('supp.look.signin'))+'</p>';return}
  if(!info)box.innerHTML=tr(soLookHtml(name,null,'busy'));
  try{
    const r=await uiBusy(btn,()=>api('ai/supp-lookup',{method:'POST',body:{name:name.trim(),lang:LANGUAGE()}}));
    const a=r&&r.info;
    if(!a||a.cls==='other'&&a.status==='unknown'){if(!info)box.innerHTML=tr(soLookHtml(name,null,r&&r.off?'off':'none'));return}
    /* a known name keeps its class and status from the app's own list */
    info=Object.assign({},a,k?{cls:k.cls,status:k.status}:{},{form:(k&&k.form)||a.form,src:k?'known':'ai'});
    soApply(name,info);
  }catch(e){if(!info)box.innerHTML=tr(soLookHtml(name,null,'off'))}
}
/* Put the answer under the name and fill in what may be filled in: the form;
   for a supplement, a daily or weekly schedule. Nothing else — no dose. */
function soApply(name,info){
  SO_INFO=info;
  const root=document.querySelector('.soform'), box=document.querySelector('#so_look'); if(!root||!box)return;
  box.innerHTML=tr(soLookHtml(name,info));
  const set=(id)=>{const e=root.querySelector('#'+id);if(e&&!e.checked){e.checked=true;uiDirty(e)}};
  if(info.form)set('so_form_'+info.form);
  if(suppPrefillOk(info.status)){
    if(info.sched==='daily')set('so_kind_daily');
    if(info.sched==='weekly'){set('so_kind_every');const ev=root.querySelector('#so_every');if(ev&&!ev.value){ev.value='7';uiDirty(ev)}}
  }
  const amt=root.querySelector('#so_amt');
  if(amt)amt.placeholder=suppPrefillOk(info.status)?'':t('supp.dose.doctor');
  soSync();
}
/* The side-effect diary for today, on the item's own screen: its class's red
   flags and common effects as switches. A tap is kept at once (it is a
   diary, not part of the form); a red flag ticked says it is a reason to see
   a doctor. */
function soFxHtml(d){
  const c=d&&d.info&&SUPP_CLASSES[d.info.cls]; if(!c)return'';
  const RED={abdpain:'supp.red.abdpain',vomit:'supp.red.vomit',hypo:'supp.red.hypo',gall:'supp.red.gall',neck:'supp.red.neck',allergy:'supp.red.allergy',jaund:'supp.red.jaund',chest:'supp.red.chest'};
  const COM={nausea:'supp.com.nausea',diarr:'supp.com.diarr',constip:'supp.com.constip',appetite:'supp.com.appetite'};
  const f=suppFx(d.id,today()), red=suppFxRed(d.id,today());
  const chip=(code,key,isRed)=>'<button type="button" class="k-chip sofx'+(isRed?' red':'')+(f[code]===true?' on':'')+'" aria-pressed="'+(f[code]===true)+'" onclick="soFx(\''+d.id+'\',\''+code+'\')">'+esc(t(key))+'</button>';
  return'<div class="k-field" id="so_fx"><span class="k-flabel">'+esc(t('supp.fx.title'))+'</span>'+
    '<p class="tiny dim somsg">'+esc(t('supp.fx.note'))+'</p>'+
    '<div class="k-chips">'+c.common.map(x=>chip(x,COM[x],false)).join('')+c.red.map(x=>chip(x,RED[x],true)).join('')+'</div>'+
    (red.length?'<p class="sm sored" role="alert">'+icon('warn',14)+'<span>'+esc(t('supp.fx.red'))+' '+esc(t('supp.safe.emerg'))+'</span></p>':'')+'</div>';
}
function soFx(id,code){
  const cur=suppFx(id,today())[code]===true;
  suppFxSet(id,today(),code,!cur);save();
  const d=suppCustom().find(x=>x.id===id), box=document.querySelector('#so_fx');
  if(box&&d)box.outerHTML=soFxHtml(d);
}

/* radio / checkbox chips: name groups them, id is what the draft keeps */
function soChips(name,items,cur,type){
  return'<div class="k-chips" role="'+(type==='checkbox'?'group':'radiogroup')+'">'+items.map(function(it){
    const on=Array.isArray(cur)?cur.indexOf(it[0])>=0:cur===it[0], id='so_'+name+'_'+it[0];
    return'<label class="k-chip sochip'+(on?' on':'')+'"><input type="'+(type||'radio')+'" name="so_'+name+'" id="'+id+'" value="'+it[0]+'"'+
      (on?' checked':'')+' onchange="soSync();uiDirty(this)">'+esc(it[1])+'</label>';
  }).join('')+'</div>';
}
function soField(id,label,value,o){
  o=o||{};
  return'<label class="k-field'+(o.cls?' '+o.cls:'')+'"><span class="k-flabel">'+esc(label)+'</span>'+
    '<input type="'+(o.type||'text')+'" id="'+id+'"'+(o.mode?' inputmode="'+o.mode+'"':'')+(o.max?' maxlength="'+o.max+'"':'')+
    ' autocomplete="off"'+(o.place?' placeholder="'+esc(o.place)+'"':'')+' value="'+esc(value==null?'':String(value))+'" oninput="'+(o.sync?'soSync();':'')+'uiDirty(this)" onchange="uiDirty(this)"></label>';
}
function viewSuppOwn(p){
  const id=p&&p.id||null, d=id?suppCustom().find(x=>x.id===id):null, x=id?suppMine().find(y=>y.id===id):null;
  /* what is known about it: kept on the record, or found on this screen */
  if(!SO_INFO||SO_INFO._for!==(id||'new'))SO_INFO=d&&d.info?Object.assign({},d.info,{src:suppKnown(d.n)?'known':'ai',_for:id||'new'}):null;
  const sc=d&&d.sched||{kind:'daily',start:today()}, times=(x&&x.times&&x.times.length?x.times:(x&&x.time?[x.time]:['09:00']));
  const wd=t('supp.own.wdShort').split(',');
  /* what belongs to another kind or form starts hidden in the markup itself,
     so a redraw never flashes it; soSync() keeps it right as choices change */
  const form=d?d.form:'capsule', dep=kinds=>' sodep'+(kinds.split(' ').indexOf(sc.kind)<0?' sohide':'')+'" data-for="'+kinds;
  let tf='';
  for(let i=0;i<SO_TIMES;i++)tf+='<label class="sotime'+(i<Math.max(1,times.length)?'':' sohide')+'" data-i="'+i+'"><span class="k-flabel">'+esc(t('supp.own.timeN',{n:i+1}))+'</span>'+
    '<input type="time" id="so_t'+i+'" value="'+esc(times[i]||'')+'" aria-label="'+esc(t('supp.own.timeN',{n:i+1}))+'" oninput="uiDirty(this)" onchange="uiDirty(this)"></label>';
  const body=uiStack(
    soField('so_n',t('supp.own.name'),d?d.n:'',{max:40,place:t('supp.own.namePh'),sync:1}),
    '<div class="solookrow">'+uiBtn(t('supp.look.btn'),'soLook(this)','ghost')+'</div><div id="so_look">'+soLookHtml(d?d.n:'',SO_INFO)+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.form'))+'</span>'+soChips('form',SUPP_FORMS.map(f=>[f,t(SO_K.form[f])]),form)+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.dose'))+'</span><div class="sorow">'+
      soField('so_amt',t('supp.own.amount'),d&&d.amount!=null?String(d.amount).replace('.',LANGUAGE()==='uk'?',':'.'):'',{mode:'decimal',cls:'grow',
        place:SO_INFO&&!suppPrefillOk(SO_INFO.status)?t('supp.dose.doctor'):''})+
      '<label class="k-field grow"><span class="k-flabel">'+esc(t('supp.own.unit'))+'</span><select id="so_unit" onchange="uiDirty(this)">'+
        SUPP_UNITS.map(u=>'<option value="'+u+'"'+((d?d.unit:'mg')===u?' selected':'')+'>'+esc(t(SO_K.unit[u]))+'</option>').join('')+'</select></label></div>'+
      '<p class="tiny dim somsg">'+esc(t('supp.own.doseNote'))+'</p></div>',
    /* caffeine a serving, asked the moment a caffeine pill or a pre-workout is added (Ivan, 20 Dec: «питання в момент»);
       counted on the caffeine card under the water (domain/nutrients.js cafSuppDoses) */
    '<div class="k-field'+(d&&(d.caf!=null||CAF_SUPP_RX.test(d.n||''))?'':' sohide')+'" data-caf="1">'+
      soField('so_caf',t('supp.own.caf'),d&&d.caf!=null?String(d.caf):'',{mode:'numeric'})+
      '<p class="tiny dim somsg">'+esc(t('supp.own.cafNote'))+'</p></div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.sched'))+'</span>'+soChips('kind',SUPP_KINDS.map(k=>[k,t(SO_K.kind[k])]),sc.kind)+
      '<div class="'+dep('every')+'">'+soField('so_every',t('supp.own.every'),sc.every||7,{mode:'numeric'})+'</div>'+
      '<div class="'+dep('weekdays')+'">'+soChips('wd',[1,2,3,4,5,6,7].map(n=>[String(n),wd[n-1]]),(sc.days||[]).map(String),'checkbox')+'</div>'+
      '<div class="sorow'+dep('cycle')+'">'+soField('so_on',t('supp.own.on'),sc.on||8,{mode:'numeric',cls:'grow'})+soField('so_off',t('supp.own.off'),sc.off||4,{mode:'numeric',cls:'grow'})+'</div>'+
      '<div class="'+dep('every cycle weekdays daily')+'">'+soField('so_start',t('supp.own.start'),sc.start||today(),{type:'date'})+'</div>'+
      '<div class="sotimes'+dep('daily every weekdays cycle train')+'">'+tf+
        '<button type="button" class="k-btn ghost soaddt'+(times.length>=SO_TIMES?' sohide':'')+'" onclick="soMoreTime()">'+icon('plus',16)+esc(t('supp.own.addTime'))+'</button></div>'+
      '<p class="tiny dim somsg'+dep('prn')+'">'+esc(t('supp.own.prnNote'))+'</p></div>',
    '<div class="sodep'+(form==='injection'?'':' sohide')+'" data-for-form="injection">'+soChips('rot',[['1',t('supp.own.rotate')]],d&&d.rotate?'1':'','checkbox')+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.stock'))+'</span>'+
      soField('so_left',t('supp.own.leftAny'),d&&d.stock?String(d.stock.left).replace('.',LANGUAGE()==='uk'?',':'.'):'',{mode:'decimal'})+
      '<p class="tiny dim somsg">'+esc(t('supp.own.stockNote'))+'</p></div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.watch'))+'</span>'+
      soChips('on',[['sleep',tr('Сон')],['recovery',tr('Відновлення')],['train',tr('Тренування')],['energy',tr('Енергія')]],d?d.on:'energy')+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.effect'))+'</span>'+
      soChips('eff',[['chronic',tr('Діє тижнями')],['acute',tr('Того ж дня')]],d?d.effect:'chronic')+'</div>',
    '<label class="k-field"><span class="k-flabel">'+esc(t('supp.own.note'))+'</span><textarea id="so_note" rows="2" maxlength="200" placeholder="'+esc(t('supp.own.notePh'))+'" oninput="uiDirty(this)">'+esc(d?d.note||'':'')+'</textarea></label>',
    d?soFxHtml(d):'',
    d?suppStackNotes().filter(n=>n.names.indexOf(d.n)>=0).map(n=>'<p class="sm sored">'+icon('warn',14)+'<span>'+esc(t(n.k==='dupGlp1'?'supp.stack.dupGlp1':'supp.stack.hypoMix',{names:n.names.join(', ')}))+'</span></p>').join(''):'',
    d?uiBtn(t('supp.own.del'),"suppDropAsk('"+d.id+"')",'danger'):'',
    suppMedNote()
  );
  return uiScreen({title:d?t('supp.own.edit'):t('supp.own.new'),body:'<div class="soform">'+body+'</div>',
    bar:uiBtn(d?t('supp.own.save'):t('supp.own.add'),'suppOwnSave()','primary k-idle',' data-save')});
}
/* Show what belongs to the chosen kind and form; mark the chosen chips. */
function soSync(){
  const root=document.querySelector('.soform'); if(!root)return;
  const v=n=>{const c=root.querySelector('input[name="so_'+n+'"]:checked');return c?c.value:''};
  const kind=v('kind'), form=v('form');
  root.querySelectorAll('.sochip').forEach(l=>{const i=l.querySelector('input');l.classList.toggle('on',i.checked)});
  root.querySelectorAll('[data-for]').forEach(e=>e.classList.toggle('sohide',e.dataset.for.split(' ').indexOf(kind)<0));
  root.querySelectorAll('[data-for-form]').forEach(e=>e.classList.toggle('sohide',e.dataset.forForm!==form));
  /* a time field with a value is always shown, so a draft brings all of them back */
  root.querySelectorAll('.sotime').forEach(l=>{if(l.querySelector('input').value)l.classList.remove('sohide')});
  const more=root.querySelector('.soaddt'); if(more)more.classList.toggle('sohide',!root.querySelector('.sotime.sohide'));
  const nm=root.querySelector('#so_n'), cf=root.querySelector('#so_caf'), cb=root.querySelector('[data-caf]');
  if(cb)cb.classList.toggle('sohide',!(nm&&CAF_SUPP_RX.test(nm.value))&&!(cf&&cf.value));
}
function soMoreTime(){const l=document.querySelector('.soform .sotime.sohide');if(l){l.classList.remove('sohide');const i=l.querySelector('input');i.focus()}soSync()}
/* The form as the model takes it. Numbers typed with a comma are numbers. */
function soRead(){
  const root=document.querySelector('.soform'), $v=id=>{const e=root.querySelector('#'+id);return e?e.value.trim():''};
  const num=s=>s===''?null:+String(s).replace(',','.').replace(/\s/g,'');
  const pick=n=>{const c=root.querySelector('input[name="so_'+n+'"]:checked');return c?c.value:''};
  const kind=pick('kind');
  const times=[...root.querySelectorAll('.sotime:not(.sohide) input')].map(i=>i.value).filter(Boolean);
  return{n:$v('so_n'),form:pick('form'),amount:num($v('so_amt')),unit:$v('so_unit'),
    sched:{kind,start:$v('so_start')||today(),every:num($v('so_every')),on:num($v('so_on')),off:num($v('so_off')),
      days:[...root.querySelectorAll('input[name="so_wd"]:checked')].map(i=>+i.value)},
    times:kind==='prn'?[]:times,rotate:!!(root.querySelector('#so_rot_1')||{}).checked,
    stock:{left:num($v('so_left'))},note:$v('so_note'),on:pick('on'),effect:pick('eff'),caf:num($v('so_caf')),
    info:SO_INFO&&SO_INFO.cls?{cls:SO_INFO.cls,status:SO_INFO.status}:(SO_INFO===null?null:undefined)};
}
/* The schedule in a few words: "раз на 7 днів", "Пн, Чт · 2 рази на день". */
function suppSchedText(id){
  const d=suppCustom().find(x=>x.id===id), x=suppMine().find(y=>y.id===id); if(!d||!d.sched)return'';
  const sc=d.sched, wd=t('supp.own.wdShort').split(','), k=x?suppSlots(x).length:1;
  const base=sc.kind==='every'?t('supp.sched.every',{n:sc.every}):sc.kind==='cycle'?t('supp.sched.cycle',{on:sc.on,off:sc.off}):
    sc.kind==='weekdays'?sc.days.map(n=>wd[n-1]).join(', '):t(SO_K.sched[sc.kind]);
  return base+(k>1?' · '+t('supp.sched.times',{n:k}):'');
}
function suppOwnSave(){
  const o=soRead(), err=suppCustomError(o);
  if(err){toast(t(SO_K.err[err],{lim:CAF_ODD}),{kind:'warn'});return}
  const d=suppSaveCustom(o,SO_ID); if(!d)return;
  uiFormDone('so:'+(SO_ID||'new'));
  save();back();suppSync();
}

/* ---------- patterns ---------- */
function suppPatterns(){
  const mine=suppMine();
  let h='<h3>'+esc(tr('Закономірності'))+'</h3><p class="tiny dim" style="margin:0 0 12px">'+
    esc(tr('Порівняння твоїх же днів із добавкою і без неї. Це кореляція, а не доказ: багато що міняється водночас. Для сну потрібні відповіді «Як день» після тренувань.'))+'</p>';
  mine.forEach(function(x){
    const def=suppDef(x.id), p=suppPattern(x.id);
    h+='<div class="sppat"><div class="sppath"><b>'+esc(tr(def.n))+'</b><span class="num">'+(p.adherence!=null?p.adherence+'%':'—')+'</span></div>'+
      '<div class="spbar"><i style="width:'+(p.adherence||0)+'%"></i></div>'+
      '<span class="tiny dim">'+esc(tr('Прийнято'))+' '+p.yes+' · '+esc(tr('пропущено'))+' '+p.no+' '+esc(tr('за 90 днів'))+'</span>';
    const ready=p.metrics.filter(m=>m.enough);
    if(!p.marked)h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(tr('Ще нема позначок.'))+'</p>';
    else if(!ready.length){
      const m=p.metrics[0];
      h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(tr(p.before?'Діє тижнями: порівняю 4 тижні до початку з часом відтоді, коли набереться 3 тижні позначок.':'Замало днів для порівняння'))+
        (m&&!p.before?' ('+m.with.n+' / '+m.without.n+'; '+esc(tr('треба від'))+' '+SUPP_MIN+')':'')+'.</p>';
    }else{
      const f=(m,v)=>m.unit==='%'?fmtSigned(v,1)+'%':(m.unit==='кг/тиж'?fmtSigned(v,2):fmtFix(v,1));
      h+='<div class="spgrid"><span></span><span>'+esc(tr(p.before?'Відтоді':'З ним'))+'</span><span>'+esc(tr(p.before?'До того':'Без нього'))+'</span><span></span>';
      ready.forEach(function(m){
        h+='<b>'+esc(tr(m.name))+' <i>'+esc(tr(m.unit))+'</i></b><span class="num">'+f(m,m.with.m)+'</span><span class="num">'+f(m,m.without.m)+'</span>'+
          '<span class="num '+(m.good===true?'up':(m.good===false?'down':''))+'">'+fmtSigned(m.diff,m.unit==='кг/тиж'?2:1)+'</span>';
      });
      h+='</div>';
    }
    h+='<div class="sppool" id="pool_'+x.id.replace(/[^a-z0-9_]/gi,'')+'">'+(researchOn()?uiWaitIn('Інші користувачі: завантажую…'):
      '<span>'+esc(tr('Що помічали інші з тим самим — анонімно, за згодою.'))+' <button class="linkbtn" onclick="researchSheet()">'+esc(tr('Докладніше'))+'</button></span>')+'</div>';
    h+='</div>';
  });
  sheet(h);
  if(researchOn())mine.forEach(function(x){
    researchPool(x.id).then(function(r){
      const el=$('#pool_'+x.id.replace(/[^a-z0-9_]/gi,'')); if(!el)return;
      if(!r||!r.enough){el.innerHTML=tr('<span>'+esc(tr('Інші користувачі: поки замало людей з цією позначкою (треба від 30).'))+'</span>');return}
      const nm={sleep:'Сон',energy:'Енергія',train:'Тренування',recovery:'Крепатура',weight:'Вага'};
      let g='<span>'+esc(tr('У людей, що позначали це'))+' · '+r.people+'</span><div class="spgrid"><span></span><span>'+esc(tr('З ним'))+'</span><span>'+esc(tr('Без нього'))+'</span><span>n</span>';
      Object.keys(r.metrics).forEach(function(k){const m=r.metrics[k];
        g+='<b>'+esc(tr(nm[k]||k))+'</b><span class="num">'+fmtFix(m.w,k==='weight'?2:1)+'</span><span class="num">'+fmtFix(m.o,k==='weight'?2:1)+'</span><span class="num">'+m.n+'</span>'});
      el.innerHTML=tr(g+'</div><span style="margin-top:6px">'+esc(tr('Це не означає, що саме воно так діє: такі люди часто міняють і інше водночас.'))+'</span>');
    });
  });
}

/* ---------- reminders on the server ---------- */
let SUPPSYNC=null;
/* A catalogue supplement goes to the server under both its names (key
   supp.name.<id> once it exists, the dictionary until then), so the push is
   worded in whatever language the person reads the app in when it is sent.
   One the person added keeps the name they typed. */
function suppPushName(x){
  const own=!SUPPS.some(function(c){return c.id===x.id});
  return Object.assign({},x,{name:own?x.name:bothLangs(x.name,'supp.name.'+x.id)});
}
function suppSync(){
  clearTimeout(SUPPSYNC);
  SUPPSYNC=setTimeout(function(){
    if(typeof signedIn!=='function'||!signedIn())return;
    const s=suppState();            // reading, to decide what to send
    api('supps',{method:'POST',body:{on:!!s.remind&&suppMine().length>0,tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'),items:suppSchedule().map(suppPushName)}}).catch(function(){});
  },800);
}
document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{if(suppMine().length)suppSync()}catch(e){}},1500)});

/* ---------- caffeine of the day, under the water card ----------
   Ivan, 15 Dec: coffee and energy drinks are logged as food; under the water
   card the day's caffeine and the time of the last dose («Да-да-да, було б
   чудово»). Ivan, 20 Dec, of the pictures, variant C: «Мені подобається
   найбільший варіант… Оцей найбільше мені подобається візуально, дуже гарно».
   The Water card's sibling: a faint --caffeine over the tile, the cup and the
   figure in --caffeine. The figure against EFSA's 400 mg (S115), whether the
   last dose is clear of bedtime by 8 hours (S116), the day from 06:00 to
   bedtime with each dose where it was had, and three drinks in one tap.
   Pills and pre-workouts ticked in Supplements are on it too (caffeineDay).
   The figure turns warn past a limit (400 mg a day, 200 mg at once). */
/* an id as it may ride in an inline handler: only the characters an id is made of (as screen-food.js safeId) */
const cafSid=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_-]/g,'');
function caffeineCard(){
  if(!cafCardOn())return'';
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const c=caffeineDay(d), L=caffeineLate(d), bed=cafBed(d), lim=CAF_EFSA.day;
  const over=c.mg>lim||c.items.some(function(x){return x.mg>CAF_EFSA.dose});
  const cut=cafHM(((bed-CAF_SLEEP_GAP)%1440+1440)%1440), late=!!(L&&L.late), p=Math.min(1,c.mg/lim);
  const status=t(late?'food.cafLatePill':'food.cafClear');
  const meta=!c.items.length?t('food.cafMetaNone',{cut:cut}):c.last==null?t('food.cafMetaNoTime',{cut:cut}):
    late?t('food.cafMetaLate',{t:c.last,h:Math.round(L.before/6)/10}):t('food.cafMetaOk',{t:c.last,cut:cut});
  /* the figure is one key: the number in it is drawn large, the rest stays as the language has it */
  const SEP='\u0001', fig=t('food.cafFig',{v:SEP,lim:lim}).split(SEP), line=t('food.cafFig',{v:c.mg,lim:lim});
  const qb=function(id){const x=cafDrink(id), mg=cafDrinkMg(x);
    return'<button class="btn" aria-label="'+esc(t('food.cafAddA',{name:t(CAF_Q_KEY[id]),mg:mg}))+'" onclick="cafQuick(\''+id+'\','+dq+')"'+(ahead?' disabled':'')+'>'+
      '<span class="cafbl"><b>'+esc(t(CAF_Q_KEY[id]))+'</b><small>'+icon(CAF_ICON[id],16)+'<span class="num">'+esc(t('food.cafMg',{mg:mg}))+'</span></small></span></button>'};
  return'<div class="card cafcard" id="cafcard">'+
    '<div class="whead"><span class="cafic">'+icon('cafCup',20)+'</span><b class="wttl">'+esc(t('food.cafName'))+'</b>'+
      '<button class="k-icon wgear" aria-label="'+esc(t('food.cafMore'))+'" onclick="cafMoreOpen()"'+(ahead?' disabled':'')+'>'+icon('plus',20)+'</button>'+
      '<button class="k-icon wgear" aria-label="'+esc(t('food.cafSet'))+'" onclick="cafGear()">'+icon('settings',20)+'</button></div>'+
    '<div class="caffig" role="text" aria-label="'+esc(line+', '+status+(over?', '+t('food.cafOverShort'):'')+'. '+meta)+'">'+
      '<span class="cafnum" aria-hidden="true">'+esc(fig[0])+'<b class="num'+(over?' cafover':'')+'">'+esc(fmtNum(c.mg))+'</b>'+esc(fig[1]||'')+'</span>'+
      '<span class="cafpill '+(late?'warn':'ok')+'" aria-hidden="true">'+icon(late?'warn':'cafMoon',14)+esc(status)+'</span></div>'+
    '<div class="wbar cafbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p*100)+'" aria-label="'+esc(t('food.cafName'))+'" style="--p:'+p.toFixed(4)+'"><i></i></div>'+
    cafTimeline(c,d,bed)+
    /* named for what it opens, so its name stays the same whatever the day says (the meta is read with the figure) */
    '<button type="button" class="cafmeta" aria-label="'+esc(t('food.cafTitle'))+'" onclick="caffeineInfo('+dq+')"><span aria-hidden="true">'+esc(meta)+'</span>'+
      '<span class="cafmr">'+(c.items.length?esc(t(c.items.some(function(x){return x.src==='supp'})?'food.cafSources':'food.cafDrinks',{n:c.items.length})):'')+icon('fwd',14)+'</span></button>'+
    '<div class="cafbtns">'+CAF_QUICK.map(qb).join('')+'</div></div>';
}
const CAF_Q_KEY={espresso:'food.cafQ_espresso',coffee:'food.cafQ_coffee',energy:'food.cafQ_energy'};
const CAF_G_KEY={coffee:'food.cafG_coffee',tea:'food.cafG_tea',soda:'food.cafG_soda'};
const CAF_ICON={espresso:'cafCup',espresso2:'cafCup',coffee:'cafMug',americano:'cafMug',cappuccino:'cafCup',latte:'cafMug',latte2:'cafMug',
  tea:'cafMug',green:'cafMug',cola:'glass',energy:'cafBolt',energy2:'cafBolt'};
/* The day from 06:00 to half an hour past bedtime. Doses close in time are
   one bar, as tall as their milligrams together against one 200 mg dose
   (S115) and never taller than the strip, so a day of 25 espressos draws a
   few full bars and the list (the row under it) holds every one. */
const CAF_MERGE=30;   // minutes: about one bar's width on the strip (a drawing measure, not a decision)
function cafTimeline(c,d,bed){
  const t0=6*60, b=bed<12*60?bed+1440:bed, t1=b+30;
  const at=function(m){return b>=1440&&m<t0?m+1440:m};
  const X=function(m){return(Math.max(0,Math.min(1,(at(m)-t0)/(t1-t0)))*100).toFixed(2)+'%'};
  const bars=[];
  c.items.filter(function(x){return x.t!=null}).map(function(x){return{t:at(x.t),mg:x.mg}}).sort(function(a,b){return a.t-b.t})
    .forEach(function(x){const g=bars[bars.length-1];if(g&&x.t-g.t<=CAF_MERGE)g.mg+=x.mg;else bars.push({t:x.t,mg:x.mg})});
  const cutM=b-CAF_SLEEP_GAP, cutX=(cutM-t0)/(t1-t0);
  const isNow=d===today(), now=at(minsNow()), showNow=isNow&&now>=t0&&now<=t1;
  return'<div class="caftl" aria-hidden="true"><div class="caftrk"><span class="caflate" style="left:'+X(cutM)+'"></span>'+
    bars.map(function(g){return'<span class="cafdose" style="left:'+X(g.t)+';height:'+Math.max(5,Math.min(22,Math.round(g.mg/CAF_EFSA.dose*22)))+'px"></span>'}).join('')+'</div>'+
    (showNow?'<span class="cafnow" style="left:'+X(now)+'"></span><span class="caftop" style="left:'+X(now)+'">'+esc(t('food.cafNow'))+'</span>':'')+
    '<span class="caflab l0">'+esc(cafHM(t0))+'</span>'+
    (cutX>0.16&&cutX<0.84?'<span class="caflab" style="left:'+X(cutM)+'">'+esc(cafHM(((cutM%1440)+1440)%1440))+'</span>':'')+
    '<span class="caflab l1">'+icon('cafMoon',14)+esc(cafHM(bed%1440))+'</span></div>';
}
/* One tap: the drink is logged at this minute on the open day, the island
   says what it added and offers to take exactly that entry back. */
function cafQuick(id,d){
  d=d||today(); if(d>today())return;
  const from=caffeineDay(d).mg, e=cafDrinkAdd(id,d);
  if(!e){haptic('bad');return}
  haptic('tap');render();cafMoreRefill();
  cafAddedToast(e,from,d);
}
function cafAddedToast(e,from,d){
  const c=cafOfEntry(e), mg=c?Math.round(c.mg):0;
  toast(t('food.cafAdded',{name:e.name,mg:mg}),{kind:'ok',icon:'cafCup',sub:t('food.cafAddedSub',{a:from,b:caffeineDay(d).mg,lim:CAF_EFSA.day}),
    action:{label:t('food.cafUndo'),fn:function(){undoAddFood(e);render()}}});
}
/* Where a typical figure came from, one key per kind. */
const CAF_SRC_KEY={espresso:'food.cafSrc_espresso',instant:'food.cafSrc_instant',filter:'food.cafSrc_filter',
  green:'food.cafSrc_green',black:'food.cafSrc_black',cola:'food.cafSrc_cola',energy:'food.cafSrc_energy'};
/* The (i): each entry counted with where its figure came from, the EFSA
   limits with a number, and the 8-hour rule against the usual bedtime. */
/* The list behind the card: each counted entry with where its figure came
   from, Edit and Remove; then the EFSA limits with a number and the 8-hour
   rule against the usual bedtime. A dose from Supplements is the same tick
   as there: Edit opens it there, Remove marks it not taken. */
function caffeineInfo(d){
  d=d||today();
  const c=caffeineDay(d), bed=cafBed(d), late=caffeineLate(d), dq="'"+d+"'";
  const mg=v=>t('food.cafMg',{mg:fmtNum(v)});
  const rows=c.items.map(function(x){
    const sub=x.src==='supp'?t('food.cafSrcSupp',{mg:x.mg}):x.src==='own'?t('food.cafSrcOwn'):x.shots?t('food.cafSrcShot',{n:x.shots,v:CAF_TYPICAL.find(r=>r.k===x.k).shot}):
      t(CAF_SRC_KEY[x.k],{v:CAF_TYPICAL.find(r=>r.k===x.k).per100});
    const name=x.src==='supp'&&x.cat?tr(x.name):x.name;
    const ref=x.src==='supp'?"'"+cafSid(x.sid)+"'":"'"+cafSid(x.id)+"'";
    const end='<span class="cafed"><button type="button" aria-label="'+esc(t('food.cafEditA',{name:name}))+'" onclick="cafEdit('+(x.src==='supp'?1:0)+','+ref+')">'+icon('edit',18)+'</button>'+
      '<button type="button" class="del" aria-label="'+esc(t('food.cafRmA',{name:name}))+'" onclick="cafRmAsk('+(x.src==='supp'?1:0)+','+ref+','+dq+')">'+icon('trash',18)+'</button></span>';
    return uiRow({label:esc(name),raw:true,pic:'<span class="cafpic">'+icon(x.src==='supp'?'pill':'cafCup',20)+'</span>',
      sub:esc((x.t!=null?cafHM(x.t)+' · ':'')+sub),value:mg(x.mg),end:end});
  });
  const big=c.items.filter(function(x){return x.mg>CAF_EFSA.dose});
  let h='<h3>'+esc(t('food.cafTitle'))+'</h3>'+(rows.length?uiList(rows):'')+
    '<p class="sm'+(c.mg>CAF_EFSA.day?' cafover':'')+'">'+esc(t(c.mg>CAF_EFSA.day?'food.cafDayOver':'food.cafDay',{mg:fmtNum(c.mg),lim:CAF_EFSA.day}))+'</p>';
  if(big.length)h+='<p class="sm cafover">'+esc(t('food.cafDoseOver',{mg:fmtNum(big[0].mg),lim:CAF_EFSA.dose}))+'</p>';
  if(late&&late.late)h+='<p class="sm cafover">'+esc(t('food.cafLateFood',{last:late.last,bed:late.bed,h:CAF_SLEEP_GAP/60}))+'</p>';
  h+='<p class="sm muted">'+esc(t('food.cafRule',{h:CAF_SLEEP_GAP/60,bed:cafHM(bed%1440),by:cafHM(((bed-CAF_SLEEP_GAP)%1440+1440)%1440)}))+'</p>'+
    '<p class="sm muted">'+esc(t('food.cafLimits',{day:CAF_EFSA.day,dose:CAF_EFSA.dose}))+'</p>'+
    '<p class="sm muted">'+esc(t('food.cafTeen',{k:CAF_EFSA.teenPerKg,mg:CAF_EFSA.teenPerKg*60}))+'</p>'+
    '<p class="tiny dim">'+esc(t('food.cafHow'))+'</p>';
  sheet(h);
}
/* Edit: a food entry on its own screen, a supplement where it lives. */
function cafEdit(supp,id){
  if(supp){const def=suppDef(id);if(def&&def.custom){closeSheet();suppOwn(id)}else suppDetail(id);return}
  closeSheet();editEntry(id);
}
/* Remove asks first, in the same sheet (a popup never opens over another). */
function cafRmAsk(supp,id,d){
  const c=caffeineDay(d), x=c.items.find(function(y){return supp?y.sid===id:cafSid(y.id)===id});
  if(!x)return;
  const name=supp&&x.cat?tr(x.name):x.name, dq="'"+d+"'";
  sheet('<h3>'+esc(t('food.cafRmQ',{name:name}))+'</h3><p class="muted sm">'+
    esc(t(supp?'food.cafRmSupp':'food.cafRmFood',{time:x.t!=null?cafHM(x.t):'—',mg:x.mg}))+'</p>'+
    uiStack(uiBtn(t('food.cafRm'),'cafRm('+(supp?1:0)+",'"+id+"',"+dq+')','danger block'),uiBtn(t('food.cafCancel'),'caffeineInfo('+dq+')','block')));
}
function cafRm(supp,id,d){
  const c=caffeineDay(d), x=c.items.find(function(y){return supp?y.sid===id:cafSid(y.id)===id});
  if(!x){closeSheet();return}
  const name=supp&&x.cat?tr(x.name):x.name;
  closeSheet();
  if(supp){
    /* the same tick as in Supplements: one dose fewer, never below none */
    suppMark(id,d,false);save();render();suppSync();
    toast(t('food.cafRemoved',{name:name}),{kind:'info',icon:'trash',action:{label:t('food.cafUndo'),fn:function(){suppMark(id,d,true);save();render();suppSync()}}});
    return;
  }
  const back=rmFood(id);
  toast(t('food.cafRemoved',{name:name}),{kind:'info',icon:'trash',action:back?{label:t('food.cafUndo'),fn:back}:null});
}
/* The gear: show or hide the card, and where bedtime comes from. */
function cafGear(){
  sheet('<h3>'+esc(t('food.cafGearT'))+'</h3><div class="card setcard">'+switchRow(t('food.cafShow'),cafCardOn(),'cafCardS',{sub:t('food.cafShowSub')})+'</div>'+
    uiList([uiRow({raw:true,label:esc(t('food.cafBed')),sub:esc(t('food.cafBedSub')),value:cafHM(cafBed()%1440),chev:1,onclick:'dayOpen()'})]));
}
function cafCardS(v){ST.settings.cafCard=v==='1';save();cafGear();render()}
/* Settings › Nutrition calls this one (ui/screen-profile.js). */
function setCafCardS(v){ST.settings.cafCard=v==='1';save();if(typeof setSheet==='function')setSheet();render()}

/* ---------- More: every caffeine source, a screen of its own ----------
   Ivan, 20 Dec: «кава є різна… дабл еспресо… дабл латте… чай… предтрени…
   кофеїн таблетками» and «зроби так, щоб це було зручно, щоб не було
   перенаповнено». Short groups, the most used first; supplements are opened
   where they live; anything else as a number in mg. A screen, since it takes
   typing (CLAUDE.md: a popup takes no keyboard). */
function cafMoreOpen(){go('cafmore');uiFormDraft('cafmore','.k-screen')}
function viewCafMore(){
  const d=typeof foodDay==='function'?foodDay():today(), use=cafDrinkUse(), day=cafDrinkDay(d), ahead=d>today();
  const grp=function(g){
    const list=CAF_DRINKS.filter(function(x){return x.grp===g}).map(function(x,i){return{x:x,i:i,n:use[x.id]||0}})
      .sort(function(a,b){return b.n-a.n||a.i-b.i});
    /* A row: the name adds (as before), the Water card's back arrow takes the newest of today's (variant W,
       Ivan, 20 Dec: «по моментах повернути назад… Одобряю»), and the + adds (the same button as the name,
       for the thumb, with the same name). */
    return uiList(list.map(function(o){const x=o.x, mg=cafDrinkMg(x), name=cafDrinkName(x), n=(day[x.id]||[]).length, q="'"+x.id+"'";
      const sub=t('food.cafPortion',{ml:x.g,mg:mg})+(n?' · '+t('food.cafToday',{n:n}):'');
      return '<div class="k-row cafrow">'+
        '<button type="button" class="cafadd" aria-label="'+uiAttr(t('food.cafAddA',{name:name,mg:mg}))+'" onclick="cafMoreAdd('+q+')"'+(ahead?' disabled':'')+'>'+
          '<span class="k-pic"><span class="cafpic">'+icon(CAF_ICON[x.id],20)+'</span></span>'+
          '<span class="k-main"><span class="k-label">'+esc(name)+'</span><span class="k-sub">'+esc(sub)+'</span></span></button>'+
        (n?'<button type="button" class="btn wic cafback" aria-label="'+uiAttr(t('food.cafBackA',{name:name}))+'" onclick="cafMoreBack('+q+')">'+icon('undo',20)+'</button>':'')+
        '<button type="button" class="cafplus" aria-label="'+uiAttr(t('food.cafAddA',{name:name,mg:mg}))+'" onclick="cafMoreAdd('+q+')"'+(ahead?' disabled':'')+'>'+icon('plus',20)+'</button>'+
      '</div>'}),t(CAF_G_KEY[g]));
  };
  const sup=cafSuppMine().map(function(s){const def=suppDef(s.id), name=def.custom?def.n:tr(def.n);
    return uiRow({raw:true,pic:'<span class="cafpic">'+icon('pill',20)+'</span>',label:esc(name),
      sub:esc(s.mg?t('food.cafSuppDose',{mg:s.mg,n:suppDoneCount(s.id,d)}):t('food.cafSuppNoMg')),
      onclick:def.custom?"suppOwn('"+s.id+"')":"suppDetail('"+s.id+"')",chev:1})});
  sup.push(uiRow({raw:true,pic:'<span class="cafpic">'+icon('plus',20)+'</span>',label:esc(t('food.cafSuppAdd')),onclick:'suppOwn()',chev:1}));
  const body=uiStack(grp('coffee'),grp('tea'),grp('soda'),uiList(sup,t('food.cafG_supp')),
    '<div class="k-group"><div class="k-sec">'+esc(t('food.cafG_own'))+'</div>'+
      uiField({id:'caf_mg',label:t('food.cafOwnLbl'),mode:'numeric',oninput:'uiDirty(this)'})+'</div>');
  return uiScreen({title:t('food.cafMoreT'),body:'<div class="cafmore">'+body+'</div>',
    bar:uiBtn(t('food.cafOwnBtn'),'cafOwnSave()','primary k-idle',' data-save')});
}
/* the screen was drawn again under the own-mg field: what was typed there comes back from its draft */
function cafMoreRefill(){if(NAV.length&&NAV[NAV.length-1].screen==='cafmore')uiFormDraft('cafmore','.k-screen')}
/* + stays on the list, like a tap on the Water card (variant W): the row's count goes up and the island
   offers Undo. */
function cafMoreAdd(id){
  const d=typeof foodDay==='function'?foodDay():today(); if(d>today())return;
  const from=caffeineDay(d).mg, e=cafDrinkAdd(id,d);
  if(!e){haptic('bad');return}
  haptic('tap');render();cafMoreRefill();
  cafAddedToast(e,from,d);
}
/* The back arrow: the newest of today's entries of this drink goes, through the food log's own removal (its
   tombstone, dropRec('food')); tapped again it walks back one entry at a time, as Water's does. */
function cafMoreBack(id){
  const d=typeof foodDay==='function'?foodDay():today(), e=(cafDrinkDay(d)[id]||[])[0];
  if(!e)return;
  const from=caffeineDay(d).mg;
  haptic('tap');rmFood(safeId(e.id));cafMoreRefill();
  toast(t('food.cafRemoved',{name:e.name}),{kind:'info',icon:'undo',sub:t('food.cafAddedSub',{a:from,b:caffeineDay(d).mg,lim:CAF_EFSA.day})});
}
function cafOwnSave(){
  const d=typeof foodDay==='function'?foodDay():today(), v=decNum(($('#caf_mg')||{}).value);
  if(!cafMgOk(v)){toast(t('food.cafOwnOdd',{lim:CAF_ODD}),{kind:'warn'});return}
  const from=caffeineDay(d).mg, e=cafOwnAdd(v,d);
  if(!e){haptic('bad');return}
  haptic('tap');uiFormDone('cafmore');back();
  cafAddedToast(e,from,d);
}
if(typeof uiFormDef==='function')uiFormDef('cafmore',{get title(){return t('food.cafMoreT')},open:function(){cafMoreOpen()}});
