/* Demonstration data for the concept screenshots: the fixture lifter has sessions and weigh-ins only. */
module.exports=`
(function(){
  const T=today();
  ST.profile.sex='m';ST.profile.height=182;
  for(let i=27;i>=0;i--){try{addBW(Math.round((85.6-(27-i)*0.05+((i*7)%5-2)*0.08)*10)/10,addDays(T,-i))}catch(e){}}
  const M=[[480,'Сніданок','Вівсянка з молоком і бананом',420,{kcal:118,p:4.6,c:19,f:2.6}],[485,'Сніданок','Яйця варені',110,{kcal:155,p:13,c:1.1,f:11}],
    [780,'Обід','Куряче філе',220,{kcal:165,p:31,c:0,f:3.6}],[782,'Обід','Рис відварний',260,{kcal:130,p:2.7,c:28,f:0.3}],[784,'Обід','Салат з олією',180,{kcal:74,p:1.2,c:5,f:5.5}],
    [960,'Перекус','Грецький йогурт',250,{kcal:73,p:9.5,c:3.8,f:2}],[962,'Перекус','Банан',120,{kcal:89,p:1.1,c:23,f:0.3}],
    [1170,'Вечеря','Лосось запечений',170,{kcal:206,p:22,c:0,f:13}],[1172,'Вечеря','Картопля запечена',300,{kcal:93,p:2.5,c:21,f:0.1}],[1174,'Вечеря','Сир кисломолочний 5%',200,{kcal:121,p:17,c:1.8,f:5}]];
  for(let i=16;i>=0;i--){const d=addDays(T,-i);
    M.forEach(function(m,k){ if(i===0&&m[0]>840)return; const g=Math.round(m[3]*(1+(((i*3+k)%5)-2)*0.04)/5)*5;
      try{addFood({date:d,t:m[0],meal:m[1],name:m[2],g:g,per:m[4]})}catch(e){}})}
  try{startPhase({kind:'cut',weeks:12,start:addDays(T,-21)})}catch(e){}
  try{for(let i=0;i<5;i++)addWater(300,T)}catch(e){}
  try{addMeasure({date:addDays(T,-28),neck:39.5,chest:106,waist:88.5,hips:99,bicepL:38,bicepR:38.5,thighL:60,thighR:60.5,calfL:39,calfR:39});
      addMeasure({date:addDays(T,-14),neck:39.4,chest:106,waist:87.6,hips:98.6,bicepL:38.1,bicepR:38.6,thighL:60,thighR:60.4,calfL:39,calfR:39});
      addMeasure({date:T,neck:39.2,chest:106.2,waist:86.8,hips:98.2,bicepL:38.3,bicepR:38.7,thighL:60.2,thighR:60.5,calfL:39,calfR:39.1})}catch(e){}
  ST.daily=ST.daily||{};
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
