/* OVERHUMAN — water, drawn
   The card on the food tab is option A (Ivan, 14 Dec, «У нас блок з водою надто переповнений» — then, of the
   pictures: «Цей, але з відкатом назад, щоб можна мінусувати було воду і налаштовувати»; «Там має бути стрілка
   назад і 2 варіантіи 250 та 500, які можна налаштувати»; «Детальні налаштування по кліку на шестерню»):
     the title and the gear · the figure against the goal and what is left · one capsule ·
     [glass amount] [bottle amount] [back arrow].
   Everything else the card used to carry sits behind the gear, on the water screen: the day's entries (each one
   deletable), another amount, the week's rings and their line, the goal and what it is based on, the two amounts,
   the units, switching the tracker off. Moved, nothing gone.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

const waterUnitName=()=>t(waterUnit()==='floz'?'food.waterUnitOz':'food.waterUnitMl');
/* The headline in litres when the unit is ml (Ivan's words: "1.2 of 2.6 L"), in fl oz otherwise. */
const waterBig=ml=>waterUnit()==='floz'?fmtNum(waterFrom(ml)):fmtFix(Math.round(ml/10)/100,2);
const waterBigUnit=()=>waterUnit()==='floz'?waterUnitName():t('water.unitL');
/* "1.25 of 2.95 L" as one sentence, for the island and VoiceOver. */
const waterFigText=d=>t('water.figure',{v:waterBig(waterOf(d)),g:waterBig(waterGoal()),u:waterBigUnit()});
const waterShare=d=>{const g=waterGoal();return g>0?Math.min(1,waterOf(d)/g):0};

/* Where the capsule stood before the last tap, so the next drawing grows or shrinks from there. In memory only:
   it is how this screen animates its own taps, not something that happened. A redraw that comes later (a sync, a
   timer) is past the window and draws the capsule still. */
let WATER_FX=null;
const waterFx=d=>WATER_FX&&WATER_FX.d===d&&Date.now()-WATER_FX.at<700?WATER_FX.from:null;

/* The card on the food tab. Absent entirely until the tracker is switched on: see domain/water.js for why it is
   off by default. It follows the screen's open day (screen-food.js): water drunk yesterday is entered on
   yesterday, and nothing is drunk on a day ahead. */
function waterCard(){
  if(!waterOn())return'';
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), u=waterUnitName(), bu=waterBigUnit();
  const s1=waterState().serve, s2=waterServe2(), v=n=>fmtNum(waterFrom(n));
  const left=Math.max(0,goal-ml), over=goal>0?Math.max(0,ml-goal):0;
  const status=left>0?t('food.waterLeft',{v:waterBig(left),u:bu}):over>0?t('food.waterOver',{v:waterBig(over),u:bu}):t('water.goalReached');
  const day=d===today()?'':new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short',day:'numeric',month:'short'});
  const pct=goal>0?Math.min(1,ml/goal):0, from=waterFx(d);
  /* the figure is one key: the number in it is drawn large, the rest of the sentence stays as the language has it */
  const SEP='\u0001', fig=t('water.figure',{v:SEP,g:waterBig(goal),u:bu}).split(SEP);
  let h='<div class="card wcard'+(from!=null?' fx':'')+'" id="wcard">'+
    '<div class="whead"><b class="wttl">'+esc(t('water.water'))+'</b>'+
      '<button class="k-icon wgear" aria-label="'+esc(t('water.settings'))+'" onclick="waterOpen()">'+icon('settings',20)+'</button></div>'+
    '<div class="wfig" role="text" aria-label="'+esc(waterFigText(d)+', '+(day?day+', ':'')+status)+'">'+
      '<span class="wnum" aria-hidden="true">'+esc(fig[0])+'<b class="num">'+esc(waterBig(ml))+'</b>'+esc(fig[1]||'')+'</span>'+
      '<span class="wpill'+(left>0?'':' ok')+'" aria-hidden="true">'+esc(day?day+' · '+status:status)+'</span></div>'+
    '<div class="wbar'+(left>0?'':' ok')+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct*100)+'" aria-label="'+esc(t('water.water'))+'"'+
      ' style="--p:'+pct.toFixed(4)+(from!=null?';--p0:'+from.toFixed(4):'')+'"><i></i></div>';
  const dis=ahead?' disabled':'';
  h+='<div class="wbtns">'+
    '<button class="btn primary" aria-label="'+esc(t('water.added',{v:v(s1),u:u}))+'" onclick="waterTap('+s1+','+dq+')"'+dis+'>'+icon('glass',20)+'<span>'+v(s1)+' '+esc(u)+'</span></button>'+
    '<button class="btn" aria-label="'+esc(t('water.added',{v:v(s2),u:u}))+'" onclick="waterTap('+s2+','+dq+')"'+dis+'>'+icon('bottle',20)+'<span>'+v(s2)+' '+esc(u)+'</span></button>'+
    '<button class="btn wic" aria-label="'+esc(t('water.undoLast'))+'" onclick="waterBack('+dq+')"'+(ml>0&&!ahead?'':' disabled')+'>'+icon('undo',20)+'</button>'+
    '</div>';
  return h+'</div>';
}

/* A tap on an amount: one entry, the capsule grows, and the island offers to take exactly that entry back. */
function waterTap(ml,d){
  const from=waterShare(d), e=waterAdd(ml,d);
  if(!e){haptic('bad');return}
  WATER_FX={d:d,from:from,at:Date.now()};
  haptic('tap');render();
  toast(t('water.added',{v:fmtNum(waterFrom(e.ml)),u:waterUnitName()}),{kind:'ok',icon:'drop',sub:waterFigText(d),
    action:{label:t('water.undo'),fn:function(){const f=waterShare(d);if(waterDrop(e.id)){WATER_FX={d:d,from:f,at:Date.now()};render()}}}});
}
/* The back arrow: the newest entry of the day goes (domain/water.js, undoWater — never below zero); tapped again it
   walks back through the day one entry at a time. */
function waterBack(d){
  const from=waterShare(d), back=undoWater(d);
  if(!back)return;
  WATER_FX={d:d,from:from,at:Date.now()};
  haptic('tap');render();
  toast(t('water.removed',{v:fmtNum(waterFrom(back)),u:waterUnitName()}),{kind:'info',icon:'undo',sub:waterFigText(d)});
}

/* The week (Ivan's pick, 14 Dec 08:39, variant A): one ring per day, like Apple Fitness — the weekday over it, the
   date in it, the share of the goal under it. A ring closes at the goal and turns the ok tone; past the goal a second
   lap is drawn in its own tone. A day with no entry has no ring, only a dot: no data, not zero. Today's weekday is
   bold. The chip marks the day the diary has open — the same day as the strip above and this card's header, one
   choice for the whole screen (Ivan, 14 Dec 14:04: the water week had its own pick, Monday, while the diary showed
   Sunday). A tap opens that day in the diary (pickDay), so the strip, the header and the buttons follow it. The line
   under the week is the average of the finished days and on how many the goal was reached (waterSummary).
   Since 14 Dec it is drawn on the water screen, behind the gear. */
const WR_R=13, WR_C=2*Math.PI*WR_R;
const waterPct=f=>fmtNum(Math.round(f*100))+'%';
function waterRing(f){
  const arc=(x,cls)=>'<circle cx="16" cy="16" r="'+WR_R+'" class="'+cls+'" stroke-dasharray="'+(WR_C*x).toFixed(1)+' '+WR_C.toFixed(1)+'" transform="rotate(-90 16 16)"/>';
  return'<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="'+WR_R+'" class="wrt"/>'+
    arc(Math.min(1,f),'wrf'+(f>=1?' hit':''))+(f>1?arc(Math.min(1,f-1),'wro'):'')+'</svg>';
}
function waterWeekHtml(open,goal){
  const days=waterWeek(), u=waterUnitName();
  let h='<div class="wwk"><div class="wweek">';
  days.forEach(function(x){
    const dt=new Date(x.date+'T00:00:00'), wd=dt.toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');
    const f=goal>0&&x.has?x.ml/goal:0, hit=goal>0&&x.ml>=goal, on=x.date===open;
    const lab=x.has?t('food.waterBarDay',{day:wd,v:fmtNum(waterFrom(x.ml)),u:u}):t('food.waterBarNone',{day:wd});
    h+='<button class="wd'+(x.today?' today':'')+(hit?' hit':'')+(on?' on':'')+'" onclick="pickDay(\''+x.date+'\')" aria-label="'+esc(lab)+'" aria-pressed="'+on+'"'+
       (x.today?' aria-current="date"':'')+'>'+
      '<span class="wdn">'+esc(wd.slice(0,2))+'</span>'+
      '<span class="wdr'+(x.has?'':' none')+'">'+(x.has?waterRing(f):'')+'<b class="num">'+dt.getDate()+'</b></span>'+
      '<span class="wdp num">'+(x.has&&goal>0?esc(waterPct(f)):'·')+'</span></button>';
  });
  h+='</div>';
  const s=waterSummary();
  if(s)h+='<div class="wsum">'+esc(t('water.weekLine',{avg:fmtNum(waterFrom(s.avg)),u:u,hit:s.hit,n:s.n}))+'</div>';
  return h+'</div>';
}
/* Another amount: a choice of amounts, no typing (a popup takes no keyboard — CLAUDE.md, Search and sheets).
   Reached from the water screen's "Add another amount" row. */
const WATER_CUSTOM=[100,150,200,330,400,750,1000];
function waterCustom(d){
  const u=waterUnitName();
  sheet('<h3>'+esc(t('water.customTitle'))+'</h3><div class="k-chips">'+
    WATER_CUSTOM.map(function(ml){return'<button type="button" class="k-chip" onclick="closeSheet();waterTap('+ml+',\''+d+'\')">+ '+esc(fmtNum(waterFrom(ml)))+' '+esc(u)+'</button>'}).join('')+'</div>');
}

/* ---------- the water screen, behind the gear ----------
   A screen, not a sheet: it takes typing (the goal and the two amounts — CLAUDE.md, a popup takes no keyboard).
   The day is the diary's open day, so the entries listed are the ones the card above counts. */
function waterOpen(){go('water');uiFormDraft('water','.k-screen')}
function waterTime(ms){const x=new Date(ms);return x.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})}
function viewWater(){
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), u=waterUnitName();
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  /* the day's entries, newest first, each with its trash (and the row's swipe, ui/swipe-row.js) */
  const rows=waterEntries(d).map(function(e){
    const amt=fmtNum(waterFrom(e.ml))+' '+u, tm=e.t?waterTime(e.t):'';
    const k=delKey(t('water.delTitle'),t('water.delBody',{v:fmtNum(waterFrom(e.ml)),u:u,time:tm}),function(){waterDrop(e.id);render()});
    return uiRow({label:esc(amt),sub:esc(tm),raw:true,del:k,cls:'wentry',pic:uiPic('drop'),
      end:'<button class="iconbtn del" aria-label="'+esc(t('water.del'))+'" onclick="askDel(\''+k+'\')">'+icon('trash',18)+'</button>'});
  });
  const legacy=w.log[d]||0;
  if(legacy)rows.push(uiRow({label:esc(fmtNum(waterFrom(legacy))+' '+u),sub:esc(t('water.earlier')),raw:true,pic:uiPic('drop')}));
  if(!rows.length)rows.push(uiRow({label:esc(t('water.noEntries')),raw:true,cls:'wempty'}));
  if(!ahead)rows.push(uiRow({label:esc(t('water.another')),raw:true,pic:uiPic('plus'),onclick:"waterCustom('"+d+"')",chev:true}));
  const entries=uiList(rows,t('water.entries'));
  const week='<div class="k-group"><div class="k-sec">'+esc(t('water.thisWeek'))+'</div><div class="card wweekc">'+waterWeekHtml(d,goal)+'</div></div>';
  /* the goal, the two amounts, what the goal is based on, the units */
  const hint=(sug?t('water.hintFromWeight',{ml:fmtNum(fnum(sug))}):t('water.theReferenceIsWorked'));
  const force=goal>0?t(w.goal>0?'water.inForceYours':'water.inForceHint',{ml:fmtNum(fnum(goal))}):'';
  const settings='<div class="k-group"><div class="k-sec">'+esc(t('water.setSec'))+'</div>'+uiStack(
    '<div class="k-field"><span class="k-flabel">'+esc(t('food.waterUnits'))+'</span>'+
      uiSeg({items:[['ml',t('food.waterUnitMl')],['floz',t('food.waterUnitOz')]],cur:waterUnit(),label:t('food.waterUnits'),act:'setWaterUnitS({v})',id:'wunit'})+'</div>',
    waterField('w_goal',t('food.waterGoalLbl',{u:u}),w.goal?waterFrom(w.goal):'',sug?waterFrom(sug):''),
    '<div class="wfields">'+
      waterField('w_serve',t('water.quick1',{u:u}),waterFrom(w.serve),'')+
      waterField('w_serve2',t('water.quick2',{u:u}),waterFrom(waterServe2()),'')+'</div>',
    '<p class="whint">'+esc(hint)+'</p>',
    force?'<p class="whint">'+esc(force)+'</p>':'',
    waterGoalSource()==='default'?'<p class="whint">'+esc(t('water.aRoughFigureUntil'))+'</p>':'',
    uiBtn(t('water.switchTheTrackerOff'),'waterOffAsk()','ghost'))+'</div>';
  return uiScreen({title:t('water.water'),body:'<div class="wscr">'+uiStack(entries,week,settings)+'</div>',
    bar:uiBtn(t('water.save'),'waterSave()','primary k-idle',' data-save')});
}
function waterField(id,label,value,place){
  return'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span>'+
    '<input type="number" id="'+id+'" inputmode="numeric" min="0" step="1" autocomplete="off" oninput="uiDirty(this)" value="'+esc(String(value))+'"'+
    (place!==''?' placeholder="'+esc(String(place))+'"':'')+'></label>';
}
function setWaterUnitS(u){setWaterUnit(u);render()}
/* Only what was changed is written: a field read back through fl oz and saved untouched would move the goal
   (3000 ml shows as 101 fl oz, which is 2987 ml). */
function waterSave(){
  const f=id=>{const e=$(id);return e&&e.value!==e.defaultValue?e.value:null};
  const g=f('#w_goal'), a=f('#w_serve'), b=f('#w_serve2');
  if(g!=null)setWaterGoal(waterToMl(g));
  if(a!=null)setWaterServe(waterToMl(a));
  if(b!=null)setWaterServe2(waterToMl(b));
  uiFormDone('water');
  render();
}
function waterOffAsk(){
  confirmSheet(t('water.switchTheWaterTracker'),t('water.theRecordsStayThe'),
    t('water.switchOff'),function(){setWaterOn(false);closeSheet();navBack()});
}
if(typeof uiFormDef==='function')uiFormDef('water',{get title(){return t('water.water')},open:function(){waterOpen()}});
