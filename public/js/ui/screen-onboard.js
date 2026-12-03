/* OVERHUMAN — screen: first run, and choosing how to train
   Registration, then an offer to import, then the question of how to train.
   Theme, language, units, goal and integrations are not asked here; they live
   in the profile.
*/

/* ============================================================
   First run: account -> import -> how to train
   ============================================================ */
const OBSTEPS=['auth','import','train'];
function onboardStep(){
  const o=onboard();
  if(o.done)return null;
  if(!signedIn()&&!o.auth)return'auth';
  if(!o.imp)return'import';
  return'train';
}
function obSet(k){onboard()[k]=true;save();NAV=[];render();window.scrollTo(0,0)}
function viewOnboard(step){
  if(step==='auth')return obAuth();
  if(step==='import')return obImport();
  return obBack('imp')+viewHow(true);
}
function obBack(k){
  return'<button class="btn sm ghost" style="margin-bottom:12px" onclick="onboard().'+k+'=false;save();render()">‹ Назад</button>';
}

/* Step 1 — registration. Asked first; the app still works without it, so a
   phone with no signal or a letter that never arrives cannot lock anyone out. */
function obAuth(){
  const e=CL().email||'';
  return'<div class="empty" style="padding-bottom:18px">'+brandBlock()+'</div>'+
    '<h2 style="font-size:22px">Спочатку — акаунт</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Пароля немає: на пошту прийде код. Акаунт потрібен для друзів, стрічки та спільних тренувань. '+
    'Самі тренування зберігаються на цьому пристрої.</p>'+
    '<div class="card" style="margin-top:16px"><label class="field"><span>Пошта</span>'+
    '<input type="email" id="au_mail" inputmode="email" autocomplete="email" value="'+esc(e)+'" placeholder="you@example.com" '+
    'onkeydown="if(event.key===\'Enter\')authRequest()"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="authRequest()">Надіслати код</button>'+
    '<div id="au_msg" class="tiny muted center" style="margin-top:10px"></div></div>'+
    '<button class="btn block ghost" style="margin-top:12px" onclick="obSet(\'auth\')">Продовжити без акаунта</button>'+
    '<div class="center" style="margin-top:18px"><button class="btn ghost sm" onclick="seedDemo()">Заповнити демо-даними</button></div>';
}

/* Step 2 — progress made elsewhere. Only Hevy is real; Strava and Garmin are
   named as not built, never offered as if they worked. */
function obImport(){
  const n=ST.sessions.filter(s=>s.hevy).length;
  let h=(signedIn()?'':obBack('auth'))+
    '<h2 style="font-size:22px">Є прогрес в інших застосунках?</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Перенесемо історію — тоді рекорди, графіки й підказки ваги працюють із першого дня, а не з нуля.</p>';
  if(n)h+='<div class="card" style="margin-top:16px"><div class="readout"><b class="num">'+n+'</b><span>тренувань перенесено з Hevy</span></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="obSet(\'imp\')">Далі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="importHevySheet()">Додати ще файл</button></div>';
  else h+='<div class="stack" style="margin-top:16px">'+
    '<button class="card" style="width:100%;text-align:left" onclick="importHevySheet()"><div class="spread"><div>'+
      '<b>Так, у Hevy</b><div class="tiny muted" style="margin-top:4px">Файл CSV з експорту: тренування, сети, розминки, суперсети, RPE.</div></div>'+
      '<span class="dim">›</span></div></button>'+
    '<div class="card flat"><b class="sm">Strava · Garmin</b>'+
      '<div class="tiny muted" style="margin-top:4px">Ще не підключаються. Зʼявляться — знайдеш у профілі, в інтеграціях.</div></div>'+
    '<button class="btn block" onclick="obSet(\'imp\')">Ні, починаю з нуля</button></div>';
  return h;
}

/* ============================================================
   SCREEN: how to train — three ways to the same engine
   ============================================================ */
function viewHow(first){
  const opt=(title,sub,fn)=>'<button class="card" style="width:100%;text-align:left" onclick="'+fn+'"><div class="spread"><div>'+
    '<b>'+title+'</b><div class="tiny muted" style="margin-top:4px">'+sub+'</div></div><span class="dim">›</span></div></button>';
  return(first?'':'<button class="btn sm ghost" style="margin-bottom:12px" onclick="back()">‹ Назад</button>')+
    '<h2 style="font-size:22px">Як будемо тренуватися?</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Що б ти не обрав, далі однаково: записуєш сети, після тренування відповідаєш, як відновився, — і наступний тиждень підлаштовується.</p>'+
    '<div class="stack" style="margin-top:16px">'+
    opt('Готова програма','Все тіло, верх/низ, штовхай/тягни/ноги, спеціалізація на одній зоні. Обрав — і тренуєшся сьогодні.',"go('lib')")+
    opt('Свій план','Свої дні, вправи, сети й повтори з нуля.',"openBuilder('custom')")+
    opt('Блок за системою RP','Для тих, хто знає метод Renaissance Periodization: сам задаєш довжину блоку й запас до відмови по тижнях.',"openBuilder('rp')")+
    '</div>';
}

/* ---------- library ---------- */
let LIBDAYS=0;
function viewLib(){
  const list=PROGRAMS.filter(p=>!LIBDAYS||p.per===LIBDAYS);
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">Готові програми</h2>'+
    '<p class="muted sm">Скільки днів на тиждень ти реально маєш?</p>'+
    '<div class="row wrap" style="margin:12px 0 16px">'+
    [[0,'Усі']].concat([3,4,5,6].map(n=>[n,n+(n>4?' днів':' дні')])).map(([n,l])=>
      '<button class="pill '+(LIBDAYS===n?'acc':'')+'" onclick="LIBDAYS='+n+';render()">'+l+'</button>').join('')+'</div>';
  h+='<div class="stack">'+list.map(p=>
    '<button class="card" style="width:100%;text-align:left" onclick="go(\'prog\',{id:\''+p.id+'\'})"><div class="spread"><div class="grow">'+
    '<b>'+p.n+'</b><div class="tiny muted" style="margin-top:4px">'+p.who+'</div>'+
    '<div class="row wrap tiny" style="margin-top:10px">'+
    '<span class="pill">'+p.time+' хв</span>'+
    '<span class="pill '+(p.weak?'warn':'ok')+'">кожна група '+p.freq+'× на тиждень</span></div></div>'+
    '<span class="dim">›</span></div></button>').join('')+'</div>';
  if(!list.length)h+='<p class="muted sm center" style="padding:20px">На стільки днів готової програми немає — склади свою.</p>';
  return h;
}
let PFOCUS='necktraps';
function viewProgram(p){
  const P=progById(p.id); if(!P)return viewLib();
  const focus=P.spec?PFOCUS:null, days=programDays(P.id,focus), fc=rampForecast(days), fq=programFrequency(days);
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">'+P.n+'</h2>'+
    '<p class="muted sm">'+P.who+'</p>';
  if(P.spec){
    h+='<div class="sectitle" style="margin-top:16px">Що ростимо</div><div class="row wrap">'+
      Object.keys(FOCUS).map(k=>'<button class="pill '+(PFOCUS===k?'acc':'')+'" onclick="PFOCUS=\''+k+'\';render()">'+FOCUS[k].n+'</button>').join('')+'</div>';
    if(focus==='necktraps')h+='<p class="tiny muted" style="margin:10px 0 0">Шия стоїть у кінці тренувань: втомлена шия під штангою чи у важкій тязі — зайвий ризик. '+
      'Обʼєм на старті малий: нетренована шия дуже болить.</p>';
  }
  h+='<div class="card" style="margin-top:16px"><div class="readout"><b class="num">'+fc.weeks+'</b><span>тижнів росту + тиждень розвантаження</span></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+P.why+'</p></div>';

  h+='<div class="sectitle" style="margin-top:18px">Тиждень</div>';
  days.forEach((d,i)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">D'+(i+1)+' · '+d.name+'</b>'+
      '<span class="tiny dim num">'+sum(d.slots.map(s=>s.sets))+' сетів</span></div>'+
      d.slots.map(s=>'<div class="lrow" style="padding:9px 0"><span class="grow sm">'+esc(exName(s.exId))+'</span>'+
        '<span class="num tiny muted">'+s.sets+' × '+s.repLow+'–'+s.repHigh+'</span></div>').join('')+'</div>';
  });

  const F=focus?FOCUS[focus].mus:[];
  h+='<div class="sectitle" style="margin-top:18px">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 10px">Прямі сети на тиждень; риски: MEV · MAV · MRV. '+
    (focus?'Обрана зона стартує між MEV і MAV, решта — на підтримці.':'Старт між MEV і MAV: є куди рости.')+
    (fc.rows.some(r=>MUS[r.k].prov)?' * Для шиї орієнтирів RP немає — це обережна стеля.':'')+'</p>'+
    fc.rows.slice().sort((a,b)=>(F.indexOf(b.k)>=0)-(F.indexOf(a.k)>=0)).map(r=>volBar(r.k,r.start)).join('')+
    '<p class="tiny muted" style="margin:8px 0 0">Частота: '+fc.rows.map(r=>mn(r.k)+' '+fq[r.k]+'×').join(' · ')+'</p></div>';

  h+='<button class="btn block primary" style="margin-top:16px" onclick="startProgram(\''+P.id+'\')">Почати програму</button>'+
     '<button class="btn block ghost" style="margin-top:8px" onclick="editProgram(\''+P.id+'\')">Змінити вправи перед стартом</button>';
  return h;
}
function startProgram(id){
  const P=progById(id), m=programMeso(id,P&&P.spec?PFOCUS:null); if(!m)return;
  activateMeso(m);onboard().done=true;save();
  VW=null;NAV=[];TAB='train';toast('Програму розпочато');render();window.scrollTo(0,0);
}
function editProgram(id){
  const P=progById(id), f=P.spec?PFOCUS:null;
  openBuilder('custom',{name:P.n.split(' · ')[0]+(f?' · '+FOCUS[f].n:''),days:programDays(id,f),kind:'library',tpl:id,focus:f});
}
