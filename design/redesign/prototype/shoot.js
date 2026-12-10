const {boot}=require(require('path').join(__dirname,'..','..','..','test','probe.js'));
const path=require('path'),fs=require('fs');
const SEED=`
(function(){
  const T='2026-12-05';ST.daily=ST.daily||{};
  for(let i=0;i<34;i++){const d=addDays(T,-i),w=(i*7)%5;
    const deep=70+((i*13)%25),rem=85+((i*11)%30),light=230+((i*17)%60);
    ST.daily[d]={steps:6200+((i*977)%5200),rhr:49+((i*3)%5),stress:24+((i*7)%16),bb:{hi:78+((i*5)%18),lo:18+((i*3)%14),wake:70+((i*5)%22)},
      sleep:{deep:deep,rem:rem,light:light,awake:18+w*4,total:deep+rem+light,score:68+((i*9)%22)},hrv:58+((i*5)%14),ready:55+((i*11)%35)};}
  ST.daily[T].sleep={deep:52,rem:70,light:238,awake:41,total:360,score:61};ST.daily[T].hrv=51;ST.daily[T].rhr=54;
  const A=[['bike',0,'Road Cycling','road_biking',95,42.6,520,138,163,212],['run',1,'Trail Run','trail_running',58,9.8,240,149,171,0],['swim',2,'Pool Swim','lap_swimming',44,2.0,0,131,152,0],
    ['spin',3,'Indoor Cycling','indoor_cycling',60,31.0,0,141,166,198],['run',5,'Running','running',41,8.2,60,152,174,0],['bike',6,'Gravel Ride','gravel_cycling',132,54.3,810,134,161,187],
    ['swim',8,'Open Water','open_water_swimming',38,1.9,0,136,150,0],['hike',9,'Hiking','hiking',185,11.4,640,112,148,0],['run',10,'Treadmill','treadmill_running',35,6.5,0,147,168,0],
    ['bike',12,'Road Cycling','road_biking',88,39.1,430,136,160,205],['ski',13,'Backcountry Ski','backcountry_skiing',160,9.2,720,121,155,0],['swim',15,'Pool Swim','lap_swimming',50,2.4,0,133,151,0],
    ['run',16,'Running','running',64,12.6,110,150,172,0],['bike',19,'Virtual Ride','virtual_ride',70,36.4,380,143,168,221],['run',22,'Running','running',47,9.1,70,151,173,0],['swim',24,'Pool Swim','lap_swimming',42,2.0,0,130,149,0]];
  ST.activities=A.map(function(a,i){return{id:'pa'+i,type:a[0],date:addDays(T,-a[1]),t:'07:10',name:a[2],gtype:a[3],dur:a[4],dist:a[5],elev:a[6],hr:a[7],hrMax:a[8],pw:a[9]||undefined,source:'garmin',dev:'Forerunner 965',ext:'garmin:'+i,
    zones:[a[4]*8,a[4]*22,a[4]*18,a[4]*9,a[4]*3]}});
})();`;
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',state:SEED,clock:'2026-12-05T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  const pg=P.page;
  await pg.addScriptTag({path:path.join(__dirname,'inject.js')});
  await pg.addStyleTag({content:`
    nav.tabbar .ptab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
    nav.tabbar .ptl{font-size:10px;line-height:1;opacity:.55;letter-spacing:.01em}
    nav.tabbar .ptab[aria-current] .ptl{opacity:1}
    .pscope{display:flex;overflow-x:auto;scrollbar-width:none;margin:6px 0 14px}
    .pscope::-webkit-scrollbar{display:none}
    .pscope button{flex:1 0 auto;padding:0 13px;white-space:nowrap}
    nav.tabbar{background:var(--bg) !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}
    #prec + .bodyscr{margin-top:8px}
  `});
  const shot=async(name,o)=>{
    await pg.evaluate(function(o){
      ST.settings.theme=o.theme||'dark';applyTheme();
      NAV=[];TAB=o.tab;Object.assign(PS,o.ps||{});render();pAfter();
      if(o.to){const e=document.querySelector(o.to);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-(o.off||90))}else window.scrollTo(0,o.y||0);
    },o);
    await pg.waitForTimeout(350);
    await pg.screenshot({path:path.join(__dirname,'out',name+'.png')});
    console.log('shot',name);
  };
  fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});
  const only=process.argv[2];
  const L=[
    ['01-health-top',{tab:'health'}],
    ['02-health-recovery',{tab:'health',to:'#prec',off:70}],
    ['03-health-body',{tab:'health',to:'.bodyscr:last-of-type',off:70}],
    ['04-sport-gym',{tab:'train',ps:{sport:'gym'}}],
    ['05-sport-gym-history',{tab:'train',ps:{sport:'gym'},to:'#hstrip',off:330}],
    ['06-sport-bike',{tab:'train',ps:{sport:'bike'}}],
    ['07-sport-bike-week',{tab:'train',ps:{sport:'bike'},y:560}],
    ['08-sport-bike-history',{tab:'train',ps:{sport:'bike'},y:1250}],
    ['09-sport-run',{tab:'train',ps:{sport:'run'}}],
    ['10-sport-swim',{tab:'train',ps:{sport:'swim'},y:520}],
    ['11-sport-other',{tab:'train',ps:{sport:'other'}}],
    ['12-food-log',{tab:'food',ps:{food:'log'}}],
    ['13-food-strategy',{tab:'food',ps:{food:'strategy'}}],
    ['14-stats-all',{tab:'prog',ps:{stats:'all'}}],
    ['15-stats-all-load',{tab:'prog',ps:{stats:'all'},y:420}],
    ['16-stats-gym',{tab:'prog',ps:{stats:'gym'}}],
    ['17-stats-gym-12w',{tab:'prog',ps:{stats:'gym'},to:'.mechart',off:330}],
    ['18-stats-bike',{tab:'prog',ps:{stats:'bike'}}],
    ['19-more',{tab:'me'}],
    ['20-health-light',{tab:'health',theme:'light'}],
    ['21-sport-bike-light',{tab:'train',ps:{sport:'bike'},theme:'light'}],
  ];
  for(const [n,o] of L){ if(only&&n.indexOf(only)<0)continue; try{await shot(n,o)}catch(e){console.log('FAIL',n,String(e.message).slice(0,300))} }
  console.log('page errors:',P.errors.slice(0,5));
  await P.close();
})().catch(e=>{console.error(e);process.exit(1)});
