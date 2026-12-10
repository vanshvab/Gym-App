const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const S=[
 ['1 Було і стало - Тренування','Тренування → Спорт · Зал','Усі блоки на місці; додано перемикач угорі та історію тренувань перед «Керуванням»',[['was-train','БУЛО · Тренування'],['now-gym','СТАЛО · Спорт · Зал']]],
 ['2 Було і стало - Їжа','Їжа → Їжа · Щоденник','Екран той самий, блок у блок; зверху зʼявився перемикач',[['was-food','БУЛО · Їжа'],['now-food','СТАЛО · Їжа · Щоденник']]],
 ['3 Було і стало - Стратегія','Стратегія → Їжа · Стратегія','Екран той самий; тепер це другий пункт перемикача в «Їжі»',[['was-strat','БУЛО · вкладка Стратегія'],['now-strat','СТАЛО · Їжа · Стратегія']]],
 ['4 Було і стало - Прогрес','Прогрес → Аналітика · Зал','Усі блоки на місці; графік «12 тижнів» переїхав сюди з «Більше»',[['was-prog','БУЛО · Прогрес'],['now-stats-gym','СТАЛО · Аналітика · Зал']]],
 ['5 Було і стало - Здоровя','Тіло + Активності → Здоровʼя','Блоки тіла й відновлення разом на першій вкладці; «Цей тиждень» і «Тріатлон» — в «Аналітика · Загальна»',[['was-body','БУЛО · Тіло'],['was-acts','БУЛО · Активності'],['now-health','СТАЛО · Здоровʼя']]],
 ['6 Було і стало - Інше','Більше → Інше','Графік — в «Аналітика · Зал», історія — у «Спорт · Зал», тіло — перша вкладка',[['was-me','БУЛО · Більше'],['now-more','СТАЛО · Інше'],['now-stats-all','КУДИ · Аналітика · Загальна']]],
];
(async()=>{
  const b=await chromium.launch();
  fs.mkdirSync(path.join(__dirname,'pairs'),{recursive:true});
  for(const [file,title,sub,shots] of S){
    const W=shots.length*390+(shots.length-1)*28+72;
    const pg=await b.newPage({viewport:{width:W,height:900},deviceScaleFactor:1.5});
    const img=n=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'full',n+'.png')).toString('base64');
    await pg.setContent('<body style="margin:0;background:#101012;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#f2f2f2"><div style="padding:30px 36px 36px"><div style="font-size:26px;font-weight:700;margin-bottom:6px">'+title+'</div><div style="font-size:15px;opacity:.65;margin-bottom:22px;max-width:'+(W-72)+'px">'+sub+'</div><div style="display:flex;gap:28px;align-items:flex-start">'+
      shots.map(s=>'<div style="width:390px;flex:none"><div style="font-size:15px;font-weight:700;letter-spacing:.02em;margin:0 0 10px 4px;color:'+(s[1].indexOf('БУЛО')===0?'#9a9aa2':'#7ee0a1')+'">'+s[1]+'</div><img src="'+img(s[0])+'" style="width:390px;border-radius:26px;border:1px solid #2c2c30;display:block"></div>').join('')+'</div></div></body>');
    await pg.waitForTimeout(400);
    const h=await pg.evaluate(()=>document.body.scrollHeight);
    await pg.setViewportSize({width:W,height:h});
    await pg.screenshot({path:path.join(__dirname,'pairs',file+'.png')});
    console.log(file,W,h,Math.round(fs.statSync(path.join(__dirname,'pairs',file+'.png')).size/1e5)/10+'MB');
    await pg.close();
  }
  await b.close();
})();
