/* The English text of the page's demos; the Ukrainian twin is uk.js, key for key. The page's own headings are in en/index.html. */
const TX=(()=>{
const S='\u00a0',one=(n,a,b)=>n===1?a:b;
const sets=n=>n+S+one(n,'set','sets'),weeks=n=>n+S+one(n,'week','weeks');
const hm=m=>Math.floor(Math.round(m)/60)+S+'h '+Math.round(m)%60+S+'min';
const D=['28 Sep','5 Oct','12 Oct','19 Oct','26 Oct','2 Nov','9 Nov','16 Nov','23 Nov','30 Nov','7 Dec'];
const MO=['January','February','March','April','May','June','July','August','September','October','November','December'];
return{dec:'.',th:',',pct:'%',sets,hm,
g:n=>n+S+'g',min:n=>n+S+'min',less:'Less',more:'More',added:'Added',
/* the first screen */
sport:[['Gym','The app tells you what to lift in the\u00a0next set and starts the rest timer for\u00a0you.'],
['Cycling','Intervals with a\u00a0target for every step. And the gym knows your legs have already worked.'],
['Running','A\u00a0pace for every step, set to your level and nobody else’s.'],
['Swimming','Back, shoulders, chest. After the pool, the app counts them in\u00a0the\u00a0gym.'],
['Triathlon','<span class="tag">In the works</span>Swim, bike and run in\u00a0one plan.']],
/* muscles and the growth zone */
m:{chest:'Chest',fdelt:'Front delts',sdelt:'Side delts',rdelt:'Rear delts',biceps:'Biceps',triceps:'Triceps',forearm:'Forearms',abs:'Abs',quads:'Quads',adduct:'Adductors',calves:'Calves',traps:'Traps',back:'Back',glutes:'Glutes',hams:'Hamstrings'},
perWeek:n=>one(n,'set','sets')+' a week',inZone:()=>'of 10 muscles in\u00a0the\u00a0growth zone',
zNone:lo=>`Nothing yet this week. ${sets(lo)} to reach the growth zone.`,zLow:n=>`${n}${S}more ${one(n,'set','sets')} to reach the growth zone.`,zIn:n=>n?`In the growth zone. Room for up to ${n}${S}more ${one(n,'set','sets')}.`:'In the growth zone, right at the top.',zOver:'Close to the ceiling. Do not add: hold or cut back.',zAbove:'Too much: your body cannot recover in time. Cut back.',
/* food */
left:'kcal left',over:'kcal over target',ways:['Barcode','Label','Mine','Ready-made'],waysA:['Barcode scan','Label scan','My recipes','Ready-made recipes'],
seeking:'Looking for a barcode',found:'Found',
label:[['Energy','372 kcal','Calories'],['Fat','7.0 g','Fat'],['of which saturates','1.3 g'],['Carbohydrate','58.7 g','Carbs'],['of which sugars','1.1 g'],['Fibre','10.0 g'],['Protein','13.5 g','Protein'],['Salt','0.02 g']],
ing:[['Rolled oats','Oats'],['Yogurt 1.5%','Yogurt'],['Banana','Banana'],['Blueberries','Blueberries'],['Peanut butter','Peanut butter']],none:'none',
save:'Save to my recipes',saved:'Saved',toDay:'Add to today',
dish:['Shakshuka with toast','Salmon with mash','Syrnyky with berries','Chicken with rice and broccoli','Spinach omelette'],
/* running and the calendar */
wo:['Threshold','Short','Endurance','Recovery'],step:{warm:'Warm-up',cool:'Cool-down',fast:'Fast',vfast:'Very fast',calm:'Easy',even:'Steady',easy:'Easy'},
pace:(n,m,r)=>`<b>${r}</b>${n}, ${m}${S}min. Pace per km`,paceA:(n,m,r)=>`${n}, ${m} ${one(m,'minute','minutes')}, ${r} per kilometre`,perKm:p=>p+' per kilometre',
race:'Race',pauses:['No break','2 days','3 days','7 days'],plan0:'Four weeks to race day. The numbers are minutes of running.',plan:g=>`Race day stays put. ${g}${S}easy ${one(g,'run','runs')} dropped, the rest moved.`,
/* the exercise card */
ex:[{n:'Bench Press',why:'Last time your best set was 7. So it is the same weight and one more rep.'},
{n:'Dumbbell Bench Press',d:'The same muscles, but each arm works on its own. The weight is for one dumbbell.',why:'Last time your best set was 7. Same weight, one more rep.'},
{n:'Machine Chest Press',d:'Chest and triceps, with no bar to hold. Handy when you train without a spotter.',why:'Last time you had more in reserve than planned. So the weight is already one step up.'},
{n:'Incline Bench Press',d:'More work for the upper chest and front delts.',why:'Last time your best set was 7. One more rep at this weight.'}],
exMine:'The exercise from your plan.',rest:t=>'Rest '+t,restA:', change',swap:'Replace',hurts:'It hurts',note:'Note',close:'Close',
swapT:'Replace with',swapP:'Your strength is tracked for each exercise separately, so a swap does not spoil your history.',
hurtT:'It hurts',hurtA:'What to do with the exercise',hurt0:'Choose what to do with the exercise. The sets you have done stay.',hurtDoc:' If the pain is strong or does not go away, see a doctor.',hurtGo:'Show a replacement',
hurt:[['Stop','The sets left are gone. The app will not suggest this exercise until you take the mark off.'],['Replace','Another exercise takes over the sets left. The app will not suggest this one until you take the mark off.'],['Mark the place','The app leaves out the exercises where this place does the main work. For the bench press that is chest and ribs. Exercises where it only helps stay.']],
noteT:'Exercise note',noteP:'For example: bench on the third hole',noteS:'Save',
of:(a,b)=>`${a} of ${b}`,goal:w=>`Target: ${w} kg × 8 · 2 in reserve`,
adWarm:'The warm-up is logged separately and does not count towards strength.',ad0:'Tick off the first set when you finish it.',adLeft:n=>`${sets(n)} to go.`,
adUp:(w,r)=>`Target met. Next time, more weight: ${w}${S}kg × ${r}.`,adSame:(w,r)=>`Next time, the same weight: ${w}${S}kg × ${r}.`,adDown:(w,r)=>`It was harder than planned. Next time, a little lighter: ${w}${S}kg × ${r}.`,
warmL:'W',warmN:'Warm-up',setN:n=>'Set '+n,toWork:'. Make it a working set',toWarm:'. Make it a warm-up',
kgA:w=>w+' kg, change',repA:r=>`${r} ${one(r,'rep','reps')}, change`,resA:q=>`${q} in reserve, change`,doneA:' done',
kg:'kg',kgN:'weight',rep:r=>one(r,'rep','reps'),repN:'reps',lessOf:'Less: ',moreOf:'More: ',resQ:'How many reps did you have left?',resG:'Reps in reserve',del:'Delete set',
caps:[['A ready-made program or your own','9 programs to choose from. Build your own, or bring one from Hevy, a PDF, a photo or a spreadsheet.'],['Machine taken?','The app suggests a replacement for the same muscles and explains why it picked it.'],['Something hurts?','Stop the exercise or replace it. The app will not suggest it again until you take the mark off.'],['No signal?','Your sets are saved on the phone and reach your account once you are back online.']],
/* cycling */
bst:{warm:'Warm-up',fast:'Fast',calm:'Easy',cool:'Cool-down'},bNow:(a,b)=>`target ${a}–${b}${S}W`,watts:(n,w)=>`${n}, ${w} ${one(w,'watt','watts')}`,
bseg:['Intervals','Best','Load'],bnote:['An example of a 47-minute workout. The light bands are the target, the line is an example ride.','The best average power for each length of time: a sprint, a climb, a long ride.','One hour as hard as you can go is 100. The lighter week after hard ones is there on purpose.'],
best:{name:'Best power',l:['W for 5 seconds','W for 1 minute','W for 5 minutes','W for 20 minutes','W for 1 hour'],ax:['5 s','1 min','5 min','20 min','1 h']},
load:{name:'Load per week',l:D.map(d=>'week of '+d),ax:['28 September','13 December']},
/* swimming */
per100:p=>p+' per 100 metres',swim:(a,b,m)=>`Target for each interval: ${a}–${b} per 100${S}m. That is about ${m}${S}m in 5 minutes.`,
/* words on the charts themselves */
mt:'m',bl:['target','ride'],kind:{e:'easy',l:'long',h:'fast'},goalR:'meaning you could do 2 more',dot:'Dot: one day',recL:['legs still resting','upper body still resting'],
/* charts and patterns */
cseg:['Strength','Weight','Load','Sleep'],sample:' Example data.',
str:{name:'Strength',on:'Bench press: your estimated one-rep max',l:MO.map(m=>'kg, '+m),ax:['January','June','December'],nt:'Bench press: your estimated one-rep max. The best result of each month.'},
wt:{name:'Weight',l:Array.from({length:13},(_,i)=>i===12?'kg this week':'kg, '+weeks(12-i)+' ago'),ax:['12 weeks ago','today'],nt:'Daily jumps do not matter. The app works out how your weight changes in a week.'},
loadN:'How much work the week held: gym, cycling, running and swimming together. One hour as hard as you can go is 100.',
sleep:{name:'Sleep',l:Array.from({length:16},(_,i)=>i===15?'last night':(15-i)+S+one(15-i,'night','nights')+' earlier'),ax:['15 nights earlier','last night'],nt:'The app compares the night with your own usual and with 7 hours.'},
pt:[{n:'Sleep',up:'Higher: stronger',a:'under 6 h of sleep',b:'7 h of sleep or more',t:(a,b)=>`After nights of 7 hours or more, your strength is ${b} against the session before. After nights under 6 hours, ${a}.`},
{n:'Caffeine',up:'Higher: longer sleep',a:'late caffeine',b:'other days',t:(a,b)=>`When your last caffeine is less than 8 hours before bed, you sleep ${a}. On other days, ${b}.`},
{n:'Stress',up:'Higher: longer sleep',a:'a stressful day',b:'a calm day',t:(a,b)=>`After high-stress days you sleep ${a}, after calm ones ${b}.`}],
quiet:'Not enough data yet to say anything.',weeksA:n=>weeks(n),
/* recovery */
rseg:['Ride 2:08','Long run','Easy ride','Pool'],hoursA:h=>h+' '+one(h,'hour','hours'),
recUp:h=>`<b>Your upper body needs ${h}${S}h more rest.</b> Legs are the better choice today.`,recLeg:h=>`<b>Your legs need ${h}${S}h more rest.</b> Upper body is the better choice today.`,recUpOk:'<b>Your upper body is about ready.</b> You can train as planned.',recLegOk:'<b>Your legs are about ready.</b> You can train as planned.',
/* install */
dev:['iPhone','Android','Computer'],ins:[['Tap Share in Safari','Choose “Add to Home Screen”','Tap Add and sign in'],['Open the app in Chrome','Choose “Install” in the browser menu','Sign in to your account']],
gseg:['Running','Triathlon','Cycling']};
})();
