/* Coach accounts for the screens' tests (ui/screen-coaching.js): the answers in the shapes worker/coaching.js gives
   (coach/me, coach/links, coach/athletes, …/summary, …/body, …/sessions/:sid, …/log), and each screen as the lint, the
   map and the pictures open it. Two made-up athletes and one coach, no real person. The week is the page's own week
   (weekStart(today())), so the tiles read the same on any day the tests run: what each field holds is worked out from
   the worker's rules in test/worker-coaching.test.js — done sessions, planned gym days, a planned day passed with
   nothing on it is missed. */
const W="var wk=weekStart(today()),D=function(i){return addDays(wk,i)},AT=Date.parse(addDays(today(),-40)+'T09:00:00Z');";
const GR=(o)=>JSON.stringify(Object.assign({training:false,progress:false,nutrition:false,body:false,recovery:false,supps:false,city:false},o));
const ME="{role:true,terms:1,termsNow:1,adult:true,profile:{bio:'',link:'',sports:['gym']},athletes:2,limit:50,coaches:1,coachesMax:3}";
/* the athlete's side: one coach, two of seven open */
const LINKS="{coaching:[],coaches:[{link:'L1',since:AT,from:null,grants:"+GR({training:true,progress:true})+",who:{name:'Mia Berg',handle:'miab'},bio:'Strength coach. Powerlifting and first meets.',url:'',lastRead:{cat:'training',at:AT+864e5*39}}]}";
const FW=(days,kcal,p,last)=>"{days:"+days+",kcal:"+kcal+",protein_g:"+p+",target:{kcal:2400,protein_g:160},last:"+last+"}";
/* a nutritionist's clients: protein low, nothing for days, within the goal, nothing yet (nutri 1-clients) */
const CLIENTS="{athletes:["+[['C1','Andrii P.','andp',FW(5,2390,99,'D(4)')],['C2','Petra V.','petv',FW(0,'null','null',"addDays(D(0),-3)")],['C3','Iryna L.','iryl',FW(7,2350,150,'D(4)')],['C4','Marta S.','mars',FW(0,'null','null','null')]]
  .map(([id,n,h,f])=>"{link:'"+id+"',who:{name:'"+n+"',handle:'"+h+"'},grants:"+GR({nutrition:true,body:true})+",food:"+f+"}").join(',')+"]}";
/* Anna: 2 of 4 planned (Mon, Wed done), Thu planned and passed when today is past Thu; a new report on Wed.
   Ola: nutrition and body only — a nutritionist's client, training shut. */
const WEEK="{done:2,planned:4,days:[D(0),D(2)],plannedDays:[D(0),D(2),D(3),D(5)],missed:[{date:D(3),name:'Lower'}],next:{date:D(5),name:'Full body'},last:D(2),report:{id:'s2',date:D(2),name:'Upper',done:13,sets:14}}";
const ATHLETES="{athletes:[{link:'A1',who:{name:'Anna Lind',handle:'annal'},grants:"+GR({training:true,progress:true,nutrition:true})+",week:"+WEEK+"},"+
  "{link:'A2',who:{name:'Ola Dahl',handle:'olad'},grants:"+GR({nutrition:true,body:true})+",food:"+FW(4,2308,99,'D(3)')+"},"+
  "{link:'A3',who:{name:'Sam Ek',handle:'same'},grants:"+GR({training:true})+",week:{done:1,planned:3,days:[D(0)],plannedDays:[D(0),D(1),D(4)],missed:[{date:D(1),name:'Legs'}],next:{date:D(4),name:'Push'},last:D(0),report:null}}]}";
const PROG="{lift:{id:'bench',name:'Bench press',weeks:[{wk:addDays(wk,-14),kg:117.2},{wk:addDays(wk,-7),kg:120},{wk:wk,kg:123.3}]},muscles:[{m:'chest',sets:8},{m:'triceps',sets:6},{m:'fdelt',sets:4}]}";
const FOOD="{days:4,list:[{date:D(0),kcal:2210,protein_g:104},{date:D(1),kcal:2480,protein_g:96},{date:D(2),kcal:2290,protein_g:101},{date:D(3),kcal:2252,protein_g:95}],target:{kcal:2400,protein_g:160}}";
const ONE="{link:'A1',who:{name:'Anna Lind',handle:'annal'},grants:"+GR({training:true,progress:true,nutrition:true})+",week:"+WEEK+",progress:"+PROG+",nutrition:"+FOOD+"}";
const OLA="{link:'A2',who:{name:'Ola Dahl',handle:'olad'},grants:"+GR({nutrition:true,body:true})+",nutrition:"+FOOD+",body:{weighins:[{date:D(3),kg:86.2},{date:addDays(D(3),-7),kg:86.6},{date:addDays(D(3),-14),kg:87.1}],tape:[]}}";
/* one workout: bench 4 × 6–8 RIR 2, the last set under the range; a row with a missed set */
const SESS="{id:'s2',date:D(2),name:'Upper',duration_min:62,note:null,done:13,sets:14,notes:[],exercises:["+
  "{i:0,id:'bench',name:'Bench press',plan:{lo:6,hi:8,rir:2},note:null,sets:[{kg:100,reps:8,rir:2},{kg:100,reps:7,rir:2},{kg:100,reps:6,rir:1},{kg:100,reps:5,rir:0}]},"+
  "{i:1,id:'row',name:'Barbell row',plan:{lo:8,hi:10,rir:2},note:'Grip slipped',sets:[{kg:70,reps:10,rir:2},{kg:70,reps:9,rir:2},{missed:true}]},"+
  "{i:2,id:'ohp',name:'Overhead press',plan:null,note:null,sets:[{kg:45,reps:8,rir:2},{kg:45,reps:8,rir:2},{kg:45,reps:7,rir:1}]}]}";
const LOG="{rows:[{cat:'training',what:'week',at:AT+864e5*39},{cat:'progress',what:'8 weeks',at:AT+864e5*39},{cat:'training',what:'session',at:AT+864e5*38}]}";
const IN="CL().token='t';CL().user={handle:'tester',name:'Tester'};";
const cg=(o)=>W+"CG={me:"+ME+",links:"+LINKS+",athletes:"+(o&&o.clients?CLIENTS:ATHLETES)+",one:{A1:"+ONE+",A2:"+OLA+"},sess:{'A1/s2':"+SESS+"},log:{L1:"+LOG+"},peek:"+(o&&o.peek||'null')+",inv:"+(o&&o.inv||'null')+",grade:{},ask:{}};";
/* the stack each screen is reached by: Settings › Coaching › … (mid: the screens between, as [screen, params]) */
const at=(s,p,mid)=>"TAB='me';NAV=[{screen:'settings',params:{}},{screen:'coaching',params:{}}"+(mid||[]).map(([m,q])=>",{screen:'"+m+"',params:"+(q||'{}')+"}").join('')+(s?",{screen:'"+s+"',params:"+(p||'{}')+"}":'')+'];';
const SCREENS=[
  {id:'coaching hub',go:IN+cg()+at()},
  {id:'coaching my coach',go:IN+cg()+at('coachLink',"{id:'L1'}")},
  {id:'coaching log',go:IN+cg()+at('coachLog',"{id:'L1'}",[['coachLink',"{id:'L1'}"]])},
  {id:'coaching add',go:IN+cg({peek:"{raw:'x',tok:'0123456789abcdef0123456789abcdef',as:'coach',who:{name:'Mia Berg',handle:'miab'},bio:'Strength coach.',cats:[]}"})+at('coachAdd')},
  {id:'coaching terms',go:IN+cg()+at('coachTerms')},
  {id:'coaching invite',go:IN+cg({inv:"'0123456789abcdef0123456789abcdef'"})+at('coachInvite')},
  {id:'coaching athletes',go:IN+cg()+at('coachAthletes')},
  {id:'coaching clients',go:IN+cg({clients:1})+at('coachAthletes')},
  {id:'coaching athlete',go:IN+cg()+at('coachAthlete',"{id:'A1'}",[['coachAthletes']])},
  {id:'coaching client',go:IN+cg()+at('coachAthlete',"{id:'A2'}",[['coachAthletes']])},
  {id:'coaching session',go:IN+cg()+at('coachSession',"{id:'A1',sid:'s2'}",[['coachAthletes'],['coachAthlete',"{id:'A1'}"]])},
];
module.exports={SCREENS,cg,at,IN};
