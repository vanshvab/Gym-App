/* OVERHUMAN — building your own: the four questions first

   Pressing "build your own" used to land straight in the full editor: a
   name, a row of day pills, and empty days waiting for movements. Everything
   was there and nothing was decided, so the first thing a person met was the
   hardest screen in the app.

   The nutrition side already answers this well — one question per screen,
   each one answerable without thinking — so the same shape is used here
   rather than a second idea for the same problem.

   The four, and why each is first rather than later:

     philosophy  a mesocycle ramps RIR week by week and ends in a deload; a
                 plain plan just repeats and adjusts. It was asked AFTER the
                 days were built, which is backwards: it changes what the
                 numbers in those days mean.
     name        one line, and the plan stops being "Unnamed plan" in every
                 list it appears in.
     strategy    cut, bulk or maintain. Training and eating were two islands:
                 a plan knew nothing about the phase, so nothing could say
                 "these are maintenance calories under a growth block".
     the first day   something to put movements into. The rest are added the
                 same way afterwards, to this plan or a new one.

   Nothing here creates anything. The answers seed the builder, and the plan
   is still made where it was made before. Backing out loses four taps, not
   twenty minutes of work.                                                 */

let MQ=null;

function mbQuick(from){
  /* A ready-made program already answers all four — it has its days, its
     name and its shape — so it goes straight to the editor as before. */
  if(from)return openBuilder(from);
  MQ={i:0,run:'meso',name:'',goal:ST.profile.goal||'',per:3};
  mqDraw();
}
function mqSteps(){
  return[
    {k:'run',  q:'Як вести план?',        body:mqRun},
    {k:'name', q:'Назва плану',           body:mqName},
    {k:'goal', q:'Що робимо з вагою?',    body:mqGoal},
    {k:'days', q:'Скільки днів на тиждень?',body:mqDays}
  ];
}
function mqGo(d){
  const st=mqSteps();
  if(d>0&&!mqReady(st[MQ.i]))return;
  const i=MQ.i+d;
  if(i<0)return mqClose();
  if(i>=st.length)return mqApply();
  MQ.i=i;mqDraw();
}
function mqReady(s){
  if(!s)return true;
  if(s.k==='run')return !!MQ.run;
  if(s.k==='goal')return !!MQ.goal;
  return true;                       /* a name and a day count have defaults */
}
function mqPick(k,v){MQ[k]=v;mqDraw();setTimeout(function(){mqGo(1)},160)}
function mqClose(){MQ=null;closeSheet()}

function mqDraw(){
  const st=mqSteps(), s=st[MQ.i], pct=Math.round((MQ.i+1)/st.length*100);
  sheet('<div class="wizbar"><i style="width:'+pct+'%"></i></div>'+
    '<h3 style="margin-top:16px">'+esc(tr(s.q))+'</h3>'+
    s.body()+
    '<div class="row" style="margin-top:20px">'+
      '<button class="btn grow" onclick="mqGo(-1)">'+esc(tr(MQ.i?'Назад':'Скасувати'))+'</button>'+
      '<button class="btn primary grow"'+(mqReady(s)?'':' disabled style="opacity:.45"')+
        ' onclick="mqGo(1)">'+esc(tr(MQ.i===st.length-1?'Далі до вправ':'Далі'))+'</button>'+
    '</div>');
}
function mqCard(k,v,title,sub){
  const on=MQ[k]===v;
  return'<button class="choice" role="radio" aria-checked="'+on+'" onclick="mqPick(\''+k+'\',\''+esc(v)+'\')">'+
    '<span class="dot"></span><span class="grow"><b>'+esc(tr(title))+'</b>'+
    (sub?'<span class="tiny dim" style="display:block;margin-top:3px">'+esc(tr(sub))+'</span>':'')+
    '</span></button>';
}
function mqRun(){
  return'<div class="stack" style="gap:8px">'+
    mqCard('run','meso','Мезоцикл',
      'Блок із тижнів росту й розвантаження в кінці. Запас до відмови меншає щотижня. Якщо не знаєш, що обрати — це.')+
    mqCard('run','plain','Простий план',
      'Без блоку й без розвантаження за розкладом. План просто повторюється, а сети підлаштовуються після кожного тренування.')+
    '</div>';
}
function mqName(){
  return'<label class="field"><span>'+esc(tr('Назва'))+'</span>'+
    '<input type="text" id="mq_name" value="'+esc(MQ.name)+'" placeholder="'+esc(tr('Мій план'))+'" '+
    'oninput="MQ.name=this.value"></label>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
    esc(tr('Можна лишити порожнім — тоді план називатиметься «Мій план».'))+'</p>';
}
function mqGoal(){
  const sub={bulk:'Їсти понад витрати, рости',cut:'Їсти менше за витрати, худнути',
             maintain:'Тримати вагу на місці'};
  return'<div class="stack" style="gap:8px">'+
    DIET_KINDS.map(function(k){return mqCard('goal',k,DIET_KIND_N[k],sub[k]||'')}).join('')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">'+
    esc(tr('Це звʼязує план із харчуванням: цілі на день рахуються під цю фазу. Самі калорії задаються у «Стратегії» — тут лише напрям.'))+'</p>';
}
function mqDays(){
  return'<div style="margin-top:4px">'+dayPills(MQ.per,0,'mqPer')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">'+
    esc(tr('Скільки днів ти реально маєш. Потім можна додати ще день або прибрати зайвий.'))+'</p>';
}
function mqPer(v){MQ.per=Math.max(1,Math.min(7,+v||3));mqDraw()}

/* The answers become a draft and the editor opens on it. The phase is only
   pointed at, not started: starting one would invent calorie targets from
   nothing, and the nutrition side refuses to do that for a reason. */
function mqApply(){
  const q=MQ; MQ=null;
  newBuilder();
  MB.run=q.run==='plain'?'plain':'meso';
  MB.name=(q.name||'').trim();
  MB.days=[];
  for(let i=0;i<q.per;i++)MB.days.push({name:tr('День')+' '+(i+1),slots:[]});
  if(q.goal&&DIET_KINDS.indexOf(q.goal)>=0)ST.profile.goal=q.goal;
  mbKeep();save();
  closeSheet();
  go('mesoNew');window.scrollTo(0,0);
}

/* ---------- another day, onto the plan that is already running ----------
   "I can build the other days the same way and add them to the plan I have."
   The editor already edits a whole plan, so this is not a second editor: the
   running plan is loaded into it with one empty day on the end, and saving
   replaces it. */
function mbAddDay(){
  const m=(ST.mesos||[]).filter(function(x){return x.active})[0]||
          (ST.mesos||[])[ST.mesos.length-1];
  if(!m){mbQuick();return}
  newBuilder({name:m.name,kind:m.kind,tpl:m.tpl,focus:m.focus,
    days:m.days.map(function(d){return{name:d.name,slots:d.slots.map(function(s){return Object.assign({},s)})}})});
  MB.run=m.run==='plain'?'plain':'meso';
  MB.onto=m.id;                       /* saved back over this one */
  MB.days.push({name:tr('День')+' '+(MB.days.length+1),slots:[]});
  mbKeep();go('mesoNew');window.scrollTo(0,0);
}
