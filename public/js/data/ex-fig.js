// Movement figures: one grey mannequin per movement pattern, two frames each
// (public/img/fig/<pattern>-<variant>-0.svg / -1.svg, drawn by tools/fig).
// The pattern comes from the exercise name, the variant from the equipment,
// so custom exercises get a fitting picture too.
//
// Two sets of the same file names: img/fig is the male figure, img/fig/f the
// female one. Same skeleton and the same pose in both, so only the directory
// changes — which is why FIG_VAR below serves both and is written once.
const FIG_RULES=[
  [/neck.*(lateral|side)|lateral.*neck/,'neck_lat'],[/neck.*ext|harness/,'neck_ext'],[/neck|chin tuck|head lift/,'neck'],
  [/tib|dorsiflex/,'tib'],[/jefferson/,'rdl'],[/reverse nordic/,'legext'],[/jumping jack|high knee|skip/,'jack'],[/rotary torso/,'twist'],[/wrist|finger curl|gripper|plate pinch|roller/,'wrist'],
  [/external rotation|internal rotation|cuban/,'extrot'],
  [/face pull|pull apart/,'facepull'],[/rear delt|reverse pec|prone [ty] raise|y raise/,'reardelt'],
  [/upright row|high pull|jump shrug/,'uprightrow'],[/shrug/,'shrug'],
  [/lateral raise|scaption|full can|halo|battle rope/,'lateral'],[/front raise|plate raise|svend/,'frontraise'],
  [/pullover/,'pullover'],[/straight arm pulldown/,'straightarm'],
  [/skull|jm press|tate press|triceps press/,'skull'],[/kickback|donkey kick|fire hydrant/,'kickback_x'],
  [/overhead.*(extension|triceps)|triceps extension|french/,'ohext'],[/pushdown/,'pushdown'],
  [/curl/,'curl_x'],
  [/hip abduction|lateral walk|clamshell/,'abduct'],[/adduct|copenhagen/,'adduct'],
  [/hip thrust|frog pump/,'hipthrust'],[/bridge|reverse plank/,'bridge'],
  [/back extension|hyperextension|superman|jefferson|bird dog/,'backext'],[/good morning/,'hinge'],
  [/swing|pull through/,'swing'],
  [/romanian|stiff leg|rdl/,'rdl'],[/deadlift|rack pull|clean pull/,'deadlift'],
  [/calf/,'calf'],[/leg press/,'legpress'],[/leg extension|reverse nordic/,'legext'],
  [/leg curl|nordic|glute ham/,'legcurl'],
  [/lunge|split squat|step up|box jump|cossack|lateral squat/,'lunge'],
  [/squat|wall sit|thruster|burpee|jump/,'squat'],
  [/side bend/,'sidebend'],[/woodchop|pallof|rotation|twist|landmine 180|windshield/,'twist'],
  [/hanging|leg raise|knee raise|toes to bar|l.sit|captain|dragon flag|front lever/,'legraise'],
  [/crunch|sit up|v up|dead bug|hollow|flutter|scissor|toe touch|heel tap|elbow to knee|jack knife|dragonfly/,'crunch'],
  [/plank|ab wheel|rollout|mountain|bear crawl|shoulder tap|spiderman|get up|downward dog/,'plank'],
  [/inverted row|suspension low row/,'invrow'],
  [/pull ?up|chin ?up|muscle up|dead hang|traction/,'pullup'],[/pulldown/,'pulldown'],
  [/smith.*row/,'row'],[/seated cable row|cable row|machine row|low row|high row|seated.*row|row bar grip/,'cablerow'],
  [/row/,'row'],
  [/dip/,'dip'],[/push ?up|handstand/,'pushup'],
  [/pec deck|cable fly|crossover|chest fly|band chest fly/,'cablefly'],[/fly|around the world/,'fly'],
  [/seated dumbbell press|overhead press|shoulder press|military|arnold|push press|jerk|z press|landmine press|kettlebell press|press under|snatch|clean|overhead squat/,'ohp_x'],
  [/decline.*press/,'bench_decline'],[/incline.*press/,'bench_incline'],
  [/smith.*bench/,'bench'],[/machine.*press|chest press/,'chestpress'],[/bench|floor press|squeeze press|close grip.*press|dumbbell press|neutral grip/,'bench'],
  [/carry|farmer|walk|sled|ball slam|wall ball/,'carry'],
];
// Per pattern: equipment variant → file variant ('x' = no equipment drawn).
const FIG_VAR={"abduct":{"x":"x","band":"x","cable":"x"},"adduct":{"x":"x","band":"x","cable":"x"},"backext":{"x":"x","band":"x","plate":"x"},"bench":{"x":"x","barbell":"barbell","cable":"x","dumbbell":"dumbbell","kettlebell":"kettlebell"},"bench_decline":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"bench_incline":{"x":"x","barbell":"barbell","cable":"x","dumbbell":"dumbbell"},"bridge":{"x":"x","barbell":"barbell"},"cablefly":{"x":"x","band":"band","cable":"x"},"cablerow":{"x":"x","cable":"x"},"calf":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"carry":{"x":"x","dumbbell":"x"},"chestpress":{"x":"x","band":"band","cable":"cable"},"crunch":{"x":"x","cable":"x","plate":"x"},"curl":{"x":"x","band":"band","barbell":"barbell","cable":"cable","dumbbell":"dumbbell","kettlebell":"kettlebell","plate":"plate"},"deadlift":{"x":"x","band":"x","barbell":"barbell","dumbbell":"dumbbell","kettlebell":"kettlebell"},"dip":{"x":"x"},"extrot":{"x":"x","band":"x","cable":"cable","dumbbell":"dumbbell"},"facepull":{"x":"x","band":"x","cable":"x"},"fly":{"x":"x","dumbbell":"x","kettlebell":"kettlebell"},"frontraise":{"x":"x","band":"x","barbell":"barbell","cable":"cable","dumbbell":"dumbbell","plate":"plate"},"hinge":{"x":"x","barbell":"barbell"},"hipthrust":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"invrow":{"x":"x"},"jack":{"x":"x"},"kickback_g":{"x":"x","cable":"cable"},"kickback_t":{"x":"x","cable":"cable","dumbbell":"x"},"lateral":{"x":"x","band":"band","cable":"cable","dumbbell":"x","kettlebell":"kettlebell"},"legcurl":{"x":"x","cable":"x","dumbbell":"x"},"legext":{"x":"x"},"legpress":{"x":"x"},"legraise":{"x":"x"},"lunge":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"neck":{"x":"x","band":"x","cable":"x","plate":"x"},"neck_ext":{"x":"x","band":"x","cable":"x","plate":"x"},"neck_lat":{"x":"x","band":"x","cable":"x","plate":"x"},"ohext":{"x":"x","band":"band","barbell":"barbell","cable":"cable","dumbbell":"x"},"ohp":{"x":"x","band":"x","barbell":"barbell","dumbbell":"dumbbell","kettlebell":"kettlebell"},"ohp_seated":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"plank":{"x":"x","barbell":"x","kettlebell":"x","plate":"x"},"pulldown":{"x":"x","band":"x","cable":"x"},"pullover":{"x":"x","dumbbell":"x"},"pullup":{"x":"x","band":"x"},"pushdown":{"x":"x","band":"band","cable":"x"},"pushup":{"x":"x"},"rdl":{"x":"x","barbell":"barbell","dumbbell":"dumbbell"},"reardelt":{"x":"x","cable":"cable","dumbbell":"x"},"row":{"x":"x","band":"x","barbell":"barbell","dumbbell":"dumbbell","kettlebell":"kettlebell"},"shrug":{"x":"x","barbell":"barbell","cable":"x","dumbbell":"dumbbell"},"sidebend":{"x":"x","cable":"cable","dumbbell":"x"},"skull":{"x":"x","barbell":"barbell","cable":"x","dumbbell":"dumbbell"},"squat":{"x":"x","band":"x","barbell":"barbell","dumbbell":"dumbbell","kettlebell":"kettlebell"},"stand":{"x":"x"},"straightarm":{"x":"x","cable":"x"},"swing":{"x":"x","cable":"cable","kettlebell":"x"},"tib":{"x":"x","band":"x","plate":"x"},"twist":{"x":"x","barbell":"x","cable":"cable","plate":"x"},"uprightrow":{"x":"x","barbell":"x","cable":"x","dumbbell":"dumbbell","kettlebell":"kettlebell"},"wrist":{"x":"x","barbell":"barbell","cable":"x","dumbbell":"dumbbell","plate":"plate"}};
function figPattern(e){
  const n=String(e&&e.name||'').toLowerCase(),eq=e&&e.eq;
  let p='stand';
  for(const r of FIG_RULES){if(r[0].test(n)){p=r[1];break;}}
  if(p==='curl_x')p=/leg|nordic/.test(n)?'legcurl':'curl';
  if(p==='kickback_x')p=/glute|donkey|hydrant/.test(n)?'kickback_g':'kickback_t';
  if(p==='ohp_x')p=/seated/.test(n)?'ohp_seated':'ohp';
  if(p==='bench'&&e.pri&&e.pri[0]==='fdelt')p='ohp';
  return p;
}
function figVariant(eq){
  return eq==='smith'?'barbell':({barbell:1,dumbbell:1,kettlebell:1,cable:1,band:1,plate:1})[eq]?eq:'x';
}
/* The second argument is the lifter's sex. It is read here rather than passed
   down from every caller so that a screen which forgets to pass it still
   draws the right figure; '' (not answered) keeps the one we have always
   drawn. */
function exFigBase(e,sex){
  const p=figPattern(e),vs=FIG_VAR[p];
  if(!vs)return null;
  const s=sex!==undefined?sex:(typeof SEX==='function'?SEX():'');
  return 'img/fig/'+(s==='f'?'f/':'')+p+'-'+(vs[figVariant(e&&e.eq)]||vs.x);
}
