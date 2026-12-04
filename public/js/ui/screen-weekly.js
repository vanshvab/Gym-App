/* OVERHUMAN — screen: the week in review
   A screen of its own, reached from the progress tab or from the Sunday push
   (?open=weekly), left with Back. Three cards: what worked, what did not,
   the focus for next week.

   The rules' version (weeklyTemplate) is drawn at once. If the AI has
   written this week already, its words are shown instead; otherwise they
   are asked for once, and arrive in place of the template — the old text
   stays until the new is there. A line at the bottom says which it is. */
const WEEKLY_UI={week:'',ai:null,state:'rule'};

function viewWeekly(){
  const ws=weeklyWeek(new Date()), f=weeklyFacts(ws);
  if(WEEKLY_UI.week!==ws)weeklyLoad(f);
  return'<button class="backlink" onclick="back()">‹ '+esc(tr('Назад'))+'</button>'+
    '<h2 class="ptitle" style="margin:6px 0 2px">'+esc(tr('Підсумок тижня'))+'</h2>'+
    '<p class="tiny dim" style="margin:0 2px 14px">'+fmtD(ws)+' – '+fmtD(addDays(ws,6))+'</p>'+
    '<div id="wkbody">'+weeklyBodyHTML(f)+'</div>';
}
function weeklyBodyHTML(f){
  const ai=WEEKLY_UI.ai, tpl=ai?null:weeklyTemplate(f);
  const card=(title,cls,items,aiItems)=>{
    const rows=aiItems?aiItems.map(x=>'<li>'+esc(x)+'</li>'):items.map(weeklyLine);
    if(!rows.length)return'';
    return'<div class="sectitle">'+esc(tr(title))+'</div><div class="card wkcard '+cls+'"><ul>'+rows.join('')+'</ul></div>';
  };
  return card('Що вийшло','ok',tpl?tpl.good:[],ai&&ai.good)+
    card('Що ні','warn',tpl?tpl.bad:[],ai&&ai.bad)+
    card('Фокус на тиждень','',tpl?tpl.focus:[],ai&&ai.focus)+
    '<p class="tiny dim" id="wksrc" style="margin:10px 2px 0">'+esc(tr(weeklySrcLine()))+'</p>';
}
/* A template line: the phrase through the dictionary, the figures as they
   are, the muscles and lifts by their names. */
function weeklyLine(x){
  const v=x.v?': <span class="num">'+esc(x.v)+'</span>':'';
  const t=esc(tr(x.t)), mark=abbrHas(t)?abbrMark(t):t;
  const rows=(x.items||[]).map(it=>'<span class="wkrow"><span>'+esc(it.m?tr(mn(it.m)):exTitle(it.ex))+'</span><span class="num">'+esc(it.v)+'</span></span>').join('');
  return'<li><b>'+mark+'</b>'+v+rows+'</li>';
}
function weeklySrcLine(){
  if(WEEKLY_UI.ai)return'Текст — від AI, з цифр, які порахували правила.';
  if(WEEKLY_UI.state==='asking')return'Пишу підсумок…';
  if(WEEKLY_UI.state==='limit')return'Ліміт AI на сьогодні вичерпано — підсумок за правилами.';
  return'Підсумок за правилами, з твоїх записів.';
}
function weeklyLoad(f){
  WEEKLY_UI.week=f.week;
  const kept=weeklyStore()[f.week];
  WEEKLY_UI.ai=kept&&kept.ai?kept.ai:null;
  WEEKLY_UI.state=WEEKLY_UI.ai?'ai':((signedIn()&&f.sessions.done)?'asking':'rule');
  if(WEEKLY_UI.state!=='asking')return;
  aiWeekly(f).then(r=>{
    if(WEEKLY_UI.week!==f.week)return;
    if(r&&!r.off)WEEKLY_UI.ai=r;
    WEEKLY_UI.state=r&&r.off&&r.reason==='limit'?'limit':(WEEKLY_UI.ai?'ai':'rule');
    const b=document.getElementById('wkbody');
    if(b)b.innerHTML=weeklyBodyHTML(f);
  });
}
