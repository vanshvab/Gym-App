/* OVERHUMAN — a swim's drills on the screen (domain/swim-drills.js): the row of a drill in the steps of a planned swim, its
   sheet (what it fixes, how it is done, what is taken for it) and the sheet of the pool kit, four ticks that every swim ahead
   reads at once. At the wall (ui/swim-play.js) the drill's name stands where the effort would, its one line under it. */

/* The words of each drill: [name, the line at the wall, what it fixes, how]. */
const SWD_TX={bbb:['swdrill.n_bbb','swdrill.c_bbb','swdrill.f_bbb','swdrill.h_bbb'],
  side:['swdrill.n_side','swdrill.c_side','swdrill.f_side','swdrill.h_side'],
  s616:['swdrill.n_s616','swdrill.c_s616','swdrill.f_s616','swdrill.h_s616'],
  catchup:['swdrill.n_catchup','swdrill.c_catchup','swdrill.f_catchup','swdrill.h_catchup'],
  onearm:['swdrill.n_onearm','swdrill.c_onearm','swdrill.f_onearm','swdrill.h_onearm'],
  finger:['swdrill.n_finger','swdrill.c_finger','swdrill.f_finger','swdrill.h_finger'],
  fist:['swdrill.n_fist','swdrill.c_fist','swdrill.f_fist','swdrill.h_fist'],
  scull:['swdrill.n_scull','swdrill.c_scull','swdrill.f_scull','swdrill.h_scull'],
  sight:['swdrill.n_sight','swdrill.c_sight','swdrill.f_sight','swdrill.h_sight'],
  nowall:['swdrill.n_nowall','swdrill.c_nowall','swdrill.f_nowall','swdrill.h_nowall'],
  count:['swdrill.n_count','swdrill.c_count','swdrill.f_count','swdrill.h_count'],
  kick:['swdrill.n_kick','swdrill.c_kick','swdrill.f_kick','swdrill.h_kick'],
  kickSide:['swdrill.n_kickSide','swdrill.c_kickSide','swdrill.f_kick','swdrill.h_kickSide'],
  pull:['swdrill.n_pull','swdrill.c_pull','swdrill.f_pull','swdrill.h_pull']};
/* The words of each piece of kit: [name, what it is for]. */
const SWD_KIT_TX={board:['swdrill.k_board','swdrill.s_board'],buoy:['swdrill.k_buoy','swdrill.s_buoy'],fins:['swdrill.k_fins','swdrill.s_fins'],paddles:['swdrill.k_paddles','swdrill.s_paddles']};
/* The plan a calendar entry belongs to, for the paddles: null for a workout of one's own. */
const swdPlanOf=x=>x&&x.prep?prepGet(x.prep.id):null;
const swdKitName=k=>t(SWD_KIT_TX[k][0]);
const swdGearTx=(s,p)=>{const g=swdGear(s,p);return g&&g.length?g.map(swdKitName).join(', '):''};
/* What the step is called: the drill, or for a pull with no buoy the easy swim it is then. */
const swdLabel=s=>{const k=swdShown(s);return k?t(SWD_TX[k][0]):t('cal.work')};
/* The words of a drill at the wall: {l: the heading, v: what is taken, else "by feel"; p: the one line to think of}. null: no drill. */
function swdAim(s,p){
  const k=swdShown(s); if(!k)return null;
  const g=swdGearTx(s,p); return{l:t('swdrill.withT'),v:g||t('play.feel'),p:t(SWD_TX[k][1])+(s.half?'. '+t('swdrill.half'):'')};
}
/* The row of a drill among the steps of a planned swim; tapped, its sheet. */
function swdRow(s,x,ind,len){
  const k=swdShown(s), g=swdGearTx(s,swdPlanOf(x)), kind=SWD[s.dr].set?'':'swdrill.drill';
  return uiRow({raw:true,cls:ind?'cal-ind'+(ind>1?' two':''):'',pic:uiPic('swim'),label:esc((k&&kind==='swdrill.drill'?t(kind)+' · ':'')+swdLabel(s)+' · '+len),
    sub:esc([s.half?t('swdrill.half'):'',g||t('play.feel')].filter(Boolean).join(' · ')),chev:!!k,onclick:k?"swdInfo('"+k+"',"+(x&&x.id?calArg(x.id):'null')+")":''});
}
/* What the drill is for and how it is done, and what is taken for it. */
function swdInfo(k,id){
  if(!SWD_TX[k])return;
  const x=id?calGet(id):null, p=swdPlanOf(x), has=SWD[k]&&SWD[k].fins, pull=k==='pull'&&swdHas('paddles')&&swdPaddlesOk(p);
  const g=swdGearTx({dr:k==='kickSide'?'kick':k},p), fix=t(SWD_TX[k][2]), extra=[g?t('swdrill.with',{l:g}):'',has&&!g?t('swdrill.fins'):'',pull?t('swdrill.paddles'):''].filter(Boolean);
  sheet('<h3>'+esc(t(SWD_TX[k][0]))+'</h3><div class="k-stack swd-i"><div><b>'+esc(t('swdrill.fix'))+'</b><p class="sm">'+esc(fix)+'</p></div>'+
    '<div><b>'+esc(t('swdrill.how'))+'</b><p class="sm">'+esc(t(SWD_TX[k][3]))+'</p></div>'+
    extra.map(s=>'<p class="sm muted">'+esc(s)+'</p>').join('')+uiList([swdKitRow()])+'</div>');
}
/* The row that opens the kit: what is ticked, or that nothing is yet. */
function swdKitRow(){
  const l=swdKit();
  return uiRow({raw:true,pic:uiPic('swim'),label:esc(t('swdrill.kitRow')),sub:esc(l.length?l.map(swdKitName).join(', '):t('swdrill.kitNone')),chev:true,onclick:'swdKitSheet()'});
}
/* The kit: four switches, each kept the moment it is turned. */
function swdKitSheet(){
  const kit=swdKit(), sw=k=>{const on=kit.indexOf(k)>=0;return'<button type="button" class="pp-sw" id="swk_'+k+'" role="switch" aria-checked="'+on+'" aria-label="'+esc(swdKitName(k))+'" onclick="swdKitFlip(\''+k+'\','+!on+')"><i class="sw" aria-hidden="true"></i></button>'};
  sheet('<h3>'+esc(t('swdrill.kitT'))+'</h3><div class="k-stack">'+uiList(SWD_KIT.map(k=>uiRow({raw:true,pic:'<span class="k-ic" aria-hidden="true">'+icon('sw_'+k,20)+'</span>',label:esc(swdKitName(k)),sub:esc(t(SWD_KIT_TX[k][1])),end:sw(k)})))+
    '<p class="sm muted">'+esc(t('swdrill.kitP'))+'</p></div>');
}
function swdKitFlip(k,on){
  if(!swdKitSet(k,on))return; save(); haptic('tap');
  const b=document.getElementById('swk_'+k); if(b){b.setAttribute('aria-checked',on);b.setAttribute('onclick',"swdKitFlip('"+k+"',"+!on+")")}
  renderBg();
}
