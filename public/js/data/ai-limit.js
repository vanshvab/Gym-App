/* OVERHUMAN — what every AI feature says when a ceiling was reached.
   No DOM, no state: text only (core/lang.js t()). */
/*   Every AI feature says it the same way: what happened in plain words, and
   when the person can ask again. `r` is the Worker's answer —
   {limit:'month'|'burst'|'strong'|'breaker', retry:ms, left} (worker/index.js
   aiRoom / aiGuardRoom; 'share' is in answers a phone kept from before
   24 Dec). left: the percent of the month's AI still unspent. The time is said the way a person would: in N minutes within the
   hour, at 14:30 later today, tomorrow at 09:10, on 1 January after that. */
const AI_LIMIT_KEY={burst:'ailimit.burst',share:'ailimit.share',strong:'ailimit.strong',breaker:'ailimit.breaker',month:'ailimit.month',voice:'ailimit.voice',voiceall:'ailimit.voiceall'};
function aiLimitWhen(ms,now){
  now=now||Date.now();
  const at=new Date(now+Math.max(60000,+ms||0));
  const min=Math.ceil((at-now)/60000);
  if(min<60)return t('ailimit.inMin',{n:min});
  const time=at.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
  const sameDay=at.toDateString()===new Date(now).toDateString();
  if(sameDay)return t('ailimit.at',{time:time});
  const next=new Date(now); next.setDate(next.getDate()+1);
  if(at.toDateString()===next.toDateString())return t('ailimit.tomorrow',{time:time});
  return t('ailimit.onDate',{date:at.toLocaleDateString(LOC(),{day:'numeric',month:'long'})});
}
function aiLimitText(r,now){
  const left=r&&r.limit==='month'?Math.floor(+r.left||0):0;
  if(left>0)return t('ailimit.monthLeft',{n:left,when:aiLimitWhen(r.retry,now)});
  const k=AI_LIMIT_KEY[r&&r.limit]||'ailimit.burst';
  return t(k,{when:aiLimitWhen(r&&r.retry,now)});
}
