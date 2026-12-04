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
let EXMETRIC='e1rm', EXPER='week', EXTECH={};
const EXM={e1rm:'Орієнтовний 1ПМ',w:'Найбільша вага',reps:'Повторення',vol:'Обʼєм',stim:'Стимулюючі повтори'};
const EXKEY={e1rm:'e1rm',w:'top',reps:'reps',vol:'vol',stim:'stim'};
const EXPERS={session:'Сесії',week:'Тижні',month:'Місяці'};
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
/* The same rows as numbers, newest first, empty periods left out. */
function exTable(rows){
  const f=rows.filter(r=>r.sets>0).reverse().slice(0,12);
  if(!f.length)return'';
  const g='display:grid;grid-template-columns:1.25fr .6fr .7fr .8fr 1fr .7fr;gap:6px;align-items:baseline';
  let h='<div class="tiny dim" style="'+g+';padding-bottom:6px;border-bottom:1px solid var(--line)"><span>Період</span><span>Сети</span>'+
    '<span>Повт.</span><span>Макс</span><span>Обʼєм</span><span>Стим.</span></div>';
  f.forEach(r=>{
    h+='<div class="sm" style="'+g+';padding:8px 0;border-bottom:1px solid var(--line)"><span>'+esc(r.label)+
      '<span class="tiny dim"> '+esc(String(r.y).slice(-2))+'</span></span>'+
      '<span class="num">'+r.sets+'</span><span class="num">'+r.reps+'</span>'+
      '<span class="num">'+(r.top?Math.round(r.top*10)/10:'—')+'</span>'+
      '<span class="num">'+(r.vol?Math.round(r.vol):'—')+'</span><span class="num">'+r.stim+'</span></div>';
  });
  return h+'<p class="tiny dim" style="margin-top:8px">Сети без RIR у це число не входять.</p>'+
    '<p class="tiny dim" style="margin-top:4px">Макс і обʼєм — у кг. Обʼєм — вага × повторення.</p>';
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
function exNum(i,t){
  return'<div style="display:flex;gap:10px;align-items:flex-start;margin:7px 0"><span class="num tiny dim" style="min-width:20px;padding-top:2px">'+i+'.</span>'+
    '<span class="sm">'+esc(t)+'</span></div>';
}
function exBullet(t){
  return'<div style="display:flex;gap:10px;align-items:flex-start;margin:7px 0"><span class="tiny dim" style="min-width:20px;padding-top:2px">–</span>'+
    '<span class="sm">'+esc(t)+'</span></div>';
}
function exTechHTML(d){
  let h='<div class="card" style="margin-top:10px">';
  if(d.setup.length)h+='<div class="sectitle">Підготовка</div>'+d.setup.map((t,i)=>exNum(i+1,t)).join('');
  if(d.steps.length)h+='<div class="sectitle"'+(d.setup.length?' style="margin-top:14px"':'')+'>Виконання</div>'+d.steps.map((t,i)=>exNum(i+1,t)).join('');
  if(d.mistakes.length)h+='<div class="sectitle">Типові помилки</div>'+d.mistakes.map(exBullet).join('');
  if(d.safety)h+='<p class="tiny muted" style="margin-top:14px">'+esc(d.safety)+'</p>';
  return h+'</div>';
}
function viewEx(p){
  const ex=exById(p.id); if(!ex)return'<p>Вправу не знайдено</p>';
  const id=ex.id, P=prs(id), rows=exRows(id);
  const d=exDetail(id,LANGUAGE()==='en'?'en':'uk');
  const sub=LANGUAGE()==='uk'&&exTitle(ex)!==ex.name?'<p class="tiny dim" style="margin-top:2px">'+esc(ex.name)+'</p>':'';

  let h='<button class="backlink" onclick="back()">‹ Назад</button>';
  h+='<h2 style="font-size:28px;margin:12px 0 4px">'+esc(exShown(ex))+'</h2>'+sub;
  /* The movement itself, where there is a verified picture of it. The two
     frames are its start and its finish; nothing is drawn at all when the
     movement has no match, because a wrong picture teaches a wrong lift. */
  const fr=typeof exFrames==='function'?exFrames(ex.id):null;
  const mk=u=>'<i style="-webkit-mask-image:url('+esc(u)+');mask-image:url('+esc(u)+')"></i>';
  if(fr&&fr.art)h+='<div class="exframe art" style="margin-top:12px" role="img" aria-label="'+esc(exShown(ex))+'">'+mk(fr[0])+mk(fr[1])+'</div>';
  else if(fr)h+='<div class="exframe" style="margin-top:12px">'+
    '<img src="'+esc(fr[0])+'" alt="" loading="lazy" decoding="async" onerror="this.parentNode.remove()">'+
    '<img src="'+esc(fr[1])+'" alt="" loading="lazy" decoding="async">'+
    '</div>';
  if(fr)h+=(fr.art?'<p class="excredit">'+esc(tr('Ілюстрація'))+': <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic</a>, CC BY-SA 4.0</p>':'');

  /* The names, and the same thing drawn: full strength for what the movement
     is for, a little under half for what it also uses. */
  h+='<div class="card exbody" style="margin-top:12px">'+bodyMap(bodyForEx(ex),{sex:SEX&&SEX()})+
     '<div class="exmus"><div><span class="tiny dim"><i class="lgdot p"></i>'+esc(tr('Цільові'))+'</span><b class="sm">'+esc(musLine(ex))+'</b></div>'+
     (ex.sec&&ex.sec.length?'<div><span class="tiny dim"><i class="lgdot s"></i>'+esc(tr('Допоміжні'))+'</span><b class="sm">'+esc(ex.sec.map(mn).join(', '))+'</b></div>':'')+
     '</div></div>';
  h+='<p class="tiny muted" style="margin-top:4px">'+esc(eqLabel(ex.eq))+' · '+(ex.t==='compound'?'Базова':'Ізоляція')+(ex.custom?' · своя':'')+'</p>';
  h+=exLenNote(ex);

  /* description, with the technique one tap behind it */
  if(d){
    h+='<p class="sm" style="margin-top:12px">'+esc(d.desc)+'</p>';
    h+='<button class="btn sm block" style="margin-top:12px" aria-expanded="'+(EXTECH[id]?'true':'false')+'" onclick="exTech(this)" data-id="'+esc(id)+'">'+
      (EXTECH[id]?'Сховати техніку':'Техніка виконання')+'</button>';
    if(EXTECH[id])h+=exTechHTML(d);
  }else if(ex.custom){
    h+='<p class="tiny dim" style="margin-top:12px">Власна вправа: опису немає. Свої нотатки — нижче.</p>';
  }

  /* progression */
  h+='<div class="sectitle">Прогресія</div><div class="card" style="margin-top:8px">'+
    '<div class="row wrap tiny" style="margin-bottom:8px">'+
      Object.keys(EXPERS).map(k=>'<button class="pill '+(EXPER===k?'acc':'')+'" onclick="EXPER=\''+k+'\';render()">'+EXPERS[k]+'</button>').join('')+'</div>'+
    '<div class="row wrap tiny" style="margin-bottom:8px">'+
      Object.keys(EXM).map(k=>'<button class="pill '+(EXMETRIC===k?'acc':'')+'" onclick="EXMETRIC=\''+k+'\';render()">'+EXM[k]+'</button>').join('')+'</div>'+
    '<div class="chartbox">'+exChart(rows)+'</div></div>';
  const tb=exTable(rows);
  if(tb)h+='<div class="card" style="margin-top:10px">'+tb+'</div>';

  h+='<div class="sectitle">Рекорди</div><div class="card">'+
     prRow('Найбільша вага',P.hw?P.hw+' кг':'—',P.hwD)+
     prRow('Найкращий 1ПМ',P.b1?P.b1.toFixed(1)+' кг':'—',P.b1D)+
     prRow('Найкращий сет',P.bsv?P.bsvS:'—','')+
     prRow('Найбільший обʼєм за сесію',P.bses?Math.round(P.bses)+' кг':'—',P.bsesD)+'</div>';

  const reps=Object.keys(P.byReps).map(Number).sort((a,b)=>a-b);
  if(reps.length){
    h+='<div class="sectitle">Рекорд на кількість повторів</div><div class="card">'+
      reps.map(r=>'<div class="lrow"><span class="grow num sm">'+r+' повт.</span><b class="num sm">'+P.byReps[r]+' кг</b></div>').join('')+'</div>';
  }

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
function prRow(l,v,d){
  return'<div class="lrow"><span class="grow sm">'+l+'</span><div style="text-align:right"><b class="num sm" style="color:var(--signal)">'+v+'</b>'+
    (d?'<div class="tiny dim">'+fmtD(d)+'</div>':'')+'</div></div>';
}
function exTech(el){const id=el.dataset.id;EXTECH[id]=!EXTECH[id];render()}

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
      eq:e?e.eq:'barbell',t:e?e.t:'isolation',cb:o.cb||null};
  sheet(nxHTML());
  nxPaint();
}
function nxHTML(){
  const chip=(g,k)=>'<button class="pill" data-g="'+g+'" data-k="'+k+'" onclick="nxTog(this)">'+mn(k)+'</button>';
  const keys=Object.keys(MUS);
  return'<div id="nxbox"><h3>'+(NX.id?'Змінити вправу':'Своя вправа')+'</h3>'+
    '<label class="field"><span>Назва</span><input type="text" id="nx_name" maxlength="'+EX_NAME_MAX+'" autocomplete="off"></label>'+
    '<div class="field" style="margin-top:12px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px">Цільові мʼязи (до двох)</span>'+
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
}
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
function pickExercise(cb){
  window.__pick=cb;window.__pickm='';window.__pickeq='';window.__pickn=0;
  sheet('<div class="sfhead"><h3>Вибрати вправу</h3><input type="search" id="pq" placeholder="Пошук" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" oninput="window.__pickn=0;fillPick()">'+
    /* A plain block: filterChips() brings its own rows, and a flex container
       here would lay those rows out side by side instead of stacked. */
    '<div id="pchips"></div></div><div id="plist" class="sfscroll"></div>');
  fillPick();
}
function pickSetM(k){window.__pickm=k===window.__pickm?'':k;window.__pickn=0;fillPick()}
function pickSetEq(k){window.__pickeq=k===window.__pickeq?'':k;window.__pickn=0;fillPick()}
function pickMore(){window.__pickn=(window.__pickn||0)+1;fillPick()}
function pickRow(e){return exRowHTML(e,'window.__pick(\''+esc(e.id)+'\')')}
function fillPick(){
  const qe=$('#pq'),pl=$('#plist'),pc=$('#pchips'); if(!pl||!pc)return;
  const q=qe?qe.value:'', m=window.__pickm||'', eq=window.__pickeq||'';
  const list=exFilter(q,m,eq), cap=EX_PAGE*(1+(window.__pickn||0)), shown=list.slice(0,cap);
  let h='<button class="btn sm block ghost" style="margin:6px 0 4px" onclick="newExSheet({cb:window.__pick,q:1})">+ Створити свою вправу</button>';
  if(!q.trim()&&!m&&!eq){
    const rec=recentEx(8);
    if(rec.length)h+='<div class="sectitle">Останні</div><div>'+rec.map(pickRow).join('')+'</div>'+
      '<div class="sectitle">Усі вправи</div>';
  }
  if(!list.length)h+='<p class="muted sm" style="margin-top:10px">Нічого не знайдено.</p>';
  else h+=exCount(shown.length,list.length)+'<div>'+shown.map(pickRow).join('')+'</div>'+
    (shown.length<list.length?'<button class="btn sm block" style="margin-top:8px" onclick="pickMore()">Показати ще</button>':'');
  pc.innerHTML=tr(filterChips(m,eq,'pickSetM','pickSetEq'));
  pl.innerHTML=tr(h);
  pl.scrollTop=0;
}
function filterPick(){fillPick()}
