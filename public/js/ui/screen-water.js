/* OVERHUMAN — water, drawn
   A bottle that fills and a row of glasses, because the point of this
   tracker is to be looked at: a number alone does not tell you at a glance
   whether today is going well, and a column of millilitres is a spreadsheet.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The bottle: a clear wide-mouth trail bottle in the classic shape, drawn from
   scratch. A tall straight cylinder, short shoulders, a neck two-thirds of the
   body, a wide matte cap, and the strap that runs from the top of the cap out
   and down to the ring on the neck. Own shapes; no maker's name or mark on it.
   It is moulded clear plastic, not glass: a faint cool tint, soft wide sheen
   instead of sharp glints, a rounded rim of light at the shoulder, two moulded
   rings round the foot, a slightly heavier outline. The water has depth — lighter at the surface, darker at the walls — and
   two surfaces sliding against each other.
   The level is what was drunk against the goal (full = the goal, at the foot of
   the shoulders); past the goal it climbs a little way into the shoulders and
   the readout says by how much.
   When water has just been added the level rises from where it was and the
   surface splashes once; with reduced motion nothing moves (index.html). */
const WB_Y1=216, WB_H=134, WB_OVER=.1;   /* floor, height of 100 %, headroom past it */
const WB_BODY='M30 51 L90 51 C90 63 106 63 106 82 L106 204 Q106 218 92 218 L28 218 Q14 218 14 204 L14 82 C14 63 30 63 30 51 Z';
const wbY=f=>WB_Y1-WB_H*f;
function waterLevel(ml,goal){return goal>0?Math.max(0,Math.min(1+WB_OVER,ml/goal)):0}
function waterBottle(ml,goal,prev){
  const lv=waterLevel(ml,goal);
  const id='wb'+(waterBottle.n=(waterBottle.n||0)+1), u=function(k){return'url(#'+id+k+')'};
  const top=wbY(lv), rise=prev!=null&&ml>prev?Math.max(0,wbY(waterLevel(prev,goal))-top):0;
  /* one period of the surface is 40 units; the path is drawn wider than the
     bottle so sliding it by one period loops seamlessly */
  let wave='M-40 '+top.toFixed(1);
  for(let x=-40;x<160;x+=40)wave+=' q10 -2.4 20 0 q10 2.4 20 0';
  wave+=' L160 226 L-40 226 Z';
  let ridges='';for(let x=34;x<=86;x+=4)ridges+='M'+x+' 21v15';
  return'<svg class="wbot" viewBox="0 0 120 224" role="img" aria-label="'+esc(tr('Вода'))+' '+fmtNum(fnum(ml))+' / '+fmtNum(fnum(goal))+'">'+
    '<defs><clipPath id="'+id+'c"><path d="'+WB_BODY+'"/></clipPath>'+
      /* water, top to bottom */
      '<linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ab8ff"/><stop offset="1" stop-color="#1b62d9"/></linearGradient>'+
      /* the round of the cylinder: darker toward the walls */
      '<linearGradient id="'+id+'e" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="106" y2="0"><stop offset="0" stop-color="#04163a" stop-opacity=".42"/><stop offset=".2" stop-color="#04163a" stop-opacity="0"/><stop offset=".74" stop-color="#04163a" stop-opacity="0"/><stop offset="1" stop-color="#04163a" stop-opacity=".34"/></linearGradient>'+
      /* the same for the cap */
      '<linearGradient id="'+id+'k" gradientUnits="userSpaceOnUse" x1="27" y1="0" x2="93" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".32" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>'+
      /* glass: a little light caught at each wall */
      '<linearGradient id="'+id+'s" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="106" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>'+
      '<linearGradient id="'+id+'h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'+
    /* the strap: off the top of the cap, out, and down to the ring on the neck */
    '<path class="wbstrap" d="M60 15.5 H84 C103 15.5 105 47 92 48.5"/>'+
    /* the cap: wide, matte, a fine grip */
    '<rect class="wbcap" x="27" y="14" width="66" height="27" rx="6"/>'+
    '<path class="wbrid" d="'+ridges+'"/>'+
    '<rect x="27" y="14" width="66" height="27" rx="6" fill="'+u('k')+'"/>'+
    '<path class="wbcaphi" d="M33 16.2 H87"/>'+
    /* the neck and the ring the strap ends on */
    '<rect class="wbneck" x="30" y="40" width="60" height="7"/>'+
    '<rect class="wbring" x="25.5" y="45.5" width="69" height="6" rx="3"/>'+
    /* empty glass */
    '<path class="wbglass" d="'+WB_BODY+'"/>'+
    /* water: clipped to the glass, rises from where it was */
    (lv>0?'<g clip-path="'+u('c')+'"><g'+(rise>0?' class="wbrise" style="--dy:'+rise.toFixed(1)+'px"':'')+'>'+
      '<g'+(rise>0?' class="wbsplash"':'')+'>'+
      '<path class="wbwave b" d="'+wave+'" transform="translate(0 -1.6)"/>'+
      '<path class="wbwave" d="'+wave+'" fill="'+u('g')+'"/>'+
      '<path class="wbwave" d="'+wave+'" fill="'+u('e')+'"/></g></g>'+
      '</g>':'')+
    /* moulded plastic: a soft sheen down each side, light along the shoulder,
       two rings round the foot, then the outline */
    '<path d="'+WB_BODY+'" fill="'+u('s')+'"/>'+
    '<rect class="wbhi" x="16" y="70" width="30" height="138" rx="15" fill="'+u('h')+'"/>'+
    '<path class="wbsh" d="M17 78 C19 68 26 63 31 61 M103 78 C101 68 94 63 89 61"/>'+
    '<path class="wbrim" d="M15 196 H105 M15 202 H105"/>'+
    '<path class="wbline" d="'+WB_BODY+'"/>'+
    '</svg>';
}
/* What was drawn last per day, so a rise can start from it. A screen-only
   memory of the picture, not state: nothing here is stored or synced. */
const waterDrawn={};
const waterUnitName=()=>t(waterUnit()==='floz'?'food.waterUnitOz':'food.waterUnitMl');

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. */
function waterCard(){
  if(!waterOn())return'';
  /* The screen's open day (screen-food.js), not today: water drunk
     yesterday is entered on yesterday. Nothing is drunk on a day ahead. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), serve=waterState().serve, u=waterUnitName();
  const left=Math.max(0,goal-ml), over=goal>0?Math.max(0,ml-goal):0, prev=waterDrawn[d];
  waterDrawn[d]=ml;
  const v=n=>fmtNum(waterFrom(n));
  const dayName=d===today()?t('food.waterToday'):new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'short'});
  const status=left>0?t('food.waterLeft',{v:v(left),u:u}):over>0?t('food.waterOver',{v:v(over),u:u}):tr('ціль набрано');
  /* One card, four parts with the same space between them, read top to bottom:
     which day (and the settings) · the bottle with what was drunk as the figure,
     the goal and what is left under it · the taps · the week. */
  let h='<div class="sectitle">Вода</div><div class="card wcard">'+
    '<div class="whead"><span>'+esc(dayName)+'</span>'+
      '<button class="iconbtn plain" aria-label="'+esc(tr('Налаштувати'))+'" onclick="waterSheet()">'+icon('settings',18)+'</button></div>'+
    '<div class="whero">'+waterBottle(ml,goal,prev)+
    '<div class="wread">'+
      '<div class="readout"><b class="num">'+v(ml)+'</b></div>'+
      '<div class="wof">/ '+v(goal)+' '+esc(u)+'</div>'+
      '<span class="wpill'+(left>0?'':' ok')+'">'+esc(status)+'</span>'+
      (waterGoalSource()==='default'?'<div class="tiny dim wsub">'+esc(tr('орієнтир, поки не зважишся'))+'</div>':'')+
    '</div></div>';
  h+='<div class="wbtns">'+
    '<button class="btn primary" onclick="addWater('+serve+','+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(serve)+' '+esc(u)+'</button>'+
    '<button class="btn" onclick="addWater(500,'+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(500)+' '+esc(u)+'</button>'+
    '<button class="btn wic" aria-label="'+esc(tr('Прибрати останнє'))+'" onclick="addWater(-'+serve+','+dq+');render()" '+(ml>0&&!ahead?'':'disabled')+'>'+icon('undo',18)+'</button>'+
    '</div>';
  h+=waterWeekHtml(d,goal);
  return h+'</div>';
}

/* The week under the taps: one bar per day, all the same blue, its height the
   share of the goal drunk. A day that reached the goal is a full bar with a
   check in it and its figure in bold — said by shape, not by another colour.
   The figure stands above each bar, the weekday below; a bar is a button that
   opens its day on the whole food screen (pickDay, the same as the strip at the
   top), so a day's water, supplements and food can be put right there.
   - A day with no entry shows "—" and an empty track: no data, not zero.
   - Today is the weekday in bold; the open day carries aria-current.
   Under the bars, two figures about the days that have an entry AND are over
   (today joins once My day's bedtime has passed): the daily average, labelled
   with how many days it is the average of, and on how many the goal was reached.
   The label says "finished days", so a week with today's bar still growing does
   not read as a miscount. */
function waterWeekHtml(open,goal){
  const days=waterWeek(), u=waterUnitName();
  let h='<div class="wwk"><div class="wweek">';
  days.forEach(function(x){
    const wd=new Date(x.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');
    const hit=goal>0&&x.ml>=goal;
    const lab=x.has?t('food.waterBarDay',{day:wd,v:waterFrom(x.ml),u:u}):t('food.waterBarNone',{day:wd});
    h+='<button class="wd'+(x.today?' today':'')+(hit?' hit':'')+'" onclick="pickDay(\''+x.date+'\')" aria-label="'+esc(lab)+'"'+
       (x.date===open?' aria-current="date"':'')+'>'+
      '<span class="wdv num">'+(x.has?fmtNum(waterFrom(x.ml),{useGrouping:false}):'—')+'</span>'+
      '<span class="wdt">'+(x.has?'<span class="wdf'+(hit?' hit':'')+
        '" style="height:'+(goal>0?Math.min(1,x.ml/goal)*100:0).toFixed(0)+'%"></span>':'')+'</span>'+
      '<span class="wdn">'+esc(wd)+'</span></button>';
  });
  h+='</div>';
  const s=waterSummary();
  if(s)h+='<div class="wsum">'+
    '<div class="wstat"><b class="num">'+fmtNum(waterFrom(s.avg))+' '+esc(u)+'</b><span>'+esc(t('food.waterAvgLab',{n:s.n}))+'</span></div>'+
    '<div class="wstat"><b class="num">'+esc(t('food.waterHitVal',{hit:s.hit,n:s.n}))+'</b><span>'+esc(t('food.waterHitLab'))+'</span></div></div>';
  return h+'</div>';
}

/* Goal, serving and what the suggestion is based on. */
function waterSheet(){
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  sheet('<h3>Вода</h3>'+
    pillRow(esc(t('food.waterUnits')),[['ml',esc(t('food.waterUnitMl'))],['floz',esc(t('food.waterUnitOz'))]],waterUnit(),'setWaterUnitS')+
    '<div class="row"><label class="field grow"><span>'+esc(t('food.waterGoalLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_goal" inputmode="numeric" min="0" step="1" oninput="uiDirty(this)" value="'+esc(w.goal?waterFrom(w.goal):'')+'" placeholder="'+(sug?waterFrom(sug):'')+'"></label>'+
    '<label class="field grow"><span>'+esc(t('food.waterServeLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_serve" inputmode="numeric" min="1" step="1" oninput="uiDirty(this)" value="'+esc(waterFrom(w.serve))+'"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
      (sug?'Орієнтир від ваги — '+fmtNum(fnum(sug))+' мл: 35 мл на кілограм. Це початкова точка, а не норма: у кожного вона своя, і поле вище важить більше за цю оцінку.'
          :'Орієнтир рахується від ваги, а ваги ще немає. Задай ціль вручну або зважся.')+'</p>'+
    (goal>0?'<p class="tiny dim" style="margin:8px 0 0">Зараз у силі: '+fmtNum(fnum(goal))+' мл'+(w.goal>0?' (твоя)':' (орієнтир)')+'</p>':'')+
    '<button class="btn block primary k-idle" data-save style="margin-top:14px" onclick="waterSave()">Зберегти</button>'+
    '<button class="btn block ghost" style="margin-top:8px" onclick="waterOffAsk()">Вимкнути трекер</button>');
}
function setWaterUnitS(u){setWaterUnit(u);waterSheet();render()}
function waterSave(){
  setWaterGoal(waterToMl($('#w_goal').value));
  setWaterServe(waterToMl($('#w_serve').value));
  closeSheet();render();
}
function waterOffAsk(){
  confirmSheet('Вимкнути трекер води?','Записи лишаться — картка просто зникне з екрана їжі. Увімкнути знову можна в профілі.',
    'Вимкнути',function(){setWaterOn(false);closeSheet();render()});
}
