/* The overlay's screens and states, shared by shoot2.js (screenshots) and lint.js (the app's lints). */
const A='*', M=['13:dark','se:light','pm:dark'];
const L=[
  // navigation and the three switches
  ['health',{tab:'health',full:1,group:'Здоровʼя',label:'Здоровʼя · з годинником',on:[A]}],
  ['rec-patterns',{tab:'health',nav:{screen:'pRecPat',params:{}},full:1,group:'Здоровʼя',label:'«Закономірності» цілком (тап по рядку)'}],
  ['rec-improve',{tab:'health',nav:{screen:'pRecHow',params:{}},full:1,group:'Здоровʼя',label:'«Як покращити» цілком (тап по рядку)'}],
  ['health-nowatch',{tab:'health',full:1,noWatch:1,group:'Здоровʼя',label:'Здоровʼя · без годинника'}],
  ['health-workout',{tab:'health',draft:1,group:'Здоровʼя',label:'Здоровʼя · іде тренування'}],
  ['sport-gym',{tab:'train',ps:{sport:'gym'},full:1,group:'Спорт',label:'Спорт · Зал (без змін + стрічка історії)',on:[A]}],
  ['sport-bike',{tab:'train',ps:{sport:'bike'},full:1,group:'Спорт',label:'Спорт · Вело · з планом',on:[A]}],
  ['sport-run-noplan',{tab:'train',ps:{sport:'run',noPlan:true},full:1,group:'Спорт',label:'Спорт · Біг · без плану'}],
  ['sport-swim',{tab:'train',ps:{sport:'swim'},full:1,group:'Спорт',label:'Спорт · Плавання · з планом'}],
  ['sport-swim-empty',{tab:'train',ps:{sport:'swim'},emptySport:1,full:1,group:'Спорт',label:'Спорт · Плавання · порожньо'}],
  ['sport-other',{tab:'train',ps:{sport:'other'},full:1,group:'Спорт',label:'Спорт · Інше'}],
  ['food-log',{tab:'food',ps:{food:'log'},group:'Їжа',label:'Їжа · Щоденник (без змін)',on:[A]}],
  ['food-strategy',{tab:'food',ps:{food:'strategy'},group:'Їжа',label:'Їжа · Стратегія (без змін)'}],
  ['food-recipes',{tab:'food',ps:{food:'recipes'},full:1,group:'Їжа',label:'Їжа · Рецепти · зі стравами'}],
  ['food-recipes-empty',{tab:'food',ps:{food:'recipes',noRecipes:true},group:'Їжа',label:'Їжа · Рецепти · порожньо'}],
  ['stats-all',{tab:'prog',ps:{stats:'all'},full:1,group:'Аналітика',label:'Аналітика · Загальна',on:[A]}],
  ['stats-gym',{tab:'prog',ps:{stats:'gym'},full:1,group:'Аналітика',label:'Аналітика · Зал (+ 12 тижнів)'}],
  ['stats-bike',{tab:'prog',ps:{stats:'bike'},full:1,group:'Аналітика',label:'Аналітика · Вело · з даними'}],
  ['stats-swim-few',{tab:'prog',ps:{stats:'swim',fewData:true},group:'Аналітика',label:'Аналітика · Плавання · мало даних'}],
  ['scope-equal',{tab:'prog',ps:{stats:'all',scopeStyle:'equal'},group:'Аналітика',label:'Q12 · для порівняння: рівні кнопки (обрізаються)',on:['se:light','se:dark']}],
  ['more',{tab:'me',full:1,group:'Інше',label:'Інше · після переїздів'}],
  // new endurance screens
  ['act-bike',{tab:'train',ps:{sport:'bike'},nav:{screen:'pAct',params:{id:'pa0'}},full:1,group:'Нові екрани',label:'Одне тренування · вело з потужністю',on:M}],
  ['act-run-nohr',{tab:'train',ps:{sport:'run'},nav:{screen:'pAct',params:{id:'pa8'}},full:1,group:'Нові екрани',label:'Одне тренування · біг без пульсу',on:['13:dark']}],
  ['act-swim',{tab:'train',ps:{sport:'swim'},nav:{screen:'pAct',params:{id:'pa2'}},full:1,group:'Нові екрани',label:'Одне тренування · басейн',on:['13:dark']}],
  ['act-new',{tab:'train',nav:{screen:'pActNew',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'Записати вручну (нічого не змінено — «Зберегти» немає)',on:M}],
  ['act-new-dirty',{tab:'train',nav:{screen:'pActNew',params:{sc:'bike'}},tap:'[onclick="pPick(this)"]:not(.on)',group:'Нові екрани',label:'Записати вручну — після зміни зʼявляється «Зберегти»',on:M}],
  ['hist',{tab:'train',nav:{screen:'pHist',params:{sc:'run'}},full:1,group:'Нові екрани',label:'Уся історія · фільтр підтипів',on:M}],
  ['plan',{tab:'train',nav:{screen:'pPlan',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'План і календар',on:M}],
  ['plan-edit',{tab:'train',nav:{screen:'pPlanEdit',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'Заплановане тренування',on:M}],
  ['zones',{tab:'train',nav:{screen:'pZones',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'Зони й пороги',on:M}],
  ['zone-test',{tab:'train',nav:{screen:'pZoneTest',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'Тест порогу',on:M}],
  ['records',{tab:'train',nav:{screen:'pRecords',params:{sc:'bike'}},full:1,group:'Нові екрани',label:'Рекорди · вело',on:M}],
  ['records-run',{tab:'train',nav:{screen:'pRecords',params:{sc:'run'}},full:1,group:'Нові екрани',label:'Рекорди · біг',on:['13:dark']}],
  ['events',{tab:'train',nav:{screen:'pEvents',params:{}},full:1,group:'Нові екрани',label:'Старти',on:M}],
  ['tri',{tab:'prog',nav:{screen:'pTri',params:{}},full:1,group:'Нові екрани',label:'Тріатлон-зведення',on:M}],
  // T06: was / now, same data
  ['imp1-was',{tab:'health',nav:{screen:'pImp',params:{b:'1',m:'was'}},full:1,group:'Було / стало',label:'§1 Рядки метрик · Було',on:['13:dark','se:light','13:light']}],
  ['imp1-now',{tab:'health',nav:{screen:'pImp',params:{b:'1',m:'now'}},full:1,group:'Було / стало',label:'§1 Рядки метрик · Стало',on:['13:dark','se:light','13:light']}],
  ['imp1-now-few',{tab:'health',fewWatch:1,fewFood:0,nav:{screen:'pImp',params:{b:'1',m:'now'}},full:1,group:'Було / стало',label:'§1 Рядки метрик · Стало · 5 днів годинника',on:['13:dark']}],
  ['imp2-was',{tab:'health',nav:{screen:'pImp',params:{b:'2',m:'was'}},full:1,group:'Було / стало',label:'§2 Закономірності · Було',on:['13:dark','se:light','13:light']}],
  ['imp2-now',{tab:'health',nav:{screen:'pImp',params:{b:'2',m:'now'}},full:1,group:'Було / стало',label:'§2 Закономірності · Стало',on:['13:dark','se:light','13:light']}],
  ['imp2-now-few',{tab:'health',fewWatch:1,fewFood:0,nav:{screen:'pImp',params:{b:'2',m:'now'}},full:1,group:'Було / стало',label:'§2 Закономірності · Стало · 5 днів годинника',on:['13:dark']}],
  ['imp3-was',{open:'details',tab:'health',nav:{screen:'pImp',params:{b:'3',m:'was'}},full:1,group:'Було / стало',label:'§3 Як покращити · Було',on:['13:dark','se:light','13:light']}],
  ['imp3-now',{open:'details',tab:'health',nav:{screen:'pImp',params:{b:'3',m:'now'}},full:1,group:'Було / стало',label:'§3 Як покращити · Стало',on:['13:dark','se:light','13:light']}],
  ['imp3-now-few',{tab:'health',fewWatch:1,fewFood:0,nav:{screen:'pImp',params:{b:'3',m:'now'}},full:1,group:'Було / стало',label:'§3 Як покращити · Стало · 5 днів годинника',on:['13:dark']}],
  ['imp4-was',{tab:'health',nav:{screen:'pImp',params:{b:'4',m:'was'}},full:1,group:'Було / стало',label:'§4 Цей тиждень · Було',on:['13:dark','se:light','13:light']}],
  ['imp4-now',{tab:'health',nav:{screen:'pImp',params:{b:'4',m:'now'}},full:1,group:'Було / стало',label:'§4 Цей тиждень · Стало',on:['13:dark','se:light','13:light']}],
  ['imp5-was',{tab:'health',nav:{screen:'pImp',params:{b:'5',m:'was'}},full:1,group:'Було / стало',label:'§5 Історія активностей · Було',on:['13:dark','se:light','13:light']}],
  ['imp5-now',{tab:'health',nav:{screen:'pImp',params:{b:'5',m:'now'}},full:1,group:'Було / стало',label:'§5 Історія активностей · Стало',on:['13:dark','se:light','13:light']}],
  ['imp6-was',{tab:'health',nav:{screen:'pImp',params:{b:'6',m:'was'}},full:1,group:'Було / стало',label:'§6 Тиждень харчування · Було',on:['13:dark','se:light','13:light']}],
  ['imp6-now',{tab:'health',nav:{screen:'pImp',params:{b:'6',m:'now'}},full:1,group:'Було / стало',label:'§6 Тиждень харчування · Стало',on:['13:dark','se:light','13:light']}],
  ['imp7-was',{tab:'health',nav:{screen:'pImp',params:{b:'7',m:'was'}},full:1,group:'Було / стало',label:'§7 Аналітика їжі · Було',on:['13:dark','se:light','13:light']}],
  ['imp7-now',{tab:'health',nav:{screen:'pImp',params:{b:'7',m:'now'}},full:1,group:'Було / стало',label:'§7 Аналітика їжі · Стало',on:['13:dark','se:light','13:light']}],
  ['imp7-now-few',{tab:'health',noWatch:0,fewFood:1,nav:{screen:'pImp',params:{b:'7',m:'now'}},full:1,group:'Було / стало',label:'§7 Аналітика їжі · Стало · мало даних',on:['13:dark']}],
  ['gear',{tab:'train',nav:{screen:'pGear',params:{}},group:'Нові екрани',label:'Обладнання (етап 7)',on:['13:dark']}],
];
L.SETUP=function(o){
  ST.settings.theme=o.theme;applyTheme();
  ST.daily=o.noWatch?{}:window.__daily;if(o.fewWatch){const k=Object.keys(window.__daily).sort().slice(-5),f={};k.forEach(d=>f[d]=window.__daily[d]);ST.daily=f} ST.activities=window.__acts.slice();
  window.__flog=window.__flog||ST.food.log.slice();if(o.fewFood){const ds=[...new Set(window.__flog.map(f=>f.date))].sort().slice(-3);ST.food.log=window.__flog.filter(f=>ds.indexOf(f.date)>=0)}else ST.food.log=window.__flog.slice();
  if(o.emptySport)ST.activities=ST.activities.filter(a=>['swim'].indexOf(a.type)<0);
  if(o.draft){if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.started=Date.now()-24*60000}}else ST.draft=null;
  window.PS=Object.assign({sport:'gym',food:'log',stats:'all',noPlan:false,noRecipes:false,fewData:false,empty:false,scopeStyle:'fit'},o.ps||{});
  NAV=o.nav?[o.nav]:[];TAB=o.tab;render();if(o.open){const d=document.querySelector(o.open);if(d)d.open=true}if(o.tap){const t=document.querySelector(o.tap);if(t)t.click()}window.scrollTo(0,0);
};
module.exports=L;
