/* OVERHUMAN — water, drawn
   A bottle that fills and a row of glasses, because the point of this
   tracker is to be looked at: a number alone does not tell you at a glance
   whether today is going well, and a column of millilitres is a spreadsheet.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The bottle. Body, neck and cap drawn once; the water is a rectangle clipped
   to the body, so it has the bottle's own shoulders rather than being a bar
   with a picture beside it. */
function waterBottle(ml,goal){
  const pct=goal>0?Math.max(0,Math.min(1,ml/goal)):0;
  const B={x:14,y:34,w:52,h:98,r:14};                  /* the body */
  const top=B.y+B.h*(1-pct);
  const id='wclip'+(waterBottle.n=(waterBottle.n||0)+1);
  const over=goal>0&&ml>goal;
  return'<svg class="wbot" viewBox="0 0 80 142" role="img" aria-label="'+
    esc(tr('Вода'))+' '+fnum(ml)+' / '+fnum(goal)+'">'+
    '<defs><clipPath id="'+id+'">'+
      '<rect x="'+B.x+'" y="'+B.y+'" width="'+B.w+'" height="'+B.h+'" rx="'+B.r+'"/>'+
    '</clipPath></defs>'+
    /* cap and neck */
    '<rect x="31" y="2" width="18" height="11" rx="3" fill="var(--fg-3)"/>'+
    '<rect x="33" y="12" width="14" height="14" fill="var(--line-strong)"/>'+
    '<path d="M33 26 L26 36 L54 36 L47 26 Z" fill="var(--line-strong)"/>'+
    /* the body, empty */
    '<rect x="'+B.x+'" y="'+B.y+'" width="'+B.w+'" height="'+B.h+'" rx="'+B.r+
      '" fill="var(--ctl)"/>'+
    /* the water */
    (pct>0?'<g clip-path="url(#'+id+')">'+
      '<rect x="'+B.x+'" y="'+top.toFixed(1)+'" width="'+B.w+'" height="'+(B.h*pct+2).toFixed(1)+
        '" fill="'+(over?'var(--ok)':'var(--hi)')+'"/></g>':'')+
    /* the outline last, over the water */
    '<rect x="'+B.x+'" y="'+B.y+'" width="'+B.w+'" height="'+B.h+'" rx="'+B.r+
      '" fill="none" stroke="var(--line-strong)" stroke-width="2"/>'+
    '</svg>';
}
/* The glasses. One per serving of the goal, filled as they are drunk — the
   half-finished one is drawn half full rather than rounded away, because
   "two and a bit" is what actually happened. Over about a dozen the row
   stops being countable, so past that the bottle carries it alone. */
function waterGlasses(ml,goal,serve){
  if(!(goal>0)||!(serve>0))return'';
  const n=Math.ceil(goal/serve);
  if(n>14)return'';
  let h='<div class="wglasses">';
  for(let i=0;i<n;i++){
    const f=Math.max(0,Math.min(1,(ml-i*serve)/serve));
    h+='<span class="wg"><span class="wgf" style="height:'+(f*100).toFixed(0)+'%"></span></span>';
  }
  return h+'</div>';
}

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. */
function waterCard(){
  if(!waterOn())return'';
  const goal=waterGoal(), ml=waterOf(today()), serve=waterState().serve;
  const left=Math.max(0,goal-ml);
  let h='<div class="sectitle">Вода</div><div class="card"><div class="wrow">'+
    '<div class="wleft">'+waterBottle(ml,goal)+'</div>'+
    '<div class="grow">'+
      '<div class="readout"><b class="num">'+fnum(ml)+'</b><span>'+
        /* "/ 2500 ml" rather than "з 2500 мл": the preposition would need a
           two-letter dictionary key, which is the kind that matches inside other
           words. The slash says the same thing in both languages. */
        (goal>0?'/ '+fnum(goal)+' мл':'мл сьогодні')+'</span></div>'+
      (goal>0?'<div class="tiny dim" style="margin-top:2px">'+
        (left>0?fnum(left)+' мл лишилось':'ціль набрано')+'</div>':
        '<div class="tiny dim" style="margin-top:2px">цілі ще немає</div>')+
      waterGlasses(ml,goal,serve)+
    '</div></div>';
  h+='<div class="row wrap" style="margin-top:12px">'+
    '<button class="btn primary grow" onclick="addWater('+serve+');render()">+ '+fnum(serve)+' мл</button>'+
    '<button class="btn" onclick="addWater(500);render()">+ 500</button>'+
    '<button class="btn" onclick="waterSheet()">'+icon('edit',18)+'</button>'+
    (ml>0?'<button class="btn" aria-label="'+esc(tr('Прибрати останнє'))+'" onclick="addWater(-'+serve+');render()">−</button>':'')+
    '</div>';
  /* The week, as a row of columns against the goal line. Seven numbers would
     be a table; this says "three good days and four short ones" at a look. */
  const days=waterDays(7), mx=Math.max(goal||0,Math.max.apply(null,days.map(function(x){return x.ml})))||1;
  h+='<div class="wweek">'+days.map(function(x){
    const hit=goal>0&&x.ml>=goal;
    return'<span class="wd"><span class="wdt"><span class="wdf'+(hit?' hit':'')+
      '" style="height:'+(x.ml/mx*100).toFixed(0)+'%"></span></span>'+
      '<span class="tiny dim">'+esc(new Date(x.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'narrow'}))+'</span></span>';
  }).join('')+'</div>';
  const hits=waterHits(7);
  if(hits!==null)h+='<div class="tiny dim" style="margin-top:8px">'+hits+' з 7 днів із набраною ціллю</div>';
  return h+'</div>';
}

/* Goal, serving and what the suggestion is based on. */
function waterSheet(){
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  sheet('<h3>Вода</h3>'+
    '<div class="row"><label class="field grow"><span>Ціль, мл</span>'+
      '<input type="number" id="w_goal" inputmode="numeric" min="0" max="10000" step="50" value="'+esc(w.goal||'')+'" placeholder="'+(sug||'')+'"></label>'+
    '<label class="field grow"><span>Порція, мл</span>'+
      '<input type="number" id="w_serve" inputmode="numeric" min="50" max="2000" step="50" value="'+esc(w.serve)+'"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
      (sug?'Орієнтир від ваги — '+fnum(sug)+' мл: 35 мл на кілограм. Це початкова точка, а не норма: у кожного вона своя, і поле вище важить більше за цю оцінку.'
          :'Орієнтир рахується від ваги, а ваги ще немає. Задай ціль вручну або зважся.')+'</p>'+
    (goal>0?'<p class="tiny dim" style="margin:8px 0 0">Зараз у силі: '+fnum(goal)+' мл'+(w.goal>0?' (твоя)':' (орієнтир)')+'</p>':'')+
    '<button class="btn block primary" style="margin-top:14px" onclick="waterSave()">Зберегти</button>'+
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
