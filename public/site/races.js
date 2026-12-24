/* Every goal name lives here and nowhere else, in both languages. Neutral names only: the distance explains itself in numbers.
   The name of somebody else's race never appears here. */
const RACES=(()=>{const uk=document.documentElement.lang==='uk',w=(e,u)=>uk?u:e,k=n=>w(n,n.replace('.',','))+w('\u00a0km','\u00a0км'),m=n=>n+w('\u00a0m','\u00a0м');
const run=(d,n)=>['run',w('Running','Біг'),d,n],bike=(d,n,h)=>['bike',w('Cycling','Вело'),d,n,h],swim=(d,n)=>['swim',w('Swimming','Плавання'),d,n];
const tri=(name,all,s,b,r,n)=>({name:name+' · '+k(all),sub:`${s} ${w('swim','плавання')} · ${b} ${w('bike','вело')} · ${r} ${w('run','бігу')}`,legs:[swim(s,n[0]),bike(b,n[1]),run(r,n[2])]});
return{run:[
 {name:k('5'),sub:w('a first goal for a beginner','перша ціль для новачка'),legs:[run(k('5'),360)]},
 {name:k('10'),sub:w('the next step','наступний крок'),legs:[run(k('10'),620)]},
 {name:w('Half marathon','Півмарафон')+' · '+k('21.1'),sub:w('a long distance that takes endurance','довга дистанція на витривалість'),legs:[run(k('21.1'),1000)]}],
tri:[
 tri(w('Sprint','Спринт'),'25.75',m('750'),k('20'),k('5'),[220,480,300]),
 tri(w('Standard','Стандартний'),'51.5',k('1.5'),k('40'),k('10'),[200,510,290]),
 tri(w('Half triathlon','Половинний тріатлон'),'113',k('1.9'),k('90'),k('21.1'),[180,540,280]),
 tri(w('Full triathlon','Повний тріатлон'),'226',k('3.8'),k('180'),k('42.2'),[170,540,290])],
bike:[
 {name:w('First 100\u00a0km','Перші 100\u00a0км'),sub:w('one long ride','одна довга поїздка'),legs:[bike(k('100'),1000)]},
 {name:w('Mountain stage','Гірський етап'),sub:w('one day with big climbs','один день із великими підйомами'),legs:[bike(w('one day in the mountains','один день у горах'),1000,2)]},
 {name:w('Mountain stage race','Багатоденна гірська гонка'),sub:w('several stages in a row','кілька етапів поспіль'),legs:[bike(w('stage after stage','етап за етапом'),1000,3)]},
 {name:w('18-hour ride','Заїзд 18 годин'),sub:w('a day and most of a night in the saddle','день і більша частина ночі в сідлі'),legs:[bike(w('18 hours','18 годин'),1000,5)]}],
own:{name:w('My race','Мій старт'),sub:w('call it what you like','назвеш, як захочеш'),ph:w('Name of your race','Назва твого старту'),title:w('Training for: ','Підготовка: '),dist:w('your distance','твоя дистанція')}};
})();
