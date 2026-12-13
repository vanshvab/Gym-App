/* The tile grid demo (test/tile-grid.test.js): built only from the lifter fixture's real records — the weight and its pace (weightPace), workouts per day this week — plus one tile in each state. Titles are test text, not app strings. */
window.tileDemo=function(states){
  const L=(e,u)=>LANGUAGE()==='uk'?u:e;
  const bw=(ST.profile.bw||[]).filter(b=>+b.kg>0).slice().sort((a,b)=>a.date<b.date?1:-1);
  const p=weightPace(today());
  const ws=weekStart(today()), days=[0,1,2,3,4,5,6].map(i=>addDays(ws,i));
  const per=days.map(d=>d>today()?null:ST.sessions.filter(s=>s.date===d).length);
  const n=ST.sessions.filter(s=>s.date>=ws&&s.date<=today()).length;
  return uiTileGrid([
    {id:'weight',title:L('Weight','Вага'),value:bw.length?+bw[0].kg:null,digits:1,unit:'kg',
      delta:p?{n:p.perWeek,digits:2,unit:'kg',of:L('a week','на тиждень')}:null,why:L('No weigh-ins yet · log one','Зважувань ще немає · додай'),
      viz:{spark:bw.slice(0,14).reverse().map(b=>+b.kg)},go:"window.__went='weight'"},
    {id:'workouts',title:L('Workouts','Тренування'),value:n,unit:'',sub:L('this week','цього тижня'),viz:{bars:per,hi:days.indexOf(today())},go:"window.__went='workouts'"},
    {id:'water',title:L('Water','Вода'),value:null,viz:{bars:per,hi:days.indexOf(today())},why:L('Nothing logged today · tap to add','Сьогодні нічого · торкнись, щоб додати'),go:"window.__went='water'"},
    {id:'load',title:L('Steps','Кроки'),state:states&&states.load||'loading'},
    {id:'err',title:L('Sleep','Сон'),state:'error',go:"window.__went='err'"},
    {id:'tall',title:L('Weight','Вага'),value:bw.length?+bw[0].kg:null,digits:1,unit:'kg',span:'t',delta:p?{n:p.perWeek,digits:2,unit:'kg',of:L('a week','на тиждень')}:null,
      viz:{spark:bw.slice(0,28).reverse().map(b=>+b.kg)},go:"window.__went='tall'"},
    {id:'wide',title:L('Workouts','Тренування'),value:n,sub:L('this week','цього тижня'),span:'w',viz:{bars:per,hi:days.indexOf(today())},go:"window.__went='wide'"}
  ],'demo');
};
