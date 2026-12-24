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

/* @source S71 */
const SUPPS=[
  {id:'creatine',  g:'train', n:'Креатин',            dose:'5 г',        at:'any',  days:'all',   effect:'chronic', on:'train',
   why:'Найкраще досліджена добавка для сили й маси: +5–10 % у силі та трохи більше приросту мʼязів за місяці. Час не важить — важить щоденність, і в дні відпочинку теж.',
   tip:'Будь-коли, щодня. Можна з їжею або протеїном. Перші тижні вага +1–2 кг — це вода в мʼязах.'},
  {id:'caffeine',  g:'train', n:'Кофеїн',             dose:'200 мг',     at:'pre',  pre:45, days:'train', effect:'acute', on:'train',
   why:'supp.cat.cafWhy',   // says why 200 mg beside the studies' 3–6 mg/kg (audit N13)
   tip:'За 45 хвилин до тренування. Не пізніше ніж за 8 годин до сну — інакше платиш сном.'},
  {id:'citrulline',g:'train', n:'Цитрулін малат',     dose:'6–8 г',      at:'pre',  pre:60, days:'train', effect:'acute', on:'train',
   why:'supp.cat.citrWhy',
   tip:'За годину до тренування, лише в дні тренувань.'},
  {id:'betaalanine',g:'train',n:'Бета-аланін',        dose:'3,2–6,4 г',  at:'meal', days:'all',   effect:'chronic', on:'train',
   why:'Накопичується тижнями й допомагає в підходах на 1–4 хвилини — висока кількість повторів, короткий відпочинок. Поколювання шкіри — нормально.',
   tip:'Щодня, розбити на 2–3 прийоми з їжею — менше поколювання.'},
  {id:'vitd',      g:'health',n:'Вітамін D3',         dose:'2000 МО',    at:'breakfast', days:'all', effect:'chronic', on:'energy',
   why:'Узимку на півночі майже в усіх нестача. Нестача — це слабкість, гірший імунітет і настрій; добавка прибирає саме нестачу, понад норму не дає нічого.',
   tip:'Зранку з їжею, де є жир. Ідеально — перевірити рівень у крові.'},
  {id:'omega3',    g:'health',n:'Омега-3',            dose:'1–3 г EPA+DHA', at:'meal', days:'all', effect:'chronic', on:'recovery',
   why:'supp.cat.omegaWhy',
   tip:'З їжею — менше відрижки й краще засвоюється.'},
  {id:'magnesium', g:'sleep', n:'Магній (гліцинат)',  dose:'supp.cat.mgDose', at:'bed',  days:'all',   effect:'acute', on:'sleep',
   why:'Нестача часта в тих, хто багато потіє. У декого помітно покращує сон.',
   tip:'supp.cat.mgTip'},   // the top dose no longer above the supplemental upper limit, SUPP_MG_UL (audit N13)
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
  {id:'iron',      g:'health',n:'Залізо',             dose:'supp.cat.feDose', at:'wake', days:'all', effect:'chronic', on:'energy',
   why:'supp.cat.feWhy',    // only as prescribed; no dose above the upper limit without one, SUPP_FE_UL (audit N13)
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
const SUPP_ON={train:1,sleep:1,recovery:1,energy:1};      // what it is for; in words: supp.on_<id>
/* The person's own entries — anything not in the list above, including a
   prescription or a peptide. Nothing is suggested for them: no dose, no time,
   no claim. They are logged and read for patterns like the rest, and the
   engine's targets and volume do not change because of them. */
function suppCustom(){const s=ST.supps||{};return Array.isArray(s.custom)?s.custom:[]}
const suppDef=id=>SUPPS.find(x=>x.id===id)||suppCustom().find(x=>x.id===id)||null;
const suppOwnClock=d=>!!d&&(d.custom||d.at==='own');
/* ---------- your own: the schedule, the dose, the stock ----------
   A person adds what they really take — a supplement the catalogue does not
   have, or a medicine — and it has to hold what they really do: 2 mg once a
   week is not "every day at 09:00". The record (ST.supps.custom, one per id,
   merged by id, removed only by a tombstone) carries:
     n        the name as typed
     amount   the dose as a number, or null — left empty, it reads "from my
              doctor" and the app never fills it in (screen-supps.js)
     unit     SUPP_UNITS
     form     SUPP_FORMS; an injection may rotate its site (rotate, si)
     sched    {kind, start, every, days, on, off} — SUPP_KINDS below
     stock    {left} in the dose's unit, or null
     note     the person's own words
     info     {cls, status} from the lookup (domain/supp-safety.js), or null
     at       when the person last changed it: two devices editing the same
              record keep the newer one whole (CLAUDE.md, State)
   The times live on the stack entry beside it (times[], time = the first),
   as for a catalogue item, so the reminders and the day card read both alike. */
const SUPP_UNITS=['mg','mcg','g','iu','ml','caps','tabs','drops','scoops'];
const SUPP_FORMS=['capsule','tablet','powder','liquid','injection','drops','other'];
const SUPP_SITES=['abdL','abdR','thighL','thighR','armL','armR'];
const SUPP_KINDS=['daily','every','weekdays','cycle','train','prn'];
/* The keys of their words, written out whole so the string checks can see
   every one (test/strings.test.js). */
const SUPP_UNIT_N={mg:'supp.unitN.mg',mcg:'supp.unitN.mcg',g:'supp.unitN.g',iu:'supp.unitN.iu',ml:'supp.unitN.ml',
  caps:'supp.unitN.caps',tabs:'supp.unitN.tabs',drops:'supp.unitN.drops',scoops:'supp.unitN.scoops'};
const SUPP_TIMES_MAX=6;
/* The schedule as given, or null when it is not one. Refused, not mended:
   a form that saved "every 0 days" as something else would lie about it. */
function suppSched(o){
  o=o||{};
  const kind=SUPP_KINDS.includes(o.kind)?o.kind:null; if(!kind)return null;
  const start=/^\d{4}-\d{2}-\d{2}$/.test(o.start||'')?o.start:today();
  const int=(v,lo,hi)=>{const n=Math.round(+v);return isFinite(n)&&n>=lo&&n<=hi?n:null};
  const out={kind,start};
  if(kind==='every'){out.every=int(o.every,2,90);if(out.every==null)return null}
  if(kind==='weekdays'){const d=[...new Set((o.days||[]).map(x=>int(x,1,7)).filter(x=>x!=null))].sort();if(!d.length)return null;out.days=d}
  if(kind==='cycle'){out.on=int(o.on,1,52);out.off=int(o.off,1,52);if(out.on==null||out.off==null)return null}
  return out;
}
/* What is wrong with a form, as a code the screen turns into a sentence
   (supp.err.*), or '' when it can be saved. */
function suppCustomError(o){
  o=o||{};
  if(!String(o.n||'').trim())return'name';
  const a=o.amount==null||o.amount===''?null:+o.amount;
  if(a!=null&&!(isFinite(a)&&a>0&&a<100000))return'amount';
  if(!SUPP_UNITS.includes(o.unit||'mg'))return'amount';
  const sc=o.sched||{};
  if(!suppSched(sc))return sc.kind==='every'?'every':sc.kind==='weekdays'?'days':sc.kind==='cycle'?'cycle':'times';
  const raw=(o.times||[]).map(String);
  if(raw.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))return'times';
  if(sc.kind!=='prn'&&!raw.length)return'times';
  const l=o.stock&&o.stock.left!=null&&o.stock.left!==''?+o.stock.left:null;
  if(l!=null&&!(isFinite(l)&&l>=0&&l<1e6))return'stock';
  /* caffeine a serving (a pill or a pre-workout): empty, or a real dose (domain/nutrients.js CAF_ODD) */
  if(o.caf!=null&&o.caf!==''&&!(typeof cafMgOk==='function'&&cafMgOk(o.caf)))return'caf';
  /* what one serving holds: every row a name and an amount above zero */
  const ing=o.ing===undefined?[]:suppIngList(o.ing);
  if(!ing)return'ing';
  const cg=ing.find(x=>x.k==='caffeine');
  if(cg&&!(typeof cafMgOk==='function'&&cafMgOk(cg.amt)))return'caf';
  return'';
}
function suppSaveCustom(o,id){
  o=o||{};
  if(suppCustomError(o))return null;
  const n=String(o.n).trim().slice(0,40), amount=o.amount==null||o.amount===''?null:+o.amount, unit=o.unit||'mg';
  const form=SUPP_FORMS.includes(o.form)?o.form:'other', sched=suppSched(o.sched);
  const times=sched.kind==='prn'?[]:[...new Set((o.times||[]).map(String))].sort().slice(0,SUPP_TIMES_MAX);
  const left=o.stock&&o.stock.left!=null&&o.stock.left!==''?+o.stock.left:null;
  const s=suppEdit(), list=suppCustom().slice(), i=id?list.findIndex(x=>x.id===id):-1;
  const was=i>=0?list[i]:null;
  const d=Object.assign({},was||{},{id:was?was.id:'c_'+uid(),n,amount,unit,form,sched,
    rotate:form==='injection'&&!!o.rotate,si:was&&typeof was.si==='number'?was.si:-1,
    stock:left==null?null:{left:Math.round(left*1000)/1000},note:String(o.note||'').slice(0,200),
    info:o.info!==undefined?o.info:(was?was.info||null:null),
    custom:true,g:'own',days:sched.kind==='train'?'train':'all',
    effect:o.effect==='acute'?'acute':o.effect==='chronic'?'chronic':(was&&was.effect)||'chronic',
    on:SUPP_ON[o.on]?o.on:(was&&SUPP_ON[was.on]?was.on:'energy'),why:'',tip:'',
    /* mg of caffeine a serving, counted on the caffeine card (Ivan, 20 Dec); a value either way, null = not said */
    caf:o.caf!=null&&o.caf!==''?Math.round(+o.caf):(o.caf===undefined&&was?(was.caf==null?null:was.caf):null),
    /* a value either way: [] when nothing is said (CLAUDE.md, State) */
    ing:o.ing!==undefined?suppIngList(o.ing):(was&&Array.isArray(was.ing)?was.ing:[]),
    srv:o.srv!==undefined?suppSrv(o.srv):(was&&was.srv?was.srv:null),
    at:stampAt()});
  /* the caffeine row and `caf` are one figure: the row wins when there is one */
  const cg=d.ing.find(x=>x.k==='caffeine'); if(cg)d.caf=Math.round(cg.amt);
  /* `at` on a catalogue item is its timing anchor ('pre', 'bed' …); on a
     record of one's own it is the decision stamp the merge reads. Custom items
     are always on their own clock — suppOwnClock() — so nothing confuses the two. */
  delete d.dose;
  if(i>=0)list[i]=d;else list.push(d);
  s.custom=list;
  const x=s.stack.find(y=>y.id===d.id);
  const entry={id:d.id,time:times[0]||'',times,days:d.days,auto:false};
  if(x)Object.assign(x,entry);else s.stack.push(entry);
  return d;
}
/* ---------- what one serving holds (Ivan, 20 Dec) ----------
   «якщо людина додає свій кастомний якийсь supplement, повинна бути кнопочка,
   з камерою відсканувати, і AI потім все розставить … щоб відповідно все
   правильно рахувалося». A record of one's own may say what ONE serving of it
   holds: ing = [{k, n, amt, unit}], k a known ingredient (SUPP_ING) or null for
   any other, n the name as on the label, amt a number above zero in unit. The
   dose is how many servings are taken at once when the label's serving is
   known (srv = {amount, unit, g}: 2 scoops of a 1-scoop serving are two);
   without it the dose is one serving (suppServings). Caffeine from here is the record's `caf`,
   written in the same breath, so the caffeine card reads one figure only. */
const SUPP_ING=[
  {k:'caffeine',   rx:/caffein|кофеїн|кофеин|koffein/i, unit:'mg'},
  {k:'betaAlanine',rx:/beta[\s-]*alanin|β[\s-]*alanin|бета[\s-]*аланін/i, unit:'g'},
  {k:'creatine',   rx:/creatin|креатин|kreatin/i, unit:'g'},
  {k:'citrulline', rx:/citrullin|цитрулін|цитруллин/i, unit:'g'},
  {k:'theanine',   rx:/theanin|теанін/i, unit:'mg'},
  {k:'protein',    rx:/^(total\s+)?protein|^білок|^протеїн|^protein/i, unit:'g'},
  {k:'kcal',       rx:/^calories|^energy|^energi|^калорі|^енергія|^kcal/i, unit:'kcal'},
  {k:'carbs',      rx:/carbohydrate|^carbs|вуглевод|karbohydrat/i, unit:'g'},
  {k:'fat',        rx:/^(total\s+)?fat\b|^жири?(\s|,|$)|^fett\b/i, unit:'g'}
];
const SUPP_ING_UNITS=['mg','mcg','g','iu','kcal','ml'];
const suppIngKey=n=>{const s=String(n||'').trim();const x=SUPP_ING.find(z=>z.rx.test(s));return x?x.k:null};
const suppIngDef=k=>SUPP_ING.find(z=>z.k===k)||null;
/* An amount in another unit of the same kind: mg, mcg and g are one scale; IU,
   kcal and ml stand alone. null when it cannot be said in that unit. */
function suppIngIn(amt,from,to){
  if(from===to)return amt;
  const m={mcg:0.001,mg:1,g:1000};
  return m[from]!=null&&m[to]!=null?amt*m[from]/m[to]:null;
}
/* One row as given, or null: a known key keeps its own unit (a label's
   "0.2 g caffeine" is 200 mg), anything else its unit as printed. */
function suppIngRow(o){
  if(!o||typeof o!=='object')return null;
  const n=String(o.n==null?'':o.n).trim().slice(0,40), a=+String(o.amt==null?'':o.amt).replace(',','.');
  const unit=SUPP_ING_UNITS.includes(o.unit)?o.unit:null;
  if(!n||!unit||!isFinite(a)||!(a>0)||a>=100000)return null;
  const k=SUPP_ING.some(z=>z.k===o.k)?o.k:suppIngKey(n), d=suppIngDef(k);
  if(d&&unit!==d.unit){const v=suppIngIn(a,unit,d.unit);if(v==null)return{k:null,n,amt:a,unit};return{k,n,amt:Math.round(v*1000)/1000,unit:d.unit}}
  return{k,n,amt:Math.round(a*1000)/1000,unit};
}
/* The list as given, or null when a row is not one (refused, not mended). */
function suppIngList(list){
  if(list==null)return[];
  if(!Array.isArray(list)||list.length>30)return null;
  const out=[];
  for(const r of list){const x=suppIngRow(r);if(!x)return null;out.push(x)}
  return out;
}
/* The serving as the label prints it, {amount, unit, g}, or null. */
function suppSrv(v){
  if(!v||typeof v!=='object')return null;
  const a=+v.amount, g=v.g==null?null:+v.g;
  if(!SUPP_UNITS.includes(v.unit)||!isFinite(a)||!(a>0)||a>=100)return null;
  return{amount:a,unit:v.unit,g:g!=null&&isFinite(g)&&g>0&&g<1000?g:null};
}
/* How many servings one dose is: the dose over the label's serving when both
   are in the same unit (2 capsules of a 2-capsule serving are one); else one. */
function suppServings(def){
  const a=def?+def.amount:NaN;
  if(!def||!def.srv||def.srv.unit!==def.unit||!isFinite(a)||!(a>0))return 1;
  return a/def.srv.amount;
}
/* What one serving holds of a known ingredient, in its unit, or null. */
function suppIngAmt(def,k){
  const r=def&&Array.isArray(def.ing)?def.ing.find(x=>x.k===k):null;return r?r.amt:null;
}

/* ---------- a Supplement Facts panel, read by the AI ----------
   The worker (worker/supp-lookup.js, route ai/supp-label, Claude only) sends
   back the model's JSON as it is. It is believed only after this check, on
   the phone, the way domain/food-label.js checks a food label:
     - every figure a number above zero, in a unit of the list, under 100 000;
     - a known ingredient said in its own unit (0.2 g caffeine → 200 mg);
     - how sure the model was, per figure: under LABEL_SURE (food-label.js)
       the figure is marked "check it against the pack" (low);
     - caffeine over CAF_ODD a serving is a misread, marked as well.
   The figures land in the form either way; nothing is saved until the person
   saves the form. Returns null when the answer is not a reading at all. */
function suppLabelRead(text){
  const s=String(text||''), a=s.indexOf('{'), b=s.lastIndexOf('}');
  if(a<0||b<=a)return null;
  let o;try{o=JSON.parse(s.slice(a,b+1))}catch(e){return null}
  if(!o||typeof o!=='object'||!Array.isArray(o.items))return null;
  const sure=typeof LABEL_SURE==='number'?LABEL_SURE:1;   // food-label.js loads first; without it every figure is to be checked
  const cf=v=>{const x=+v;return isFinite(x)?Math.max(0,Math.min(1,x)):1};
  const items=[];
  o.items.slice(0,30).forEach(function(it){
    if(!it||typeof it!=='object')return;
    const r=suppIngRow({n:it.name,amt:it.amount,unit:String(it.unit||'').toLowerCase().replace('µg','mcg').replace('ug','mcg')});
    if(!r)return;
    let low=cf(it.conf)<sure;
    if(r.k==='caffeine'&&typeof cafMgOk==='function'&&!cafMgOk(r.amt))low=true;
    items.push(Object.assign(r,{low}));
  });
  const nm=typeof o.name==='string'?o.name.trim().slice(0,40):'';
  const UNIT={scoop:'scoops',capsule:'caps',softgel:'caps',tablet:'tabs',drop:'drops',ml:'ml',g:'g'};
  const sv=o.serving&&typeof o.serving==='object'?o.serving:null;
  const svAmt=sv&&isFinite(+sv.amount)&&+sv.amount>0&&+sv.amount<100?+sv.amount:null;
  const serving=sv&&svAmt&&UNIT[sv.unit]?{amount:svAmt,unit:UNIT[sv.unit],g:isFinite(+sv.grams)&&+sv.grams>0&&+sv.grams<1000?+sv.grams:null}:null;
  const n=isFinite(+o.servings)&&+o.servings>0&&+o.servings<10000?Math.round(+o.servings):null;
  const form=SUPP_FORMS.includes(o.form)?o.form:null;
  if(!items.length&&!nm)return null;
  const c=o.conf&&typeof o.conf==='object'?o.conf:{};
  return{name:nm||null,nameLow:!!nm&&cf(c.name)<sure,form,serving,servingLow:!!serving&&cf(c.serving)<sure,servings:n,items};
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
  /* `remind` is not filled in: on is what suppState() answers until the person has said
     otherwise, and a default written here would be stamped as their answer. */
  return s;
}
/* The reminder switch, from Food and from Settings. Through suppEdit: suppState() hands
   out a copy, and an "off" written into it was never kept. */
function suppRemindSet(on){suppEdit().remind=!!on}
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
  if(suppOwnClock(d)){const x=suppState().stack.find(y=>y.id===id);return x?x.time:'09:00'}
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
function suppReanchor(){suppMine().forEach(x=>{const d=suppDef(x.id);if(x.auto!==false&&d&&!suppOwnClock(d))x.time=suppIdeal(x.id)})}

/* Is it on the plan for this date? Training-day ones follow the week's plan
   (dayTargets' notion of a training day), so a rest day does not ask for
   pre-workout caffeine. */
function suppDue(x,d){
  const def=suppDef(x.id);
  if(def&&def.custom&&def.sched)return suppDueSched(def.sched,d);
  if(x.days!=='train')return true;
  return suppTrainDay(d);
}
function suppTrainDay(d){
  if(typeof weekTrainPlan!=='function')return true;
  const p=weekTrainPlan(weekStart(d));
  return !!p[d];
}
/* Days between two ISO dates, counted in local calendar days (noon, so a
   clock change cannot make a day 23 or 25 hours long). */
const suppDays=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
function suppDueSched(sc,d){
  if(sc.kind==='prn')return false;
  const n=suppDays(sc.start,d); if(n<0)return false;
  if(sc.kind==='every')return n%sc.every===0;
  if(sc.kind==='weekdays'){const w=new Date(d+'T12:00:00').getDay()||7;return sc.days.includes(w)}
  if(sc.kind==='cycle')return Math.floor(n/7)%(sc.on+sc.off)<sc.on;
  if(sc.kind==='train')return suppTrainDay(d);
  return true;
}
function suppDueOn(id,d){const x=suppMine().find(y=>y.id===id);return !!x&&suppDue(x,d)}
/* The times of day it is taken: a catalogue item has one, its own item as many
   as were given; as-needed has none. */
function suppSlots(x){
  const def=suppDef(x.id);
  if(def&&def.custom&&def.sched&&def.sched.kind==='prn')return[];
  const t=Array.isArray(x.times)&&x.times.length?x.times:[x.time];
  return t.filter(v=>hm(v)!=null);
}
function suppToday(d){
  d=d||today();
  return suppMine().filter(x=>suppDue(x,d)).slice().sort((a,b)=>(hm(a.time)||0)-(hm(b.time)||0));
}

/* ---------- taken or not ----------
   A day's entry is true / false for one dose a day (as it always was), and a
   count for an item taken several times a day or as needed: how many of the
   day's doses have been taken. Slot k of the day is taken when k < count. */
const suppTaken=(id,d)=>{
  const l=suppState().log[d||today()], v=l?l[id]:undefined;
  if(typeof v!=='number')return v;
  const x=suppMine().find(y=>y.id===id), k=x?suppSlots(x).length:1;
  return k?(v>=k?true:undefined):(v>0?true:undefined);
};
function suppDoneCount(id,d){const l=suppState().log[d||today()], v=l?l[id]:undefined;return typeof v==='number'?v:(v===true?1:0)}
const suppMulti=id=>{const x=suppMine().find(y=>y.id===id);return !!x&&suppSlots(x).length!==1};
function suppMark(id,d,v){
  const s=suppEdit(), k=d||today();
  s.log[k]=s.log[k]||{};
  const before=suppDoneCount(id,k);
  if(suppMulti(id)){
    const x=suppMine().find(y=>y.id===id), cap=suppSlots(x).length||99;
    if(v==null)delete s.log[k][id];
    else s.log[k][id]=Math.max(0,Math.min(cap,before+(v?1:-1)));
  }else if(v==null)delete s.log[k][id]; else s.log[k][id]=!!v;
  suppUsed(id,suppDoneCount(id,k)-before);
  /* A year is plenty to read a pattern from. */
  const cut=addDays(today(),-366);
  Object.keys(s.log).forEach(x=>{if(x<cut)delete s.log[x]});
}
/* A dose taken (+1) or put back (−1): the stock goes down or up by one dose,
   and an injection's site moves on or back. */
function suppUsed(id,n){
  if(!n)return;
  const def=suppCustom().find(x=>x.id===id); if(!def)return;
  let changed=false;
  if(def.stock&&typeof def.stock.left==='number'){
    const per=def.amount!=null&&!/^(caps|tabs|drops|scoops)$/.test(def.unit)?def.amount:(def.amount||1);
    def.stock.left=Math.max(0,Math.round((def.stock.left-n*per)*1000)/1000);changed=true;
  }
  if(def.rotate&&def.form==='injection'){
    /* si is the last site used (−1: none yet). Forward it wraps round the
       list; back from the first one it returns to "none yet". */
    const L=SUPP_SITES.length, v=(typeof def.si==='number'?def.si:-1)+n;
    def.si=v<-1?((v%L)+L)%L:v>=L?v%L:v;
    changed=true;
  }
  if(changed)def.at=stampAt();
}
function suppNextSite(id){
  const def=suppCustom().find(x=>x.id===id);
  if(!def||!def.rotate||def.form!=='injection')return null;
  return SUPP_SITES[((typeof def.si==='number'?def.si:-1)+1)%SUPP_SITES.length];
}
/* How long the stock lasts: what is left, in doses a day on average over the
   schedule. As-needed has no average, so no estimate — only what is left. */
const SUPP_LOW_DAYS=7;
function suppPerDay(def,x){
  const k=suppSlots(x).length, sc=def.sched; if(!sc||sc.kind==='prn')return null;
  if(sc.kind==='every')return k/sc.every;
  if(sc.kind==='weekdays')return k*sc.days.length/7;
  if(sc.kind==='cycle')return k*sc.on/(sc.on+sc.off);
  if(sc.kind==='train'){if(typeof weekTrainPlan!=='function')return k*3/7;const p=weekTrainPlan(weekStart(today()));return k*Object.values(p).filter(Boolean).length/7}
  return k;
}
function suppStock(id){
  const def=suppCustom().find(x=>x.id===id), x=suppMine().find(y=>y.id===id);
  if(!def||!x||!def.stock||typeof def.stock.left!=='number')return null;
  const left=def.stock.left, per=def.amount||1, pd=suppPerDay(def,x);
  const days=pd?Math.floor(left/per/pd+1e-9):null;
  return{left,days,low:days!=null&&days<=SUPP_LOW_DAYS};
}
/* A catalogue text that is a key (supp.cat.…) read in the language; anything
   else — the old Ukrainian literals, a dose the person typed — as it is. */
const suppTx=v=>typeof v==='string'&&/^supp\.cat\.[A-Za-z]+$/.test(v)?t(v):v;
/* Upper limits for what a supplement adds (audit N13; Ivan, 15 Dec: «ок»):
   magnesium from supplements 250 mg a day (EFSA; the US limit is 350 mg),
   elemental iron 45 mg a day (US IOM) — over it only on a prescription.
   @source S63 */
const SUPP_MG_UL=250, SUPP_FE_UL=45;
/* The largest milligram figure in a dose as typed: "200–400 мг" → 400. */
function suppMgTop(s){
  const x=String(s||'').replace(/,/g,'.'), i=x.search(/\s*(мг|mg)/);   // мг or mg
  if(i<0)return null;
  const m=x.slice(0,i).match(/\d+(?:\.\d+)?/g);
  return m?Math.max.apply(null,m.map(Number)):null;
}
/* The dose as the person reads it: "2 мг", "2,5 мг", "1 капс."; the old
   free-text dose as it was typed; empty when left to the doctor. */
function suppDoseText(id){
  const def=suppDef(id); if(!def)return'';
  if(!def.custom||def.unit==null){const x=suppMine().find(y=>y.id===id);return String(suppTx((x&&x.dose)||def.dose||''))}
  if(def.amount==null)return'';
  return t(SUPP_UNIT_N[def.unit],{v:fmtNum(def.amount,{maximumFractionDigits:3})});
}

/* ---------- what clashes ----------
   Rules over the stack as chosen. Each says what and what to do, nothing
   alarming: these are timing notes, not dangers. */
function suppNotes(){
  const s=suppState(), m=suppMine(), has=id=>m.find(x=>x.id===id), out=[];
  const bed=hm(s.bed)||1380;
  const caf=has('caffeine');
  /* Late is one rule with the food's caffeine (cafLate, domain/nutrients.js). */
  if(caf){const t=hm(caf.time);if(cafLate(t,bed))out.push({k:'warn',id:'caffeine',t:'Кофеїн пізно',p:'Менше ніж за 8 годин до сну. Половина дози ще в крові, коли лягаєш: сон коротший і мілкіший. Тренуєшся ввечері — менша доза або без нього.'})}
  /* Rule E: the caffeine already drunk today, from the food log (caffeineDay),
     read by the same rule — said once, and only when the stack's own dose
     did not already say it. */
  const cl=typeof caffeineLate==='function'?caffeineLate(today()):null;
  if(cl&&cl.late&&!out.some(n=>n.id==='caffeine'))out.push({k:'warn',id:'caffeine',t:t('food.cafLateT'),p:t('food.cafLateFood',{last:cl.last,bed:cl.bed,h:CAF_SLEEP_GAP/60})});
  if(has('zma')&&has('multi'))out.push({k:'warn',id:'zma',t:'Цинк двічі',p:'І ZMA, і мультивітаміни містять цинк. Разом легко вийти за 40 мг на день — перевір етикетки або прибери одне.'});
  if(has('zma')&&has('magnesium'))out.push({k:'warn',id:'magnesium',t:'Магній двічі',p:'ZMA уже містить магній. Окремий магній поверх — зайве; лиши щось одне.'});
  if(has('zma'))out.push({k:'cool',id:'zma',t:'ZMA без молочного',p:'Кальцій заважає засвоєнню цинку: не запивай молоком і не їж сир за 2 години до ZMA.'});
  if(has('vitd')&&has('omega3'))out.push({k:'cool',id:'vitd',t:'D3 і омега-3 разом',p:'Обидва засвоюються з жиром — зручно приймати разом із найситнішим прийомом їжі.'});
  if(has('creatine')&&has('caffeine'))out.push({k:'cool',id:'creatine',t:'Креатин і кофеїн',p:'Сумісні: давня теза, що кофеїн «гасить» креатин, на практиці не підтвердилась.'});
  /* A dose kept from the old catalogue (200–400 mg) or typed above the
     supplemental limit is said, with the limit; iron over its limit only on a
     prescription (audit N13). The dose stays the person's. */
  const mg=has('magnesium'), mgTop=mg&&suppMgTop(suppTx(mg.dose));
  if(mgTop>SUPP_MG_UL)out.push({k:'warn',id:'magnesium',t:t('supp.note.mgUlT'),p:t('supp.note.mgUl',{mg:mgTop,ul:SUPP_MG_UL})});
  const fe=has('iron'), feTop=fe&&suppMgTop(suppTx(fe.dose));
  if(fe)out.push({k:feTop>SUPP_FE_UL?'warn':'cool',id:'iron',t:t('supp.note.feT'),p:t(feTop>SUPP_FE_UL?'supp.note.feOver':'supp.note.fe',{mg:feTop,ul:SUPP_FE_UL})});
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
  {k:'recovery',n:'supp.cat.sore', unit:'з 3', fn:soreOn,     better:-1}
];
function suppPattern(id,days){
  const d=suppDef(id); if(!d)return null;
  days=days||90;
  const log=suppState().log, from=addDays(today(),-days);
  const marked=Object.keys(log).filter(k=>k>=from&&k<=today()&&log[k][id]!=null);
  /* Taken is every dose of the day: an item taken twice a day stores a
     count, never true, and was read as never taken (audit N9). */
  const yes=marked.filter(k=>suppTaken(id,k)===true), no=marked.filter(k=>suppTaken(id,k)!==true);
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
    res.metrics.push({k:m.k,name:suppTx(m.n),unit:m.unit,with:a,without:b,enough,diff,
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
   The next 35 days, each item at its time, already filtered to the days it is
   due. The server only has to compare times; it knows nothing about training
   plans, and it hears from the phone only when the app is opened: with seven days
   a weekly dose was never in the plan, and a daily one fell silent a week later.
   An item with nothing due after today in the 35 (every 60 days, a long pause) sends its
   next day. A plan that would be too large ends at a whole day, never inside one. */
const SUPP_PLAN_DAYS=35;    // @source S283
const SUPP_PLAN_NEXT=366;   // @source S283
const SUPP_PLAN_MAX=2000;   // @source S283 — the server refuses more (worker/push.js SUPP_ITEMS_MAX)
function suppSchedule(){
  const out=[], seen={};
  const day=function(d,only){
    const l=[];
    suppToday(d).forEach(function(x){
      if(only&&seen[x.id])return;
      const def=suppDef(x.id);
      const auto=x.auto!==false&&!suppOwnClock(def);
      const slots=auto?[suppIdeal(x.id,d)]:suppSlots(x), done=suppDoneCount(x.id,d);
      slots.forEach(function(tm,k){
        if(d>today())seen[x.id]=1;
        l.push({date:d,time:tm,id:x.id,name:def.n,taken:slots.length===1?suppTaken(x.id,d)===true:k<done});
      });
    });
    if(out.length&&out.length+l.length>SUPP_PLAN_MAX)return false;
    out.push(...l); return true;
  };
  for(let i=0;i<SUPP_PLAN_DAYS;i++)if(!day(addDays(today(),i)))return out;
  const later=()=>suppMine().some(x=>{const c=(suppDef(x.id)||{}).sched;return !seen[x.id]&&c&&c.kind!=='prn'&&c.kind!=='train'});
  for(let i=SUPP_PLAN_DAYS;i<SUPP_PLAN_NEXT&&later();i++)if(!day(addDays(today(),i),true))break;
  return out;
}
