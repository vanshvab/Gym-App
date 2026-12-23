/* OVERHUMAN — the plan screens in the first run's look: a PROPOSAL for the owner's pictures, not shipped.
   Import, history, all programs, a program and the plan editor, in the family of ui/screen-onboard-start.js. */
const LK=true;
const lkHead=(back,right)=>'<div class="fs-qh"><button type="button" class="fs-back" aria-label="'+esc(t('crew.back'))+'" onclick="'+back+'">'+icon('back',22)+'</button><span class="lk-r">'+(right||'')+'</span></div>';
const lkRow=(ic,label,sub,js)=>'<button type="button" class="fs-row lk-row" onclick="'+js+'"><span class="fs-wic">'+icon(ic,20)+'</span><span class="fs-wt"><b>'+esc(label)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+icon('fwd',18)+'</button>';
const lkPage=(cls,h)=>'<div class="obn fs lk '+cls+'">'+h+'</div>';
/* legs are looked at from the hips down: a day of legs, or a leg muscle, shows the lower half of the figure */
const LK_LEGS=['quads','hams','glutes','calves','adductors'];
const lkBody=(w,side,low,how)=>'<span class="lk-fig'+(low?' low':'')+'" aria-hidden="true">'+fsFig(w,side,SEX()||'m',low?'small':how)+'</span>';
const lkFig=(slots,how,side)=>{const w=fsMus(slots),n=Object.keys(w).filter(k=>w[k]===2),l=n.filter(k=>LK_LEGS.indexOf(k)>=0).length;return lkBody(w,side||fsSide(w),l>n.length/2,how)};
const lkMusFig=mus=>{const w={};mus.forEach(k=>w[k]=2);return lkBody(w,mus[0]==='triceps'?'b':fsSide(w),LK_LEGS.indexOf(mus[0])>=0)};

function lkImport(){
  const first=!!onboardStep();
  return lkPage('',lkHead('navBack()')+'<h1 class="fs-h1">'+esc(t('look.imT'))+'</h1><p class="fs-sub">'+esc(t('look.imS'))+'</p>'+
    (PIMP&&PIMP.read?piReadHtml():'<section class="lk-hero lk-im"><span class="lk-paper" aria-hidden="true"><i><u></u><u></u><u></u></i><i>'+[3,4,3,5].map(n=>'<em>'+'<u></u>'.repeat(n)+'</em>').join('')+'</i></span>'+lkFig([{exId:'s_bench_press'},{exId:'s_back_squat'},{exId:'s_dumbbell_curl'}])+
      '<div class="lk-cap"><b class="fs-t">'+esc(t('look.imH'))+'</b><small>'+esc(t('look.imP'))+'</small></div>'+
      '<button type="button" class="k-btn fs-go" onclick="piPickFile()">'+icon('upload',20)+'<span>'+esc(t('look.pick'))+'</span></button><small class="lk-fmt">'+esc(t('look.imF'))+'</small></section>'+
      '<div class="lk-paste"><textarea id="pi_in" rows="1" aria-label="'+esc(t('look.paste'))+'" placeholder="'+esc(t('look.paste'))+'" oninput="piSense(this.value)"></textarea><button type="button" class="pipbtn" id="pi_go" onclick="piPasteOrRead()">'+esc(t('look.pasteGo'))+'</button></div>')+
    '<input type="file" id="pi_file" hidden multiple onchange="piFile(this)">'+
    '<div class="fs-list">'+(first?planDraftCard()+lkRow('edit',t('start.scratch'),t('start.scratchS'),'mbQuick()'):'')+
      lkRow('clock',t('look.hiT'),'Hevy, Strong, Garmin',first?'fsHist()':'importFilesSheet()')+lkRow('download',t('look.bak'),t('look.bakS'),'importSheet()')+'</div>');
}

/* one screen for the history: the files are chosen on it; how an app exports is one tap away */
function lkHist(){
  const n=ST.sessions.filter(s=>s.imp||s.hevy).length, last=lastImport('workouts');
  const src=[['Hevy',t('look.a_hevy'),'hevy'],['Garmin',t('look.a_garmin'),'garmin'],['MacroFactor',t('look.a_mf'),'mf'],[t('look.a_oth'),t('look.a_othS'),'oth']];
  const fig=lkFig([{exId:'s_back_squat'},{exId:'s_lat_pulldown'},{exId:'s_dumbbell_curl'}]);
  const h=t=>'<section class="lk-hero'+(n?' done':'')+'">'+lkBars()+fig+t+'</section>';
  return lkPage('',lkHead('fsHistBack()')+'<h1 class="fs-h1">'+esc(t('look.hiT'))+'</h1><p class="fs-sub">'+esc(t('look.hiS'))+'</p>'+
    (n?h('<div class="lk-cap"><b class="lk-n">'+fmtNum(n)+'</b><small>'+esc(t('look.hiN',{n}))+'</small></div><button type="button" class="k-btn fs-go" onclick="obSet(\'imp\')"><span>'+esc(t('look.hiGo'))+'</span></button>')+
        '<div class="fs-list">'+lkRow('plus',t('look.hiMore'),t('look.hiMoreS'),'importPick()')+(last?lkRow('repeat',t('look.hiRe'),t('look.hiReS'),'obRedoImport()')+lkRow('undo',t('look.hiUn'),t('look.hiUnS'),'obUndoImport()'):'')+'</div>'
      :h('<div class="lk-cap"><b class="fs-t">'+esc(t('look.hiH'))+'</b><small>'+esc(t('look.hiP'))+'</small></div><button type="button" class="k-btn fs-go" onclick="importPick()">'+icon('upload',20)+'<span>'+esc(t('look.pick'))+'</span></button>')+
        '<h2 class="fs-h2">'+esc(t('look.hiW'))+'</h2><div class="lk-grid">'+src.map(x=>'<button type="button" class="lk-src"><b>'+esc(x[0])+'</b><small>'+esc(x[1])+'</small>'+icon('fwd',16)+'</button>').join('')+'</div>')+
    '<input type="file" multiple id="imp_f" hidden onchange="importPicked(this)">');
}
const lkBars=()=>'<span class="lk-bars" aria-hidden="true">'+[22,30,27,38,44,41,54,62,58,74,82].map(x=>'<i style="height:'+x+'%"></i>').join('')+'</span>';

const lkDays=(cur,fn,any)=>'<div class="lk-days" role="group" aria-label="'+esc(t('look.liDays'))+'">'+(any?'<button type="button" class="any" aria-pressed="'+!cur+'" onclick="LIBDAYS=0;render()">'+esc(t('look.any'))+'</button>':'')+
  [2,3,4,5,6].map(n=>'<button type="button" aria-pressed="'+(cur===n)+'" onclick="'+fn+'('+n+')">'+n+'</button>').join('')+'</div>';
const lkFreq=r=>{const f=['chest','back','quads','hams','sdelt','biceps','triceps','calves'].map(k=>r.freq[k]&&r.freq[k][1]).filter(Boolean),lo=Math.min(...f),hi=Math.max(...f);
  return t(r.dropped&&r.dropped.length?'look.fqRest':'look.fqAll',{n:lo===hi?lo:lo+'–'+hi})};
/* a focus, in the first run's own name for a program where it has one */
const lkName=id=>FS_DYN.indexOf('start.n_'+id)>=0?obnT('start.n_'+id):programName(id,null);
function lkCard(p){
  const r=programPlan(p.id,null,progPer(p)), d0=r.days[p.id==='ppl6'?1:0].slots, whole=/fb|bw|yard3/.test(p.id);
  return'<button type="button" class="lk-prog'+(whole?' whole':'')+'" onclick="libPick(\''+p.id+'\')">'+(whole?lkBody(fsMus(d0),'f',false,'small'):lkFig(d0))+'<span class="lk-pd"><b class="fs-n">'+r.n+'</b><small>'+esc(fsUnit('start.perWk',r.n))+'</small></span>'+
    '<span class="fs-wt"><b class="fs-t">'+esc(lkName(p.id))+'</b><small>'+esc(lkFreq(r))+'</small><small>'+esc(t('look.min',{n:timeRange(r.days)}))+'</small></span></button>';
}
function lkLib(){
  const n=LIBDAYS, S=PROGRAMS.find(x=>x.spec), srt=(a,b)=>n?((b.per===n)-(a.per===n)):0, L=h=>PROGRAMS.filter(x=>!x.spec&&!!x.home===h).sort(srt), fper=progPer(S);
  return lkPage('',lkHead('navBack()')+'<h1 class="fs-h1">'+esc(t('look.liT'))+'</h1>'+
    '<button type="button" class="fs-row adv lk-row" onclick="obnGo(\'goal\')"><span class="fs-wic">'+icon('clipboardPlus',22)+'</span><span class="fs-wt"><b>'+esc(t('look.meT'))+'</b><small>'+esc(t('look.meS'))+'</small></span>'+icon('fwd',18)+'</button>'+
    '<div class="lk-dayl"><span>'+esc(t('look.liDays'))+'</span>'+lkDays(n,'libDays',true)+'</div>'+
    '<h2 class="fs-h2">'+esc(t('look.liGym'))+'</h2><div class="lk-progs">'+L(false).map(lkCard).join('')+'</div>'+
    '<h2 class="fs-h2" id="libfocus">'+esc(t('look.liFoc'))+'</h2><div class="lk-foc">'+Object.keys(FOCUS).map(k=>{const f=focusFreq(k,programPlan(S.id,k,fper).days);
      return'<button type="button" onclick="libPick(\''+S.id+'\',\''+k+'\')">'+lkMusFig(FOCUS[k].mus)+'<span class="fs-wt"><b>'+esc(tr(FOCUS[k].n))+'</b><small>'+esc(t('look.foc',{n:f.lo}))+'</small></span></button>'}).join('')+'</div>'+
    '<h2 class="fs-h2">'+esc(t('look.liHome'))+'</h2><div class="lk-progs">'+L(true).map(lkCard).join('')+'</div>');
}

let LK_OPEN=0;
function lkProgram(p){
  const P=progById(p.id), focus=P.spec?PFOCUS:null, per=progPer(P), TM=viewOf('libMin',0), plan=programPlan(P.id,focus,per), fit=programFit(plan.days,TM), days=fit.days;
  const fc=rampForecast(days), sets=d=>sum(d.slots.map(s=>s.sets));
  const pm=by=>'<button type="button" aria-label="'+esc(by<0?t('start.less'):t('start.more'))+'"'+(plan.n+by<2||plan.n+by>6?' disabled':'')+' onclick="progDays('+(plan.n+by)+')">'+icon(by<0?'minus':'plus',20)+'</button>';
  return lkPage('fs-q',lkHead('libBack()')+
    '<section class="lk-hero lk-top">'+lkFig([].concat(...days.map(d=>d.slots)))+'<span class="fs-days"><span class="fs-pm">'+pm(-1)+'<b class="fs-n">'+plan.n+'</b>'+pm(1)+'</span><small>'+esc(fsUnit('start.perWk',plan.n))+'</small></span>'+
      '<div class="lk-cap"><h1 class="fs-t">'+esc(focus?programName(P.id,focus):lkName(P.id))+'</h1><small>'+esc(lkFreq(plan))+'</small></div>'+fsWeek({per:plan.n})+'</section>'+
    '<div class="fs-time lk-time" role="group" aria-label="'+esc(t('start.time'))+'">'+[0].concat(TIME_CHOICES).map(m=>'<button type="button" aria-pressed="'+(m===TM)+'" onclick="progMin('+m+')">'+(m||esc(t('look.noLim')))+'</button>').join('')+'<span>'+esc(t('start.min'))+'</span></div>'+
    (plan.same?'':rebuildNote(plan))+timeFitNote(fit,TM)+
    '<div class="lk-week">'+days.map((d,i)=>{const on=LK_OPEN===i;
      return'<section class="lk-day'+(on?' on':'')+'"><button type="button" class="lk-dh" aria-expanded="'+on+'" onclick="LK_OPEN='+(on?-1:i)+';render()">'+lkFig(d.slots)+'<span class="fs-wt"><b>'+esc(tr(d.name))+'</b><small>'+esc(t('look.dayS',{s:t('start.sets',{n:sets(d)}),m:Math.round(fit.minutes[i])}))+'</small></span>'+icon(on?'up':'down',18)+'</button>'+
        (on?d.slots.map(s=>'<button type="button" class="lk-ex" onclick="go(\'ex\',{id:\''+s.exId+'\'})">'+exPic(exById(s.exId),40,{fig:1})+'<span>'+esc(exTitle(s.exId))+'</span><b>'+s.sets+' × '+s.repLow+'–'+s.repHigh+'</b></button>').join(''):'')+'</section>'}).join('')+'</div>'+
    '<div class="fs-list">'+lkRow('meso',t('look.vol'),t('look.volS'),'')+lkRow('info',t('look.why'),'','')+'</div>'+
    '<div class="fs-foot fs-stick lk-foot"><button type="button" class="k-btn fs-go" onclick="startProgram(\''+P.id+'\')">'+esc(t('look.prGo'))+'</button><button type="button" class="k-btn ghost" onclick="editProgram(\''+P.id+'\')">'+esc(t('look.prEd'))+'</button></div>');
}

function lkEditor(){
  if(!MB&&!mbResume())newBuilder();
  mbKeep();
  const all=[].concat(...MB.days.map(d=>d.slots));
  return lkPage('fs-q',lkHead('mbLater()','<button type="button" class="fs-back lk-del" aria-label="'+esc(t('look.name'))+'" onclick="mbDiscardSheet()">'+icon('trash',20)+'</button>')+
    '<section class="lk-hero lk-ed">'+lkFig(all)+'<input type="text" id="mb_name" class="fs-t" aria-label="'+esc(t('look.name'))+'" value="'+esc(MB.name)+'" placeholder="'+esc(t('look.my'))+'" oninput="MB.name=this.value"><div class="lk-dayl"><span>'+esc(t('look.liDays'))+'</span>'+lkDays(MB.days.length,'mbDays')+'</div></section>'+
    fixesNote(MB.fixes)+(MB.rb?rebuildNote(MB.rb):'')+
    MB.days.map((d,di)=>'<section class="lk-day on"><div class="lk-dh">'+lkFig(d.slots)+'<input type="text" aria-label="'+esc(t('a11y.dayName'))+'" value="'+esc(d.name)+'" oninput="MB.days['+di+'].name=this.value"><button type="button" class="lk-x" aria-label="x" onclick="MB.days.splice('+di+',1);render()">'+icon('trash',18)+'</button></div>'+
      d.slots.map((s,si)=>{const at='MB.days['+di+'].slots['+si+']', box=(k,v,lo,hi)=>'<input class="lk-nb" type="number" inputmode="numeric" min="'+lo+'" max="'+hi+'" value="'+v+'" oninput="'+at+'.'+k+'=clamp(+this.value||1,'+lo+','+hi+')" onchange="mbDerived()">';
        return'<div class="lk-edx"><button type="button" class="lk-edn" onclick="go(\'ex\',{id:\''+s.exId+'\'})">'+exPic(exById(s.exId),48,{fig:1})+'<span>'+esc(exTitle(s.exId))+'</span></button><div class="lk-nums">'+box('sets',s.sets,1,8)+'<i>×</i>'+box('repLow',s.repLow,1,30)+'<i>–</i>'+box('repHigh',s.repHigh,1,50)+
          '<span></span><button type="button" class="lk-x" aria-label="swap" onclick="mbSwap('+di+','+si+')">'+icon('repeat',18)+'</button><button type="button" class="lk-x" aria-label="x" onclick="MB.days['+di+'].slots.splice('+si+',1);render()">'+icon('trash',18)+'</button></div></div>'}).join('')+
      '<button type="button" class="lk-add" onclick="pickExercise(function(id){mbAdd('+di+',id)})">'+icon('plus',20)+esc(t('look.add'))+'</button></section>').join('')+
    '<button type="button" class="lk-add out" onclick="MB.days.push({name:\'\',slots:[]});render()">'+icon('plus',20)+esc(t('look.addDay'))+'</button>'+
    '<div class="fs-list">'+lkRow('target',t('look.prio'),'',"go('planPrio',{id:''})")+'</div><div id="mb_derived">'+mbDerivedHtml()+'</div>'+
    '<div class="fs-foot fs-stick"><button type="button" class="k-btn fs-go" onclick="mbNext()">'+esc(t('look.next'))+'</button></div>');
}

/* the optional last step of "Build me a plan": what the separate form asked and nothing else did */
function lkExact(){
  const s=draftState(), seg=(L,cur,fn)=>'<div class="fs-time lk-seg">'+L.map(x=>'<button type="button" aria-pressed="'+(String(x[0])===String(cur))+'" onclick="'+fn+'(\''+x[0]+'\')">'+esc(x[1])+'</button>').join('')+'</div>';
  const bar='<div class="fs-qh"><button type="button" class="fs-back">'+icon('back',22)+'</button><span class="fs-prog">'+[1,1,1,1,0,0].map(x=>'<i'+(x?' class="on"':'')+'></i>').join('')+'</span></div>';
  return lkPage('fs-q',bar+'<h1 class="fs-h1">'+esc(t('look.exT'))+'</h1><p class="fs-sub">'+esc(t('look.exS'))+'</p>'+
    '<h2 class="fs-qt">'+esc(t('look.exMin'))+'</h2>'+seg(DRAFT_MIN.map(n=>[n,n]),s.min,'draftMin')+
    '<h2 class="fs-qt">'+esc(t('look.exLv'))+'</h2>'+seg([['new',t('draft.lvNew')],['mid',t('draft.lvMid')],['adv',t('draft.lvAdv')]],s.level,'draftLevel')+
    '<h2 class="fs-qt">'+esc(t('look.exPr'))+'</h2><div class="lk-mus">'+Object.keys(MUS).filter(k=>!MUS[k].opt&&draftFocus(k)).map(k=>'<button type="button" aria-pressed="'+(s.prio.indexOf(k)>=0)+'" onclick="draftPrio(\''+k+'\')">'+lkMusFig([k])+'<span>'+esc(tr(mn(k)))+'</span></button>').join('')+'</div>'+
    '<div class="fs-foot fs-stick"><button type="button" class="k-btn fs-go">'+esc(t('look.exGo'))+'</button><button type="button" class="k-btn ghost">'+esc(t('start.skip'))+'</button></div>');
}
