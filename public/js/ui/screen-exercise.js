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
const EXM={e1rm:'exp.mE1rm',w:'exp.mW',bsv:'exp.mBsv',reps:'exp.mReps',vol:'exp.mVol',stim:'exp.mStim'};
const EXKEY={e1rm:'e1rm',w:'top',bsv:'bsv',reps:'reps',vol:'vol',stim:'stim'};
const EXPERS={session:'exp.pSession',week:'exp.pWeek',month:'exp.pMonth'};
const EXMS={e1rm:'exp.tE1rm',w:'exp.tW',bsv:'exp.tBsv',reps:'exp.tReps',vol:'exp.tVol',stim:'exp.tStim'};
/* The metric and the period chosen on the card are kept through viewOf / viewSet (core/view.js): iOS stops
   the app in the background and a choice held in a top-level let came back as e1RM by week (audit CMP-S2). */
const exMetric=()=>{const v=viewOf('ex.metric','e1rm');return EXM[v]?v:'e1rm'};
const exPer=()=>{const v=viewOf('ex.period','week');return EXPERS[v]?v:'week'};
const EXUNIT={e1rm:'exp.uKg',w:'exp.uKg',bsv:'exp.uKg',reps:'exp.uReps',vol:'exp.uKg',stim:'exp.uReps'};
/* The estimated 1RM is drawn in the Records tile's terms (domain/training.js
   exE1): for a movement that carries the lifter's own weight, the weight added
   on top of it — and the label says so (audit T2). */
/* Records stay as logged, the weight of one dumbbell, while volume counts both of a pair (Ivan, 23 Dec: «Рекорди й
   розрахунковий максимум не подвоювати»): a volume record of a pair says whose it is, so it does not argue with the table. */
const exPerOne=id=>id&&exBells(id)===2?' · '+t(exById(id).eq==='kettlebell'?'wmode.perOneKb':'wmode.perOne'):'';
const exMLabel=id=>exMetric()==='bsv'?t(EXM.bsv)+exPerOne(id):exMetric()==='e1rm'&&id&&(liftSigned(id)||!exAsst(id)&&exBwf(id)>0)?t('exp.mE1rmBw'):t(EXM[exMetric()]);
/* On the signed scale (liftSigned, domain/records.js) the estimate and the weight
   are drawn as they read: the help minus, bodyweight 0, added weight plus, and a
   value at or below 0 is a point, not a gap. */
const exSignK=id=>!!(id&&liftSigned(id)&&(exMetric()==='e1rm'||exMetric()==='w'));
let EXALL=false;
/* A filter tap redraws in place: the page stays where the thumb is. */
function exSet(k,v){if(k==='m')viewSet('ex.metric',v);else if(k==='p')viewSet('ex.period',v);else EXALL=!EXALL;const y=window.scrollY;render();window.scrollTo(0,y)}
const eqLabel=eq=>LANGUAGE()==='en'?(EQ_EN[eq]||eq):(EQ_UK[eq]||eq);
/* The name as it is read on screen. English mode sorts by the English name; the
   Ukrainian one is turned back into it by the translation layer when drawn. */
const exShown=e=>LANGUAGE()==='en'?e.name:exTitle(e);
const musLine=(e)=>(e.pri&&e.pri.length?e.pri.map(mn).join(', '):'—');

/* One row per session, week or month, in a single shape. */
function exRows(id){
  if(exPer()==='session')return exTrend(id,24).map(x=>({label:fmtD(x.date),y:x.date.slice(0,4),sets:x.sets,reps:x.repsTot,
    top:x.w,lo:x.w,vol:x.vol,bsv:x.bsv,stim:x.stim,e1rm:x.e1c}));   /* the chart's one estimate (audit T2, T8) */
  return exSeries(id,exPer(),12);
}
/* The heaviest weight on the signed scale: for an assisted movement the least
   help, as minus; otherwise the heaviest weight, as before. */
const exTopS=(r,id)=>exAsst(id)?-(r.lo!=null?r.lo:r.top):r.top;
const exVal=(r,k,id)=>exSignK(id)&&k==='top'?exTopS(r,id):r[k];
const exHas=(v,id)=>exSignK(id)?v!=null&&isFinite(v):v>0;
function exChart(rows,id){
  const k=EXKEY[exMetric()], lab=exMLabel(id), filled=rows.filter(r=>r.sets>0);
  if(!filled.length)return'<p class="muted sm center" style="padding:18px 0">'+esc(t('exp.empty'))+'</p>';
  if(exSignK(id))return liftSignChart(filled.filter(r=>exHas(exVal(r,k,id),id)).map(r=>({l:r.label,v:Math.round(exVal(r,k,id)*10)/10})),lab);
  if(exMetric()==='e1rm'||exMetric()==='w'||exPer()==='session')
    return lineChart(filled.filter(r=>r[k]>0).map(r=>({l:r.label,v:Math.round(r[k]*10)/10})),{label:lab});
  return barChart(rows.map(r=>({l:String(r.label).split(' ')[0],v:r[k]})),{label:lab});
}
/* The figure in view, big, with how far it moved over the range shown. */
function exProgress(rows,id){
  const k=EXKEY[exMetric()], f=rows.filter(r=>r.sets>0&&exHas(exVal(r,k,id),id)).map(r=>Object.assign({},r,{[k]:exVal(r,k,id)})), lab=exMLabel(id);
  const fmt=v=>exMetric()==='vol'||exMetric()==='bsv'?fmtNum(Math.round(v)):exSignK(id)?liftSgn(v,true):fmtNum(Math.round(v*10)/10);
  const span={session:t('exp.spanS',{n:f.length}),week:t('exp.spanW'),month:t('exp.spanM')}[exPer()];
  const ab=abbrInfo({e1rm:'E1RM',stim:'STIM'}[exMetric()]);
  let hero='<div class="exhero"><div><b class="num">—</b></div><span class="tiny dim">'+esc(lab)+ab+'</span></div>';
  if(f.length){
    const last=f[f.length-1][k], first=f[0][k], dv=last-first, up=dv>0, same=Math.abs(dv)<0.05;
    hero='<div class="exhero"><div class="exhv"><b class="num">'+fmt(last)+'</b><i>'+esc(t(EXUNIT[exMetric()]))+'</i>'+
      (f.length>1?'<span class="exdelta'+(same?'':up?' up':' down')+'">'+(same?'=':(up?'▲ +':'▼ −')+fmt(Math.abs(dv)))+'</span>':'')+'</div>'+
      '<span class="tiny dim">'+esc(lab)+ab+' · '+esc(t('exp.latest'))+(f.length>1?' · '+esc(span):'')+'</span></div>';
  }
  return'<div class="card exprog">'+
    uiSeg({id:'exmetric',label:t('exp.metricLabel'),cur:exMetric(),act:"exSet('m',{v})",items:Object.keys(EXMS).map(m=>[m,t(EXMS[m])])})+
    hero+'<div class="chartbox">'+exChart(rows,id)+'</div>'+
    uiSeg({id:'exper',label:t('exp.periodLabel'),cur:exPer(),act:"exSet('p',{v})",items:Object.keys(EXPERS).map(p=>[p,t(EXPERS[p])])})+'</div>';
}
/* The same rows as numbers, newest first: five, the rest a tap away. */
function exTable(rows,id){
  const sg=id&&liftSigned(id);
  const all=rows.filter(r=>r.sets>0).reverse().slice(0,24);
  if(!all.length)return'';
  const f=EXALL?all:all.slice(0,5);
  const head={session:'exp.hSession',week:'exp.hWeek',month:'exp.hMonth'}[exPer()];
  let h='<div class="card extab"><div class="extr exth"><span>'+esc(t(head))+'</span><span>'+esc(t('exp.hSets'))+'</span><span>'+esc(t('exp.hReps'))+'</span><span>'+esc(t('exp.hMax'))+'</span><span>'+esc(t('exp.hVol'))+'</span></div>';
  f.forEach(r=>{
    h+='<div class="extr"><span>'+esc(r.label)+(exPer()==='session'?'':'<i> '+esc(String(r.y))+'</i>')+'</span>'+
      '<span class="num">'+r.sets+'</span><span class="num">'+r.reps+'</span>'+
      '<span class="num">'+(sg?liftSgn(exTopS(r,id),true):r.top?fmtNum(Math.round(r.top*10)/10):'—')+'</span>'+
      '<span class="num">'+(r.vol?fmtNum(Math.round(r.vol)):'—')+'</span></div>';
  });
  if(all.length>5)h+='<button class="exmore" onclick="exSet(\'all\')">'+esc(t(EXALL?'exp.less':'exp.all'))+' · '+all.length+'</button>';
  return h+'</div>';
}
/* Records as tiles: the number first, what it is and when under it. The
   best weight for each rep count is a strip to scroll, lightest reps first. */
/* Real best and estimated max, two answers kept apart (Ivan, 14 Dec): what was
   lifted, dated; and what the formula says could be lifted once today, with the
   set it came from and how far it sits from the real best. One selector,
   liftBests (domain/records.js), so Analytics and the session summary agree. */
const liftKg=v=>fmtNum(Math.round(v*10)/10);
/* A record's day, with the year when it is not this year: on 15 Dec 2026 a
   rep record of 16 Dec 2025 read "16 Dec", as if it were tomorrow (audit U6). */
const exDay=d=>d?fmtD(d)+(d.slice(0,4)!==today().slice(0,4)?' '+d.slice(0,4):''):'';
const liftSet=(w,reps)=>t('lift.set',{w:liftKg(w),reps});
/* A number on the signed scale: a real minus (U+2212) for help, a plus for added
   weight where `plus` asks for it, 0 for bodyweight (Ivan, 15 Dec, the signed
   scale). Display only: a set keeps the help Hevy logged, positive. */
const liftSgn=(v,plus)=>{const r=Math.round(v*10)/10;return plus?(fmtSigned(r)||'0'):(r<0?'\u2212':'')+fmtNum(Math.abs(r))};
/* A set of a movement as the lifter reads it: signed where the movement is on the scale. */
const liftSetOf=(id,w,reps)=>id&&liftSigned(id)?t('lift.set',{w:liftSgn(liftSignW(id,w),true),reps}):liftSet(w,reps);
function liftEstLines(e,id,r){
  if(!e)return[];
  const set=liftSetOf(id,e.w,e.reps), date=exDay(e.date);
  const from=e.rir>0?t('lift.fromRir',{set,rir:e.rir,date}):t('lift.from',{set,date});
  const out=[from];
  if(e.rough)out.push(t('lift.rough'));
  else if(e.noRir)out.push(t('lift.roughNoRir'));
  /* Like with like (Ivan, 15 Dec: «… 1 кг under your real best … на чому воно базується»): now against
     the best estimated single (both above bodyweight on the signed scale), never against the weight of
     a set done for more reps. Grey: a fact, not a verdict. */
  if(!e.recent)out.push(t('lift.old',{date}));
  else if(e.vsBest!=null)out.push(e.vsBest>-0.05?t('lift.isBest'):t('lift.underBest',{d:liftKg(-Math.round(e.vsBest*10)/10)}));
  return out;
}
/* An estimate as the tile prints it: above bodyweight on the signed scale, else the kg. */
const liftEstKg=x=>x.sig!=null?t('lift.signKg',{v:liftSgn(x.sig,true)}):t('lift.estKg',{kg:liftKg(x.kg)});
/* The estimate's (i): the three numbers in plain words, with this movement's own sets as the example. */
function liftEstInfo(id){
  const B=liftBests(id), e=B.est, b=B.best, r=B.real, wk=Math.round(LIFT_RECENT/7), dash='—';
  const est=x=>x?liftEstKg(x)+', '+liftSetOf(id,x.w,x.reps):dash;
  let h='<h3>'+esc(t('lift.records'))+'</h3><p>'+esc(t('lift.estNote',{real:r?liftSetOf(id,r.w,r.reps):dash,best:est(b),now:est(e),max:EST_MAX_REPS,wk}))+'</p>';
  const x=b||e;
  if(x&&x.sig==null)h+='<p>'+esc(t('lift.estHow',{set:liftSet(x.w,x.reps),kg:liftKg(x.kg)}))+'</p>';
  if(e&&e.rir==null)h+='<p>'+esc(t('lift.estNoRir'))+'</p>';
  if(e&&b&&e.vsBest!=null&&e.vsBest<-0.05)h+='<p>'+esc(t('lift.estOlder',{wk}))+'</p>';
  sheet(h);
}
/* The same two numbers in one line (Analytics, the session summary). */
function liftLine(B){
  if(!B||!B.real)return'';
  const id=B.exId;
  if(id&&liftSigned(id)){const best=liftSetOf(id,B.real.w,B.real.reps);
    return B.est&&B.est.sig!=null?t('lift.lineS',{best,kg:liftSgn(B.est.sig,true)}):t('lift.lineReal',{best})}
  const best=liftSet(B.real.w,B.real.reps);
  return B.est?t('lift.line',{best,kg:liftKg(B.est.kg)}):t('lift.lineReal',{best});
}
function exRecords(P,id){
  const B=liftBests(id), r=B.real, e=B.est, sg=liftSigned(id), W=v=>sg?liftSgn(liftSignW(id,v),true):liftKg(v), es=sg&&(!e||e.sig!=null);
  const tile=(lab,v,u,d,ab)=>'<div class="exrec"><span class="tiny dim">'+esc(tr(lab))+(ab?abbrInfo(ab):'')+'</span><b class="num">'+v+(u?'<i>'+esc(tr(u))+'</i>':'')+'</b>'+
    '<span class="tiny dim">'+(d?esc(exDay(d)):'&nbsp;')+'</span></div>';
  let h='<div class="sectitle">'+esc(t('lift.records'))+'</div><div class="exrecs exbest">'+
    '<div class="exrec" data-k="real" title="'+esc(t(sg?'lift.realNoteS':'lift.realNote'))+'"><span class="tiny dim">'+esc(t('lift.real'))+'</span>'+
      (r?'<b class="num">'+W(r.w)+'<i>'+esc(t('lift.setUnit',{reps:r.reps}))+'</i></b><span class="tiny dim">'+esc(exDay(r.date))+'</span>'
        :'<b class="num">—</b><span class="tiny dim">&nbsp;</span>')+'</div>'+
    '<div class="exrec" data-k="best1"><span class="tiny dim">'+esc(t('lift.best1'))+'</span>'+
      (B.best?'<b class="num">'+esc(liftEstKg(B.best))+'</b><span class="tiny dim">'+esc(t('lift.from',{set:liftSetOf(id,B.best.w,B.best.reps),date:exDay(B.best.date)}))+'</span>'
        :'<b class="num">—</b><span class="tiny dim">&nbsp;</span>')+'</div>'+
    '<div class="exrec" data-k="est" style="grid-column:1/-1"><span class="tiny dim">'+esc(t('lift.est'))+
      /* the same (i), named as before, opening this block's own explanation; the signed scale keeps its own */
      (es?liftSignInfo():abbrInfo('E1RM').split("abbrSheet('E1RM')").join("liftEstInfo('"+id+"')"))+'</span>'+
      (e?'<b class="num">'+esc(liftEstKg(e))+'</b>'+liftEstLines(e,id,r).map(l=>'<span class="tiny dim">'+esc(l)+'</span>').join('')
        :'<b class="num">—</b><span class="tiny dim">'+(!r?'&nbsp;':B.last<addDays(today(),-LIFT_RECENT)?esc(t('lift.noRecent',{wk:Math.round(LIFT_RECENT/7),date:exDay(B.last)})):esc(t('lift.none',{max:EST_ROUGH_REPS,wk:Math.round(LIFT_RECENT/7)})))+'</span>')+'</div></div>';
  if(B.target)h+='<p class="sm exgoal" data-k="target" style="margin:8px 0 0;color:var(--ok)">'+esc(t('lift.target',{lo:liftKg(B.target.lo),hi:liftKg(B.target.hi)}))+'</p>';
  h+='<div class="exrecs" style="margin-top:10px">'+
    (P.bsv?'<div class="exrec"><span class="tiny dim">'+esc(t('lift.bestSet'))+'</span><b class="num">'+esc(W(P.bsw))+'<i>'+esc(t('lift.setUnit',{reps:P.bsr}))+'</i></b><span class="tiny dim">&nbsp;</span></div>':'')+
    tile(tr('Обʼєм за сесію')+exPerOne(id),P.bses?Math.round(P.bses).toLocaleString(LOC()):'—',P.bses?'кг':'',P.bsesD)+'</div>';
  const reps=Object.keys(B.reps).map(Number).sort((a,b)=>a-b);
  if(reps.length)h+='<div class="sectitle">'+esc(t('lift.repsHead'))+'</div><div class="exreps">'+
    reps.map(n=>{const x=B.reps[n];return'<div class="exrep" data-n="'+n+'"><span class="tiny dim">'+esc(t('lift.reps',{n}))+'</span><b class="num">'+W(x.w)+'<i>'+esc(t('lift.kgU'))+'</i></b>'+
      '<span class="tiny dim">'+esc(exDay(x.date))+'</span></div>'}).join('')+'</div>';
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
  const ex=exById(p.id); if(!ex)return uiScreen({body:'<p>'+esc(tr('Вправу не знайдено'))+'</p>'});
  return uiScreen({body:viewExBody(ex)});
}
/* Statistics and Technique are two tabs (Ivan, 15 Dec: «Техніка має бути окремим
   свічем. Завжди має показуватися статистика перша … Не все відразу, не все в одну
   кашу»). Every open of the page starts on Statistics; while the person stays on
   it, what they picked survives iOS stopping the app. So the choice is kept for
   the VISIT: the page's own entry in NAV (which the app restores after a reload,
   core/resume.js) gets a token on the first tap, and the view key holds
   "<token>:<value>". A new open has no token and reads the default. The History
   fold works the same way, so it is folded again on every new open. */
function exVisit(){const e=NAV[NAV.length-1];return e&&e.screen==='ex'?e:null}
function exViewFor(params,k,def){
  const v=params&&params.visit, s=String(viewOf('ex.'+k,''));
  return v&&s.indexOf(v+':')===0?s.slice(v.length+1):def;
}
function exView(k,def){const e=exVisit();return exViewFor(e&&e.params,k,def)}
function exViewSet(k,val){
  const e=exVisit(); if(!e)return;
  if(!e.params.visit)e.params.visit=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  viewSet('ex.'+k,e.params.visit+':'+val);
}
/* The tab of a visit: 'stats' unless Technique was picked on it. */
function exTabOf(params){return exViewFor(params,'tab','stats')==='tech'?'tech':'stats'}
function exTabSet(v){exViewSet('tab',v==='tech'?'tech':'stats');const y=window.scrollY;render();window.scrollTo(0,y)}
/* History: folded to one row; open, one row per session; a session opened shows its sets. */
function exHistSet(open){exViewSet('hist',open?'1':'0');const y=window.scrollY;render();window.scrollTo(0,y)}
function exHistOne(sid){exViewSet('histOne',exView('histOne','')===sid?'':sid);const y=window.scrollY;render();window.scrollTo(0,y)}
/* The best set of a session is the highest on the signed scale (the coordinator, 20 Dec, by Ivan's scale):
   for an assisted movement the least help, −5 before −13; for every other the most weight. Ties go to
   more reps. */
function exHistSum(en){
  const work=en.sets.filter(x=>!x.warm), id=en.exId, sg=liftSigned(id), sw=x=>sg?liftSignW(id,x.w):(+x.w||0);
  const best=work.reduce((b,x)=>!b||sw(x)>sw(b)||(sw(x)===sw(b)&&(+x.reps||0)>(+b.reps||0))?x:b,null);
  if(!best)return t('exp.histSets',{n:work.length});
  const set=sg&&(+best.w||0)?liftSetOf(id,best.w,best.reps):
    (+best.w||0)>0?liftSet(+best.w,best.reps):t('lift.reps',{n:best.reps});
  return t('exp.histRow',{n:work.length,set});
}
function exHistHTML(id){
  const hist=ST.sessions.filter(s=>s.entries.some(e=>e.exId===id));   /* every one: the heading counts what opens under it */
  let h='<div class="sectitle">Історія</div>';
  if(!hist.length)return h+'<p class="muted sm">'+esc(t('exp.empty'))+'</p>';
  const open=exView('hist','0')==='1', one=exView('histOne','');
  const rows=[uiRow({label:esc(t('exp.histN',{n:hist.length})),raw:true,onclick:'exHistSet('+(open?0:1)+')',
    attr:'id="exhist" aria-expanded="'+open+'"',end:icon(open?'up':'down',16)})];
  if(open)hist.forEach(s=>{
    const en=exEntryOf(s,id);   /* every entry of it that session (audit T10) */
    const sid=String(s.id||s.date), on=one===sid;
    rows.push(uiRow({label:esc(exDay(s.date)),sub:esc([s.dayName||'',exHistSum(en)].filter(Boolean).join(' · ')),raw:true,cls:'exhrow',
      onclick:"exHistOne(this.dataset.s)",attr:'data-s="'+esc(sid)+'" aria-expanded="'+on+'"',end:icon(on?'up':'down',16)}));
    if(on)rows.push('<div class="k-row exhsets"><span class="tiny muted">'+en.sets.map(x=>
        (x.warm?'<span class="dim">W </span>':'')+(liftSigned(id)?liftSgn(liftSignW(id,x.w),true):fmtNum(x.w))+'×'+x.reps+(x.fail?' <span class="dim">'+esc(t('lift.toFail'))+'</span>':(x.rir!==''&&x.rir!=null?' <span class="dim">@'+(x.rir>=5?'5+':x.rir)+'</span>':''))
      ).join(' · ')+'</span></div>');
  });
  return h+uiList(rows);
}
/* The body map with the muscle legend: the target at full strength, what the
   movement also uses a little under half. One drawing for both tabs; `small`
   is the Statistics tab's compact form. */
function exMusHTML(ex,small){
  return'<div class="card exbody'+(small?' exbody-sm':'')+'">'+bodyMap(bodyForEx(ex),{sex:SEX&&SEX(),place:'card'})+
    '<div class="exmus"><div><span class="tiny dim"><i class="lgdot p"></i>'+esc(tr('Цільові'))+'</span><b class="sm">'+esc(musLine(ex))+'</b></div>'+
    (ex.sec&&ex.sec.length?'<div><span class="tiny dim"><i class="lgdot s"></i>'+esc(tr('Допоміжні'))+'</span><b class="sm">'+esc(ex.sec.map(mn).join(', '))+'</b></div>':'')+
    '</div></div>';
}
function viewExBody(ex){
  const id=ex.id, P=prs(id), rows=exRows(id), tab=exTabOf(exVisit()&&exVisit().params);
  const d=exDetail(id,LANGUAGE()==='en'?'en':'uk');
  /* The English name under the Ukrainian one, the way gyms say it — a name in
     another language, marked as such (lang, translate="no"), not interface. */
  const sub=LANGUAGE()==='uk'&&exTitle(ex)!==ex.name?'<p class="tiny dim" lang="en" translate="no" style="margin-top:2px">'+esc(ex.name)+'</p>':'';

  let h='<div class="expage">';
  h+='<div class="exhead2"><div class="grow" style="min-width:0"><h2>'+esc(exShown(ex))+'</h2>'+sub+'</div></div>';
  h+='<div class="extabs">'+uiSeg({id:'extab',label:t('exp.tabs'),cur:tab,act:'exTabSet({v})',
    items:[['stats',t('exp.tabStats'),'prog'],['tech',t('exp.tabTech'),'play']]})+'</div>';

  if(tab==='tech'){
    /* The technique: the movement playing, start and finish, and the steps
       right under it (Ivan: "where did the technique videos go?" — they were
       behind a small button). A movement the photo set has no frames for
       shows its steps alone; frames that cannot load take their box with them. */
    /* Ivan, 13 Dec: if there is a video, the photo is not needed — a movement
       with a verified technique video shows the video alone (ui/exercise-video.js);
       the photo frames are for movements without one. */
    const vid=typeof exVideoHTML==='function'?exVideoHTML(ex):'';
    const fr=!vid&&typeof exFrames==='function'?exFrames(ex.id,ex):null;
    if(fr)h+='<div class="exframe extop'+(fr.fig?' fig':'')+'" role="img" aria-label="'+esc(t('exflt.techPic',{name:exShown(ex)}))+'">'+
      '<img src="'+esc(fr[0])+'" alt="" decoding="async"'+(fr.fig?'':' onerror="this.parentNode.remove()"')+'><img src="'+esc(fr[1])+'" alt="" decoding="async"></div>';
    /* the technique video, in the place of the frames (ui/exercise-video.js) */
    h+=vid;
    if(d)h+='<p class="sm" style="margin-top:12px">'+esc(d.desc)+'</p><div class="extech">'+exTechHTML(d)+'</div>';
    else if(ex.custom)h+='<p class="tiny dim" style="margin-top:12px">Власна вправа: опису немає. Свої нотатки — нижче.</p>';

    /* The names, and the same thing drawn: full strength for what the movement
       is for, a little under half for what it also uses. */
    h+=exMusHTML(ex);
    h+='<p class="tiny muted" style="margin-top:4px">'+esc(eqLabel(ex.eq))+' · '+(ex.t==='compound'?'Базова':'Ізоляція')+(ex.custom?' · своя':'')+'</p>';
    h+=exLenNote(ex);
  }else{
    /* the same map, compact, near the top (Ivan, 15 Dec: «схему можна дублювати у статистиці») */
    h+=exMusHTML(ex,true);
    /* progression: one figure to watch, how it moved, the chart, the period */
    h+='<div class="sectitle">Прогресія</div>'+exProgress(rows,id);
    /* A movement never done: the chart says so, and the technique is one tap away. */
    if(!ST.sessions.some(s=>s.entries.some(e=>e.exId===id)))
      h+='<div class="extotech">'+uiBtn(t('exp.toTech'),"exTabSet('tech')")+'</div>';
    const tb=exTable(rows,id);
    if(tb)h+=tb;
    h+=exRecords(P,id);
    h+=exFamCard(id);
    h+=exBestsHTML(P,id);

    /* notes: the text is put in after the draw (afterRenderEx), because the
       translation layer rewrites whatever is in the markup. */
    const nt=ST.exNotes&&ST.exNotes[id];
    h+='<div class="sectitle">Нотатки</div><div class="card">'+
      '<textarea id="exnote" aria-label="'+esc(t('a11y.exNote'))+'" data-id="'+esc(id)+'" maxlength="2000" rows="4" placeholder="Налаштування тренажера, хват, що відчуваєш, на що зважати наступного разу" '+
        'oninput="exNoteInput(this)" onblur="exNoteSave(this.dataset.id,this.value)"></textarea>'+
      '<p class="tiny dim" id="exnotestate" style="margin-top:6px">'+(nt&&nt.d?'Збережено '+esc(fmtD(nt.d)):'Зберігається на цьому пристрої')+'</p></div>';

    h+=exHistHTML(id);
  }

  /* Every movement can be changed: one's own in place, a built-in by the
     lifter's own correction kept beside the catalogue. Only one's own can go.
     Below both tabs. */
  h+='<div class="row"><button class="btn grow" id="exedit" onclick="newExSheet({id:this.dataset.id})" data-id="'+esc(id)+'">'+esc(t('exform.editEx'))+'</button>'+
    (ex.custom?'<button class="btn sm danger grow" onclick="delEx(this.dataset.id)" data-id="'+esc(id)+'">Видалити</button>':'')+'</div>';
  return h+'</div>';
}
/* What Hevy shows of a movement and the page did not (Ivan, 15 Dec: «Не всі
   дані, що є в Hevy»): the heaviest weight, the best estimated 1RM, the biggest
   set and session, and everything done of it. A figure that cannot be worked
   out is left out. An assisted movement logs the help, so its weights read on
   the signed scale: −20 kg is 20 kg of help, and less help is the record. */
function exBestsHTML(P,id){
  const L=exLifetime(id); if(!L.n)return'';
  const asst=exAsst(id), kg=v=>(asst&&v>0?'−':'')+liftKg(v);
  const tile=(k,lab,v,u,d,ab)=>'<div class="exrec" data-k="'+k+'"><span class="tiny dim">'+esc(t(lab)+(k==='bsv'||k==='bses'?exPerOne(id):''))+(ab?abbrInfo(ab):'')+'</span><b class="num">'+v+(u?'<i>'+esc(t(u))+'</i>':'')+'</b>'+
    '<span class="tiny dim">'+(d?esc(d):'&nbsp;')+'</span></div>';
  const best=[
    P.hwD?tile('hw','exp.bHeavy',kg(P.hw),'exp.uKg',exDay(P.hwD)):'',
    L.e1>0&&!asst?tile('e1','exp.bE1',liftKg(L.e1),'exp.uKg',exDay(L.e1D),'E1RM'):'',
    P.bsv>0&&!asst?tile('bsv','exp.bSetVol',fmtNum(Math.round(P.bsv)),'exp.uKg',(m=>m?liftSet(+m[1],m[2]):'')(/^(\S+)\D+(\d+)$/.exec(P.bsvS||''))):'',
    P.bses>0&&!asst?tile('bses','exp.bSesVol',fmtNum(Math.round(P.bses)),'exp.uKg',exDay(P.bsesD)):''
  ].filter(Boolean);
  const tot=[
    tile('n','exp.lSessions',fmtNum(L.n),'',''),
    tile('sets','exp.lSets',fmtNum(L.sets),'',''),
    tile('reps','exp.lReps',fmtNum(L.reps),'',''),
    L.vol>0&&!asst?tile('vol','exp.lVol',fmtNum(L.vol),'exp.uKg',''):''
  ].filter(Boolean);
  return(best.length?'<div class="sectitle">'+esc(t('exp.bests'))+'</div><div class="exrecs exbests">'+best.join('')+'</div>':'')+
    '<div class="sectitle">'+esc(t('exp.lifetime'))+'</div><div class="exrecs exlife">'+tot.join('')+'</div>';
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
  const nn=$('#nx_name'); if(nn&&NX&&nn.value!==NX.name)nn.value=NX.name;
  const no=$('#nx_note'); if(no&&NX&&no.value!==(NX.note||''))no.value=NX.note||'';
  const nu=$('#nx_uk'); if(nu&&NX&&nu.value!==(NX.uk||''))nu.value=NX.uk||'';
  if(NX&&nn&&NAV.length&&NAV[NAV.length-1].screen==='newEx'){
    /* The fields now hold NX, which every keystroke updates. A draft still
       waiting to be written is brought level with them first, so filling
       from it below never puts back a stale word (and a redraw with nothing
       typed writes nothing). After a restart nothing is watching yet, and
       the fill brings back what was typed; NX then takes it from the fields. */
    nxKeep();
    uiFormDraft(nxDraftId(),'.k-screen');
    NX.name=nn.value;
    if(no)NX.note=no.value;
    if(nu&&NX.two)NX.uk=nu.value;
  }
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
   the right container) with a grid of picture tiles.

   Ivan's video, 7 Dec: a tap on a tile closed the sheet and threw him back to
   the list; to change his mind he had to open it again; the sheet jumped in
   height between levels and the screen flashed black between them; a group
   sometimes opened its parts and sometimes applied; and Rear delts + Barbell
   ended on "Nothing found". So:

     · a tap only CHOOSES — the tile turns violet and the count on the button
       changes as you go; "Show N exercises" applies and closes, ✕ or a pull
       down leaves the list as it was;
     · a group with parts slides its parts in from the right, inside the same
       sheet, and ‹ slides back; the two levels sit side by side in one row, so
       the sheet is as tall as the taller one and does not jump; "All" inside
       the parts is the whole group;
     · every tile says how many exercises it would give with the other filter
       and the search as they are; a tile that would give none is dimmed and
       cannot be chosen;
     · nothing is redrawn while the sheet is open: a choice repaints the tiles
       and the button in place.

   A part is stored as '=key' so it is exactly that muscle or that equipment:
   'back' alone is the group (back, traps, erectors) and 'machine' alone is the
   group (machine, cable, Smith); exMatchMus / exMatchEq read the '='.

   ctx 'ex' is the exercise list (state in window.__exm/__exeq, redrawn by
   render), ctx 'pick' the picker (window.__pickm/__pickeq, fillPick).       */
const FLT={ex:{m:'__exm',eq:'__exeq',n:'__exn',draw:()=>exDraw(),q:()=>exQuery()},
           pick:{m:'__pickm',eq:'__pickeq',n:'__pickn',draw:()=>fillPick(),q:()=>searchNow()}};
/* While the sheet is open: {ctx, kind, g (the group whose parts are shown),
   m, eq (the choice being made, not yet applied)}. */
let FLTOPEN=null;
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
/* The group a stored value belongs to — the value is the group's key, a part
   of it, or empty. */
function fltGroupOf(kind,v){
  const k=fltPlain(v); if(!k)return null;
  if(kind==='m')return(v.charAt(0)==='='?null:musGroupBy(v))||musGroup(k);
  return(v.charAt(0)==='='?null:eqGroupBy(v))||EQ_GROUPS.filter(g=>g.eq.indexOf(k)>=0)[0]||null;
}
const fltParts=(kind,g)=>kind==='m'?g.mus:g.eq;
const fltGroups=kind=>kind==='m'?MUS_GROUPS:EQ_GROUPS;
const fltHasParts=(kind,g)=>!!g&&fltParts(kind,g).length>1;
/* The sheet opens where the choice is: on the parts of the group that is
   set, ‹ and the group's name above them as the way up. */
function fltOpen(ctx,kind){
  const c=FLT[ctx], m=window[c.m]||'', eq=window[c.eq]||'', g=fltGroupOf(kind,kind==='m'?m:eq);
  FLTOPEN={ctx,kind,m,eq,g:fltHasParts(kind,g)?g.k:null};
  fltSheet();
}
/* How many exercises a value of this filter gives with the other filter and
   the search as they stand in the sheet. Counted once per draw from the
   searched list, so a tile costs a pass over a few hundred rows. */
function fltCount(v){
  const o=FLTOPEN, c=FLT[o.ctx];
  if(!o.base){o.base=exFilter(c.q(),'','');o.cnt={}}
  /* The sheet changes one filter; the other and the search stay as they are
     while it is open, so a value's count is counted once, not on every tap. */
  if(o.cnt[v]!=null)return o.cnt[v];
  const m=o.kind==='m'?v:o.m, eq=o.kind==='eq'?v:o.eq;
  let n=0; o.base.forEach(e=>{if(exMatchMus(e,m)&&exMatchEq(e,eq))n++}); return o.cnt[v]=n;
}
const fltCur=()=>FLTOPEN.kind==='m'?FLTOPEN.m:FLTOPEN.eq;
/* The picture of a tile: the body with these muscles lit, or the equipment
   drawn in the same three tones. */
/* The close-up of a muscle tile is a group's by its key, one muscle's as '=biceps' (data/body-figure.js). */
const fltPic=(kind,art,one)=>kind==='m'?musFigure((one?'=':'')+art):eqFilterPic(art);
function fltTileHTML(fn,v,label,pic){
  return'<button type="button" class="flttile" data-v="'+esc(v)+'" onclick="'+fn+'(this.dataset.v)">'+
    '<span class="fltfig">'+pic+'</span><span class="fltok" aria-hidden="true">'+icon('check',11,0,1)+'</span>'+
    '<span class="fltcap">'+esc(label)+'</span><span class="fltn"></span></button>';
}
/* The parts of a group, the second level. */
function fltPartsHTML(g){
  const kind=FLTOPEN.kind;
  return'<div class="flthead"><button type="button" class="iconbtn plain" onclick="fltBack()" aria-label="'+
      esc(t(kind==='m'?'exflt.muscles':'exflt.equipment'))+'">'+icon('back',22)+'</button><h3>'+esc(tr(g.n))+'</h3></div>'+
    '<div class="fltgrid '+(kind==='m'?'c4 fm':'c3')+' fltparts">'+
      fltTileHTML('fltPick',g.k,t('exflt.all'),fltPic(kind,g.k))+
      fltParts(kind,g).map(k=>fltTileHTML('fltPick','='+k,kind==='m'?fltMusName(k):eqLabel(k),fltPic(kind,k,1))).join('')+
    '</div>';
}
function fltSheet(){
  const o=FLTOPEN; if(!o)return;
  const kind=o.kind, g=o.g?fltGroups(kind).filter(x=>x.k===o.g)[0]:null;
  const groups='<h3>'+esc(t(kind==='m'?'exflt.muscles':'exflt.equipment'))+'</h3>'+
    '<div class="fltgrid '+(kind==='m'?'c4 fm':'c3')+'">'+
      fltTileHTML('fltTile','',t('exflt.all'),fltPic(kind,'all')).replace('class="flttile"','class="flttile all"')+
      fltGroups(kind).map(x=>fltTileHTML('fltTile',x.k,tr(x.n),fltPic(kind,x.k))).join('')+
    '</div>';
  o.base=null;
  sheet('<div class="fltsheet" data-level="'+(g?1:0)+'">'+
    '<div class="fltvp"><div class="flttrack">'+
      '<section class="fltpane" data-p="0"'+(g?' inert':'')+'>'+groups+'</section>'+
      '<section class="fltpane" data-p="1"'+(g?'':' inert')+'>'+(g?fltPartsHTML(g):'')+'</section>'+
    '</div></div>'+
    uiBtn(t('exflt.show',{n:0}),'fltApply()','primary',' id="fltshow"')+'</div>');
  fltPaint();
}
/* A choice repaints in place: which tile is on, every count, which tiles can
   still be chosen, and the button. */
function fltPaint(){
  const o=FLTOPEN, root=$('#scrim .fltsheet'); if(!o||!root)return;
  const cur=fltCur(), cg=fltGroupOf(o.kind,cur);
  /* fmtNum's own format, made once for the twenty tiles rather than once each. */
  const nf=new Intl.NumberFormat(LOC(),{maximumFractionDigits:2});
  root.querySelectorAll('.flttile').forEach(function(b){
    const v=b.dataset.v, part=!!b.closest('.fltparts');
    const on=part?v===cur:(v===''?!cur:!!cg&&cg.k===v);
    const n=fltCount(v);
    b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on));
    b.disabled=!n&&!on;
    b.querySelector('.fltn').textContent=nf.format(n);
  });
  const n=fltCount(cur), s=$('#fltshow');
  if(s)s.textContent=t('exflt.show',{n:n});
}
/* A group tile: chooses the group; one with parts also slides them in. The ticked one tapped again lets go: back to
   everything (Ivan, 23 Dec: «Не можу скасувати вибір»). */
function fltTile(v){
  const o=FLTOPEN; if(!o)return;
  const cg=fltGroupOf(o.kind,fltCur());
  if(v&&cg&&cg.k===v)v='';
  if(o.kind==='m')o.m=v; else o.eq=v;
  const g=v?fltGroups(o.kind).filter(x=>x.k===v)[0]:null;
  if(fltHasParts(o.kind,g)){
    o.g=g.k;
    const root=$('#scrim .fltsheet'), p1=root&&root.querySelector('.fltpane[data-p="1"]');
    if(p1){p1.innerHTML=tr(fltPartsHTML(g));fltLevel(1)}
  }
  fltPaint();
}
/* A part, or "All" of the group. The ticked part tapped again gives the whole group back; the ticked "All" lets the
   group go too, and the sheet slides up to the groups. */
function fltPick(v){
  const o=FLTOPEN; if(!o)return;
  if(v===fltCur()){
    const g=fltGroupOf(o.kind,v);
    v=g&&v!==g.k?g.k:'';
    if(!v)fltBack();
  }
  if(o.kind==='m')o.m=v; else o.eq=v;
  fltPaint();
}
/* Back to the groups; the choice stays. */
function fltBack(){const o=FLTOPEN;if(!o)return;o.g=null;fltLevel(0)}
/* Slide between the two levels: one class, the movement is CSS. The level
   out of view is inert, so neither a finger nor VoiceOver reaches it. */
function fltLevel(n){
  const root=$('#scrim .fltsheet'); if(!root)return;
  root.querySelectorAll('.fltpane').forEach(function(p){p.inert=+p.dataset.p!==n});
  /* a frame after new parts are put in, so the slide starts from where it is */
  requestAnimationFrame(function(){root.dataset.level=String(n)});
}
/* "Show N exercises": the choice becomes the filter, the list is redrawn while
   the sheet is still over it, then the sheet goes down and the list comes
   back to its top. */
function fltApply(){
  const o=FLTOPEN; if(!o)return;
  const c=FLT[o.ctx]; window[c.m]=o.m; window[c.eq]=o.eq; window[c.n]=0;
  FLTOPEN=null;
  c.draw();
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s=$('#scrim');
  const done=function(){
    closeSheet();
    if(o.ctx==='ex'&&typeof window.scrollTo==='function')window.scrollTo({top:0,behavior:still?'auto':'smooth'});
  };
  if(s&&!still){s.classList.add('out');setTimeout(done,260)} else done();
}
/* Nothing found with both filters on: say which one to take off and how many
   that would give, as the way out — not a dead end with "Clear filters". */
function fltRescue(ctx,q,m,eq){
  const c=FLT[ctx], set=(mv,ev)=>"window['"+c.m+"']='"+mv+"';window['"+c.eq+"']='"+ev+"';window['"+c.n+"']=0;FLT['"+ctx+"'].draw()";
  const out=[];
  if(eq){const n=exFilter(q,m,'').length;if(n)out.push(uiBtn(t('exflt.drop',{what:fltLabel('eq',eq),n:n}),set(m,'')))}
  if(m){const n=exFilter(q,'',eq).length;if(n)out.push(uiBtn(t('exflt.drop',{what:fltLabel('m',m),n:n}),set('',eq)))}
  if(m&&eq&&!out.length)out.push(uiBtn(t('exflt.clear'),set('','')));
  return out.join('');
}
function exRowHTML(e,act){
  /* The picture goes first, so a list scanned down the left edge is read by
     what each movement trains before it is read by its name. Changing or
     deleting one of your own is on its card. */
  /* exrow: a row below the fold is not styled, laid out or painted until it
     scrolls near (index.html). Sixty rows of masked mannequins drawn at once
     were the long grey pause after "Show N exercises" (Ivan, 15 Dec). A row
     not drawn yet has no innerText, so its plain text (textContent) is what a
     reader of the row gets: the line break keeps the name on a line of its
     own there instead of glued to the muscles; on screen it is collapsed. */
  const hb=bodyBlocked(e.id), hn=hb?null:exNearInjury(e.id);      // a marked place is said, the choice is the person's
  return uiRow({cls:'exrow',pic:exPic(e,48,{fig:1,place:'catalogue'}),raw:true,label:esc(exShown(e)),
    sub:'\n'+esc(tr(musLine(e)))+' · '+esc(tr(eqLabel(e.eq)))+(e.custom?' · '+esc(tr('своя')):'')+(hb||hn?'\n · '+esc(t(hb?'avoid.search':'avoid.near',{area:tr(bodyPlace(hb||{area:hn}))})):''),chev:true,onclick:act});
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
function exMore(){window.__exn=(window.__exn||0)+1;exDraw()}
/* The list's search is the shared full-screen search; its query lives in
   SEARCHQ so the list behind it shows the same narrowing after Back. */
const exQuery=()=>(typeof searchFor==='function'?searchFor('exlist'):'');
/* A filter or "show more" repaints whichever of the two is on screen; the
   search's field is never redrawn. */
function exDraw(){
  const cur=NAV[NAV.length-1];
  if(cur&&cur.screen==='search'&&$('#slocal')){
    const pc=$('#pchips'),pl=$('#slocal');
    if(pc)pc.innerHTML=tr(filterBar('ex'));
    pl.innerHTML=tr(exSearchBody(searchNow()));
    if(pl.parentNode)pl.parentNode.scrollTop=0;
  }else render();
}
function exSearchBody(q){
  const m=window.__exm||'', eq=window.__exeq||'';
  const list=exFilter(q||'',m,eq), cap=EX_PAGE*(1+(window.__exn||0)), shown=list.slice(0,cap);
  const parts=[];
  if(!list.length)parts.push('<p class="muted sm">'+esc(tr('Нічого не знайдено.'))+'</p>',fltRescue('ex',q||'',m,eq),uiBtn('+ Створити свою вправу','newExSheet({q:1})'));
  else{
    parts.push(exListHTML(shown,q,e=>exRowHTML(e,"go('ex',{id:'"+esc(e.id)+"'})"),(String(q||'').trim()||m||eq)?list.length:0,(m||eq)?"window.__exm='';window.__exeq='';window.__exn=0;exDraw()":''));
    if(shown.length<list.length)parts.push(uiBtn('Показати ще','exMore()'));
  }
  return'<div class="k-body">'+parts.join('')+'</div>';
}
searchDef('exlist',{
  title:'Вправи',
  label:function(){return t('a11y.exSearch')},
  placeholder:'Пошук',
  head:function(){return'<div id="pchips">'+filterBar('ex')+'</div>'},
  body:function(q){return exSearchBody(q)}
});
function viewExList(){
  const q=exQuery(), m=window.__exm||'', eq=window.__exeq||'';
  const list=exFilter(q,m,eq), cap=EX_PAGE*(1+(window.__exn||0)), shown=list.slice(0,cap);
  const top=uiStack('<button type="button" class="searchbox exqbtn" onclick="openSearch(\'exlist\')" aria-label="'+esc(t('a11y.exSearch'))+'">'+icon('search',18)+'<span class="exqtxt'+(q?'':' muted')+'">'+esc(q||tr('Пошук'))+'</span></button>',filterBar('ex'));
  let body;
  if(!list.length){
    /* Say which of the two narrowed it to nothing, and offer to undo that
       rather than only offering to invent a new movement: a filter the
       lifter forgot is lit is the likeliest reason an obvious lift is
       missing. */
    body=top+uiStack('<p class="sm muted">'+esc(tr('Нічого не знайдено.'))+'</p>',
      fltRescue('ex',q,m,eq),
      uiBtn('+ Створити свою вправу','newExSheet({q:1})','primary'));
  }else{
    body=top+exListHTML(shown,q,e=>exRowHTML(e,"go('ex',{id:'"+esc(e.id)+"'})"),(q.trim()||m||eq)?list.length:0,(m||eq)?"window.__exm='';window.__exeq='';window.__exn=0;exDraw()":'')+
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
const nxSnap=()=>JSON.stringify([NX.name.trim(),NX.track,NX.pri,NX.sec,NX.eq,NX.t,(NX.note||'').trim(),NX.two?(NX.uk||'').trim():null]);
function newExSheet(o){
  o=o||{};
  if(!o.id&&proDoor('exercises'))return;
  const e=o.id?exById(o.id):null, cat=!!(e&&!e.custom);
  let name=e?exShown(e):'';
  if(!e&&o.q){const el=$('#sq');if(el)name=cleanName(el.value)}
  /* o.from: a starting point from the caller (a movement the watch named) — {name,pri,eq,t}; the form still asks. */
  const from=!e&&o.from?o.from:null;
  if(from&&from.name)name=cleanName(from.name);
  /* Two names — English and Ukrainian — when the form starts from a movement
     the watch named (Garmin has English names only) or edits one that already
     has both. Then the first field is the English one. */
  const two=!cat&&(!!from||!!(e&&e.custom&&e.uk&&e.uk!==e.name));
  if(two&&e)name=e.en||e.name;
  NX={id:e?e.id:null,cat,name,two,uk:two?((e&&e.uk)||(from&&from.uk)||''):null,pri:e?(e.pri||[]).slice():(from&&from.pri?from.pri.slice():[]),sec:e?(e.sec||[]).slice():[],
      eq:e?e.eq:(from&&from.eq)||null,t:e?e.t:(from&&from.t)||null,track:e?exTrack(e):null,note:(e&&ST.exNotes&&ST.exNotes[e.id]&&ST.exNotes[e.id].t)||'',
      locked:!!(e&&exHasHistory(e.id)),cb:o.cb||null,showSec:!!(e&&(e.sec||[]).length)};
  NX0=e?nxSnap():'';
  if(SHEET)closeSheet();
  /* A fresh form starts from what it was opened with, not from text left in
     an earlier one: the draft is only there to carry the typing over a
     restart of this same form. */
  formDraftDrop(nxDraftId());
  /* The form as it was opened rides in the screen's entry: iOS stops the app
     in the background, the next start puts the stack back (core/resume.js),
     and the form is drawn again from it — not as a blank page with no title.
     What was typed comes back from the form's draft (afterRenderEx). The
     caller's callback cannot be kept: after a restart Save returns to the
     screen under the form. */
  go('newEx',{nx:nxSeed(),nx0:NX0});
}
/* NX as plain data, for the screen's entry: everything but the callback. */
function nxSeed(){
  const o={};
  Object.keys(NX).forEach(function(k){if(k!=='cb')o[k]=Array.isArray(NX[k])?NX[k].slice():NX[k]});
  return o;
}
/* Write the form's draft now if typing is waiting for it (form-draft.js). */
function nxKeep(){if(typeof FORMT!=='undefined'&&FORMT)uiFormKeep()}
const nxDraftId=()=>'nx:'+(NX&&NX.id||'new');
/* The form drawn after a restart: NX is gone with the old page, the screen's
   entry still has it. -> true when the form can be drawn. */
function nxRestore(){
  const top=NAV.length?NAV[NAV.length-1]:null, p=top&&top.screen==='newEx'&&top.params?top.params:{};
  const n=p.nx;
  if(!n||typeof n!=='object'||typeof n.name!=='string'||!Array.isArray(n.pri)||!Array.isArray(n.sec))return false;
  if(n.id!=null&&(typeof n.id!=='string'||!exById(n.id)))return false;
  NX={id:n.id||null,cat:!!n.cat,name:n.name,two:!!n.two,uk:n.two?String(n.uk||''):null,
      pri:n.pri.filter(k=>typeof k==='string'),sec:n.sec.filter(k=>typeof k==='string'),
      eq:typeof n.eq==='string'?n.eq:null,t:typeof n.t==='string'?n.t:null,track:typeof n.track==='string'?n.track:null,
      note:typeof n.note==='string'?n.note:'',locked:!!n.locked,cb:null,showSec:!!n.showSec};
  NX0=typeof p.nx0==='string'?p.nx0:'';
  return true;
}
function nxReady(){
  return !!NX&&!!NX.name.trim()&&!!NX.track&&!!NX.eq&&!!NX.t&&(NX.pri.length>0||!trackVolume(NX.track))&&nxSnap()!==NX0;
}
function viewNewEx(){
  /* An entry kept before the form carried its context opens what is under it. */
  if(!NX&&!nxRestore())return navDropDead(/^newEx$/);
  const chips=(items,cur,fn,id)=>'<div id="'+id+'">'+uiChips(items,cur,fn)+'</div>';
  const sec=(title,body,note)=>'<div class="k-stack"><div class="k-sec">'+esc(title)+'</div>'+body+(note?'<p class="tiny dim">'+esc(note)+'</p>':'')+'</div>';
  /* One wrapping row in body order (chest, back, shoulders, arms, legs, core,
     neck): group captions only repeated the names, "Chest / Chest". */
  const musChips=(g)=>uiChips([].concat.apply([],MUS_GROUPS.map(G=>G.mus))
    .filter(k=>g==='pri'||NX.pri.indexOf(k)<0).map(k=>[k,mn(k)]),NX[g],g==='pri'?'nxPri':'nxSec');
  const body=uiStack(
    uiField({id:'nx_name',label:NX.two?t('exform.nameEn'):t('exform.name'),value:'',place:t('exform.namePlace'),oninput:'nxName(this.value)'}),
    NX.two?uiField({id:'nx_uk',label:t('exform.nameUk'),value:'',place:t('exform.nameUkPlace'),oninput:'nxUk(this.value)'}):'',
    sec(t('exform.track'),NX.locked?
        '<p class="sm" id="nx_track">'+esc(nxTrackName(NX.track))+'</p>':
        chips(NX_TRACKS.map(k=>[k,nxTrackName(k)]),NX.track,'nxTrack','nx_track'),
      NX.locked?t('exform.trackLocked'):NX.track?nxTrackHint(NX.track):t('exform.trackPick')),
    sec(t('exform.type'),chips([['compound',t('exform.type_compound')],['isolation',t('exform.type_isolation')]],NX.t,'nxType','nx_type'),NX.t==='compound'?t('exform.typeHint_compound'):NX.t==='isolation'?t('exform.typeHint_isolation'):''),
    sec(t('exform.eq'),chips(EX_EQ.map(k=>[k,eqLabel(k)]),NX.eq,'nxEq','nx_eq')),
    sec(trackVolume(NX.track||'wr')?t('exform.pri'):t('exform.priOpt'),'<div id="nx_pri" class="k-stack">'+musChips('pri')+'</div>',t('exform.priHint')),
    NX.showSec?sec(t('exform.sec'),'<div id="nx_sec" class="k-stack">'+musChips('sec')+'</div>',t('exform.secHint')):
      uiRow({label:t('exform.secAdd'),onclick:'nxShowSec()',chev:true,raw:false}),
    (NX.pri.indexOf('neck')>=0||NX.pri.indexOf('neckflex')>=0?'<p class="tiny dim">'+esc(tr('Для шиї застосунок завжди лишає запас щонайменше одне повторення.'))+'</p>':''),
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
function nxUk(v){NX.uk=v;nxSaveBtn()}
/* A choice made on the form goes into the screen's entry too, so a restart
   brings it back. The draft is written first: once the entry changes, the
   draft layer counts the form as left until afterRenderEx joins it again. */
function nxRedraw(){
  const y=window.scrollY, top=NAV.length?NAV[NAV.length-1]:null;
  if(top&&top.screen==='newEx'){nxKeep();top.params={nx:nxSeed(),nx0:NX0}}
  render();window.scrollTo(0,y);
}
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
  if(!NX.id&&!ownRoom('exercises')){nxKeep();proDoor('exercises');return}   // the place was taken meanwhile; what was typed stays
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
  uiFormDone(nxDraftId());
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
  if(!list.length)parts.push('<p class="muted sm">'+esc(tr('Нічого не знайдено.'))+'</p>',fltRescue('pick',q||'',m,eq));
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

/* ---------- the signed scale: its (i), the family card and its chart ----------
   Ivan, 15 Dec: «В гравітрона там мінусові данні -5 чи 13 кг це треба вказувати»,
   «Підтягування йде також або з власною вагою, або з додатковою або в гравітроні»,
   «Роби як вважаю за потрібним … буде професійно». */
function liftSignInfo(){
  return uiInfo({label:t('lift.signInfo'),onclick:'event.stopPropagation();event.preventDefault();liftSignSheet()'});
}
function liftSignSheet(){
  sheet('<h3>'+esc(t('lift.signTitle'))+'</h3><p class="sm">'+esc(t('lift.signWhat'))+'</p>'+
    '<p class="sm num">'+esc(t('lift.signPlus',{v:liftSgn(11,true),a:fmtNum(11)}))+'</p>'+
    '<p class="sm num">'+esc(t('lift.signZero',{v:liftSgn(0,true)}))+'</p>'+
    '<p class="sm num">'+esc(t('lift.signMinus',{v:liftSgn(-5,true),a:fmtNum(5)}))+'</p>'+
    '<p class="sm muted">'+esc(t('lift.signHow'))+'</p>');
}
const LIFT_FAM_KEY={pullup:'lift.famPullup',chinup:'lift.famChinup',dip:'lift.famDip'};
const liftKind=id=>t(exAsst(id)?'lift.kindAsst':(/weighted/.test(id)?'lift.kindAdd':'lift.kindBw'));
/* One line of strength across the ways the movement is loaded, shown on the
   page of each member once two of them have been trained (famBests). */
function exFamCard(id){
  const F=famBests(id); if(!F||!F.real)return'';
  const pts=F.series.map(p=>({l:fmtD(p.date),v:p.v}));
  const tile=(k,lab,v,unit,sub)=>'<div class="exrec" data-k="'+k+'"><span class="tiny dim">'+lab+'</span><b class="num">'+esc(v)+'<i>'+esc(unit)+'</i></b><span class="tiny dim">'+esc(sub)+'</span></div>';
  return'<div class="sectitle">'+esc(t(LIFT_FAM_KEY[F.fam]))+'</div><div class="card exfam" data-fam="'+esc(F.fam)+'">'+uiStack(
    '<div class="tiny dim">'+esc(t('lift.famNote'))+'</div>',
    '<div class="chartbox">'+liftSignChart(pts,t('exp.mE1rmBw'))+'</div>',
    '<div class="exrecs">'+
      tile('freal',esc(t('lift.real')),liftSgn(F.real.v,true),t('lift.setUnit',{reps:F.real.reps}),t('lift.kindDate',{kind:liftKind(F.real.exId),date:exDay(F.real.date)}))+
      (F.est?tile('fest',esc(t('lift.est'))+liftSignInfo(),t('lift.signKg',{v:liftSgn(F.est.sig,true)}),'',
        t('lift.from',{set:t('lift.set',{w:liftSgn(F.est.v,true),reps:F.est.reps}),date:exDay(F.est.date)})):'')+
    '</div>')+'</div>';
}
/* A line on the signed scale: the same look as lineChart (ui/charts.js), with
   0 — bodyweight — drawn as its own line, and the labels signed with a real
   minus and a plus, as every number on the scale is written. */
function liftSignChart(pts,label){
  if(pts.length<2)return'<p class="muted sm center" style="padding:18px 0">'+esc(t(pts.length?'lift.chartTwo':'exp.empty'))+'</p>';
  const W=320,H=130,L=44,R=8,T=12,B=22, v=pts.map(p=>p.v);
  const mn=Math.min.apply(null,v), mx=Math.max.apply(null,v), span=Math.max(mx-mn,2), pad=span*0.15;
  const y0=mn-pad, y1=mx+pad, X=i=>L+i*(W-L-R)/(pts.length-1), Y=x=>T+(1-(x-y0)/(y1-y0))*(H-T-B);
  const shown=0>y0&&0<y1?[0]:[]; [mx,mn].forEach(x=>{if(!shown.some(y=>Math.abs(Y(y)-Y(x))<13))shown.push(x)});   /* bodyweight first, then the top and the bottom where they do not overlap it */
  const g=shown.map(x=>{const y=Y(x).toFixed(1);return'<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width="'+(x===0?1:.5)+'" opacity="'+(x===0?.45:.18)+'"/>'+
    '<text x="'+(L-5)+'" y="'+(+y+3.5)+'" font-size="12" text-anchor="end" fill="var(--fg-3)">'+liftSgn(x,true)+'</text>'}).join('');
  const d=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ');
  const dots=pts.map((p,i)=>'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(i===pts.length-1?3.4:2)+'" fill="var(--hi)"/>').join('');
  const lb=[0,pts.length-1].map(i=>'<text x="'+X(i).toFixed(1)+'" y="'+(H-6)+'" font-size="12" text-anchor="'+(i?'end':'start')+'" fill="var(--fg-3)">'+esc(pts[i].l)+'</text>').join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(label)+'" style="color:var(--fg-2)">'+g+
    '<path d="'+d+' L '+X(pts.length-1).toFixed(1)+' '+(H-B)+' L '+L+' '+(H-B)+' Z" fill="var(--hi)" opacity=".06"/>'+
    '<path d="'+d+'" fill="none" stroke="var(--hi)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+dots+lb+'</svg>';
}
