/* Every goal name lives here and nowhere else, in every language: w(English, Ukrainian, Norwegian). Neutral names only: the distance
   explains itself in numbers. The name of somebody else's race never appears here. The Norwegian names of the triathlon distances
   are the official ones (snl.no/triatlon). */
const RACES=(()=>{const L=document.documentElement.lang,w=(en,uk,nb)=>({en,uk,nb})[L],S='\u00a0',k=n=>(L==='en'?n:n.replace('.',','))+S+w('km','км','km'),m=n=>n+S+w('m','м','m');
const run=(d,n)=>['run',w('Running','Біг','Løping'),d,n],bike=(d,n,h)=>['bike',w('Cycling','Вело','Sykling'),d,n,h],swim=(d,n)=>['swim',w('Swimming','Плавання','Svømming'),d,n];
const tri=(name,all,s,b,r,n)=>({name:name+' · '+k(all),sub:`${s} ${w('swim','плавання','svømming')} · ${b} ${w('bike','вело','sykling')} · ${r} ${w('run','бігу','løping')}`,legs:[swim(s,n[0]),bike(b,n[1]),run(r,n[2])]});
return{run:[
 {name:k('5'),sub:w('a first goal for a beginner','перша ціль для новачка','et første mål for nybegynnere'),legs:[run(k('5'),360)]},
 {name:k('10'),sub:w('the next step','наступний крок','neste steg'),legs:[run(k('10'),620)]},
 {name:w('Half marathon','Півмарафон','Halvmaraton')+' · '+k('21.1'),sub:w('a long distance that takes endurance','довга дистанція на витривалість','en lang distanse som krever utholdenhet'),legs:[run(k('21.1'),1000)]}],
tri:[
 tri(w('Sprint','Спринт','Sprint'),'25.75',m('750'),k('20'),k('5'),[220,480,300]),
 tri(w('Standard','Стандартний','Normaldistanse'),'51.5',k('1.5'),k('40'),k('10'),[200,510,290]),
 tri(w('Half triathlon','Половинний тріатлон','Halvdistanse'),'113',k('1.9'),k('90'),k('21.1'),[180,540,280]),
 tri(w('Full triathlon','Повний тріатлон','Langdistanse'),'226',k('3.8'),k('180'),k('42.2'),[170,540,290])],
bike:[
 {name:w('First 100\u00a0km','Перші 100\u00a0км','De første 100\u00a0km'),sub:w('one long ride','одна довга поїздка','én lang tur'),legs:[bike(k('100'),1000)]},
 {name:w('Mountain stage','Гірський етап','Fjelletappe'),sub:w('one day with big climbs','один день із великими підйомами','én dag med lange stigninger'),legs:[bike(w('one day in the mountains','один день у горах','én dag i fjellet'),1000,2)]},
 {name:w('Mountain stage race','Багатоденна гірська гонка','Etapperitt i fjellet'),sub:w('several stages in a row','кілька етапів поспіль','flere etapper på rad'),legs:[bike(w('stage after stage','етап за етапом','etappe for etappe'),1000,3)]},
 {name:w('18-hour ride','Заїзд 18 годин','Ritt på 18 timer'),sub:w('a day and most of a night in the saddle','день і більша частина ночі в сідлі','en dag og det meste av natta på sykkelen'),legs:[bike(w('18 hours','18 годин','18 timer'),1000,5)]}],
own:{name:w('My race','Мій старт','Min konkurranse'),sub:w('call it what you like','назвеш, як захочеш','kall den hva du vil'),ph:w('Name of your race','Назва твого старту','Navn på konkurransen'),title:w('Training for: ','Підготовка: ','Trening mot: '),dist:w('your distance','твоя дистанція','din distanse')}};
})();
