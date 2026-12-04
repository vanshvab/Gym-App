/* OVERHUMAN — screen: exercise
   The exercise card (description, technique, progression, records, notes), the
   list of every movement, the picker used by the plan and the logger, and the
   sheet that makes or edits a movement of your own.
   Search, titles and the custom-exercise rules live in domain/exercise-search.js;
   this file only draws them.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: exercise card
   ============================================================ */
let EXMETRIC='e1rm', EXPER='week';
const EXM={e1rm:'Орієнтовний 1ПМ',w:'Найбільша вага',reps:'Повторення',vol:'Обʼєм',stim:'Стимулюючі повтори'};
const EXKEY={e1rm:'e1rm',w:'top',reps:'reps',vol:'vol',stim:'stim'};
const EXPERS={session:'Сесії',week:'Тижні',month:'Місяці'};
const EXMS={e1rm:'1ПМ',w:'Вага',reps:'Повтори',vol:'Обʼєм',stim:'Стим.'};
const EXUNIT={e1rm:'кг',w:'кг',reps:'повт.',vol:'кг',stim:'повт.'};
let EXALL=false;
/* A filter tap redraws in place: the page stays where the thumb is. */
function exSet(k,v){if(k==='m')EXMETRIC=v;else if(k==='p')EXPER=v;else EXALL=!EXALL;const y=window.scrollY;render();window.scrollTo(0,y)}
const eqLabel=eq=>LANGUAGE()==='en'?(EQ_EN[eq]||eq):(EQ_UK[eq]||eq);
/* The name as it is read on screen. English mode sorts by the English name; the
   Ukrainian one is turned back into it by the translation layer when drawn. */
const exShown=e=>LANGUAGE()==='en'?e.name:exTitle(e);
const musLine=(e)=>(e.pri&&e.pri.length?e.pri.map(mn).join(', '):'—');

/* One row per session, week or month, in a single shape. */
function exRows(id){
  if(EXPER==='session')return exTrend(id,24).map(x=>({label:fmtD(x.date),y:x.date.slice(0,4),sets:x.sets,reps:x.repsTot,
    top:x.w,vol:x.vol,stim:x.stim,e1rm:x.e1rm}));
  return exSeries(id,EXPER,12);
}
function exChart(rows){
  const k=EXKEY[EXMETRIC], lab=EXM[EXMETRIC], filled=rows.filter(r=>r.sets>0);
  if(!filled.length)return'<p class="muted sm center" style="padding:18px 0">Ще не виконувалась.</p>';
  if(EXMETRIC==='e1rm'||EXMETRIC==='w'||EXPER==='session')
    return lineChart(filled.filter(r=>r[k]>0).map(r=>({l:r.label,v:Math.round(r[k]*10)/10})),{label:lab});
  return barChart(rows.map(r=>({l:String(r.label).split(' ')[0],v:r[k]})),{label:lab});
}
/* The figure in view, big, with how far it moved over the range shown. */
function exProgress(rows){
  const k=EXKEY[EXMETRIC], f=rows.filter(r=>r.sets>0&&r[k]>0);
  const fmt=v=>EXMETRIC==='vol'?Math.round(v).toLocaleString(LOC()):String(Math.round(v*10)/10);
  const span={session:tr('за')+' '+f.length+' '+plural3(f.length,'сесію','сесії','сесій'),week:tr('за 12 тижнів'),month:tr('за 12 місяців')}[EXPER];
  let hero='<div class="exhero"><div><b class="num">—</b></div><span class="tiny dim">'+esc(tr(EXM[EXMETRIC]))+abbrInfo({e1rm:'E1RM',stim:'STIM'}[EXMETRIC])+'</span></div>';
  if(f.length){
    const last=f[f.length-1][k], first=f[0][k], dv=last-first, up=dv>0, same=Math.abs(dv)<0.05;
    hero='<div class="exhero"><div class="exhv"><b class="num">'+fmt(last)+'</b><i>'+esc(tr(EXUNIT[EXMETRIC]))+'</i>'+
      (f.length>1?'<span class="exdelta'+(same?'':up?' up':' down')+'">'+(same?'=':(up?'▲ +':'▼ −')+fmt(Math.abs(dv)))+'</span>':'')+'</div>'+
      '<span class="tiny dim">'+esc(tr(EXM[EXMETRIC]))+abbrInfo({e1rm:'E1RM',stim:'STIM'}[EXMETRIC])+' · '+esc(tr('останнє'))+(f.length>1?' · '+esc(span):'')+'</span></div>';
  }
  return'<div class="card exprog">'+
    '<div class="seg exseg" role="group">'+Object.keys(EXMS).map(m=>'<button aria-pressed="'+(EXMETRIC===m)+'" onclick="exSet(\'m\',\''+m+'\')">'+esc(tr(EXMS[m]))+'</button>').join('')+'</div>'+
    hero+'<div class="chartbox">'+exChart(rows)+'</div>'+
    '<div class="seg exseg sm" role="group">'+Object.keys(EXPERS).map(p=>'<button aria-pressed="'+(EXPER===p)+'" onclick="exSet(\'p\',\''+p+'\')">'+esc(tr(EXPERS[p]))+'</button>').join('')+'</div></div>';
}
/* The same rows as numbers, newest first: five, the rest a tap away. */
function exTable(rows){
  const all=rows.filter(r=>r.sets>0).reverse().slice(0,24);
  if(!all.length)return'';
  const f=EXALL?all:all.slice(0,5);
  const head={session:'Сесія',week:'Тиждень',month:'Місяць'}[EXPER];
  let h='<div class="card extab"><div class="extr exth"><span>'+esc(tr(head))+'</span><span>'+esc(tr('Сети'))+'</span><span>'+esc(tr('Повт.'))+'</span><span>'+esc(tr('Макс, кг'))+'</span><span>'+esc(tr('Обʼєм, кг'))+'</span></div>';
  f.forEach(r=>{
    h+='<div class="extr"><span>'+esc(r.label)+(EXPER==='session'?'':'<i> '+esc(String(r.y).slice(-2))+'</i>')+'</span>'+
      '<span class="num">'+r.sets+'</span><span class="num">'+r.reps+'</span>'+
      '<span class="num">'+(r.top?Math.round(r.top*10)/10:'—')+'</span>'+
      '<span class="num">'+(r.vol?Math.round(r.vol).toLocaleString(LOC()):'—')+'</span></div>';
  });
  if(all.length>5)h+='<button class="exmore" onclick="exSet(\'all\')">'+esc(tr(EXALL?'Згорнути':'Показати все'))+' · '+all.length+'</button>';
  return h+'</div>';
}
/* Records as tiles: the number first, what it is and when under it. The
   best weight for each rep count is a strip to scroll, lightest reps first. */
function exRecords(P){
  const t=(lab,v,u,d,ab)=>'<div class="exrec"><span class="tiny dim">'+esc(tr(lab))+(ab?abbrInfo(ab):'')+'</span><b class="num">'+v+(u?'<i>'+esc(tr(u))+'</i>':'')+'</b>'+
    '<span class="tiny dim">'+(d?esc(fmtD(d)):'&nbsp;')+'</span></div>';
  let h='<div class="sectitle">Рекорди</div><div class="exrecs">'+
    t('Найбільша вага',P.hw?P.hw:'—',P.hw?'кг':'',P.hwD)+
    t('Орієнтовний 1ПМ',P.b1?(Math.round(P.b1*10)/10):'—',P.b1?'кг':'',P.b1D,'E1RM')+
    (P.bsv?'<div class="exrec"><span class="tiny dim">'+esc(tr('Найкращий сет'))+'</span><b class="num">'+esc(P.bsvS.split(' кг × ')[0])+'<i>'+esc(tr('кг'))+' × '+esc(P.bsvS.split(' кг × ')[1]||'')+'</i></b><span class="tiny dim">'+esc(tr('вага × повтори'))+'</span></div>':t('Найкращий сет','—','',''))+
    t('Обʼєм за сесію',P.bses?Math.round(P.bses).toLocaleString(LOC()):'—',P.bses?'кг':'',P.bsesD)+'</div>';
  const reps=Object.keys(P.byReps).map(Number).sort((a,b)=>a-b);
  if(reps.length)h+='<div class="sectitle">'+esc(tr('Найбільша вага на повтори'))+'</div><div class="exreps">'+
    reps.map(r=>'<div class="exrep"><span class="tiny dim">'+r+' '+esc(tr('повт.'))+'</span><b class="num">'+P.byReps[r]+'<i>'+esc(tr('кг'))+'</i></b></div>').join('')+'</div>';
  return h;
}
/* What the lifter is told about long-muscle-length, and nothing beyond what is
   on file: a 2 shows its trial, a 1 the argument for its class, a 0 says nothing. */
function exLenNote(ex){
  if(ex.len===2){
    const t=(typeof LEN2!=='undefined'&&LEN2[ex.id])||null;
    return'<p class="tiny muted" style="margin-top:6px">Навантажує мʼяз у розтягнутому положенні — у дослідженні це дало більше росту, ніж та сама вправа в короткому.</p>'+
      (t?'<p class="tiny muted" style="margin-top:4px">'+esc(t.says)+' <span class="dim">'+esc(t.cite)+'</span></p>':'');
  }
  if(ex.len===1){
    const a=(typeof LEN_GEOM!=='undefined'&&ex.g&&LEN_GEOM[ex.g])||'';
    return'<p class="tiny muted" style="margin-top:6px">Найважча точка руху — там, де мʼяз розтягнутий. Перевага за геометрією; прямого порівняння в дослідженнях немає.</p>'+
      (a?'<p class="tiny muted" style="margin-top:4px">'+esc(a)+'</p>':'');
  }
  return'';
}
function exTechHTML(d){
  /* Each step reads in two parts: what to do, in bold, and the detail under
     it, so the eye can run down the bold lines and stop where it needs to. */
  const lead=t=>{const m=/^(.+?[.;:!?])\s+(.+)$/.exec(t);return m?'<strong>'+esc(m[1].replace(/[;:]$/,''))+'</strong>'+esc(m[2].charAt(0).toUpperCase()+m[2].slice(1)):'<strong>'+esc(t)+'</strong>'};
  const st=(t,n)=>'<div class="techstep"><b>'+n+'</b><span>'+lead(t)+'</span></div>';
  const wr=t=>'<div class="techstep warn"><b>✕</b><span>'+esc(t)+'</span></div>';
  let h='';
  if(d.setup.length)h+='<div class="techsec"><h4>'+esc(tr('Підготовка'))+'</h4>'+d.setup.map((t,i)=>st(t,i+1)).join('')+'</div>';
  if(d.steps.length)h+='<div class="techsec"><h4>'+esc(tr('Виконання'))+'</h4>'+d.steps.map((t,i)=>st(t,i+1)).join('')+'</div>';
  if(d.mistakes.length)h+='<div class="techsec"><h4>'+esc(tr('Типові помилки'))+'</h4>'+d.mistakes.map(wr).join('')+'</div>';
  if(d.safety)h+='<div class="techsafe">'+icon('warn',16)+'<span>'+esc(d.safety)+'</span></div>';
  return h;
}
function viewEx(p){
  const ex=exById(p.id); if(!ex)return'<p>Вправу не знайдено</p>';
  const id=ex.id, P=prs(id), rows=exRows(id);
  const d=exDetail(id,LANGUAGE()==='en'?'en':'uk');
  const sub=LANGUAGE()==='uk'&&exTitle(ex)!==ex.name?'<p class="tiny dim" style="margin-top:2px">'+esc(ex.name)+'</p>':'';

  let h='<button class="backlink" onclick="back()">‹ Назад</button>';
  /* The picture is a small rounded square beside the name; the movement
     itself, start and finish, plays inside "Техніка виконання". */
  const fr=typeof exFrames==='function'?exFrames(ex.id,ex):null;
  h+='<div class="exhead2">'+(fr?'<button class="exhpic" aria-label="'+esc(tr('Техніка виконання'))+'" onclick="exTechOpen(\''+esc(id)+'\')">'+exPic(ex,52)+'</button>':'')+
    '<div class="grow" style="min-width:0"><h2>'+esc(exShown(ex))+'</h2>'+sub+'</div></div>';

  /* The names, and the same thing drawn: full strength for what the movement
     is for, a little under half for what it also uses. */
  h+='<div class="card exbody" style="margin-top:12px">'+bodyMap(bodyForEx(ex),{sex:SEX&&SEX()})+
     '<div class="exmus"><div><span class="tiny dim"><i class="lgdot p"></i>'+esc(tr('Цільові'))+'</span><b class="sm">'+esc(musLine(ex))+'</b></div>'+
     (ex.sec&&ex.sec.length?'<div><span class="tiny dim"><i class="lgdot s"></i>'+esc(tr('Допоміжні'))+'</span><b class="sm">'+esc(ex.sec.map(mn).join(', '))+'</b></div>':'')+
     '</div></div>';
  h+='<p class="tiny muted" style="margin-top:4px">'+esc(eqLabel(ex.eq))+' · '+(ex.t==='compound'?'Базова':'Ізоляція')+(ex.custom?' · своя':'')+'</p>';
  h+=exLenNote(ex);

  /* description, with the technique one tap behind it */
  if(d||fr){
    if(d)h+='<p class="sm" style="margin-top:12px">'+esc(d.desc)+'</p>';
    h+='<button class="btn sm block" style="margin-top:12px" onclick="exTechOpen(\''+esc(id)+'\')">'+esc(tr('Техніка виконання'))+'</button>';
  }else if(ex.custom){
    h+='<p class="tiny dim" style="margin-top:12px">Власна вправа: опису немає. Свої нотатки — нижче.</p>';
  }

  /* progression: one figure to watch, how it moved, the chart, the period */
  h+='<div class="sectitle">Прогресія</div>'+exProgress(rows);
  const tb=exTable(rows);
  if(tb)h+=tb;
  h+=exRecords(P);

  /* notes: the text is put in after the draw (afterRenderEx), because the
     translation layer rewrites whatever is in the markup. */
  const nt=ST.exNotes&&ST.exNotes[id];
  h+='<div class="sectitle">Нотатки</div><div class="card">'+
    '<textarea id="exnote" data-id="'+esc(id)+'" maxlength="2000" rows="4" placeholder="Налаштування тренажера, хват, що відчуваєш, на що зважати наступного разу" '+
      'oninput="exNoteInput(this)" onblur="exNoteSave(this.dataset.id,this.value)"></textarea>'+
    '<p class="tiny dim" id="exnotestate" style="margin-top:6px">'+(nt&&nt.d?'Збережено '+esc(fmtD(nt.d)):'Зберігається на цьому пристрої')+'</p></div>';

  h+='<div class="sectitle">Історія</div>';
  const hist=ST.sessions.filter(s=>s.entries.some(e=>e.exId===id)).slice(0,12);
  if(!hist.length)h+='<p class="muted sm">Ще не виконувалась.</p>';
  hist.forEach(s=>{
    const en=s.entries.find(e=>e.exId===id);
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">'+fmtD(s.date)+'</b>'+
      '<span class="tiny dim">'+esc(s.dayName||'')+'</span></div>'+
      '<div class="tiny muted" style="margin-top:6px">'+en.sets.map(x=>
        (x.warm?'<span class="dim">W </span>':'')+x.w+'×'+x.reps+(x.fail?' <span class="dim">до відмови</span>':(x.rir!==''&&x.rir!=null?' <span class="dim">@'+(x.rir>=5?'5+':x.rir)+'</span>':''))
      ).join(' · ')+'</div></div>';
  });

  if(ex.custom)h+='<div class="row" style="margin-top:14px"><button class="btn sm grow" onclick="newExSheet({id:this.dataset.id})" data-id="'+esc(id)+'">Змінити</button>'+
    '<button class="btn sm danger grow" onclick="delEx(this.dataset.id)" data-id="'+esc(id)+'">Видалити</button></div>';
  return h;
}
/* The technique in a sheet: the movement playing on top (start and finish
   crossfading), the steps and the mistakes under it. */
function exTechOpen(id){
  const ex=exById(id); if(!ex)return;
  const d=exDetail(id,LANGUAGE()==='en'?'en':'uk'), fr=typeof exFrames==='function'?exFrames(id,ex):null;
  let h='<div class="techsh"><h3>'+esc(exShown(ex))+'</h3>';
  if(fr)h+='<div class="exframe'+(fr.fig?' fig':'')+'" role="img" aria-label="'+esc(exShown(ex))+'">'+
    '<img src="'+esc(fr[0])+'" alt="" decoding="async"'+(fr.fig?'':' onerror="this.parentNode.remove()"')+'><img src="'+esc(fr[1])+'" alt="" decoding="async"></div>';
  if(d)h+=exTechHTML(d);
  sheet(h+'</div>');
}

/* ---------- notes ---------- */
let EXNT=null;
function exNoteInput(el){
  clearTimeout(EXNT);
  const id=el.dataset.id;
  EXNT=setTimeout(()=>exNoteSave(id,el.value),600);
}
function exNoteSave(id,v){
  clearTimeout(EXNT);
  v=String(v==null?'':v).slice(0,2000);
  if(!ST.exNotes)ST.exNotes={};
  const had=ST.exNotes[id]?ST.exNotes[id].t:'';
  if(v===had)return;
  if(v.trim())ST.exNotes[id]={t:v,d:today()}; else delete ST.exNotes[id];
  const ok=save(), s=$('#exnotestate');
  if(s&&ok)s.textContent=tr(v.trim()?'Збережено':'Нотатку прибрано');
}
/* Called by render() after the markup is in place: text that the lifter typed is
   put in as a value, never as markup, and never passes through tr(). */
function afterRenderEx(){
  const q=$('#exq'); if(q)q.value=window.__exq||'';
  const n=$('#exnote'); if(n)n.value=(ST.exNotes&&ST.exNotes[n.dataset.id]&&ST.exNotes[n.dataset.id].t)||'';
}

/* ============================================================
   SCREEN: exercise list
   ============================================================ */
const EX_PAGE=60;
/* The movements for a query and a muscle, best match first. With no query they
   read alphabetically in the shown language. */
function exFilter(q,m,eq){
  let list=filterEx(searchEx(q),{mus:m,eq:eq});
  if(!String(q||'').trim())list.sort((a,b)=>exShown(a).localeCompare(exShown(b),LANGUAGE()==='en'?'en':'uk'));
  return list;
}
const CHIP=' style="flex:none;white-space:nowrap"';
const chip=(on,label,call)=>'<button class="pill '+(on?'acc':'')+'"'+CHIP+' onclick="'+call+'">'+label+'</button>';
const ROW=' class="tiny" style="margin-top:8px;display:flex;gap:8px;overflow-x:auto;padding-bottom:4px"';
/* Two rows of chips: what it trains, and what it is done with.

   The muscle row shows the seven GROUPS, not the twenty-one muscles — a
   lifter looking for shoulder work should not have to choose between three
   deltoid heads to start. Choosing a group opens its own muscles underneath,
   so the finer filter is still one tap away for anyone who wants it. Both
   rows are a single choice: two at once is the pair that empties the list
   most often, and an empty list with two chips lit is a puzzle.             */
function filterChips(m,eq,setM,setEq){
  const g=(typeof musGroupBy==='function'&&musGroupBy(m))?musGroupBy(m):
          (typeof musGroup==='function'?musGroup(m):null);
  let h='<div'+ROW+'>'+chip(!m,'Усі мʼязи',setM+'(\'\')')+
    MUS_GROUPS.map(x=>chip(m===x.k||(g&&g.k===x.k),x.n,setM+'(\''+x.k+'\')')).join('')+'</div>';
  /* The muscles of the chosen group, so the lifter can go finer without
     losing the group they are in. */
  if(g)h+='<div'+ROW+'>'+chip(m===g.k,'Уся група',setM+'(\''+g.k+'\')')+
    g.mus.map(k=>chip(m===k,mn(k),setM+'(\''+k+'\')')).join('')+'</div>';
  h+='<div'+ROW+'>'+chip(!eq,'Будь-що',setEq+'(\'\')')+
    EQ_GROUPS.map(x=>chip(eq===x.k,x.n,setEq+'(\''+x.k+'\')')).join('')+
    /* The free weights and the machines split further, because "I have
       dumbbells but no barbell" is the commonest thing a home gym says. */
    ((eq==='free'||eq==='machine')?(eqGroupBy(eq).eq.map(k=>chip(false,'· '+EQ_UK[k],setEq+'(\''+k+'\')')).join('')):'')+
    (EQ_UK[eq]?chip(true,EQ_UK[eq],setEq+'(\''+eq+'\')'):'')+'</div>';
  return h;
}
function exRowHTML(e,act,extra){
  /* The figure goes first, so a list scanned down the left edge is read by
     what each movement trains before it is read by its name. */
  return'<div class="lrow"><button class="grow exrow" style="text-align:left" onclick="'+act+'">'+
    exPic(e,36)+'<span class="exrowt">'+
    '<span class="nm sm">'+esc(exShown(e))+'</span>'+(e.custom?' <span class="tiny dim">· своя</span>':'')+
    '<div class="tiny dim">'+esc(musLine(e))+' · '+esc(eqLabel(e.eq))+'</div></span></button>'+(extra||'')+'</div>';
}
function exCount(shown,total){
  return'<p class="tiny dim" style="margin:8px 0"><span>Показано</span> <b class="num">'+shown+'</b> <span>із</span> <b class="num">'+total+'</b></p>';
}
function exSetM(k){window.__exm=k===window.__exm?'':k;window.__exn=0;render()}
function exSetEq(k){window.__exeq=k===window.__exeq?'':k;window.__exn=0;render()}
function exMore(){window.__exn=(window.__exn||0)+1;render()}
function viewExList(){
  const q=window.__exq||'', m=window.__exm||'', eq=window.__exeq||'';
  const list=exFilter(q,m,eq), cap=EX_PAGE*(1+(window.__exn||0)), shown=list.slice(0,cap);
  let h='<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<div class="spread" style="margin:12px 0"><h2 class="ptitle">Вправи</h2>'+
    '<button class="btn sm primary" onclick="newExSheet()">+ Своя</button></div>'+
    '<input type="text" id="exq" placeholder="Пошук" autocomplete="off">'+
    filterChips(m,eq,'exSetM','exSetEq');
  if(!list.length){
    /* Say which of the two narrowed it to nothing, and offer to undo that
       rather than only offering to invent a new movement: a filter the
       lifter forgot is lit is the likeliest reason an obvious lift is
       missing. */
    h+='<div class="empty" style="margin-top:18px"><p class="sm muted">Нічого не знайдено.</p>'+
      ((m||eq)?'<button class="btn sm block" style="margin-top:10px" onclick="exSetM(\'\');exSetEq(\'\')">Зняти фільтри</button>':'')+
      '<button class="btn sm primary" style="margin-top:10px" onclick="newExSheet({q:1})">+ Створити свою вправу</button></div>';
    return h;
  }
  h+=exCount(shown.length,list.length)+'<div class="card">'+
    shown.map(e=>exRowHTML(e,'go(\'ex\',{id:\''+esc(e.id)+'\'})',e.custom?
      '<button class="iconbtn del" aria-label="Видалити" data-id="'+esc(e.id)+'" onclick="delEx(this.dataset.id)">'+icon('trash',18)+'</button>':'')).join('')+'</div>';
  if(shown.length<list.length)h+='<button class="btn sm block" style="margin-top:10px" onclick="exMore()">Показати ще</button>';
  return h;
}

/* ============================================================
   Your own exercise: create and edit
   ============================================================ */
let NX=null;
/* o: {id} to edit one of your own, {cb} to hand the new id to whoever asked
   (the picker), {q:1} to start from what was typed in the picker's search. */
function newExSheet(o){
  o=o||{};
  const e=o.id?ST.customEx.find(x=>x.id===o.id):null;
  let name=e?e.name:'';
  if(!e&&o.q){const el=$('#pq')||$('#exq');if(el)name=cleanName(el.value)}
  NX={id:e?e.id:null,name:name,pri:e?(e.pri||[]).slice():[],sec:e?(e.sec||[]).slice():[],
      eq:e?e.eq:'barbell',t:e?e.t:'isolation',track:e?exTrack(e):'wr',cb:o.cb||null};
  sheet(nxHTML());
  nxPaint();
}
function nxHTML(){
  const chip=(g,k)=>'<button class="pill" data-g="'+g+'" data-k="'+k+'" onclick="nxTog(this)">'+mn(k)+'</button>';
  const keys=Object.keys(MUS);
  return'<div id="nxbox"><h3>'+(NX.id?'Змінити вправу':'Своя вправа')+'</h3>'+
    '<label class="field"><span>Назва</span><input type="text" id="nx_name" maxlength="'+EX_NAME_MAX+'" autocomplete="off"></label>'+
    /* What a set records decides the whole logger row and the plan slot, so
       it is asked first. */
    '<div class="field" style="margin-top:12px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px">Що записуєш</span>'+
      '<div class="seg nxtrack" role="group">'+NX_TRACKS.map(t=>'<button data-tr="'+t[0]+'" onclick="nxTrack(this)">'+t[1]+'</button>').join('')+'</div></div>'+
    '<div class="field" style="margin-top:12px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px" id="nx_prilab">Цільові мʼязи (до двох)</span>'+
      '<div class="row wrap tiny">'+keys.map(k=>chip('pri',k)).join('')+'</div></div>'+
    '<div class="field" style="margin-top:12px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px">Допоміжні мʼязи (до чотирьох, не обовʼязково)</span>'+
      '<div class="row wrap tiny">'+keys.map(k=>chip('sec',k)).join('')+'</div></div>'+
    '<label class="field" style="margin-top:12px"><span>Обладнання</span><select id="nx_eq">'+
      EX_EQ.map(v=>'<option value="'+v+'">'+esc(eqLabel(v))+'</option>').join('')+'</select></label>'+
    '<div class="field" style="margin-top:12px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px">Тип</span>'+
      '<div class="row wrap tiny"><button class="pill" data-t="compound" onclick="nxType(this)">Базова</button>'+
      '<button class="pill" data-t="isolation" onclick="nxType(this)">Ізоляція</button></div></div>'+
    '<p class="tiny dim" id="nx_neck" style="margin-top:10px" hidden>Для шиї застосунок завжди лишає запас щонайменше одне повторення.</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveNewEx()">'+(NX.id?'Зберегти':'Створити')+'</button></div>';
}
/* Chips and the name are updated where they stand: drawing the sheet again
   would put it back at the top and lose what was typed. */
function nxPaint(){
  const n=$('#nx_name'); if(n&&n.dataset.set!=='1'){n.value=NX.name;n.dataset.set='1'}
  const q=$('#nx_eq'); if(q&&q.dataset.set!=='1'){q.value=NX.eq;q.dataset.set='1'}
  Array.prototype.forEach.call(document.querySelectorAll('#nxbox [data-g]'),b=>{
    const on=NX[b.dataset.g].indexOf(b.dataset.k)>=0;
    b.classList.toggle('acc',on);b.setAttribute('aria-pressed',on?'true':'false');
  });
  Array.prototype.forEach.call(document.querySelectorAll('#nxbox [data-t]'),b=>b.classList.toggle('acc',b.dataset.t===NX.t));
  const w=$('#nx_neck'); if(w)w.hidden=NX.pri.indexOf('neck')<0;
  Array.prototype.forEach.call(document.querySelectorAll('#nxbox [data-tr]'),b=>b.setAttribute('aria-pressed',b.dataset.tr===NX.track?'true':'false'));
  const pl=$('#nx_prilab'); if(pl)pl.textContent=tr(NX.track==='dist'?'Цільові мʼязи (не обовʼязково)':'Цільові мʼязи (до двох)');
}
const NX_TRACKS=[['wr','Вага × повт.'],['reps','Повт.'],['time','Час'],['dist','Км і час']];
function nxTrack(el){nxSync();NX.track=el.dataset.tr;nxPaint()}
function nxSync(){
  const n=$('#nx_name'),q=$('#nx_eq');
  if(n)NX.name=n.value; if(q)NX.eq=q.value;
}
function nxTog(el){
  nxSync();
  const g=el.dataset.g,k=el.dataset.k,a=NX[g],i=a.indexOf(k);
  if(i>=0)a.splice(i,1);
  else if(g==='pri'){if(a.length>=2)a.shift();NX.sec=NX.sec.filter(x=>x!==k);a.push(k)}
  else{if(NX.pri.indexOf(k)>=0||a.length>=4)return;a.push(k)}
  nxPaint();
}
function nxType(el){nxSync();NX.t=el.dataset.t;nxPaint()}
function saveNewEx(){
  nxSync();
  const r=NX.id?updateCustomEx(NX.id,NX):addCustomEx(NX);
  if(r.err){
    if(r.err==='name')toast('Введи назву');
    else if(r.err==='muscle')toast('Обери цільовий мʼяз');
    else if(r.err==='dup')toast('Така вправа вже є: '+exShown(r.dup));
    else toast('Не вдалось зберегти вправу');
    return;
  }
  const cb=NX.cb, edited=!!NX.id, id=r.ex.id;
  NX=null;closeSheet();
  toast(edited?'Збережено':'Вправу створено');
  if(cb&&!edited)cb(id); else render();
}
/* A movement that sits in a program cannot be deleted from under it. */
function exInPlan(id){
  return ST.mesos.some(m=>m.days.some(d=>d.slots.some(s=>s.exId===id)));
}
function delEx(id){
  if(exInPlan(id)){toast('Спочатку прибери вправу з програми');return}
  confirmSheet('Видалити вправу?','Історія тренувань залишиться, але вправа зникне зі списку.','Видалити',function(){
    ST.customEx=ST.customEx.filter(e=>e.id!==id);
    if(ST.exNotes)delete ST.exNotes[id];
    const cur=NAV[NAV.length-1]; if(cur&&cur.screen==='ex'&&cur.params&&cur.params.id===id)NAV.pop();
    save();render();
  });
}

/* ============================================================
   Picker (the plan, the logger)
   ============================================================ */
function recentEx(n){
  const out=[],seen={};
  ST.sessions.slice().sort((a,b)=>a.date<b.date?1:-1).forEach(s=>(s.entries||[]).forEach(en=>{
    if(out.length>=n||seen[en.exId])return;
    seen[en.exId]=1;const x=exById(en.exId);if(x)out.push(x);
  }));
  return out;
}
/* Choosing an exercise is a search, so it uses the full-screen search — the
   same screen the food search uses. It was a sheet with a fixed head and an
   inner scroller, which did not jump, but two searches that look and behave
   differently are two things to keep right instead of one.
   screen-search.js holds the behaviour; only what is particular to
   exercises is here. */
searchDef('exercise',{
  title:'Вибрати вправу',
  placeholder:'Пошук',
  head:function(){return'<div id="pchips">'+filterChips(window.__pickm||'',window.__pickeq||'','pickSetM','pickSetEq')+'</div>'},
  body:function(q){return pickBody(q)}
});
function pickExercise(cb){
  window.__pick=cb;window.__pickm='';window.__pickeq='';window.__pickn=0;
  openSearch('exercise');
}
/* Picked: leave the search first, so whatever the caller opens next opens
   over the screen it came from and not over the search. */
function pickTake(id){
  const cb=window.__pick;
  closeSearch();
  if(typeof cb==='function')cb(id);
}
function pickSetM(k){window.__pickm=k===window.__pickm?'':k;window.__pickn=0;fillPick()}
function pickSetEq(k){window.__pickeq=k===window.__pickeq?'':k;window.__pickn=0;fillPick()}
function pickMore(){window.__pickn=(window.__pickn||0)+1;fillPick()}
function pickRow(e){return exRowHTML(e,'pickTake(\''+esc(e.id)+'\')')}
function pickBody(q){
  const m=window.__pickm||'', eq=window.__pickeq||'';
  const list=exFilter(q||'',m,eq), cap=EX_PAGE*(1+(window.__pickn||0)), shown=list.slice(0,cap);
  let h='<button class="btn sm block ghost" style="margin:6px 0 4px" onclick="newExSheet({cb:window.__pick,q:1})">+ Створити свою вправу</button>';
  if(!String(q||'').trim()&&!m&&!eq){
    const rec=recentEx(8);
    if(rec.length)h+='<div class="sectitle">Останні</div><div>'+rec.map(pickRow).join('')+'</div>'+
      '<div class="sectitle">Усі вправи</div>';
  }
  if(!list.length)h+='<p class="muted sm" style="margin-top:10px">Нічого не знайдено.</p>';
  else h+=exCount(shown.length,list.length)+'<div>'+shown.map(pickRow).join('')+'</div>'+
    (shown.length<list.length?'<button class="btn sm block" style="margin-top:8px" onclick="pickMore()">Показати ще</button>':'');
  return h;
}
/* A filter or "show more" redraws the list and the chips in place. The field
   is never touched: redrawing it is how a search loses what is being typed
   and where the cursor was. */
function fillPick(){
  const pl=$('#slocal'), pc=$('#pchips');
  if(pc)pc.innerHTML=tr(filterChips(window.__pickm||'',window.__pickeq||'','pickSetM','pickSetEq'));
  if(pl){pl.innerHTML=tr(pickBody(searchNow()));if(pl.parentNode)pl.parentNode.scrollTop=0}
}
function filterPick(){fillPick()}
