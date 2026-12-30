/* A bodybuilding show for the stage screen (ui/screen-stage.js), for the sweeps (layout-lint, a11y-lint,
   reads-dont-write) and the pictures. Not a test. The show stands N days after today in the calendar (sport gym, kind
   race); STG_UNDO takes it all back, the calendar entry switched off the way the app does it, so no other screen sees it. */
const KEEP="if(!window.__stg)window.__stg=JSON.stringify({c:ST.cal||{},s:ST.food.stage||null});";
const SHOW=n=>"ST.cal=Object.assign({},ST.cal,{stg:{id:'stg',at:stampAt(),off:false,date:addDays(today(),"+n+"),t:null,sport:'gym',sub:'',src:'free',kind:'race',dur:null,dist:null,zone:null,"+
  "name:LANGUAGE()==='en'?'Nordic Classic':'Кубок Півночі',stw:'',steps:null,meso:null,note:'',ser:'',skip:false,fact:null,by:null,prep:null}});";
const REC=(on,load,tried)=>"ST.food.stage={at:stampAt(),on:"+on+",cal:'stg',weeks:null,load:"+load+",gkg:null,tried:"+tried+"};";
const STG_UNDO="if(window.__stg){const o=JSON.parse(window.__stg);delete window.__stg;ST.cal=o.c;if(ST.cal.stg)ST.cal.stg.off=true;ST.food.stage=o.s?o.s:Object.assign({},ST.food.stage||{},{on:false,at:stampAt()});}";
const AT="TAB='food';NAV=[{screen:'stage',params:{}}];";
/* the last one takes everything back and shows the screen as the fixture has it: no show in the calendar */
const SCREENS=[
  {id:'stage off',go:STG_UNDO+KEEP+SHOW(70)+REC(false,false,0)+AT},
  {id:'stage prep',go:STG_UNDO+KEEP+SHOW(70)+REC(true,true,0)+AT},
  {id:'stage peak',go:STG_UNDO+KEEP+SHOW(3)+REC(true,true,7)+AT},
  {id:'stage back',go:STG_UNDO+KEEP+SHOW(-5)+REC(true,false,0)+AT},
  {id:'stage none',go:STG_UNDO+AT}];
module.exports={SCREENS,KEEP,SHOW,REC,STG_UNDO,AT};
