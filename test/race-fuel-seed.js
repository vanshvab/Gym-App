/* A runner of 100 km for the food of a start (ui/screen-racefuel.js), for the sweeps (layout-lint, a11y-lint,
   reads-dont-write) and the pictures. Not a test. The race stands 20 weeks after today in the calendar, 14 h, 06:00 start;
   gels of 25 g and bars of 40 g, stations at 25, 50 and 75 km. RFL_UNDO takes it all back, the calendar entry switched
   off the way the app does it (an entry is never removed), so no other screen sees it. */
const KEEP="if(!window.__rfl)window.__rfl=JSON.stringify({c:ST.cal||{},r:ST.food.race||null});";
const RACE="ST.cal=Object.assign({},ST.cal,{rfl:{id:'rfl',at:stampAt(),off:false,date:addDays(today(),140),t:null,sport:'run',sub:'',src:'free',kind:'race',dur:null,dist:100,zone:null,"+
  "name:LANGUAGE()==='en'?'Ultra 100 km':'Ультра 100 км',stw:'',steps:null,meso:null,note:'',ser:'',skip:false,fact:null,by:null,prep:null}});";
const OFF="ST.food.race={at:stampAt(),on:false,cal:'rfl',dur:null,t:null,gph:null,ml:null,gut:false,pre:null,kit:[],stops:[],wrote:''};";
const ON="ST.food.race={at:stampAt(),on:true,cal:'rfl',dur:840,t:360,gph:null,ml:null,gut:false,pre:null,trouble:true,remind:true,"+
  "kit:[{n:LANGUAGE()==='en'?'Gel':'Гель',c:25},{n:LANGUAGE()==='en'?'Bar':'Батончик',c:40}],stops:[{km:25,n:''},{km:50,n:''},{km:75,n:''}],wrote:''};";
const RFL_UNDO="if(window.__rfl){const o=JSON.parse(window.__rfl);delete window.__rfl;ST.cal=o.c;if(ST.cal.rfl)ST.cal.rfl.off=true;ST.food.race=o.r?o.r:Object.assign({},ST.food.race||{},{on:false,at:stampAt()});}";
const AT="TAB='food';NAV=[{screen:'racefuel',params:{}}];";
/* the last one takes everything back and shows the screen as the fixture has it: no race in the calendar */
const SCREENS=[
  {id:'racefuel off',go:RFL_UNDO+KEEP+RACE+OFF+AT},
  {id:'racefuel plan',go:RFL_UNDO+KEEP+RACE+ON+AT},
  {id:'racefuel none',go:RFL_UNDO+AT}];
module.exports={SCREENS,KEEP,RACE,OFF,ON,RFL_UNDO,AT};
