/* OVERHUMAN — water, drawn
   A bottle that fills and a row of glasses, because the point of this
   tracker is to be looked at: a number alone does not tell you at a glance
   whether today is going well, and a column of millilitres is a spreadsheet.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The bottle: a real silhouette — cap, neck, rounded shoulders — with the
   water clipped to it, a gradient for depth, a surface that moves, and
   quarter marks on the glass. The water stays water-coloured past the goal;
   reaching it is marked with a check, not by turning the water green. */
const WB_BODY='M31 24 L31 29 C31 35 12 37 12 52 L12 130 Q12 144 26 144 L54 144 Q68 144 68 130 L68 52 C68 37 49 35 49 29 L49 24 Z';
function waterBottle(ml,goal){
  const pct=goal>0?Math.max(0,Math.min(1,ml/goal)):0, done=goal>0&&ml>=goal;
  const id='wb'+(waterBottle.n=(waterBottle.n||0)+1);
  const y0=40, y1=144, top=y1-(y1-y0)*pct;
  /* one period of the surface is 40 units; the path is drawn over twice the
     width so sliding it by one period loops seamlessly */
  let wave='M-40 '+top.toFixed(1);
  for(let x=-40;x<120;x+=40)wave+=' q10 -3.2 20 0 q10 3.2 20 0';
  wave+=' L120 150 L-40 150 Z';
  let ticks='';[.25,.5,.75].forEach(f=>{const y=(y1-(y1-y0)*f).toFixed(1);ticks+='<line x1="60" x2="66" y1="'+y+'" y2="'+y+'"/>'});
  return'<svg class="wbot" viewBox="0 0 80 150" role="img" aria-label="'+esc(tr('Вода'))+' '+fmtNum(fnum(ml))+' / '+fmtNum(fnum(goal))+'">'+
    '<defs><clipPath id="'+id+'c"><path d="'+WB_BODY+'"/></clipPath>'+
      '<linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#1f6fe5"/></linearGradient>'+
      '<linearGradient id="'+id+'s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".25" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'+
    /* cap with ridges */
    '<rect x="29" y="2" width="22" height="14" rx="4" class="wbcap"/>'+
    '<path d="M33 5v8M37 5v8M41 5v8M45 5v8" class="wbrid"/>'+
    '<rect x="31" y="15" width="18" height="10" rx="2" class="wbneck"/>'+
    /* empty glass */
    '<path d="'+WB_BODY+'" class="wbglass"/>'+
    /* water */
    (pct>0?'<g clip-path="url(#'+id+'c)"><path class="wbwave" d="'+wave+'" fill="url(#'+id+'g)"/>'+
      '<path class="wbwave b" d="'+wave+'" fill="url(#'+id+'g)" opacity=".45"/></g>':'')+
    /* shine and marks over everything */
    '<path d="'+WB_BODY+'" fill="url(#'+id+'s)"/>'+
    '<g class="wbtick">'+ticks+'</g>'+
    '<path d="'+WB_BODY+'" class="wbline"/>'+
    (done?'<g transform="translate(52 118)"><circle r="11" class="wbok"/><path d="M-5 0l3.5 3.5L5.5-4" class="wbokm"/></g>':'')+
    '</svg>';
}
/* The glasses: tumblers, narrower at the foot, each filled to what was
   drunk of it, the half-finished one half full. Over about a dozen the row
   stops being countable, so past that the bottle carries it alone. */
function waterGlasses(ml,goal,serve){
  if(!(goal>0)||!(serve>0))return'';
  const n=Math.ceil(goal/serve);
  if(n>14)return'';
  let h='<div class="wglasses">';
  for(let i=0;i<n;i++){
    const f=Math.max(0,Math.min(1,(ml-i*serve)/serve)), y=4+24*(1-f);
    h+='<svg class="wg" viewBox="0 0 20 30" aria-hidden="true"><defs><clipPath id="wgc'+i+'"><path d="M2 3 L18 3 L16 27 Q16 28 15 28 L5 28 Q4 28 4 27 Z"/></clipPath></defs>'+
      '<path d="M2 3 L18 3 L16 27 Q16 28 15 28 L5 28 Q4 28 4 27 Z" class="wgg"/>'+
      (f>0?'<rect x="0" y="'+y.toFixed(1)+'" width="20" height="30" clip-path="url(#wgc'+i+')" class="wgw'+(f<1?' part':'')+'"/>':'')+
      '<path d="M2 3 L18 3 L16 27 Q16 28 15 28 L5 28 Q4 28 4 27 Z" class="wgl"/></svg>';
  }
  return h+'</div>';
}

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. */
function waterCard(){
  if(!waterOn())return'';
  /* The screen's open day (screen-food.js), not today: water drunk
     yesterday is entered on yesterday. Nothing is drunk on a day ahead. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), serve=waterState().serve;
  const left=Math.max(0,goal-ml);
  let h='<div class="sectitle">Вода</div><div class="card"><div class="wrow">'+
    '<div class="wleft">'+waterBottle(ml,goal)+'</div>'+
    '<div class="grow">'+
      '<div class="readout"><b class="num">'+fmtNum(fnum(ml))+'</b><span>'+
        /* "/ 2500 ml" rather than "з 2500 мл": the preposition would need a
           two-letter dictionary key, which is the kind that matches inside other
           words. The slash says the same thing in both languages. */
        (goal>0?'/ '+fmtNum(fnum(goal))+' мл':'мл сьогодні')+'</span></div>'+
      '<div class="tiny dim" style="margin-top:2px">'+
        (left>0?fmtNum(fnum(left))+' мл лишилось':'ціль набрано')+
        (waterGoalSource()==='default'?' · '+esc(tr('орієнтир, поки не зважишся')):'')+'</div>'+
      waterGlasses(ml,goal,serve)+
    '</div></div>';
  h+='<div class="wbtns">'+
    '<button class="btn primary" onclick="addWater('+serve+','+dq+');render()"'+(ahead?' disabled':'')+'>+ '+fmtNum(fnum(serve))+' мл</button>'+
    '<button class="btn" onclick="addWater(500,'+dq+');render()"'+(ahead?' disabled':'')+'>+ 500</button>'+
    '<button class="btn wic" aria-label="'+esc(tr('Прибрати останнє'))+'" onclick="addWater(-'+serve+','+dq+');render()" '+(ml>0&&!ahead?'':'disabled')+'>'+icon('undo',18)+'</button>'+
    '<button class="btn wic" aria-label="'+esc(tr('Налаштувати'))+'" onclick="waterSheet()">'+icon('settings',18)+'</button>'+
    '</div>';
  h+=waterWeekHtml(d,goal);
  return h+'</div>';
}

/* The week under the card: one column per day against the goal line, the
   litres above each, the weekday below. A column is a button that opens its
   day on the whole food screen (pickDay, the same as the strip at the top),
   so a day's water, supplements and food can be put right there.
   - A day with no entry shows "—" and an empty column: no data, not zero.
   - Today is marked, and its column is lighter until the day is over (My
     day's bedtime): an evening still to come is not a shortfall.
   - The open day carries aria-current, so the column you are on is visible.
   The line below counts only days that have an entry and are over. */
function waterWeekHtml(open,goal){
  const days=waterWeek();
  /* Headroom above the goal, so its line sits inside the track where it can
     be seen instead of on the rounded top edge. */
  const top=Math.max((goal||0)*1.2,Math.max.apply(null,days.map(function(x){return x.ml}))*1.05)||1;
  const gp=goal>0?(goal/top*100).toFixed(1):null;
  let h='<div class="wweek"'+(gp!=null?' style="--wg:'+gp+'%"':'')+'>';
  days.forEach(function(x){
    const wd=new Date(x.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');
    const hit=goal>0&&x.ml>=goal, live=x.today&&!x.closed;
    const lab=x.has?t('food.waterBarDay',{day:wd,ml:x.ml}):t('food.waterBarNone',{day:wd});
    h+='<button class="wd'+(x.today?' today':'')+'" onclick="pickDay(\''+x.date+'\')" aria-label="'+esc(lab)+'"'+
       (x.date===open?' aria-current="date"':'')+'>'+
      '<span class="wdv num">'+(x.has?esc(t('food.waterL',{v:fmtNum(x.ml/1000,{maximumFractionDigits:1})})):'—')+'</span>'+
      '<span class="wdt'+(gp!=null?' goal':'')+'">'+(x.has?'<span class="wdf'+(hit?' hit':'')+(live?' live':'')+
        '" style="height:'+(x.ml/top*100).toFixed(0)+'%"></span>':'')+'</span>'+
      '<span class="wdn">'+esc(wd)+'</span></button>';
  });
  h+='</div>';
  const s=waterSummary();
  if(s)h+='<div class="tiny dim wsum">'+esc(t('food.waterAvg',{n:s.n,hit:s.hit,
    avg:fmtNum(s.avg/1000,{maximumFractionDigits:1}),goal:fmtNum(s.goal/1000,{maximumFractionDigits:2})}))+'</div>';
  return h;
}

/* Goal, serving and what the suggestion is based on. */
function waterSheet(){
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  sheet('<h3>Вода</h3>'+
    '<div class="row"><label class="field grow"><span>Ціль, мл</span>'+
      '<input type="number" id="w_goal" inputmode="numeric" min="0" max="10000" step="50" oninput="uiDirty(this)" value="'+esc(w.goal||'')+'" placeholder="'+(sug||'')+'"></label>'+
    '<label class="field grow"><span>Порція, мл</span>'+
      '<input type="number" id="w_serve" inputmode="numeric" min="50" max="2000" step="50" oninput="uiDirty(this)" value="'+esc(w.serve)+'"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
      (sug?'Орієнтир від ваги — '+fmtNum(fnum(sug))+' мл: 35 мл на кілограм. Це початкова точка, а не норма: у кожного вона своя, і поле вище важить більше за цю оцінку.'
          :'Орієнтир рахується від ваги, а ваги ще немає. Задай ціль вручну або зважся.')+'</p>'+
    (goal>0?'<p class="tiny dim" style="margin:8px 0 0">Зараз у силі: '+fmtNum(fnum(goal))+' мл'+(w.goal>0?' (твоя)':' (орієнтир)')+'</p>':'')+
    '<button class="btn block primary k-idle" data-save style="margin-top:14px" onclick="waterSave()">Зберегти</button>'+
    '<button class="btn block ghost" style="margin-top:8px" onclick="waterOffAsk()">Вимкнути трекер</button>');
}
function waterSave(){
  setWaterGoal($('#w_goal').value);
  setWaterServe($('#w_serve').value);
  closeSheet();render();
}
function waterOffAsk(){
  confirmSheet('Вимкнути трекер води?','Записи лишаться — картка просто зникне з екрана їжі. Увімкнути знову можна в профілі.',
    'Вимкнути',function(){setWaterOn(false);closeSheet();render()});
}
