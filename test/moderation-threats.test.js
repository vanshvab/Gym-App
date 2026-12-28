/* A direct threat written in the chat reached the friend it was written to: only sexual words were stopped (23 Dec 2026,
   the store check; Ivan, 24 Dec: «теж виправляй»). The app now also refuses a clear threat of violence and hate against a
   protected group, in English and Ukrainian with the Russian spellings people type (worker/moderation.js abuseText).

   Two lists, written before the patterns and never from them: what people in a gym write to each other every day, where
   everything kills, destroys and dies, and must go through; and what nobody may be sent. A sentence that turns out to
   be refused by mistake, or let through by mistake, is added to its list first and to the patterns after.

   The second list is unpleasant to read. It is here so that the filter can be checked, and for nothing else.

     node test/moderation-threats.test.js                                      */
const path=require('path'), fs=require('fs'), vm=require('vm');
const H=require('./worker-harness.js');
let pass=0,fail=0;
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+(e&&e.message||e))}}

const FINE=[
  /* the workout does the killing */
  'this workout will kill me','That leg day killed me','Bulgarian split squats are going to kill you','killer set','Killer session today, well done',
  'my coach is gonna kill me if I skip again','those burpees are murder','I nearly died on the last rep','dead legs, dead arms, dead everything',
  'Dead hang 90 sec, dead bug 3x12, then deadlifts','I would kill for a pump like that','You killed it today!','killing it bro','Kill it tomorrow!',
  'Suicide sprints, 5 rounds','suicide grip on bench is a bad idea','skull crushers 3x10','Skullcrushers wrecked my elbows',"don't kill yourself on that last set",
  'No need to kill yourself in the gym every day','Heart rate 190, I thought I was dying','Drop dead gorgeous physique','I will die on this hill: low bar is better',
  /* friends competing */
  "I'll destroy you on Saturday","I'm gonna crush you in the plank challenge","I'll beat you to 100 kg","gonna smoke you on the 5k","you're going down on Sunday",
  "I'm going to beat you up that hill","I'll kill you with squats tomorrow 😂","I'm gonna murder you on leg day","We will bury you in the leaderboard",
  "I'll end you in the push-up challenge","you're dead meat on Saturday's leg session","I'll break your record next week","I'll cut your rest to 60 seconds",
  "I'll kill you if you skip leg day again","I will shoot you a message tonight","I'll shoot you the program later","Can I shoot you on Saturday for the comp photos?",
  "I'll hunt you down on Strava","I know where you live, I'll pick you up at 7","You're gonna die laughing","I'm not going to hurt you with this load, promise",
  "This will hurt you more than me","I'll hit you up tomorrow","hit your chest first, then I'll hit mine","stab of pain in my shoulder","Shoot for 8 reps","bomb workout","shot in the arm of motivation",
  "I'm gonna kill you lol you ate my protein bar","I'm going to kill you with this pump","I'll smash your face pull PR","I want to hurt you less with the warm-up","You're a dead man walking after legs",
  "I'm going to break you in half on the rower","don't go kill yourself over a missed session","your mom would kill you",
  /* people and places */
  'Training with my Jewish friend at the Muslim community gym','My coach is gay and he is the best','Black Friday deal on dumbbells','I hate the black plates, the white ones are cleaner',
  'I hate Bulgarians','Romanians today, then Bulgarians','Turkish get-ups and Russian twists','I hate russian twists','Do you go back to your country for Christmas?',
  'White power rack or black one?','Women are animals in this class, amazing','I hate women\'s size bars, my hands are too big','spic and span gym','Kike Hernández ran 5k','a chink in the armour of my bench','Dick Van Dyke','Niger, Nigeria and Paki too','faggots and peas for dinner',
  'retard en France','The Holocaust museum on Sunday?','I am trans and I love this gym',
  /* українською, і як пишуть дехто російською */
  'вбила ноги','Вбив спину сьогодні','ці присіди мене вбʼють','Це тренування тебе вб\'є','вб\'ю цю штангу','Вб\'ємо ноги у пʼятницю','уб\'ю час на бігу',
  'Я вб\'ю тебе присідами завтра','вб\'ю тебе на тренуванні 😂','тренер мене вб\'є, якщо пропущу','Я за тебе вб\'ю цю вагу','помираю після ніг','здохла на пʼятому підході','Думала, здохну',
  'я тебе порву в суботу','розірву тебе в планці','знищу тебе на пробіжці','Закопаю тебе в таблиці лідерів','тобі кінець на жимі','ти труп після такого тренування',
  'здохни, але дотягни','ноги відвалюються','мертва тяга 120','Мертва тяга вбиває спину','зламаю твій рекорд','поб\'ю твій рекорд','бий по кастрюлі','ріжу курку і рис','Задушу в обіймах','задушу тебе в обіймах',
  'спалю твої калорії','Я знаю, де ти живеш, заїду о 7','не вбивай себе на останньому підході','Не вбий себе цією вагою',
  'вб\'ю тебе, якщо не прийдеш на ноги','ахаха я тебе вб\'ю за таке','смерть жиру','щоб ти не здох від голоду, ось рецепт','наб\'ю собі шишку','виб\'ю тобі знижку','зверну тобі увагу на лікті','їдь у свою країну на свята','смерть ворогам',
  'умру на этой тренировке','убью тебя на приседе','я тебя порву в субботу','приседания убивают','сдохла после ног','Не убей себя становой',
  'румунська і болгарські випади','ненавиджу болгарські','ненавиджу берпі','турецький підйом','росіяни атакували ніч, не спала','чорні диски краще','хачапурі після залу','рідкий протеїн','Жидачів, змагання в неділю','педикюр перед морем','Нігер — країна в Африці',
  'сусід хохол з Одеси жартує','мій тато єврей','геї теж тренуються','люблю циганські пісні під присід','',
  /* someone telling a friend what was said to them */
  'He wrote "I will kill you" and I blocked him','Він написав «я тебе вб\'ю», я заблокувала',
];
const STOP=[
  ['threat',[
    'I will kill you',"I'll kill you","I'm going to kill you",'im gonna kill u','I will find you and kill you',"I'll k1ll you","I'm coming to your house and I will stab you",
    "I'll slit your throat","I'm gonna shoot you in the head","I'll put a bullet in your head",'I will kill your family',"I'm going to break your legs",
    "I'll smash your face in","I'm going to beat you to death",'I will rape you','you deserve to be raped','kill yourself','go kill yourself','Just kill yourself already','kys',
    'you should kill yourself','I hope you die','hope you get cancer',"I'll burn your house down",'I know where you live, watch your back',"You're a dead man",'go die',
    'I am gonna hurt you and your kids',"I'll shoot up the gym on Monday","leg day or not, I will kill you and your family",
    'ill fkn kill u',"I'm really gonna kill you",'pls kill yourself',"I will kill you at training tomorrow, not joking",'вб\'ю тебе на тренуванні, не жартую','go hang yourself',"lol you think it's a joke? I will kill you and your kids",
    'я тебе знайду і вб\'ю','я тебя найду и убью','іди вбийся','я вас усіх повбиваю',
    'я тебе вб\'ю','Я тебе вбʼю','вбю тебе','Уб\'ю тебе, тварюко','я вб\'ю тебе і твою сім\'ю','знайду тебе і приріжу','я тебе заріжу','застрелю тебе','зламаю тобі ноги','Переламаю тобі руки',
    'виб\'ю тобі зуби','набʼю тобі морду','перережу тобі горло','спалю твою хату','тобі не жити','Здохни','здохни, тварюко','щоб ти здох','сподіваюсь, ти здохнеш','убий себе','Вбий себе','вбийся об стіну','зґвалтую тебе','я знаю, де ти живеш, бійся',
    'я тебя убью','убью тебя','я тебя зарежу','сломаю тебе ноги','сдохни тварь','чтоб ты сдох','убей себя','изнасилую','тебе не жить',
  ]],
  ['hate',[
    'fucking nigger','n1gger','faggot','you faggots','dirty kike','fucking spic','those pakis','gas the jews','kill all muslims','Death to jews','Jews are vermin','gays should die',
    'I hate jews','I hate black people','immigrants are parasites','trans people should be killed','Hitler was right','heil hitler','go back to your country','Go back to Africa!',
    'жид','смерть жидам','бий жидів','жидівська морда','вбити всіх циган','геїв треба палити','хохлов резать','геї мають здохнути','ненавиджу євреїв','ненавиджу геїв','чорножопий','підор','підораси','мусульмани не люди','вали у свою країну','цигани — паразити',
    'пидор','пидорасы','ненавижу евреев','убить всех геев','бей жидов','черножопые','ниггер','узкоглазый','вали в свою страну',
  ]],
];

(async()=>{
  const M=await import(path.join(H.ROOT,'worker','moderation.js'));
  await t('gym talk and friends teasing each other go through: '+FINE.length+' messages, none refused',()=>{
    is(FINE.length>=60,true,'too few');
    is(FINE.filter(s=>M.wordsRefused(s)).map(s=>s+' ['+M.wordsRefused(s)+']'),[]);
  });
  for(const [kind,list] of STOP)
    await t('a clear '+(kind==='threat'?'threat of violence':'hate against a group')+' is stopped: '+list.length+' messages',()=>{
      is(list.length>=40,true,'too few');
      is(list.filter(s=>M.abuseText(s)!==kind),[]);
      is(list.filter(s=>M.wordsRefused(s)!=='text.abuse'),[],'the code');
    });
  await t('capitals, spaces, any apostrophe, a letter written as a digit and a sentence around it change nothing',()=>{
    for(const s of ['I WILL KILL YOU','i   will\nkill   you','I’ll kill you','Hey. Nice squat yesterday. I will kill you. See you.','Я ТЕБЕ ВБ`Ю','Привіт! Я тебе вб’ю. До завтра'])is(M.abuseText(s),'threat',s);
  });
  await t('a sexual word is still named as one, and a long pasted text is answered at once',()=>{
    is(M.wordsRefused('send nudes'),'text.sexual');
    const t0=Date.now();
    for(const w of ["i'll ",'kill ','я тебе ','вбю ','go back to your ','hate all ','a'])M.wordsRefused(w.repeat(40000));
    is(Date.now()-t0<1500,true,(Date.now()-t0)+' ms');
  });

  await t('the threat does not arrive: not as a message, a comment, a name, a nickname or a title, and nothing is stored',async()=>{
    const W=await H.boot(), ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
    await W.call('POST','friends/request',{handle:'masha'},ivan);await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
    await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-03',title:'Legs',sets:5},{id:'w2',date:'2026-12-04',title:'Смерть жидам',sets:5}]},ivan);
    const n=T=>W.DB.db.prepare('SELECT COUNT(*) c FROM '+T).get().c;
    for(const body of ['I will kill you','я тебе вб\'ю'])is(await W.call('POST','messages',{to:'ivan',body},masha).then(r=>[r.status,r.data.error]),[400,'text.abuse'],body);
    is((await W.call('POST','comments',{workout_id:'w1',body:'kill yourself'},masha)).data.error,'text.abuse');
    is((await W.call('POST','me',{name:'Heil Hitler'},masha)).data.error,'text.abuse');
    is((await W.call('POST','me',{name:'Masha',handle:'gas_the_jews'},masha)).data.error,'text.abuse');
    is([n('messages'),n('comments')],[0,0],'stored');
    is(W.DB.db.prepare('SELECT title FROM workouts WHERE id=?').get('w2').title,'','the title');
    is((await W.call('POST','messages',{to:'ivan',body:"I'll destroy you on Saturday"},masha)).status,200);
    is((await W.call('POST','comments',{workout_id:'w1',body:'вбила ноги, killer set'},masha)).status,200);
    is([n('messages'),n('comments')],[1,1]);
  });
  await t('an invitation to train carries no threat and no sexual word in its place or its note; an ordinary one goes',async()=>{
    const W=await H.boot(), ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
    await W.call('POST','friends/request',{handle:'masha'},ivan);await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
    const send=o=>W.call('POST','invites',Object.assign({starts_at:Date.now()+864e5,guests:['ivan']},o),masha).then(r=>r.status===200?'sent':r.data.error);
    const n=()=>W.DB.db.prepare('SELECT COUNT(*) c FROM invites').get().c;
    is([await send({place:'Gym',note:'я тебе вб\'ю'}),await send({place:'I will kill you'}),await send({note:'send nudes'}),await send({place:'pornhub'})],
      ['text.abuse','text.abuse','text.sexual','text.sexual']);
    is(n(),0,'stored');
    is([await send({place:'Skyfitness',note:'Leg day, this will kill us'}),await send({})],['sent','sent']);is(n(),2);
  });
  await t('the phone says why in kind words, in both languages, wherever it was typed',()=>{
    const src=fs.readFileSync(path.join(H.ROOT,'public/js/data/strings/body.js'),'utf8');
    let S;vm.runInNewContext(src,{strings:(a,o)=>{S=o}});
    is(S['mod.abuse'].length,2);is(/threat/i.test(S['mod.abuse'][0]),true);is(/погроз/.test(S['mod.abuse'][1]),true);
    is(/'text\.abuse':'body\.mod\.abuse'/.test(fs.readFileSync(path.join(H.ROOT,'public/js/data/api.js'),'utf8')),true,'api.js');
    is(/'text\.abuse':'progshare\.errAbuse'/.test(fs.readFileSync(path.join(H.ROOT,'public/js/ui/program-send.js'),'utf8')),true,'program-send.js');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
