/* OVERHUMAN — screen: progress
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: progress
   ============================================================ */
let PRANGE='w';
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
  return volChart(v,vi,ks,{head})+'<div class="vcbody">'+progBody()+'</div>';
}
/* The trend card. Both modes draw the same parts — two charts of one height
   and the note — so the card keeps its height when the mode changes. */
function progTrendHTML(){
  let h='<div class="row wrap tiny" style="margin-bottom:8px">'+
     '<button class="pill '+(PRANGE==='w'?'acc':'')+'" onclick="progRange(\'w\',this)">По тижнях</button>'+
     '<button class="pill '+(PRANGE==='m'?'acc':'')+'" onclick="progRange(\'m\',this)">По місяцях</button></div>';
  if(PRANGE==='w'){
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
  PRANGE=r;
  uiKeep(el,()=>uiRedraw('progtrend',progTrendHTML())||render());
}
function viewProg(){
  let h='<h2 class="ptitle">Прогрес</h2>';

  const c=coach();
  /* The week in review: one row, a screen of its own behind it. */
  h+=weeklyOpenRow();
  h+=statsOpenRow();
  h+='<div class="sectitle">Аналіз</div>'+
     coachNotes(c,{empty:'<div class="card"><p class="muted sm" style="margin:0">Поки нема що сказати: мало даних.</p></div>'});

  h+='<div class="sectitle">Обʼєм за тиждень</div><div class="card" id="progvol">'+progVolHTML()+'</div>';
  h+='<div class="sectitle">Динаміка</div><div class="card" id="progtrend">'+progTrendHTML()+'</div>';

  const used=allEx().filter(e=>ST.sessions.some(s=>s.entries.some(x=>x.exId===e.id)));
  h+='<div class="sectitle">Прогрес по вправах</div>';
  if(!used.length)h+='<p class="muted sm">Записів ще немає.</p>';
  else{
    h+='<div class="card">'+used.map((e,ei)=>{
      const tr6=exTrend(e.id,6);
      const first=tr6[0]?tr6[0].e1rm:0,last=tr6[tr6.length-1]?tr6[tr6.length-1].e1rm:0;
      const d=first?((last-first)/first*100):0;
      /* The movement in the reader's language (a lifter's own one as typed),
         the numbers written the language's way, the change with a real minus. */
      return'<div class="lrow"><button class="grow" style="text-align:left" onclick="go(\'ex\',{id:\''+e.id+'\'})">'+
        '<span class="nm sm">'+usr(exNameIn(e))+'</span><div class="tiny dim num">'+esc(t('prog.e1rm'))+(ei===0?abbrInfo('E1RM'):'')+' '+
        esc(t('prog.e1rmLine',{kg:fmtFix(last,1),n:tr6.length}))+'</div></button>'+
        '<span class="pill '+(d>1?'ok':(d<-1?'bad':''))+'">'+esc(fmtSigned(d,1))+'%'+'</span></div>';
    }).join('')+'</div>';
  }

  const fa=failAudit(28);
  if(fa.tot)h+='<div class="sectitle">Сети до відмови · 28 днів</div><div class="card">'+
    '<div class="spread"><div class="readout"><b class="num">'+Math.round(fa.pf)+'%</b><span>до відмови</span></div>'+
    '<div class="readout"><b class="num">'+fa.fail+'</b><span>з '+fa.tot+' сетів</span></div></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Нижче цільового RIR'+abbrInfo('RIR')+': '+Math.round(fa.po)+'% сетів.'+
    (fa.unrated?' Без RIR: '+fa.unrated+' сетів — вони не оцінюються.':'')+'</p></div>';
  return h;
}
