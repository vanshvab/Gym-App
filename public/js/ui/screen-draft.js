/* OVERHUMAN — screen: a block drafted for the lifter
   A screen of its own, reached from "Що тренуємо?" and left with Back. The
   questions are choices, never typing: goal, days, minutes, level, up to two
   muscles to bring up. The gym is the one in the profile.

   "Скласти чернетку" draws the rules' draft at once (domain/draft.js). When
   signed in the AI is asked too; its week replaces the rules' one only after
   the same rules have judged it, and the list of what they fixed is one tap
   away. Nothing is started here: "Відкрити в редакторі" hands the draft to
   the plan builder, where every day, movement and set can still change, and
   the block is started from there. The answers and the last draft are kept
   in the state (ST.draftIn, through save()). */
const DRAFT_UI={busy:false};
function draftState(){
  if(!ST.draftIn||typeof ST.draftIn!=='object')ST.draftIn=Object.assign(draftInputs(),{res:null,at:0});
  return ST.draftIn;
}
function draftSet(k,v){
  const s=draftState();
  if(k==='prio'){const i=s.prio.indexOf(v);if(i>=0)s.prio.splice(i,1);else{if(s.prio.length>=2)s.prio.shift();s.prio.push(v)}}
  else s[k]=v;
  s.res=null; s.at=Date.now();                // a changed answer makes the old draft stale
  save();
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
function viewDraft(){
  const s=draftState();
  const seg=(k,opts)=>'<div class="seg dseg">'+opts.map(o=>'<button aria-pressed="'+(s[k]===o[0])+'" onclick="draftSet(\''+k+'\','+JSON.stringify(o[0]).replace(/"/g,'&quot;')+')">'+esc(tr(o[1]))+'</button>').join('')+'</div>';
  let h='<button class="backlink" onclick="back()">‹ '+esc(tr('Назад'))+'</button>'+
    '<h2 class="ptitle" style="margin:6px 0 4px">'+esc(tr('Чернетка блоку'))+'</h2>'+
    '<p class="muted sm" style="margin:0 2px 14px">'+esc(tr('Відповідай на кілька питань — отримаєш тиждень, з якого почнеться блок. Перед стартом усе можна змінити.'))+'</p>'+
    '<div class="sectitle">'+esc(tr('Ціль'))+'</div>'+seg('goal',[['bulk','Набір'],['cut','Сушка'],['maintain','Утримання']])+
    '<div class="sectitle">'+esc(tr('Днів на тиждень'))+'</div>'+seg('days',DRAFT_DAYS.map(n=>[n,String(n)]))+
    '<div class="sectitle">'+esc(tr('Хвилин на тренування'))+'</div>'+seg('min',DRAFT_MIN.map(n=>[n,String(n)]))+
    '<div class="sectitle">'+esc(tr('Рівень'))+'</div>'+seg('level',[['new','Новачок'],['mid','Середній'],['adv','Досвідчений']])+
    '<div class="sectitle">'+esc(tr('Що підтягнути'))+' <span class="dim tiny">'+esc(tr('до двох'))+'</span></div>'+
    '<div class="row wrap dprio">'+Object.keys(MUS).filter(k=>!MUS[k].opt&&draftFocus(k)).map(k=>
      '<button class="pill '+(s.prio.indexOf(k)>=0?'acc':'')+'" onclick="draftSet(\'prio\',\''+k+'\')">'+esc(tr(mn(k)))+'</button>').join('')+'</div>'+
    '<button class="lrow dgym" onclick="gymSheet()">'+icon('info',18)+'<span class="grow">'+esc(tr('Обладнання — як у профілі'))+'</span>'+icon('fwd',16)+'</button>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="draftMake()" '+(DRAFT_UI.busy?'disabled':'')+'>'+esc(tr(s.res?'Скласти ще раз':'Скласти чернетку'))+'</button>';
  h+='<div id="dres">'+draftResultHTML()+'</div>';
  return h;
}
function draftResultHTML(){
  const s=draftState(), r=s.res;
  if(!r)return'';
  let h='<div class="sectitle">'+esc(tr('Тиждень 1'))+'</div>';
  r.days.forEach(d=>{
    h+='<div class="card dday"><b>'+esc(d.name)+'</b>'+d.slots.map(sl=>
      '<div class="spread drow"><span>'+esc(exTitle(sl.exId))+'</span><span class="num dim">'+sl.sets+' × '+sl.repLow+'–'+sl.repHigh+'</span></div>').join('')+'</div>';
  });
  const pr=draftPlan(r,s);
  h+='<p class="tiny dim" style="margin:10px 2px 0">'+esc(tr('Далі 4 тижні накопичення: сети ростуть щотижня, запас повторів зменшується до'))+' RIR '+pr.endRIR+abbrInfo('RIR')+'. '+
     esc(tr('Пʼятий тиждень — розвантаження.'))+'</p>';
  if(r.flags&&r.flags.length)h+='<button class="lrow dflags" onclick="draftFlags()">'+icon('info',18)+'<span class="grow">'+
     esc(tr('Що перевірили й виправили правила'))+' · <span class="num">'+r.flags.length+'</span></span>'+icon('fwd',16)+'</button>';
  h+='<p class="tiny dim" id="dsrc" style="margin:10px 2px 0">'+esc(tr(draftSrcLine(r)))+'</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="draftOpen()">'+esc(tr('Відкрити в редакторі'))+'</button>';
  return h;
}
function draftSrcLine(r){
  if(DRAFT_UI.busy)return'Складаю чернетку… Поки що — версія за правилами.';
  if(r.src==='ai')return'Тиждень — від AI, з вправ каталогу; правила перевірили обсяги, частоту й час.';
  if(r.limit)return'Ліміт AI на сьогодні вичерпано — чернетка за правилами.';
  return'Чернетка за правилами: бібліотечна програма під твої дні, зал і пріоритети.';
}
/* A sheet of what the rules did: information only, one tap away. */
function draftFlags(){
  const r=draftState().res; if(!r)return;
  sheet('<h3>'+esc(tr('Що перевірили й виправили правила'))+'</h3><div class="dflist">'+r.flags.map(f=>{
    const t=esc(tr(f.t)), mark=abbrHas(t)?abbrMark(t):t;
    return'<div class="dflag"><b>'+mark+(f.v?': <span class="num">'+esc(f.v)+'</span>':'')+'</b>'+
      (f.mus?'<small>'+esc(f.mus.map(k=>tr(mn(k))).join(', '))+'</small>':'')+'</div>';
  }).join('')+'</div>');
}
async function draftMake(){
  const s=draftState();
  const inp={goal:s.goal,days:s.days,min:s.min,level:s.level,prio:s.prio.slice()};
  s.res=draftRule(inp); s.at=Date.now(); save();
  if(!signedIn()){render();return}
  DRAFT_UI.busy=true; render();
  const a=await aiDraft(inp);
  DRAFT_UI.busy=false;
  if(a&&a.days){const r=draftCheck(a.days,inp,{src:'ai'});if(r.days.length){s.res=r;save()}}
  else if(a&&a.off&&a.reason==='limit'){s.res.limit=true;save()}
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
function draftOpen(){
  const s=draftState(), r=s.res; if(!r)return;
  const p=draftPlan(r,s);
  openBuilder({name:tr('Чернетка')+(s.prio.length?' · '+tr(mn(s.prio[0])):'')+' · '+s.days+'×',days:p.days,kind:'custom',src:tr(p.src)});
  MB.weeks=p.weeks;MB.startRIR=p.startRIR;MB.endRIR=p.endRIR;mbKeep();
}
