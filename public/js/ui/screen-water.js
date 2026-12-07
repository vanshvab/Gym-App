/* OVERHUMAN — water, drawn
   A bottle that fills and a row of glasses, because the point of this
   tracker is to be looked at: a number alone does not tell you at a glance
   whether today is going well, and a column of millilitres is a spreadsheet.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The bottle: a clear wide-mouth trail bottle drawn from scratch — straight
   cylinder, rounded shoulders, wide neck, a cap on a loop. Own shapes, no
   maker's name or mark on it.
   The water inside rises in proportion to what was drunk against the goal
   (full line = the goal, at the foot of the shoulders); past the goal it climbs
   a little way into the shoulders and the readout says by how much.
   Two scales stand on the glass. Right: millilitres, at quarters of the goal.
   Left: the same height in the unit the language drinks by — glasses of the
   serving, or fluid ounces in English (domain/water.js, waterGlassMarks and
   waterOzMarks). Together they replace the old row of twelve glasses, which
   said the same thing a second time.
   When water has just been added the level rises from where it was and the
   surface splashes once; with reduced motion nothing moves (index.html).
   Units are pixels (viewBox = the size it is shown at), so the labels are a
   real 11px. */
const WB_Y1=166, WB_H=110, WB_OVER=.12;   /* floor, height of 100 %, headroom past it */
const WB_BODY='M46 30 L46 32 C46 40 30 42 30 58 L30 150 Q30 166 46 166 L78 166 Q94 166 94 150 L94 58 C94 42 78 40 78 32 L78 30 Z';
const wbY=f=>WB_Y1-WB_H*f;
function waterLevel(ml,goal){return goal>0?Math.max(0,Math.min(1+WB_OVER,ml/goal)):0}
function waterBottle(ml,goal,prev){
  const lv=waterLevel(ml,goal), done=goal>0&&ml>=goal;
  const id='wb'+(waterBottle.n=(waterBottle.n||0)+1);
  const top=wbY(lv), rise=prev!=null&&ml>prev?Math.max(0,wbY(waterLevel(prev,goal))-top):0;
  /* one period of the surface is 40 units; the path is drawn over twice the
     width so sliding it by one period loops seamlessly */
  let wave='M-40 '+top.toFixed(1);
  for(let x=-40;x<140;x+=40)wave+=' q10 -3.2 20 0 q10 3.2 20 0';
  wave+=' L140 180 L-40 180 Z';
  const en=LANGUAGE()==='en';
  const marks=waterMarks(goal), aux=en?waterOzMarks(goal):waterGlassMarks(goal,waterState().serve);
  let sc='';
  marks.forEach(function(m){const y=wbY(m.f).toFixed(1);
    sc+='<line class="wbtk" x1="94" x2="100" y1="'+y+'" y2="'+y+'"/><text class="wbt" x="104" y="'+(+y+4)+'">'+fmtNum(m.ml)+'</text>'});
  aux.forEach(function(m){const y=wbY(m.f).toFixed(1);
    sc+='<line class="wbtk'+(m.label?'':' mi')+'" x1="'+(m.label?24:27)+'" x2="30" y1="'+y+'" y2="'+y+'"/>'+
       (m.label?'<text class="wbt e" x="20" y="'+(+y+4)+'">'+fmtNum(m.n)+'</text>':'')});
  if(marks.length)sc+='<text class="wbt u" x="104" y="'+(wbY(1)-12)+'">'+esc(t('food.waterUnitMl'))+'</text>'+
    (aux.length?'<text class="wbt u e" x="20" y="'+(wbY(1)-12)+'">'+esc(t(en?'food.waterUnitOz':'food.waterUnitGl'))+'</text>':'');
  return'<svg class="wbot" viewBox="0 0 138 176" role="img" aria-label="'+esc(tr('Вода'))+' '+fmtNum(fnum(ml))+' / '+fmtNum(fnum(goal))+'">'+
    '<defs><clipPath id="'+id+'c"><path d="'+WB_BODY+'"/></clipPath>'+
      '<linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#1f6fe5"/></linearGradient>'+
      '<linearGradient id="'+id+'s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".16" stop-color="#fff" stop-opacity=".30"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'+
    /* the loop the cap hangs on, behind the neck */
    '<path class="wbloop" d="M48 11 C32 11 32 31 47 31"/>'+
    /* cap, with grip ridges, and the neck thread under it */
    '<rect x="44" y="3" width="36" height="17" rx="5" class="wbcap"/>'+
    '<path d="M51 7v9M56 7v9M61 7v9M66 7v9M71 7v9" class="wbrid"/>'+
    '<rect x="46" y="19" width="32" height="11" rx="2" class="wbneck"/>'+
    '<path d="M46 24h32" class="wbrid2"/>'+
    /* empty glass */
    '<path d="'+WB_BODY+'" class="wbglass"/>'+
    /* water: clipped to the glass, rises from where it was */
    (lv>0?'<g clip-path="url(#'+id+'c)"><g'+(rise>0?' class="wbrise" style="--dy:'+rise.toFixed(1)+'px"':'')+'>'+
      '<g'+(rise>0?' class="wbsplash"':'')+'><path class="wbwave" d="'+wave+'" fill="url(#'+id+'g)"/>'+
      '<path class="wbwave b" d="'+wave+'" fill="url(#'+id+'g)" opacity=".45"/></g></g></g>':'')+
    /* shine over everything, the wall's inner edge, then the outline */
    '<path d="'+WB_BODY+'" fill="url(#'+id+'s)"/>'+
    '<path d="M34 60 V148" class="wbwall"/>'+
    '<path d="'+WB_BODY+'" class="wbline"/>'+
    '<g>'+sc+'</g>'+
    (done?'<g transform="translate(62 138)"><circle r="11" class="wbok"/><path d="M-5 0l3.5 3.5L5.5-4" class="wbokm"/></g>':'')+
    '</svg>';
}
/* What was drawn last per day, so a rise can start from it. A screen-only
   memory of the picture, not state: nothing here is stored or synced. */
const waterDrawn={};

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. */
function waterCard(){
  if(!waterOn())return'';
  /* The screen's open day (screen-food.js), not today: water drunk
     yesterday is entered on yesterday. Nothing is drunk on a day ahead. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), serve=waterState().serve;
  const left=Math.max(0,goal-ml), over=goal>0?Math.max(0,ml-goal):0, prev=waterDrawn[d];
  waterDrawn[d]=ml;
  let h='<div class="sectitle">Вода</div><div class="card"><div class="wrow">'+
    '<div class="wleft">'+waterBottle(ml,goal,prev)+'</div>'+
    '<div class="grow">'+
      '<div class="readout"><b class="num">'+fmtNum(fnum(ml))+'</b><span>'+
        /* "/ 2500 ml" rather than "з 2500 мл": the preposition would need a
           two-letter dictionary key, which is the kind that matches inside other
           words. The slash says the same thing in both languages. */
        (goal>0?'/ '+fmtNum(fnum(goal))+' мл':'мл сьогодні')+'</span></div>'+
      '<div class="tiny dim" style="margin-top:2px">'+
        (left>0?fmtNum(fnum(left))+' мл лишилось':over>0?esc(t('food.waterOver',{ml:fmtNum(fnum(over))})):'ціль набрано')+
        (waterGoalSource()==='default'?' · '+esc(tr('орієнтир, поки не зважишся')):'')+'</div>'+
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
