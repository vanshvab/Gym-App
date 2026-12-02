/* OVERHUMAN — demo data
   So the charts have something to say before three weeks pass.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   demo seed
   ============================================================ */
function seedDemo(){
  const ex=['s_bench_press','s_barbell_row','s_lat_pulldown','s_back_squat','s_romanian_deadlift',
            's_overhead_press','s_lateral_raise','s_barbell_curl','s_triceps_pushdown','s_barbell_shrug'];
  const m={id:uid(),name:'DEMO MESO',weeks:4,start:addDays(today(),-21),goal:'bulk',startRIR:3,endRIR:0,active:true,
    days:[
      {name:'Upper Heavy',slots:[['s_bench_press',4],['s_barbell_row',4],['s_overhead_press',3],['s_barbell_curl',3],['s_triceps_pushdown',3]]},
      {name:'Lower Heavy',slots:[['s_back_squat',4],['s_romanian_deadlift',3],['s_standing_calf_raise',3]]},
      {name:'Upper Light',slots:[['s_lat_pulldown',4],['s_incline_dumbbell_press',3],['s_lateral_raise',4],['s_barbell_shrug',3]]}
    ].map(d=>({name:d.name,slots:d.slots.map(([id,n])=>({exId:id,repLow:8,repHigh:12,note:'',rest:150,ws:ramp(n,4)}))}))};
  ST.mesos.forEach(x=>x.active=false);ST.mesos.push(m);
  const base={s_bench_press:85,s_barbell_row:80,s_lat_pulldown:70,s_back_squat:110,s_romanian_deadlift:100,
    s_overhead_press:50,s_lateral_raise:12,s_barbell_curl:30,s_triceps_pushdown:35,s_barbell_shrug:100,
    s_standing_calf_raise:80,s_incline_dumbbell_press:30};
  for(let w=1;w<=3;w++)for(let di=0;di<3;di++){
    const date=addDays(m.start,(w-1)*7+di*2);
    if(date>today())continue;
    const entries=m.days[di].slots.map((sl,si)=>{
      const n=plannedSets(m,di,si,w),b=(base[sl.exId]||40)*(1+(w-1)*0.025);
      const sets=[];
      for(let i=0;i<n;i++)sets.push({w:r25(b),reps:9+Math.round(Math.random()*2),
        rir:Math.max(0,rirFor(m,w)-(i>=n-1?1:0)),done:true,warm:false,fail:i===n-1&&w===3});
      return{exId:sl.exId,sets,note:'',rest:150,fb:{sore:1,work:1}};
    });
    ST.sessions.unshift({id:uid(),date,started:0,mesoId:m.id,week:w,dayIdx:di,durationMin:62,
      dayName:'D'+(di+1)+' · '+m.days[di].name+' · W'+w,entries});
  }
  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  for(let i=20;i>=0;i-=2)addBW(84+Math.round((Math.random()*0.6-0.1+i*0.02)*10)/10,addDays(today(),-i));
  ST.profile.name=ST.profile.name||'Ivan';
  save();toast('Демо-дані додано');render();
}
