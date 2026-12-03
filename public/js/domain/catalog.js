/* OVERHUMAN — exercise catalog
   The built-in movements. User exercises live in the store.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- exercise catalog ----------
   Two attributes ride on a movement besides its muscles and equipment.

   len — how the movement loads the target muscle at LONG length. Graded by
   what is actually known, not by reputation:
     2  a controlled trial trained this joint action at a longer and a shorter
        muscle length and the longer one grew the whole muscle more. Three
        movements qualify, each with its trial:
          Seated Leg Curl          Maeo et al. 2021, Med Sci Sports Exerc 53:825 —
                                   hamstrings +14 % seated vs +9 % prone, 12 weeks
          Overhead Cable Extension Maeo et al. 2023, Eur J Sport Sci — triceps
                                   +19.9 % overhead vs +13.9 % arm-at-side
          Standing Calf Raise      Kinoshita et al. 2023, Front Physiol 14:1272106 —
                                   gastrocnemius +9 to 12 % standing vs about 1 % seated
     1  geometry only: the hardest point of the lift is where the target muscle
        is long (bottom of a squat, press, fly, dip or Romanian deadlift, start
        of a preacher curl). No head-to-head trial says this adds growth for
        that muscle, so it is a preference between otherwise equal choices,
        nothing more. Preacher Curl stays at 1 on purpose: against the incline
        curl it grew the distal biceps more and the proximal biceps less
        (Zabaleta-Korta et al. 2023, J Hum Kinet 88:259; a 2025 trial in Int J
        Sports Med, doi 10.1055/a-2517-0509) — a regional trade, not a win.
     0  no claim. That includes movements popularly called "stretch" lifts
        where the evidence does not hold up: the incline curl is hardest at
        mid-range, not at length; cable and dumbbell lateral raises grew the
        side delt the same (Larsen et al. 2025, Front Physiol 16:1611468); the
        lats are poorly activated when stretched overhead (Beardsley). Nothing
        is tagged for back, delts, traps, neck, forearms or abs.
   Beardsley's own position is narrower than "stretch everything": he expects
   stretch-mediated growth in quads, hamstrings, glutes and pecs, and little in
   biceps, triceps and lats. The grading above keeps to what trials showed.

   rirMin — a floor under the weekly RIR target. RP ends a block at 0 RIR, "or 1
   for exercises where the bar could fall on you": the barbell presses and
   squats below. Neck work carries the same floor as a plain precaution; no
   source prescribes taking loaded cervical flexion or extension to failure.   */
const X=(name,pri,sec,eq,t,o)=>Object.assign({id:'s_'+name.toLowerCase().replace(/[^a-z0-9]+/g,'_'),name,pri,sec:sec||[],eq:eq||'barbell',t:t||'compound',len:0},o||{});
const CAT=[
 X('Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Incline Barbell Press',['chest'],['fdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Incline Dumbbell Press',['chest'],['fdelt','triceps'],'dumbbell','compound',{len:1}),
 X('Dumbbell Bench Press',['chest'],['triceps','fdelt'],'dumbbell','compound',{len:1}),
 X('Close Grip Bench Press',['triceps'],['chest','fdelt'],'barbell','compound',{rirMin:1}),
 X('Machine Chest Press',['chest'],['triceps'],'machine'),
 X('Cable Fly',['chest'],[],'cable','isolation',{len:1}),
 X('Pec Deck',['chest'],[],'machine','isolation',{len:1}),
 X('Dip',['chest'],['triceps','fdelt'],'bodyweight','compound',{len:1}),
 X('Pull Up',['back'],['biceps'],'bodyweight'),
 X('Chin Up',['back'],['biceps'],'bodyweight'),
 X('Lat Pulldown',['back'],['biceps'],'cable'),
 X('Barbell Row',['back'],['rdelt','biceps']),
 X('Pendlay Row',['back'],['rdelt','biceps']),
 X('Chest Supported Row',['back'],['rdelt','biceps'],'machine'),
 X('Seated Cable Row',['back'],['rdelt','biceps'],'cable'),
 X('Single Arm Dumbbell Row',['back'],['biceps'],'dumbbell'),
 X('Straight Arm Pulldown',['back'],[],'cable','isolation'),
 X('Back Squat',['quads'],['glutes','hams'],'barbell','compound',{len:1,rirMin:1}),
 X('Front Squat',['quads'],['glutes'],'barbell','compound',{len:1,rirMin:1}),
 X('Smith Machine Squat',['quads'],['glutes'],'machine','compound',{len:1}),
 X('Hack Squat',['quads'],['glutes'],'machine','compound',{len:1}),
 X('Leg Press',['quads'],['glutes'],'machine','compound',{len:1}),
 X('Belt Squat',['quads'],['glutes'],'machine','compound',{len:1}),
 X('Bulgarian Split Squat',['quads'],['glutes'],'dumbbell','compound',{len:1}),
 X('Leg Extension',['quads'],[],'machine','isolation'),
 X('Deadlift',['hams'],['back','glutes','traps']),
 X('Romanian Deadlift',['hams'],['glutes','back'],'barbell','compound',{len:1}),
 X('Lying Leg Curl',['hams'],[],'machine','isolation'),
 X('Seated Leg Curl',['hams'],[],'machine','isolation',{len:2}),
 X('Hip Thrust',['glutes'],['hams']),
 X('Standing Calf Raise',['calves'],[],'machine','isolation',{len:2}),
 X('Seated Calf Raise',['calves'],[],'machine','isolation'),
 X('Overhead Press',['fdelt'],['triceps','sdelt']),
 X('Seated Dumbbell Press',['fdelt'],['sdelt','triceps'],'dumbbell'),
 X('Lateral Raise',['sdelt'],[],'dumbbell','isolation'),
 X('Cable Lateral Raise',['sdelt'],[],'cable','isolation'),
 X('Machine Lateral Raise',['sdelt'],[],'machine','isolation'),
 X('Reverse Pec Deck',['rdelt'],[],'machine','isolation'),
 X('Face Pull',['rdelt'],['traps'],'cable','isolation'),
 X('Barbell Shrug',['traps'],['forearm']),
 X('Dumbbell Shrug',['traps'],['forearm'],'dumbbell'),
 X('Trap Bar Shrug',['traps'],['forearm']),
 X('Neck Curl',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Neck Extension',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Neck Lateral Flexion',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Barbell Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Dumbbell Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Incline Dumbbell Curl',['biceps'],[],'dumbbell','isolation'),
 X('Hammer Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Preacher Curl',['biceps'],[],'machine','isolation',{len:1}),
 X('Cable Curl',['biceps'],[],'cable','isolation'),
 X('Skull Crusher',['triceps'],[],'barbell','isolation',{rirMin:1}),
 X('Triceps Pushdown',['triceps'],[],'cable','isolation'),
 X('Overhead Cable Extension',['triceps'],[],'cable','isolation',{len:2}),
 X('Wrist Curl',['forearm'],[],'dumbbell','isolation'),
 X('Cable Crunch',['abs'],[],'cable','isolation'),
 X('Hanging Leg Raise',['abs'],[],'bodyweight','isolation'),
 X('Ab Wheel',['abs'],[],'bodyweight','isolation'),
 X('Plank',['abs'],[],'bodyweight','isolation')
];
const exLen=id=>{const e=exById(id);return e&&e.len||0};

/* RP's three loading zones: heavy 5-10, moderate 10-20, light 20-30, with about
   half the week in the moderate zone and the heavy work done first. The default
   for a newly added movement follows what RP assigns by type — barbell and
   bodyweight compounds heavy, everything else moderate. A plan can widen any
   slot into the light zone; the library does for calves, delts and abs.      */
function repRange(ex){
  if(!ex)return[10,20];
  if(ex.t==='compound'&&(ex.eq==='barbell'||ex.eq==='bodyweight'))return[5,10];
  if(ex.t==='compound')return[8,12];
  return[10,20];
}
