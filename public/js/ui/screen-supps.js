/* OVERHUMAN — supplements on the food screen
   One card: today's stack in time order, a tap to tick each one. Choosing,
   timing and patterns live in sheets behind it, so the card stays a list of
   what to take today and nothing else.                                     */

function suppCard(){
  const mine=suppMine();
  if(!mine.length)
    return'<div class="sectitle">'+esc(tr('Добавки'))+'</div><button class="card spempty" onclick="suppPick()">'+
      '<span class="metic">'+icon('drop',20)+'</span><span class="grow"><b class="sm">'+esc(tr('Креатин, вітамін D, магній…'))+'</b>'+
      '<span class="tiny dim">'+esc(tr('Обери, що приймаєш — підкажу ідеальний час і нагадаю'))+'</span></span><i>›</i></button>';
  /* The screen's open day (screen-food.js): yesterday's ticks go on
     yesterday. A day ahead shows its plan, with nothing to tick yet. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), isNow=d===today();
  const list=suppToday(d), done=list.filter(x=>suppTaken(x.id,d)===true).length, now=new Date().getHours()*60+new Date().getMinutes();
  /* "1 / 3" is a tally of the ticks. A past day with nothing ticked at all
     has no tally: nobody wrote it down, and "0 / 3" would read as three
     skipped. Today and a day ahead show the count as it stands. */
  const marked=list.some(x=>suppTaken(x.id,d)!=null);
  const tally=!list.length?'':(d<today()&&!marked?esc(t('food.suppUnmarked')):done+' / '+list.length);
  let h='<div class="sectitle">'+esc(tr('Добавки'))+(tally?' <span class="sxready">'+tally+'</span>':'')+'</div><div class="card spcard">';
  if(!list.length)h+='<p class="tiny dim" style="margin:0">'+esc(isNow?tr('Сьогодні нічого — лише дні тренувань.'):t('food.suppNoneDay'))+'</p>';
  list.forEach(function(x){
    const def=suppDef(x.id), tk=suppTaken(x.id,d), late=isNow&&tk==null&&hm(x.time)!=null&&now>hm(x.time)+60, off=ahead?' disabled':'';
    h+='<div class="sprow'+(tk===true?' on':'')+'">'+
      '<span class="sptime num'+(late?' late':'')+'">'+esc(x.time)+'</span>'+
      '<button class="spname" onclick="suppDetail(\''+x.id+'\')"><b>'+esc(tr(def.n))+'</b><span>'+esc(x.dose||'')+'</span></button>'+
      '<button class="spno" aria-label="'+esc(tr('Пропущено'))+'" aria-pressed="'+(tk===false)+'" onclick="suppTick(\''+x.id+'\',false)"'+off+'>'+icon('close',14)+'</button>'+
      '<button class="spck" aria-label="'+esc(tr('Прийнято'))+'" aria-pressed="'+(tk===true)+'" onclick="suppTick(\''+x.id+'\',true)"'+off+'>'+icon('check',18)+'</button></div>';
  });
  const notes=suppNotes().filter(n=>n.k==='warn');
  if(notes.length)h+='<button class="spwarn" onclick="suppPick()">'+icon('warn',14)+'<span>'+esc(tr(notes[0].t))+(notes.length>1?' · +'+(notes.length-1):'')+'</span></button>';
  h+='<div class="spfoot"><button class="btn sm grow" onclick="suppPatterns()">'+icon('trendUp',16)+esc(tr('Закономірності'))+'</button>'+
    '<button class="btn sm grow" onclick="suppPick()">'+icon('settings',16)+esc(tr('Налаштувати'))+'</button></div>';
  return h+'</div>';
}
/* Taken, not taken, or back to unanswered when the same is tapped again. */
function suppTick(id,v){
  const d=typeof foodDay==='function'?foodDay():today();
  if(d>today())return;                       // nothing is taken on a day that has not come
  const cur=suppTaken(id,d);
  suppMark(id,d,cur===v?null:v);save();render();suppSync();
}

/* ---------- choosing ---------- */
function suppPick(){
  const s=suppState(), mine=suppMine();
  let h='<h3>'+esc(tr('Добавки'))+'</h3><p class="muted sm" style="margin:0 0 6px">'+esc(tr('Лише те, що має докази. Обери своє — решти на екрані не буде.'))+'</p>';
  const notes=suppNotes();
  if(notes.length)h+='<div class="spnotes">'+notes.map(n=>'<div class="spnote '+n.k+'"><b>'+esc(tr(n.t))+'</b><span>'+esc(tr(n.p))+'</span></div>').join('')+'</div>';
  SUPP_G.forEach(function(g){
    h+='<div class="setsec">'+esc(tr(g[1]))+'</div><div class="menu">';
    SUPPS.filter(x=>x.g===g[0]).forEach(function(x){
      const on=suppHas(x.id);
      h+='<div class="sppick"><button class="grow spinfo" onclick="suppAbout(\''+x.id+'\')"><b>'+esc(tr(x.n))+'</b><span>'+esc(tr(x.dose))+' · '+esc(tr(SUPP_ON[x.on]))+'</span></button>'+
        '<button class="sptog" aria-pressed="'+on+'" aria-label="'+esc(tr(on?'Прибрати':'Додати'))+'" onclick="suppToggle(\''+x.id+'\')">'+icon(on?'check':'plus',18)+'</button></div>';
    });
    h+='</div>';
  });
  /* The person's own: anything else, a prescription, a peptide. */
  h+='<div class="setsec">'+esc(tr('Своє'))+'</div><div class="menu">'+
    suppCustom().map(x=>'<div class="sppick"><button class="grow spinfo" onclick="suppDetail(\''+x.id+'\')"><b>'+esc(x.n)+'</b><span>'+esc(x.dose||'')+' · '+esc(tr(SUPP_ON[x.on]))+'</span></button>'+
      '<button class="sptog" aria-pressed="true" aria-label="'+esc(tr('Видалити'))+'" onclick="suppDropAsk(\''+x.id+'\')">'+icon('trash',16)+'</button></div>').join('')+
    '<button class="spadd" onclick="suppOwn()">'+icon('plus',16)+esc(tr('Додати своє'))+'</button></div>';
  /* The hours are My day's (Settings → My day); here only a summary that
     leads there, and this list's own switch. */
  h+=dayLinkRow()+'<div class="card setcard">'+
    switchRow('Нагадування',!!s.remind,'suppRemindS')+
    '<p class="tiny dim" style="margin:4px 0 8px">'+esc(tr('Час «до тренування» і «перед сном» рахується від цих годин. На телефон — коли ввімкнені сповіщення.'))+'</p></div>';
  sheet(h);
}
function suppToggle(id){if(suppHas(id))suppRemove(id);else suppAdd(id);save();suppPick();render();suppSync()}
function suppAnchor(k,v){if(hm(v)==null)return;suppState()[k]=v;suppReanchor();save();suppPick();render();suppSync()}
function suppRemindS(v){suppState().remind=v==='1';save();suppPick();suppSync()}
function suppDropAsk(id){const d=suppDef(id);confirmSheet(tr('Видалити')+' «'+(d?d.n:'')+'»?',tr('Позначки за минулі дні теж зникнуть із закономірностей.'),'Видалити',function(){suppDropCustom(id);save();suppPick();render();suppSync()})}

/* What it is, before choosing it. */
function suppAbout(id){
  const d=suppDef(id); if(!d)return;
  const on=suppHas(id);
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    '<div class="spfacts"><div><span>'+esc(tr('Доза'))+'</span><b>'+esc(tr(d.dose))+'</b></div><div><span>'+esc(tr('Ідеальний час'))+'</span><b class="num">'+suppIdeal(id)+'</b></div>'+
    '<div><span>'+esc(tr('Ефект'))+'</span><b>'+esc(tr(d.effect==='acute'?'того ж дня':'за тижні'))+'</b></div></div>'+
    '<p class="sm" style="margin:14px 0 0;color:var(--fg-2)">'+esc(tr(d.why))+'</p>'+
    '<p class="tiny dim" style="margin:8px 0 0">'+esc(tr(d.tip))+'</p>'+
    '<button class="btn block '+(on?'':'primary')+'" style="margin-top:16px" onclick="suppToggle(\''+id+'\')">'+esc(tr(on?'Прибрати':'Додати'))+'</button>'+
    '<button class="linkbtn" style="display:block;margin:12px auto 0" onclick="suppPick()">'+esc(tr('Назад'))+'</button>');
}
/* One of mine: time, dose, which days. */
function suppDetail(id){
  const d=suppDef(id), x=suppMine().find(y=>y.id===id); if(!d||!x)return;
  const ideal=d.at==='own'?null:suppIdeal(id);
  sheet('<h3>'+esc(tr(d.n))+'</h3>'+
    (d.why?'<p class="sm" style="margin:0 0 6px;color:var(--fg-2)">'+esc(tr(d.why))+'</p>':
      '<p class="tiny dim" style="margin:0 0 6px">'+esc(tr('Своє: доза й час — твої. Застосунок нічого не радить і цілей через це не міняє, лише показує закономірності.'))+'</p>')+
    '<div class="card setcard" style="margin-top:10px">'+
    dtField('sp_time',{kind:'time',value:x.time,label:'Час',onpick:v=>{suppSet(id,{time:v});save();render();suppSync()}})+
    (ideal?'<p class="tiny dim" style="margin:-4px 0 8px">'+esc(tr('Ідеально'))+': <b class="num">'+ideal+'</b> — '+esc(tr(d.tip))+
      (x.auto===false&&x.time!==ideal?' <button class="linkbtn" onclick="suppSet(\''+id+'\',{auto:true});save();suppDetail(\''+id+'\');render();suppSync()">'+esc(tr('Повернути'))+'</button>':'')+'</p>':'')+
    '<label class="setrow2 setinline"><span>'+esc(tr('Доза'))+'</span><input type="text" class="sptimein" value="'+esc(x.dose||'')+'" onchange="suppSet(\''+id+'\',{dose:this.value});save();render()"></label>'+
    pillRow('Коли',[['all','Щодня'],['train','Дні тренувань']],x.days,'suppDaysS_'+id.replace(/[^a-z0-9_]/gi,''))+
    '</div><button class="btn block" style="margin-top:14px" onclick="closeSheet()">'+esc(tr('Готово'))+'</button>');
  window['suppDaysS_'+id.replace(/[^a-z0-9_]/gi,'')]=function(v){suppSet(id,{days:v});save();suppDetail(id);render();suppSync()};
}
/* Something of the person's own. */
function suppOwn(){
  sheet('<h3>'+esc(tr('Своє'))+'</h3>'+
    '<p class="tiny dim" style="margin:0 0 10px">'+esc(tr('Будь-що поза списком, зокрема за рецептом. Доз і часу застосунок не радить і на цілі та обʼєм це не впливає — лише позначки й закономірності.'))+'</p>'+
    '<label class="field"><span>'+esc(tr('Назва'))+'</span><input type="text" id="so_n" maxlength="40"></label>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>'+esc(tr('Доза'))+'</span><input type="text" id="so_d" maxlength="30"></label>'+
    '<div class="field grow"><span>'+esc(tr('Час'))+'</span>'+dtField('so_t',{kind:'time',value:'09:00'})+'</div></div>'+
    '<div class="setsec">'+esc(tr('На що дивитись'))+'</div><div class="seg" id="so_on" data-v="energy" style="display:flex">'+
      [['sleep','Сон'],['recovery','Відновлення'],['train','Тренування'],['energy','Енергія']].map(o=>'<button aria-pressed="'+(o[0]==='energy')+'" onclick="segPick(this,\''+o[0]+'\')">'+esc(tr(o[1]))+'</button>').join('')+'</div>'+
    '<div class="seg" id="so_e" data-v="chronic" style="display:flex;margin-top:8px">'+
      [['chronic','Діє тижнями'],['acute','Того ж дня']].map(o=>'<button aria-pressed="'+(o[0]==='chronic')+'" onclick="segPick(this,\''+o[0]+'\')">'+esc(tr(o[1]))+'</button>').join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="suppOwnSave()">'+esc(tr('Додати'))+'</button>'+
    '<button class="linkbtn" style="display:block;margin:12px auto 0" onclick="suppPick()">'+esc(tr('Назад'))+'</button>');
}
function suppOwnSave(){
  const n=$('#so_n').value.trim(); if(!n){toast('Введи назву');return}
  suppAddCustom({n,dose:$('#so_d').value,time:$('#so_t').value,on:$('#so_on').dataset.v,effect:$('#so_e').dataset.v});
  save();suppPick();render();suppSync();
}

/* ---------- patterns ---------- */
function suppPatterns(){
  const mine=suppMine();
  let h='<h3>'+esc(tr('Закономірності'))+'</h3><p class="tiny dim" style="margin:0 0 12px">'+
    esc(tr('Порівняння твоїх же днів із добавкою і без неї. Це кореляція, а не доказ: багато що міняється водночас. Для сну потрібні відповіді «Як день» після тренувань.'))+'</p>';
  mine.forEach(function(x){
    const def=suppDef(x.id), p=suppPattern(x.id);
    h+='<div class="sppat"><div class="sppath"><b>'+esc(tr(def.n))+'</b><span class="num">'+(p.adherence!=null?p.adherence+'%':'—')+'</span></div>'+
      '<div class="spbar"><i style="width:'+(p.adherence||0)+'%"></i></div>'+
      '<span class="tiny dim">'+esc(tr('Прийнято'))+' '+p.yes+' · '+esc(tr('пропущено'))+' '+p.no+' '+esc(tr('за 90 днів'))+'</span>';
    const ready=p.metrics.filter(m=>m.enough);
    if(!p.marked)h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(tr('Ще нема позначок.'))+'</p>';
    else if(!ready.length){
      const m=p.metrics[0];
      h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(tr(p.before?'Діє тижнями: порівняю 4 тижні до початку з часом відтоді, коли набереться 3 тижні позначок.':'Замало днів для порівняння'))+
        (m&&!p.before?' ('+m.with.n+' / '+m.without.n+'; '+esc(tr('треба від'))+' '+SUPP_MIN+')':'')+'.</p>';
    }else{
      const f=(m,v)=>m.unit==='%'?(v>0?'+':'')+v.toFixed(1)+'%':(m.unit==='кг/тиж'?(v>0?'+':'')+v.toFixed(2):v.toFixed(1));
      h+='<div class="spgrid"><span></span><span>'+esc(tr(p.before?'Відтоді':'З ним'))+'</span><span>'+esc(tr(p.before?'До того':'Без нього'))+'</span><span></span>';
      ready.forEach(function(m){
        h+='<b>'+esc(tr(m.name))+' <i>'+esc(tr(m.unit))+'</i></b><span class="num">'+f(m,m.with.m)+'</span><span class="num">'+f(m,m.without.m)+'</span>'+
          '<span class="num '+(m.good===true?'up':(m.good===false?'down':''))+'">'+(m.diff>0?'+':'')+(m.unit==='кг/тиж'?m.diff.toFixed(2):m.diff.toFixed(1))+'</span>';
      });
      h+='</div>';
    }
    h+='<div class="sppool" id="pool_'+x.id.replace(/[^a-z0-9_]/gi,'')+'">'+(researchOn()?'<span>'+esc(tr('Інші користувачі: завантажую…'))+'</span>':
      '<span>'+esc(tr('Що помічали інші з тим самим — анонімно, за згодою.'))+' <button class="linkbtn" onclick="researchSheet()">'+esc(tr('Докладніше'))+'</button></span>')+'</div>';
    h+='</div>';
  });
  sheet(h);
  if(researchOn())mine.forEach(function(x){
    researchPool(x.id).then(function(r){
      const el=$('#pool_'+x.id.replace(/[^a-z0-9_]/gi,'')); if(!el)return;
      if(!r||!r.enough){el.innerHTML=tr('<span>'+esc(tr('Інші користувачі: поки замало людей з цією позначкою (треба від 30).'))+'</span>');return}
      const nm={sleep:'Сон',energy:'Енергія',train:'Тренування',recovery:'Крепатура',weight:'Вага'};
      let g='<span>'+esc(tr('У людей, що позначали це'))+' · '+r.people+'</span><div class="spgrid"><span></span><span>'+esc(tr('З ним'))+'</span><span>'+esc(tr('Без нього'))+'</span><span>n</span>';
      Object.keys(r.metrics).forEach(function(k){const m=r.metrics[k];
        g+='<b>'+esc(tr(nm[k]||k))+'</b><span class="num">'+m.w.toFixed(k==='weight'?2:1)+'</span><span class="num">'+m.o.toFixed(k==='weight'?2:1)+'</span><span class="num">'+m.n+'</span>'});
      el.innerHTML=tr(g+'</div><span style="margin-top:6px">'+esc(tr('Це не означає, що саме воно так діє: такі люди часто міняють і інше водночас.'))+'</span>');
    });
  });
}

/* ---------- reminders on the server ---------- */
let SUPPSYNC=null;
/* A catalogue supplement goes to the server under both its names (key
   supp.name.<id> once it exists, the dictionary until then), so the push is
   worded in whatever language the person reads the app in when it is sent.
   One the person added keeps the name they typed. */
function suppPushName(x){
  const own=!SUPPS.some(function(c){return c.id===x.id});
  return Object.assign({},x,{name:own?x.name:bothLangs(x.name,'supp.name.'+x.id)});
}
function suppSync(){
  clearTimeout(SUPPSYNC);
  SUPPSYNC=setTimeout(function(){
    if(typeof signedIn!=='function'||!signedIn())return;
    const s=suppState();            // reading, to decide what to send
    api('supps',{method:'POST',body:{on:!!s.remind&&suppMine().length>0,tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'),items:suppSchedule().map(suppPushName)}}).catch(function(){});
  },800);
}
document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{if(suppMine().length)suppSync()}catch(e){}},1500)});
