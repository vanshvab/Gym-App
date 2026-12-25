/* The year plan as its screens are measured (test/layout-lint, a11y-lint, sweep, year-plan-screen): an adult of 181 cm who
   went from 84.0 to 83.2 kg in the 11 days since the cut began, ran up to a half marathon, and planned a cut to 78 kg,
   nine weeks of maintenance and a bulk. The figures are typed here; the app counts everything else. Not a test file. */
/* Filled again when a test has put its own state back in between: the mark alone would say it is still there. */
const FILL="if(!(window.__yp&&ST.profile.height===181&&ST.food.phase&&ST.food.phase.startW===84)){window.__yp=JSON.stringify({p:ST.profile,f:ST.food,c:ST.cal||{}});const T=today(),P=ST.profile;P.sex='m';P.height=181;P.born=1990;P.bday=null;P.bf=[];P.ms=[];P.bfAi=[];P.goalW=0;P.goal='cut';"+
  "P.bw=[];for(let i=26;i>=0;i--)P.bw.push({date:addDays(T,-i),kg:i>=11?84:Math.round((84-.8*(11-i)/11)*10)/10});ST.food.year=null;ST.food.phases=[];ST.food.style='auto';ST.cal={};"+
  "startPhase({kind:'cut',preset:'rec',weeks:8,start:addDays(T,-11)});ST.food.phase.startW=84;"+
  "calPut({date:addDays(T,114),sport:'run',kind:'race',dist:21.1,name:LANGUAGE()==='en'?'Half marathon':'Півмарафон'});calPut({date:addDays(T,96),sport:'run',kind:'long',dist:26});calPut({date:addDays(T,89),sport:'run',kind:'long',dist:22});save()}";
const UNDO="if(window.__yp){const o=JSON.parse(window.__yp);ST.profile=o.p;ST.food=o.f;ST.cal=o.c;delete window.__yp;save()}";
const L=[{id:'a',kind:'cut',by:'w',goal:78,weeks:null,preset:'rec'},{id:'b',kind:'maintain',by:'n',goal:null,weeks:9,preset:'hold'},{id:'c',kind:'bulk',by:'w',goal:81,weeks:null,preset:'rec'}];
/* A sync in between brings the lifter's own check-ins back from the account (a record goes only by a tombstone), and their
   body fat rightly refuses a cut to 78 kg: they are taken off again before each plan. */
const BARE=";ST.profile.ms=[];ST.profile.bf=[];ST.profile.bfAi=[]";
const PLAN=(l,st)=>FILL+BARE+";yearDrop();{const r=yearSave({from:'phase',list:"+JSON.stringify(l||L)+"},'"+(st||'on')+"');if(!r||r.bad.length)throw new Error('ASSUMPTION BROKEN: '+JSON.stringify(r&&r.bad)+' the plan of the seed was refused')}";
const at=(js,nav)=>js+";TAB='food';NAV=[{screen:'strategy',params:{}},{screen:'yearplan',params:{}}"+(nav?","+nav:'')+"]";
const LONG="ST.cal={};(LANGUAGE()==='en'?['Autumn half marathon along the river embankment with the club','Berlin marathon','Ten kilometres','Three days by bike in the mountains','One more']:['Осінній півмарафон на набережній Дніпра разом із клубом','Берлінський марафон','Забіг 10 км','Триденний велосипедний тур горами','Ще один']).forEach((n,i)=>calPut({date:addDays(today(),40+i*45),sport:i===3?'bike':'run',kind:'race',name:n}))";
const DUE="ST.food.year=Object.assign({},ST.food.year,{list:ST.food.year.list.map((p,i)=>i?p:Object.assign({},p,{preset:'slow'}))});save()";
/* The one without a weigh-in empties the list, so it stands last but one; the last puts the lifter's own data back. */
const SCREENS=[
  {id:'yearplan',go:at(PLAN())},
  {id:'yearplan first',go:at(FILL+";yearDrop()")},
  {id:'yearplan draft',go:at(PLAN(L.slice(0,2),'draft'))},
  {id:'yearplan six',go:at(PLAN([Object.assign({},L[0],{goal:81}),L[1],{id:'d',kind:'recomp',by:'n',goal:null,weeks:6,preset:'hold'},{id:'e',kind:'bulk',by:'n',goal:null,weeks:10,preset:'rec'},{id:'f',kind:'maintain',by:'n',goal:null,weeks:4,preset:'hold'},{id:'g',kind:'cut',by:'n',goal:null,weeks:6,preset:'rec'}])+";"+LONG)},
  {id:'yearplan due',go:at(PLAN()+";"+DUE)},
  {id:'yearper',go:at(PLAN(),"{screen:'yearper',params:{id:'a'}}")},
  {id:'yearper weeks',go:at(PLAN(),"{screen:'yearper',params:{id:'b'}}")},
  {id:'yearper new',go:at(PLAN(),"{screen:'yearper',params:{id:''}}")},
  {id:'yearorder',go:at(PLAN(null,'draft'),"{screen:'yearorder',params:{}}")},
  {id:'yearplan no weight',go:at(FILL+";yearDrop();ST.profile.bw=[]")},
  {id:'yearplan own',go:at(UNDO)}];
module.exports={SCREENS,FILL,UNDO,PLAN,L,at};
