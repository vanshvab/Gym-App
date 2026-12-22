/* OVERHUMAN — "Чому так і що робити?" beside a line of the analysis.

   The rules decide. They find the plateau, the muscle under MEV, the week
   over MRV, and they decide it from the lifter's own logged sets. This file
   does not add a verdict and does not add a number: it packs what a rule
   already concluded into the smallest honest brief, and checks the answer
   that comes back.

   What goes out is only the verdict's own figures — a muscle, its sets for
   the week, the landmark it is measured against, weeks without progress.
   Never a note, never a food name, never a date. Anything the brief does
   not carry, the answer may not contain.

   What comes back is checked against that brief, because a model asked for
   a plain explanation will reach for a number to sound certain, and a
   number nobody counted is worse than no explanation at all. A reply
   carrying a figure the rules did not supply is thrown away and the rules'
   own words are shown instead.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Words that a reply may contain as numbers without having been given them:
   a short list it writes ("1.", "2.", "3."), and the ordinary small counts
   a sentence needs — "one or two sets", "a week or two". Anything larger is
   a claim about this person's training and must have come from the rules. */
const EXPLAIN_FREE=[1,2,3];   // @source S166

/* The brief for one verdict. Returns null when there is nothing numeric to
   explain, which is also the signal to keep the rules' own text. */
function explainBrief(note){
  if(!note||!note.code)return null;
  const b={code:note.code,k:note.k||'info',title:String(note.t||'').slice(0,80),nums:[]};
  const num=(label,v,unit)=>{
    if(v==null||!isFinite(+v))return;
    b.nums.push({l:label,v:Math.round(+v*10)/10,u:unit||''});
  };
  /* The line under the title already holds the figures the rule showed the
     person; it is passed as the rule wrote it, trimmed, and every number in
     it is registered so the check below knows it was given. */
  if(note.s)b.line=String(note.s).slice(0,120);
  /* Per-muscle items: the muscle, what it did, and the landmark it is held
     against. This is the whole of what an MEV/MRV verdict knows. */
  (note.items||[]).slice(0,6).forEach(function(x){
    /* A raw label is an exercise name, and a custom exercise is named by the
       person: it stays on the device. */
    b.nums.push({l:x.raw?'':String(x.l||x.k||'').slice(0,24),v:Math.round(+x.v||0),
      u:'сетів', of:Math.round(+x.of||0), unit:note.unit||''});
  });
  if(note.weeks!=null)num('тижнів',note.weeks);
  if(note.pct!=null)num('%',note.pct,'%');
  return b;
}

/* Every number the brief contains, as a set of strings — what a reply is
   allowed to say. */
function explainGiven(brief){
  const out={};
  const add=v=>{if(v!=null&&isFinite(+v))out[String(Math.round(+v*10)/10)]=1};
  EXPLAIN_FREE.forEach(add);
  (brief.nums||[]).forEach(function(n){add(n.v);add(n.of)});
  /* The line the rule wrote is the person's own screen; its numbers count
     as given. */
  String(brief.line||'').match(/\d+(?:[.,]\d+)?/g)?.forEach(function(s){add(s.replace(',','.'))});
  String(brief.title||'').match(/\d+(?:[.,]\d+)?/g)?.forEach(function(s){add(s.replace(',','.'))});
  return out;
}

/* Does this reply only use numbers it was given? Returns the first invented
   one, or '' when the reply is clean. A percentage the rules did not supply
   counts: "you are 40% below" is a measurement, and nobody measured it. */
function explainInvented(text,brief){
  const given=explainGiven(brief);
  const found=String(text||'').match(/\d+(?:[.,]\d+)?/g)||[];
  for(const raw of found){
    const v=raw.replace(',','.');
    if(!given[String(Math.round(parseFloat(v)*10)/10)])return raw;
  }
  return '';
}

/* The answer when there is no AI — or when the AI's answer was thrown away.
   It is the explanation the rule itself carries, which is written for this
   exact verdict and has always been on the screen. Nothing is invented here
   either: if the rule has no prose, the caller shows nothing rather than a
   sentence about nothing. */
function explainFallback(note){
  return note&&note.p?String(note.p):'';
}

/* ---------- the answer that needs nothing ----------
   The button is offered under every verdict that asks for action (bad and
   warn), signed in or not, key or no key. When the model cannot answer —
   no account, no key, a spent allowance, a reply thrown away for a number
   nobody counted — this is what shows: one short "why" and one to three
   actions, written once per rule. No figure that depends on the person:
   those are in the line above the button already. */
const EXPLAIN_RULES={
  deload:{why:'Повтори падають у половині груп або більше. Це означає, що втома вже більша, ніж тіло встигає зняти за тиждень, і нові сети лише її додають.',
    do:['Закінчуй важкі тижні зараз і переходь до розвантаження.','На розвантаженні роби половину сетів із легшою вагою.','Після нього починай новий блок з меншої кількості сетів.']},
  atmrv:{why:'Двічі поспіль повторів вийшло менше, ніж тиждень тому. Для цих груп сетів уже стільки, що м’яз не встигає відновитися.',
    do:['Наступне тренування цих груп зроби легким — план уже це враховує.','Не додавай цим групам сетів до кінця блоку.','Подбай про сон: його брак дає такий самий спад.']},
  repdrop:{why:'Один спад повторів ще не висновок: так само діють поганий сон, стрес чи мало їжі напередодні.',
    do:['Тренуйся за планом, не додаючи сетів.','Перед наступним тренуванням добре виспись і поїж.','Якщо спад повториться — план поставить легше тренування.']},
  overmrv:{why:'Сетів більше, ніж м’яз встигає відновити за тиждень. Тоді втома накопичується, а результати стоять або падають.',
    do:['Прибери в цих групах по кілька сетів на тиждень.','Почни з вправ, після яких найдовше болять м’язи чи суглоби.','Якщо втомлене все тіло — зроби легкий тиждень.']},
  failtoomuch:{why:'Сет до відмови втомлює набагато сильніше, ніж сет із запасом, а росту дає майже стільки ж. Зайва втома забирає сили на наступні сети й тренування.',
    do:['Зупиняй сет, коли в запасі лишається стільки повторів, скільки просить план.','До відмови можна йти хіба в останньому сеті вправи.']},
  rirlow:{why:'Сети важчі, ніж задумано на цьому тижні. Якщо на початку блоку віддати все, далі не буде куди додавати вагу чи повтори.',
    do:['Візьми трохи меншу вагу.','Або зупиняй сет на повтор раніше.']},
  undermev:{why:'Сетів менше, ніж потрібно, щоб м’яз ріс. Форма тримається, але приросту майже не буде.',
    do:['Додай цим групам по сету на тренування.','Або додай ще одну вправу групі, якій бракує найбільше.','Якщо група зараз не в пріоритеті — можна лишити як є.']},
  underhold:{key:1,why:'coach.underholdWhy',do:['coach.underholdDo1']},
  strdown:{why:'Сила падає, коли втома накопичується швидше, ніж ти відновлюєшся: через недосип, стрес або завеликий дефіцит калорій.',
    do:['Перевір сон і їжу за останні дні.','Якщо падає кілька вправ — зроби легший тиждень.','Якщо одна — перевір техніку і чи не завелика вага.']},
  flat:{why:'Вправа стоїть кілька тренувань поспіль. М’яз росте тоді, коли навантаження поступово збільшується.',
    do:['Наступного разу додай один повтор або найменший крок ваги.','Не виходить — перевір сон і їжу.','Стоїть далі — заміни вправу на схожу в наступному блоці.']},
  cutslow:{why:'Вага не знижується — отже, споживання й витрати зараз приблизно однакові, навіть якщо здається, що їжі мало.',
    do:['Цільовому темпу відповідає споживання на 200–300 ккал на день нижче.','Напої, соуси й олія найчастіше лишаються незаписаними; повний запис робить розрахунок точнішим.','Наступний чек-ін перерахує цілі з нових днів.']},
  cutfast:{why:'Коли вага знижується швидше за цільовий темп, більша частка втрати припадає на мʼязи, а сила на тренуваннях падає.',
    do:['Цільовому темпу відповідає споживання на 200–300 ккал на день вище.','Білок у діапазоні зберігає мʼязи за дефіциту.']},
  bulkslow:{why:'Вага стоїть — споживання покриває витрати й не більше. Приріст мʼязів іде, коли споживання трохи вище за витрати.',
    do:['Цільовому темпу відповідає споживання на 200–300 ккал на день вище.','Наступний чек-ін перерахує цілі з нових днів.']},
  /* The pace running the wrong way (coach.js: a loss on a bulk, a gain on a
     cut). Written as keys of data/strings/coach.js, read when drawn. */
  bulkdown:{key:1,why:'coach.bulkdownWhy',do:['coach.bulkdownDo1','coach.paceLogDo','coach.paceNextDo']},
  cutup:{key:1,why:'coach.cutupWhy',do:['coach.cutupDo1','coach.paceLogDo','coach.paceNextDo']},
  /* The right way but slower than the target pace (U4). */
  bulkunder:{key:1,why:'coach.bulkunderWhy',do:['coach.bulkdownDo1','coach.paceNextDo']},
  cutunder:{key:1,why:'coach.cutunderWhy',do:['coach.cutupDo1','coach.paceLogDo','coach.paceNextDo']},
  bulkfast:{why:'Мʼязи не ростуть швидше від більшої кількості їжі: приріст понад цільовий темп відкладається переважно жиром.',
    do:['Цільовому темпу відповідає споживання на 200–300 ккал на день нижче.','Наступний чек-ін перерахує цілі з нових днів.']},
  protlow:{why:'Білок — матеріал, з якого будується мʼяз. За нестачі білка частина роботи на тренуваннях не перетворюється на ріст.',
    do:['Порція мʼяса, риби, яєць чи кисломолочного сиру — це 20–30 г білка.','Білок, розподілений на 3–4 прийоми за день, використовується мʼязами рівномірніше.']},
  weeklong:{why:'Норми сетів розраховані на тиждень. Коли коло тренувань розтягується, м’яз за тиждень отримує менше роботи, ніж показує план.',
    do:['Тренуйся частіше, щоб коло вкладалося в тиждень.','Або обери план на меншу кількість днів.']},
  noplan:{why:'Без програми ніхто не веде рахунок сетів, запасу і легких тижнів, тож поради можливі лише заднім числом.',
    do:['Обери програму на вкладці Тренування.']}
};
const EXPLAIN_SEV={bad:1,warn:1};
function explainable(note){
  return !!(note&&note.code&&EXPLAIN_SEV[note.k]&&EXPLAIN_RULES[note.code]);
}
function explainTemplate(note){
  const r=note&&EXPLAIN_RULES[note.code]; if(!r)return null;
  const w=r.key?k=>t(k):k=>k;
  return{why:w(r.why),do:r.do.slice(0,3).map(w)};
}
