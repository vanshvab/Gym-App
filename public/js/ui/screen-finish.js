/* OVERHUMAN — screen: finishing a workout
   A screen of its own, not a sheet over the logger: what was done, what is
   still odd about it, how it went for each muscle, a note, the date, the
   place, a photo — and, when the day was changed in the gym, the plain
   question of what to do with the program.
*/

/* What is typed here lives in the draft (d.fin), so leaving this screen or
   losing the app does not lose it. */
function finSet(k,v){
  const d=ST.draft; if(!d)return;
  d.fin=d.fin||{};
  if(v==null)delete d.fin[k];else d.fin[k]=v;
  save();
}
function finDur(v){
  const n=parseInt(v,10);
  finSet('dur',isNaN(n)||n<0?null:n);render();
}
function finTile(cap,val,unit){
  return'<div class="tile"><div class="cap">'+cap+'</div><div style="margin-top:14px"><span class="big sm">'+val+'</span>'+
    (unit?'<span class="unit">'+unit+'</span>':'')+'</div></div>';
}
function viewFinish(){
  const d=ST.draft;
  if(!d)return uiScreen({body:'<div class="empty"><b>'+esc(tr('Активного тренування немає'))+'</b></div>'});
  const o={};
  const body=viewFinishBody(d,o);
  return uiScreen({body:body,bar:o.bar});
}
/* o.bar is the screen's one BottomBar. Ivan, 15 Dec, on a long finish page
   with Save only at its end: «Або продублюй кнопку сейв або зроби щоб вона
   їздила за тб по екрану». So the Save is in the kit's bar, pinned above the
   tab bar (on the keyboard while it is up) and in sight wherever the page is
   scrolled. When the day was changed in the gym the two answers to the
   program question stay in their card: each says what it does to the plan. */
function viewFinishBody(d,o){
  o=o||{};
  const f=d.fin=d.fin||{}, m=ST.mesos.find(x=>x.id===d.mesoId), sess=draftDone(), st=sessionStats(sess);
  const min=sessionMinutes(d,Date.now()), open=sum(d.entries.map(en=>en.sets.filter(s=>!s.done).length));
  const odd=draftOdd(d,true), dv=durationVerdict(min), ch=m?routineChanges(d):[];

  let h='<h2 style="font-size:28px;margin:0 0 4px">Підсумок тренування</h2>'+
    '<p class="muted sm" style="margin:0 0 14px">'+esc(draftTitle(d))+'</p>';

  h+='<div class="bento">'+
    finTile('Тривалість',min,'хв')+
    finTile('Обʼєм',st.vol.toLocaleString(LOC()),'кг')+
    finTile('Сети',st.sets,'')+
    finTile('Стимулюючі повтори'+abbrInfo('STIM'),st.stim,st.unrated?'· без RIR: '+st.unrated:'')+'</div>';

  /* What the session actually touched, drawn once. Four numbers say how much
     work was done; this says where it went. */
  const done=(sess&&sess.entries)||d.entries;
  h+='<div class="card" style="margin-top:14px"><div class="sectitle" style="margin:0 0 8px">Що зачепили</div>'+
     '<div class="finbody">'+bodyMap(bodyForSets(done),{sex:SEX(),sw:'plain'})+'</div>'+
     '<div class="bmlg"><span><i class="p"></i>'+esc(tr('Цільові'))+'</span><span><i class="s"></i>'+esc(tr('Допоміжні'))+'</span></div></div>';

  h+=finStrength(Object.assign({},sess||draftDone(),{date:f.date||d.date}));

  if(dv)h+='<div class="odd solo" style="margin-top:12px">'+ODDICON+'<span>'+esc(dv.flags[0].msg)+'</span></div>';

  /* Sets that still look wrong. They are saved either way; this is the last
     moment to put a typo right before it becomes history. */
  if(odd.length){
    h+='<div class="sectitle">Варто перевірити</div><div class="card">'+
      odd.map(o=>{const s=d.entries[o.ei].sets[o.si];
        return'<div class="lrow"><button class="grow" style="text-align:left" onclick="oddFromFinish('+o.ei+','+o.si+')">'+
          '<span class="nm sm">'+esc(exTitle(o.exId))+' · <span class="num">'+kgStr(wShow(s.w,o.exId))+' кг × '+s.reps+'</span></span>'+
          '<div class="odd solo" style="margin-top:6px">'+ODDICON+'<span>'+esc(o.v.flags[0].msg)+'</span></div></button>'+
          '<button class="oddok" onclick="oddKeep('+o.ei+','+o.si+')">Все вірно</button></div>'}).join('')+
      '<p class="tiny muted" style="margin:10px 0 0">Зберегти можна й так: дивне число може бути правдою.</p></div>';
  }

  /* How it went, per muscle — asked only while there is a next accumulation
     week for the answers to move. A plan run without a block always has one.
     Each muscle is its own card: the mannequin and the name, the reps as
     measured under it, then the three questions — pump, soreness since last
     time, load — each a step slider with its answer on the right (Ivan,
     21 Dec, variant B: «варіант Б твій подобається»). */
  const ks=plansNextWeek(m,d.week)?feedbackMuscles(sess):[];
  if(ks.length){
    const perf=perfByMuscle(m,sess), skip=!!(d.fin&&d.fin.fbSkip);
    /* A quiet Skip (Ivan, 21 Dec: under half a minute). A card nobody touched
       writes nothing: it is "not answered", never the middle stop, so the
       learning is not pulled towards "just right". Skipped, the cards fold
       into one line that brings them back. */
    h+='<div class="sectitle">'+esc(t('fin.howWent'))+'</div><div class="fbk" id="fbk">'+
      '<div class="fbk-top"><p class="fbk-lead">'+esc(t(skip?'fbk.skipped':'fbk.lead'))+'</p>'+
      '<button type="button" class="fbk-skip" id="fbk_skip" onclick="fbkSkip('+(!skip)+')">'+esc(t(skip?'fbk.answer':'fbk.skip'))+'</button></div>'+
      (skip?'':ks.map(k=>fbkCard(k,perf[k],d.fb&&d.fb[k]||{})).join(''))+'</div>';
  }

  /* Asked here, where the person already is, rather than as a daily form
     that becomes a chore and then a gap in the data. */
  h+=wellBlock(f.date||d.date);

  h+='<div class="sectitle">Запис</div><div class="card">'+
    '<label class="field"><span>Нотатка</span>'+
    '<textarea id="fin_note" rows="3" placeholder="Як пройшло, що запамʼятати на наступний раз" oninput="finSet(\'note\',this.value)">'+esc(f.note||'')+'</textarea></label>'+
    '<div class="row" style="margin-top:12px;align-items:flex-end">'+
    '<div class="field grow"><span>Дата</span>'+dtField('fin_date',{kind:'date',value:f.date||d.date,max:today(),onpick:v=>finSet('date',v)})+'</div>'+
    '<label class="field" style="width:118px"><span>Тривалість, хв</span><input type="number" id="fin_dur" inputmode="numeric" min="0" value="'+min+'" onchange="finDur(this.value)"></label></div>'+
    '<label class="field" style="margin-top:12px"><span>Місце</span>'+
    '<input type="text" id="fin_place" value="'+esc(f.place!=null?f.place:(ST.settings.place||''))+'" placeholder="Зал, дім, вулиця" oninput="finSet(\'place\',this.value)"></label>'+
    '<div style="margin-top:14px"><div class="tiny dim" style="letter-spacing:.1em;text-transform:uppercase;font-weight:500;margin-bottom:7px">Фото</div>'+
    (f.photo?'<div class="finphoto"><img data-photo="'+esc(f.photo)+'" alt="Фото тренування">'+
        '<button class="btn sm ghost danger" onclick="finPhotoDrop()">Прибрати фото</button></div>'
      :'<label class="finadd"><input type="file" accept="image/*" hidden onchange="finPhoto(this)">'+
        ''+icon('camera',22,1.7)+''+
        '<span>Додати фото</span></label>'+
        '<p class="tiny muted" style="margin:8px 0 0">Фото лишається на цьому пристрої.</p>')+'</div>'+
    /* Share the workout as a picture (ui/share-card.js, body zone; Ivan, 15 Dec). */
    (typeof shareFinRow==='function'?shareFinRow():'')+'</div>';

  /* The program question. Asked only when the day really was changed, and it
     lists what changed. There is no default answer: each button says what it
     will do, and nothing touches the plan unless the second one is pressed. */
  /* A day that was empty in the plan: what was just trained is what the day
     is meant to become, so writing it in is the first answer, not the second. */
  /* Unticked sets are lost on saving: said in the warning colour right above
     the buttons that save, with the way back to tick them. */
  if(open)h+='<div class="odd solo" id="finopen" style="margin-top:18px">'+ODDICON+'<span>'+esc(t('fin.unticked',{n:open}))+'</span></div>'+
    '<button class="btn block ghost" id="finback" style="margin-top:8px" onclick="back()">'+esc(t('fin.backToTick'))+'</button>';
  const blank=ch.length&&m&&d.plan&&!d.plan.length&&m.days[d.dayIdx]&&!m.days[d.dayIdx].slots.length;
  if(blank){
    h+='<div class="sectitle">У плані цей день порожній</div><div class="card">'+
      ch.map(c=>'<div class="lrow sm" style="padding:10px 0"><span class="chgdot" aria-hidden="true"></span><span class="grow">'+esc(changeText(c))+'</span></div>').join('')+
      '<button class="btn block primary" style="margin-top:14px" onclick="finishSession(true)">Зберегти як цей день програми</button>'+
      '<p class="tiny muted center" style="margin:6px 0 0">Наступного разу цей день буде саме таким.</p>'+
      '<button class="btn block ghost" style="margin-top:12px" onclick="finishSession(false)">Зберегти, день лишити порожнім</button></div>';
  } else if(ch.length){
    const wk=m&&isDeload(m,d.week);
    h+='<div class="sectitle">Програму змінено під час тренування</div><div class="card">'+
      ch.map(c=>'<div class="lrow sm" style="padding:10px 0"><span class="chgdot" aria-hidden="true"></span><span class="grow">'+esc(changeText(c))+'</span></div>').join('')+
      '<p class="sm" style="margin:14px 0 0"><b>Що робити з програмою далі?</b></p>'+
      '<p class="tiny muted" style="margin:6px 0 0">Тренування збережеться в обох випадках без змін. '+
      'Вага сюди не входить: наступна ціль рахується із записаних сетів сама.</p>'+
      '<button class="btn block primary" style="margin-top:14px" onclick="finishSession(false)">Зберегти, програму не чіпати</button>'+
      '<p class="tiny muted center" style="margin:6px 0 0">Наступного разу цей день буде таким, як у плані.</p>'+
      '<button class="btn block primary" style="margin-top:14px" onclick="finishSession(true)">Зберегти й оновити програму</button>'+
      '<p class="tiny muted center" style="margin:6px 0 0">'+(wk?'Ці зміни стануть частиною цього дня програми.':'Ці зміни будуть у цьому дні з цього тижня й далі.')+'</p></div>';
  } else o.bar=uiBtn(t('fin.save'),'finishSession(false)','primary grow',' id="finsave"');

  h+='<div class="findiscard"><button class="btn block ghost danger" onclick="cancelDraft()">Відхилити тренування</button></div>';
  return h;
}
/* Strength, lift by lift: the real best and the estimated max as the exercise
   page shows them (liftBests), this session counted; a star and what was beaten
   only where a real record was set — an estimate is never a record. */
function finStrength(sess){
  const seen={}, rows=[];
  (sess.entries||[]).forEach(en=>{
    if(!en||seen[en.exId]||!workSets(en).some(x=>x.reps>0))return; seen[en.exId]=1;
    const B=liftBests(en.exId,sess.date,{add:[sess],skip:sess.id}), line=liftLine(B);
    if(!line)return;
    const nb=liftNewBests(en.exId,sess), top=nb.find(x=>x.kind==='top'),
      rp=nb.filter(x=>x.kind==='reps'&&!(top&&x.w===top.w)).sort((a,b)=>b.n-a.n)[0];   /* the top set already says it */
    /* "Heaviest set yet: 55 kg × 8" under "Best 55 kg × 8" said the same thing twice: it is left
       out when its numbers equal the record line's (Ivan, 15 Dec: «Да, звісно»). A rep record under it
       stays, on the signed scale where the movement is (assisted help minus, added weight plus). */
    const same=top&&B.real&&top.w===B.real.w&&top.reps===B.real.reps;
    const sg=liftSigned(en.exId);
    const what=[top&&!same?t('lift.newTop',{set:liftSet(top.w,top.reps)}):'',
      rp?t(sg?'lift.newRepsS':'lift.newReps',{n:rp.n,w:sg?liftSgn(liftSignW(en.exId,rp.w),true):liftKg(rp.w)}):''].filter(Boolean);
    /* The badge sits right after the name, on its line, and drops under a long one — not floating
       in the middle of the row (Ivan, 15 Dec: «Мені подобається варіант Б»). */
    rows.push('<div class="lrow" data-ex="'+esc(en.exId)+'"'+(nb.length?' data-best="1"':'')+'><div class="grow" style="min-width:0">'+
      '<div class="finnm"><span class="nm sm">'+usr(exNameIn(exById(en.exId)))+'</span>'+
      (nb.length?'<span class="finpr">'+icon('star',11)+'<span>'+esc(t('lift.newBest'))+'</span></span>':'')+'</div>'+
      '<div class="tiny dim num">'+esc(line)+'</div>'+
      what.map(w=>'<div class="tiny num" style="color:var(--ok)">'+esc(w)+'</div>').join('')+'</div></div>');
  });
  return rows.length?'<div class="sectitle">'+esc(t('lift.strength'))+abbrInfo('E1RM')+'</div><div class="card finstr">'+rows.join('')+'</div>':'';
}
/* One muscle's card on the finish screen. Soreness is the same record the
   workout asks before the muscle's first movement (d.fb[k].sore, soreLogRow):
   answered there, it stands here already answered and says where it came
   from, so it is never asked twice; a muscle trained for the first time has
   nothing to be sore from, and is not asked. */
const FBK_PUMP=['fbk.pump0','fbk.pump1','fbk.pump2'], FBK_LOAD=['fbk.load0','fbk.load1','fbk.load2'];
function fbkCard(k,p,f){
  const sore=soreAskedBefore(k), from=f.src==='logger'?t('fbk.soreLogged'):f.src==='home'?t('sore.fromHome'):t('fbk.soreSince');
  return'<div class="fbk-card" data-fb="'+k+'"><div class="fbk-head">'+exPic({pri:[k],sec:[]},44,{fig:1})+
    '<span class="fbk-name"><b>'+esc(mn(k))+'</b>'+
    (p?'<span class="pill '+PERF[p.score][1]+'">'+esc(t('fbk.reps',{v:t(PERF[p.score][0])}))+'</span>':'<span class="pill">'+esc(t('fbk.repsNone'))+'</span>')+'</span></div>'+
    fbkQ(k,'pump',t('fbk.pump'),'',FBK_PUMP.map(x=>t(x)),f.pump)+
    (sore?fbkQ(k,'sore',t('fbk.sore'),from,SORE_SHORT(),f.sore):'')+
    fbkQ(k,'load',t('fbk.load'),'',FBK_LOAD.map(x=>t(x)),f.load)+'</div>';
}
/* One question: what is asked on the left, the answer's word on the right, the kit's slider under them. The workout's
   soreness row (soreLogRow) is the same block with its own writer, o. */
function fbkQ(k,q,label,sub,steps,cur,o){
  const c=cur==null?null:+cur;
  return'<div class="fbk-q"><div class="fbk-ql"><b>'+esc(label)+'</b>'+
    '<span class="fbk-ans'+(c==null?' none':'')+'" data-tone="'+uiStepTone(q,c)+'">'+esc(c==null?t('sore.none'):steps[c])+'</span>'+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+
    uiStep(Object.assign({steps:steps,ramp:q,cur:c,none:t('sore.none')},o||{fn:'fbkPick',arg:k+':'+q,id:'fbk-'+k+'-'+q,label:t('fbk.ask',{mus:mn(k),q:label})}))+'</div>';
}
/* A stop chosen: pump and load are the session's own answers; soreness goes
   through the same writer as the workout's row, into the day's soreness
   answer too (soreAnswer), so the learning reads it the one way. */
function fbkPick(i,el,arg){
  const p=String(arg).split(':'), k=p[0], q=p[1], d=ST.draft; if(!d||!MUS[k])return;
  if(q==='sore'){soreLogSet(k+':'+i,'finish');return}
  if(q!=='pump'&&q!=='load')return;
  d.fb=d.fb||{}; const f=d.fb[k]=d.fb[k]||{};
  if(f[q]===+i)return;
  f[q]=+i; save();
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
/* Skip: kept as a value on the open workout; what was answered stays answered. */
function fbkSkip(on){
  const d=ST.draft; if(!d)return;
  d.fin=d.fin||{}; d.fin.fbSkip=!!on; save();
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
function oddFromFinish(ei,si){
  const v=draftVerdict(ST.draft,ei,si);
  back();oddFocus(ei,si,v?v.flags[0].field:'reps');
}
function finPhoto(inp){
  const file=inp.files&&inp.files[0], d=ST.draft; if(!file||!d)return;
  const id='w_'+d.id;
  photoShrink(file).then(b=>photoPut(id,b)).then(function(){
    if(ST.draft!==d)return;
    finSet('photo',id);render();
  }).catch(function(){toast('Не вдалось зберегти фото')});
}
function finPhotoDrop(){
  const d=ST.draft; if(!d||!d.fin||!d.fin.photo)return;
  photoDel(d.fin.photo);finSet('photo',null);render();
}

/* ---------- four questions about the day ----------
   [GUIDE] asked for stress to be asked every day and added "maybe there is a
   better way to do it". There is, and it is about WHEN rather than what.

   A daily form is a chore, and a chore gets abandoned in a fortnight — after
   which the app has a feature nobody uses and a gap in the data exactly where
   the interesting weeks are. So the questions are asked where the person
   already is: at the end of a session, in four taps, next to everything else
   they are already answering about that session. A standalone entry exists
   for days with no training, and it is never nagged for.

   Four, not one, because SEX-AND-CYCLE.md found no validated single-item
   measure of readiness — and not more than four, because the same review
   found that none of them predicts performance well enough to earn a fifth
   question's worth of patience.

   WHAT IT IS NOT FOR. There is no readiness score and no "today you should
   train lighter". The evidence does not support one, and a number like that
   would be obeyed far past what it can carry. These answers explain a rep
   drop after the fact and show the person their own pattern. The volume rule
   is not loosened or tightened by them.

   The answers live in core/private.js, outside ST, with the cycle: they are
   about a body and a mood, not a parameter of a calculation. */
/* Each question: the field it is stored as, its name and its five answers, as keys (data/strings/train.js). */
const WELL_Q=[
  ['sleep', 'well.sleep', ['well.sleep0','well.sleep1','well.sleep2','well.sleep3','well.sleep4']],
  ['energy','well.energy',['well.energy0','well.energy1','well.energy2','well.energy3','well.energy4']],
  ['calm',  'well.calm',  ['well.calm0','well.calm1','well.calm2','well.calm3','well.calm4']],
  ['mood',  'well.mood',  ['well.mood0','well.mood1','well.mood2','well.mood3','well.mood4']]
];
/* on: which functions the taps call — {set, off}. The finish screen redraws the
   page; the same four questions in a sheet (Strategy → "Sleep and how you
   feel") have to redraw the sheet instead.

   What closes it (Ivan, 21 Dec: «знизу є кнопка Stop asking this, і вона дуже
   активна… треба її зробити другою, і можеш зробити кнопку першою, як
   підтвердити»). Every tap is saved as it is made, so there is nothing to
   confirm. In the sheet the first button after an answer is Done, and it
   closes the sheet the way pulling it down does (ui/nav.js). On the finish
   screen the confirmation is the screen's own Save workout, so the block says
   only that the answers are kept. "Stop asking" is the last line, quiet, and
   asks before it turns the questions off. */
function wellBlock(date,on){
  if(typeof asksWellbeing!=='function'||!asksWellbeing())return'';
  const fs=on&&on.set||'wellSet', fo=on&&on.off||'wellOff';
  const d=date||today(), rec=privDay(d)||{};
  let h='<div class="sectitle">'+esc(t('well.title'))+'</div><div class="card">'+
    '<p class="muted sm" style="margin:0 0 12px">'+esc(t('well.intro'))+'</p>';
  let any=false;
  WELL_Q.forEach(function(Q){
    const q=Q[0], v=rec[q], lab=function(i){return t(Q[2][i])};
    if(v!=null)any=true;
    // The ends sit on the question's own line: a separate row of end-labels under
    // every scale cost four more lines of height and said nothing new.
    const hint=v==null?t('well.ends',{lo:lab(0),hi:lab(4)}):lab(v);
    h+='<div class="row" style="margin-top:16px;justify-content:space-between;align-items:baseline;gap:10px">'+
        '<span class="sm">'+esc(t(Q[1]))+'</span>'+
        '<span class="tiny '+(v==null?'dim':'')+'">'+esc(hint)+'</span></div>'+
      '<div class="scale">'+
      [0,1,2,3,4].map(function(i){
        return'<button aria-pressed="'+(v===i)+'" aria-label="'+esc(t(Q[1])+': '+lab(i))+'" onclick="'+fs+'(\''+d+'\',\''+q+'\','+i+')">'+(i+1)+'</button>';
      }).join('')+'</div>';
  });
  const first=!any?'':on?uiBtn(t('well.done'),'wellDone()','primary'):
    '<p class="wellsaved" role="status">'+icon('check',18)+esc(t('well.saved'))+'</p>';
  h+='<div class="wellacts">'+uiStack(first,
    uiBtn(t('well.stop'),'wellStopAsk(\''+fo+'\','+(on?1:0)+')','ghost wellstop',' aria-label="'+esc(t('well.stopA11y'))+'"'))+'</div>';
  return h+'</div>';
}
function wellSet(d,k,v){
  const cur=privDay(d)||{}, rec={};
  rec[k]=cur[k]===v?null:v;                     // tap the same answer again to clear it
  setPrivDay(d,rec);render();
}
/* Done in the sheet: the answers are already kept; it leaves the way a pull
   down does, to exactly where the person was (sheetSoftClose, ui/nav.js). */
function wellDone(){sheetSoftClose()}
/* Turning the questions off takes a feature away, so it asks first, in the
   one sheet (a popup never opens over another): from the Strategy sheet the
   question replaces the four scales and "Keep" draws them again; from the
   finish screen it is a sheet of its own and "Keep" closes it.
   It says what goes (Ivan, 21 Dec: «розкажи людині, що вона втрачає… гарно
   візуалізований список, на що воно впливає») — only what reads the answers:
   the supplement check (sleepAfter / energyOn, domain/supplements.js), the
   "Sleep and how you feel" row on Strategy and the Sleep tile on Today, both
   drawn only while asksWellbeing() — and where to turn it back on, as its
   own line («щоб вона знала, запамʼятала»). */
const WELL_LOSE=[['pill','well.loseSupp'],['strategy','well.loseStrat'],['sleep','well.loseToday']];
function wellWhere(){
  return'<p class="wellwhere">'+icon('settings',18)+'<b>'+esc(t('well.where'))+'</b></p>';
}
function wellStopAsk(off,inSheet){
  const keep=inSheet?'feelSheet()':'closeSheet()';
  sheet('<div class="wellq">'+uiStack('<h3>'+esc(t('well.stopQ'))+'</h3>',
    uiList(WELL_LOSE.map(function(x){return uiRow({pic:uiPic(x[0]),label:esc(t(x[1])),raw:true,cls:'welllose'})})),
    '<p class="muted sm">'+esc(t('well.stopBody'))+'</p>',wellWhere(),
    '<div class="row">'+uiBtn(t('well.keep'),keep,'grow')+uiBtn(t('well.stopOk'),'wellStopGo(\''+off+'\')','danger grow')+'</div>')+'</div>');
}
function wellStopGo(off){
  if(!/^[A-Za-z]+$/.test(off)||typeof window[off]!=='function')return;
  window[off]();
  toast(t('well.off'),{kind:'ok',icon:'settings',sub:t('well.offWhere',{where:t('well.where')})});
}
function wellOff(){if(SHEET)closeSheet();setAskWellbeing(false);render()}
