/* OVERHUMAN — the words of a lifted total: one funny line, and under it what one of the thing weighs.

   What is compared with what is domain/share-things.js (thingPick); the lines are data/strings/things.js. The workout
   card (ui/share-card.js) and the recap (ui/screen-recap-facts.js) say it through these three, so one total is told in
   one way wherever it stands.

     shareTold(p)      the line of the scene in the picture
     shareCountOf(p)   «3 косатки», plain
     shareWeighs(p)    «Косатка важить 10 т.», and that the match is rough when it is

   Every key is written out whole: an id names its line through these tables, never by gluing.   Layer: UI, words only. */
const SHARE_ONE_KEY={
  rabbit:'things.one.rabbit',pelican:'things.one.pelican',plate:'things.one.plate',labrador:'things.one.labrador',
  raccoonfridge:'things.one.raccoonfridge',kangaroo:'things.one.kangaroo',barbell:'things.one.barbell',
  gorilla:'things.one.gorilla',grizzly:'things.one.grizzly',grizzlylog:'things.one.grizzlylog',
  grizzlybag:'things.one.grizzlybag',lion:'things.one.lion',liondips:'things.one.liondips',
  lionpadel:'things.one.lionpadel',tortoise:'things.one.tortoise',moose:'things.one.moose',piano:'things.one.piano',
  catpiano:'things.one.catpiano',camel:'things.one.camel',polarbear:'things.one.polarbear',igloo:'things.one.igloo',
  cow:'things.one.cow',cowmoon:'things.one.cowmoon',helicopter:'things.one.helicopter',
  gorillaheli:'things.one.gorillaheli',raccoonheli:'things.one.raccoonheli',cessna:'things.one.cessna',
  geese:'things.one.geese',curiosity:'things.one.curiosity',raccoonrover:'things.one.raccoonrover',
  libertybell:'things.one.libertybell',ram:'things.one.ram',horse:'things.one.horse',trojan:'things.one.trojan',
  giraffe:'things.one.giraffe',giraffecrane:'things.one.giraffecrane',giraffebike:'things.one.giraffebike',
  snail:'things.one.snail',car:'things.one.car',rhinocar:'things.one.rhinocar',panda:'things.one.panda',
  hippo:'things.one.hippo',hippopool:'things.one.hippopool',shark:'things.one.shark',frog:'things.one.frog',
  rhino:'things.one.rhino',walrus:'things.one.walrus',crab:'things.one.crab',mole:'things.one.mole',
  gulls:'things.one.gulls',elephant:'things.one.elephant',elephantpress:'things.one.elephantpress',
  elephantrun:'things.one.elephantrun',penguins:'things.one.penguins',trex:'things.one.trex',
  trexplank:'things.one.trexplank',trextennis:'things.one.trextennis',orca:'things.one.orca',
  squirrel:'things.one.squirrel',hubble:'things.one.hubble',octopus:'things.one.octopus',bus:'things.one.bus',
  flamingo:'things.one.flamingo',ostrich:'things.one.ostrich',snake:'things.one.snake',humpback:'things.one.humpback',
  b737:'things.one.b737',croc:'things.one.croc',locomotive:'things.one.locomotive',bluewhale:'things.one.bluewhale',
  liberty:'things.one.liberty',a380:'things.one.a380',huskies:'things.one.huskies',iss:'things.one.iss',
  sloth:'things.one.sloth',shuttle:'things.one.shuttle',hamster:'things.one.hamster',ants:'things.one.ants',
  eiffel:'things.one.eiffel',pisa:'things.one.pisa',titanic:'things.one.titanic',mice:'things.one.mice',
  carrier:'things.one.carrier',whales:'things.one.whales',pyramid:'things.one.pyramid'
};
const SHARE_MANY_KEY={
  hen:'things.many.hen',rabbit:'things.many.rabbit',pelican:'things.many.pelican',plate:'things.many.plate',
  labrador:'things.many.labrador',raccoonfridge:'things.many.raccoonfridge',kangaroo:'things.many.kangaroo',
  barbell:'things.many.barbell',gorilla:'things.many.gorilla',grizzly:'things.many.grizzly',
  grizzlylog:'things.many.grizzlylog',grizzlybag:'things.many.grizzlybag',lion:'things.many.lion',
  liondips:'things.many.liondips',lionpadel:'things.many.lionpadel',tortoise:'things.many.tortoise',
  moose:'things.many.moose',piano:'things.many.piano',catpiano:'things.many.catpiano',camel:'things.many.camel',
  polarbear:'things.many.polarbear',igloo:'things.many.igloo',cow:'things.many.cow',cowmoon:'things.many.cowmoon',
  helicopter:'things.many.helicopter',gorillaheli:'things.many.gorillaheli',raccoonheli:'things.many.raccoonheli',
  cessna:'things.many.cessna',geese:'things.many.geese',curiosity:'things.many.curiosity',
  raccoonrover:'things.many.raccoonrover',libertybell:'things.many.libertybell',ram:'things.many.ram',
  horse:'things.many.horse',trojan:'things.many.trojan',giraffe:'things.many.giraffe',
  giraffecrane:'things.many.giraffecrane',giraffebike:'things.many.giraffebike',snail:'things.many.snail',
  car:'things.many.car',rhinocar:'things.many.rhinocar',panda:'things.many.panda',hippo:'things.many.hippo',
  hippopool:'things.many.hippopool',shark:'things.many.shark',frog:'things.many.frog',rhino:'things.many.rhino',
  walrus:'things.many.walrus',crab:'things.many.crab',mole:'things.many.mole',gulls:'things.many.gulls',
  elephant:'things.many.elephant',elephantpress:'things.many.elephantpress',elephantrun:'things.many.elephantrun',
  penguins:'things.many.penguins',trex:'things.many.trex',trexplank:'things.many.trexplank',
  trextennis:'things.many.trextennis',orca:'things.many.orca',squirrel:'things.many.squirrel',
  hubble:'things.many.hubble',octopus:'things.many.octopus',bus:'things.many.bus',flamingo:'things.many.flamingo',
  ostrich:'things.many.ostrich',snake:'things.many.snake',humpback:'things.many.humpback',b737:'things.many.b737',
  croc:'things.many.croc',locomotive:'things.many.locomotive',bluewhale:'things.many.bluewhale',
  liberty:'things.many.liberty',a380:'things.many.a380',huskies:'things.many.huskies',iss:'things.many.iss',
  sloth:'things.many.sloth',shuttle:'things.many.shuttle',hamster:'things.many.hamster',ants:'things.many.ants',
  eiffel:'things.many.eiffel',pisa:'things.many.pisa',titanic:'things.many.titanic',mice:'things.many.mice',
  carrier:'things.many.carrier',whales:'things.many.whales',pyramid:'things.many.pyramid'
};
const SHARE_PART_LINE={
  humpback:'things.part.humpback',b737:'things.part.b737',croc:'things.part.croc',locomotive:'things.part.locomotive',
  bluewhale:'things.part.bluewhale',liberty:'things.part.liberty',a380:'things.part.a380',
  huskies:'things.part.huskies',iss:'things.part.iss',sloth:'things.part.sloth',shuttle:'things.part.shuttle',
  hamster:'things.part.hamster',ants:'things.part.ants',eiffel:'things.part.eiffel',pisa:'things.part.pisa',
  titanic:'things.part.titanic',mice:'things.part.mice',carrier:'things.part.carrier',whales:'things.part.whales',
  pyramid:'things.part.pyramid'
};
const SHARE_PART_KEY={
  half:'things.p.half',third:'things.p.third',quarter:'things.p.quarter',twothirds:'things.p.twothirds',
  threequarters:'things.p.threequarters',fifth:'things.p.fifth',tenth:'things.p.tenth'
};
const SHARE_WEIGHS_KEY={
  egg:'things.w.egg',carrot:'things.w.carrot',pouch:'things.w.pouch',plate:'things.w.plate',
  labrador:'things.w.labrador',fridge:'things.w.fridge',washer:'things.w.washer',barbell:'things.w.barbell',
  gorilla:'things.w.gorilla',grizzly:'things.w.grizzly',lion:'things.w.lion',motorbike:'things.w.motorbike',
  moose:'things.w.moose',piano:'things.w.piano',camel:'things.w.camel',polarbear:'things.w.polarbear',
  cow:'things.w.cow',helicopter:'things.w.helicopter',cessna:'things.w.cessna',curiosity:'things.w.curiosity',
  libertybell:'things.w.libertybell',horse:'things.w.horse',giraffe:'things.w.giraffe',caravan:'things.w.caravan',
  car:'things.w.car',hippo:'things.w.hippo',shark:'things.w.shark',van:'things.w.van',rhino:'things.w.rhino',
  yacht:'things.w.yacht',anchor:'things.w.anchor',tractor:'things.w.tractor',foodtruck:'things.w.foodtruck',
  elephant:'things.w.elephant',groomer:'things.w.groomer',trex:'things.w.trex',orca:'things.w.orca',
  roller:'things.w.roller',hubble:'things.w.hubble',bus:'things.w.bus',tram:'things.w.tram',
  firetruck:'things.w.firetruck',humpback:'things.w.humpback',b737:'things.w.b737',locomotive:'things.w.locomotive',
  bluewhale:'things.w.bluewhale',b747:'things.w.b747',liberty:'things.w.liberty',a380:'things.w.a380',
  iss:'things.w.iss',mriya:'things.w.mriya',shuttle:'things.w.shuttle',londoneye:'things.w.londoneye',
  saturnv:'things.w.saturnv',eiffel:'things.w.eiffel',pisa:'things.w.pisa',titanic:'things.w.titanic',
  carrier:'things.w.carrier',pyramid:'things.w.pyramid'
};
/* A number stays in one row with its noun, a word of one letter with the word after it, a figure with its unit. */
const shareCountOf=p=>t(SHARE_THING_KEY[p.id],{n:p.n}).replace(/^(\S+) /,'$1\u00a0');
const shareHold=s=>s.replace(/(^|\s)(\p{L}) /gu,'$1$2\u00a0').replace(/(\d) (?=\d|\p{L}{1,2}(?!\p{L}))/gu,'$1\u00a0').replace(/≈ /g,'≈\u00a0');
function shareTold(p){
  if(p.how==='one')return shareHold(t(SHARE_ONE_KEY[p.scene]));
  if(p.how==='part')return shareHold(t(SHARE_PART_LINE[p.scene],{part:t(SHARE_PART_KEY[p.part])}));
  return shareHold(t(SHARE_MANY_KEY[p.scene],{x:shareCountOf(p)}));
}
/* A mass as it is read: grams under a kilogram, kilograms under a tonne, then tonnes. */
function shareMass(kg){
  if(kg<1)return t('things.g',{v:fmtNum(Math.round(kg*1000))});
  if(kg<1000)return t('recap.kgV',{v:fmtNum(kg,{maximumFractionDigits:kg<20?1:0})});
  return t('recap.tV',{v:fmtNum(kg/1000,{maximumFractionDigits:kg<20000?1:0})});
}
const shareWeighs=p=>shareHold(t(SHARE_WEIGHS_KEY[p.id],{m:shareMass(p.each)})+(p.rough?' '+t('things.rough'):''));
