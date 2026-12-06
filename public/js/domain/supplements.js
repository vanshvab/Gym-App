/* OVERHUMAN — supplements
   Only what has evidence behind it for a lifter, and only what the person
   picks: nothing is shown until it is chosen, because a list of twenty pills
   reads as advice to take twenty pills.

   Each one carries when it works best, a dose to start from, what it is for,
   and whether its effect is ACUTE (shows the same day or night — caffeine
   before a session, magnesium before sleep) or CHRONIC (builds over weeks —
   creatine, vitamin D, omega-3). The difference decides how a pattern may be
   read: comparing tonight's sleep with tonight's magnesium makes sense;
   comparing today's lift with today's creatine does not, creatine works by
   saturation and a skipped day changes nothing.

   Timing is an anchor, not a clock: 'pre' means before the usual training
   time, 'bed' before the usual bedtime, so moving either moves the plan.

   Sources are summarised in NUTRITION.md style, not cited per pill here: the
   ISSN position stands on creatine (2017), caffeine (2021) and beta-alanine
   (2015); citrulline from the 2020 meta-analysis of Trexler et al.; ashwagandha
   from the 2021 systematic review of Lopresti; ZMA's testosterone claim did
   not replicate (Koehler 2009) and is not made here.

   Layer rule: files under domain/ and core/ never touch the DOM.          */

const SUPPS=[
  {id:'creatine',  g:'train', n:'Креатин',            dose:'5 г',        at:'any',  days:'all',   effect:'chronic', on:'train',
   why:'Найкраще досліджена добавка для сили й маси: +5–10 % у силі та трохи більше приросту мʼязів за місяці. Час не важить — важить щоденність, і в дні відпочинку теж.',
   tip:'Будь-коли, щодня. Можна з їжею або протеїном. Перші тижні вага +1–2 кг — це вода в мʼязах.'},
  {id:'caffeine',  g:'train', n:'Кофеїн',             dose:'200 мг',     at:'pre',  pre:45, days:'train', effect:'acute', on:'train',
   why:'3–6 мг на кг за 30–60 хвилин до тренування додають кілька повторів і зменшують відчуття зусилля.',
   tip:'За 45 хвилин до тренування. Не пізніше ніж за 8 годин до сну — інакше платиш сном.'},
  {id:'citrulline',g:'train', n:'Цитрулін малат',     dose:'6–8 г',      at:'pre',  pre:60, days:'train', effect:'acute', on:'train',
   why:'Невеликий, але повторюваний ефект: на 1–2 повтори більше в підходах до відмови й менше крепатури.',
   tip:'За годину до тренування, лише в дні тренувань.'},
  {id:'betaalanine',g:'train',n:'Бета-аланін',        dose:'3,2–6,4 г',  at:'meal', days:'all',   effect:'chronic', on:'train',
   why:'Накопичується тижнями й допомагає в підходах на 1–4 хвилини — висока кількість повторів, короткий відпочинок. Поколювання шкіри — нормально.',
   tip:'Щодня, розбити на 2–3 прийоми з їжею — менше поколювання.'},
  {id:'vitd',      g:'health',n:'Вітамін D3',         dose:'2000 МО',    at:'breakfast', days:'all', effect:'chronic', on:'energy',
   why:'Узимку на півночі майже в усіх нестача. Нестача — це слабкість, гірший імунітет і настрій; добавка прибирає саме нестачу, понад норму не дає нічого.',
   tip:'Зранку з їжею, де є жир. Ідеально — перевірити рівень у крові.'},
  {id:'omega3',    g:'health',n:'Омега-3',            dose:'1–3 г EPA+DHA', at:'meal', days:'all', effect:'chronic', on:'recovery',
   why:'Серце, суглоби, трохи менше крепатури. Рахується EPA+DHA, а не «риб’ячий жир» на етикетці.',
   tip:'З їжею — менше відрижки й краще засвоюється.'},
  {id:'magnesium', g:'sleep', n:'Магній (гліцинат)',  dose:'200–400 мг', at:'bed',  days:'all',   effect:'acute', on:'sleep',
   why:'Нестача часта в тих, хто багато потіє. У декого помітно покращує сон.',
   tip:'За годину до сну. Гліцинат чи цитрат — не оксид.'},
  {id:'zma',       g:'sleep', n:'ZMA',                dose:'1 порція',   at:'bed',  days:'all',   effect:'acute', on:'sleep',
   why:'Цинк + магній + B6. Тестостерон не піднімає (дослідження не підтвердились), але прибирає нестачу цинку й магнію; у декого кращий сон.',
   tip:'Перед сном натщесерце. Не разом із молочним і кальцієм — вони заважають засвоєнню цинку.'},
  {id:'ashwagandha',g:'sleep',n:'Ашваганда',          dose:'300–600 мг', at:'bed',  days:'all',   effect:'chronic', on:'sleep',
   why:'Знижує стрес і кортизол, покращує сон; невеликий плюс до сили. Ефект за 4–8 тижнів.',
   tip:'Увечері. Не при проблемах щитоподібної залози, вагітності чи заспокійливих — спершу лікар.'},
  {id:'melatonin', g:'sleep', n:'Мелатонін',          dose:'0,5–1 мг',   at:'bed',  bed:45, days:'all', effect:'acute', on:'sleep',
   why:'Допомагає швидше заснути й зсунути режим. Малої дози досить — більше не краще.',
   tip:'За 30–60 хвилин до сну.'},
  {id:'probiotic', g:'health',n:'Пробіотик',          dose:'за етикеткою', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   why:'Травлення, особливо після антибіотиків. На силу й масу не впливає.',
   tip:'Зранку з їжею.'},
  {id:'multi',     g:'health',n:'Мультивітаміни',     dose:'1 порція',   at:'breakfast', days:'all', effect:'chronic', on:'energy',
   why:'Страховка, коли раціон вузький, особливо на сушці. Не замінює їжу.',
   tip:'Зі сніданком.'},
  /* Added at the owner's request for what is on the shelf at home. Every
     number below is taken from the source named next to it, checked 2026-12-06.
     iron  Nycoplus Ferro-Retard: 1 tablet = 100 mg Fe2+; 1 tablet morning and/or
           evening, swallowed whole with half a glass of water, standing or sitting
             https://www.vitusapotek.no/kosthold-og-kosttilskudd/nycoplus-ferro-ret-detab-100mg-100-stk-595520
           away from meals (empty stomach in the morning or between main meals);
           vegetables, dairy, coffee, tea at least 2 h apart — Norwegian Medicines
           Agency, OTC report for oral ferrous iron
             https://dmp.no/globalassets/documents/godkjenning/godkjenning-av-legemidler/otc/virkestoffrapporter/a-b/b03-ferroglysinsulfatkomplekspentahydrat---17022020-endelig-versjon.pdf
           calcium inhibits iron absorption
             https://examine.com/faq/which-foods-or-supplements-decrease-iron-absorption/
           ferritin below 30 mcg/L suggests deficiency (NIH ODS)
             https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/
           alternate days absorb more (Stoffel 2017, Lancet Haematol 4:e524)
             https://doi.org/10.1016/S2352-3026(17)30182-5
     copper Solgar Chelated Copper: 2.5 mg per tablet, 1 tablet daily preferably
           with a meal  https://solgar.com/?p=328
           label PDF  https://api.ods.od.nih.gov/dsld/s3/pdf/71688.pdf
           RDA 900 mcg, deficiency uncommon, women eat ~1,100 mcg/day (NIH ODS)
             https://ods.od.nih.gov/factsheets/Copper-HealthProfessional/
           UL 10 mg from all sources  https://ods.od.nih.gov/factsheets/Copper-Consumer/
           high supplemental zinc depletes copper, anaemia (Linus Pauling Institute)
             https://lpi.oregonstate.edu/mic/minerals/copper
     B     Life Extension BioActive Complete B-Complex: serving 2 capsules, B6 100 mg,
           2 capsules daily with food  https://api.ods.od.nih.gov/dsld/s3/pdf/232592.pdf
           EFSA 2023 UL for B6 in adults 12 mg/day; peripheral neuropathy is the
           critical effect  https://doi.org/10.2903/j.efsa.2023.8006
           B12 is short in people who eat little or no animal food (NIH ODS)
             https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/
     ACES  Carlson ACES: 2 soft gels = A 3000 mcg RAE (beta-carotene), C 1000 mg
           (1111% DV), E 268 mg (1787% DV), selenium 100 mcg; 2 soft gels daily at
           mealtime  https://api.ods.od.nih.gov/dsld/s3/pdf/209370.pdf
           C 1000 + E 235 mg/day, young, 10 weeks strength: signalling reduced,
           hypertrophy not significantly blunted (Paulsen 2014, J Physiol 592:5391)
             https://pmc.ncbi.nlm.nih.gov/articles/PMC7050865/ (dose, same cohort)
           same doses, 11 weeks endurance: mitochondrial markers blunted
             https://pubmed.ncbi.nlm.nih.gov/24492839/
           same doses, men 60–81, 12 weeks strength: lean mass +1.4% vs +3.9%
           placebo (Bjørnsen 2016)  https://pubmed.ncbi.nlm.nih.gov/26129928/
     ALCAR Doctor's Best: 500 mg capsules, 2 capsules daily preferably on an empty
           stomach  https://www.vitacost.com/products/doctor-s-best-acetyl-l-carnitine-60-veggie-caps-500-mg-per-capsule-28
           healthy bodies make all the carnitine they need; athletic results mixed
             https://ods.od.nih.gov/factsheets/Carnitine-Consumer/
           no evidence for extra fat loss (Australian Institute of Sport)
             https://www.ais.gov.au/__data/assets/pdf_file/0010/1000072/36194_Sport-supplement-fact-sheets-Carnitine-v2.pdf
           cognition in elderly with fatigue: two trials, same researchers
             https://www.alzdiscovery.org/cognitive-vitality/ratings-detail/acetyl-lcarnitine
     TUDCA Nutricost: 250 mg, 1 capsule daily with 8–12 oz (240–350 ml) of water
             https://www.iherb.com/pr/nutricost-tudca-250-mg-60-capsules/140772
           human benefit unclear, evidence mostly cells and animals (Examine)
             https://examine.com/faq/what-are-tudcas-main-benefits/
           effects in healthy adults unknown (ADDF Cognitive Vitality)
             https://www.alzdiscovery.org/uploads/cognitive_vitality_media/Tauroursodeoxycholic-Acid-Cognitive-Vitality-For-Researchers.pdf  */
  {id:'iron',      g:'health',n:'Залізо',             dose:'100 мг (1 таблетка)', at:'wake', days:'all', effect:'chronic', on:'energy',
   why:'Лікує й попереджає нестачу заліза. Нестачу показує аналіз крові: феритин нижче 30 мкг/л. Без нестачі користі немає, тож спершу аналіз.',
   tip:'Вранці натщесерце або між прийомами їжі, ковтати цілою з пів склянкою води, стоячи чи сидячи. Овочі, молочне, кава й чай — щонайменше через 2 години. Кальцій теж заважає засвоєнню. Через день засвоюється краще, ніж щодня — обговори це з лікарем.'},
  {id:'copper',    g:'health',n:'Мідь (хелат)',       dose:'2,5 мг (1 таблетка)', at:'meal', days:'all', effect:'chronic', on:'energy',
   why:'Нестача міді рідкісна: норма 0,9 мг на день, а жінки з їжею отримують у середньому 1,1 мг. Довгий прийом великих доз цинку може знизити мідь і дати анемію.',
   tip:'1 таблетка на день, краще з їжею. Верхня межа — 10 мг міді на день з усіх джерел разом з їжею.'},
  {id:'bcomplex',  g:'health',n:'Вітаміни групи B',   dose:'2 капсули', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   why:'Прибирає нестачу. Найчастіше бракує B12 тим, хто їсть мало тваринної їжі або зовсім її не їсть. У 2 капсулах 100 мг B6, а верхня межа в ЄС — 12 мг на день: від тривалих великих доз B6 страждають нерви, буває оніміння й поколювання.',
   tip:'2 капсули на день з їжею. Оніміння чи поколювання в пальцях — зупинись і скажи лікарю.'},
  {id:'aces',      g:'health',n:'Вітаміни A, C, E + селен', dose:'2 капсули', at:'meal', days:'all', effect:'chronic', on:'energy',
   why:'У 2 капсулах 1000 мг вітаміну C (11 добових норм), 268 мг E (18 норм), бета-каротин і 100 мкг селену. У дослідженнях 1000 мг C й 235 мг E щодня: у молодих після силового слабшали сигнали росту в мʼязі, але маса за 10 тижнів не постраждала; при бігових тренуваннях мітохондрій у мʼязі додавалося менше; у чоловіків 60–81 року за 12 тижнів маса без жиру приросла на 1,4% проти 3,9% без вітамінів.',
   tip:'2 капсули на день під час їжі. Якщо мета — сила, маса чи витривалість, такі дози щодня під питанням: спитай лікаря, чи є в них потреба.'},
  {id:'alcar',     g:'health',n:'Ацетил-L-карнітин',  dose:'1000 мг (2 капсули)', at:'wake', days:'all', effect:'chronic', on:'energy',
   why:'Здоровій людині карнітин з добавок не потрібен: тіло виробляє його само. Дослідження спортивних результатів суперечливі, а доказів на спалювання жиру немає. Мислення покращувалось у двох невеликих дослідженнях літніх людей із втомою, обидва від тих самих авторів.',
   tip:'2 капсули на день, краще натщесерце.'},
  {id:'tudca',     g:'health',n:'TUDCA',              dose:'250 мг (1 капсула)', at:'breakfast', days:'all', effect:'chronic', on:'recovery',
   why:'Жовчна кислота. Майже всі дослідження — на клітинах і тваринах, тож користь для людей неясна, а для здорових дорослих — невідома.',
   tip:'1 капсула на день зі склянкою води (240–350 мл). Про печінку більше скаже аналіз крові, ніж добавка.'}
];
const SUPP_G=[['train','Сила й тренування'],['sleep','Сон і відновлення'],['health','Здоровʼя']];
const SUPP_ON={train:'тренування',sleep:'сон',recovery:'відновлення',energy:'енергію'};
/* The person's own entries — anything not in the list above, including a
   prescription or a peptide. Nothing is suggested for them: no dose, no time,
   no claim. They are logged and read for patterns like the rest, and the
   engine's targets and volume do not change because of them. */
function suppCustom(){const s=ST.supps||{};return Array.isArray(s.custom)?s.custom:[]}
const suppDef=id=>SUPPS.find(x=>x.id===id)||suppCustom().find(x=>x.id===id)||null;
function suppAddCustom(o){
  const s=suppEdit(), n=String(o&&o.n||'').trim().slice(0,40); if(!n)return null;
  const d={id:'c_'+uid(),n,dose:String(o.dose||'').slice(0,30),at:'own',days:o.days==='train'?'train':'all',
    effect:o.effect==='acute'?'acute':'chronic',on:SUPP_ON[o.on]?o.on:'energy',custom:true,g:'own',why:'',tip:''};
  s.custom=suppCustom().concat([d]);
  s.stack.push({id:d.id,dose:d.dose,time:hm(o.time)!=null?o.time:'09:00',days:d.days,auto:false});
  return d;
}
function suppDropCustom(id){const s=suppEdit();dropRec('supp',id);s.custom=suppCustom().filter(x=>x.id!==id);suppRemove(id)}

/* ---------- state ---------- */
/* Reading the supplement settings does not create them. Opening the food
   tab used to write the whole default record into the state, which made the
   sync believe there was something to send before anybody had taken a
   supplement. suppEdit() is the one that attaches it. */
const SUPP_DEFAULTS={stack:[],log:{},train:'18:00',bed:'23:00',wake:'07:30',remind:true,custom:[]};
function suppState(){
  const s=ST.supps;
  if(!s)return suppDayHours(Object.assign({},SUPP_DEFAULTS));
  const out=Object.assign({},SUPP_DEFAULTS);
  for(const k in s)if(s[k]!==undefined)out[k]=s[k];
  return suppDayHours(out);
}
/* Wake, training and bed come from My day (domain/day.js) — for a date, so a
   weekend with other hours moves the weekend's times. */
function suppDayHours(out,date){
  if(typeof dayFor!=='function')return out;
  const d=dayFor(date||today());
  out.wake=dayHHMM(d.wake);out.bed=dayHHMM(d.sleep);out.train=dayHHMM(typeof dayTrainAt==='function'?dayTrainAt():1080);
  return out;
}
function suppEdit(){
  const s=ST.supps||(ST.supps={});
  if(!Array.isArray(s.stack))s.stack=[];
  if(!s.log||typeof s.log!=='object')s.log={};
  if(!s.train)s.train='18:00';
  if(!s.bed)s.bed='23:00';
  if(!s.wake)s.wake='07:30';
  if(s.remind===undefined)s.remind=true;
  return s;
}
const suppMine=()=>suppState().stack.filter(x=>suppDef(x.id));
const suppHas=id=>suppMine().some(x=>x.id===id);

/* ---------- when ---------- */
const hm=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?(+m[1])*60+(+m[2]):null};
const hmStr=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
/* The time it works best, from the person's own day. */
function suppIdeal(id,date){
  const d=suppDef(id), s=date?suppDayHours(suppState(),date):suppState(); if(!d)return'08:00';
  /* 00:00 is a real bedtime: `||` read it as missing and put "before bed" at 22:00. */
  const or=(v,d)=>v==null?d:v, tr=or(hm(s.train),1080), bed=or(hm(s.bed),1380), wake=or(hm(s.wake),450);
  if(d.at==='own'){const x=suppState().stack.find(y=>y.id===id);return x?x.time:'09:00'}
  if(d.at==='pre')return hmStr(tr-(d.pre||45));
  if(d.at==='bed')return hmStr(bed-(d.bed||60));
  if(d.at==='wake')return hmStr(wake+15);       // before breakfast, on an empty stomach
  if(d.at==='breakfast')return hmStr(wake+45);
  if(d.at==='meal')return hmStr(wake+5*60);     // lunch
  return hmStr(wake+45);                         // any: with breakfast, as a habit
}
function suppAdd(id){
  const s=suppEdit(); if(!suppDef(id)||suppHas(id))return;
  const d=suppDef(id);
  s.stack.push({id,dose:d.dose,time:suppIdeal(id),days:d.days,auto:true});
}
function suppRemove(id){const s=suppEdit();s.stack=s.stack.filter(x=>x.id!==id)}
function suppSet(id,o){
  const x=suppMine().find(y=>y.id===id); if(!x)return;
  if(o.time!=null&&hm(o.time)!=null){x.time=o.time;x.auto=false}
  if(o.dose!=null)x.dose=String(o.dose).slice(0,30);
  if(o.days==='all'||o.days==='train')x.days=o.days;
  if(o.auto){x.auto=true;x.time=suppIdeal(id)}
}
/* Times that follow the anchors move when the anchors do. */
function suppReanchor(){suppMine().forEach(x=>{const d=suppDef(x.id);if(x.auto!==false&&d&&d.at!=='own')x.time=suppIdeal(x.id)})}

/* Is it on the plan for this date? Training-day ones follow the week's plan
   (dayTargets' notion of a training day), so a rest day does not ask for
   pre-workout caffeine. */
function suppDue(x,d){
  if(x.days!=='train')return true;
  if(typeof weekTrainPlan!=='function')return true;
  const p=weekTrainPlan(weekStart(d));
  return !!p[d];
}
function suppToday(d){
  d=d||today();
  return suppMine().filter(x=>suppDue(x,d)).slice().sort((a,b)=>(hm(a.time)||0)-(hm(b.time)||0));
}

/* ---------- taken or not ---------- */
const suppTaken=(id,d)=>{const l=suppState().log[d||today()];return l?l[id]:undefined};
function suppMark(id,d,v){
  const s=suppEdit(), k=d||today();
  s.log[k]=s.log[k]||{};
  if(v==null)delete s.log[k][id]; else s.log[k][id]=!!v;
  /* A year is plenty to read a pattern from. */
  const cut=addDays(today(),-366);
  Object.keys(s.log).forEach(x=>{if(x<cut)delete s.log[x]});
}

/* ---------- what clashes ----------
   Rules over the stack as chosen. Each says what and what to do, nothing
   alarming: these are timing notes, not dangers. */
function suppNotes(){
  const s=suppState(), m=suppMine(), has=id=>m.find(x=>x.id===id), out=[];
  const bed=hm(s.bed)||1380;
  const caf=has('caffeine');
  if(caf){const t=hm(caf.time);if(t!=null&&bed-t<8*60)out.push({k:'warn',id:'caffeine',t:'Кофеїн пізно',p:'Менше ніж за 8 годин до сну. Половина дози ще в крові, коли лягаєш: сон коротший і мілкіший. Тренуєшся ввечері — менша доза або без нього.'})}
  if(has('zma')&&has('multi'))out.push({k:'warn',id:'zma',t:'Цинк двічі',p:'І ZMA, і мультивітаміни містять цинк. Разом легко вийти за 40 мг на день — перевір етикетки або прибери одне.'});
  if(has('zma')&&has('magnesium'))out.push({k:'warn',id:'magnesium',t:'Магній двічі',p:'ZMA уже містить магній. Окремий магній поверх — зайве; лиши щось одне.'});
  if(has('zma'))out.push({k:'cool',id:'zma',t:'ZMA без молочного',p:'Кальцій заважає засвоєнню цинку: не запивай молоком і не їж сир за 2 години до ZMA.'});
  if(has('vitd')&&has('omega3'))out.push({k:'cool',id:'vitd',t:'D3 і омега-3 разом',p:'Обидва засвоюються з жиром — зручно приймати разом із найситнішим прийомом їжі.'});
  if(has('creatine')&&has('caffeine'))out.push({k:'cool',id:'creatine',t:'Креатин і кофеїн',p:'Сумісні: давня теза, що кофеїн «гасить» креатин, на практиці не підтвердилась.'});
  if(has('ashwagandha'))out.push({k:'cool',id:'ashwagandha',t:'Ашваганда',p:'Якщо приймаєш ліки для щитоподібної, від тиску чи заспокійливі — спершу лікар.'});
  return out;
}

/* ---------- patterns ----------
   What the person's own days say. Never a verdict on the supplement: a
   difference between days they took it and days they did not, with how many
   days stand behind each side, and only once there are enough of both.

   Acute ones are compared night by night or session by session. Chronic ones
   are not compared day to day at all — a skipped day of creatine changes
   nothing — they show how steady the habit is, and whether the stretch with
   it looks different from the stretch before it began. */
const SUPP_MIN=5;
function sleepAfter(d){const r=typeof privDay==='function'?privDay(addDays(d,1)):null;return r&&typeof r.sleep==='number'?r.sleep:null}
function energyOn(d){const r=typeof privDay==='function'?privDay(d):null;return r&&typeof r.energy==='number'?r.energy:null}
/* How a session went against the one before for the same lifts: the mean
   change of the best estimated 1RM, in percent. */
function sessionProgress(sess){
  const ch=[];
  (sess.entries||[]).forEach(function(en){
    const best=Math.max.apply(null,[0].concat(workSets(en).map(function(x){return e1rm(+x.w||0,+x.reps||0,0)})));
    if(!best)return;
    const prev=ST.sessions.filter(function(s){return s.date<sess.date&&s.entries.some(function(e){return e.exId===en.exId&&workSets(e).length})})
      .sort(function(a,b){return a.date<b.date?1:-1})[0];
    if(!prev)return;
    const pe=prev.entries.find(function(e){return e.exId===en.exId});
    const pb=Math.max.apply(null,[0].concat(workSets(pe).map(function(x){return e1rm(+x.w||0,+x.reps||0,0)})));
    if(pb>0)ch.push((best/pb-1)*100);
  });
  return ch.length?ch.reduce(function(a,b){return a+b},0)/ch.length:null;
}
/* Soreness reported before a session (the meso feedback, 0 = none … 3 =
   still sore), averaged over the muscles asked about: the closest thing the
   app has to "how recovered". Lower is better. */
function soreOn(d){
  const ss=ST.sessions.filter(x=>x.date===d&&x.fb);
  const v=[];ss.forEach(x=>Object.keys(x.fb).forEach(k=>{const f=x.fb[k];if(f&&typeof f.sore==='number')v.push(f.sore)}));
  return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
}
const progressOn=k=>{const s=ST.sessions.find(x=>x.date===k);return s?sessionProgress(s):null};
/* Weight trend change per week across a stretch of days, or null. */
function weightRate(from,to){
  if(typeof trendSeries!=='function'||to<=from)return null;
  const ser=trendSeries(400), a=trendAt(ser,from), b=trendAt(ser,to);
  const wk=(dayNum(to)-dayNum(from))/7;
  return a&&b&&wk>=1?(b-a)/wk:null;
}
/* Everything the app can read a day by, for any entry — the list's or the
   person's own. Each says which way is better, so a difference can be read
   without knowing what the thing is. */
const SUPP_METRICS=[
  {k:'sleep',   n:'Сон',          unit:'з 5', fn:d=>{const v=sleepAfter(d);return v==null?null:v+1}, better:1},
  {k:'energy',  n:'Енергія',      unit:'з 5', fn:d=>{const v=energyOn(d);return v==null?null:v+1},   better:1},
  {k:'train',   n:'Тренування',   unit:'%',   fn:progressOn, better:1},
  {k:'recovery',n:'Крепатура',    unit:'з 3', fn:soreOn,     better:-1}
];
function suppPattern(id,days){
  const d=suppDef(id); if(!d)return null;
  days=days||90;
  const log=suppState().log, from=addDays(today(),-days);
  const marked=Object.keys(log).filter(k=>k>=from&&k<=today()&&log[k][id]!=null);
  const yes=marked.filter(k=>log[k][id]===true), no=marked.filter(k=>log[k][id]===false);
  const res={id,effect:d.effect,on:d.on,marked:marked.length,yes:yes.length,no:no.length,
    adherence:marked.length?Math.round(yes.length/marked.length*100):null,metrics:[],before:d.effect!=='acute'};
  const avgOf=(list,fn)=>{const v=list.map(fn).filter(x=>x!=null);return v.length?{m:v.reduce((a,b)=>a+b,0)/v.length,n:v.length}:{m:null,n:0}};
  let A=yes, B=no, first=null;
  if(d.effect!=='acute'){
    /* Before and since: the 28 days before the first mark against the time
       since. Weeks-long effects are not compared day against day. */
    first=Object.keys(log).filter(k=>log[k][id]!=null).sort()[0];
    if(!first)return res;
    A=[];B=[];
    for(let i=1;i<=28;i++)B.push(addDays(first,-i));
    for(let k=first;k<=today();k=addDays(k,1))A.push(k);
  }
  SUPP_METRICS.forEach(function(m){
    const a=avgOf(A,m.fn), b=avgOf(B,m.fn);
    const enough=a.n>=SUPP_MIN&&b.n>=SUPP_MIN&&(d.effect==='acute'||A.length>=21);
    const diff=a.m!=null&&b.m!=null?a.m-b.m:null;
    res.metrics.push({k:m.k,name:m.n,unit:m.unit,with:a,without:b,enough,diff,
      good:diff==null||Math.abs(diff)<0.05?null:(diff*m.better>0),main:m.k===d.on||(d.on==='recovery'&&m.k==='recovery')});
  });
  /* Weight: only over weeks, and only for the long-acting — a single day
     with something tells nothing about the scale. */
  if(d.effect!=='acute'&&first){
    const since=weightRate(first,today()), before=weightRate(addDays(first,-28),first);
    res.metrics.push({k:'weight',name:'Вага',unit:'кг/тиж',with:{m:since,n:since==null?0:1},without:{m:before,n:before==null?0:1},
      enough:since!=null&&before!=null&&dayNum(today())-dayNum(first)>=21,diff:since!=null&&before!=null?since-before:null,good:null,main:false});
  }
  /* What it was chosen for first, then the rest. */
  res.metrics.sort((x,y)=>(y.main?1:0)-(x.main?1:0));
  res.metric=res.metrics[0]||null;
  return res;
}

/* ---------- the plan the server needs for reminders ----------
   The next seven days, each item at its time, already filtered to the days
   it is due. The server only has to compare times; it knows nothing about
   training plans. */
function suppSchedule(){
  const out=[];
  for(let i=0;i<7;i++){
    const d=addDays(today(),i);
    suppToday(d).forEach(function(x){
      const def=suppDef(x.id);
      const auto=x.auto!==false&&def.at!=='own';
      out.push({date:d,time:auto?suppIdeal(x.id,d):x.time,id:x.id,name:def.n,taken:suppTaken(x.id,d)===true});
    });
  }
  return out;
}
