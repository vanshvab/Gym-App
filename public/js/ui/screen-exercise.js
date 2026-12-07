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
  const fmt=v=>EXMETRIC==='vol'?fmtNum(Math.round(v)):fmtNum(Math.round(v*10)/10);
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
    h+='<div class="extr"><span>'+esc(r.label)+(EXPER==='session'?'':'<i> '+esc(String(r.y))+'</i>')+'</span>'+
      '<span class="num">'+r.sets+'</span><span class="num">'+r.reps+'</span>'+
      '<span class="num">'+(r.top?fmtNum(Math.round(r.top*10)/10):'—')+'</span>'+
      '<span class="num">'+(r.vol?fmtNum(Math.round(r.vol)):'—')+'</span></div>';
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
  /* The English name under the Ukrainian one, the way gyms say it — a name in
     another language, marked as such (lang, translate="no"), not interface. */
  const sub=LANGUAGE()==='uk'&&exTitle(ex)!==ex.name?'<p class="tiny dim" lang="en" translate="no" style="margin-top:2px">'+esc(ex.name)+'</p>':'';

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
    '<textarea id="exnote" aria-label="'+esc(t('a11y.exNote'))+'" data-id="'+esc(id)+'" maxlength="2000" rows="4" placeholder="Налаштування тренажера, хват, що відчуваєш, на що зважати наступного разу" '+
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
        (x.warm?'<span class="dim">W </span>':'')+fmtNum(x.w)+'×'+x.reps+(x.fail?' <span class="dim">до відмови</span>':(x.rir!==''&&x.rir!=null?' <span class="dim">@'+(x.rir>=5?'5+':x.rir)+'</span>':''))
      ).join(' · ')+'</div></div>';
  });

  /* Every movement can be changed: one's own in place, a built-in by the
     lifter's own correction kept beside the catalogue. Only one's own can go. */
  h+='<div class="row" style="margin-top:14px"><button class="btn grow" id="exedit" onclick="newExSheet({id:this.dataset.id})" data-id="'+esc(id)+'">'+esc(t('exform.editEx'))+'</button>'+
    (ex.custom?'<button class="btn sm danger grow" onclick="delEx(this.dataset.id)" data-id="'+esc(id)+'">Видалити</button>':'')+'</div>';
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
  const nn=$('#nx_name'); if(nn&&NX&&nn.value!==NX.name)nn.value=NX.name;
  const no=$('#nx_note'); if(no&&NX&&no.value!==(NX.note||''))no.value=NX.note||'';
  if(NX)nxSaveBtn();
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
/* Filters: two buttons under the search — muscles and equipment — each saying
   what it is set to. A tap opens a short sheet (no typing in it, so a sheet is
   the right container): a grid of groups, each with a picture of what it is —
   a small body with that muscle lit, the equipment drawn — and, for a group
   with parts, a row of chips under it for the part. Choosing "All", a group
   with no parts, or a part closes it; the list behind has already changed.

   A part is stored as '=key' so it is exactly that muscle or that equipment:
   'back' alone is the group (back, traps, erectors) and 'machine' alone is the
   group (machine, cable, Smith), which is why the part could never be reached
   by its bare key (exMatchMus / exMatchEq read the '=').

   ctx 'ex' is the exercise list (state in window.__exm/__exeq, redrawn by
   render), ctx 'pick' the picker (window.__pickm/__pickeq, fillPick).       */
const FLT={ex:{m:'__exm',eq:'__exeq',n:'__exn',draw:()=>render(),q:()=>window.__exq||''},
           pick:{m:'__pickm',eq:'__pickeq',n:'__pickn',draw:()=>fillPick(),q:()=>searchNow()}};
let FLTOPEN=null;   // {ctx, kind:'m'|'eq'} while the filter sheet is open
const fltPlain=v=>String(v||'').replace(/^=/,'');
/* The muscle's name as a filter part. "Back" is already the group's name, so
   the muscle under it says which part of the back it is. */
const fltMusName=k=>k==='back'?t('exflt.backSub'):tr(mn(k));
/* On a filter button there is room for a word, not for "Lats & upper back". */
const fltMusShort=k=>k==='back'?t('exflt.backShort'):tr(mn(k));
function fltLabel(kind,v){
  if(kind==='m'){
    if(!v)return tr('Усі мʼязи');
    const g=v.charAt(0)==='='?null:musGroupBy(v); return g?tr(g.n):fltMusShort(fltPlain(v));
  }
  if(!v)return tr('Усе обладнання');
  const g=v.charAt(0)==='='?null:eqGroupBy(v); return g?tr(g.n):eqLabel(fltPlain(v));
}
function filterBar(ctx){
  const c=FLT[ctx], m=window[c.m]||'', eq=window[c.eq]||'';
  const btn=(kind,v)=>'<button type="button" class="flt'+(v?' on':'')+'" aria-haspopup="dialog" onclick="fltOpen(\''+ctx+'\',\''+kind+'\')">'+
    '<span>'+esc(fltLabel(kind,v))+'</span>'+icon('down',14)+'</button>';
  return'<div class="fltbar">'+btn('m',m)+btn('eq',eq)+'</div>';
}
/* The sheet opens on the groups, or on the parts of the group that is set, so
   a lifter who chose "Lats" sees it chosen among its neighbours. */
function fltOpen(ctx,kind){
  const c=FLT[ctx], cur=window[kind==='m'?c.m:c.eq]||'', g=fltGroupOf(kind,cur);
  FLTOPEN={ctx,kind,g:g&&fltParts(kind,g).length>1?g.k:null};
  fltSheet();
}
/* The group a stored value belongs to — the value is the group's key, a part
   of it, or empty. */
function fltGroupOf(kind,v){
  const k=fltPlain(v); if(!k)return null;
  if(kind==='m')return(v.charAt(0)==='='?null:musGroupBy(v))||musGroup(k);
  return(v.charAt(0)==='='?null:eqGroupBy(v))||EQ_GROUPS.filter(g=>g.eq.indexOf(k)>=0)[0]||null;
}
const fltParts=(kind,g)=>kind==='m'?g.mus:g.eq;
const fltGroups=kind=>kind==='m'?MUS_GROUPS:EQ_GROUPS;
function fltSet(v){
  const o=FLTOPEN; if(!o)return;
  const c=FLT[o.ctx]; window[o.kind==='m'?c.m:c.eq]=v; window[c.n]=0; c.draw();
}
function fltDone(){FLTOPEN=null;closeSheet()}
/* A group tile. One with parts sets the group and shows its parts in the same
   sheet (never a sheet on a sheet); "All" and a group with no parts answer
   the question and close it. */
function fltTile(v){
  const o=FLTOPEN; if(!o)return;
  fltSet(v);
  const g=v?fltGroups(o.kind).filter(x=>x.k===v)[0]:null;
  if(g&&fltParts(o.kind,g).length>1){o.g=g.k;fltSheet()} else fltDone();
}
/* A part tile, or "All" of the group: the last step, so it closes. */
function fltPart(v){fltSet(v);fltDone()}
/* Back to the groups; what is set stays set. */
function fltBack(){const o=FLTOPEN;if(!o)return;o.g=null;fltSheet()}
/* The picture of a tile: the body with these muscles lit, or the equipment
   drawn in the same three tones. */
const fltPic=(kind,keys,art,near)=>kind==='m'?(near?musFigureNear(keys):musFigure(keys)):eqArt(art);
function fltSheet(){
  const o=FLTOPEN; if(!o)return;
  const kind=o.kind, c=FLT[o.ctx], cur=window[kind==='m'?c.m:c.eq]||'', cg=fltGroupOf(kind,cur);
  const tile=(fn,v,label,pic,on)=>'<button type="button" class="flttile'+(on?' on':'')+'" aria-pressed="'+!!on+'" onclick="'+fn+'(\''+v+'\')">'+
    '<span class="fltfig">'+pic+'</span><span class="fltcap">'+esc(label)+'</span></button>';
  const cols=kind==='m'?'c4':'c3';
  const g=o.g?fltGroups(kind).filter(x=>x.k===o.g)[0]:null;
  let head, grid;
  if(g){
    head='<div class="flthead"><button type="button" class="iconbtn plain" onclick="fltBack()" aria-label="'+
      esc(t(kind==='m'?'exflt.muscles':'exflt.equipment'))+'">'+icon('back',22)+'</button><h3>'+esc(tr(g.n))+'</h3></div>';
    grid=tile('fltPart',g.k,t('exflt.all'),fltPic(kind,g.mus||[],g.k,1),cur===g.k)+
      fltParts(kind,g).map(k=>tile('fltPart','='+k,kind==='m'?fltMusName(k):eqLabel(k),fltPic(kind,[k],k,1),cur==='='+k)).join('');
  }else{
    head='<h3>'+esc(t(kind==='m'?'exflt.muscles':'exflt.equipment'))+'</h3>';
    grid=tile('fltTile','',t('exflt.all'),fltPic(kind,Object.keys(MUS),'all'),!cur)+
      fltGroups(kind).map(x=>tile('fltTile',x.k,tr(x.n),fltPic(kind,x.mus||[],x.k),!!cg&&cg.k===x.k)).join('');
  }
  const n=exFilter(c.q(),window[c.m]||'',window[c.eq]||'').length;
  sheet(head+uiStack('<div class="fltgrid '+cols+(g?' fltparts':'')+'">'+grid+'</div>',
    uiBtn(t('exflt.show',{n:n}),'fltDone()','primary')));
}
function exRowHTML(e,act){
  /* The picture goes first, so a list scanned down the left edge is read by
     what each movement trains before it is read by its name. Changing or
     deleting one of your own is on its card. */
  return uiRow({pic:exPic(e,36),raw:true,label:esc(exShown(e)),
    sub:esc(tr(musLine(e)))+' · '+esc(tr(eqLabel(e.eq)))+(e.custom?' · '+esc(tr('своя')):''),chev:true,onclick:act});
}
/* The rows of a list of movements. With nothing typed they read alphabetically
   (exFilter sorts them), and a letter heading says where in the alphabet you
   are; with a query they are in the order of the match, which no letter
   describes, so they stay one list. `found` is how many matched when the list
   is narrowed, 0 when it is not. */
function exLetter(e){const c=String(exShown(e)).trim().charAt(0).toUpperCase();return/\p{L}/u.test(c)?c:'#'}
function exListHTML(shown,q,rowFn,found,clearJs){
  /* "Found · N" and, when a filter is on, the way to switch them all off
     without opening either sheet. */
  const head=found?'<div class="fltfound"><span class="k-sec">'+esc(tr('Знайдено'))+' · '+found+'</span>'+
    (clearJs?'<button type="button" class="fltclear" onclick="'+clearJs+'">'+esc(t('exflt.clear'))+'</button>':'')+'</div>':'';
  if(String(q||'').trim())return head+uiList(shown.map(rowFn));
  const groups=[];
  shown.forEach(e=>{const l=exLetter(e),g=groups[groups.length-1];
    if(g&&g.l===l)g.rows.push(rowFn(e)); else groups.push({l:l,rows:[rowFn(e)]})});
  return head+groups.map(g=>uiStack(uiList(g.rows,g.l))).join('');
}
function exMore(){window.__exn=(window.__exn||0)+1;render()}
function viewExList(){
  const q=window.__exq||'', m=window.__exm||'', eq=window.__exeq||'';
  const list=exFilter(q,m,eq), cap=EX_PAGE*(1+(window.__exn||0)), shown=list.slice(0,cap);
  const top=uiStack('<input type="text" id="exq" aria-label="'+esc(t('a11y.exSearch'))+'" placeholder="'+esc(tr('Пошук'))+'" autocomplete="off">',filterBar('ex'));
  let body;
  if(!list.length){
    /* Say which of the two narrowed it to nothing, and offer to undo that
       rather than only offering to invent a new movement: a filter the
       lifter forgot is lit is the likeliest reason an obvious lift is
       missing. */
    body=top+uiStack('<p class="sm muted">'+esc(tr('Нічого не знайдено.'))+'</p>',
      (m||eq)?uiBtn('Зняти фільтри',"window.__exm='';window.__exeq='';render()"):'',
      uiBtn('+ Створити свою вправу','newExSheet({q:1})','primary'));
  }else{
    body=top+exListHTML(shown,q,e=>exRowHTML(e,"go('ex',{id:'"+esc(e.id)+"'})"),(q.trim()||m||eq)?list.length:0,(m||eq)?"window.__exm='';window.__exeq='';window.__exn=0;render()":'')+
      (shown.length<list.length?uiBtn('Показати ще','exMore()'):'');
  }
  /* Making your own is the quiet thing here, not the loudest: a plus in the
     corner, named for a screen reader. */
  return uiScreen({title:'Вправи',right:'<button type="button" class="iconbtn plain" onclick="newExSheet()" aria-label="'+esc(t('exflt.new'))+'">'+icon('plus',22)+'</button>',body:body});
}

/* ============================================================
   Your own exercise: create and edit
   ============================================================ */
let NX=null, NX0='';
/* One form for making a movement and for changing one — your own or a
   built-in — on the kit: a screen header with Back, the name, then every
   choice laid out as chips on the same screen (what a set records, with a
   line saying what the logger will ask for; type; equipment; target and
   assisting muscles), the note, and Save on the bottom bar once something
   has changed. Nothing is filled in for the lifter: a new movement starts
   with no equipment, no type and no kind, and cannot be saved until each is
   chosen — a default nobody chose is a wrong answer nobody notices.

   o: {id} a movement to change (own: edited in place; built-in: the change
   is kept beside the catalogue, see exOvEdit), {cb} to hand a new id to
   whoever asked (the picker), {q:1} to start from the picker's search text. */
const NX_TRACKS=['wr','reps','time','dist','dur'];
function nxTrackName(k){return{wr:t('exform.track_wr'),reps:t('exform.track_reps'),time:t('exform.track_time'),dist:t('exform.track_dist'),dur:t('exform.track_dur')}[k]||''}
function nxTrackHint(k){return{wr:t('exform.hint_wr'),reps:t('exform.hint_reps'),time:t('exform.hint_time'),dist:t('exform.hint_dist'),dur:t('exform.hint_dur')}[k]||''}
const nxSnap=()=>JSON.stringify([NX.name.trim(),NX.track,NX.pri,NX.sec,NX.eq,NX.t,(NX.note||'').trim()]);
function newExSheet(o){
  o=o||{};
  const e=o.id?exById(o.id):null, cat=!!(e&&!e.custom);
  let name=e?exShown(e):'';
  if(!e&&o.q){const el=$('#sq')||$('#exq');if(el)name=cleanName(el.value)}
  NX={id:e?e.id:null,cat,name,pri:e?(e.pri||[]).slice():[],sec:e?(e.sec||[]).slice():[],
      eq:e?e.eq:null,t:e?e.t:null,track:e?exTrack(e):null,note:(e&&ST.exNotes&&ST.exNotes[e.id]&&ST.exNotes[e.id].t)||'',
      locked:!!(e&&exHasHistory(e.id)),cb:o.cb||null,showSec:!!(e&&(e.sec||[]).length)};
  NX0=e?nxSnap():'';
  if(SHEET)closeSheet();
  go('newEx');
}
function nxReady(){
  return !!NX&&!!NX.name.trim()&&!!NX.track&&!!NX.eq&&!!NX.t&&(NX.pri.length>0||!trackVolume(NX.track))&&nxSnap()!==NX0;
}
function viewNewEx(){
  if(!NX)return uiScreen({title:'',body:''});
  const chips=(items,cur,fn,id)=>'<div id="'+id+'">'+uiChips(items,cur,fn)+'</div>';
  const sec=(title,body,note)=>'<div class="k-stack"><div class="k-sec">'+esc(title)+'</div>'+body+(note?'<p class="tiny dim">'+esc(note)+'</p>':'')+'</div>';
  /* One wrapping row in body order (chest, back, shoulders, arms, legs, core,
     neck): group captions only repeated the names, "Chest / Chest". */
  const musChips=(g)=>uiChips([].concat.apply([],MUS_GROUPS.map(G=>G.mus))
    .filter(k=>g==='pri'||NX.pri.indexOf(k)<0).map(k=>[k,mn(k)]),NX[g],g==='pri'?'nxPri':'nxSec');
  const body=uiStack(
    uiField({id:'nx_name',label:t('exform.name'),value:'',place:t('exform.namePlace'),oninput:'nxName(this.value)'}),
    sec(t('exform.track'),NX.locked?
        '<p class="sm" id="nx_track">'+esc(nxTrackName(NX.track))+'</p>':
        chips(NX_TRACKS.map(k=>[k,nxTrackName(k)]),NX.track,'nxTrack','nx_track'),
      NX.locked?t('exform.trackLocked'):NX.track?nxTrackHint(NX.track):t('exform.trackPick')),
    sec(t('exform.type'),chips([['compound',t('exform.type_compound')],['isolation',t('exform.type_isolation')]],NX.t,'nxType','nx_type'),NX.t==='compound'?t('exform.typeHint_compound'):NX.t==='isolation'?t('exform.typeHint_isolation'):''),
    sec(t('exform.eq'),chips(EX_EQ.map(k=>[k,eqLabel(k)]),NX.eq,'nxEq','nx_eq')),
    sec(trackVolume(NX.track||'wr')?t('exform.pri'):t('exform.priOpt'),'<div id="nx_pri" class="k-stack">'+musChips('pri')+'</div>',t('exform.priHint')),
    NX.showSec?sec(t('exform.sec'),'<div id="nx_sec" class="k-stack">'+musChips('sec')+'</div>',t('exform.secHint')):
      uiRow({label:t('exform.secAdd'),onclick:'nxShowSec()',chev:true,raw:false}),
    (NX.pri.indexOf('neck')>=0?'<p class="tiny dim">'+esc(tr('Для шиї застосунок завжди лишає запас щонайменше одне повторення.'))+'</p>':''),
    uiField({id:'nx_note',label:t('exform.note'),value:'',place:t('exform.notePlace'),oninput:'nxNote(this.value)'}),
    (NX.cat&&exOvActive(NX.id)?uiBtn(t('exform.reset'),'nxReset()','ghost'):'')
  );
  return uiScreen({title:NX.id?t('exform.editTitle'):t('exform.newTitle'),body:body,
    bar:uiBtn(NX.id?'Зберегти':'Створити','saveNewEx()','primary',' id="nx_save"')});
}
/* Save sits on the bottom bar and shows only once the form is complete and
   different. Typing toggles it without a redraw, so the field keeps focus. */
function nxSaveBtn(){const b=$('#nx_save'),bar=b&&b.closest('.k-bar');if(bar)bar.hidden=!nxReady()}
function nxName(v){NX.name=v;nxSaveBtn()}
function nxNote(v){NX.note=v;nxSaveBtn()}
function nxRedraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
function nxTrack(v){if(NX.locked)return;NX.track=v;nxRedraw()}
function nxType(v){NX.t=v;nxRedraw()}
function nxEq(v){NX.eq=v;nxRedraw()}
function nxShowSec(){NX.showSec=true;nxRedraw()}
/* Target muscles: up to two, a third replaces the oldest. Assisting: up to
   four, never one that is already a target. */
function nxPri(k){nxMusTog('pri',k)}
function nxSec(k){nxMusTog('sec',k)}
function nxMusTog(g,k){
  const a=NX[g],i=a.indexOf(k);
  if(i>=0)a.splice(i,1);
  else if(g==='pri'){if(a.length>=2)a.shift();NX.sec=NX.sec.filter(x=>x!==k);a.push(k)}
  else{if(NX.pri.indexOf(k)>=0)return;if(a.length>=4){toast(tr('Не більше чотирьох'));return}a.push(k)}
  nxRedraw();
}
function nxReset(){
  const id=NX.id;
  confirmSheet(t('exform.resetQ'),t('exform.resetBody'),t('exform.reset'),function(){
    exOvReset(id);NX=null;
    while(NAV.length&&NAV[NAV.length-1].screen==='newEx')NAV.pop();
    render();
  });
}
function saveNewEx(){
  if(!nxReady())return;
  const r=NX.cat?exOvEdit(NX.id,NX):NX.id?updateCustomEx(NX.id,NX):addCustomEx(NX);
  if(r.err){
    if(r.err==='name')toast('Введи назву');
    else if(r.err==='muscle')toast('Обери цільовий мʼяз');
    else if(r.err==='track')toast(t('exform.trackLocked'));
    else if(r.err==='dup')toast('Така вправа вже є: '+exShown(r.dup));
    else toast('Не вдалось зберегти вправу');
    return;
  }
  const cb=NX.cb, edited=!!NX.id, id=r.ex.id, note=(NX.note||'').trim();
  if(note!==((ST.exNotes&&ST.exNotes[id]&&ST.exNotes[id].t)||''))exNoteSave(id,note);
  NX=null;
  /* Leave the form (and any choice screen above it) before handing the new
     movement on, so the caller acts on the screen it came from. */
  while(NAV.length&&/^newEx/.test(NAV[NAV.length-1].screen))NAV.pop();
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
    dropRec('ex',id);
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
  head:function(){return'<div id="pchips">'+filterBar('pick')+'</div>'},
  body:function(q){return pickBody(q)}
});
function pickExercise(cb){
  window.__pick=cb;window.__pickm='';window.__pickeq='';window.__pickn=0;FLTOPEN=null;
  openSearch('exercise');
}
/* Picked: leave the search first, so whatever the caller opens next opens
   over the screen it came from and not over the search. */
function pickTake(id){
  const cb=window.__pick;
  closeSearch();
  if(typeof cb==='function')cb(id);
}
function pickMore(){window.__pickn=(window.__pickn||0)+1;fillPick()}
function pickRow(e){return exRowHTML(e,'pickTake(\''+esc(e.id)+'\')')}
function pickBody(q){
  const m=window.__pickm||'', eq=window.__pickeq||'';
  const list=exFilter(q||'',m,eq), cap=EX_PAGE*(1+(window.__pickn||0)), shown=list.slice(0,cap);
  const narrowed=!!(String(q||'').trim()||m||eq);
  const parts=[
    /* Made here, it goes back through pickTake, so the search closes first. */
    uiBtn('+ Створити свою вправу','newExSheet({cb:pickTake,q:1})')
  ];
  if(!narrowed){const rec=recentEx(8);if(rec.length)parts.push(uiList(rec.map(pickRow),'Останні'))}
  if(!list.length)parts.push('<p class="muted sm">'+esc(tr('Нічого не знайдено.'))+'</p>');
  else parts.push(exListHTML(shown,q,pickRow,narrowed?list.length:0,(m||eq)?"window.__pickm='';window.__pickeq='';window.__pickn=0;fillPick()":''));
  if(shown.length<list.length)parts.push(uiBtn('Показати ще','pickMore()'));
  return'<div class="k-body">'+parts.join('')+'</div>';
}
/* A filter or "show more" redraws the list and the chips in place. The field
   is never touched: redrawing it is how a search loses what is being typed
   and where the cursor was. */
function fillPick(){
  const pl=$('#slocal'), pc=$('#pchips');
  if(pc)pc.innerHTML=tr(filterBar('pick'));
  if(pl){pl.innerHTML=tr(pickBody(searchNow()));if(pl.parentNode)pl.parentNode.scrollTop=0}
}
function filterPick(){fillPick()}
