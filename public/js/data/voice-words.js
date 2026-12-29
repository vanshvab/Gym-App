/* OVERHUMAN — the words of a spoken command: a set in the gym («сто на вісім») and a command while recording a sport
   («пауза», «коло»). Read by domain/voice-cmd.js, which holds no words of its own; this file holds no logic.
   Each language: the numbers as words, and for every kind of word a pattern over one word of the sentence as Whisper
   writes it (lower case, apostrophes taken out, so «пять» and «п'ять» are one word).
   Ukrainian, English and Norwegian: the three languages the microphone takes (ui/screen-say.js SAY_NAME). */
const VCMD_W={
  uk:{
    /* cyr-ok the spoken numbers of Ukrainian */
    num:{'нуль':0,'один':1,'одна':1,'одне':1,'одного':1,'два':2,'дві':2,'двох':2,'три':3,'трьох':3,'чотири':4,'пять':5,'шість':6,'сім':7,'вісім':8,'девять':9,
      'десять':10,'одинадцять':11,'дванадцять':12,'тринадцять':13,'чотирнадцять':14,'пятнадцять':15,'шістнадцять':16,'сімнадцять':17,'вісімнадцять':18,'девятнадцять':19,
      'двадцять':20,'тридцять':30,'сорок':40,'пятдесят':50,'шістдесят':60,'сімдесят':70,'вісімдесят':80,'девяносто':90,
      'сто':100,'двісті':200,'триста':300,'чотириста':400,'пятсот':500,'шістсот':600,'сімсот':700,'вісімсот':800,'девятсот':900},
    half:/^(половин[^ ]*|пів)$/,                      // cyr-ok «з половиною», «і пів»
    halfAnd:/^(з|і|й|та)$/,                         // cyr-ok
    oneHalf:/^(півтора|півтори)$/,                  // cyr-ok
    kg:/^(кг|кіло|кілограм[^ ]*|кілогр[^ ]*|kg)$/,       // cyr-ok
    reps:/^(повтор[^ ]*|раз|рази|разів|разу|reps?)$/,  // cyr-ok
    by:/^(на|x|х|×)$/,                              // cyr-ok weight «на» reps: «сто на вісім»
    at:/^(по)$/,                                    // cyr-ok «вісім по сто»: which is which is told by the numbers
    rir:/^(rir|рір|рир|ріr|запас[^ ]*)$/,              // cyr-ok
    rirAfter:/^(в|у)$/,                             // cyr-ok «два в запасі»
    rpe:/^(rpe|рпе|рпє)$/,                          // cyr-ok
    fail:/^(відмов[^ ]*)$/,                           // cyr-ok «до відмови»
    done:/^(готово|записуй|запиши|зарахуй|є|все|окей|ок|done)$/,  // cyr-ok
    undo:/^(скасуй|скасувати|відміни|відмінити|видали|undo)$/,            // cyr-ok
    addSet:/^(додай|додати|ще)$/, addSetOf:/^(підхід[^ ]*|сет[^ ]*)$/,          // cyr-ok «додай підхід»
    pause:/^(пауза|паузу|паузи|стоп|зупини|зупинись|зупинка|stop|pause)$/,  // cyr-ok
    go:/^(продовж[^ ]*|поїхали|погнали|старт|рушаємо|вперед|відновити|відновлюй|го|go|resume)$/,  // cyr-ok
    lap:/^(коло|кола|круг|лап|лапу|відсічка|відсічку|сплит|спліт|lap)$/,  // cyr-ok
    next:/^(наступн[^ ]*|далі|пропусти|пропустити|next)$/,                 // cyr-ok
    prev:/^(попередн[^ ]*|назад|повернись|повернути)$/,                     // cyr-ok
    finish:/^(фініш|фініш[^ ]*|завершити|заверши|завершуй|закінчити|закінчи|кінець|finish)$/,  // cyr-ok
    status:/^(скільки|статус|як|час|дистанція|дистанцію|темп|швидкість|пульс)$/,  // cyr-ok
  },
  en:{
    num:{'zero':0,'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'eleven':11,'twelve':12,'thirteen':13,
      'fourteen':14,'fifteen':15,'sixteen':16,'seventeen':17,'eighteen':18,'nineteen':19,'twenty':20,'thirty':30,'forty':40,'fifty':50,'sixty':60,
      'seventy':70,'eighty':80,'ninety':90,'hundred':100},
    half:/^(half)$/, halfAnd:/^(and|a)$/, oneHalf:/^(one-and-a-half)$/,
    kg:/^(kg|kgs|kilo|kilos|kilogram|kilograms|kilogrammes)$/,
    reps:/^(rep|reps|repetitions?|times)$/,
    by:/^(x|by|on|for)$/,
    at:/^(at|with)$/,
    rir:/^(rir|reserve|tank)$/, rirAfter:/^(in)$/,
    rpe:/^(rpe)$/,
    fail:/^(failure|fail)$/,
    done:/^(done|log|logged|got|good|ok|okay|finished)$/,
    undo:/^(undo|cancel|delete|scratch)$/,
    addSet:/^(add|another)$/, addSetOf:/^(set|sets)$/,
    pause:/^(pause|stop|hold)$/,
    go:/^(resume|go|continue|start|unpause)$/,
    lap:/^(lap|split|mark)$/,
    next:/^(next|skip)$/,
    prev:/^(previous|back)$/,
    finish:/^(finish|end)$/,
    status:/^(status|how|time|distance|pace|speed|far|heart)$/,
  },
  no:{
    num:{'null':0,'en':1,'ett':1,'to':2,'tre':3,'fire':4,'fem':5,'seks':6,'sju':7,'syv':7,'åtte':8,'ni':9,'ti':10,'elleve':11,'tolv':12,'tretten':13,
      'fjorten':14,'femten':15,'seksten':16,'sytten':17,'atten':18,'nitten':19,'tjue':20,'tretti':30,'førti':40,'femti':50,'seksti':60,'sytti':70,
      'åtti':80,'nitti':90,'hundre':100},
    half:/^(halv|halvt)$/, halfAnd:/^(og)$/, oneHalf:/^(halvannen|halvannet)$/,
    kg:/^(kg|kilo|kilogram)$/,
    reps:/^(rep|reps|repetisjoner|repetisjon|ganger)$/,
    by:/^(x|på)$/,
    at:/^(med)$/,
    rir:/^(rir|reserve)$/, rirAfter:/^(i)$/,
    rpe:/^(rpe)$/,
    fail:/^(utmattelse|feil)$/,
    done:/^(ferdig|logg|ok|klar)$/,
    undo:/^(angre|slett)$/,
    addSet:/^(legg)$/, addSetOf:/^(sett)$/,
    pause:/^(pause|stopp)$/,
    go:/^(fortsett|start|kjør)$/,
    lap:/^(runde|lap)$/,
    next:/^(neste|hopp)$/,
    prev:/^(forrige|tilbake)$/,
    finish:/^(avslutt|slutt|fullfør)$/,
    status:/^(status|hvor|tid|distanse|tempo|fart|puls)$/,
  },
};
