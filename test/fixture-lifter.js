/* OVERHUMAN — test fixture: a lifter three weeks into a block
   Loaded by the UI tests only; never by the app.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   fixture
   ============================================================ */
function seedDemo(){
  const plan=[
    ['Upper Heavy',[['s_bench_press',4],['s_barbell_row',4],['s_overhead_press',3],['s_barbell_curl',3],['s_triceps_pushdown',3]]],
    ['Lower Heavy',[['s_back_squat',4],['s_romanian_deadlift',3],['s_standing_calf_raise',3]]],
    ['Upper Light',[['s_lat_pulldown',4],['s_incline_dumbbell_press',3],['s_lateral_raise',4],['s_barbell_shrug',3]]]];
  const m=newMeso({name:'Upper/Lower',weeks:4,start:addDays(today(),-21),goal:'bulk',startRIR:3,endRIR:0,kind:'rp',
    days:plan.map(d=>({name:d[0],slots:d[1].map(([id,n])=>({exId:id,sets:n,repLow:8,repHigh:12,rest:150}))}))});
  activateMeso(m);
  const base={s_bench_press:85,s_barbell_row:80,s_lat_pulldown:70,s_back_squat:110,s_romanian_deadlift:100,
    s_overhead_press:50,s_lateral_raise:12,s_barbell_curl:30,s_triceps_pushdown:35,s_barbell_shrug:100,
    s_standing_calf_raise:80,s_incline_dumbbell_press:30};
  /* Three weeks trained in order, each one read by the engine the way a real
     session is, so the sets shown for week 4 are the engine's own. Reps are
     fixed: random ones would hand the fixture a random MRV warning in the tests. */
  for(let w=1;w<=3;w++)for(let di=0;di<3;di++){
    const date=addDays(m.start,(w-1)*7+di*2);
    if(date>today())continue;
    const fb={};
    const entries=m.days[di].slots.map((sl,si)=>{
      const n=plannedSets(m,di,si,w),b=(base[sl.exId]||40)*(1+(w-1)*0.025),t=targetRIR(m,w,sl.exId);
      const sets=[];
      for(let i=0;i<n;i++){const rir=Math.max(0,t-(i>=n-1?1:0));
        sets.push({w:roundLoad(b),reps:10,rir,done:true,warm:false,fail:rir===0})}
      exById(sl.exId).pri.forEach(k=>fb[k]={sore:1,pump:1});
      return{exId:sl.exId,sets,note:'',rest:150,ss:null};
    });
    const sess={id:uid(),date,started:0,mesoId:m.id,week:w,dayIdx:di,durationMin:62,fb,
      dayName:'D'+(di+1)+' · '+m.days[di].name+' · W'+w,entries};
    ST.sessions.unshift(sess);
    applyFeedback(m,sess);
  }
  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  for(let i=20;i>=0;i-=2)addBW(84+Math.round((Math.random()*0.6-0.1+i*0.02)*10)/10,addDays(today(),-i));
  ST.profile.name=ST.profile.name||'Ivan';
  onboard().done=true;
  save();VW=null;NAV=[];TAB='train';render();
}
