/* OVERHUMAN — every change of a plan can be taken back
   The editor on a computer (ui/desk-prog.js) changes the plan at once and saves it at once, so taking a change back has
   to put everything back: the plan itself, and what a change of its days renumbers with it (planRemap, plan-edit.js) —
   the day each logged workout belongs to, the day of a workout under way — and the person's own note on the movement.

   A step is taken back only while all of that is exactly as the step left it. Something else has changed it since — a
   workout finished, another device, another tab: then the steps before it are let go, and the caller says so. A later
   change is never undone together with an older one.

   Kept in memory, per plan, while the app is open; never in the state. Layer rule: domain/ never touches the DOM. */
const PLAN_UNDO_MAX=60;   // @source S383
const PLAN_STEPS={};
const planSteps=id=>PLAN_STEPS[id]||(PLAN_STEPS[id]={u:[],r:[]});
/* The same record reads the same whatever order its fields arrived in: a state merged from the account has its own. */
function planCanon(x){
  if(Array.isArray(x))return'['+x.map(planCanon).join(',')+']';
  if(x&&typeof x==='object')return'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+planCanon(x[k])).join(',')+'}';
  return JSON.stringify(x===undefined?null:x);
}
function planShot(m){
  const days={}; (ST.sessions||[]).forEach(s=>{if(s.mesoId===m.id)days[s.id]=s.dayIdx==null?null:s.dayIdx});
  const d=ST.draft, notes={}, all=ST.profile&&ST.profile.exNote||{};
  Object.keys(all).forEach(k=>{notes[k]={v:all[k]&&all[k].v||'',old:all[k]&&all[k].old||[]}});
  return JSON.parse(JSON.stringify({m:m,days:days,live:d&&d.mesoId===m.id?{id:d.id==null?null:d.id,day:d.dayIdx==null?null:d.dayIdx}:null,notes:notes}));
}
/* What has to match: the plan, the workouts that belong to it (one logged since stands on the days as they are now), the
   one under way, and the notes the step wrote. A workout deleted since changes nothing here. */
function planStepFits(now,was,ids){
  return planCanon(now.m)===planCanon(was.m)&&Object.keys(now.days).every(k=>now.days[k]===was.days[k])&&
    planCanon(now.live)===planCanon(was.live)&&
    ids.every(k=>planCanon(now.notes[k])===planCanon(was.notes[k]));
}
/* One change, as one step: fn may save as often as it likes. -> what fn returned. join: changes in a row under the same
   word are one step (a note as it is typed). */
function planEditStep(m,fn,join){
  const a=planShot(m), r=fn(), b=planShot(m), ids=Object.keys(b.notes).filter(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
  if(planCanon(a.m)===planCanon(b.m)&&planCanon(a.days)===planCanon(b.days)&&!ids.length)return r;
  const S=planSteps(m.id), last=S.u[S.u.length-1]; S.r=[];
  if(join&&last&&last.join===join){last.b=b;ids.forEach(k=>{if(last.ids.indexOf(k)<0)last.ids.push(k)});return r}
  S.u.push({a:a,b:b,ids:ids,join:join||''}); if(S.u.length>PLAN_UNDO_MAX)S.u.shift();
  return r;
}
const planCanUndo=id=>planSteps(id).u.length>0;
const planCanRedo=id=>planSteps(id).r.length>0;
function planPutBack(m,x,ids){
  Object.keys(m).forEach(k=>{if(!(k in x.m))delete m[k]});
  Object.assign(m,JSON.parse(JSON.stringify(x.m)));
  (ST.sessions||[]).forEach(s=>{if(s.mesoId===m.id&&x.days[s.id]!=null)s.dayIdx=x.days[s.id]});
  const d=ST.draft; if(d&&x.live&&d.mesoId===m.id&&x.live.day!=null&&(d.id==null?null:d.id)===x.live.id)d.dayIdx=x.live.day;
  ids.forEach(k=>{const n=x.notes[k]||{v:'',old:[]};exNotePut(k,n.v,n.old)});
  return save();
}
/* -> 'ok', 'none' (nothing to take back), 'moved' (changed since elsewhere: the steps are let go), 'fail' (not saved). */
function planGoBack(m,back){
  const S=planSteps(m.id), from=back?S.u:S.r, st=from[from.length-1]; if(!st)return'none';
  if(!planStepFits(planShot(m),back?st.b:st.a,st.ids)){S.u=[];S.r=[];return'moved'}
  from.pop(); (back?S.r:S.u).push(st);
  return planPutBack(m,back?st.a:st.b,st.ids)===false?'fail':'ok';
}
