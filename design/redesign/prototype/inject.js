/* Throwaway prototype of the redesigned shell, injected into the running app.
   Nothing here is app code: it composes the app's own block functions in new places. */
window.PS={sport:'gym',food:'log',stats:'all'};
function pScope(key,items){
  return'<div class="seg pscope" role="tablist">'+items.map(function(it){
    return'<button aria-pressed="'+(PS[key]===it[0])+'" onclick="PS.'+key+'=\''+it[0]+'\';render();window.scrollTo(0,0)">'+esc(it[1])+'</button>'}).join('')+'</div>';
}
renderTabs=function(){
  const t=[['health','Здоровʼя','heart'],['train','Спорт','train'],['food','Їжа','food'],['prog','Аналітика','prog'],['me','Інше','more']];
  $('#tabbar').innerHTML=t.map(function(x){return'<button class="ptab" onclick="setTab(\''+x[0]+'\')" aria-label="'+x[1]+'" '+(TAB===x[0]?'aria-current="page"':'')+'>'+icon(x[2],24,0,TAB===x[0])+'<span class="ptl">'+x[1]+'</span></button>'}).join('');
};
function pToday(){
  const d=document.createElement('div');const was=TAB;TAB='train';d.innerHTML=viewTrain();TAB=was;
  const h=d.querySelector('.hero h3'), s=d.querySelector('.hero .tiny.dim');
  const rows=[];
  if(h)rows.push(uiRow({pic:uiPic('train'),raw:true,label:esc(h.textContent),sub:esc(s?s.textContent.split(' · ').slice(0,2).join(' · ')+' · за планом':'За планом'),value:'Почати',onclick:"setTab('train')",chev:true}));
  rows.push(uiRow({pic:uiPic('food'),raw:true,label:'Їжа',sub:'Лишилось 1 240 ккал · білка 86 г',onclick:"setTab('food')",chev:true}));
  rows.push(uiRow({pic:uiPic('prog'),raw:true,label:'Вага',sub:'Сьогодні ще не записана',value:'Записати',onclick:"",chev:true}));
  return'<div class="sectitle">Сьогодні</div>'+uiList(rows);
}
function pHealth(){
  const tmp=document.createElement('div');tmp.innerHTML=viewBody();const due=tmp.querySelector('.bdue');
  return uiTitle('Здоровʼя')+pToday()+(due?'<div class="bodyscr">'+due.outerHTML+'</div>':'')+
    '<div id="prec">'+recoverySection()+'</div>'+
    '<div class="bodyscr">'+bodyWeight()+bodyTape()+bodyFat()+bodyPhotos()+bodyRemind()+'</div>';
}
const PSPORT={bike:{n:'Вело',types:['bike','spin'],plan:'Темпова поїздка',pl:'1 год 15 хв · зона 3 · за планом',w:[['Тренувань','3',''],['Час','4,6','год'],['Дистанція','118','км'],['Набір','1 240','м']]},
  run:{n:'Біг',types:['run','treadmill'],plan:'Легкий біг',pl:'45 хв · зона 2 · за планом',w:[['Тренувань','3',''],['Час','2,4','год'],['Дистанція','26,5','км'],['Набір','310','м']]},
  swim:{n:'Плавання',types:['swim'],plan:'Техніка й витривалість',pl:'2 000 м · басейн 25 м · за планом',w:[['Тренувань','2',''],['Час','1,5','год'],['Дистанція','4 100','м']]},
  other:{n:'Інше',types:['hike','walk','ski','snowboard','other'],plan:'',pl:'',w:[['Активностей','2',''],['Час','3,2','год'],['Дистанція','14','км']]}};
function pEndur(sc){
  const S=PSPORT[sc], list=acts().filter(function(a){return S.types.indexOf(a.type)>=0});
  const dn=['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
  const wk={bike:[['Відновлення','40 хв · зона 1','Готово','done'],null,['Інтервали 5×5','1 год · зона 4','Готово','done'],null,null,[S.plan,'1 год 15 хв · зона 3','Сьогодні','next'],['Довга','3 год · зона 2','Заплановано','']],
    run:[null,['Інтервали 6×800','50 хв · зона 4','Готово','done'],null,['Темповий','40 хв · зона 3','Пропущено','miss'],null,[S.plan,'45 хв · зона 2','Сьогодні','next'],['Довгий','1 год 40 хв · зона 2','Заплановано','']],
    swim:[['Техніка','1 800 м','Готово','done'],null,null,['Пороговий темп','2 400 м','Готово','done'],null,[S.plan,'2 000 м','Сьогодні','next'],null]}[sc];
  let h='';
  if(sc!=='other')h+='<div class="hero"><div class="tiny dim">Сьогодні · субота · 5 грудня</div><h3 style="margin:4px 0 0;font-size:28px">'+S.plan+'</h3>'+
    '<div class="tiny muted" style="margin-top:5px">'+S.pl+'</div>'+
    '<button class="btn block primary" style="margin-top:14px">Записати вручну</button><button class="btn block ghost" style="margin-top:8px">Перенести</button></div>';
  else h+='<div class="hero"><h3 style="margin:0;font-size:22px">Записати активність</h3><div class="tiny muted" style="margin-top:5px">Лижі, хайк, ходьба, йога та все інше — з годинника, з файла або вручну.</div><button class="btn block primary" style="margin-top:14px">Записати</button></div>';
  if(sc!=='other'){
    h+='<div style="margin-top:12px">'+uiList([uiRow({pic:uiPic('meso'),raw:true,label:'До старту 7 тижнів',sub:'Voss Triathlon · олімпійська · 24 січня',chev:true,onclick:''})])+'</div>';
    h+='<div style="margin-top:12px">'+uiTiles([{label:'Навантаження тижня',value:'312',sub:'+8% до минулого'},{label:'Форма',value:'−6',sub:'робочий стан'}])+'</div>';
    h+='<div class="sechead"><div class="sectitle">Тиждень</div></div><div class="stack">'+wk.map(function(d,i){
      if(!d)return'<button class="daycard"><span class="idx">'+dn[i]+'</span><span class="grow"><span class="nm" style="opacity:.45">Відпочинок</span></span></button>';
      return'<button class="daycard '+(d[3]==='done'?'done':'')+(d[3]==='next'?' next':'')+'"><span class="idx">'+dn[i]+'</span><span class="grow"><span class="nm">'+d[0]+'</span><div class="tiny muted">'+d[1]+'</div></span><span class="pill'+(d[3]==='miss'?' warn':'')+'">'+d[2]+'</span></button>'}).join('')+'</div>';
  }
  h+='<div class="sectitle">Цей тиждень</div><div class="card actgrid">'+S.w.map(function(c){return'<div><span class="tiny dim">'+c[0]+'</span><b class="num">'+c[1]+(c[2]?'<i>'+c[2]+'</i>':'')+'</b></div>'}).join('')+'</div>';
  h+='<div class="sectitle">Останні тренування</div><div class="card actlist">'+list.slice(0,5).map(actRowHtml).join('')+'</div>'+
    '<button class="btn block ghost" style="margin-top:8px">Уся історія · '+list.length+'</button>';
  const man=sc==='other'?[['heart','Активності','Усі види разом'],['download','Garmin Connect','Підключено · Forerunner 965']]:
    [['meso','План і календар','3 тренування цього тижня'],['prog','Зони й пороги',sc==='bike'?'Порогова потужність 245 Вт':sc==='run'?'Пороговий темп 4:35 /км':'Пороговий темп 1:42 /100 м'],['barbell','Рекорди',sc==='bike'?'20 хв · 262 Вт':sc==='run'?'10 км · 44:12':'400 м · 6:31'],['heart','Старти','Найближчий — 24 січня'],['download','Garmin Connect','Підключено · Forerunner 965']];
  h+='<div class="sectitle">Керування</div>'+uiList(man.map(function(m){return uiRow({pic:uiPic(m[0]),raw:true,label:m[1],sub:m[2],chev:true,onclick:''})}));
  return h;
}
function pLoadCard(title){
  const c=function(l,v,u){return'<div><span class="tiny dim">'+l+'</span><b class="num">'+v+(u?'<i>'+u+'</i>':'')+'</b></div>'};
  return'<div class="sectitle">'+title+'</div><div class="card actgrid">'+c('Фітнес','64','')+c('Втома','70','')+c('Форма','−6','')+'</div>'+
    '<div class="card" style="margin-top:12px"><div class="row wrap tiny" style="margin-bottom:8px"><button class="pill acc">6 тижнів</button><button class="pill">3 місяці</button><button class="pill">Рік</button></div>'+
    '<div class="tiny dim" style="margin:6px 0 4px">Навантаження по тижнях</div>'+barChart([[ '27 жовт.',260],['03 лист.',305],['10 лист.',220],['17 лист.',350],['24 лист.',415],['01 груд.',312]].map(function(x){return{l:x[0],v:x[1]}}))+
    '<p class="tiny muted" style="margin:10px 0 0">Робочий стан: втома трохи вища за фітнес — так і має бути в тиждень, коли ти навантажуєшся. Нижче −20 — час на легший тиждень.</p></div>';
}
function pAll(){
  return weeklyOpenRow()+actWeekCard()+pLoadCard('Навантаження і форма')+triCard();
}
function pStats(sc){
  const S=PSPORT[sc];
  return weeklyOpenRow()+'<div class="row wrap tiny" style="margin:12px 0 8px"><button class="pill acc">6 тижнів</button><button class="pill">3 місяці</button><button class="pill">Рік</button></div>'+
    uiTiles([{label:'Тренувань',value:'17',sub:'+3 до попередніх 6 тиж'},{label:'Час',value:'26,4 год',sub:'+12%'},{label:'Дистанція',value:sc==='swim'?'24,6 км':sc==='run'?'148 км':'684 км',sub:'+9%'},{label:'Набір висоти',value:sc==='swim'?'—':'7 320 м',sub:''}].filter(function(x){return x.value!=='—'}))+
    '<div class="sectitle">Обсяг по тижнях</div><div class="card">'+barChart([[ '27 жовт.',92],['03 лист.',110],['10 лист.',84],['17 лист.',126],['24 лист.',118],['01 груд.',131]].map(function(x){const v=x[1];return{l:x[0],v:sc==='run'?Math.round(v/4.4):sc==='swim'?Math.round(v/27*10)/10:v}}))+'</div>'+
    pLoadCard('Навантаження і форма · '+S.n.toLowerCase());
}
function pRecipes(){
  const R=[['Курка з рисом і овочами','4 порції · порція 380 г','486 ккал · Б 42 · Ж 11 · В 52'],['Вівсянка з бананом і горіхами','1 порція · 420 г','512 ккал · Б 19 · Ж 17 · В 68'],
    ['Лосось із картоплею','2 порції · порція 410 г','534 ккал · Б 36 · Ж 22 · В 44'],['Сирники запечені','6 порцій · порція 150 г','238 ккал · Б 24 · Ж 7 · В 18'],['Борщ','8 порцій · порція 350 г','196 ккал · Б 11 · Ж 8 · В 19']];
  return uiTitle('Рецепти',{sub:'Твої страви: склад, порції, калорії та макроси на порцію'})+
    '<button class="btn block primary" style="margin-top:4px" onclick="">+ Новий рецепт</button>'+
    '<div class="sectitle">Мої страви</div>'+uiList(R.map(function(r){return uiRow({pic:uiPic('food'),raw:true,label:r[0],sub:r[2]+'<br>'+r[1],value:'Додати',chev:true,onclick:''})}))+
    '<p class="tiny muted" style="margin-top:12px">Тап по страві — порція і запис у щоденник. Страви також знаходяться в пошуку їжі.</p>';
}
const _vf=viewFor;
viewFor=function(cur){
  if(cur)return _vf(cur);
  const sport=[['gym','Зал'],['bike','Вело'],['run','Біг'],['swim','Плавання'],['other','Інше']];
  if(TAB==='health')return pHealth();
  if(TAB==='train')return pScope('sport',sport)+(PS.sport==='gym'?_vf(null):pEndur(PS.sport));
  if(TAB==='food')return pScope('food',[['log','Щоденник'],['strategy','Стратегія'],['recipes','Рецепти']])+(PS.food==='log'?viewFood():PS.food==='strategy'?viewStrategy():pRecipes());
  if(TAB==='prog')return pScope('stats',[['all','Загальна']].concat(sport))+(PS.stats==='gym'?viewProg():PS.stats==='all'?pAll():pStats(PS.stats));
  return _vf(null);
};
/* After a draw: the moves that need the DOM (taking a block out of one screen, putting it in another). */
window.pAfter=function(){
  const bar=document.querySelector('header.appbar');
  if(bar)bar.style.display=(TAB==='train'&&PS.sport==='gym'&&!NAV.length)?'':'none';
  const v=document.getElementById('view');
  if(!NAV.length&&TAB==='train'&&PS.sport==='gym'){
    const man=v.querySelector('#trainmanage');
    if(man&&!v.querySelector('#hstrip')){const was=TAB;TAB='me';const d=document.createElement('div');d.innerHTML=viewMe();TAB=was;
      const sh=d.querySelector('.sechead'),hs=d.querySelector('#hstrip');if(sh&&hs){man.insertAdjacentElement('beforebegin',sh);man.insertAdjacentElement('beforebegin',hs)}}
    const sc=v.querySelector('.pscope');if(sc&&bar&&bar.style.display!=='none'){/* stays under the app bar */}
  }
  if(!NAV.length&&TAB==='me'){['.mechart','#hstrip'].forEach(function(s){const e=v.querySelector(s);if(e){if(s==='#hstrip'&&e.previousElementSibling&&e.previousElementSibling.classList.contains('sechead'))e.previousElementSibling.remove();e.remove()}});
    v.querySelectorAll('.metiles > *').forEach(function(b){if(/Тіло|Вправи/.test(b.textContent))b.remove()})}
  if(!NAV.length&&TAB==='prog'&&PS.stats==='gym'){
    const tr2=v.querySelector('#progtrend');
    if(tr2&&!v.querySelector('.mechart')){const was=TAB;TAB='me';const d=document.createElement('div');d.innerHTML=viewMe();TAB=was;const mc=d.querySelector('.mechart');
      if(mc){mc.querySelectorAll('button').forEach(function(b){if(/Вага/.test(b.textContent))b.remove()});
        const st=document.createElement('div');st.className='sectitle';st.textContent='12 тижнів';tr2.insertAdjacentElement('afterend',mc);tr2.insertAdjacentElement('afterend',st)}}
  }
  if(!NAV.length&&TAB==='health'){
    const rec=v.querySelector('#prec');
    if(rec){const rows=[];let first=null;
      [['Закономірності','3 закономірності за 30 днів','prog'],['Як покращити','Найслабше зараз — сон','heart']].forEach(function(p){
        const t=[...rec.querySelectorAll('.sectitle')].find(function(e){return e.textContent.trim().indexOf(p[0])===0});if(!t)return;
        let n=t.nextElementSibling;while(n&&!n.classList.contains('sectitle')){const x=n.nextElementSibling;n.remove();n=x}
        rows.push(uiRow({pic:uiPic(p[2]),raw:true,label:p[0],sub:p[1],chev:true,onclick:''}));
        if(!first)first=t;else t.remove()});
      if(first){const w=document.createElement('div');w.style.marginTop='12px';w.innerHTML=uiList(rows);first.replaceWith(w)}}
  }
};
