/* OVERHUMAN — Pro: what the server last said about this account's plan.

   The server decides who has Pro (worker/billing.js, GET billing/me) and checks
   again on every AI request. This file only remembers its last answer, in
   memory: it is the server's fact, not a decision of the person's, so it is
   never in ST, never synced and gone with the page.

     proLoad()     asks the server; resolves to true when the answer differs from
                   the one held, so the caller knows whether to draw again
     proState()    the last answer for the account signed in now, or null
     proError()    why the last question had no answer, or ''
     proHas(f)     for display only: whether feature f ('api', or an AI item by its name) is open.
                   Not known yet, not launched or not enforced = open: nothing
                   is ever marked as closed on a guess
     proLimit(k)   the free plan's number for k ('programmes', 'statsMonths', 'integrations'), or null: no limit
     proOwn()      whether this account has Pro, for the label beside its name
     proFree()     the free plan's own map (worker/billing.js proFeatures(false)), whoever is asking, or null: not here yet
     proAdds(k)    whether item k is part of Pro, as the owner's list has it (admin/pro/items)
     proMarked(f)  whether an AI place carries the Pro label: the rule is enforced,
                   there is no Pro, and the person has not switched that AI off
     proView(...)  which of the screen's states an answer is; pure, no globals

   Layer rule: core/ never touches the DOM and calls no screen. */
let PROFREE=null;   // the last {free} the server gave; no account's, so it outlives a sign-out
let PRO={tok:null,me:null,err:'',busy:null,at:0};
const proTok=()=>typeof signedIn==='function'&&signedIn()?String(CL().token):null;
/* Another account, or none: what is held is not about it. */
function proHere(){
  const k=proTok();
  if(PRO.tok!==k)PRO={tok:k,me:null,err:'',busy:null,at:0};
  return PRO;
}
function proState(){return proHere().me}
/* For what is only shown (the Plan row, the tester's card, the label by the name): until the server answers, its last
   answer for this account (core/last-seen.js). Never for a limit or a door: those go by proState() alone. */
function proSeen(){
  const m=proState(); if(m||!proTok())return m;
  const c=seenGet('pro');
  return c&&typeof c.launched==='boolean'&&!(c.until&&new Date(c.until).getTime()<Date.now())?c:null;
}
function proError(){return proHere().err}
function proLoad(){
  const mine=proHere();
  if(!mine.tok)return PROFREE?Promise.resolve(false):api('billing/plan').then(function(r){PROFREE=r&&r.free||null;return!!PROFREE}).catch(function(){return false});
  if(mine.busy)return mine.busy;
  const was=JSON.stringify([mine.me,mine.err]);
  mine.at=Date.now();
  return mine.busy=api('billing/me').then(function(r){
    if(!r||typeof r.launched!=='boolean')throw new Error(t('net.unreachable'));   // an answer that is not the plan
    mine.me=r;mine.err='';if(PRO===mine)seenSet('pro',r);if(r.free)PROFREE=r.free;
  }).catch(function(e){mine.err=e&&e.message||t('net.unreachable')}).then(function(){
    mine.busy=null;
    return PRO===mine&&JSON.stringify([mine.me,mine.err])!==was;
  });
}
function proHas(f){
  const m=proState();
  if(!m||!m.launched||!m.enforced||m.pro)return true;
  const x=m.features||{};
  return!!(x.open&&f in x.open?x.open[f]:x[f]);
}
/* Whether the account signed in has Pro, for the label beside its name. False before the launch: then everybody has everything. */
function proOwn(){const m=proSeen();return!!(m&&m.launched&&m.pro)}
function proFree(){const m=proState();return m&&m.free||PROFREE}
/* Whether item k is something Pro adds: the free plan has it closed, or holds a number of it. False until the map is here. */
function proAdds(k){
  const f=proFree(); if(!f)return false;
  return f.open&&k in f.open?!f.open[k]:typeof f[k]==='number';
}
/* Null whenever nothing is enforced, the person has Pro, or the answer is not here: a limit is never a guess. */
function proLimit(k){
  const m=proState(), n=m&&m.enforced&&!m.pro&&m.features?m.features[k]:null;
  return typeof n==='number'&&n>=0?n:null;
}
/* feat: the feature's name in data/ai-feat.js, so a feature turned off by hand is never advertised. */
function proMarked(feat){
  const m=proState();
  if(!m||!m.enforced||m.pro||proHas(feat))return false;
  return!aiAllOff()&&aiFeatOn(feat);
}

/* The states of the Pro screen.
     off        not launched: everything is open to everyone
     open       launched, but nothing can be bought yet and no date stands
     early      free until a date for accounts from before the launch
     tester     free until a date for the first accounts (seat: {n, of})
     trial      a new account's free days
     paid       paid, renews on `until`
     ending     paid, cancelled, runs to `until`
     failing    the renewal did not go through
     gift       given by the owner or a friend; until null = for good
     free       no Pro
   buy   the price and the button are shown: the server allows it and the person is not known to be under 18
         (a gift needs no order, unless the owner rehearses one on a test key: rehearsal)
   soon  the server says the shop is not open at all: no price to order, and it is said
   why   when nobody can buy here although buying is open: 'age' */
const PRO_FAILING=['grace','on_hold','paused'];
const PRO_TIMED=['tester','early','trial'];   // free until a day, nothing to cancel
function proView(m,minor,adult){
  if(!m)return null;
  const paid=m.source==='paid'||(!m.pro&&PRO_FAILING.indexOf(m.status)>=0);
  const k=!m.launched?'off':
    paid&&PRO_FAILING.indexOf(m.status)>=0?'failing':
    m.pro&&paid?(m.status==='canceling'||!m.renews?'ending':'paid'):
    m.pro&&(m.source==='grant'||m.source==='friend')?'gift':
    m.pro&&PRO_TIMED.indexOf(m.source)>=0?m.source:
    m.enforced&&!m.pro?'free':'open';
  const own=k==='paid'||k==='ending'||k==='failing';
  const buy=!!(m.launched&&m.canBuy&&!own&&(k!=='gift'||m.rehearsal)&&!minor&&m.prices&&m.prices.month>0);
  const soon=!!m.launched&&m.shop===false&&!own&&k!=='gift';
  return{k:k,soon:soon,until:m.until||null,plan:m.plan==='year'?'year':m.plan==='month'?'month':null,buy:buy,
    why:!buy&&!soon&&!adult&&m.enforced&&(k==='free'||PRO_TIMED.indexOf(k)>=0)?'age':null};
}
/* One month or one year after a day (step -1: before it), the way a subscription counts it: the 31st becomes the
   month's last day. */
function proAfter(plan,from,step){
  const d=new Date(from), day=d.getDate(), n=step||1;
  d.setDate(1);
  if(plan==='year')d.setFullYear(d.getFullYear()+n);else d.setMonth(d.getMonth()+n);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
  return d;
}
/* The last moment of the right to withdraw, or null when it is over. The server knows the day of the order and says it
   (withdrawUntil: the first moment that is too late, so the last day is the one before it; null = over). An answer
   without the field: 14 days from the start of the period being paid for, so the way out is on the screen either way,
   and the server has the last word. */
const PRO_BACK_DAYS=14;
function proWithdrawUntil(m,now){
  if(!m)return null;
  let w=m.withdrawUntil;
  if(w===undefined&&m.source==='paid'&&m.until)w=proAfter(m.plan,m.until,-1).getTime()+PRO_BACK_DAYS*864e5;
  const at=w?new Date(w).getTime():0;
  return at>now?new Date(at):null;
}
