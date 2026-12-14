/* OVERHUMAN — screen: progress
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: progress
   ============================================================ */
/* By weeks or by months — the person's choice, so it is kept rather than
   held in a variable that a reload empties (core/view.js). */
const PRANGE=()=>viewOf('prog.range','w')==='m'?'m':'w';
/* The week drawn on the body, with the muscle open under the chart outlined.
   Its own function so picking a column can redraw it in place. */
function progBody(){
  const wk=addDays(weekStart(today()),-7*VWK),v=weeklyVol(wk),vi=weeklyInd(wk);
  return bodyMap(bodyForWeek(v,vi),{sex:SEX(),sel:VUSER?VSEL:null,pick:'vcPick'})+
    '<div class="bmlg"><span><i class="p"></i>'+esc(tr('Свої сети'))+'</span><span><i class="s"></i>'+esc(tr('Лише як допоміжний'))+'</span>'+
    (VUSER&&VSEL?'<span><i class="o"></i>'+esc(tr(mn(VSEL)))+'</span>':'')+'</div>';
}
/* The week's volume card: chart, body and its own ‹ › — redrawn in place. */
function progVolHTML(){
  const wk=addDays(weekStart(today()),-7*VWK),v=weeklyVol(wk),vi=weeklyInd(wk);
  const ks=Object.keys(MUS).filter(k=>v[k]||vi[k]||!MUS[k].opt);
  /* The same numbers as the bars under it, as a picture: what this week has
     actually been spent on, readable without going down the list. */
  const wl=VWK?fmtD(wk)+' – '+fmtD(addDays(wk,6)):tr('Цей тиждень');
  const head='<div class="vcweek"><button class="iconbtn sm" aria-label="Попередній тиждень" data-k="vc-prev" onclick="vcWeek(1,this)">'+icon('back',16)+'</button>'+
    '<b>'+esc(wl)+'</b><button class="iconbtn sm" aria-label="Наступний тиждень" data-k="vc-next" onclick="vcWeek(-1,this)" '+(VWK?'':'disabled')+'>'+icon('fwd',16)+'</button></div>';
  /* the zone bars or the radar, when the person picked one of them (ui/charts.js musVolProg; Ivan, 14 Dec) */
  const look=musLook('prog'); if(look!=='cols')return musVolProg(look,wk,v,vi,head);
  return volChart(v,vi,ks,{head})+'<div class="vcbody">'+progBody()+'</div>';
}
/* The trend card. Both modes draw the same parts — two charts of one height
   and the note — so the card keeps its height when the mode changes. */
function progTrendHTML(){
  let h='<div class="row wrap tiny" style="margin-bottom:8px">'+
     '<button class="pill '+(PRANGE()==='w'?'acc':'')+'" onclick="progRange(\'w\',this)">По тижнях</button>'+
     '<button class="pill '+(PRANGE()==='m'?'acc':'')+'" onclick="progRange(\'m\',this)">По місяцях</button></div>';
  if(PRANGE()==='w'){
    const h12=weekHistory(10);
    h+='<div class="tiny dim" style="margin-bottom:4px">Стимулюючі повтори'+abbrInfo('STIM')+'</div><div class="chartbox">'+
      barChart(h12.map(x=>({l:fmtD(x.ws),v:x.stim})),{label:'Стимулюючі повтори по тижнях'})+'</div>'+
      '<div class="tiny dim" style="margin:12px 0 4px">Робочі сети</div><div class="chartbox">'+
      barChart(h12.map(x=>({l:fmtD(x.ws),v:x.sets,c:'color-mix(in srgb,var(--hi) 55%,transparent)'})),{label:'Сети по тижнях'})+'</div>';
  } else {
    const mh=monthHistory(6);
    h+='<div class="tiny dim" style="margin-bottom:4px">Стимулюючі повтори'+abbrInfo('STIM')+'</div><div class="chartbox">'+
      barChart(mh.map(x=>({l:x.label,v:x.stim})),{label:'Стимулюючі повтори по місяцях'})+'</div>'+
      '<div class="tiny dim" style="margin:12px 0 4px">Тренувань</div><div class="chartbox">'+
      barChart(mh.map(x=>({l:x.label,v:x.n,c:'color-mix(in srgb,var(--hi) 55%,transparent)'})),{label:'Тренувань по місяцях'})+'</div>';
  }
  return h+'<p class="tiny muted" style="margin:10px 0 0">Стимулюючі повтори — останні пʼять перед відмовою в кожному сеті, пораховані з RIR. '+
     'Сети без RIR у це число не входять.</p>';
}
/* A switch redraws only its own card, and the switch stays under the finger. */
function progRange(r,el){
  viewSet('prog.range',r==='m'?'m':'w');
  uiKeep(el,()=>uiRedraw('progtrend',progTrendHTML())||render());
}
/* Volume this week (body map, radar, sets against MEV / MRV and the block's week):
   one function, drawn by Progress and, in the new design, on top of Analytics · Overall. */
function progVolBlock(){return'<div class="sectitle">'+t('dist.weekVol')+'</div><div class="ml-box">'+musLookSeg('prog')+'<div class="'+(musLook('prog')==='cols'?'card':'ml-box')+'" id="progvol">'+progVolHTML()+'</div></div>'}
function viewProg(){
  let h=uiTitle(esc(tr('Прогрес')));

  const c=coach();
  /* The week in review: one row, a screen of its own behind it. */
  h+=weeklyOpenRow();
  h+=statsOpenRow();
  h+='<div class="sectitle">Аналіз</div>'+
     coachNotes(c,{empty:'<div class="card"><p class="muted sm" style="margin:0">Поки нема що сказати: мало даних.</p></div>'});

  h+=progVolBlock();
  h+='<div class="sectitle">Динаміка</div><div class="card" id="progtrend">'+progTrendHTML()+'</div>';
  /* the new design: the twelve-week chart moves here from More, without its Weight mode (R3, Ivan 10 Dec) */
  if(ndOn())h+=meChart({noWeight:true});

  /* What is trained now by default; the whole history behind one tap. A summary first: how many are rising,
     holding, falling or too new to tell, and the first few rows; the whole list opens on a tap and stays open
     (viewOf 'prog.exOpen'). Drawn inside #progex so a tap redraws this part alone (uiKeep). */
  h+='<div class="sectitle">'+esc(t('prog.title'))+'</div><div id="progex">'+progExHTML()+'</div>';

  const fa=failAudit(28);
  if(fa.tot)h+='<div class="sectitle">Сети до відмови · 28 днів</div><div class="card">'+
    '<div class="spread"><div class="readout"><b class="num">'+Math.round(fa.pf)+'%</b><span>до відмови</span></div>'+
    '<div class="readout"><b class="num">'+fa.fail+'</b><span>з '+fa.tot+' сетів</span></div></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Нижче цільового RIR'+abbrInfo('RIR')+': '+Math.round(fa.po)+'% сетів.'+
    (fa.unrated?' Без RIR: '+fa.unrated+' сетів — вони не оцінюються.':'')+'</p></div>';
  return h;
}

const PEX_TOP=5;          /* rows shown while the list is closed */
const PEXOPEN=()=>viewOf('prog.exOpen',0)===1;
function progExHTML(){
  const allEx_=!!ST.settings.exProgAll, rows=exProgressList(allEx_), open=PEXOPEN();
  let h='<div id="expscope">'+uiChips([['cur',t('prog.current')],['all',t('prog.all')]],allEx_?'all':'cur','exProgScope')+'</div>';
  if(!rows.length)return h+'<p class="muted sm">'+esc(allEx_?t('prog.none'):t('prog.noneCurrent'))+'</p>';
  const cnt={up:0,flat:0,down:0,new:0};rows.forEach(r=>{cnt[r.dir]++});
  const cell=(k,l)=>'<div class="readout" data-n="'+k+'"><b class="num">'+cnt[k]+'</b><span>'+esc(l)+'</span></div>';
  h+='<div class="card pexsum"><div class="spread">'+cell('up',t('prog.up'))+cell('flat',t('prog.flat'))+cell('down',t('prog.down'))+cell('new',t('prog.fewShort'))+'</div></div>';
  const head={up:t('prog.up'),flat:t('prog.flat'),down:t('prog.down'),new:t('prog.few')};
  const shown=open?rows:rows.slice(0,PEX_TOP);
  let cur='';
  shown.forEach((r,i)=>{
    if(r.dir!==cur){h+=(cur?'</div>':'')+'<div class="tiny dim" style="margin:12px 2px 6px">'+esc(head[r.dir])+'</div><div class="card" data-dir="'+r.dir+'">';cur=r.dir}
    /* a movement the rule cannot read says what it has in the rule's own window */
    /* the two numbers the exercise page shows (liftBests), then what the trend is read from */
    const line=liftLine(liftBests(r.id))+' · '+(r.dir!=='new'?t('lift.sessions',{n:r.n}):
      r.late?t('lift.fewOld',{date:fmtD(r.last)}):t('lift.fewCount',{n:r.n,need:LIFT_MIN}));
    h+='<div class="lrow" data-ex="'+esc(r.id)+'"><button class="grow" style="text-align:left" onclick="go(\'ex\',{id:\''+esc(r.id)+'\'})">'+
      '<span class="nm sm">'+usr(exNameIn(exById(r.id)))+'</span><div class="tiny dim num">'+esc(line)+(i===0?abbrInfo('E1RM'):'')+'</div></button>'+
      (r.d==null?'':'<span class="pill '+(r.dir==='up'?'ok':r.dir==='down'?'bad':'')+'">'+esc(fmtSigned(r.d,1))+'%</span>')+'</div>';
  });
  h+='</div>';
  if(rows.length>PEX_TOP)h+='<button type="button" class="btn block pextog" data-k="pextog" aria-expanded="'+open+'" onclick="progExToggle(this)">'+
    esc(open?t('prog.showLess'):t('prog.showAll',{n:rows.length}))+'</button>';
  return h;
}
function exProgScope(v,el){ST.settings.exProgAll=v==='all';save();uiKeep(el,()=>uiRedraw('progex',progExHTML())||render())}
function progExToggle(el){viewSet('prog.exOpen',PEXOPEN()?0:1);uiKeep(el,()=>uiRedraw('progex',progExHTML())||render())}
