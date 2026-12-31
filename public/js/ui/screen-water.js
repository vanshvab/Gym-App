/* OVERHUMAN — water, drawn
   The card on the food tab is option A (Ivan, 14 Dec, «У нас блок з водою надто переповнений» — then, of the
   pictures: «Цей, але з відкатом назад, щоб можна мінусувати було воду і налаштовувати»; «Там має бути стрілка
   назад і 2 варіантіи 250 та 500, які можна налаштувати»; «Детальні налаштування по кліку на шестерню»):
     the drop and the title, the gear · the figure against the goal and what is left · one capsule ·
     [glass amount] [bottle amount] [back arrow].
   The gear opens the water screen, and it holds settings only (Ivan, 14 Dec, of the entries list and the week's
   rings there: «Хєрня яка. Прибери все що не є налаштуваннями»): the units, the goal and what it is based on, the
   two amounts, switching the tracker off. The day's entries, another amount and the week's rings went from the
   screen with his yes; the entries themselves stay in ST.water, and the card's back arrow still takes the last one.

   The drop beside the title and the blue capsule (--water) are Ivan's too, 14 Dec: «І додай краплю біля тексту,
   і зроби прогрес бар синім. Це про воду».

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
  /* off: not drawn, except dimmed in Food's edit mode, where its eye brings it back (ui/card-edit.js) */
  const ced=typeof cedOn==='function'&&cedOn('food');
  if(!waterOn()&&!ced)return'';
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
    '<div class="whead"><span class="wdrop">'+icon('drop',20)+'</span><b class="wttl">'+esc(t('water.water'))+'</b>'+
      /* another day is named here, beside the title: on the figure's row the date ran over the amount.
         In edit mode the head is full of its tools; the day stands in the strip above */
      (day&&!ced?'<span class="wpill" aria-hidden="true">'+esc(day)+'</span>':'')+
      /* its settings open from the screen's edit mode (Ivan, 21 Dec: one way in per page, at the page's end) */
      (ced?cedHidden('water')+cedSetBtn('waterOpen()',t('water.settings'))+cedEye('water'):'')+'</div>'+
    '<div class="wfig" role="text" aria-label="'+esc(waterFigText(d)+', '+(day?day+', ':'')+status)+'">'+
      '<span class="wnum" aria-hidden="true">'+esc(fig[0])+'<b class="num">'+esc(waterBig(ml))+'</b>'+esc(fig[1]||'')+'</span>'+
      '<span class="wpill'+(left>0?'':' ok')+'" aria-hidden="true">'+esc(status)+'</span></div>'+
    '<div class="wbar'+(left>0?'':' ok')+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct*100)+'" aria-label="'+esc(t('water.water'))+'"'+
      ' style="--p:'+pct.toFixed(4)+(from!=null?';--p0:'+from.toFixed(4):'')+'"><i></i></div>';
  const dis=ahead?' disabled':'';
  h+='<div class="wbtns">'+
    '<button class="btn primary" aria-label="'+esc(t('water.added',{v:v(s1),u:u}))+'" onclick="waterTap('+s1+','+dq+')"'+dis+'>'+icon('glass',20)+'<span>'+v(s1)+' '+esc(u)+'</span></button>'+
    '<button class="btn" aria-label="'+esc(t('water.added',{v:v(s2),u:u}))+'" onclick="waterTap('+s2+','+dq+')"'+dis+'>'+icon('bottle',20)+'<span>'+v(s2)+' '+esc(u)+'</span></button>'+
    '<button class="btn wic" aria-label="'+esc(t('water.undoLast'))+'" onclick="waterBack('+dq+')"'+(ml>0&&!ahead?'':' disabled')+'>'+icon('undo',20)+'</button>'+
    '</div>';
  return ced?cedDimCard('water',h+'</div>','food'):h+'</div>';
}

/* Water and Caffeine as one strip swiped sideways (Ivan, 31 Dec: «Воду з кофеїном зробити слайдером, щоб менше місця
   займало»): each card nearly the page wide, the edge of the other one in its own colour beside it. With one of them
   switched off the other stands alone; in the edit mode both stand one under the other, each with its own eye. */
function drinkCards(){
  const w=waterCard(), c=caffeineCard();
  if(!w||!c||(typeof cedOn==='function'&&cedOn('food')))return w+c;
  return'<div class="hstrip drinks" id="drinks">'+w+c+'</div>';
}

/* A tap on an amount: one entry, the capsule grows, and the island offers to take exactly that entry back. */
function waterTap(ml,d){
  const from=waterShare(d), e=waterAdd(ml,d);
  if(!e){haptic('bad');return}
  WATER_FX={d:d,from:from,at:Date.now()};
  haptic('tap');if(typeof sndPlay==='function')sndPlay('water');render();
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

/* ---------- the water screen, behind the gear ----------
   A screen, not a sheet: it takes typing (the goal and the two amounts — CLAUDE.md, a popup takes no keyboard).
   Settings only (Ivan, 14 Dec: «Прибери все що не є налаштуваннями»). */
function waterOpen(){go('water');uiFormDraft('water','.k-screen')}
function viewWater(){
  const u=waterUnitName(), w=waterState(), sug=waterSuggest(), goal=waterGoal();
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
    /* on/off is the app's one switch row, as in Settings (Ivan, 14 Dec: «кнопки вимкнути трекер. Має бути як в
       налаштуваннях») */
    '<div class="card setcard">'+switchRow(t('water.tracker'),waterOn(),'waterOnS')+
      /* the plop on adding water (Ivan, 15 Dec: «Це ок»), on by default; a value either way (sounds.js) */
      switchRow(t('water.sound'),sndChoice('water')!=='none','waterSoundS',{sub:t('water.soundSub')})+'</div>')+'</div>';
  return uiScreen({title:t('water.water'),body:'<div class="wscr">'+settings+'</div>',
    bar:uiBtn(t('water.save'),'waterSave()','primary k-idle',' data-save')});
}
function waterField(id,label,value,place){
  return'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span>'+
    /* A number only: the app's own pad, not the system keyboard (Ivan, 15 Dec: «там, де потрібно ввести цифри, саме
       в фудлогері, теж потрібна така ж кастомна клавіатура»). The <label> around it names it, as before. */
    uiPadField({id:id,value:String(value),label:'',max:6,oninput:'uiDirty(this)',
      attrs:' data-selall'+(place!==''?' placeholder="'+esc(String(place))+'"':'')})+'</label>';
}
function setWaterUnitS(u){setWaterUnit(u);render()}
/* Only what was changed is written: a field read back through fl oz and saved untouched would move the goal
   (3000 ml shows as 101 fl oz, which is 2987 ml). */
function waterSave(){
  const f=id=>{const e=$(id);return e&&e.value!==e.defaultValue?e.value:null};
  const g=f('#w_goal'), a=f('#w_serve'), b=f('#w_serve2');
  /* decNum: the pad writes the reader's separator (16,9 fl oz in Ukrainian), which waterToMl's + read as nothing */
  if(g!=null)setWaterGoal(waterToMl(decNum(g)));
  if(a!=null)setWaterServe(waterToMl(decNum(a)));
  if(b!=null)setWaterServe2(waterToMl(decNum(b)));
  uiFormDone('water');
  render();
}
/* The switch: off asks first, exactly as the old button did; on (the screen can be open with the tracker off, from a
   kept draft) switches it back at once. Both store a value through setWaterOn → save(). */
/* The sound's switch: 'plop' or 'none', stored as a value in settings.sounds (synced with the settings). Switching
   it on plays it once, inside the tap, so the person hears what was switched on. */
function waterSoundS(v){
  const s=Object.assign({},ST.settings.sounds||{}); s.water=v==='1'?'plop':'none'; ST.settings.sounds=s; save();
  if(v==='1')sndPlay('water');
  render();
}
function waterOnS(v){if(v==='1'){setWaterOn(true);render()}else waterOffAsk()}
function waterOffAsk(){
  confirmSheet(t('water.switchTheWaterTracker'),t('water.theRecordsStayThe'),
    t('water.switchOff'),function(){setWaterOn(false);closeSheet();navBack()});
}
if(typeof uiFormDef==='function')uiFormDef('water',{get title(){return t('water.water')},open:function(){waterOpen()}});
