/* OVERHUMAN — supplements
   A short list of common ones, and only what the person
   picks: nothing is shown until it is chosen, because a list of twenty pills
   reads as advice to take twenty pills.

   Each one carries what it is and one official or studied figure, said as such
   (fact, src). The app recommends nothing: no dose is written on an entry and
   no hour is called right (Ivan, 28 Dec: «І рекомендації прибираємо»). `at`
   is only where its reminder stands until the person moves it. Then whether its effect is ACUTE (shows the same day or night — caffeine
   before a session, magnesium before sleep) or CHRONIC (builds over weeks —
   creatine, vitamin D, omega-3). The difference decides how a pattern may be
   read: comparing tonight's sleep with tonight's magnesium makes sense;
   comparing today's lift with today's creatine does not, creatine works by
   saturation and a skipped day changes nothing.

   Timing is an anchor, not a clock: 'pre' means before the usual training
   time, 'bed' before the usual bedtime, so moving either moves the plan.

   Sources are summarised in NUTRITION.md style, not cited per pill here: the
   ISSN position stands on creatine (2017), caffeine (2021) and beta-alanine
   (2015); citrulline from the 2020 meta-analysis of Trexler et al.; ZMA's testosterone
   claim did not replicate (Koehler 2009) and is not made here.

   No text here says that a supplement treats, prevents or fixes something, or
   that it is safe for the reader (Ivan, 24 Dec: a section about supplements,
   not about treatment; docs/ground-rules.md, section 2).

   Layer rule: files under domain/ and core/ never touch the DOM.          */

/* @source S71 */
const SUPPS=[
  {id:'creatine',  g:'train', n:'Креатин', at:'any',  days:'all',   effect:'chronic', on:'train',
   start:{a:5,u:'g'},fact:['study','supp.fv.cre'],src:'supp.src.issn',
   why:'supp.cat.creWhy',tip:'supp.cat.creTip'},
  {id:'caffeine',  g:'train', n:'Кофеїн', at:'pre',  pre:45, days:'train', effect:'acute', on:'train',
   start:{a:200,u:'mg'},fact:['max','supp.fv.caf'],src:'supp.src.efsaCaf',young:{fact:['max','supp.fv.cafYoung'],start:null},
   why:'supp.cat.cafWhy',tip:'supp.cat.cafTip'},
  {id:'citrulline',g:'train', n:'Цитрулін малат', at:'pre',  pre:60, days:'train', effect:'acute', on:'train',
   start:{k:'supp.sv.citr'},fact:['study','supp.fv.citr'],src:'supp.src.meta',
   why:'supp.cat.citrWhy',tip:''},
  {id:'betaalanine',g:'train',n:'Бета-аланін', at:'meal', days:'all',   effect:'chronic', on:'train',
   start:{k:'supp.sv.ba'},fact:['study','supp.fv.ba'],src:'supp.src.issn',
   why:'supp.cat.baWhy',tip:'supp.cat.baTip'},
  {id:'vitd',      g:'health',n:'Вітамін D3', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   start:{a:2000,u:'iu'},fact:['max','supp.fv.vitd'],src:'supp.src.no',was:'2000 МО',young:{note:'supp.note.vitYoung',start:null},
   why:'supp.cat.vitWhy',tip:'supp.cat.vitTip'},
  {id:'omega3',    g:'health',n:'Омега-3', at:'meal', days:'all', effect:'chronic', on:'recovery',
   start:{k:'supp.sv.omega'},fact:['label'],
   why:'supp.cat.omegaWhy',tip:'supp.cat.omegaTip'},
  {id:'magnesium', g:'sleep', n:'Магній (гліцинат)', at:'bed',  days:'all',   effect:'acute', on:'sleep',
   start:{k:'supp.sv.mg'},fact:['max','supp.fv.mg'],src:'supp.src.efsaMg',
   why:'supp.cat.mgWhy',tip:'supp.cat.mgTip'},
  {id:'zma',       g:'sleep', n:'ZMA', at:'bed',  days:'all',   effect:'acute', on:'sleep',
   start:{a:1,u:'srv'},fact:['label'],
   why:'supp.cat.zmaWhy',tip:'supp.cat.zmaTip'},
  {id:'melatonin', g:'sleep', n:'Мелатонін', at:'bed',  bed:45, days:'all', effect:'acute', on:'sleep',
   start:{k:'supp.sv.mel'},fact:['max','supp.fv.mel'],src:'supp.src.dmp',was:'0,5–1 мг',young:{off:true,start:null,fact:['label'],src:''},
   why:'supp.cat.melWhy',tip:''},
  {id:'probiotic', g:'health',n:'Пробіотик', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   fact:['label'],
   why:'supp.cat.proWhy',tip:''},
  {id:'multi',     g:'health',n:'Мультивітаміни', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   start:{a:1,u:'srv'},fact:['label'],
   why:'supp.cat.multiWhy',tip:'supp.cat.multiTip'},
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
     TUDCA (in SUPPS_OLD now) Nutricost: 250 mg, 1 capsule daily with 8–12 oz (240–350 ml) of water
             https://www.iherb.com/pr/nutricost-tudca-250-mg-60-capsules/140772
           human benefit unclear, evidence mostly cells and animals (Examine)
             https://examine.com/faq/what-are-tudcas-main-benefits/
           effects in healthy adults unknown (ADDF Cognitive Vitality)
             https://www.alzdiscovery.org/uploads/cognitive_vitality_media/Tauroursodeoxycholic-Acid-Cognitive-Vitality-For-Researchers.pdf  */
  {id:'iron',      g:'health',n:'Залізо', at:'wake', days:'all', effect:'chronic', on:'energy',
   fact:['max','supp.fv.fe'],src:'supp.src.no',
   why:'supp.cat.feWhy',tip:'supp.cat.feTip'},
  {id:'copper',    g:'health',n:'Мідь (хелат)', at:'meal', days:'all', effect:'chronic', on:'energy',
   start:{a:1,u:'srv'},fact:['label'],
   why:'supp.cat.cuWhy',tip:''},
  {id:'bcomplex',  g:'health',n:'Вітаміни групи B', at:'breakfast', days:'all', effect:'chronic', on:'energy',
   start:{a:1,u:'srv'},fact:['max','supp.fv.b6'],src:'supp.src.efsaB6',
   why:'supp.cat.bWhy',tip:'supp.cat.bTip'},
  {id:'aces',      g:'health',n:'Вітаміни A, C, E + селен', at:'meal', days:'all', effect:'chronic', on:'energy',
   start:{a:1,u:'srv'},fact:['max','supp.fv.aces'],src:'supp.src.no',was:'2 капсули',
   why:'supp.cat.acesWhy',tip:''},
  {id:'alcar',     g:'health',n:'Ацетил-L-карнітин', at:'wake', days:'all', effect:'chronic', on:'energy',
   start:{a:1000,u:'mg'},fact:['label'],
   why:'supp.cat.alcWhy',tip:''}
];
const SUPP_G=[['train','Сила й тренування'],['sleep','Сон і відновлення'],['health','Здоровʼя']];
const SUPP_ON={train:1,sleep:1,recovery:1,energy:1};      // what it is for; in words: supp.on_<id>
/* Left the ready list and its advice (Ivan, 24 Dec: «АШВАГАНДА й TUDCA: прибрати з готового каталогу й з порад … запис
   і нагадування лишаються як власна добавка»). Kept only so that an entry somebody already has goes on exactly as it was: its name, the dose and time on the entry, the same reminder on the same days. It can
   be changed or deleted, not added, and says nothing about itself. */
const SUPPS_OLD=[
  {id:'ashwagandha',old:true,g:'own',n:'Ашваганда',at:'bed',      days:'all',effect:'chronic',on:'sleep',   why:'',tip:''},
  {id:'tudca',      old:true,g:'own',n:'TUDCA',    at:'breakfast',days:'all',effect:'chronic',on:'recovery',why:'',tip:''}
];
/* The person's own entries — anything not in the list above, under any name
   they typed. Nothing is suggested for them: no dose, no time, no claim. They are logged and read for patterns like the rest, and the
   engine's targets and volume do not change because of them. */
function suppCustom(){const s=ST.supps||{};return Array.isArray(s.custom)?s.custom:[]}
const suppDef=id=>SUPPS.find(x=>x.id===id)||SUPPS_OLD.find(x=>x.id===id)||suppCustom().find(x=>x.id===id)||null;
/* What Norway lets one daily dose of a supplement hold, [adults, 11–18]: vitamin D µg, iron mg, vitamin C mg, vitamin E mg;
   melatonin mg, for adults only. */
const SUPP_NO={mel:[1],vitd:[80,40],iron:[21,15],vitc:[1000,955],vite:[250,170]};   // @source S590
const SUPP_IU=40;       // @source S591 — IU of vitamin D in 1 µg
const SUPP_B6_UL=12;    // @source S592 — mg a day
/* ---------- under 18 ----------
   The figures of 11–18 instead of the adult ones, and an entry with `young` its own text: {fact, why, note}. {off:true}: no
   figure is set for that age, so it is not offered until 18; whoever already has it keeps it, with its reminder.
   The age is read as everywhere (domain/age-policy.js): an unknown one is not 18. */
const suppMinor=()=>typeof ageAllowsNow==='function'&&!ageAllowsNow('suppAdult');
const suppYoung=d=>(d&&d.young&&suppMinor())?d.young:null;
const suppOffered=d=>!(suppYoung(d)||{}).off;
const suppNoMax=k=>SUPP_NO[k][suppMinor()?1:0];
/* The text or the tip of a catalogue entry for this person's age; '' when there is none. */
function suppOf(d,k){const y=suppYoung(d);return y&&y[k]!=null?y[k]:(d&&d[k])||''}
/* The one figure of a catalogue entry: what it is ('study' in studies, 'max' an upper limit, 'label' on the pack) and
   its words. null for the person's own. */
function suppFact(d){
  const f=suppOf(d,'fact'); if(!f)return null;
  return{k:f[0],v:f[1]?t(f[1],{d:suppNoMax('vitd'),iu:fmtNum(suppNoMax('vitd')*SUPP_IU),fe:suppNoMax('iron'),c:fmtNum(suppNoMax('vitc')),e:suppNoMax('vite'),
    mg:SUPP_MG_UL,mel:SUPP_NO.mel[0],b6:SUPP_B6_UL,kg:typeof CAF_EFSA==='object'?CAF_EFSA.teenPerKg:'',caf:typeof CAF_EFSA==='object'?CAF_EFSA.dose:''}):t('supp.fv.label')};
}
const suppOwnClock=d=>!!d&&(d.custom||d.at==='own');
/* ---------- your own: the schedule, the dose, the stock ----------
   A person adds what they really take, under any name, and it has to hold what
   they really do: once a week is not "every day at 09:00". The record (ST.supps.custom, one per id,
   merged by id, removed only by a tombstone) carries:
     n        the name as typed
     amount   the dose as a number, or null; the app never fills it in
     unit     SUPP_UNITS
     form     SUPP_FORMS_NEW; an entry from before 24 Dec may hold 'injection'
              and the turn of its site (rotate, si), kept as recorded
     sched    {kind, start, every, days, on, off} — SUPP_KINDS below
     stock    {left} in the dose's unit, or null
     note     the person's own words
     info     {cls, status}, only on an entry from before 24 Dec; nothing
              writes a new one (domain/supp-safety.js)
     at       when the person last changed it: two devices editing the same
              record keep the newer one whole (CLAUDE.md, State)
   The times live on the stack entry beside it (times[], time = the first),
   as for a catalogue item, so the reminders and the day card read both alike. */
const SUPP_UNITS=['mg','mcg','g','iu','ml','drops','tsp','tbsp','scoops','caps','tabs','sachet','srv','own'];   // own: the person's own word, kept beside it in `uo`
const SUPP_FORMS_NEW=['capsule','tablet','powder','liquid','drops','other'];   // what can be chosen
const SUPP_FORMS=SUPP_FORMS_NEW.concat('injection');                            // what a record may hold
const SUPP_SITES=['abdL','abdR','thighL','thighR','armL','armR'];
const SUPP_KINDS=['daily','every','weekdays','cycle','train','prn'];
/* The keys of their words, written out whole so the string checks can see
   every one (test/strings.test.js). */
const SUPP_AT_K={any:'supp.at.any',pre:'supp.at.pre',bed:'supp.at.bed',wake:'supp.at.wake',breakfast:'supp.at.breakfast',meal:'supp.at.meal'};
const SUPP_UNIT_N={mg:'supp.unitN.mg',mcg:'supp.unitN.mcg',g:'supp.unitN.g',iu:'supp.unitN.iu',ml:'supp.unitN.ml',
  caps:'supp.unitN.caps',tabs:'supp.unitN.tabs',drops:'supp.unitN.drops',scoops:'supp.unitN.scoops',tsp:'supp.unitN.tsp',tbsp:'supp.unitN.tbsp',sachet:'supp.unitN.sachet',srv:'supp.unitN.srv',own:'supp.unitN.own'};
const SUPP_FOODS=['with','without'];                 // with food or not; '' when not said
const suppUo=(u,uo)=>u==='own'?String(uo||'').trim().slice(0,20):'';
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
  if(a!=null&&o.unit==='own'&&!suppUo(o.unit,o.uo))return'uo';
  if(!suppAmtsOk(o.amts))return'amount';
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
/* The hours of a day in order, each with its own amount beside it when one was given ({amount,unit,uo} or null: the same as
   the first line says). amts is null when no hour has its own. */
function suppAmtsOk(l){return l==null||(Array.isArray(l)&&l.every(x=>x==null||(isFinite(x.amount)&&x.amount>0&&x.amount<100000&&SUPP_UNITS.includes(x.unit)&&(x.unit!=='own'||!!suppUo('own',x.uo)))))}
function suppTimesAmts(times,amts){
  const seen={}, l=(times||[]).map((tm,i)=>({tm:String(tm),a:(amts||[])[i]||null})).filter(x=>!seen[x.tm]&&(seen[x.tm]=1))
    .sort((a,b)=>a.tm<b.tm?-1:1).slice(0,SUPP_TIMES_MAX);
  return{times:l.map(x=>x.tm),amts:l.some(x=>x.a)?l.map(x=>x.a&&{amount:+x.a.amount,unit:x.a.unit,uo:suppUo(x.a.unit,x.a.uo)}):null};
}
function suppSaveCustom(o,id){
  o=o||{};
  if(suppCustomError(o))return null;
  const n=String(o.n).trim().slice(0,40), amount=o.amount==null||o.amount===''?null:+o.amount, unit=o.unit||'mg';
  const form=SUPP_FORMS.includes(o.form)?o.form:'other', sched=suppSched(o.sched);
  const ta=suppTimesAmts(sched.kind==='prn'?[]:o.times,o.amts), times=ta.times;
  const left=o.stock&&o.stock.left!=null&&o.stock.left!==''?+o.stock.left:null;
  const s=suppEdit(), list=suppCustom().slice(), i=id?list.findIndex(x=>x.id===id):-1;
  const was=i>=0?list[i]:null;
  const d=Object.assign({},was||{},{id:was?was.id:'c_'+uid(),n,amount,unit,uo:suppUo(unit,o.uo),amts:o.amts!==undefined?ta.amts:(was&&was.amts)||null,
    food:o.food!==undefined?(SUPP_FOODS.includes(o.food)?o.food:''):(was&&was.food)||'',form,sched,
    rotate:form==='injection'&&!!(o.rotate===undefined?was&&was.rotate:o.rotate),si:was&&typeof was.si==='number'?was.si:-1,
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

/* ---------- AI in this section: switched off (Ivan, 28 Dec) ----------
   «Просто його вимкни, десь винеси … щоб при потребі його можна було включити. Але не видаляй повністю».
   label: a supplement's label read from a photo. Off, nothing on the screens leads to it and the server refuses the route.
   To turn it on, in this order: (1) put the words of docs/parked/supp-ai.md back into the privacy policy in its three
   languages and into the AI consent, and let Ivan see them; (2) set `label` true here and in worker/supp-lookup.js
   (test/worker-supp-label.test.js holds the two equal). */
const SUPP_AI={label:false};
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
  if(o.medicine===true)return{medicine:true,items:[]};   // a medicine's package is not read (Ivan, 24 Dec)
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
  const form=SUPP_FORMS_NEW.includes(o.form)?o.form:null;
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
/* ---------- one of the ready list, made the person's own (Ivan, 28 Dec) ----------
   «Просто що має максимально бути кастомізовано». The entry in the stack carries what the person set, each a value:
     name            their own name or the brand, '' for the list's
     amount,unit,uo  their amount; null while the list's starting one stands (SUPPS start)
     dose            the text typed before 28 Dec: read until an amount is set
     times, amts     more than one hour a day, and an hour's own amount
     days, wd        'all', 'train', or 'wd' with the weekdays 1–7
     food            'with', 'without' or ''
     note            their own words; it stays on this account and is never in a reminder
   The whole stack is one answer between devices (SYNC_PICKS), so all of this travels with it. */
const suppEntryOf=id=>suppMine().find(y=>y.id===id)||null;
const suppStart=d=>{const y=suppYoung(d);return(y&&'start' in y?y.start:d&&d.start)||null};
const suppName=id=>{const d=suppDef(id), x=d&&!d.custom?suppEntryOf(id):null;return x&&x.name?x.name:d?d.n:''};
/* What is taken at hour k: {amount,unit,uo}, or null when it is not a figure. */
function suppAmt(id,k){
  const d=suppDef(id); if(!d)return null;
  const o=d.custom?d:suppEntryOf(id)||{}, own=(o.amts||[])[k||0];
  if(own)return own;
  if(o.amount!=null)return{amount:+o.amount,unit:o.unit||'mg',uo:o.uo||''};
  if(d.custom)return null;
  if(o.dose)return suppAmtRead(o.dose);
  const st=suppStart(d);return st&&st.a?{amount:st.a,unit:st.u,uo:''}:null;
}
/* A dose typed as text before 28 Dec, when it is one figure and a unit; nothing is guessed from anything else. */
function suppAmtRead(s){
  const m=/^\s*(\d+(?:[.,]\d+)?)\s*(мг|mg|мкг|mcg|µg|г|g|мо|iu|мл|ml)\s*$/i.exec(String(s||'')); if(!m)return null;   // cyr-ok the units as people typed them
  const u={'мг':'mg','мкг':'mcg','µg':'mcg','г':'g','мо':'iu','мл':'ml'}[m[2].toLowerCase()]||m[2].toLowerCase();   // cyr-ok the units as people typed them
  return{amount:+m[1].replace(',','.'),unit:u,uo:''};
}
/* An amount as typed: 2, 2.5, 2,5, 1/2, ½, 1½. null for empty, NaN for what is not a number. */
function suppNum(v){
  const s=String(v==null?'':v).replace(/[\s\u00a0]/g,'').replace(',','.').replace(/^(\d*)([½¼¾])$/,(m,a,f)=>String((+a||0)+{'½':.5,'¼':.25,'¾':.75}[f]));
  if(!s)return null;
  const q=/^(\d+)\/([1-9]\d*)$/.exec(s);
  return q?q[1]/q[2]:/^\d*\.?\d+$|^\d+\.$/.test(s)?+s:NaN;
}
const suppChanged=id=>{const d=suppDef(id), x=suppEntryOf(id);return !!(x&&d&&!d.custom&&(x.name||x.amount!=null||x.dose||(x.times||[]).length>1||x.amts||x.food||x.days!==d.days||x.auto===false))};
/* What is wrong with it, as suppCustomError says it, or ''. */
function suppReadyError(o){
  const a=o.amount;
  if(a!=null&&!(isFinite(a)&&a>0&&a<100000))return'amount';
  if(a!=null&&(!SUPP_UNITS.includes(o.unit)||(o.unit==='own'&&!suppUo('own',o.uo))))return o.unit==='own'?'uo':'amount';
  if(!suppAmtsOk(o.amts))return'amount';
  if(!(o.times||[]).length||o.times.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))return'times';
  if(o.days==='wd'&&!(o.wd||[]).length)return'days';
  return'';
}
function suppReadySave(id,o){
  if(suppReadyError(o))return false;
  if(!suppHas(id))suppAdd(id);
  const x=suppEdit().stack.find(y=>y.id===id); if(!x)return false;
  const ta=suppTimesAmts(o.times,o.amts), follows=x.auto!==false&&ta.times.length===1&&ta.times[0]===suppIdeal(id);
  Object.assign(x,{name:String(o.name||'').trim().slice(0,40),amount:o.amount==null?null:+o.amount,unit:o.amount==null?'':o.unit,uo:o.amount==null?'':suppUo(o.unit,o.uo),
    times:ta.times,amts:ta.amts,time:ta.times[0],auto:follows,days:['train','wd'].includes(o.days)?o.days:'all',
    wd:o.days==='wd'?[...new Set(o.wd.map(Number))].filter(n=>n>=1&&n<=7).sort():[],food:SUPP_FOODS.includes(o.food)?o.food:'',note:String(o.note||'').slice(0,200)});
  if(o.amount!=null||o.dropDose)x.dose='';
  return true;
}
/* The ready values back; the note is the person's and stays, and so does the reminder. */
function suppReadyReset(id){
  const d=suppDef(id), x=suppEdit().stack.find(y=>y.id===id); if(!d||!x)return;
  Object.assign(x,{name:'',amount:null,unit:'',uo:'',dose:'',amts:null,times:[suppIdeal(id)],time:suppIdeal(id),auto:true,days:d.days,wd:[],food:''});
}
/* What of it a day adds up to, in `unit`, or null when its measure cannot be read as that: a spoon is never turned into
   milligrams by a guess. */
function suppAs(id,a,unit){return !a||!isFinite(a.amount)?null:a.unit==='iu'&&unit==='mcg'&&id==='vitd'?a.amount/SUPP_IU:suppIngIn(a.amount,a.unit,unit)}
function suppDaySum(id,unit){
  const x=suppEntryOf(id), n=x?suppSlots(x).length:1; let s=0;
  for(let k=0;k<n;k++){const v=suppAs(id,suppAmt(id,k),unit);if(v==null)return null;s+=v}
  return Math.round(s*1000)/1000;
}
/* A limit for a day that exists for one of the list, {max,unit}, or null. */
function suppMax(id){
  return id==='magnesium'?{max:SUPP_MG_UL,unit:'mg'}:id==='vitd'?{max:suppNoMax('vitd'),unit:'mcg'}:id==='iron'?{max:suppNoMax('iron'),unit:'mg'}:
    id==='melatonin'&&!suppMinor()?{max:SUPP_NO.mel[0],unit:'mg'}:null;
}
/* Above it: {v,max,unit}; null when it is not, or when it cannot be compared. */
function suppOver(id){const m=suppMax(id), v=m?suppDaySum(id,m.unit):null;return v!=null&&v>m.max?{v,max:m.max,unit:m.unit}:null}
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
  const s=suppEdit(), d=suppDef(id); if(!d||d.old||suppHas(id)||!suppOffered(d))return;
  s.stack.push({id,dose:'',amount:null,time:suppIdeal(id),days:d.days,auto:true});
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
function suppReanchor(){suppMine().forEach(x=>{const d=suppDef(x.id);if(x.auto!==false&&d&&!suppOwnClock(d)){x.time=suppIdeal(x.id);if(Array.isArray(x.times))x.times=[x.time]}})}

/* Is it on the plan for this date? Training-day ones follow the week's plan
   (dayTargets' notion of a training day), so a rest day does not ask for
   pre-workout caffeine. */
function suppDue(x,d){
  const def=suppDef(x.id);
  if(def&&def.custom&&def.sched)return suppDueSched(def.sched,d);
  if(x.days==='wd')return(x.wd||[]).includes(new Date(d+'T12:00:00').getDay()||7);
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
  suppUsed(id,suppDoneCount(id,k)-before,k);
  /* A year is plenty to read a pattern from. */
  const cut=addDays(today(),-366);
  Object.keys(s.log).forEach(x=>{if(x<cut)delete s.log[x]});
}
/* A dose taken (+1) or put back (−1): the stock goes down or up by one dose,
   and an injection's site moves on or back. */
/* The amount of hour k against the entry's own one: 0.5 for half of it. 1 when it has none of its own or in another unit. */
function suppShare(id,k){
  const def=suppDef(id), a=((def&&def.amts)||[])[k]; if(!a||!def.amount)return 1;
  const v=a.unit===def.unit&&a.uo===(def.uo||'')?a.amount:suppIngIn(a.amount,a.unit,def.unit);return v==null?1:v/def.amount;
}
function suppUsed(id,n,day){
  if(!n)return;
  const def=suppCustom().find(x=>x.id===id); if(!def)return;
  let changed=false;
  if(def.stock&&typeof def.stock.left==='number'){
    /* each hour takes its own amount off; n<0 puts the last ones back */
    const was=suppDoneCount(id,day)-n, from=Math.min(was,was+n);
    let sum=0;for(let k=0;k<Math.abs(n);k++)sum+=(def.amount||1)*suppShare(id,from+k);
    def.stock.left=Math.max(0,Math.round((def.stock.left-Math.sign(n)*sum)*1000)/1000);changed=true;
  }
  if(def.rotate&&def.form==='injection'&&typeof suppOldOn==='function'&&suppOldOn()){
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
  if(!def||!def.rotate||def.form!=='injection'||typeof suppOldOn!=='function'||!suppOldOn())return null;   // ends with the notice (domain/supp-safety.js)
  return SUPP_SITES[((typeof def.si==='number'?def.si:-1)+1)%SUPP_SITES.length];
}
/* How long the stock lasts: what is left, in doses a day on average over the
   schedule. As-needed has no average, so no estimate — only what is left. */
const SUPP_LOW_DAYS=7;
function suppPerDay(def,x){
  const k=suppSlots(x).reduce((s,tm,i)=>s+suppShare(def.id,i),0), sc=def.sched; if(!sc||sc.kind==='prn')return null;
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
const suppTx=v=>typeof v==='string'&&/^supp\.(cat|note)\.[A-Za-z0-9]+$/.test(v)?t(v):v;
/* Upper limits for what a supplement adds (audit N13; Ivan, 15 Dec: «ок»):
   magnesium from supplements 250 mg a day (EFSA; the US limit is 350 mg). Iron: SUPP_NO.
   @source S63 */
const SUPP_MG_UL=250;
/* The largest milligram figure in a dose as typed: "200–400 мг" → 400. */
function suppMgTop(s){
  const x=String(s||'').replace(/,/g,'.'), i=x.search(/\s*(мг|mg)/);   // мг or mg
  if(i<0)return null;
  const m=x.slice(0,i).match(/\d+(?:\.\d+)?/g);
  return m?Math.max.apply(null,m.map(Number)):null;
}
/* The dose on somebody's entry of the ready list, as typed or as the old list wrote it; the old list's own figure is not
   shown to somebody under 18. */
const SUPP_DOSE_OLD={'supp.cat.mgDose':1,'supp.cat.feDose':1};   // what the old list wrote as a key, still on entries from then
const suppDoseOn=(d,v)=>v&&!(v===d.was&&suppMinor())?(SUPP_DOSE_OLD[v]?t(v):String(v)):'';
/* The dose as the person reads it: "2 мг", "2,5 мг", "1 капс."; the old
   free-text dose as it was typed; empty when none was typed. */
/* An amount with its unit, in the language. */
const suppUnitText=(a,u,uo)=>t(SUPP_UNIT_N[u]||'supp.unitN.mg',{v:fmtNum(a,{maximumFractionDigits:3}),n:a,u:uo||''});
const suppAmtText=a=>a?suppUnitText(a.amount,a.unit,a.uo):'';
function suppDoseText(id){
  const def=suppDef(id); if(!def)return'';
  if(def.custom&&def.unit!=null)return suppAmtText(suppAmt(id));
  const x=suppEntryOf(id)||{}, own=(x.amts||[])[0]||(x.amount!=null?x:null);
  return own?suppAmtText(own):suppDoseOn(def,x.dose)||(def.custom?'':suppStartText(def));
}
/* The amount of the ready list, as it stands before the person sets one. */
function suppStartText(d){const s=suppStart(d);return s?(s.a?suppUnitText(s.a,s.u):t(s.k)):d.old?'':t('supp.sv.label')}

/* ---------- what clashes ----------
   Facts about the ready-list entries chosen together: what is so, never what to do. The person's own entries are not
   read here at all. */
function suppNotes(){
  const s=suppState(), m=suppMine(), has=id=>m.find(x=>x.id===id), out=[];
  const bed=hm(s.bed)||1380;
  const caf=has('caffeine');
  /* Late is one rule with the food's caffeine (cafLate, domain/nutrients.js). */
  if(caf){if(cafLate(hm(caf.time),bed))out.push({k:'warn',id:'caffeine',t:t('supp.note.cafLateT'),p:t('supp.note.cafLate')})}
  /* Rule E: the caffeine already drunk today, from the food log (caffeineDay),
     read by the same rule — said once, and only when the stack's own dose
     did not already say it. */
  const cl=typeof caffeineLate==='function'?caffeineLate(today()):null;
  if(cl&&cl.late&&!out.some(n=>n.id==='caffeine'))out.push({k:'warn',id:'caffeine',t:t('food.cafLateT'),p:t('food.cafLateFood',{last:cl.last,bed:cl.bed,h:CAF_SLEEP_GAP/60})});
  if(has('zma')&&has('multi'))out.push({k:'warn',id:'zma',t:t('supp.note.zn2T'),p:t('supp.note.zn2')});
  if(has('zma')&&has('magnesium'))out.push({k:'warn',id:'magnesium',t:t('supp.note.mg2T'),p:t('supp.note.mg2',{ul:SUPP_MG_UL})});
  if(has('zma'))out.push({k:'cool',id:'zma',t:t('supp.note.znCaT'),p:t('supp.note.znCa')});
  if(has('vitd')&&has('omega3'))out.push({k:'cool',id:'vitd',t:t('supp.note.fatT'),p:t('supp.note.fat')});
  if(has('creatine')&&has('caffeine'))out.push({k:'cool',id:'creatine',t:t('supp.note.creCafT'),p:t('supp.note.creCaf')});
  /* A dose kept from the old catalogue (200–400 mg) or typed above the
     supplemental limit is said, with the limit; for iron also to talk to a
     doctor (audit N13). The dose stays the person's. */
  const over=id=>suppOver(id)||(id==='magnesium'||id==='iron'?(v=>v>suppMax(id).max?{v,max:suppMax(id).max}:null)(suppMgTop(suppTx((has(id)||{}).dose))):null);
  const mg=has('magnesium')&&over('magnesium'), fe=has('iron'), feO=fe&&over('iron');
  if(mg)out.push({k:'warn',id:'magnesium',t:t('supp.note.mgUlT'),p:t('supp.note.mgUl',{mg:mg.v,ul:mg.max})});
  if(fe)out.push({k:feO?'warn':'cool',id:'iron',t:t('supp.note.feT'),p:t(suppMinor()?(feO?'supp.note.feOverYoung':'supp.note.feYoung'):(feO?'supp.note.feOver':'supp.note.fe'),{mg:feO?feO.v:'',ul:suppNoMax('iron')})});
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
  const out=[], seen={}, rem={}, remOf=id=>rem[id]||(rem[id]=suppRem(id));
  const day=function(d,only){
    const l=[];
    suppToday(d).forEach(function(x){
      if(only&&seen[x.id])return;
      const r=remOf(x.id); if(!r.on||(r.until&&d<r.until))return;
      const def=suppDef(x.id), slots=suppSlotsOn(x,d), done=suppDoneCount(x.id,d), z=suppSnz(x.id,d);
      /* what differs from the rule of all (once more in an hour, the common switch for names) rides with the dose */
      const own={};
      if(!(r.repN===1&&r.rep===60))own.rep=[r.repN?r.rep:60,r.repN];
      if(r.show)own.show=r.show;
      slots.forEach(function(tm,k){
        if(d>today())seen[x.id]=1;
        const o=z&&z.slot===tm?z:null;
        l.push(Object.assign({date:o&&hm(o.at)<hm(tm)?addDays(d,1):d,time:o?o.at:tm,id:x.id,name:suppName(x.id),
          taken:slots.length===1?suppTaken(x.id,d)!=null:k<done},own));       // a skip is an answer too: no second reminder
      });
    });
    if(out.length&&out.length+l.length>SUPP_PLAN_MAX)return false;
    out.push(...l); return true;
  };
  for(let i=0;i<SUPP_PLAN_DAYS;i++)if(!day(addDays(today(),i)))return out;
  /* nothing in the plan yet: a rare schedule, or a pause that ends later. Its first day goes in ahead of time. */
  const later=()=>suppMine().some(x=>{const c=(suppDef(x.id)||{}).sched, r=remOf(x.id);
    return !seen[x.id]&&r.on&&(c?c.kind!=='prn'&&c.kind!=='train':!!r.until&&x.days!=='train')});
  for(let i=SUPP_PLAN_DAYS;i<SUPP_PLAN_NEXT&&later();i++)if(!day(addDays(today(),i),true))break;
  return out;
}
/* The hours of one day: a time that follows the person's day is worked out for that date. */
function suppSlotsOn(x,d){return x.auto!==false&&!suppOwnClock(suppDef(x.id))?[suppIdeal(x.id,d)]:suppSlots(x)}

/* ---------- the reminder of one entry (Ivan, 28 Dec) ----------
   «Коли воно має прилітати, як воно має прилітати». ST.supps.rem[id] holds what the person decided for this entry, as
   text, so that it is ONE answer and the later one wins between two devices (SYNC_FIELDS in data/sync.js):
     on     reminds at all
     show   what a locked phone shows: 'none' | 'name'; '' follows the common switch
     rep    minutes until it is said again when the dose is not ticked
     repN   how many times again: 0, 1 or 2, never more
     until  quiet until this date, '' = not paused; the date comes and the reminders are back by themselves
   Nothing here = as it always was: on, once more in an hour. */
const suppRepMins=[10,30,60];
const SUPP_REM0={on:true,show:'',rep:60,repN:1,until:''};   // @source S593
function suppRemClean(o){
  o=o&&typeof o==='object'?o:{};
  const n=Math.round(+o.repN), show=['none','name'].includes(o.show)?o.show:'';
  return{on:o.on!==false,show,rep:suppRepMins.includes(+o.rep)?+o.rep:SUPP_REM0.rep,
    repN:o.repN==null||!(n>=0&&n<=2)?SUPP_REM0.repN:n,until:/^\d{4}-\d\d-\d\d$/.test(o.until||'')?o.until:''};
}
function suppRem(id){
  const v=((ST.supps||{}).rem||{})[id]; let o=null;
  if(typeof v==='string')try{o=JSON.parse(v)}catch(e){}
  return suppRemClean(o);
}
function suppRemPut(id,o){
  const c=suppRemClean(o); if(JSON.stringify(c)===JSON.stringify(suppRem(id)))return;
  const s=suppEdit(); s.rem=s.rem&&typeof s.rem==='object'?s.rem:{}; s.rem[id]=JSON.stringify(c);
}
/* The common switch answers for all of them, on or off: what an entry said about names before it no longer counts. */
function suppRemShowAll(){suppMine().forEach(x=>{const r=suppRem(x.id);if(r.show)suppRemPut(x.id,Object.assign(r,{show:''}))})}
const suppPaused=id=>{const r=suppRem(id);return r.on&&r.until&&r.until>today()?r.until:''};

/* ---------- later today ----------
   ST.supps.snz[id] = "date|hour of the dose|hour to remind". It moves the reminder of that one dose, never its time. */
function suppSnz(id,d){
  const v=String(((ST.supps||{}).snz||{})[id]||'').split('|');
  return v.length===3&&v[0]===(d||today())&&hm(v[1])!=null&&hm(v[2])!=null?{slot:v[1],at:v[2]}:null;
}
/* The dose waiting for an answer now: its hour, or null when there is none. */
function suppWaiting(id,now){
  const x=suppMine().find(y=>y.id===id), d=today();
  if(!x||!suppDue(x,d)||suppTaken(id,d)!=null)return null;
  const tm=suppSlotsOn(x,d)[suppDoneCount(id,d)], r=suppRem(id);
  if(tm==null||!r.on||(r.until&&d<r.until))return null;
  const n=now==null?new Date().getHours()*60+new Date().getMinutes():now;
  return hm(tm)<=n?tm:null;
}
function suppSnooze(id,min,now){
  const n=now==null?new Date().getHours()*60+new Date().getMinutes():now, tm=suppWaiting(id,n);
  if(tm==null||!suppRepMins.includes(min))return null;
  const s=suppEdit(), at=hmStr(n+min); s.snz=s.snz&&typeof s.snz==='object'?s.snz:{};
  s.snz[id]=today()+'|'+tm+'|'+at;
  return at;
}
