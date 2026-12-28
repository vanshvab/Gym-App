/* OVERHUMAN — supplements on the food screen
   One card: today's stack in time order, a tap to tick each one. Choosing,
   timing and patterns live in sheets behind it, so the card stays a list of
   what to take today and nothing else.                                     */

/* The one figure of a ready-list entry, said as what it is: "Upper limit: 250 mg a day". */
const SUPP_FK={study:'supp.fk.study',max:'supp.fk.max',label:'supp.fk.label'};
function suppFactLine(d){const f=suppFact(d);return f?t(SUPP_FK[f.k])+': '+f.v:''}
function suppCard(){
  const mine=suppMine();
  if(!mine.length)
    return'<div class="sectitle">'+esc(t('supp.title'))+'</div><button class="card spempty" onclick="suppPick()">'+
      '<span class="metic">'+icon('pill',20)+'</span><span class="grow"><b class="sm">'+esc(t('supp.card.emptyT'))+'</b>'+
      '<span class="tiny dim">'+esc(t('supp.card.emptyP'))+'</span></span><i>›</i></button>';
  /* The screen's open day (screen-food.js): yesterday's ticks go on
     yesterday. A day ahead shows its plan, with nothing to tick yet. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), isNow=d===today();
  const list=suppToday(d), done=list.filter(x=>suppTaken(x.id,d)===true).length, now=new Date().getHours()*60+new Date().getMinutes();
  /* "1 / 3" is a tally of the ticks. A past day with nothing ticked at all
     has no tally: nobody wrote it down, and "0 / 3" would read as three
     skipped. Today and a day ahead show the count as it stands. */
  const marked=list.some(x=>suppTaken(x.id,d)!=null);
  const tally=!list.length?'':(d<today()&&!marked?esc(t('food.suppUnmarked')):done+' / '+list.length);
  let h='<div class="sectitle">'+esc(t('supp.title'))+(tally?' <span class="sxready">'+tally+'</span>':'')+'</div><div class="card spcard">';
  if(!list.length)h+='<p class="tiny dim" style="margin:0">'+esc(isNow?t('supp.card.noneToday'):t('food.suppNoneDay'))+'</p>';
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
  /* the old functions, only for the entries that had them and only until the notice has run out (domain/supp-safety.js) */
  suppCustom().forEach(function(c){
    if(suppFxRed(c.id,d).length)h+='<button class="spwarn" onclick="suppOwn(\''+c.id+'\')">'+icon('warn',14)+'<span>'+esc(t('supp.card.red',{name:c.n}))+'</span></button>';
  });
  suppStackNotes().forEach(function(n){
    h+='<div class="spwarn">'+icon('warn',14)+'<span>'+esc(t(n.k==='dupGlp1'?'supp.stack.dupGlp1':'supp.stack.hypoMix',{names:n.names.join(', ')}))+'</span></div>';
  });
  if(suppOldOn())h+='<button class="spwarn spold" onclick="suppOldNotice()">'+icon('info',14)+'<span>'+
    esc(suppOldEnd()?t('supp.old.cardOn',{d:suppOldDay()}):t('supp.old.card'))+'</span>'+icon('fwd',14)+'</button>';
  const notes=suppNotes().filter(n=>n.k==='warn');
  if(notes.length)h+='<button class="spwarn" onclick="suppPick()">'+icon('warn',14)+'<span>'+esc(tr(notes[0].t))+(notes.length>1?' · +'+(notes.length-1):'')+'</span></button>';
  h+='<div class="spfoot"><button class="btn sm grow" onclick="suppPatterns()">'+icon('trendUp',16)+esc(t('supp.card.patterns'))+'</button>'+
    '<button class="btn sm grow" onclick="suppPick()">'+icon('settings',16)+esc(t('supp.card.setup'))+'</button></div>';
  return h+'</div>';
}
/* Under the name: the dose, how many of today's doses are in, and for an
   injection that rotates, the site the next one goes to. */
function suppCardSub(x,d){
  const id=x.id, k=suppSlots(x).length, dose=suppDoseText(id), parts=[dose||(id==='caffeine'?t('supp.card.noDose'):'')].concat(suppIngLine(suppDef(id)));
  if(k>1)parts.push(t('supp.card.of',{done:suppDoneCount(id,d),n:k}));
  const z=suppSnz(id,d); if(z&&d===today()&&suppTaken(id,d)==null)parts.push(t('supp.snz.card',{t:z.at}));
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
  let h='<h3>'+esc(t('supp.title'))+'</h3><p class="muted sm" style="margin:0 0 6px">'+esc(t('supp.pick.lead'))+'</p>';
  const notes=suppNotes();
  if(notes.length)h+='<div class="spnotes">'+notes.map(n=>'<div class="spnote '+n.k+'"><b>'+esc(tr(n.t))+'</b><span>'+esc(tr(n.p))+'</span></div>').join('')+'</div>';
  /* The person's own: anything else, under any name; and an entry that left the ready list. */
  const oldRow=mine.map(x=>suppDef(x.id)).filter(d=>d.old).map(d=>'<div class="sppick"><button class="grow spinfo" onclick="suppDetail(\''+d.id+'\')"><b>'+esc(tr(d.n))+'</b><span>'+esc(tr(suppDoseText(d.id)))+'</span></button>'+
      '<button class="sptog" aria-pressed="true" aria-label="'+esc(t('supp.pick.delete'))+'" onclick="suppDropAsk(\''+d.id+'\')">'+icon('trash',16)+'</button></div>').join('');
  h+='<div class="setsec">'+esc(t('supp.pick.own'))+'</div><div class="menu">'+oldRow+
    suppCustom().map(x=>'<div class="sppick"><button class="grow spinfo" onclick="suppOwn(\''+x.id+'\')"><b>'+esc(x.n)+'</b><span>'+esc([suppDoseText(x.id),suppSchedText(x.id)].filter(Boolean).join(' · '))+'</span></button>'+
      '<button class="sptog" aria-pressed="true" aria-label="'+esc(t('supp.pick.delete'))+'" onclick="suppDropAsk(\''+x.id+'\')">'+icon('trash',16)+'</button></div>').join('')+
    '<button class="spadd" onclick="suppOwn()">'+icon('plus',16)+esc(t('supp.own.addBtn'))+'</button>'+
    /* straight to the camera: the same screen, the label read into it (Ivan, 20 Dec) */
    '<button class="spadd" onclick="suppOwnScan()">'+icon('camera',16)+esc(t('supp.scan.btn'))+'</button>'+
    (suppFxDays().length?'<button class="spadd" onclick="suppOldRecords()">'+icon('diary',16)+esc(t('supp.old.records'))+'</button>':'')+'</div>';
  SUPP_G.forEach(function(g){
    h+='<div class="setsec">'+esc(tr(g[1]))+'</div><div class="menu">';
    SUPPS.filter(x=>x.g===g[0]&&(suppOffered(x)||suppHas(x.id))).forEach(function(x){
      const on=suppHas(x.id);
      h+='<div class="sppick"><button class="grow spinfo" onclick="suppAbout(\''+x.id+'\')"><b>'+esc(tr(x.n))+'</b><span>'+esc(suppFactLine(x))+'</span></button>'+
        '<button class="sptog" aria-pressed="'+on+'" aria-label="'+esc(t(on?'supp.pick.remove':'supp.pick.add'))+'" onclick="suppToggle(\''+x.id+'\')">'+icon(on?'check':'plus',18)+'</button></div>';
    });
    h+='</div>';
  });
  if(suppMinor())h+='<p class="tiny dim" style="margin:8px 0 0">'+esc(t('supp.pick.young'))+'</p>';
  /* The hours are My day's (Settings → My day); here only a summary that
     leads there, and this list's own switch. */
  h+=dayLinkRow()+'<div class="card setcard">'+
    switchRow(t('supp.pick.remind'),!!s.remind,'suppRemindS')+
    (s.remind?switchRow(t('supp.names'),suppNamesOn(),'suppNamesS',{sub:t('supp.namesSub')}):'')+
    '<p class="tiny dim" style="margin:4px 0 8px">'+esc(t('supp.pick.remindNote'))+'</p></div>'+
    suppMedNote();
  sheet(h);
}
function suppToggle(id){if(suppHas(id))suppRemove(id);else suppAdd(id);save();suppPick();render();suppSync()}
function suppAnchor(k,v){if(hm(v)==null)return;suppState()[k]=v;suppReanchor();save();suppPick();render();suppSync()}
function suppRemindS(v){suppRemindSet(v==='1');save();suppPick();suppSync()}
function suppDropAsk(id){const d=suppDef(id);confirmSheet(t('supp.drop.title',{name:d?(d.old?tr(d.n):d.n):''}),t('supp.drop.body'),t('supp.pick.delete'),function(){if(d&&d.old)suppRemove(id);else suppDropCustom(id);save();suppPick();render();suppSync()})}
/* The names of what is taken, on a locked phone: only on the person's own yes (Ivan, 24 Dec: «теж виправляй»). The
   server is told and builds the notification without them otherwise (worker/push.js suppMsg). */
function suppNamesOn(){return ST.settings.suppNames===true}
function suppNamesSet(v){ST.settings.suppNames=v==='1';suppRemShowAll();save();suppSync()}
function suppNamesS(v){suppNamesSet(v);suppPick()}

/* What it is, before choosing it. */
function suppAbout(id){
  const d=suppDef(id); if(!d)return;
  const on=suppHas(id), f=suppFact(d);
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    '<div class="spfacts"><div><span>'+esc(t(SUPP_FK[f.k]))+'</span><b>'+esc(f.v)+'</b></div><div><span>'+esc(t('supp.fact.ideal'))+'</span><b class="num">'+suppIdeal(id)+'</b></div>'+
    '<div><span>'+esc(t('supp.fact.effect'))+'</span><b>'+esc(t(d.effect==='acute'?'supp.fact.acute':'supp.fact.chronic'))+'</b></div></div>'+
    '<p class="sm" style="margin:14px 0 0;color:var(--fg-2)">'+esc(suppTx(suppOf(d,'why')))+'</p>'+suppSmall(d)+
    '<button class="btn block '+(on?'':'primary')+'" style="margin-top:16px" onclick="suppToggle(\''+id+'\')">'+esc(t(on?'supp.pick.remove':'supp.pick.add'))+'</button>'+
    '<button class="linkbtn" style="display:block;margin:12px auto 0" onclick="suppPick()">'+esc(t('supp.about.back'))+'</button>'+
    suppMedNote());
}
/* Under what it is: how it behaves, the line for under 18, and where its figure comes from. */
function suppSmall(d){
  const p=s=>s?'<p class="tiny dim" style="margin:8px 0 0">'+esc(s)+'</p>':'', src=suppOf(d,'src');
  return p(suppTx(suppOf(d,'tip')))+p(suppYoung(d)?suppTx(suppOf(d,'note')):'')+p(src?t('supp.src.of',{s:t(src)}):'');
}
/* Not medical advice — the same sentence wherever a dose is shown or typed. */
function suppMedNote(){return'<p class="tiny dim spmed">'+esc(t('supp.note.medical'))+'</p>'}
/* One of mine: time, dose, which days. */
function suppDetail(id){
  const d=suppDef(id), x=suppMine().find(y=>y.id===id); if(!d||!x)return;
  if(d.custom){suppEntry(id);return}
  const ideal=d.old?'':suppIdeal(id);   // nothing is advised for what left the ready list
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    (d.why?'<p class="sm" style="margin:0 0 6px;color:var(--fg-2)">'+esc(suppTx(suppOf(d,'why')))+'</p><p class="sm" style="margin:8px 0 0">'+esc(suppFactLine(d))+'</p>'+suppSmall(d):
      '<p class="tiny dim" style="margin:0 0 6px">'+esc(t('supp.detail.ownNote'))+'</p>')+
    '<div class="card setcard" style="margin-top:10px">'+
    dtField('sp_time',{kind:'time',value:x.time,label:t('supp.detail.time'),onpick:v=>{suppSet(id,{time:v});save();render();suppSync()}})+
    (ideal?'<p class="tiny dim" style="margin:-4px 0 8px">'+t('supp.detail.idealAt',{time:'<b class="num">'+ideal+'</b>'})+
      (x.auto===false&&x.time!==ideal?' <button class="linkbtn" onclick="suppSet(\''+id+'\',{auto:true});save();suppDetail(\''+id+'\');render();suppSync()">'+esc(t('supp.detail.restore'))+'</button>':'')+'</p>':'')+
    '<label class="setrow2 setinline"><span>'+esc(t('supp.fact.dose'))+'</span><input type="text" class="sptimein" placeholder="'+esc(t('supp.detail.dosePh'))+'" value="'+esc(suppDoseOn(d,x.dose))+'" onchange="suppSet(\''+id+'\',{dose:this.value});save();render()"></label>'+
    pillRow(t('supp.detail.when'),[['all',t('supp.detail.daily')],['train',t('supp.detail.train')]],x.days,'suppDaysS_'+id.replace(/[^a-z0-9_]/gi,''))+
    uiRow({raw:true,label:esc(t('supp.rem.title')),sub:esc(suppRemText(suppRem(id))),onclick:"suppRemOpen('"+id+"')",chev:1})+
    '</div>'+suppSnzHtml(id)+'<button class="btn block" style="margin-top:14px" onclick="closeSheet()">'+esc(t('supp.detail.done'))+'</button>');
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
  err:{name:'supp.err.name',amount:'supp.err.amount',every:'supp.err.every',days:'supp.err.days',cycle:'supp.err.cycle',times:'supp.err.times',stock:'supp.err.stock',caf:'supp.err.caf',ing:'supp.err.ing'}};
let SO_ID=null;                    // the record being edited, or null for a new one
function suppOwn(id){
  SO_ID=id||null;SO_OPEN={};
  if(SHEET)closeSheet();
  go('suppOwn',{id:SO_ID});
  uiFormDraft('so:'+(SO_ID||'new'),'.k-screen');
  soSync();
}
/* Carried on from the start-up question: the same opener, so the draft is
   filled in and watched again. */
uiFormDef('so',{get title(){return t('supp.pick.own')},open:function(f,id){const k=String(id||'').split(':')[1];suppOwn(k&&k!=='new'?k:null)}});
/* What each code of the diary means. */
const SO_FX={abdpain:'supp.red.abdpain',vomit:'supp.red.vomit',hypo:'supp.red.hypo',gall:'supp.red.gall',neck:'supp.red.neck',allergy:'supp.red.allergy',jaund:'supp.red.jaund',chest:'supp.red.chest',
  nausea:'supp.com.nausea',diarr:'supp.com.diarr',constip:'supp.com.constip',appetite:'supp.com.appetite'};
/* The diary of an entry that had one, until the notice has run out: what usually passes first, then what is a reason
   to see a doctor. A tap is kept at once (it is a diary, not part of the form). After that, a way to the old records. */
function soFxHtml(d){
  const c=suppOldClass(d), days=suppFxDays(d.id);
  if(!c||!suppOldOn())return days.length?'<div class="k-field" id="so_fx">'+uiList([uiRow({pic:uiPic('diary'),label:esc(t('supp.old.records')),raw:true,chev:1,onclick:'suppOldRecords()'})])+'</div>':'';
  const f=suppFx(d.id,today()), red=suppFxRed(d.id,today());
  const chips=(codes,isRed)=>codes.length?'<div class="k-chips">'+codes.map(code=>'<button type="button" class="k-chip sofx'+(isRed?' red':'')+(f[code]===true?' on':'')+'" aria-pressed="'+(f[code]===true)+'" onclick="soFx(\''+d.id+'\',\''+code+'\')">'+esc(t(SO_FX[code]))+'</button>').join('')+'</div>':'';
  return'<div class="k-field" id="so_fx"><span class="k-flabel">'+esc(t('supp.fx.title'))+'</span>'+
    '<p class="tiny dim somsg">'+esc(t('supp.fx.note'))+'</p>'+chips(c.common,false)+
    '<b class="sm">'+esc(t('supp.safe.red'))+'</b>'+chips(c.red,true)+'<p class="tiny somsg">'+esc(t('supp.safe.emerg'))+'</p>'+
    (red.length?'<p class="sm sored" role="alert">'+icon('warn',14)+'<span>'+esc(t('supp.fx.red'))+'</span></p>':'')+'</div>';
}
function soFx(id,code){
  const cur=suppFx(id,today())[code]===true;
  suppFxSet(id,today(),code,!cur);save();
  const d=suppCustom().find(x=>x.id===id), box=document.querySelector('#so_fx');
  if(box&&d)box.outerHTML=soFxHtml(d);
}
/* ---------- the notice and the old records (Ivan, 24 Dec; his pictures 2-supp-5 and 2-supp-6) ----------
   What goes, from which day, and that the reminders stay. «Got it» starts the 30 days, and closes the second notice of
   the last week (suppOldRead); nothing stops before both were read. */
const suppOldDay=()=>fmtDate(suppOldEnd()||addDays(today(),SUPP_OLD_DAYS),{day:'numeric',month:'long'});
function suppOldNotice(){go('suppNotice')}
function viewSuppNotice(){
  const its=suppOldItems(), rows=[['warn','supp.old.combo']];
  if(its.some(suppOldClass))rows.push(['diary','supp.old.diary']);
  if(its.some(d=>d.rotate&&d.form==='injection'))rows.push(['repeat','supp.old.sites']);
  const due=suppOldDue();
  return uiScreen({title:t('supp.old.title'),body:uiStack(
    '<p class="muted">'+esc(t('supp.old.lead',{d:suppOldDay()}))+'</p>',
    uiList(rows.map(r=>uiRow({pic:uiPic(r[0]),label:esc(t(r[1])),raw:true}))),
    '<p><b>'+esc(t('supp.old.warn'))+'</b></p>',
    '<p class="muted sm">'+esc(t('supp.old.keep'))+'</p>',
    uiBtn(t('supp.old.save'),'exportData()','block')),
    bar:uiBtn(t('supp.old.ok'),due?'suppOldOk()':'back()','primary')});
}
function suppOldOk(){suppOldRead();save();back()}
function suppOldRecords(){if(SHEET)closeSheet();go('suppRecords')}
/* Every day of the diary as it was ticked, to read, to download and to delete one by one; nothing new comes here. */
function viewSuppRecords(){
  const days=suppFxDays(), by=[];
  days.forEach(x=>{let g=by.find(y=>y.id===x.id);if(!g)by.push(g={id:x.id,name:x.name,days:[]});g.days.push(x)});
  return uiScreen({title:t('supp.old.records'),body:uiStack(
    by.map(g=>uiList(g.days.map(x=>uiRow({raw:true,cls:'wk-wrap',label:esc(fmtDate(x.d,{day:'numeric',month:'long',year:'numeric'})),sub:x.codes.map(c=>esc(SO_FX[c]?t(SO_FX[c]):c)).join(', '),
      end:'<button type="button" class="k-icon" aria-label="'+uiAttr(t('supp.old.delA',{d:fmtDate(x.d)}))+'" onclick="suppRecordAsk(\''+cafSid(x.id)+'\',\''+x.d+'\')">'+icon('trash',18)+'</button>'})),
      g.name||t('supp.old.gone'))).join(''),
    '<p class="muted sm">'+esc(t(days.length?'supp.old.readonly':'supp.old.empty'))+'</p>'),
    bar:days.length?uiBtn(t('supp.old.save'),'exportData()','primary'):''});
}
function suppRecordAsk(id,d){confirmSheet(t('supp.old.delQ',{d:fmtDate(d)}),t('supp.old.delP'),t('supp.pick.delete'),function(){suppFxDrop(id,d);save();render()})}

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
  return'<label class="k-field'+(o.cls?' '+o.cls:'')+'"><span class="k-flabel">'+esc(label)+(o.mark?soMark(o.mark):'')+'</span>'+
    '<input type="'+(o.type||'text')+'" id="'+id+'"'+(o.mode?' inputmode="'+o.mode+'"':'')+(o.max?' maxlength="'+o.max+'"':'')+
    ' autocomplete="off"'+(o.place?' placeholder="'+esc(o.place)+'"':'')+' value="'+esc(value==null?'':String(value))+'" oninput="'+(o.sync?'soSync();':'')+'uiDirty(this)" onchange="uiDirty(this)"></label>';
}
/* A time or a day on the app's own wheels (ui/picker.js), 24 hours, the same in every language. `clear`: it may be empty again. */
function soWhen(id,kind,label,value,o){
  o=o||{};
  return'<div class="sowhen">'+dtField(id,{kind:kind,value:value,label:label,min:o.min,empty:o.empty||'—',track:1,onpick:()=>soPicked(id)})+
    (o.clear?'<button type="button" class="k-icon soclear'+(value?'':' sohide')+'" data-of="'+id+'" aria-label="'+esc(o.clear)+'" onclick="soClear(\''+id+'\')">'+icon('close',18)+'</button>':'')+'</div>';
}
function soPicked(id){soSync();uiDirty(document.getElementById(id));uiFormKeep()}
/* A second time goes with its row, a day only becomes empty. */
function soClear(id){
  const e=document.getElementById(id), w=$('#dtw_'+id), r=e&&e.closest('.sotime'); if(!e)return;
  if(w&&!w.hidden){w.hidden=true;w.innerHTML='';$('#dtb_'+id).setAttribute('aria-expanded','false')}
  e.value='';if(r)r.classList.add('sohide');soPicked(id);
}
/* One fold of the form: its name, what is chosen in it now, and what is inside. */
/* What is open stays open when the form is drawn again under the reader: the sync, a list that arrived. A form opened anew starts folded. */
let SO_OPEN={};
function soFold(k,title,html){
  return'<details class="sofold" data-fold="'+k+'"'+(SO_OPEN[k]?' open':'')+' ontoggle="SO_OPEN[this.dataset.fold]=this.open"><summary><b>'+esc(t(title))+'</b><small id="so_f_'+k+'"></small><i aria-hidden="true">'+icon('fwd',16)+'</i></summary><div class="sofoldin">'+html+'</div></details>';
}
/* The reminder of one entry (domain/supplements.js suppRem), the same block in the form and on a ready one's own screen. */
function soRemHtml(id){
  const r=id?suppRem(id):suppRemClean(), show=r.show||(suppNamesOn()?'name':'none');
  return'<div class="sorem">'+(suppState().remind?'':'<p class="tiny dim somsg">'+esc(t('supp.rem.allOff'))+'</p>')+
    '<label class="swrow soswitch"><span class="grow"><span class="swl">'+esc(t('supp.rem.on'))+'</span></span><input type="checkbox" role="switch" id="so_remon"'+(r.on?' checked':'')+' onchange="soSync();uiDirty(this)"><i class="sw" aria-hidden="true"></i></label>'+
    '<div class="soremon'+(r.on?'':' sohide')+'">'+uiStack(
      '<div class="k-field"><span class="k-flabel">'+esc(t('supp.rem.rep'))+'</span>'+
        soChips('rep',[['0',t('supp.rem.repNo')]].concat(suppRepMins.map(n=>[String(n),n===60?t('supp.snz.h'):t('supp.snz.m',{n:n})])),r.repN?String(r.rep):'0')+
        '<div class="sorepn'+(r.repN?'':' sohide')+'">'+soChips('repn',[['1',t('supp.rem.once')],['2',t('supp.rem.twice')]],r.repN===2?'2':'1')+'</div></div>',
      '<div class="k-field"><span class="k-flabel">'+esc(t('supp.rem.show'))+'</span>'+
        soChips('show',[['none',t('supp.rem.showNone')],['name',t('supp.rem.showName')]],show)+
        '<p class="tiny dim somsg">'+esc(t('supp.rem.showSub'))+'</p></div>',
      '<div class="k-field">'+soWhen('so_until','date',t('supp.rem.until'),r.until&&r.until>today()?r.until:'',{min:addDays(today(),1),clear:t('supp.rem.untilX')})+'<p class="tiny dim somsg">'+esc(t('supp.rem.untilSub'))+'</p></div>',
      '<p class="tiny dim somsg">'+esc(t('supp.own.remindNote'))+' '+esc(t('supp.rem.sound'))+'</p>')+'</div></div>';
}
function soRemRead(id){
  const root=document.querySelector('.sorem'), v=n=>{const c=root.querySelector('input[name="so_'+n+'"]:checked');return c?c.value:''};
  const was=id?suppRem(id):suppRemClean(), rep=+v('rep'), show=v('show');
  /* the common switch goes on answering for an entry whose own choice was not touched */
  return{on:root.querySelector('#so_remon').checked,show:!was.show&&show===(suppNamesOn()?'name':'none')?'':show,
    rep:rep||was.rep,repN:rep?+v('repn'):0,until:root.querySelector('#so_until').value||''};
}
/* The reminder in a few words. */
function suppRemText(r){
  if(!r.on)return t('supp.rem.offS');
  if(r.until&&r.until>today())return t('supp.rem.pausedS',{d:fmtDate(r.until,{day:'numeric',month:'long'})});
  return !r.repN?t('supp.rem.plainS'):r.repN===2?t('supp.rem.twiceS',{n:r.rep}):t('supp.rem.onceS',{when:r.rep===60?t('supp.rem.inH'):t('supp.rem.inM',{n:r.rep})});
}
/* What each fold says on its right, from the fields as they stand. */
function soFolds(){
  const root=document.querySelector('.soform'); if(!root||!root.querySelector('.sofolds'))return;
  const o=soRead(), put=(k,v)=>{const e=root.querySelector('#so_f_'+k);if(e&&e.textContent!==v)e.textContent=v};
  put('note',o.note||t('supp.own.notePh'));
  put('sched',suppSched(o.sched)?soSchedText(suppSched(o.sched)):t(SO_K.kind[o.sched.kind]));
  put('rem',suppRemText(suppRemClean(soRemRead(SO_ID))));
  put('dose',[o.amount>0?suppUnitText(o.amount,o.unit):'',(o.ing||[]).filter(x=>x.n).map(x=>x.n).join(', ')].filter(Boolean).join(' · ')||t('supp.fold.none'));
  put('pat',t(SO_WATCH[o.on]||SO_WATCH.energy));
}
const SO_WATCH={sleep:'supp.watch.sleep',recovery:'supp.watch.recovery',train:'supp.watch.train',energy:'supp.watch.energy'};
const soFoldOpen=k=>{SO_OPEN[k]=true;const e=document.querySelector('.soform [data-fold="'+k+'"]');if(e)e.open=true};
/* A ready one's reminder: the same block on a screen of its own. */
function suppRemOpen(id){SO_ID=id;if(SHEET)closeSheet();go('suppRem',{id:id});uiFormDraft('sr:'+id,'.k-screen');soSync()}
uiFormDef('sr',{get title(){return t('supp.rem.title')},open:function(f,id){const k=String(id||'').slice(3);if(suppHas(k))suppRemOpen(k)}});
function viewSuppRem(p){
  const id=p&&p.id, d=suppDef(id); SO_ID=id;
  setTimeout(function(){const top=NAV.length?NAV[NAV.length-1]:null, key='sr:'+id;
    if(top&&top.screen==='suppRem'&&!(FORMNOW&&FORMNOW.id===key)&&formDraftOf(key)){uiFormDraft(key,'.k-screen');soSync()}},0);
  return uiScreen({title:t('supp.rem.title'),body:'<div class="soform"><p class="muted somsg">'+(d?(d.custom?usr(d.n):esc(tr(d.n))):'')+'</p>'+soRemHtml(id)+'</div>',
    bar:uiBtn(t('supp.own.save'),'suppRemSave()','primary k-idle',' data-save')});
}
function suppRemSave(){suppRemPut(SO_ID,soRemRead(SO_ID));uiFormDone('sr:'+SO_ID);save();back();suppSync()}

/* ---------- one of the person's own, from today's card ----------
   Their note, when it comes, and "later" while a dose waits. Changing it is one tap further. */
function suppEntry(id){
  const d=suppCustom().find(x=>x.id===id), x=suppMine().find(y=>y.id===id); if(!d||!x)return;
  const line=[suppDoseText(id),suppSchedText(id),suppSlots(x).join(', ')].filter(Boolean).join(' · ');
  sheet('<h3>'+usr(d.n)+'</h3><p class="sm muted spentl">'+esc(line)+'</p>'+
    (d.note?'<p class="spentn">'+usr(d.note)+'</p>':'')+
    (d.sched&&d.sched.kind==='prn'?'':'<p class="tiny dim spentl">'+icon('bell',14)+' '+esc(suppRemText(suppRem(id)))+'</p>')+
    suppSnzHtml(id)+
    '<div class="spentb">'+uiStack(uiBtn(t('supp.own.edit'),"suppOwn('"+id+"')",'block'))+'</div>');
}
function suppSnzHtml(id){
  if(!suppState().remind||suppWaiting(id)==null)return'';
  const z=suppSnz(id);
  return'<div class="spsnz"><span class="k-flabel">'+esc(t('supp.snz.title'))+'</span><div class="k-chips">'+suppRepMins.map(n=>
    '<button type="button" class="k-chip" onclick="suppSnzTap(\''+id+'\','+n+')">'+esc(n===60?t('supp.snz.h'):t('supp.snz.m',{n:n}))+'</button>').join('')+'</div>'+
    (z?'<p class="tiny dim somsg" role="status">'+esc(t('supp.snz.set',{t:z.at}))+'</p>':'')+'</div>';
}
function suppSnzTap(id,n){
  if(suppSnooze(id,n)==null)return;
  save();const d=suppDef(id);if(d&&d.custom)suppEntry(id);else suppDetail(id);render();suppSync();
}
function viewSuppOwn(p){
  const id=p&&p.id||null, d=id?suppCustom().find(x=>x.id===id):null, x=id?suppMine().find(y=>y.id===id):null;
  /* Drawn without its opener — the start came back to this screen after iOS
     stopped the app or the photo picker reloaded it — so what was typed, and what the label gave, comes back from the draft once
     the page is on screen (as meRestore does for a meal). */
  SO_ID=id;
  const key='so:'+(id||'new');
  setTimeout(function(){const top=NAV.length?NAV[NAV.length-1]:null;
    if(top&&top.screen==='suppOwn'&&document.querySelector('.soform')&&!(FORMNOW&&FORMNOW.id===key)&&formDraftOf(key)){uiFormDraft(key,'.k-screen');soSync()}},0);
  const sc=d&&d.sched||{kind:'daily',start:today()}, times=(x&&x.times&&x.times.length?x.times:(x&&x.time?[x.time]:['09:00']));
  const wd=t('supp.own.wdShort').split(',');
  /* what belongs to another kind or form starts hidden in the markup itself,
     so a redraw never flashes it; soSync() keeps it right as choices change */
  const form=d?d.form:'capsule', dep=kinds=>' sodep'+(kinds.split(' ').indexOf(sc.kind)<0?' sohide':'')+'" data-for="'+kinds;
  let tf='';
  for(let i=0;i<SO_TIMES;i++)tf+='<div class="sotime'+(i<Math.max(1,times.length)?'':' sohide')+'" data-i="'+i+'">'+soWhen('so_t'+i,'time',i?t('supp.own.timeN',{n:i+1}):t('supp.own.time'),times[i]||'',i?{clear:t('supp.own.timeX',{n:i+1})}:null)+'</div>';
  /* A name and a time are enough (Ivan, 28 Dec: «щоб людина сама могла писати»). The rest is under folds, each saying
     what is chosen in it now (soFolds), so the form is one screen. */
  const body=uiStack(
    soField('so_n',t('supp.own.name'),d?d.n:'',{max:40,place:t('supp.own.namePh'),sync:1,mark:'n'}),
    '<div class="k-field sotimes'+dep('daily every weekdays cycle train')+'">'+tf+
      '<button type="button" class="k-btn ghost soaddt'+(times.length>=SO_TIMES?' sohide':'')+'" onclick="soMoreTime()">'+icon('plus',16)+esc(t('supp.own.addTime'))+'</button></div>',
    '<div class="sofolds k-list">'+
    soFold('note','supp.own.note','<textarea id="so_note" rows="3" maxlength="200" aria-label="'+esc(t('supp.own.note'))+'" placeholder="'+esc(t('supp.own.notePh'))+'" oninput="uiDirty(this);soFolds()">'+esc(d?d.note||'':'')+'</textarea>')+
    soFold('sched','supp.own.sched',soChips('kind',SUPP_KINDS.map(k=>[k,t(SO_K.kind[k])]),sc.kind)+
      '<div class="'+dep('every')+'">'+soField('so_every',t('supp.own.every'),sc.every||7,{mode:'numeric',sync:1})+'</div>'+
      '<div class="'+dep('weekdays')+'">'+soChips('wd',[1,2,3,4,5,6,7].map(n=>[String(n),wd[n-1]]),(sc.days||[]).map(String),'checkbox')+'</div>'+
      '<div class="sorow'+dep('cycle')+'">'+soField('so_on',t('supp.own.on'),sc.on||8,{mode:'numeric',cls:'grow',sync:1})+soField('so_off',t('supp.own.off'),sc.off||4,{mode:'numeric',cls:'grow',sync:1})+'</div>'+
      '<div class="'+dep('every cycle weekdays daily')+'">'+soWhen('so_start','date',t('supp.own.start'),sc.start||today())+'</div>'+
      '<p class="tiny dim somsg'+dep('prn')+'">'+esc(t('supp.own.prnNote'))+'</p>')+
    '<div class="'+dep('daily every weekdays cycle train').replace('sodep','')+'">'+soFold('rem','supp.rem.title',soRemHtml(id))+'</div>'+
    soFold('dose','supp.fold.dose',uiStack(
    '<div id="so_scan">'+soScanHtml('idle')+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.form'))+soMark('form')+'</span>'+soChips('form',SUPP_FORMS_NEW.concat(form==='injection'?form:[]).map(f=>[f,t(SO_K.form[f])]),form)+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.dose'))+soMark('dose')+'</span><div class="sorow">'+
      soField('so_amt',t('supp.own.amount'),d&&d.amount!=null?String(d.amount).replace('.',LANGUAGE()==='uk'?',':'.'):'',{mode:'decimal',cls:'grow'})+
      '<label class="k-field grow"><span class="k-flabel">'+esc(t('supp.own.unit'))+'</span><select id="so_unit" onchange="uiDirty(this)">'+
        SUPP_UNITS.map(u=>'<option value="'+u+'"'+((d?d.unit:'mg')===u?' selected':'')+'>'+esc(t(SO_K.unit[u]))+'</option>').join('')+'</select></label></div>'+
      '<p class="tiny dim somsg">'+esc(t('supp.own.doseNote'))+'</p>'+
      '<p class="tiny dim somsg'+(d&&d.srv?'':' sohide')+'" id="so_srvline">'+esc(soSrvText(d&&d.srv))+'</p>'+
      '<input id="so_srv" class="sohide" aria-hidden="true" tabindex="-1" value="'+esc(d&&d.srv?JSON.stringify(d.srv):'')+'"></div>',
    soCompHtml(d),
    /* the turn of injection sites: only on an entry that had it, until the notice has run out */
    d&&suppNextSite(d.id)?'<div class="sodep'+(form==='injection'?'':' sohide')+'" data-for-form="injection">'+soChips('rot',[['1',t('supp.own.rotate')]],'1','checkbox')+'</div>':'',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.stock'))+soMark('stock')+'</span>'+
      soField('so_left',t('supp.own.leftAny'),d&&d.stock?String(d.stock.left).replace('.',LANGUAGE()==='uk'?',':'.'):'',{mode:'decimal'})+
      '<p class="tiny dim somsg">'+esc(t('supp.own.stockNote'))+'</p></div>'))+
    soFold('pat','supp.fold.pat',uiStack(
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.watch'))+'</span>'+
      soChips('on',[['sleep',t('supp.watch.sleep')],['recovery',t('supp.watch.recovery')],['train',t('supp.watch.train')],['energy',t('supp.watch.energy')]],d?d.on:'energy')+'</div>',
    '<div class="k-field"><span class="k-flabel">'+esc(t('supp.own.effect'))+'</span>'+
      soChips('eff',[['chronic',t('supp.eff.chronic')],['acute',t('supp.eff.acute')]],d?d.effect:'chronic')+'</div>'))+'</div>',
    d?soFxHtml(d):'',
    d?suppStackNotes().filter(n=>n.names.indexOf(d.n)>=0).map(n=>'<p class="sm sored">'+icon('warn',14)+'<span>'+esc(t(n.k==='dupGlp1'?'supp.stack.dupGlp1':'supp.stack.hypoMix',{names:n.names.join(', ')}))+'</span></p>').join(''):'',
    d?uiBtn(t('supp.own.del'),"suppDropAsk('"+d.id+"')",'danger'):'',
    suppMedNote()
  );
  return uiScreen({title:d?t('supp.own.edit'):t('supp.own.new'),body:'<div class="soform">'+body+'</div>',
    bar:uiBtn(d?t('supp.own.save'):t('supp.own.add'),'suppOwnSave()','primary k-idle',' data-save')});
}
/* ---------- what one serving holds, and the label scan (Ivan, 20 Dec) ----------
   «якщо людина додає свій кастомний якийсь supplement, повинна бути кнопочка,
   з камерою відсканувати, і AI потім все розставить і має працювати як, в
   фудтрекері»; of the pictures: «домовились». The photo goes to Claude only
   (worker/supp-lookup.js); the answer is checked on the phone
   (suppLabelRead) and lands in the form, every figure it filled marked
   "from the label" and the doubtful ones marked to check against the pack.
   Nothing is kept until Save. The form keeps the read in its own fields, so a
   reload (the photo picker reloads the page on iOS) brings it back:
     so_ing  the rows other than caffeine, JSON [{k,n,amt,unit,ai,low}]
     so_srv  the serving from the label, JSON {amount,unit,g}
     so_ai   what the AI filled, JSON {field:{v,low}}: a mark stays while the
             field still holds what was read, and goes when it is changed. */
const SO_ING_PICK=['caffeine','betaAlanine','creatine','citrulline','protein','kcal'];
const SO_ING_K={caffeine:'supp.ing.caffeine',betaAlanine:'supp.ing.betaAlanine',creatine:'supp.ing.creatine',citrulline:'supp.ing.citrulline',
  theanine:'supp.ing.theanine',protein:'supp.ing.protein',kcal:'supp.ing.kcal',carbs:'supp.ing.carbs',fat:'supp.ing.fat'};
const SO_ING_L={caffeine:'supp.ingL.caffeine',betaAlanine:'supp.ingL.betaAlanine',creatine:'supp.ingL.creatine',citrulline:'supp.ingL.citrulline',
  theanine:'supp.ingL.theanine',protein:'supp.ingL.protein',kcal:'supp.ingL.kcal',carbs:'supp.ingL.carbs',fat:'supp.ingL.fat'};
const SO_ING_U={mg:'supp.unit.mg',mcg:'supp.unit.mcg',g:'supp.unit.g',iu:'supp.unit.iu',ml:'supp.unit.ml',kcal:'supp.unit.kcal'};
const soJson=v=>{try{return v?JSON.parse(v):null}catch(e){return null}};
const soNumTxt=v=>v==null||v===''?'':String(v).replace('.',LANGUAGE()==='uk'?',':'.');
/* The record's two most telling ingredients for the day card: caffeine first,
   then the label's order, each for one dose (servings × one serving). */
function suppIngLine(def){
  if(!def||!def.custom||!Array.isArray(def.ing))return[];
  const k=suppServings(def), rows=def.ing.filter(x=>x.k&&x.k!=='kcal'&&x.k!=='carbs'&&x.k!=='fat');
  rows.sort((a,b)=>(b.k==='caffeine')-(a.k==='caffeine'));
  return rows.slice(0,2).map(x=>t('supp.card.ing',{name:t(SO_ING_L[x.k]),v:t(SUPP_UNIT_N[x.unit]||'supp.unitN.mg',{v:fmtNum(x.amt*k,{maximumFractionDigits:2})})}));
}
/* The label's serving in words: "1 serving = 1 scoops (12 g) · 30 in the pack". */
function soSrvText(sv){
  if(!sv||!SUPP_UNIT_N[sv.unit])return'';
  const SRV_N={scoops:'supp.srvN.scoops',caps:'supp.srvN.caps',tabs:'supp.srvN.tabs',drops:'supp.srvN.drops'};
  const one=SRV_N[sv.unit]&&Number.isInteger(sv.amount)?t(SRV_N[sv.unit],{n:sv.amount}):t(SUPP_UNIT_N[sv.unit],{v:fmtNum(sv.amount,{maximumFractionDigits:2})});
  return t(sv.g?'supp.srv.lineG':'supp.srv.line',{srv:one,g:sv.g?fmtNum(sv.g,{maximumFractionDigits:1}):''});
}
/* The small mark beside a field's label, filled by soMarksSync. */
const soMark=f=>'<span class="somark" data-mark="'+f+'"></span>';
/* The place at the top of the form: the scan button, the read working, what
   was read, or why it could not be. One box, one height, so nothing under it
   moves (test/supp-label-flow.test.js). */
let SO_PHOTO=null, SO_PHOTO_URL='', SO_SCAN_RUN=0;
function soScanHtml(state,o){
  o=o||{};
  if(state==='busy')return'<div class="soscan busy">'+uiWaitIn(t('supp.scan.busy'))+'</div>';
  if(state==='read')return'<div class="soscan read">'+(SO_PHOTO_URL?'<img class="soscanpic" src="'+esc(SO_PHOTO_URL)+'" alt="">':'<span class="soscanic">'+icon('label',22)+'</span>')+
    '<span class="soscant"><b>'+esc(t('supp.scan.done'))+'</b><span>'+esc(t('supp.scan.vals',{n:o.n||0})+' · '+(o.low?t('supp.scan.check',{n:o.low}):t('supp.scan.allOk')))+'</span></span>'+
    '<button type="button" class="k-btn ghost soscanre" aria-label="'+esc(t('supp.scan.again'))+'" onclick="soScan()">'+icon('camera',20)+'</button></div>';
  if(state==='fail')return'<div class="soscan fail" role="alert"><span class="soscanic">'+icon('warn',20)+'</span>'+
    '<span class="soscant"><b>'+esc(t('supp.scan.failT'))+'</b><span>'+esc(o.say||t('supp.scan.fail.down'))+'</span></span>'+
    '<button type="button" class="k-btn ghost soscanre" aria-label="'+esc(t('supp.scan.retry'))+'" onclick="'+(SO_PHOTO?'soScanRead(SO_PHOTO)':'soScan()')+'">'+icon('repeat',20)+'</button></div>';
  return'<button type="button" class="soscan" onclick="soScan()"><span class="soscanic on">'+icon('camera',22)+'</span>'+
    '<span class="soscant"><b>'+esc(t('supp.scan.btn'))+'</b><span>'+esc(t('supp.scan.sub'))+'</span></span></button>';
}
/* What one serving holds: caffeine first (its field is the record's caf, as
   it always was), then the other rows, then the ways to add one. */
function soCompHtml(d){
  const rows=(d&&Array.isArray(d.ing)?d.ing:[]).filter(x=>x.k!=='caffeine').map(x=>({k:x.k,n:x.n,amt:soNumTxt(x.amt),unit:x.unit}));
  const caf=d&&d.caf!=null?String(d.caf):'', cafOn=!!caf||!!(d&&CAF_SUPP_RX.test(d.n||'')), any=cafOn||rows.length>0;
  const hide=c=>c?' sohide':'';
  const cn=cafOn&&cafMgOk(caf)?t('supp.ing.cafNote',{v:Math.round(+caf),pct:Math.round(+caf/CAF_EFSA.day*100),lim:CAF_EFSA.day}):'';
  return'<div class="k-field socomp"><span class="k-flabel">'+esc(t('supp.comp.title'))+'</span>'+
    '<p class="tiny dim somsg socompnote'+hide(any)+'">'+esc(t('supp.comp.note'))+'</p>'+
    '<div class="k-list socomplist'+hide(!any)+'">'+
      '<div class="soing'+hide(!cafOn)+'" id="so_cafrow"><span class="soingn"><b>'+esc(t('supp.ing.caffeine'))+'</b>'+soMark('caf')+'</span>'+
        '<input type="text" id="so_caf" inputmode="numeric" autocomplete="off" aria-label="'+esc(t('supp.own.caf'))+'" value="'+esc(caf)+'" oninput="soSync();uiDirty(this)" onchange="uiDirty(this)">'+
        '<span class="soingu">'+esc(t('supp.unit.mg'))+'</span></div>'+
      '<div id="so_ingrows" data-n="'+rows.length+'">'+soIngRowsHtml(rows)+'</div>'+
      '<button type="button" class="soingadd" onclick="soIngMore()">'+icon('plus',16)+'<span>'+esc(t('supp.comp.add'))+'</span></button>'+
    '</div>'+
    '<div class="k-chips soingchips'+hide(any)+'">'+SO_ING_PICK.map(k=>'<button type="button" class="k-chip" onclick="soIngAdd(\''+k+'\')">'+icon('plus',14)+esc(t(SO_ING_K[k]))+'</button>').join('')+
      '<button type="button" class="k-chip" onclick="soIngAdd(null)">'+icon('plus',14)+esc(t('supp.comp.other'))+'</button></div>'+
    '<p class="sm somsg socafnote'+hide(!cn)+'" id="so_cafnote">'+uiInfoGlyph()+'<span>'+esc(cn)+'</span></p>'+
    '<input id="so_ing" class="sohide" aria-hidden="true" tabindex="-1" value="'+esc(rows.length?JSON.stringify(rows):'')+'">'+
    '<input id="so_ai" class="sohide" aria-hidden="true" tabindex="-1" value="">'+
    '<p class="tiny dim somsg socafold'+hide(!cafOn||!!cn)+'">'+esc(t('supp.own.cafNote'))+'</p></div>';
}
const soIngRows=root=>soJson((root.querySelector('#so_ing')||{}).value)||[];
function soIngPut(root,rows){const e=root.querySelector('#so_ing');if(!e)return;e.value=rows.length?JSON.stringify(rows):'';uiDirty(e)}
/* The rows other than caffeine, drawn from so_ing. Drawn again only when a row
   comes or goes, never while one is typed in. */
function soIngDraw(root){
  const box=root.querySelector('#so_ingrows'); if(!box)return;
  const rows=soIngRows(root);
  box.innerHTML=soIngRowsHtml(rows);
  box.dataset.n=String(rows.length);
}
function soIngRowsHtml(rows){
  return rows.map(function(r,i){
    const known=!!SO_ING_K[r.k], name=known?t(SO_ING_K[r.k]):(r.n||'');
    const nm=known?'<b>'+esc(name)+'</b>':'<input type="text" class="soingname" maxlength="40" autocomplete="off" placeholder="'+esc(t('supp.comp.namePh'))+'" aria-label="'+esc(t('supp.comp.namePh'))+'" value="'+esc(name)+'" oninput="soIngSet('+i+',\'n\',this.value)">';
    const unit=known?'<span class="soingu">'+esc(t(SO_ING_U[r.unit]||'supp.unit.mg'))+'</span>':
      '<select class="soingsel" aria-label="'+esc(t('supp.own.unit'))+'" onchange="soIngSet('+i+',\'unit\',this.value)">'+['mg','g','mcg','iu'].map(u=>'<option value="'+u+'"'+(r.unit===u?' selected':'')+'>'+esc(t(SO_ING_U[u]))+'</option>').join('')+'</select>';
    return'<div class="soing" data-i="'+i+'"><span class="soingn">'+nm+'<span class="somark" data-row="'+i+'"></span></span>'+
      '<input type="text" class="soingamt" inputmode="decimal" autocomplete="off" aria-label="'+esc(t('supp.comp.amtA',{name:name||t('supp.comp.namePh')}))+'" value="'+esc(r.amt==null?'':String(r.amt))+'" oninput="soIngSet('+i+',\'amt\',this.value)">'+unit+'</div>';
  }).join('');
}
function soIngSet(i,f,v){
  const root=document.querySelector('.soform'); if(!root)return;
  const rows=soIngRows(root); if(!rows[i])return;
  rows[i][f]=v; soIngPut(root,rows); soSync();
}
function soIngAdd(k){
  const root=document.querySelector('.soform'); if(!root)return;
  if(k==='caffeine'){const r=root.querySelector('#so_cafrow');r.dataset.on='1';r.classList.remove('sohide');soSync();root.querySelector('#so_caf').focus();return}
  const rows=soIngRows(root);
  const at=rows.findIndex(x=>k&&x.k===k);
  if(at<0){rows.push(k?{k:k,n:'',amt:'',unit:suppIngDef(k).unit}:{k:null,n:'',amt:'',unit:'mg'});soIngPut(root,rows);soIngDraw(root)}
  root.classList.remove('soaddopen');soSync();
  const row=root.querySelector('#so_ingrows .soing[data-i="'+(at<0?rows.length-1:at)+'"]');
  if(row){const f=row.querySelector(k?'.soingamt':'.soingname');if(f)f.focus()}
}
function soIngMore(){const root=document.querySelector('.soform');if(root){root.classList.add('soaddopen');soSync()}}
/* Which of the list, the chips and the notes show. */
function soCompSync(root){
  const box=root.querySelector('#so_ingrows'); if(!box)return;
  const rows=soIngRows(root);
  if(box.dataset.n!==String(rows.length))soIngDraw(root);
  const caf=root.querySelector('#so_cafrow'), any=rows.length||!(caf&&caf.classList.contains('sohide'));
  root.querySelector('.socomplist').classList.toggle('sohide',!any);
  root.querySelector('.socompnote').classList.toggle('sohide',!!any);
  root.querySelector('.soingchips').classList.toggle('sohide',!!any&&!root.classList.contains('soaddopen'));
  root.querySelector('.soingadd').classList.toggle('sohide',root.classList.contains('soaddopen'));
  /* caffeine a serving against the day's limit, as a share (CAF_EFSA, S115) */
  const v=+String((root.querySelector('#so_caf')||{}).value||'').replace(',','.'), note=root.querySelector('#so_cafnote');
  const show=any&&!caf.classList.contains('sohide')&&cafMgOk(v);
  note.classList.toggle('sohide',!show);
  const old=root.querySelector('.socafold'); if(old)old.classList.toggle('sohide',!!show||caf.classList.contains('sohide'));
  if(show)note.querySelector('span').textContent=t('supp.ing.cafNote',{v:Math.round(v),pct:Math.round(v/CAF_EFSA.day*100),lim:CAF_EFSA.day});
}
/* The rows as the model takes them: caffeine from its own field, the rest
   from so_ing; a row left without an amount is not one. */
function soIngOut(root,caf){
  const out=[];
  if(caf!=null&&!(root.querySelector('#so_cafrow')||{classList:{contains:()=>true}}).classList.contains('sohide'))out.push({k:'caffeine',n:t('supp.ing.caffeine'),amt:caf,unit:'mg'});
  soIngRows(root).forEach(function(r){
    const a=String(r.amt==null?'':r.amt).trim(); if(a==='')return;
    out.push({k:r.k||null,n:SO_ING_K[r.k]?t(SO_ING_K[r.k]):String(r.n||'').trim(),amt:+a.replace(',','.').replace(/\s/g,''),unit:r.unit});
  });
  return out;
}
/* "from the label" beside each field the AI filled, while it still holds what
   was read; "unclear on the photo" where the model was unsure. */
function soMarksSync(root){
  const ai=soJson((root.querySelector('#so_ai')||{}).value)||{};
  const pick=n=>{const c=root.querySelector('input[name="so_'+n+'"]:checked');return c?c.value:''};
  const val=root.querySelector.bind(root), v=id=>{const e=val('#'+id);return e?e.value.trim():''};
  const now={n:v('so_n'),form:pick('form'),dose:v('so_amt')+'|'+v('so_unit'),stock:v('so_left'),caf:v('so_caf')};
  const mk=(low)=>low?'<span class="soai low">'+icon('warn',12)+esc(t('supp.scan.low'))+'</span>':'<span class="soai">'+icon('label',12)+esc(t('supp.scan.from'))+'</span>';
  root.querySelectorAll('.somark[data-mark]').forEach(function(e){
    const a=ai[e.dataset.mark], on=!!a&&String(a.v)===now[e.dataset.mark], h=on?mk(a.low):'';
    if(e.innerHTML!==h)e.innerHTML=h;
  });
  const rows=soIngRows(root);
  root.querySelectorAll('.somark[data-row]').forEach(function(e){
    const r=rows[+e.dataset.row], on=!!r&&r.ai!=null&&String(r.ai)===String(r.amt), h=on?mk(r.low):'';
    if(e.innerHTML!==h)e.innerHTML=h;
    const inp=e.closest('.soing').querySelector('.soingamt');
    if(inp){const low=on&&!!r.low;inp.classList.toggle('nfmark',low);if(low)inp.setAttribute('aria-invalid','true');else inp.removeAttribute('aria-invalid')}
  });
  const cafIn=root.querySelector('#so_caf'), ca=ai.caf, cl=!!ca&&ca.low&&String(ca.v)===now.caf;
  if(cafIn){cafIn.classList.toggle('nfmark',cl);if(cl)cafIn.setAttribute('aria-invalid','true');else cafIn.removeAttribute('aria-invalid')}
  /* the place at the top says it was read, after a reload too */
  const sc=root.querySelector('#so_scan');
  if(sc&&Object.keys(ai).length&&sc.querySelector('button.soscan')){
    const all=Object.values(ai).concat(rows.filter(r=>r.ai!=null));
    sc.innerHTML=soScanHtml('read',{n:all.length,low:all.filter(x=>x.low).length});
  }
}

/* ---------- the scan ---------- */
/* From the list: the form opens and the camera at once, in the same tap. */
function suppOwnScan(){suppOwn();soFoldOpen('dose');soScan()}
/* The camera, or the photo library where the phone offers it: a file input,
   the one way a home-screen app gets a photo on iOS. */
function soScan(){
  const i=document.createElement('input');
  i.type='file';i.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';i.setAttribute('aria-hidden','true');i.tabIndex=-1;i.className='sohide';
  i.onchange=function(){const f=i.files&&i.files[0];i.remove();if(f)soScanRead(f)};
  document.body.appendChild(i);i.click();
}
const SO_SCAN_FAIL={offline:'supp.scan.fail.offline',signin:'supp.scan.fail.signin',consent:'supp.scan.fail.consent',limit:'supp.scan.fail.limit',
  age:'supp.scan.fail.age',unset:'supp.scan.fail.unset',none:'supp.scan.fail.none',med:'supp.scan.fail.med',photo:'supp.scan.fail.photo',down:'supp.scan.fail.down'};
function soScanState(state,o){const b=document.querySelector('.soform #so_scan');if(b)b.innerHTML=soScanHtml(state,o)}
function soScanFail(why,limit){soScanState('fail',{say:why==='limit'&&limit&&typeof aiLimitText==='function'?aiLimitText(limit):t(SO_SCAN_FAIL[why]||SO_SCAN_FAIL.down)});haptic('bad')}
async function soScanRead(blob){
  if(!blob)return;
  SO_PHOTO=blob;
  if(SO_PHOTO_URL){try{URL.revokeObjectURL(SO_PHOTO_URL)}catch(e){}}
  try{SO_PHOTO_URL=URL.createObjectURL(blob)}catch(e){SO_PHOTO_URL=''}
  const run=++SO_SCAN_RUN, form=SO_ID||'new', live=()=>run===SO_SCAN_RUN&&(SO_ID||'new')===form&&!!document.querySelector('.soform #so_scan');
  if(typeof navigator!=='undefined'&&navigator.onLine===false){soScanFail('offline');return}
  if(storeApp()&&proMarked('label')){soScanState('fail',{say:t('pro.labelNoApp')});haptic('bad');return}   // the server would refuse it, and nothing here sells it
  if(!(typeof signedIn==='function'&&signedIn())){soScanFail('signin');return}
  soScanState('busy');
  let img;try{img=await labelJpeg(blob)}catch(e){if(live())soScanFail('photo');return}
  if(!live())return;
  let j;
  try{j=await api('ai/supp-label',{method:'POST',body:{image:img},timeout:35000})}
  catch(e){if(live())soScanFail(e&&e.code==='offline'?'offline':'down');return}
  if(!live())return;                             // the form was left or replaced: nothing lands behind the person's back
  if(j&&j.off){soScanFail(SO_SCAN_FAIL[j.reason]?j.reason:'down',j.reason==='limit'?j:null);return}
  const r=j&&j.text?suppLabelRead(j.text):null;
  if(r&&r.medicine){soScanFail('med');return}
  if(!r||(!r.items.length&&!r.name)){soScanFail('none');return}
  soScanApply(r);
}
/* The read in the form. A field the person already filled is left as it is;
   a row of the label replaces one of the same ingredient. */
function soScanApply(r){
  const root=document.querySelector('.soform'); if(!root)return;
  const ai={};
  const set=(id,v)=>{const e=root.querySelector('#'+id);if(e&&v!=null&&v!==''){e.value=String(v);uiDirty(e)}return e};
  const nm=root.querySelector('#so_n');
  if(r.name&&nm&&!nm.value.trim()){set('so_n',r.name);ai.n={v:r.name,low:r.nameLow}}
  const form=r.form||(r.serving&&r.serving.unit==='scoops'?'powder':r.serving&&r.serving.unit==='caps'?'capsule':r.serving&&r.serving.unit==='tabs'?'tablet':null);
  if(form){const c=root.querySelector('#so_form_'+form);if(c&&!c.checked){c.checked=true;uiDirty(c)}ai.form={v:form}}
  const amt=root.querySelector('#so_amt');
  if(r.serving&&amt&&!amt.value.trim()&&SUPP_UNITS.includes(r.serving.unit)){
    set('so_amt',soNumTxt(r.serving.amount));set('so_unit',r.serving.unit);
    ai.dose={v:soNumTxt(r.serving.amount)+'|'+r.serving.unit,low:r.servingLow};
  }
  if(r.serving){const sv={amount:r.serving.amount,unit:r.serving.unit,g:r.serving.g};set('so_srv',JSON.stringify(sv));
    const l=root.querySelector('#so_srvline');if(l){l.textContent=soSrvText(sv);l.classList.remove('sohide')}}
  const left=root.querySelector('#so_left');
  if(r.servings&&r.serving&&left&&!left.value.trim()){const v=soNumTxt(r.servings*r.serving.amount);set('so_left',v);ai.stock={v:v}}
  const rows=soIngRows(root).filter(x=>!r.items.some(y=>y.k&&y.k===x.k));
  r.items.forEach(function(x){
    if(x.k==='caffeine'){const v=String(Math.round(x.amt));set('so_caf',v);const cr=root.querySelector('#so_cafrow');cr.dataset.on='1';cr.classList.remove('sohide');ai.caf={v:v,low:x.low};return}
    const a=soNumTxt(x.amt);rows.push({k:x.k,n:x.n,amt:a,unit:x.unit,ai:a,low:x.low?1:0});
  });
  soIngPut(root,rows);soIngDraw(root);
  set('so_ai',JSON.stringify(ai));
  const sc=root.querySelector('#so_scan');
  if(sc){const all=Object.values(ai).concat(rows.filter(x=>x.ai!=null));sc.innerHTML=soScanHtml('read',{n:all.length,low:all.filter(x=>x.low).length})}
  soSync();haptic('ok');
}

/* Show what belongs to the chosen kind and form; mark the chosen chips. */
function soSync(){
  const root=document.querySelector('.soform'); if(!root)return;
  const v=n=>{const c=root.querySelector('input[name="so_'+n+'"]:checked');return c?c.value:''};
  const kind=v('kind'), form=v('form');
  root.querySelectorAll('.sochip').forEach(l=>{const i=l.querySelector('input');l.classList.toggle('on',i.checked)});
  root.querySelectorAll('[data-for]').forEach(e=>e.classList.toggle('sohide',e.dataset.for.split(' ').indexOf(kind)<0));
  root.querySelectorAll('[data-for-form]').forEach(e=>e.classList.toggle('sohide',e.dataset.forForm!==form));
  /* the words beside a time or a day, which a draft fills in without them */
  root.querySelectorAll('.sowhen').forEach(w=>{const i=w.querySelector('input'),o=DTF[i.id],b=w.querySelector('.dtbtn b'),c=w.querySelector('.soclear');
    b.textContent=dtShow(o.kind,i.value)||o.empty;if(c)c.classList.toggle('sohide',!i.value)});
  /* a time field with a value is always shown, so a draft brings all of them back */
  root.querySelectorAll('.sotime').forEach(l=>{if(l.querySelector('input').value)l.classList.remove('sohide')});
  const more=root.querySelector('.soaddt'); if(more)more.classList.toggle('sohide',!root.querySelector('.sotime.sohide'));
  /* caffeine a serving: asked the moment a caffeine pill or a pre-workout is named (Ivan, 20 Dec: «питання в момент»),
     or once it has a value or was added; it is the first row of what one serving holds */
  const nm=root.querySelector('#so_n'), cf=root.querySelector('#so_caf'), cb=root.querySelector('#so_cafrow');
  if(cb)cb.classList.toggle('sohide',!(nm&&CAF_SUPP_RX.test(nm.value))&&!(cf&&cf.value)&&!cb.dataset.on);
  /* the reminder's own choices */
  const rem=root.querySelector('.sorem');
  if(rem){rem.querySelector('.soremon').classList.toggle('sohide',!rem.querySelector('#so_remon').checked);
    rem.querySelector('.sorepn').classList.toggle('sohide',v('rep')==='0')}
  if(!nm)return;                       // a ready one's reminder screen has nothing more
  soCompSync(root);
  soMarksSync(root);
  soFolds();
}
function soMoreTime(){const l=document.querySelector('.soform .sotime.sohide');if(l){l.classList.remove('sohide');dtOpen(l.querySelector('input').id)}soSync()}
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
    times:kind==='prn'?[]:times,rotate:root.querySelector('#so_rot_1')?root.querySelector('#so_rot_1').checked:undefined,
    stock:{left:num($v('so_left'))},note:$v('so_note'),on:pick('on'),effect:pick('eff'),caf:num($v('so_caf')),
    ing:soIngOut(root,num($v('so_caf'))),srv:soJson($v('so_srv'))};
}
/* The schedule in a few words: "раз на 7 днів", "Пн, Чт · 2 рази на день". */
function suppSchedText(id){
  const d=suppCustom().find(x=>x.id===id), x=suppMine().find(y=>y.id===id); if(!d||!d.sched)return'';
  const sc=d.sched, k=x?suppSlots(x).length:1;
  return soSchedText(sc)+(k>1?' · '+t('supp.sched.times',{n:k}):'');
}
function soSchedText(sc){
  const wd=t('supp.own.wdShort').split(',');
  return sc.kind==='every'?t('supp.sched.every',{n:sc.every}):sc.kind==='cycle'?t('supp.sched.cycle',{on:sc.on,off:sc.off}):
    sc.kind==='weekdays'?sc.days.map(n=>wd[n-1]).join(', '):t(SO_K.sched[sc.kind]);
}
function suppOwnSave(){
  const o=soRead(), err=suppCustomError(o);
  if(err){toast(t(SO_K.err[err],{lim:CAF_ODD}),{kind:'warn'});return}
  const rem=soRemRead(SO_ID), d=suppSaveCustom(o,SO_ID); if(!d)return;
  suppRemPut(d.id,rem);
  uiFormDone('so:'+(SO_ID||'new'));
  save();back();suppSync();
}

/* ---------- patterns ---------- */
function suppPatterns(){
  const mine=suppMine();
  let h='<h3>'+esc(t('supp.card.patterns'))+'</h3><p class="tiny dim" style="margin:0 0 12px">'+
    esc(t('supp.pat.lead'))+'</p>';
  mine.forEach(function(x){
    const def=suppDef(x.id), p=suppPattern(x.id);
    h+='<div class="sppat"><div class="sppath"><b>'+esc(tr(def.n))+'</b><span class="num">'+(p.adherence!=null?p.adherence+'%':'—')+'</span></div>'+
      '<div class="spbar"><i style="width:'+(p.adherence||0)+'%"></i></div>'+
      '<span class="tiny dim">'+esc(t('supp.pat.count',{yes:p.yes,no:p.no}))+'</span>';
    const ready=p.metrics.filter(m=>m.enough);
    if(!p.marked)h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(t('supp.pat.none'))+'</p>';
    else if(!ready.length){
      const m=p.metrics[0];
      h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(p.before?t('supp.pat.weeksWait'):m?t('supp.pat.fewN',{w:m.with.n,o:m.without.n,min:SUPP_MIN}):t('supp.pat.few'))+'</p>';
    }else{
      const f=(m,v)=>m.unit==='%'?fmtSigned(v,1)+'%':(m.unit==='кг/тиж'?fmtSigned(v,2):fmtFix(v,1)); // cyr-ok the unit value domain/supplements.js returns (compared, never shown from here)
      h+='<div class="spgrid"><span></span><span>'+esc(t(p.before?'supp.pat.since':'supp.pat.with'))+'</span><span>'+esc(t(p.before?'supp.pat.before':'supp.pat.without'))+'</span><span></span>';
      ready.forEach(function(m){
        h+='<b>'+esc(tr(m.name))+' <i>'+esc(tr(m.unit))+'</i></b><span class="num">'+f(m,m.with.m)+'</span><span class="num">'+f(m,m.without.m)+'</span>'+
          '<span class="num '+(m.good===true?'up':(m.good===false?'down':''))+'">'+fmtSigned(m.diff,m.unit==='кг/тиж'?2:1)+'</span>'; // cyr-ok the unit value domain/supplements.js returns (compared, never shown from here)
      });
      h+='</div>';
    }
    h+='<div class="sppool" id="pool_'+x.id.replace(/[^a-z0-9_]/gi,'')+'">'+(researchOn()?uiWaitIn(t('supp.pat.poolLoading')):
      '<span>'+esc(t('supp.pat.poolLead'))+' <button class="linkbtn" onclick="researchSheet()">'+esc(t('supp.pat.more'))+'</button></span>')+'</div>';
    h+='</div>';
  });
  sheet(h);
  if(researchOn())mine.forEach(function(x){
    researchPool(x.id).then(function(r){
      const el=$('#pool_'+x.id.replace(/[^a-z0-9_]/gi,'')); if(!el)return;
      if(!r||!r.enough){el.innerHTML=tr('<span>'+esc(t('supp.pat.poolFew'))+'</span>');return}
      const nm={sleep:t('supp.watch.sleep'),energy:t('supp.watch.energy'),train:t('supp.watch.train'),recovery:t('supp.cat.sore'),weight:t('supp.pat.m.weight')};
      let g='<span>'+esc(t('supp.pat.poolPeople',{people:r.people}))+'</span><div class="spgrid"><span></span><span>'+esc(t('supp.pat.with'))+'</span><span>'+esc(t('supp.pat.without'))+'</span><span>n</span>';
      Object.keys(r.metrics).forEach(function(k){const m=r.metrics[k];
        g+='<b>'+esc(tr(nm[k]||k))+'</b><span class="num">'+fmtFix(m.w,k==='weight'?2:1)+'</span><span class="num">'+fmtFix(m.o,k==='weight'?2:1)+'</span><span class="num">'+m.n+'</span>'});
      el.innerHTML=tr(g+'</div><span style="margin-top:6px">'+esc(t('supp.pat.poolCaveat'))+'</span>');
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
  const own=!SUPPS.concat(SUPPS_OLD).some(function(c){return c.id===x.id});
  return Object.assign({},x,{name:own?x.name:bothLangs(x.name,'supp.name.'+x.id)});
}
function suppSync(){
  clearTimeout(SUPPSYNC);
  SUPPSYNC=setTimeout(function(){
    if(typeof signedIn!=='function'||!signedIn())return;
    const run=SUPPSYNC, s=suppState();            // reading, to decide what to send
    /* The times go only while the reminder is on, and the names only when the person wants them on the lock screen;
       without its name an entry is a time and nothing that says which it is. A note never goes. */
    const on=!!s.remind&&suppMine().length>0, names=suppNamesOn();
    /* An entry may say for itself what a locked phone shows (x.show); without that the common switch answers. */
    const plan=on?suppSchedule():[], named=x=>x.show?x.show!=='none':names, any=plan.some(named)||names;
    api('supps',{method:'POST',body:{on:on,tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'),names:any,
      items:plan.map(function(x){const o=named(x)?suppPushName(x):Object.assign({},x,{name:'',id:''});delete o.show;if(any&&!named(x))o.show=false;return o})}})
      /* An older plan answered after a newer one was sent may have landed on top of it: sent once more. */
      .then(function(){if(SUPPSYNC===run)suppOwe(false);else suppSync()},function(){suppOwe(true)}).catch(function(){});
  },800);
}
/* The server keeps the last plan it was sent and works from it for weeks, so a change
   it never heard of (no signal, the app closed at once) would go on ringing: a deleted
   medicine, reminders switched off. A change is therefore owed (CL().suppOwe, this
   phone's own mark, written in the same save as the change) until the server has the
   plan, and is sent again at the next start, when the network is back, or when the app
   returns to the screen. What another device changed arrives through save() too. A
   device that has never held anything owes nothing: it must not clear the plan of the
   phone that does. */
let SUPPWAS=null, SUPPDAY='';
const suppWho=()=>signedIn()?String(CL().user.id):'';
function suppPlanKey(){
  const s=ST.supps; if(!s)return'';
  /* suppNames: whether the names may be shown on a locked phone */
  return JSON.stringify([Object.assign({},s,{log:(s.log||{})[today()]||null}),(ST.settings||{}).suppNames]);
}
function suppOwe(on){if(signedIn()&&!!CL().suppOwe!==on){CL().suppOwe=on;save()}}
saveHook('before',function(){
  if(!SUPPWAS)return;               // the page is still loading
  const who=suppWho(), k=suppPlanKey(), was=SUPPWAS;
  if(who===was.who&&k===was.k)return;
  SUPPWAS={who:who,k:k};
  if(who&&(who===was.who||suppMine().length)){CL().suppOwe=true;suppSync()}
});
/* Once a day and once in each time zone, and whenever something is owed; after the sync
   that is running, so an old copy does not put back what another device removed. */
function suppPlanWake(){
  if(!signedIn())return;
  const now=today()+Intl.DateTimeFormat().resolvedOptions().timeZone;
  if(!CL().suppOwe&&(SUPPDAY===now||!suppMine().length))return;
  SUPPDAY=now;
  Promise.resolve(typeof SYNCING==='undefined'?null:SYNCING).then(suppSync);
}
const suppWakeSoon=()=>setTimeout(function(){try{suppPlanWake()}catch(e){}},1500);
document.addEventListener('DOMContentLoaded',function(){SUPPWAS={who:suppWho(),k:suppPlanKey()};suppWakeSoon()});
document.addEventListener('visibilitychange',function(){if(!document.hidden)suppWakeSoon()});
if(typeof window!=='undefined')window.addEventListener('online',suppWakeSoon);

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
/* a name a person gave, kept as it is by the language pass */
const cafNm=s=>typeof usr==='function'?usr(s):esc(s);
function caffeineCard(){
  /* off: not drawn, except dimmed in Food's edit mode, where its eye brings it back (ui/card-edit.js) */
  const ced=typeof cedOn==='function'&&cedOn('food');
  if(!cafCardOn()&&!ced)return'';
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const c=caffeineDay(d), L=caffeineLate(d), bed=cafBed(d), lim=CAF_EFSA.day;
  const over=c.mg>lim||c.items.some(function(x){return x.mg>CAF_EFSA.dose});
  const cut=cafHM(((bed-CAF_SLEEP_GAP)%1440+1440)%1440), late=!!(L&&L.late), p=Math.min(1,c.mg/lim);
  const status=t(late?'food.cafLatePill':'food.cafClear');
  const meta=!c.items.length?t('food.cafMetaNone',{cut:cut}):c.last==null?t('food.cafMetaNoTime',{cut:cut}):
    late?t('food.cafMetaLate',{t:c.last,h:Math.round(L.before/6)/10}):t('food.cafMetaOk',{t:c.last,cut:cut});
  /* the figure is one key: the number in it is drawn large, the rest stays as the language has it */
  const SEP='\u0001', fig=t('food.cafFig',{v:SEP,lim:lim}).split(SEP), line=t('food.cafFig',{v:c.mg,lim:lim});
  /* one card of the strip: the whole name, what goes in and its caffeine (Ivan, 22 Dec: «щоб було краще видно
     текст, тобто що саме ти додаєш. І скільки там міліграмів») */
  const qb=function(q){
    const x=q.id?cafDrink(q.id):null, own=q.dish, name=x?(CAF_Q_KEY[q.id]?t(CAF_Q_KEY[q.id]):cafDrinkName(x)):own?own.name:q.e.name;
    const g=x?x.g:q.e?q.e.g:lastPortion(own), c1=x||own?null:cafOfEntry(q.e), mg=x?cafDrinkMg(x):own?cafDishMg(own,g):c1?Math.round(c1.mg):0;
    const run=x?"cafQuick('"+q.id+"',"+dq+')':q.e?"cafQuick(null,"+dq+",'"+cafSid(q.e.id)+"')":"cafQuick(null,"+dq+",null,'"+cafSid(own.id)+"')";
    return'<button type="button" class="cafq" aria-label="'+esc(t('food.cafAddA',{name:name,mg:mg}))+'" onclick="'+run+'"'+(ahead?' disabled':'')+'>'+
      '<span class="cafqi">'+icon(drinkIcon(x?{name:cafDrinkName(x)}:own||q.e),20)+'</span>'+
      '<span class="cafqt"><b>'+(x?esc(name):cafNm(name))+'</b><small class="num">'+esc(t('food.cafPortion',{ml:fmtNum(Math.round(cafMl(x||own||q.e,g))),mg:mg}))+'</small></span>'+
      '<span class="cafqp">'+icon('plus',18)+'</span></button>'};
  return(ced?cedDimCard:(k,h)=>h)('caf','<div class="card cafcard" id="cafcard">'+
    '<div class="whead"><span class="cafic">'+icon('cafCup',20)+'</span><b class="wttl">'+esc(t('food.cafName'))+'</b>'+
      /* in edit mode the quick add steps aside: the head carries the card's gear and its eye */
      (ced?'':'<button class="k-icon wgear" aria-label="'+esc(t('food.cafMore'))+'" onclick="cafMoreOpen()"'+(ahead?' disabled':'')+'>'+icon('plus',20)+'</button>')+
      /* its settings open from the screen's edit mode (Ivan, 21 Dec: one way in per page, at the page's end) */
      (ced?cedHidden('caf')+cedSetBtn('cafGear()',t('food.cafSet'))+cedEye('caf'):'')+'</div>'+
    '<div class="caffig" role="text" aria-label="'+esc(line+', '+status+(over?', '+t('food.cafOverShort'):'')+'. '+meta)+'">'+
      '<span class="cafnum" aria-hidden="true">'+esc(fig[0])+'<b class="num'+(over?' cafover':'')+'">'+esc(fmtNum(c.mg))+'</b>'+esc(fig[1]||'')+'</span>'+
      '<span class="cafpill '+(late?'warn':'ok')+'" aria-hidden="true">'+icon(late?'warn':'cafMoon',14)+esc(status)+'</span></div>'+
    '<div class="wbar cafbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p*100)+'" aria-label="'+esc(t('food.cafName'))+'" style="--p:'+p.toFixed(4)+'"><i></i></div>'+
    cafTimeline(c,d,bed)+
    /* named for what it opens, so its name stays the same whatever the day says (the meta is read with the figure) */
    '<button type="button" class="cafmeta" aria-label="'+esc(t('food.cafTitle'))+'" onclick="caffeineInfo('+dq+')"><span aria-hidden="true">'+esc(meta)+'</span>'+
      '<span class="cafmr">'+(c.items.length?esc(t(c.items.some(function(x){return x.src==='supp'})?'food.cafSources':'food.cafDrinks',{n:c.items.length})):'')+icon('fwd',14)+'</span></button>'+
    '<div class="hstrip cafbtns">'+cafQuickList().map(qb).join('')+'</div></div>','food');
}
/* The grams of a drink in millilitres, by its own millilitre when it has one. */
function cafMl(x,g){const u=((x&&x.units)||[]).find(function(v){return v&&v.n==='мл'&&+v.g>0});return u?g/u.g:g}   // cyr-ok the stored name of the millilitre unit (data)
const CAF_Q_KEY={espresso:'food.cafQ_espresso',coffee:'food.cafQ_coffee',energy:'food.cafQ_energy',energy0:'food.cafQ_energy0',energy02:'food.cafQ_energy0'};
const CAF_G_KEY={coffee:'food.cafG_coffee',tea:'food.cafG_tea',soda:'food.cafG_soda'};
/* The line icon of a drink with caffeine, one for every place the card draws one: its kind comes from the record
   and the name (drinkKind, domain/food-kind.js). What is not known is a plain bottle, never a coffee. */
const DRINK_ICON={espresso:'cafCup',cappuccino:'cafCup',coffee:'cafMug',tea:'cafMug',matcha:'cafMug',cocoa:'cafMug',
  energy:'cafBolt',cola:'glass',own:'glass',preworkout:'pill',food:'food',other:'bottle'};
const drinkIcon=x=>DRINK_ICON[drinkKind(x)];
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
function cafQuick(id,d,again,own){
  d=d||today(); if(d>today())return;
  const from=caffeineDay(d).mg, e=id?cafDrinkAdd(id,d):own?cafDishAdd(own,d):cafAgain(again,d);
  if(!e){haptic('bad');return}
  haptic('tap');render();cafMoreRefill();
  cafAddedToast(e,from,d);
}
function cafAddedToast(e,from,d){
  const c=cafOfEntry(e), mg=c?Math.round(c.mg):0;
  toast(t('food.cafAdded',{name:e.name,mg:mg}),{kind:'ok',icon:drinkIcon(e),sub:t('food.cafAddedSub',{a:from,b:caffeineDay(d).mg,lim:CAF_EFSA.day}),
    action:{label:t('food.cafUndo'),fn:function(){undoAddFood(e);render()}}});
}
/* Where a typical figure came from, one key per kind. */
const CAF_SRC_KEY={espresso:'food.cafSrc_espresso',instant:'food.cafSrc_instant',filter:'food.cafSrc_filter',
  green:'food.cafSrc_green',black:'food.cafSrc_black',cola:'food.cafSrc_cola',pepsi0:'food.cafSrc_pepsi0',energy:'food.cafSrc_energy'};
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
    const sub=x.src==='supp'?t('food.cafSrcSupp',{mg:x.mg}):x.src==='own'?t('food.cafSrcOwn'):x.src==='parts'?t(x.part?'food.cafSrcPart':'food.cafSrcParts'):x.shots?t('food.cafSrcShot',{n:x.shots,v:CAF_TYPICAL.find(r=>r.k===x.k).shot}):
      t(CAF_SRC_KEY[x.k],{v:CAF_TYPICAL.find(r=>r.k===x.k).per100});
    const name=x.src==='supp'&&x.cat?tr(x.name):x.name;
    const ref=x.src==='supp'?"'"+cafSid(x.sid)+"'":"'"+cafSid(x.id)+"'";
    const end='<span class="cafed"><button type="button" aria-label="'+esc(t('food.cafEditA',{name:name}))+'" onclick="cafEdit('+(x.src==='supp'?1:0)+','+ref+')">'+icon('edit',18)+'</button>'+
      '<button type="button" class="del" aria-label="'+esc(t('food.cafRmA',{name:name}))+'" onclick="cafRmAsk('+(x.src==='supp'?1:0)+','+ref+','+dq+')">'+icon('trash',18)+'</button></span>';
    return uiRow({label:esc(name),raw:true,pic:'<span class="cafpic">'+icon(x.src==='supp'?'pill':DRINK_ICON[x.kind],20)+'</span>',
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
    return uiList(list.map(function(o){return row(drinkIcon({name:cafDrinkName(o.x)}),cafDrinkName(o.x),o.x.g,cafDrinkMg(o.x),(day[o.x.id]||[]).length,"'"+o.x.id+"'")}),t(CAF_G_KEY[g]));
  };
  const row=function(ic,name,ml,mg,n,q){
      const sub=t('food.cafPortion',{ml:ml,mg:mg})+(n?' · '+t('food.cafToday',{n:n}):'');
      return '<div class="k-row cafrow">'+
        '<button type="button" class="cafadd" aria-label="'+uiAttr(t('food.cafAddA',{name:name,mg:mg}))+'" onclick="cafMoreAdd('+q+')"'+(ahead?' disabled':'')+'>'+
          '<span class="k-pic"><span class="cafpic">'+icon(ic,20)+'</span></span>'+
          '<span class="k-main"><span class="k-label">'+cafNm(name)+'</span><span class="k-sub">'+esc(sub)+'</span></span></button>'+
        (n?'<button type="button" class="btn wic cafback" aria-label="'+uiAttr(t('food.cafBackA',{name:name}))+'" onclick="cafMoreBack('+q+')">'+icon('undo',20)+'</button>':'')+
        '<button type="button" class="cafplus" aria-label="'+uiAttr(t('food.cafAddA',{name:name,mg:mg}))+'" onclick="cafMoreAdd('+q+')"'+(ahead?' disabled':'')+'>'+icon('plus',20)+'</button>'+
      '</div>'};
  /* One's own drinks first, the most used first, and the way to make one (Ivan, 22 Dec). */
  const mine=cafMine().map(function(o,i){return{o:o,i:i,k:foodKey(o.dish)}}).sort(function(a,b){return(use[b.k]||0)-(use[a.k]||0)||a.i-b.i})
    .map(function(m){return row(drinkIcon(m.o.dish),m.o.dish.name,fmtNum(Math.round(cafMl(m.o.dish,m.o.g))),m.o.mg,(day[m.k]||[]).length,"null,'"+cafSid(m.o.dish.id)+"'")});
  mine.push(uiRow({raw:true,pic:'<span class="cafpic">'+icon('plus',20)+'</span>',label:esc(t('food.ownDrinkMake')),sub:esc(t('food.ownDrinkSub')),onclick:'openDrink()',chev:1}));
  const sup=cafSuppMine().map(function(s){const def=suppDef(s.id), name=def.custom?def.n:tr(def.n);
    return uiRow({raw:true,pic:'<span class="cafpic">'+icon('pill',20)+'</span>',label:esc(name),
      sub:esc(s.mg?t('food.cafSuppDose',{mg:s.mg,n:suppDoneCount(s.id,d)}):t('food.cafSuppNoMg')),
      onclick:def.custom?"suppOwn('"+s.id+"')":"suppDetail('"+s.id+"')",chev:1})});
  sup.push(uiRow({raw:true,pic:'<span class="cafpic">'+icon('plus',20)+'</span>',label:esc(t('food.cafSuppAdd')),onclick:'suppOwn()',chev:1}));
  const body=uiStack(uiList(mine,t('food.cafG_mine')),grp('coffee'),grp('tea'),grp('soda'),uiList(sup,t('food.cafG_supp')),
    '<div class="k-group"><div class="k-sec">'+esc(t('food.cafG_own'))+'</div>'+
      uiField({id:'caf_mg',label:t('food.cafOwnLbl'),mode:'numeric',oninput:'uiDirty(this)'})+'</div>');
  return uiScreen({title:t('food.cafMoreT'),body:'<div class="cafmore">'+body+'</div>',
    bar:uiBtn(t('food.cafOwnBtn'),'cafOwnSave()','primary k-idle',' data-save')});
}
/* the screen was drawn again under the own-mg field: what was typed there comes back from its draft */
function cafMoreRefill(){if(NAV.length&&NAV[NAV.length-1].screen==='cafmore')uiFormDraft('cafmore','.k-screen')}
/* + stays on the list, like a tap on the Water card (variant W): the row's count goes up and the island
   offers Undo. */
function cafMoreAdd(id,own){
  const d=typeof foodDay==='function'?foodDay():today(); if(d>today())return;
  const from=caffeineDay(d).mg, e=own?cafDishAdd(own,d):cafDrinkAdd(id,d);
  if(!e){haptic('bad');return}
  haptic('tap');render();cafMoreRefill();
  cafAddedToast(e,from,d);
}
/* The back arrow: the newest of today's entries of this drink goes, through the food log's own removal (its
   tombstone, dropRec('food')); tapped again it walks back one entry at a time, as Water's does. */
function cafMoreBack(id,own){
  if(own){const x=dishById(own);if(!x)return;id=foodKey(x)}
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
