/* OVERHUMAN — writes the training history of a lifter who does not exist, in the columns of Hevy's own exports:
   test/fixtures/made/hevy-full.csv (workout_data.csv), hevy-measures.csv (measurement_data.csv) and hevy-nine.csv, a
   short history of nine workouts with no RPE at all.

     node scripts/make-fixture-hevy.js            writes the files
     require('./make-fixture-hevy.js').make()     → {name: text}, for test/made-fixtures.test.js

   One seed, and the numbers below. The lifter is a man of 176 cm. The year, as the script lays it out:
     14 Apr – 29 Jun 2025   five days a week, no RPE; pull-ups on the assisted machine
     30 Jun – 28 Sep        six-day blocks of five weeks, RPE from August; the same cable row on two handles in one day
     29 Sep – 21 Dec        a cut: the big lifts go down through October, then hold; RPE on most sets
     22 Dec –  3 Jan 2026   nothing (13 days)
      4 Jan – 26 Apr        push, pull, legs, upper and weak points; no RPE; weighted pull-ups, a heavy single
   What the format does and the tests need: newest workout first; the warm-up as a timed row; warm-up, drop and failure
   rows; an RPE of 6 to 10 with halves, on some sets only; empty weights on bodyweight rows and 0 on others; a pair of
   machines as a superset; a carry logged in kilometres; one title in a workout twice; titles with slashes, brackets and
   double spaces; a name an app day keeps while its words change. */
const fs=require('fs'),path=require('path');
const OUT=path.join(__dirname,'..','test','fixtures','made'), SEED=4117;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dice(seed){let s=seed%2147483647;const u=()=>(s=s*16807%2147483647)/2147483647;
  return{u,int:(a,b)=>a+Math.floor(u()*(b-a+1)),pick:a=>a[Math.floor(u()*a.length)],
    g:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
const DAY=864e5, at=(y,m,d)=>Date.UTC(y,m-1,d);
const stamp=(t,min)=>{const d=new Date(t+min*6e4);return d.getUTCDate()+' '+MON[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+
  String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')};

/* title: [what one rep would be at the start, kg; the step of the weights; reps low, reps high; sets; warm-ups; c = a big lift] */
const L={
  'Bench Press (Barbell)':[92,2.5,5,8,3,3,'c'], 'Incline Bench Press (Barbell)':[78,2.5,6,10,3,3,'c'], 'Bench Press (Dumbbell)':[38,2,8,12,3,2,'c'],
  'Incline Bench Press (Dumbbell)':[33,2,8,12,3,1,'c'], 'Bench Press - Close Grip (Barbell)':[80,2.5,6,10,3,2,'c'], 'Chest Press (Machine)':[84,5,8,12,3,1,'c'],
  'Incline Bench Press (Smith Machine)':[80,2.5,8,12,3,2,'c'], 'Cable Fly Crossovers':[24,1.25,12,15,3,0], 'Chest Dip':[0,0,8,14,3,0,'c'],
  'Triceps Dip (Weighted)':[20,2.5,6,9,3,1,'c'], 'Seated Shoulder Press (Machine)':[66,4.5,8,12,3,1,'c'], 'Seated Overhead Press (Barbell)':[56,2.5,5,8,3,2,'c'],
  'Shoulder Press (Dumbbell)':[29,2,8,12,3,1,'c'], 'Shoulder Press (Machine Plates)':[62,5,8,12,3,1,'c'],
  'Lateral Raise (Dumbbell)':[15.5,1,12,16,3,0], 'Single Arm Lateral Raise (Cable)':[9.6,1.25,12,16,3,0], 'Lateral Raise (Cable)':[10,1.25,12,15,3,0],
  'Front Raise (Barbell)':[31,2.5,10,12,3,0], 'Front Raise (Cable)':[20,2.5,10,12,3,0], 'Face Pull':[41,2.5,12,18,3,0],
  'Rear Delt Reverse Fly (Cable)':[9,1.25,12,16,3,0], 'Rear Delt Reverse Fly (Dumbbell)':[12,1,12,15,3,0], 'Reverse Fly Single Arm (Cable)':[8,1.25,12,15,3,0],
  'Bent Over Row (Barbell)':[88,2.5,6,10,3,2,'c'], 'Iso-Lateral Row (Machine)':[104,5,8,12,3,2,'c'], 'Dumbbell Row':[46,2,8,12,3,1,'c'],
  'Seated Cable Row - V Grip (Cable)':[84,4.5,8,12,3,1,'c'], 'Seated Cable Row - Bar Wide Grip':[80,4.5,8,12,2,0,'c'], 'T Bar Row':[72,5,8,12,3,1,'c'],
  'Landmine Row':[60,5,8,12,3,1,'c'], 'Chest Supported Incline Row (Dumbbell)':[34,2,10,12,3,1,'c'],
  'Lat Pulldown (Cable)':[78,4.5,8,12,3,1,'c'], 'Lat Pulldown (Machine)':[86,5,8,12,3,1,'c'], 'Lat Pulldown - Close Grip (Cable)':[80,4.5,8,12,3,1,'c'],
  'Single Arm Lat Pulldown':[37,2.5,10,12,3,0], 'Straight Arm Lat Pulldown (Cable)':[35,2.5,12,15,3,0],
  'Shrug (Smith Machine)':[122,10,12,16,3,1], 'Shrug (Dumbbell)':[48,2,12,15,3,0], 'Shrug (Machine)':[110,10,12,15,3,0], 'Shrug (Cable)':[70,5,12,15,3,0],
  'Squat (Smith Machine)':[118,5,6,10,3,3,'c'], 'Squat (Barbell)':[108,2.5,5,8,3,3,'c'], 'Front Squat':[82,2.5,5,8,3,2,'c'], 'Belt Squat (Machine)':[128,20,8,12,3,1,'c'],
  'Leg Press (Machine)':[236,10,8,12,3,2,'c'], 'Leg Extension (Machine)':[76,5,10,15,3,1], 'Walking Lunge (Dumbbell)':[24,2,0,0,4,0,'c'],
  'Romanian Deadlift (Barbell)':[108,10,6,10,3,2,'c'], 'Deadlift (Barbell)':[138,5,3,5,3,3,'c'], 'Seated Leg Curl (Machine)':[69,4.5,8,13,3,1],
  'Back Extension (Weighted Hyperextension)':[22,2.5,10,15,3,0], 'Hip Thrust (Machine)':[130,10,8,12,3,1,'c'], 'Hip Adduction (Machine)':[82,5,12,15,3,0], 'Hip Abduction (Machine)':[78,5,12,15,3,0],
  'Standing Calf Raise (Smith)':[112,10,10,15,3,0], 'Calf Press (Machine)':[172,10,12,15,3,0], 'Seated Calf Raise':[58,5,12,15,3,0],
  'Overhead Triceps Extension (Cable)':[35,2.5,10,14,3,1], 'Triceps Pushdown':[41,2.5,10,14,3,0], 'Triceps Rope Pushdown':[36,2.5,10,15,3,0],
  'Single Arm Triceps Pushdown (Cable)':[16,1.25,12,15,2,0], 'Triceps Kickback (Cable)':[9,1.25,12,15,3,0], 'Skullcrusher (Barbell)':[42,2.5,8,12,3,1], 'Skullcrusher (Dumbbell)':[15,1,10,12,3,0],
  'Hammer Curl (Dumbbell)':[21,1,8,12,3,0], 'Seated Incline Curl (Dumbbell)':[16.5,1,8,12,3,0], 'Bicep Curl (Cable)':[36,2.5,10,14,3,0], 'Bicep Curl (Barbell)':[43,2.5,8,12,3,0],
  'Bicep Curl (Dumbbell)':[18,1,8,12,3,0], 'EZ Bar Biceps Curl':[41,2.5,8,12,3,0], 'Preacher Curl (Machine)':[39,2.5,8,12,3,0], 'Preacher Curl (Barbell)':[35,2.5,8,12,3,0],
  'Behind the Back Curl (Cable)':[17,1.25,10,14,3,0], 'Zottman Curl (Dumbbell)':[14,1,10,12,3,0], 'Reverse Curl (Barbell)':[33,2.5,10,14,3,0], 'Reverse Curl (Dumbbell)':[13,1,12,15,3,0],
  'Seated Palms Up Wrist Curl':[36,2.5,12,18,3,0], 'Seated Wrist Extension (Barbell)':[22,2.5,12,18,3,0],
  'Lying Neck Curls (Weighted)':[16.5,1.25,15,20,3,0], 'Lying Neck Extension (Weighted)':[19.5,1.25,15,20,3,0],
  'Cable Crunch':[62,4.5,10,15,3,1], 'Decline Crunch (Weighted)':[14,2.5,10,15,3,0], 'Torso Rotation':[52,5,12,15,4,0], 'Hanging Leg Raise':[0,0,8,14,3,0], 'Ab Wheel':[0,0,8,12,3,0],
  'External Rotation':[9,1,12,15,3,1], 'Pull Up (Weighted)':[15,2.5,5,8,3,1,'c'], 'Pull Up (Assisted)':[0,0,7,10,3,0,'c'], 'Dead Hang':[0,0,0,0,3,0], 'Plank':[0,0,0,0,2,0]};

/* the days of each stretch of the year: letters pick from the lists, * comes every week, the rest in turn */
const D={
  up1:['Bench Press (Barbell)*','Seated Cable Row - V Grip (Cable)*','Seated Shoulder Press (Machine)*','Lat Pulldown (Cable)|Lat Pulldown (Machine)|Lat Pulldown - Close Grip (Cable)','Lateral Raise (Dumbbell)*','Overhead Triceps Extension (Cable)*','Hammer Curl (Dumbbell)*','Face Pull*'],
  lo1:['Squat (Smith Machine)*','Romanian Deadlift (Barbell)*','Leg Extension (Machine)*','Seated Leg Curl (Machine)*','Standing Calf Raise (Smith)*','Hip Adduction (Machine)*','Hip Abduction (Machine)*','Cable Crunch*'],
  up2:['Incline Bench Press (Barbell)*','Iso-Lateral Row (Machine)*','Bench Press (Dumbbell)*','Single Arm Lateral Raise (Cable)*','Skullcrusher (Barbell)|Triceps Pushdown','Seated Incline Curl (Dumbbell)*','Shrug (Smith Machine)*'],
  lo2:['Leg Press (Machine)*','Seated Leg Curl (Machine)*','Belt Squat (Machine)|Front Squat|Leg Extension (Machine)|Belt Squat (Machine)','Back Extension (Weighted Hyperextension)*','Calf Press (Machine)|Seated Calf Raise|Calf Press (Machine)','Hanging Leg Raise|Ab Wheel|Hanging Leg Raise|Decline Crunch (Weighted)'],
  arm:['Bench Press - Close Grip (Barbell)|Skullcrusher (Barbell)','Bicep Curl (Cable)|EZ Bar Biceps Curl|Preacher Curl (Machine)|Bicep Curl (Barbell)','Triceps Rope Pushdown|Triceps Kickback (Cable)','Behind the Back Curl (Cable)|Preacher Curl (Barbell)|Zottman Curl (Dumbbell)','Reverse Curl (Barbell)*','Seated Palms Up Wrist Curl*','Seated Wrist Extension (Barbell)*','Lying Neck Curls (Weighted)*','Lying Neck Extension (Weighted)*','Cable Crunch*'],
  uh:['Incline Bench Press (Barbell)*','Bent Over Row (Barbell)*','Bench Press (Dumbbell)*','Seated Cable Row - V Grip (Cable)*','ROW2','Overhead Triceps Extension (Cable)*','Seated Incline Curl (Dumbbell)*','Shrug (Smith Machine)*'],
  lh:['Squat (Smith Machine)*','Romanian Deadlift (Barbell)*','Seated Leg Curl (Machine)*','Leg Press (Machine)*','Standing Calf Raise (Smith)*','Cable Crunch*'],
  ul:['Bench Press (Dumbbell)*','Iso-Lateral Row (Machine)*','Seated Shoulder Press (Machine)*','Dumbbell Row*','Cable Fly Crossovers*','Single Arm Lat Pulldown|Straight Arm Lat Pulldown (Cable)','Lateral Raise (Dumbbell)*','Triceps Pushdown*'],
  ll:['Belt Squat (Machine)*','Leg Extension (Machine)*','Seated Leg Curl (Machine)*','Back Extension (Weighted Hyperextension)*','Calf Press (Machine)*','Hip Adduction (Machine)*','Hip Abduction (Machine)*'],
  ac:['Skullcrusher (Barbell)*','Hammer Curl (Dumbbell)*','Overhead Triceps Extension (Cable)*','Reverse Curl (Barbell)*','Seated Palms Up Wrist Curl*','Lying Neck Curls (Weighted)*','Lying Neck Extension (Weighted)*','Cable Crunch|Ab Wheel|Hanging Leg Raise'],
  wp:['Incline Bench Press (Barbell)*','Single Arm Lateral Raise (Cable)*','Rear Delt Reverse Fly (Cable)|Reverse Fly Single Arm (Cable)|Face Pull','Shrug (Smith Machine)*','Cable Fly Crossovers*','Dead Hang*','Lying Neck Curls (Weighted)*','Lying Neck Extension (Weighted)*','External Rotation|Torso Rotation|Rear Delt Reverse Fly (Dumbbell)'],
  push:['Bench Press (Barbell)*','Bench Press (Dumbbell)*','Seated Shoulder Press (Machine)|Seated Overhead Press (Barbell)|Shoulder Press (Dumbbell)|Shoulder Press (Machine Plates)','Chest Dip*','Single Arm Lateral Raise (Cable)*','Overhead Triceps Extension (Cable)*','Cable Fly Crossovers*'],
  pull:['Bent Over Row (Barbell)*','Pull Up (Weighted)*','Iso-Lateral Row (Machine)*','Seated Cable Row - Bar Wide Grip|T Bar Row|Landmine Row|Chest Supported Incline Row (Dumbbell)','Face Pull*','Hammer Curl (Dumbbell)*','Seated Incline Curl (Dumbbell)*','Lying Neck Extension (Weighted)*'],
  legs:['Squat (Smith Machine)*','Leg Press (Machine)*','Seated Leg Curl (Machine)*','Leg Extension (Machine)*','Standing Calf Raise (Smith)*','Hip Adduction (Machine)*','Cable Crunch*'],
  up:['Incline Bench Press (Barbell)|Incline Bench Press (Smith Machine)|Incline Bench Press (Dumbbell)|Chest Press (Machine)','Dumbbell Row*','Lat Pulldown (Cable)*','Bench Press (Dumbbell)*','Lateral Raise (Cable)|Lateral Raise (Dumbbell)','Triceps Pushdown*','Bicep Curl (Dumbbell)|Bicep Curl (Cable)','Shrug (Dumbbell)|Shrug (Machine)|Shrug (Cable)'],
  weak:['Bench Press - Close Grip (Barbell)*','Hip Thrust (Machine)|Triceps Dip (Weighted)|Front Raise (Barbell)|Front Raise (Cable)','Single Arm Lateral Raise (Cable)*','Reverse Curl (Barbell)|Reverse Curl (Dumbbell)','Seated Palms Up Wrist Curl*','Single Arm Triceps Pushdown (Cable)|Skullcrusher (Dumbbell)','Lying Neck Curls (Weighted)*','Plank|Decline Crunch (Weighted)|Hanging Leg Raise']};
/* extra movements logged once, on these days */
const ONCE={'2026-02-06':['Deadlift (Barbell)'],'2026-03-20':['Squat (Barbell)'],'2025-05-30':['Walking Lunge (Dumbbell)']};

/* Sets written out by hand, the cases the tests need: a day's movement, 'kg×reps', @ its RPE, w a warm-up, d a drop. */
const SCENE={
  'Bench Press (Barbell)':{
    '2025-05-12':'w40×15 w60×10 85×4 85×4 72.5×8 70×13', '2025-05-19':'w40×15 w60×10 85×4 90×2 77.5×7 72.5×9',
    '2026-03-16':'w40×15 w60×10 w80×6 97.5×1 80×5 80×5', '2026-03-30':'w40×15 w60×10 80×6 77.5×7',
    '2026-04-06':'w40×15 w60×10 82.5×9 80×8', '2026-04-13':'w40×15 w60×10 82.5×9 80×7'},
  'Deadlift (Barbell)':{'2026-02-06':'w60×10 w80×6 w100×3 120×5 127.5×2'},
  'Overhead Triceps Extension (Cable)':{
    '2025-04-14':'w30×12 60×9 60×8', '2025-04-21':'w30×12 60×9 60×9', '2025-04-28':'w30×12 60×10 60×9', '2025-05-05':'w30×12 60×11 60×8',
    '2025-05-12':'w25×12 50×13 50×11', '2025-05-19':'w25×12 50×13 50×10', '2025-05-26':'w25×12 50×6', '2025-06-02':'32.5×10 32.5×9',
    '2025-06-09':'50×12 50×10', '2025-06-16':'50×11 50×9', '2025-06-23':'27.5×11 27.5×9', '2025-06-30':'32.5×9 32.5×8', '2025-07-07':'27.5×12 27.5×10', '2025-08-08':'w17.5×12 25×12@8 25×11@8', '2025-08-16':'25×12@8.5 25×10@9',
    '2025-11-17':'30×13 32.5×9 d30×10 d22.5×6', '2025-12-01':'32.5×10@8 32.5×9@8.5', '2025-12-15':'32.5×9 30×11'},
  'Lateral Raise (Dumbbell)':{'2025-06-09':'12×13 14×13 12×13'},
  'Face Pull':{'2025-06-23':'30×15 d35×14 d25×12'},
  'Pull Up (Assisted)':{                                                        // the weight is the help: less of it is better
    '2025-05-08':'16×9 16×10 16×9', '2025-05-15':'16×10 16×9 16×8', '2025-05-22':'16×8 16×9 16×10', '2025-06-19':'16×9 16×8 22.5×8'},
  'Rear Delt Reverse Fly (Cable)':{'2025-08-16':'d7.5×14 6.25×15 6.25×13'},
  /* two weeks of August with an RPE on the sets a five-week block is judged by */
  'Shrug (Smith Machine)':{'2025-08-09':'w60×12 100×17@9 90×17@7 90×19@8', '2025-08-16':'w60×12 100×15@8 100×15@9 80×17@9', '2025-08-18':'80×18@9 80×17@9'},
  'Single Arm Lateral Raise (Cable)':{'2025-07-26':'4.5×22 4.5×20 2.3×30', '2025-08-09':'6.8×14@8 6.8×14@9 6.8×11@8', '2025-08-16':'6.8×14 9×7@10 6.8×9@10 4.5×14@9 4.5×13@8'},
  'Hammer Curl (Dumbbell)':{'2026-01-20':'w10×6 15×12 15×10 15×9', '2026-04-07':'w10×6 15×11 15×10 15×9', '2025-08-08':'17×11@8 17×10@8.5', '2025-08-16':'16×10@8 16×9@8.5'},
  'Romanian Deadlift (Barbell)':{'2025-05-20':'w50×10 70×13 70×12 70×11', '2025-07-29':'w50×10 w70×6 100×4 90×6 90×6', '2025-08-05':'w50×12 w70×8 90×11@7 90×10@8', '2025-08-12':'w50×12 w70×8 90×12@8 90×11@8.5 80×12@8'},
  'Bench Press - Close Grip (Barbell)':{'2025-05-24':'w30×12 w45×8 62.5×8 62.5×7 60×8 d45×9'},
  'Chest Press (Machine)':{'2025-06-05':'w5×59 w9×64 14×71 14×68 14×66'},                       // the weight typed as the reps
  'Hip Thrust (Machine)':{'2025-08-07':'100×10@7.5 100×9@8 100×9@8.5'},
  'Belt Squat (Machine)':{'2025-05-16':'60×20 60×19 60×18', '2025-07-17':'w80×6 120×4 100×9 100×8'},
  'Hip Adduction (Machine)':{'2025-08-07':'55×14@7.5 55×13@8 55×12@8'},
  'Lying Neck Curls (Weighted)':{'2025-08-09':'10×19@7 10×18@7.5 10×17@8', '2025-08-11':'10×20@8 10×18@8.5'},
  'Lying Neck Extension (Weighted)':{'2025-08-09':'12.5×18@7 12.5×17@7.5 12.5×16@8', '2025-08-11':'12.5×19@8 12.5×17@8.5'},
  'Seated Palms Up Wrist Curl':{'2025-08-08':'20×41@10 20×33@10'},
  'Seated Cable Row - V Grip (Cable)':{'2025-09-08':'w40.5×10 71×8@10 57×13@8', '2025-09-15':'w40.5×10 71×9 67.5×10'},
  'Seated Cable Row - Bar Wide Grip':{'2025-07-14':'72×9 67.5×10', '2025-09-08':'72×7@9 57×13@9 57×11@8'},
  'Bench Press (Dumbbell)':{
    '2025-07-14':'w5×20 w20×10 w28×6 36×9 36×8 34×10@10', '2026-03-09':'w16×10 28×8 26×10', '2026-03-16':'w16×10 26×10@7 26×9@8', '2026-03-23':'w16×10 28×9@8.5 26×10@8',
    '2026-03-30':'w16×10 26×10 26×9', '2026-04-06':'w16×10 28×9 28×8', '2026-04-10':'w16×10 26×10 26×9'}};
const SCENES={}; Object.keys(SCENE).forEach(ex=>Object.keys(SCENE[ex]).forEach(d=>{(SCENES[d]=SCENES[d]||[]).push(ex)}));
/* a week trained whole, then a week with two days missed */
const ALLWEEK=['2025-08-04','2025-08-05','2025-08-06','2025-08-07','2025-08-08','2025-08-09','2025-08-11','2025-08-12','2025-08-13','2025-08-16','2025-08-18'], REST=['2025-08-14','2025-08-15'];
const LEFT_OUT={'2025-08-08':/Neck/, '2025-08-09':/Torso/};

/* the pins of a pound stack, as Hevy writes them in kilograms */
const PINS={'Single Arm Lateral Raise (Cable)':[2.3,4.5,6.8,9,11.3,14]};

const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
/* how strong the lifter is on day t against the figures above: a big lift (c) and a small one */
function strength(t,big){
  const a=at(2025,4,14), top=at(2025,9,28), low=at(2025,11,1), back=at(2026,1,4), end=at(2026,4,26);
  if(t<=top)return lerp(0.96,big?1.10:1.12,(t-a)/(top-a));
  if(t<=low)return lerp(big?1.10:1.12,big?0.95:1.10,(t-top)/(low-top));
  if(t<=back)return big?0.95:1.10;
  return lerp(big?1.0:1.09,big?1.13:1.16,(t-back)/(end-back));
}
/* [weekday, 0 = Monday; the day's key; its name in week w] of a stretch */
const PLAN=[
  {from:at(2025,4,14),to:at(2025,6,29),rpe:0,rir:2,days:[
    [0,'up1',w=>w%3===1?'D1 / W1 / Upper A / 100% weight / RIR 3':'Upper A'],[1,'lo1',w=>w%4===2?'D2 / W1 / Lower A / 100% weight / RIR 3':'Lower A'],
    [3,'up2',w=>w%5===3?'W1 / Upper B / -20% to weight / RIR 3':'Upper B'],[4,'lo2',w=>w===6?'W1 / Lower B -20% to weight  / RIR 3':'Lower B'],[5,'arm',w=>w%4===0?'W1 / Arms & Abs  / RIR 3':'Arms & Abs']]},
  {from:at(2025,6,30),to:at(2025,9,28),rpe:at(2025,8,1),rir:w=>[3,2,2,1,1][(w-1)%5],days:[
    [0,'uh','D1 / MESO2 W# (BASE) / Upper Strength / RIR @'],[1,'lh','D2 / MESO2 W# (BASE) / Lower Strength / RIR @'],[2,'ul','D3 / MESO2 W# (BASE) / Upper Volume / RIR @'],
    [3,'ll','D4 / MESO2 W# (BASE) / Lower Volume / RIR @'],[4,'ac','D5 / MESO2 W# (BASE) / Arms & Abs / RIR @'],[5,'wp','D6 / MESO2 W# (BASE) / Extras / RIR @']]},
  {from:at(2025,9,29),to:at(2025,12,21),rpe:1,rir:3,days:[
    [0,'uh','D1 / LEAN MESO3 W1 / Upper Strength / RIR 3'],[1,'lh','D2 / LEAN MESO3 W1 / Lower Strength / RIR 3'],[3,'ul',w=>w%4===3?'/ Upper Volume /':'D3 / LEAN MESO3 W1 / Upper Volume / RIR 3'],
    [4,'ll',w=>w%2?'Lower Volume':'D4 / LEAN MESO3 W1 / Lower Volume / RIR 3'],[5,'wp',w=>w%3?'D6 / LEAN MESO3 W1 / Extras / RIR 3':'/ Extras /']]},
  {from:at(2026,1,4),to:at(2026,4,26),rpe:0,rir:2,days:[[0,'push','Chest & Shoulders'],[1,'pull','Back'],[3,'legs','Leg Day'],[4,'up','Full Upper'],[6,'weak','Extras']]}];

const r2=x=>Math.round(x*100)/100;
function workouts(){
  const out=[], turn={};
  PLAN.forEach((P,pi)=>{
    const mon0=P.from-((new Date(P.from).getUTCDay()+6)%7)*DAY;
    for(let w=1,m=mon0;m<=P.to;w++,m+=7*DAY)P.days.forEach(([wd,key,name])=>{
      const t=m+wd*DAY, iso=new Date(t).toISOString().slice(0,10), R=dice(SEED*7919+t/DAY*104729);   // each day has its own dice: a change to one day leaves the rest
      if(t<P.from||t>P.to||(R.u()<(pi===3?0.42:pi===1?0.30:0.27)&&!ONCE[iso]&&!SCENES[iso]&&ALLWEEK.indexOf(iso)<0)||REST.indexOf(iso)>=0)return;
      const rir=typeof P.rir==='function'?P.rir(w):P.rir;
      const title=typeof name==='function'?name(w):name.replace('#',(w-1)%5+1).replace('@',rir);
      const start=(wd>4?R.int(9,12):R.int(16,20))*60+R.int(0,59), rows=[]; let min=0;
      const row=(ex,set,type,o)=>rows.push([ex,o.ss==null?'':o.ss,'',set,type,o.w==null?'':r2(o.w),o.reps==null?'':o.reps,o.km==null?'':o.km,o.sec==null?'':o.sec,o.rpe==null?'':o.rpe]);
      if(R.u()<0.86){const s=R.int(180,520);row('Warm Up',0,'normal',{sec:s});min+=s/60}
      let list=D[key].map(x=>{
        if(x==='ROW2')return R.u()<0.75?'Seated Cable Row - Bar Wide Grip':null;
        if(/\*$/.test(x))return R.u()<0.09?null:x.slice(0,-1);
        const a=x.split('|'), k=key+x; turn[k]=(turn[k]==null?-1:turn[k])+1; return a[turn[k]%a.length];
      }).filter(Boolean).concat(ONCE[iso]||[]);
      if(LEFT_OUT[iso])list=list.filter(ex=>!LEFT_OUT[iso].test(ex));
      (SCENES[iso]||[]).forEach(ex=>{if(list.indexOf(ex)<0)list.push(ex)});
      const used={};
      list.forEach(ex=>{
        const [one,step,lo,hi,sets,warm,big]=L[ex], s0=used[ex]||0; let n=s0;
        const day=1+0.012*R.g(), can=one*strength(t,big)*day*(pi===3&&ex==='Bench Press (Dumbbell)'?0.8:1), tired=1-0.02*rows.length/40;
        min+=1.5;
        const sc=SCENE[ex]&&SCENE[ex][iso];
        if(sc){sc.split(' ').forEach(v=>{const m=/^([wd]?)([\d.]+)×(\d+)(?:@([\d.]+))?$/.exec(v);
          row(ex,n++,{w:'warmup',d:'dropset'}[m[1]]||'normal',{w:+m[2],reps:+m[3],rpe:m[4]?+m[4]:null});min+=m[1]?1.2:2.8});used[ex]=n;return}
        if(ex==='Dead Hang'||ex==='Plank'){for(let i=0;i<sets;i++){row(ex,n++,'normal',{sec:R.int(30,75)});min+=2}return}
        if(ex==='Walking Lunge (Dumbbell)'){for(let i=0;i<4;i++){row(ex,n++,'normal',{w:14,km:0.03});min+=2}return}
        if(!one){for(let i=0;i<sets;i++){row(ex,n++,'normal',{reps:Math.max(5,R.int(lo,hi)-i)});min+=2.5}return}
        const rated=P.rpe&&t>=P.rpe&&R.u()<0.78, target=R.int(lo,hi), g0=rir;
        let kg=Math.max(step,Math.round(can*tired/(1+(target+g0)/30)/step)*step);
        if(PINS[ex])kg=PINS[ex].reduce((a,b)=>Math.abs(b-kg)<Math.abs(a-kg)?b:a);
        for(let i=0;i<warm;i++){row(ex,n++,'warmup',{w:Math.max(ex==='Pull Up (Weighted)'?0:step,Math.round(kg*[0.4,0.6,0.8].slice(3-warm)[i]/step)*step),reps:[15,10,6].slice(3-warm)[i]});min+=1.6}
        const N=sets+(R.u()<0.10?1:0);
        for(let i=0;i<N;i++){
          const most=30*(can*(1-0.022*i)*(1+0.008*R.g())/kg-1);                  // reps to failure with this weight
          let left=Math.max(0,Math.min(4,g0-(i===N-1?1:0)+(R.u()<0.3?0.5:0)-(R.u()<0.3?0.5:0))), reps=Math.max(1,Math.round(most-left));
          const fail=!rated&&left<=1&&R.u()<0.05;
          row(ex,n++,fail?'failure':'normal',{w:kg,reps,rpe:rated&&R.u()<0.9?10-left:null,ss:/^Hip A/.test(ex)&&pi===0&&w%3===0?0:null});min+=2.8;
          if(i===1&&!PINS[ex]&&kg>4*step&&target>9&&R.u()<0.22)kg-=step;
        }
        if(/Overhead Triceps|Face Pull|Rear Delt Reverse Fly \(Cable\)|^Lateral Raise \(Cable/.test(ex)&&(pi===3||pi===1)&&R.u()<0.30)
          for(let i=0,x=kg;i<R.int(1,2);i++){x=Math.max(step,Math.round(x*0.72/step)*step);row(ex,n++,'dropset',{w:x,reps:R.int(6,12)});min+=0.8}
        used[ex]=n;
      });
      out.push({t,title,start,min:Math.round(min),rows});
    });
  });
  return out.sort((a,b)=>b.t-a.t);
}
const q=s=>/[",\n]/.test(s)?'"'+String(s).replace(/"/g,'""')+'"':String(s);
function full(){
  const lines=['title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe'];
  workouts().forEach(W=>W.rows.forEach(r=>lines.push([W.title,stamp(W.t,W.start),stamp(W.t,W.start+W.min),''].concat(r).map(q).join(','))));
  return lines.join('\n')+'\n';
}

/* Weigh-ins and tape. The weight of a day: this line, and the scale's own noise. Two tape days have a weight too. */
const LINE=[[at(2025,4,14),76.4],[at(2025,7,1),78.9],[at(2025,9,28),81.6],[at(2025,11,1),79.6],[at(2025,12,20),77.1],[at(2026,2,1),77.9],[at(2026,4,26),78.8]];
const SCALE=['2025-05-11','2025-07-02','2025-07-13','2025-07-20','2025-07-29','2025-08-04','2025-08-10','2025-08-13','2025-08-19','2025-08-26','2025-09-02','2025-09-05','2025-09-10','2025-09-14','2025-09-17','2025-09-22','2025-09-25',
  '2025-09-28','2025-10-02','2025-10-05','2025-10-09','2025-10-12','2025-10-15','2025-10-18','2025-10-21','2025-10-24','2025-10-26','2025-10-30','2025-11-03','2025-11-06','2025-11-12','2025-11-15','2025-11-23','2025-12-01','2025-12-14','2026-01-11','2026-02-08','2026-03-01','2026-03-22','2026-04-12','2026-04-25'];
const COLS='date,weight_kg,fat_percent,neck_cm,shoulder_cm,chest_cm,left_bicep_cm,right_bicep_cm,left_forearm_cm,right_forearm_cm,abdomen_cm,waist_cm,hips_cm,left_thigh_cm,right_thigh_cm,left_calf_cm,right_calf_cm';
/* neck, shoulder, chest, biceps l r, forearms l r, abdomen, waist, hips, thighs l r, calves l r */
const TAPE={
  '2025-06-15':[37.5,114.5,101.5,33.5,33,27.5,28,83.5,80.5,95.5,55.5,55,35.5,35.5],
  '2025-07-13':[37.5,115,102.5,33.5,33.5,28,28,84,81,96,56,55.5,35.5,36],
  '2025-08-10':[38,116,103.5,34,34,28,28.5,85,81.5,96.5,56.5,56,36,36],
  '2025-09-07':[38,116.5,104,34,34.5,28,28.5,85.5,82,97,57,56.5,36,36.5],
  '2025-09-28':[38,117.5,105,34.5,34.5,28.5,28.5,86.5,83,97.5,57.5,57,36,36.5],
  '2025-10-26':[37.5,115.5,103.5,33.5,34,28,28.5,83,80,96,56,55.5,35.5,36],
  '2025-12-14':[37,114,102,33,33.5,27.5,28,79.5,77.5,94.5,54.5,54,35,35.5],
  '2026-01-11':['','','','','','','',80,'','','','','',''],   // only the abdomen that day
  '2026-03-22':[37.5,115.5,103.5,34,34,28,28.5,81.5,79,95.5,55.5,55.5,35.5,36]};
function weightOn(t){let i=0;while(i+2<LINE.length&&LINE[i+1][0]<t)i++;return lerp(LINE[i][1],LINE[i+1][1],(t-LINE[i][0])/(LINE[i+1][0]-LINE[i][0]))}
function measures(){
  const R=dice(SEED+1), out=[COLS];
  [...new Set(SCALE.concat(Object.keys(TAPE)))].sort().forEach(d=>{
    const t=Date.parse(d+'T00:00:00Z'), kg=SCALE.indexOf(d)>=0?Math.round((weightOn(t)+0.42*R.g())*10)/10:'';
    out.push(['"'+stamp(t,0)+'"',kg,''].concat(TAPE[d]||Array(14).fill('')).join(','));
  });
  return out.join('\n')+'\n';
}
/* Nine workouts, written out by hand: no RPE, no drop sets, a few weeks. [title, day, start, minutes, exercises], and an
   exercise is [title, warm-ups, working sets], a set 'kg×reps', a timed row 'seconds s'. */
const NINE=[
  ['D1 / LEAN MESO3 W2 / Upper Strength / RIR 3','2026-04-28','18:20',71,[['Warm Up','','300s'],['Bench Press (Barbell)','30×15 47.5×10 62.5×5','82.5×6 77.5×8 70×10'],['Bent Over Row (Barbell)','40×12 55×8','70×9 70×8 65×10'],['Seated Shoulder Press (Machine)','27×12 40.5×8','49.5×10 49.5×9'],['Triceps Rope Pushdown','','27.5×13 27.5×11']]],
  ['D5 / LEAN MESO3 W1 / Arms & Abs / RIR 3','2026-04-10','18:35',48,[['Bench Press (Barbell)','30×15 45×10 60×6 67.5×3','75×7 85×4 80×6 72.5×9 65×11'],['Reverse Curl (Barbell)','','25×13 25×11'],['Seated Palms Up Wrist Curl','','27.5×16 27.5×14'],['Cable Crunch','','49.5×13']]],
  ['D4 / LEAN MESO3 W1 / Lower Volume / RIR 3','2026-04-09','17:50',52,[['Belt Squat (Machine)','40×12 70×8','95×10 95×9 90×10'],['Seated Leg Curl (Machine)','31.5×12 40.5×8','49.5×12 49.5×11'],['Back Extension (Weighted Hyperextension)','','15×13 15×12'],['Calf Press (Machine)','80×15 110×10','130×14 130×12']]],
  ['D6 / LEAN MESO3 W1 / Extras / RIR 3','2026-04-07','12:10',88,[['Bench Press (Barbell)','30×15 47.5×10 62.5×5','75×9 85×3 77.5×7 72.5×8'],['Bent Over Row (Barbell)','40×12 55×8','67.5×10 67.5×9 62.5×11'],['Shrug (Smith Machine)','60×12 80×10','100×14 100×13 90×15'],['Cable Fly Crossovers','','17.5×14 17.5×13'],['Lying Neck Curls (Weighted)','','12.5×18 12.5×17'],['Lying Neck Extension (Weighted)','','15×18 15×16'],['Face Pull','20×15 25×12','30×15 30×14']]],
  ['D5 / LEAN MESO3 W1 / Arms & Abs / RIR 3','2026-04-06','19:05',55,[['Skullcrusher (Barbell)','20×12','32.5×10 32.5×9 30×11'],['Hammer Curl (Dumbbell)','10×12','16×10 16×9 14×12'],['Overhead Triceps Extension (Cable)','','25×13 25×12'],['Seated Incline Curl (Dumbbell)','','12×11 12×10'],['Reverse Curl (Barbell)','','25×12 25×11'],['Shrug (Cable)','','55×14 55×12'],['Cable Crunch','','49.5×12 45×14']]],
  ['D3 / LEAN MESO3 W1 / Upper Volume / RIR 3','2026-04-04','10:30',88,[['Warm Up','','240s'],['Incline Bench Press (Dumbbell)','14×12 20×8','26×11 26×10 24×12'],['Iso-Lateral Row (Machine)','40×12 60×8','80×11 80×10 75×12'],['Shoulder Press (Machine Plates)','20×12 35×8','45×10 45×9'],['Lat Pulldown (Machine)','','65×12 65×10 60×12'],['Lateral Raise (Dumbbell)','','11×15 11×13']]],
  ['D2 / LEAN MESO3 W1 / Lower Strength / RIR 3','2026-04-02','18:00',58,[['Warm Up','','360s'],['Squat (Smith Machine)','40×12 65×8','95×8 95×7 90×9'],['Romanian Deadlift (Barbell)','50×10 70×8','85×8 85×8'],['Leg Press (Machine)','','190×11 190×10'],['Standing Calf Raise (Smith)','','90×13 90×12']]],
  ['D1 / LEAN MESO3 W1 / Upper Strength / RIR 3','2026-03-31','17:40',118,[['Warm Up','','270s'],['Incline Bench Press (Barbell)','30×12 45×8','60×9 60×8 55×10'],['Bench Press (Barbell)','','72.5×8 72.5×7 67.5×9'],['Bench Press (Dumbbell)','16×12 24×8','30×11 30×10 28×12'],['Seated Cable Row - V Grip (Cable)','36×12 49.5×8','63×11 63×10 58.5×12'],['Lat Pulldown (Cable)','31.5×12 45×8','58.5×11 58.5×10'],['Seated Incline Curl (Dumbbell)','8×12','12×11 12×10'],['Shrug (Smith Machine)','60×12','100×13 95×14'],['Overhead Triceps Extension (Cable)','','25×12 25×11']]],
  ['Full Upper','2026-03-27','18:45',72,[['Warm Up','','300s'],['Bent Over Row (Barbell)','40×12 55×8','67.5×10 67.5×8 65×10'],['Incline Bench Press (Barbell)','30×12 45×8','60×8 60×8'],['Triceps Pushdown','20×12','32.5×12 32.5×11 30×13'],['Hammer Curl (Dumbbell)','10×12','16×10 16×8'],['Lateral Raise (Dumbbell)','7×15','11×14 11×13'],['Face Pull','20×15','30×15']]]];
function nine(){
  const lines=['title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe'];
  NINE.forEach(([title,d,hm,min,list])=>{const t=Date.parse(d+'T00:00:00Z'), m0=+hm.slice(0,2)*60+ +hm.slice(3);
    list.forEach(([ex,warm,work])=>{let n=0;[['warmup',warm],['normal',work]].forEach(([type,x])=>x.split(' ').filter(Boolean).forEach(v=>{
      const s=/^(\d+)s$/.exec(v), [kg,reps]=s?['','']:v.split('×');
      lines.push([title,stamp(t,m0),stamp(t,m0+min),'',ex,'','',n++,type,kg,reps,'',s?s[1]:'',''].map(q).join(','))}))})});
  return lines.join('\n')+'\n';
}
const make=()=>({'hevy-full.csv':full(),'hevy-measures.csv':measures(),'hevy-nine.csv':nine()});
module.exports={make,workouts,LIFTS:Object.keys(L)};
if(require.main===module)Object.entries(make()).forEach(([n,s])=>{fs.writeFileSync(path.join(OUT,n),s);console.log(n+': '+(s.split('\n').length-2)+' rows')});
