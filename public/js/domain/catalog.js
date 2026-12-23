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
   source prescribes taking loaded cervical flexion or extension to failure.
   Ivan added the heavy hinges and leg machines on 10 Dec (O19) — the deadlift
   and Romanian deadlift families, the hack squat, the leg press, the pendulum
   squat — for the price of recovering from a set taken to failure on them,
   not because the bar could fall.                                             */
/* ---------- what each `1` rests on ----------
   A 1 is an argument about where the hardest point of a lift falls, never a
   result. Each class below says what that argument is, and a movement is
   tagged only by being the same lift as a member already argued, with the same
   hardest point. The classes are written out here because the card shows the
   lifter which one a tag came from, and a test refuses any 1 without one.

     class "press"   dumbbell presses (flat, low incline, incline, decline,
                     neutral grip, one arm). A dumbbell press is hardest just
                     off the bottom, where the pecs are stretched, and the
                     dumbbells go deeper than a bar can, since a bar stops on
                     the chest. That is why barbell, Smith and machine presses
                     stay at 0, and so do push-ups and floor presses (a floor
                     press stops at the elbows by design).
     class "fly"     dumbbell, cable and machine flies. The load's lever arm
                     about the shoulder is longest with the arms open, which is
                     where the pec is long.
     class "dip"     dips, weighted or assisted. Hardest at the bottom, with
                     the chest stretched under the arms.
     class "squat"   loaded squats, lunges, split squats, leg presses and
                     hack-type squats. The knee moment is greatest in the
                     bottom range, where the quads are long. Left at 0 on
                     purpose: box squats (the box ends the range), unloaded
                     squats, jumps, the sissy squat, and the wide-stance leg
                     press, the reverse hack squat and the sumo squat, which
                     move the work toward the hips.
     class "hinge"   Romanian and stiff-leg deadlifts, the good morning. The hip
                     moment is greatest at the bottom of the hinge, where the
                     hamstrings are long. The conventional deadlift stays at 0:
                     its hardest point is off the floor.
     class "curl"    preacher curls with a bar, EZ bar or dumbbell, the same
                     argument as Preacher Curl above, with the same regional
                     trade (distal biceps for proximal).

   WHAT A SQUAT ASSISTS (Ivan, 14 Dec) — @source S20, docs/science/sources.md.
   An assisting muscle is booked half a set (IND_SET, domain/training.js), so
   the second list of a row is a claim that the muscle grows from the lift.
     hamstrings  never, from any squat. Ten weeks of full or half squats grew
                 the vasti, the glutes and the adductors and left hamstring
                 volume unchanged (Kubo 2019); back squats showed little to
                 no hamstring growth, 0.1 cm2 (Plotkin 2023). They cross
                 hip and knee, both of which bend together, so their length
                 hardly changes and they are not the muscle that is loaded.
     adductors   yes, where both hips go deep under a heavy load. Measured:
                 the barbell squat to full depth — full squats grew the
                 adductors 6.2 %, half squats 2.7 % (Kubo 2019), and back
                 squats grew them 2.5 cm2 more than hip thrusts (Plotkin
                 2023) — and the leg press, which grew adductor magnus where
                 a leg extension did not (Maeo and colleagues, Med Sci Sports
                 Exerc). Taken from those two, with no trial of their own:
                 the same squat with the bar on the front, the elbows or a
                 safety bar or in a Smith machine, and the guided squats that
                 sit between a free squat and a sled (hack, pendulum, V,
                 belt, machine, reverse hack).
     not booked  no trial and no measured neighbour, so they stay as they
                 were: the box and Anderson squats (the range is cut, and the
                 half squat grew the adductors less than half as much),
                 goblet, dumbbell, band and bodyweight squats, every
                 single-leg squat, split squat and lunge. Wide and sumo
                 stances already carried the adductors.
     glutes      half a set from every squat and leg press, deep ones
                 included: RP counts no squat as direct glute work (its glute
                 MEV is zero when squats are in the week), so a full set here
                 would put squats on RP's direct-set glute scale.

   THE REST OF THE VOLUME REVIEW (Ivan, 14 Dec: "Беремо всі мої рекомендації
   по об'єму? — Так") — @source S20.
     dips        chest and triceps both the target, front delts assisting
                 (McKenzie 2022). One dip: the upright Triceps Dip is folded
                 into Dip (domain/exercise-merge.js). The bench dip is
                 triceps, with chest assisting and no front delts.
     lunges      quads the target, glutes assisting, hamstrings nothing —
                 the squat argument (they hardly change length) carries over.
     deadlifts   glutes assisting in every deadlift, the sumo ones included
                 (Krause Neto 2025); the sumo's target is the hamstrings, as
                 in the conventional deadlift, and like every hinge it gives
                 the erectors, not the lats, its half set (S24; audit T11,
                 15 Dec: the two sumo rows were the last of the family still
                 booking `back`).
     back ext.   a 45- or 90-degree hyperextension: erectors the target,
                 hamstrings and glutes assisting, whatever the technique
                 (Andersen 2021, Schellenberg 2017) — Glute Focused Back
                 Extension is folded into Back Extension. The seated or lying
                 back extension machine trains the erectors alone.

   Left at 0 although popular opinion calls them stretch lifts, because
   neither a trial nor the geometry above supports a tag: the Bayesian,
   spider, incline-hammer and incline-cable curls (the incline curl is already
   argued against above), the pullovers, the Nordic and reverse Nordic curls,
   every overhead triceps extension except the one trialled, every standing
   calf raise except the one trialled (Kinoshita compared two joint positions
   on one machine; it did not test the Smith, dumbbell or single-leg versions),
   and the leg curls other than the seated one.                              */

const X=(name,pri,sec,eq,t,o)=>Object.assign({id:'s_'+name.toLowerCase().replace(/[^a-z0-9]+/g,'_'),name,pri,sec:sec||[],eq:eq||'barbell',t:t||'compound',len:0},o||{});
/* ---------- variations ----------
   A grip, a bar or a handle is not always a different exercise. The rule the
   catalogue follows: if the PRIME MOVER changes it is its own exercise, and if
   only the emphasis shifts it is a variation of one movement. So the close grip
   bench press stands alone — the triceps are a target beside the chest — while
   the V handle and the wide bar are two ways of doing one cable row.

   A variation entry keeps its own name, technique and id, so nothing that
   already points at it breaks, and adds:
     varOf  the id of the movement it is a variation of
     v      which option on which axis it is
   Progression and records are read against baseId(), so one cable row has one
   history, splittable by handle. Volume is unaffected: a variation trains the
   same muscle as its base, which is exactly why it is a variation.          */
const AXES={
  width: {n:'Ширина хвату', en:'Grip width',  o:[['wide','Широкий','Wide'],['mid','Середній','Medium'],['close','Вузький','Close']]},
  grip:  {n:'Хват',         en:'Grip',        o:[['pron','Зверху','Pronated'],['sup','Знизу','Supinated'],['neut','Нейтральний','Neutral']]},
  handle:{n:'Ручка',        en:'Handle',      o:[['rope','Канат','Rope'],['v','V-ручка','V bar'],['straight','Пряма','Straight bar'],['wide','Широкий гриф','Wide bar'],['single','Одна ручка','Single handle']]},
  bar:   {n:'Гриф',         en:'Bar',         o:[['straight','Прямий','Straight'],['ez','EZ','EZ'],['trap','Трап','Trap'],['safety','Safety','Safety']]},
  stance:{n:'Стійка',       en:'Stance',      o:[['close','Вузька','Narrow'],['mid','Середня','Medium'],['wide','Широка','Wide'],['sumo','Сумо','Sumo']]}
};
/* ---------- what the muscle audit changed (Ivan, 14 Dec: «ВИПРАВИТИ, будь ласка») ----------
   Counting is unchanged: a target muscle gets 1 set, an assisting one 0.5
   (IND_SET, S20), and the RP landmarks read the target sets. Register: S24.
     rows        the traps assist every horizontal row: the seated row drew
                 the most middle-trapezius and rhomboid EMG (Lehman 2004).
     close grip  the chest stays a target beside the triceps (Lehman 2005).
     flies       the front delt assists every flat fly, as it does every
                 incline fly and press (the 2020 flye EMG study).
     presses     the front delt assists the machine, squeeze, band, clap and
                 one-arm presses, as it does the bench press and push-up.
     hinges      the erectors assist deadlifts, RDLs and swings, not the
                 lats (Martín-Fuentes 2020); the rack pull is erector work.
     one arm     a one-sided press is anti-rotation work for the obliques.
     rotation    a twist trains the obliques first, the abs second.
     drills      a dead hang is grip work alone; downward dog, toe touch,
                 spiderman, jumping jacks and high knees are one block of
                 minutes, not sets (the rule of Warm Up and Stretching).
     stances     a sumo squat and a lateral lunge book the adductors; the
                 lateral lunge is a quad lift, like the lateral squat.
     raises      the side delt assists every front raise.
   And the catalogue review of 20 Dec (Ivan: «Так, вносимо», to the 37
   changes the agent agreed with; 36 made — Band Deadlift stays as decision
   D9 left it, which the list had missed, until Ivan says):
     rows        the barbell, Pendlay, Yates and Smith bent-over rows, held
                 in a hinge, book the erectors (Fenwick 2009); the rear delt
                 row books the traps, like every row.
     deadlift    the quads assist, as in its dumbbell, kettlebell and deficit
                 versions (Escamilla 2002).
     presses     landmine, kettlebell and bottoms-up presses are one-arm:
                 the obliques; push press, pike and handstand push-ups book
                 the side delt like the overhead press; the Z press, the
                 one-arm push-up and the Copenhagens lose the abs.
     crunch      the bicycle crunch has the abs as a second target.
     the rest    the muscle-up the biceps, the side-lying external rotation
                 the rear delt, the overhead squat the adductors, the Cossack
                 squat the quads as its target, the Olympic and kettlebell
                 pulls the erectors, and four presses the delt or triceps
                 their family has. Test: test/catalogue-review-1220.test.js.
   And what was left of that review, checked one by one on 21 Dec at Ivan's
   word to check each finding and apply it (his words are in the commit);
   the rest turned down, each with its reason, most against the decisions
   above:
     side plank  the side plank, with or without a plate, books the hip
                 abductors: the bottom gluteus medius works near its maximum
                 in the side bridge (Ekstrom 2007; Boren 2011), and the side
                 plank with a leg lift already booked them.
     renegade    the renegade row is a one-arm row held in a plank: the
                 obliques, like the one-arm presses.
     snatches    the power and hang snatch book the quads, like the snatch.
     band ext.   the band back extension books the hamstrings beside the
                 glutes: nothing straps the hips, so the trunk rises partly
                 by hip extension, as on the 45-degree bench (the back
                 extension rule above); only the lumbar machine, hips
                 strapped, is the erectors alone.
                 Test: test/catalogue-review-1221.test.js.
   @source S24 */
const CAT=[
 X('Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Incline Barbell Press',['chest'],['fdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Incline Dumbbell Press',['chest'],['fdelt','triceps'],'dumbbell','compound',{len:1}),
 X('Dumbbell Bench Press',['chest'],['triceps','fdelt'],'dumbbell','compound',{len:1}),
 X('Close Grip Bench Press',['triceps','chest'],['fdelt'],'barbell','compound',{rirMin:1}),
 X('Machine Chest Press',['chest'],['triceps','fdelt'],'machine'),
 X('Cable Fly',['chest'],['fdelt'],'cable','isolation',{len:1}),
 X('Pec Deck',['chest'],['fdelt'],'machine','isolation',{len:1}),
 X('Dip',['chest','triceps'],['fdelt'],'bodyweight','compound',{len:1}),
 X('Pull Up',['back'],['biceps'],'bodyweight'),
 X('Chin Up',['back'],['biceps'],'bodyweight'),
 X('Lat Pulldown',['back'],['biceps'],'cable','compound',{vr:['width','grip']}),
 X('Barbell Row',['back'],['rdelt','biceps','traps','erectors']),
 X('Pendlay Row',['back'],['rdelt','biceps','traps','erectors']),
 X('Chest Supported Row',['back'],['rdelt','biceps','traps'],'machine'),
 X('Seated Cable Row',['back'],['rdelt','biceps','traps'],'cable','compound',{vr:['handle','grip']}),
 X('Single Arm Dumbbell Row',['back'],['rdelt','biceps','traps'],'dumbbell'),
 X('Straight Arm Pulldown',['back'],[],'cable','isolation'),
 X('Back Squat',['quads'],['glutes','adduct'],'barbell','compound',{len:1,rirMin:1}),
 X('Front Squat',['quads'],['glutes','adduct'],'barbell','compound',{len:1,rirMin:1}),
 X('Smith Machine Squat',['quads'],['glutes','adduct'],'smith','compound',{len:1}),
 X('Hack Squat',['quads'],['glutes','adduct'],'machine','compound',{len:1,rirMin:1}),
 X('Leg Press',['quads'],['glutes','adduct'],'machine','compound',{len:1,rirMin:1}),
 X('Belt Squat',['quads'],['glutes','adduct'],'machine','compound',{len:1}),
 X('Bulgarian Split Squat',['quads'],['glutes'],'dumbbell','compound',{len:1}),
 X('Leg Extension',['quads'],[],'machine','isolation'),
 X('Deadlift',['hams'],['erectors','glutes','traps','quads'],'barbell','compound',{rirMin:1}),
 X('Romanian Deadlift',['hams'],['glutes','erectors'],'barbell','compound',{len:1,rirMin:1}),
 X('Lying Leg Curl',['hams'],[],'machine','isolation'),
 X('Seated Leg Curl',['hams'],[],'machine','isolation',{len:2}),
 X('Hip Thrust',['glutes'],['hams']),
 X('Standing Calf Raise',['calves'],[],'machine','isolation',{len:2}),
 X('Seated Calf Raise',['calves'],[],'machine','isolation'),
 X('Overhead Press',['fdelt'],['triceps','sdelt'],'barbell','compound',{rirMin:1}),
 X('Seated Dumbbell Shoulder Press',['fdelt'],['sdelt','triceps'],'dumbbell','compound',{id:'s_seated_dumbbell_press',was:'Seated Dumbbell Press'}),
 X('Lateral Raise',['sdelt'],[],'dumbbell','isolation'),
 X('Cable Lateral Raise',['sdelt'],[],'cable','isolation'),
 X('Machine Lateral Raise',['sdelt'],[],'machine','isolation'),
 X('Reverse Pec Deck',['rdelt'],[],'machine','isolation'),
 X('Face Pull',['rdelt'],['traps','cuff'],'cable','isolation'),
 X('Barbell Shrug',['traps'],['forearm'],'barbell','isolation'),
 X('Dumbbell Shrug',['traps'],['forearm'],'dumbbell','isolation'),
 X('Trap Bar Shrug',['traps'],['forearm'],'barbell','isolation'),
 X('Neck Curl',['neckflex'],[],'plate','isolation',{rirMin:1}),
 X('Neck Extension',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Neck Lateral Flexion',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Barbell Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Dumbbell Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Incline Dumbbell Curl',['biceps'],[],'dumbbell','isolation'),
 X('Hammer Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Machine Preacher Curl',['biceps'],[],'machine','isolation',{len:1,id:'s_preacher_curl',was:'Preacher Curl'}),
 X('Cable Curl',['biceps'],[],'cable','isolation'),
 X('Skull Crusher',['triceps'],[],'barbell','isolation',{rirMin:1}),
 X('Triceps Pushdown',['triceps'],[],'cable','isolation',{vr:['handle','grip']}),
 X('Overhead Cable Extension',['triceps'],[],'cable','isolation',{len:2}),
 X('Wrist Curl',['forearm'],[],'dumbbell','isolation'),
 X('Cable Crunch',['abs'],[],'cable','isolation'),
 X('Hanging Leg Raise',['abs'],[],'bodyweight','isolation'),
 X('Ab Wheel',['abs'],[],'bodyweight','isolation'),
 X('Plank',['abs'],[],'bodyweight','isolation'),
 // CHEST
 X('Decline Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Low Incline Barbell Press',['chest'],['fdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Low Incline Dumbbell Press',['chest'],['fdelt','triceps'],'dumbbell','compound'),
 X('Decline Dumbbell Press',['chest'],['triceps','fdelt'],'dumbbell','compound'),
 X('Neutral Grip Dumbbell Press',['chest'],['triceps','fdelt'],'dumbbell','compound'),
 X('Single Arm Dumbbell Bench Press',['chest'],['triceps','fdelt','obliques'],'dumbbell','compound'),
 X('Smith Machine Bench Press',['chest'],['triceps','fdelt'],'smith','compound'),
 X('Smith Machine Incline Press',['chest'],['fdelt','triceps'],'smith','compound'),
 X('Incline Machine Press',['chest'],['fdelt','triceps'],'machine','compound'),
 X('Decline Machine Press',['chest'],['triceps','fdelt'],'machine','compound'),
 X('Floor Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Floor Press',['chest'],['triceps','fdelt'],'dumbbell','compound'),
 X('Kettlebell Floor Press',['chest'],['triceps','fdelt'],'kettlebell','compound'),
 X('Pause Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Reverse Grip Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Fly',['chest'],['fdelt'],'dumbbell','isolation'),
 X('Incline Dumbbell Fly',['chest'],['fdelt'],'dumbbell','isolation'),
 X('Incline Cable Fly',['chest'],['fdelt'],'cable','isolation'),
 X('Low-to-High Cable Fly',['chest'],['fdelt'],'cable','isolation'),
 X('High-to-Low Cable Fly',['chest'],['fdelt'],'cable','isolation'),
 X('Single Arm Cable Fly',['chest'],['fdelt'],'cable','isolation'),
 X('Cable Chest Press',['chest'],['triceps','fdelt'],'cable','compound'),
 X('Single Arm Cable Chest Press',['chest'],['triceps','fdelt','obliques'],'cable','compound'),
 X('Incline Cable Press',['chest'],['fdelt','triceps'],'cable','compound'),
 X('Squeeze Press',['chest'],['triceps','fdelt'],'dumbbell','isolation'),
 X('Svend Press',['chest'],['fdelt'],'plate','isolation',{weak:1}),
 X('Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Wide Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Incline Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Decline Push Up',['chest'],['fdelt','triceps'],'bodyweight','compound'),
 X('Deficit Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Archer Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Weighted Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Ring Push Up',['chest'],['triceps','fdelt','abs'],'bodyweight','compound'),
 X('Weighted Dip',['chest','triceps'],['fdelt'],'bodyweight','compound'),
 X('Assisted Dip',['chest','triceps'],['fdelt'],'machine','compound'),
 X('Wide Grip Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Smith Machine Decline Press',['chest'],['triceps','fdelt'],'smith','compound'),
 X('Iso-Lateral Chest Press',['chest'],['triceps','fdelt'],'machine','compound'),
 X('Knee Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 // BACK
 X('Wide Grip Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Neutral Grip Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Weighted Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Weighted Chin Up',['back'],['biceps'],'bodyweight','compound'),
 X('Assisted Pull Up',['back'],['biceps'],'machine','compound'),
 X('Assisted Chin Up',['back'],['biceps'],'machine','compound'),
 X('Band Assisted Pull Up',['back'],['biceps'],'band','compound'),
 X('Wide Grip Lat Pulldown',['back'],['biceps'],'cable','compound',{varOf:'s_lat_pulldown',v:{width:'wide'}}),
 X('Close Grip Lat Pulldown',['back'],['biceps'],'cable','compound',{varOf:'s_lat_pulldown',v:{width:'close'}}),
 X('Neutral Grip Lat Pulldown',['back'],['biceps'],'cable','compound',{varOf:'s_lat_pulldown',v:{grip:'neut'}}),
 X('Reverse Grip Lat Pulldown',['back'],['biceps'],'cable','compound',{varOf:'s_lat_pulldown',v:{grip:'sup'}}),
 X('Single Arm Lat Pulldown',['back'],['biceps'],'cable','compound'),
 X('Cross-Body Lat Pull-Around',['back'],['biceps'],'cable','isolation'),
 X('Iso-Lateral Lat Pulldown',['back'],['biceps'],'machine','compound'),
 X('Band Pulldown',['back'],['biceps'],'band','compound'),
 X('Bent Over Dumbbell Row',['back'],['rdelt','biceps','traps'],'dumbbell','compound'),
 X('Yates Row',['back'],['rdelt','biceps','traps','erectors'],'barbell','compound'),
 X('Reverse Grip Barbell Row',['back'],['biceps','rdelt','traps'],'barbell','compound'),
 X('T-Bar Row',['back'],['rdelt','biceps','traps'],'barbell','compound'),
 X('Chest Supported T-Bar Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 X('Seal Row',['back'],['rdelt','biceps','traps'],'barbell','compound'),
 X('Chest Supported Dumbbell Row',['back'],['rdelt','biceps','traps'],'dumbbell','compound'),
 X('Meadows Row',['back'],['rdelt','biceps','traps'],'barbell','compound'),
 X('Smith Machine Row',['back'],['rdelt','biceps','traps'],'smith','compound'),
 X('Seated Machine Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 X('Iso-Lateral Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 X('Machine High Row',['back'],['biceps','rdelt','traps'],'machine','compound'),
 X('Machine Low Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 X('Single Arm Machine Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 X('Single Arm Cable Row',['back'],['rdelt','biceps','traps'],'cable','compound'),
 X('Wide Grip Cable Row',['back'],['rdelt','biceps','traps'],'cable','compound',{varOf:'s_seated_cable_row',v:{handle:'wide'}}),
 X('Underhand Cable Row',['back'],['biceps','rdelt','traps'],'cable','compound',{varOf:'s_seated_cable_row',v:{grip:'sup'}}),
 X('Kettlebell Row',['back'],['rdelt','biceps','traps'],'kettlebell','compound'),
 X('Renegade Row',['back'],['abs','biceps','rdelt','traps','obliques'],'dumbbell','compound'),
 X('Inverted Row',['back'],['biceps','rdelt','traps'],'bodyweight','compound'),
 X('Feet Elevated Inverted Row',['back'],['biceps','rdelt','traps'],'bodyweight','compound'),
 X('Band Row',['back'],['biceps','rdelt','traps'],'band','compound'),
 X('Rack Pull',['erectors'],['glutes','hams','traps'],'barbell','compound'),
 X('Dumbbell Pullover',['back'],['chest','triceps'],'dumbbell','isolation'),
 X('Machine Pullover',['back'],['chest','triceps'],'machine','isolation'),
 X('Back Extension',['erectors'],['glutes','hams'],'bodyweight','compound'),
 X('Weighted Back Extension',['erectors'],['glutes','hams'],'plate','compound'),
 X('Back Extension Machine',['erectors'],[],'machine','compound'),
 X('Superman',['erectors'],['glutes'],'bodyweight','isolation'),
 X('Negative Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Underhand Dumbbell Row',['back'],['biceps','rdelt','traps'],'dumbbell','compound'),
 X('Wide Grip Chest Supported Row',['back'],['rdelt','biceps','traps'],'machine','compound'),
 // TRAPS
 X('Smith Machine Shrug',['traps'],['forearm'],'smith','isolation'),
 X('Machine Shrug',['traps'],['forearm'],'machine','isolation'),
 X('Cable Shrug',['traps'],['forearm'],'cable','isolation'),
 X('Behind the Back Barbell Shrug',['traps'],['forearm'],'barbell','isolation'),
 X('Single Arm Dumbbell Shrug',['traps'],['forearm'],'dumbbell','isolation'),
 X('Incline Dumbbell Shrug',['traps'],['rdelt'],'dumbbell','isolation'),
 X('Prone Y Raise',['traps'],['rdelt'],'dumbbell','isolation'),
 X('Cable Y Raise',['traps'],['rdelt'],'cable','isolation'),
 X('Cross-Body Cable Y-Raise',['sdelt'],['rdelt'],'cable','isolation'),
 X('Prone T Raise',['traps'],['rdelt'],'dumbbell','isolation'),
 // NECK
 X('Neck Harness Extension',['neck'],[],'plate','isolation',{rirMin:1}),
 X('Neck Flexion Machine',['neckflex'],[],'machine','isolation',{rirMin:1}),
 X('Neck Extension Machine',['neck'],[],'machine','isolation',{rirMin:1}),
 X('Neck Lateral Flexion Machine',['neck'],[],'machine','isolation',{rirMin:1,id:'s_neck_lateral_machine',was:'Neck Lateral Machine'}),
 X('Partner Neck Flexion',['neckflex'],[],'other','isolation',{rirMin:1}),
 X('Partner Neck Extension',['neck'],[],'other','isolation',{rirMin:1}),
 X('Partner Neck Lateral Flexion',['neck'],[],'other','isolation',{rirMin:1}),
 X('Band Neck Flexion',['neckflex'],[],'band','isolation',{rirMin:1}),
 X('Band Neck Extension',['neck'],[],'band','isolation',{rirMin:1}),
 X('Band Neck Lateral Flexion',['neck'],[],'band','isolation',{rirMin:1}),
 X('Cable Neck Flexion',['neckflex'],[],'cable','isolation',{rirMin:1}),
 X('Cable Neck Extension',['neck'],[],'cable','isolation',{rirMin:1}),
 X('Isometric Neck Hold',['neck'],[],'bodyweight','isolation',{rirMin:1}),
 X('Chin Tuck',['neckflex'],[],'bodyweight','isolation',{rirMin:1}),
 X('Lying Head Lift',['neckflex'],[],'bodyweight','isolation',{rirMin:1}),
 X('Cable Neck Lateral Flexion',['neck'],[],'cable','isolation',{rirMin:1}),
 // SIDE DELTS
 X('Seated Lateral Raise',['sdelt'],[],'dumbbell','isolation'),
 X('Leaning Lateral Raise',['sdelt'],[],'dumbbell','isolation'),
 X('Chest Supported Lateral Raise',['sdelt'],['rdelt'],'dumbbell','isolation'),
 X('Lying Lateral Raise',['sdelt'],[],'dumbbell','isolation'),
 X('Behind the Back Cable Lateral Raise',['sdelt'],[],'cable','isolation'),
 X('Band Lateral Raise',['sdelt'],[],'band','isolation'),
 X('Dumbbell Scaption Raise',['sdelt'],['fdelt'],'dumbbell','isolation'),
 X('Dumbbell Upright Row',['sdelt'],['traps','biceps'],'dumbbell','compound'),
 X('Barbell Upright Row',['sdelt'],['traps','biceps'],'barbell','compound'),
 X('Cable Upright Row',['sdelt'],['traps','biceps'],'cable','compound'),
 // FRONT DELTS
 X('Standing Dumbbell Shoulder Press',['fdelt'],['sdelt','triceps'],'dumbbell','compound',{id:'s_dumbbell_shoulder_press',was:'Dumbbell Shoulder Press'}),
 X('Arnold Press',['fdelt'],['sdelt','triceps'],'dumbbell','compound'),
 X('Single Arm Dumbbell Shoulder Press',['fdelt'],['sdelt','triceps','obliques'],'dumbbell','compound',{id:'s_single_arm_dumbbell_press',was:'Single Arm Dumbbell Press'}),
 X('Machine Shoulder Press',['fdelt'],['sdelt','triceps'],'machine','compound'),
 X('Smith Machine Shoulder Press',['fdelt'],['sdelt','triceps'],'smith','compound'),
 X('Seated Overhead Press',['fdelt'],['sdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Push Press',['fdelt'],['triceps','quads','sdelt'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Push Press',['fdelt'],['triceps','quads'],'dumbbell','compound'),
 X('Landmine Press',['fdelt'],['chest','triceps','obliques'],'barbell','compound'),
 X('Kettlebell Press',['fdelt'],['sdelt','triceps','obliques'],'kettlebell','compound'),
 X('Band Overhead Press',['fdelt'],['sdelt','triceps'],'band','compound'),
 X('Pike Push Up',['fdelt'],['triceps','chest','sdelt'],'bodyweight','compound'),
 X('Front Raise',['fdelt'],['sdelt'],'dumbbell','isolation'),
 X('Barbell Front Raise',['fdelt'],['sdelt'],'barbell','isolation'),
 X('Plate Front Raise',['fdelt'],['sdelt'],'plate','isolation'),
 X('Cable Front Raise',['fdelt'],['sdelt'],'cable','isolation'),
 X('Z Press',['fdelt'],['sdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Bottoms Up Kettlebell Press',['fdelt'],['sdelt','forearm','triceps','obliques'],'kettlebell','compound'),
 // REAR DELTS
 X('Rear Delt Fly',['rdelt'],['traps'],'dumbbell','isolation'),
 X('Chest Supported Rear Delt Fly',['rdelt'],['traps'],'dumbbell','isolation'),
 X('Seated Rear Delt Fly',['rdelt'],['traps'],'dumbbell','isolation'),
 X('Cable Rear Delt Fly',['rdelt'],['traps'],'cable','isolation'),
 X('Single Arm Cable Rear Delt Fly',['rdelt'],['traps'],'cable','isolation'),
 X('Rear Delt Row',['rdelt'],['back','biceps','traps'],'dumbbell','compound'),
 X('Cable Rear Delt Row',['rdelt'],['back','biceps'],'cable','compound'),
 X('Band Pull Apart',['rdelt'],['traps'],'band','isolation'),
 X('Band Face Pull',['rdelt'],['traps','cuff'],'band','isolation'),
 // BICEPS
 X('EZ Bar Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Alternating Dumbbell Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Seated Dumbbell Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Cross Body Hammer Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Seated Hammer Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Incline Hammer Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Rope Hammer Curl',['biceps'],['forearm'],'cable','isolation'),
 X('Drag Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Spider Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Concentration Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Zottman Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Bayesian Curl',['biceps'],[],'cable','isolation'),
 X('High Cable Curl',['biceps'],[],'cable','isolation'),
 X('Single Arm Cable Curl',['biceps'],['forearm'],'cable','isolation'),
 X('Lying Cable Curl',['biceps'],['forearm'],'cable','isolation'),
 X('Cable Preacher Curl',['biceps'],[],'cable','isolation'),
 X('EZ Bar Preacher Curl',['biceps'],[],'barbell','isolation'),
 X('Barbell Preacher Curl',['biceps'],[],'barbell','isolation'),
 X('Dumbbell Preacher Curl',['biceps'],[],'dumbbell','isolation'),
 X('Machine Biceps Curl',['biceps'],[],'machine','isolation'),
 X('Band Curl',['biceps'],['forearm'],'band','isolation'),
 X('Wide Grip Barbell Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Close Grip Barbell Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Incline Cable Curl',['biceps'],[],'cable','isolation'),
 X('Hammer Preacher Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Waiter Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 // TRICEPS
 X('Rope Pushdown',['triceps'],[],'cable','isolation',{varOf:'s_triceps_pushdown',v:{handle:'rope'}}),
 X('Straight Bar Pushdown',['triceps'],[],'cable','isolation',{varOf:'s_triceps_pushdown',v:{handle:'straight'}}),
 X('Reverse Grip Pushdown',['triceps'],['forearm'],'cable','isolation',{varOf:'s_triceps_pushdown',v:{grip:'sup'}}),
 X('Single Arm Cable Pushdown',['triceps'],[],'cable','isolation'),
 X('Single Arm Overhead Cable Extension',['triceps'],[],'cable','isolation'),
 X('Overhead Dumbbell Extension',['triceps'],[],'dumbbell','isolation'),
 X('Overhead EZ Bar Extension',['triceps'],[],'barbell','isolation',{rirMin:1}),
 X('Dumbbell Skull Crusher',['triceps'],[],'dumbbell','isolation',{rirMin:1}),
 X('Cable Skull Crusher',['triceps'],[],'cable','isolation'),
 X('Tate Press',['triceps'],[],'dumbbell','isolation',{rirMin:1}),
 X('Dumbbell Kickback',['triceps'],[],'dumbbell','isolation'),
 X('Cable Triceps Kickback',['triceps'],[],'cable','isolation',{id:'s_cable_kickback',was:'Cable Kickback'}),
 X('Bench Dip',['triceps'],['chest'],'bodyweight','compound'),
 X('Triceps Dip',['chest','triceps'],['fdelt'],'bodyweight','compound'),
 X('Machine Triceps Dip',['triceps'],['chest'],'machine','compound'),
 X('Triceps Extension Machine',['triceps'],[],'machine','isolation'),
 X('JM Press',['triceps'],['chest'],'barbell','compound',{rirMin:1}),
 X('Smith Machine Close Grip Bench Press',['triceps','chest'],['fdelt'],'smith','compound'),
 X('Close Grip Dumbbell Press',['triceps','chest'],['fdelt'],'dumbbell','compound'),
 X('Close Grip Incline Barbell Press',['triceps','chest'],['fdelt'],'barbell','compound',{rirMin:1}),
 X('Close Grip Incline Dumbbell Press',['triceps','chest'],['fdelt'],'dumbbell','compound'),
 X('Diamond Push Up',['triceps','chest'],['fdelt'],'bodyweight','compound'),
 X('Bodyweight Triceps Extension',['triceps'],[],'bodyweight','isolation'),
 X('Band Pushdown',['triceps'],[],'band','isolation'),
 X('Band Overhead Triceps Extension',['triceps'],[],'band','isolation'),
 X('EZ Bar Skull Crusher',['triceps'],[],'barbell','isolation',{rirMin:1}),
 X('Incline Skull Crusher',['triceps'],[],'barbell','isolation',{rirMin:1}),
 X('V Bar Pushdown',['triceps'],[],'cable','isolation',{varOf:'s_triceps_pushdown',v:{handle:'v'}}),
 // FOREARMS
 X('Reverse Wrist Curl',['forearm'],[],'dumbbell','isolation'),
 X('Barbell Wrist Curl',['forearm'],[],'barbell','isolation'),
 X('Barbell Reverse Wrist Curl',['forearm'],[],'barbell','isolation'),
 X('Cable Wrist Curl',['forearm'],[],'cable','isolation'),
 X('Reverse Curl',['forearm'],['biceps'],'barbell','isolation'),
 X('Cable Reverse Curl',['forearm'],['biceps'],'cable','isolation'),
 X('Farmers Walk',['forearm'],['traps','abs'],'dumbbell','compound'),
 X('Dead Hang',['forearm'],[],'bodyweight','isolation'),
 X('Plate Pinch',['forearm'],[],'plate','isolation'),
 X('Wrist Roller',['forearm'],[],'other','isolation'),
 X('Hand Gripper',['forearm'],[],'other','isolation'),
 X('Finger Curl',['forearm'],[],'barbell','isolation'),
 // QUADS
 X('Low Bar Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Pause Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Box Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Zercher Squat',['quads'],['glutes','adduct','abs'],'barbell','compound',{rirMin:1}),
 X('Safety Bar Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Barbell Hack Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Barbell Step Up',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Barbell Walking Lunge',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Barbell Reverse Lunge',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Thruster',['quads'],['fdelt','glutes','triceps'],'barbell','compound',{rirMin:1}),
 X('Goblet Squat',['quads'],['glutes'],'dumbbell','compound'),
 X('Dumbbell Squat',['quads'],['glutes'],'dumbbell','compound'),
 X('Kettlebell Goblet Squat',['quads'],['glutes'],'kettlebell','compound'),
 X('Dumbbell Sumo Squat',['quads'],['glutes','adduct'],'dumbbell','compound',{id:'s_sumo_squat',was:'Sumo Squat'}),
 X('Dumbbell Lunge',['quads'],['glutes'],'dumbbell','compound'),
 X('Dumbbell Walking Lunge',['quads'],['glutes'],'dumbbell','compound',{id:'s_walking_lunge',was:'Walking Lunge'}),
 X('Dumbbell Reverse Lunge',['quads'],['glutes'],'dumbbell','compound',{id:'s_reverse_lunge',was:'Reverse Lunge'}),
 X('Dumbbell Split Squat',['quads'],['glutes'],'dumbbell','compound'),
 X('Front Foot Elevated Split Squat',['quads'],['glutes'],'dumbbell','compound'),
 X('Dumbbell Step Up',['quads'],['glutes'],'dumbbell','compound'),
 X('Dumbbell Thruster',['quads'],['fdelt','glutes','triceps'],'dumbbell','compound'),
 X('Smith Machine Split Squat',['quads'],['glutes'],'smith','compound'),
 X('Smith Machine Lunge',['quads'],['glutes'],'smith','compound'),
 X('Pendulum Squat',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('V Squat',['quads'],['glutes','adduct'],'machine','compound'),
 X('Reverse Hack Squat',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Machine Squat',['quads'],['glutes','adduct'],'machine','compound'),
 X('Single Leg Press',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Vertical Leg Press',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Single Leg Extension',['quads'],[],'machine','isolation'),
 X('Trap Bar Deadlift',['quads'],['glutes','hams','erectors','traps'],'barbell','compound',{rirMin:1}),
 X('Bodyweight Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Jump Squat',['quads'],['glutes','calves'],'bodyweight','compound'),
 X('Box Jump',['quads'],['glutes','calves'],'bodyweight','compound'),
 X('Pistol Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Wall Sit',['quads'],['glutes'],'bodyweight','isolation'),
 X('Heels Elevated Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Sissy Squat',['quads'],[],'bodyweight','isolation'),
 X('Bodyweight Lunge',['quads'],['glutes'],'bodyweight','compound'),
 X('Bodyweight Split Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Sled Push',['quads'],['glutes','calves'],'other','compound'),
 X('Backward Sled Drag',['quads'],['calves'],'other','compound'),
 X('Wide Stance Leg Press',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Narrow Stance Leg Press',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Smith Machine Front Squat',['quads'],['glutes','adduct'],'smith','compound'),
 X('Landmine Squat',['quads'],['glutes'],'barbell','compound'),
 X('Barbell Bulgarian Split Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Reverse Nordic Curl',['quads'],[],'bodyweight','isolation'),
 // HAMSTRINGS
 X('Stiff Leg Deadlift',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Romanian Deadlift',['hams'],['glutes','erectors'],'dumbbell','compound',{rirMin:1}),
 X('Dumbbell Single Leg Romanian Deadlift',['hams'],['glutes','erectors'],'dumbbell','compound',{rirMin:1,id:'s_single_leg_romanian_deadlift',was:'Single Leg Romanian Deadlift'}),
 X('Smith Machine Romanian Deadlift',['hams'],['glutes','erectors'],'smith','compound',{rirMin:1}),
 X('Good Morning',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1}),
 X('Deficit Deadlift',['hams'],['glutes','erectors','quads'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Deadlift',['hams'],['glutes','erectors','quads'],'dumbbell','compound'),
 X('Kettlebell Deadlift',['hams'],['glutes','erectors','quads'],'kettlebell','compound'),
 X('Standing Leg Curl',['hams'],[],'machine','isolation'),
 X('Cable Leg Curl',['hams'],[],'cable','isolation'),
 X('Dumbbell Leg Curl',['hams'],[],'dumbbell','isolation'),
 X('Nordic Curl',['hams'],['glutes'],'bodyweight','isolation'),
 X('Glute Ham Raise',['hams'],['glutes','erectors'],'bodyweight','compound'),
 X('Slider Leg Curl',['hams'],['glutes'],'bodyweight','isolation'),
 X('Stability Ball Leg Curl',['hams'],['glutes'],'bodyweight','isolation'),
 // GLUTES
 X('Dumbbell Hip Thrust',['glutes'],['hams'],'dumbbell','compound'),
 X('Smith Machine Hip Thrust',['glutes'],['hams'],'smith','compound'),
 X('Machine Hip Thrust',['glutes'],['hams'],'machine','compound'),
 X('Single Leg Hip Thrust',['glutes'],['hams'],'bodyweight','compound'),
 X('Glute Bridge',['glutes'],['hams'],'bodyweight','compound'),
 X('Barbell Glute Bridge',['glutes'],['hams'],'barbell','compound'),
 X('Single Leg Glute Bridge',['glutes'],['hams'],'bodyweight','compound'),
 X('Cable Pull Through',['glutes'],['hams','erectors'],'cable','compound'),
 X('Cable Glute Kickback',['glutes'],['hams'],'cable','isolation'),
 X('Machine Glute Kickback',['glutes'],['hams'],'machine','isolation'),
 X('Donkey Kick',['glutes'],['hams'],'bodyweight','isolation'),
 X('Hip Abduction Machine',['abduct'],['glutes'],'machine','isolation'),
 X('Cable Hip Abduction',['abduct'],['glutes'],'cable','isolation'),
 X('Banded Lateral Walk',['abduct'],['glutes'],'band','isolation'),
 X('Reverse Hyperextension',['glutes'],['hams','erectors'],'machine','compound'),
 X('Glute Focused Back Extension',['erectors'],['glutes','hams'],'bodyweight','compound'),
 X('Kettlebell Swing',['glutes'],['hams','erectors'],'kettlebell','compound'),
 X('Sumo Deadlift',['hams'],['glutes','quads','erectors'],'barbell','compound',{rirMin:1}),
 X('Curtsy Lunge',['glutes'],['quads'],'dumbbell','compound'),
 X('Dumbbell Lateral Lunge',['quads'],['glutes','adduct'],'dumbbell','compound',{id:'s_lateral_lunge',was:'Lateral Lunge'}),
 X('Frog Pump',['glutes'],[],'bodyweight','isolation'),
 X('Fire Hydrant',['abduct'],['glutes'],'bodyweight','isolation'),
 X('Banded Clamshell',['abduct'],['glutes'],'band','isolation'),
 // CALVES
 X('Smith Machine Calf Raise',['calves'],[],'smith','isolation'),
 X('Donkey Calf Raise',['calves'],[],'machine','isolation'),
 X('Single Leg Calf Raise',['calves'],[],'bodyweight','isolation'),
 X('Dumbbell Calf Raise',['calves'],[],'dumbbell','isolation'),
 X('Barbell Calf Raise',['calves'],[],'barbell','isolation'),
 X('Leg Press Calf Raise',['calves'],[],'machine','isolation'),
 X('Leg Press Calf Jump',['calves'],[],'machine','isolation'),
 X('Dumbbell Calf Jump',['calves'],[],'dumbbell','isolation'),
 X('Bodyweight Calf Raise',['calves'],[],'bodyweight','isolation'),
 X('Seated Dumbbell Calf Raise',['calves'],[],'dumbbell','isolation'),
 // ABS
 X('Suitcase Carry',['obliques'],['forearm','traps'],'dumbbell','compound'),
 X('Crunch',['abs'],[],'bodyweight','isolation'),
 X('Weighted Crunch',['abs'],[],'plate','isolation'),
 X('Decline Crunch',['abs'],[],'bodyweight','isolation'),
 X('Machine Crunch',['abs'],[],'machine','isolation'),
 X('Reverse Crunch',['abs'],[],'bodyweight','isolation'),
 X('Sit Up',['abs'],[],'bodyweight','isolation'),
 X('Decline Sit Up',['abs'],[],'bodyweight','isolation'),
 X('V Up',['abs'],[],'bodyweight','isolation'),
 X('Bicycle Crunch',['obliques','abs'],[],'bodyweight','isolation'),
 X('Russian Twist',['obliques'],['abs'],'plate','isolation'),
 X('Cable Woodchop',['obliques'],['abs'],'cable','compound'),
 X('Low-to-High Cable Woodchop',['obliques'],['abs'],'cable','compound'),
 X('Pallof Press',['obliques'],['abs'],'cable','isolation'),
 X('Side Plank',['obliques'],['abs','abduct'],'bodyweight','isolation'),
 X('Weighted Plank',['abs'],[],'plate','isolation'),
 X('Dead Bug',['abs'],[],'bodyweight','isolation'),
 X('Bird Dog',['erectors'],['abs','glutes'],'bodyweight','isolation'),
 X('Hollow Hold',['abs'],[],'bodyweight','isolation'),
 X('Lying Leg Raise',['abs'],[],'bodyweight','isolation'),
 X('Hanging Knee Raise',['abs'],[],'bodyweight','isolation'),
 X('Captain\'s Chair Leg Raise',['abs'],[],'bodyweight','isolation',{id:'s_captains_chair_leg_raise',was:'Captains Chair Leg Raise'}),
 X('Toes to Bar',['abs'],['forearm'],'bodyweight','isolation'),
 X('L Sit',['abs'],['fdelt','triceps'],'bodyweight','isolation'),
 X('Dumbbell Side Bend',['obliques'],[],'dumbbell','isolation'),
 X('Cable Side Bend',['obliques'],[],'cable','isolation'),
 X('Barbell Rollout',['abs'],[],'barbell','isolation'),
 X('Landmine Rotation',['obliques'],['abs'],'barbell','compound'),
 X('Rotary Torso Machine',['obliques'],['abs'],'machine','isolation'),
 X('Oblique Crunch',['obliques'],['abs'],'bodyweight','isolation'),
 X('Windshield Wiper',['obliques'],['abs'],'bodyweight','isolation'),
 X('Flutter Kick',['abs'],[],'bodyweight','isolation'),
 X('Mountain Climber',['abs'],['quads','fdelt'],'bodyweight','compound'),
 X('Standing Cable Crunch',['abs'],[],'cable','isolation'),
 /* ---------- the groups the catalogue used to have no movements for ----------
    Adductors, the rotator cuff, the obliques as something other than the abs,
    the erectors as something other than the lats, and the front of the shin.
    Every machine below is in ordinary commercial gyms; the import used to send
    all of it to the wrong muscle because there was nowhere right to send it. */
 X('Hip Adduction Machine',['adduct'],[],'machine','isolation'),
 X('Cable Hip Adduction',['adduct'],[],'cable','isolation'),
 X('Copenhagen Plank',['adduct'],['obliques'],'bodyweight','isolation'),
 X('Copenhagen Hip Adduction',['adduct'],['obliques'],'bodyweight','isolation'),
 X('Cossack Squat',['quads'],['adduct','glutes'],'bodyweight','compound'),
 X('Side Lying Hip Abduction',['abduct'],[],'bodyweight','isolation'),
 X('External Rotation',['cuff'],['rdelt'],'cable','isolation'),
 X('Dumbbell External Rotation',['cuff'],['rdelt'],'dumbbell','isolation'),
 X('Band External Rotation',['cuff'],['rdelt'],'band','isolation'),
 X('Internal Rotation',['cuff'],[],'cable','isolation'),
 X('Cuban Press',['cuff'],['sdelt','traps'],'dumbbell','compound'),
 X('Cable Torso Rotation',['obliques'],['abs'],'cable','isolation'),
 X('Weighted Side Plank',['obliques'],['abs','abduct'],'plate','isolation'),
 X('Tibialis Raise',['tibialis'],[],'bodyweight','isolation'),
 X('Weighted Tibialis Raise',['tibialis'],[],'plate','isolation'),
 X('Band Dorsiflexion',['tibialis'],[],'band','isolation'),
 X('Landmine Row',['back'],['biceps','rdelt','traps'],'barbell','compound'),
 X('Dumbbell Reverse Curl',['forearm'],['biceps'],'dumbbell','isolation'),
 X('Banded Hip Adduction',['adduct'],[],'band','isolation'),
 X('Adductor Slide',['adduct'],['abs'],'bodyweight','isolation'),
 X('Side Lying External Rotation',['cuff'],['rdelt'],'dumbbell','isolation'),
 X('Prone External Rotation',['cuff'],['rdelt'],'dumbbell','isolation'),
 X('90/90 External Rotation',['cuff'],['rdelt'],'cable','isolation',{id:'s_ninety_ninety_external_rotation',was:'Ninety Ninety External Rotation'}),
 X('Full Can Raise',['cuff'],['sdelt'],'dumbbell','isolation'),
 X('Jefferson Curl',['erectors'],['hams'],'dumbbell','isolation',{rirMin:2}),
 X('Seated Good Morning',['erectors'],['hams','glutes'],'barbell','compound',{rirMin:1}),
 X('Band Back Extension',['erectors'],['glutes','hams'],'band','isolation'),
 X('Seated Tibialis Raise',['tibialis'],[],'plate','isolation'),
 X('Tib Bar Raise',['tibialis'],[],'plate','isolation'),
 /* From Hevy's library, so an import lands on a movement and the picker has it. */
 X('21s Bicep Curl',['biceps'],[],'barbell','isolation'),
 X('Ab Scissors',['abs'],[],'bodyweight','isolation'),
 X('Around The World',['chest'],['fdelt'],'dumbbell','isolation',{weak:1}),
 X('Assisted Pistol Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Ball Slam',['abs'],['back','sdelt'],'other','compound'),
 X('Battle Ropes',[],[],'other','other',{track:'dur'}),
 X('Bear Crawl',['abs'],['fdelt','quads'],'bodyweight','compound'),
 X('Behind the Back Wrist Curl',['forearm'],[],'barbell','isolation'),
 X('Cable Bench Press',['chest'],['triceps','fdelt'],'cable','compound'),
 X('Smith Machine Bent Over Row',['back'],['rdelt','biceps','traps','erectors'],'smith','compound'),
 X('Suspension Biceps Curl',['biceps'],[],'other','isolation'),
 X('Bicycle Crunch Raised Legs',['obliques','abs'],[],'bodyweight','isolation'),
 X('Burpee',['quads'],['chest','abs'],'bodyweight','compound'),
 X('Burpee Broad Jump',['quads'],['glutes','chest'],'bodyweight','compound'),
 X('Burpee Over the Bar',['quads'],['glutes','chest'],'bodyweight','compound'),
 X('Cable Pallof Press',['obliques'],['abs'],'cable','isolation'),
 X('Cable Twist Down to Up',['obliques'],['abs'],'cable','isolation'),
 X('Cable Twist Up to Down',['obliques'],['abs'],'cable','isolation'),
 X('Calf Extension Machine',['calves'],[],'machine','isolation'),
 X('Band Chest Fly',['chest'],['fdelt'],'band','isolation'),
 X('Suspension Chest Fly',['chest'],['fdelt'],'other','isolation'),
 X('Band Chest Press',['chest'],['triceps','fdelt'],'band','compound'),
 X('Clap Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Clean',['quads'],['glutes','hams','traps','erectors'],'barbell','compound',{rirMin:1}),
 X('Clean and Jerk',['quads'],['glutes','traps','fdelt','triceps','erectors'],'barbell','compound',{rirMin:1}),
 X('Clean and Press',['quads'],['glutes','traps','fdelt','triceps','erectors','sdelt'],'barbell','compound'),
 X('Clean Pull',['hams'],['glutes','traps','erectors'],'barbell','compound'),
 X('Band Deadlift',['glutes'],['hams','erectors'],'band','compound'),
 X('Deadlift High Pull',['traps'],['glutes','hams','sdelt'],'barbell','compound'),
 X('Decline Dumbbell Fly',['chest'],['fdelt'],'dumbbell','isolation'),
 X('Downward Dog',[],[],'bodyweight','other',{track:'dur'}),
 X('Dragon Flag',['abs'],[],'bodyweight','isolation'),
 X('Dragonfly',['abs'],[],'bodyweight','isolation'),
 X('Dumbbell Snatch',['glutes'],['hams','traps','sdelt','erectors'],'dumbbell','compound'),
 X('Elbow to Knee',['obliques'],['abs'],'bodyweight','isolation'),
 X('Feet Up Bench Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Floor Triceps Dip',['triceps'],['chest'],'bodyweight','compound'),
 X('Frog Jump',['quads'],['glutes'],'bodyweight','compound'),
 X('Front Lever Hold',['back'],['abs'],'bodyweight','isolation'),
 X('Front Lever Raise',['back'],['abs'],'bodyweight','compound'),
 X('Band Front Raise',['fdelt'],['sdelt'],'band','isolation'),
 X('Suspension Front Raise',['fdelt'],['sdelt'],'other','isolation'),
 X('Full Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Glute Kickback on Floor',['glutes'],['hams'],'bodyweight','isolation'),
 X('Gorilla Row',['back'],['rdelt','biceps','traps'],'kettlebell','compound'),
 X('Band Hammer Curl',['biceps'],['forearm'],'band','isolation'),
 X('Handstand Hold',['fdelt'],['triceps','traps'],'bodyweight','isolation'),
 X('Handstand Push Up',['fdelt'],['triceps','traps','sdelt'],'bodyweight','compound'),
 X('Hang Clean',['quads'],['glutes','traps','hams'],'barbell','compound'),
 X('Hang Snatch',['glutes'],['hams','traps','sdelt','quads'],'barbell','compound'),
 X('Heel Taps',['obliques'],['abs'],'bodyweight','isolation'),
 X('High Knee Skips',[],[],'bodyweight','other',{track:'dur'}),
 X('High Knees',[],[],'bodyweight','other',{track:'dur'}),
 X('Hollow Rock',['abs'],[],'bodyweight','isolation'),
 X('Suspension Jack Knife',['abs'],[],'other','isolation'),
 X('Jump Shrug',['traps'],['glutes','quads'],'barbell','compound'),
 X('Jumping Jack',[],[],'bodyweight','other',{track:'dur'}),
 X('Jumping Lunge',['quads'],['glutes'],'bodyweight','compound'),
 X('Kettlebell Around the World',['abs'],['sdelt','forearm'],'kettlebell','isolation'),
 X('Kettlebell Clean',['glutes'],['hams','traps','erectors'],'kettlebell','compound'),
 X('Kettlebell Curl',['biceps'],['forearm'],'kettlebell','isolation'),
 X('Kettlebell Halo',['sdelt'],['fdelt','abs'],'kettlebell','isolation'),
 X('Kettlebell High Pull',['traps'],['glutes','sdelt'],'kettlebell','compound'),
 X('Kettlebell Snatch',['glutes'],['hams','sdelt','traps','erectors'],'kettlebell','compound'),
 X('Turkish Get Up',['abs'],['fdelt','glutes'],'kettlebell','compound'),
 X('Kipping Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Knee Raise Parallel Bars',['abs'],[],'bodyweight','isolation'),
 X('Leg Raise Parallel Bars',['abs'],[],'bodyweight','isolation'),
 X('Kneeling Band Pulldown',['back'],['biceps'],'band','compound'),
 X('L-Sit Hold',['abs'],['triceps'],'bodyweight','isolation'),
 X('Landmine 180',['obliques'],['abs','fdelt'],'barbell','isolation'),
 X('Landmine Squat and Press',['quads'],['fdelt','glutes','triceps'],'barbell','compound'),
 X('Lateral Box Jump',['quads'],['glutes','calves'],'bodyweight','compound'),
 X('Lateral Squat',['quads'],['adduct','glutes'],'bodyweight','compound'),
 X('Horizontal Leg Press',['quads'],['glutes','adduct'],'machine','compound',{rirMin:1}),
 X('Barbell Lunge',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Suspension Low Row',['back'],['biceps','rdelt','traps'],'other','compound'),
 X('Lying Knee Raise',['abs'],[],'bodyweight','isolation'),
 X('Muscle Up',['back'],['chest','triceps','biceps'],'bodyweight','compound'),
 X('One Arm Push Up',['chest'],['triceps','obliques','fdelt'],'bodyweight','compound'),
 X('Overhead Cable Curl',['biceps'],[],'cable','isolation'),
 X('Overhead Dumbbell Lunge',['quads'],['glutes','fdelt'],'dumbbell','compound'),
 X('Overhead Plate Raise',['fdelt'],['sdelt'],'plate','isolation'),
 X('Overhead Squat',['quads'],['glutes','traps','abs','adduct'],'barbell','compound',{rirMin:1}),
 X('Partial Glute Bridge',['glutes'],[],'barbell','isolation'),
 X('Pinwheel Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Plank Push Up',['triceps'],['chest','abs','fdelt'],'bodyweight','compound'),
 X('Plate Curl',['biceps'],['forearm'],'plate','isolation'),
 X('Power Clean',['quads'],['glutes','traps','hams','erectors'],'barbell','compound',{rirMin:1}),
 X('Power Snatch',['glutes'],['hams','traps','sdelt','erectors','quads'],'barbell','compound'),
 X('Snatch',['glutes'],['quads','hams','traps','sdelt','erectors'],'barbell','compound',{rirMin:1}),
 X('Press Under',['fdelt'],['triceps','traps'],'barbell','compound',{rirMin:1}),
 X('Reverse Grip Concentration Curl',['biceps'],['forearm'],'dumbbell','isolation'),
 X('Reverse Plank',['glutes'],['hams','erectors'],'bodyweight','isolation'),
 X('Ring Dip',['chest','triceps'],['fdelt'],'bodyweight','compound'),
 X('Ring Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Bodyweight Russian Twist',['obliques'],['abs'],'bodyweight','isolation'),
 X('Scapular Pull Up',['traps'],['back'],'bodyweight','isolation'),
 X('Straight Bar Cable Row',['back'],['rdelt','biceps','traps'],'cable','compound',{varOf:'s_seated_cable_row',v:{handle:'straight'},id:'s_cable_row_bar_grip',was:'Cable Row Bar Grip'}),
 X('Seated Barbell Wrist Curl',['forearm'],[],'barbell','isolation'),
 X('Shoulder Taps',['abs'],['fdelt'],'bodyweight','isolation'),
 X('Single Arm Landmine Press',['fdelt'],['triceps','chest','obliques'],'barbell','compound'),
 X('Single Leg Dumbbell Hip Thrust',['glutes'],['hams'],'dumbbell','isolation'),
 X('Sled Pull',['quads'],['glutes','back'],'other','compound'),
 X('Barbell Spider Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Spiderman',[],[],'bodyweight','other',{track:'dur'}),
 X('Split Jerk',['fdelt'],['triceps','quads','glutes','sdelt'],'barbell','compound',{rirMin:1}),
 X('Band Squat',['quads'],['glutes'],'band','compound'),
 X('Suspension Squat',['quads'],['glutes'],'other','compound'),
 X('Standing Cable Glute Kickback',['glutes'],['hams'],'cable','isolation'),
 X('Sternum Pull Up',['back'],['biceps','rdelt'],'bodyweight','compound'),
 X('Barbell Sumo Squat',['quads'],['adduct','glutes'],'barbell','compound',{rirMin:1}),
 X('Kettlebell Sumo Squat',['quads'],['adduct','glutes'],'kettlebell','compound'),
 X('Kettlebell Thruster',['quads'],['fdelt','glutes','triceps'],'kettlebell','compound'),
 X('Toe Touch',[],[],'bodyweight','other',{track:'dur'}),
 X('Suspension Triceps Extension',['triceps'],[],'other','isolation'),
 X('Vertical Traction Machine',['back'],['biceps'],'machine','compound'),
 X('Wall Ball',['quads'],['fdelt','glutes'],'other','compound'),
 X('Wide-Elbow Triceps Press',['triceps'],['chest'],'dumbbell','isolation'),

 /* ---------- what is in a session but is not a lift ----------
    A warm-up, a cool-down, stretching, mobility and the cardio machines.
    They are here so that the app KNOWS what they record rather than
    guessing it from the name: Ivan's plan showed "Warm Up - Reps 1-1,
    Rest 2:30", because a movement with no entry was weight x reps like
    everything else, and a name pattern cannot be trusted to recognise what
    "Warm Up" is.

    No primary muscle, on purpose: none of these is hypertrophy work and
    none of them belongs in the week's sets against MEV and MRV. The kind
    says how it is recorded — `dur` one block of minutes, `dist` distance
    and time — and every screen reads that one field. */
 /* ---------- movements the Garmin exercise list names that the catalogue lacked (11 Dec) ----------
    Added by meaning, not by name: a Garmin name that is one of our movements under another word is mapped
    in scripts/garmin-exercises.js instead. Muscles and the heavy-lift RIR floor follow the movement's base lift. */
 X('Spoto Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Board Press',['chest'],['triceps','fdelt'],'barbell','compound',{rirMin:1}),
 X('Reverse Grip Incline Bench Press',['chest'],['fdelt','triceps'],'barbell','compound',{rirMin:1}),
 X('Neutral Grip Incline Dumbbell Press',['chest'],['fdelt','triceps'],'dumbbell','compound'),
 X('Alternating Dumbbell Bench Press',['chest'],['triceps','fdelt'],'dumbbell','compound'),
 X('Single Arm Incline Dumbbell Press',['chest'],['fdelt','triceps','obliques'],'dumbbell','compound'),
 X('Incline Dumbbell Squeeze Press',['chest'],['triceps','fdelt'],'dumbbell','isolation'),
 X('Single Arm Pec Deck',['chest'],['fdelt'],'machine','isolation'),
 X('Hand Release Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Staggered Hands Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Landmine Chest Press',['chest'],['fdelt','triceps'],'barbell','compound'),
 X('Kettlebell Chest Press',['chest'],['triceps','fdelt'],'kettlebell','compound'),
 X('Alternating Dumbbell Row',['back'],['rdelt','biceps','traps'],'dumbbell','compound'),
 X('Standing Cable Row',['back'],['rdelt','biceps','traps'],'cable','compound'),
 X('Kroc Row',['back'],['rdelt','biceps','forearm','traps'],'dumbbell','compound'),
 X('EZ Bar Pullover',['back'],['chest','triceps'],'barbell','isolation'),
 X('Close Grip Chin Up',['back'],['biceps'],'bodyweight','compound'),
 X('Mixed Grip Pull Up',['back'],['biceps'],'bodyweight','compound'),
 X('Wide Grip Barbell Shrug',['traps'],['forearm'],'barbell','isolation'),
 X('Single Leg Back Extension',['erectors'],['glutes','hams'],'bodyweight','compound'),
 X('Single Arm Cable Row with Rotation',['back'],['rdelt','biceps','obliques','traps'],'cable','compound'),
 X('Seated Alternating Dumbbell Shoulder Press',['fdelt'],['sdelt','triceps'],'dumbbell','compound',{id:'s_alternating_dumbbell_shoulder_press',was:'Alternating Dumbbell Shoulder Press'}),
 X('Cheat Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Alternating Incline Dumbbell Curl',['biceps'],[],'dumbbell','isolation'),
 X('Behind the Back Reverse Wrist Curl',['forearm'],[],'barbell','isolation'),
 X('Dumbbell Radial Deviation',['forearm'],[],'dumbbell','isolation'),
 X('Dumbbell Pronation and Supination',['forearm'],[],'dumbbell','isolation'),
 X('Lying Triceps Extension to Close Grip Press',['triceps'],['chest','fdelt'],'barbell','compound'),
 X('Single Arm Overhead Dumbbell Extension',['triceps'],[],'dumbbell','isolation'),
 X('Wide Stance Barbell Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Wide Stance Goblet Squat',['quads'],['glutes','adduct'],'dumbbell','compound'),
 X('Dumbbell Front Squat',['quads'],['glutes'],'dumbbell','compound'),
 X('Anderson Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Spanish Squat',['quads'],['glutes'],'band','isolation'),
 X('Banded Terminal Knee Extension',['quads'],[],'band','isolation'),
 X('Dumbbell Lateral Step Up',['quads'],['glutes','abduct'],'dumbbell','compound'),
 X('Single Leg Box Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Shrimp Squat',['quads'],['glutes'],'bodyweight','compound'),
 X('Barbell Split Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Heels Elevated Goblet Squat',['quads'],['glutes'],'dumbbell','compound',{id:'s_heel_elevated_goblet_squat',was:'Heel Elevated Goblet Squat'}),
 X('Barbell Single Leg Romanian Deadlift',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1,id:'s_barbell_single_leg_deadlift',was:'Barbell Single Leg Deadlift'}),
 X('Zercher Good Morning',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1}),
 X('Band Good Morning',['hams'],['glutes','erectors'],'band','compound'),
 X('B Stance Romanian Deadlift',['hams'],['glutes','erectors'],'dumbbell','compound'),
 X('Landmine Romanian Deadlift',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1}),
 X('Trap Bar Romanian Deadlift',['hams'],['glutes','erectors'],'barbell','compound',{rirMin:1}),
 X('Kettlebell Sumo Deadlift',['hams'],['glutes','quads','erectors'],'kettlebell','compound'),
 X('Snatch Grip Deadlift',['hams'],['erectors','glutes','traps'],'barbell','compound',{rirMin:1}),
 X('Single Leg Seated Leg Curl',['hams'],[],'machine','isolation'),
 X('Single Leg Lying Leg Curl',['hams'],[],'machine','isolation'),
 X('Sliding Reverse Lunge',['quads'],['glutes'],'bodyweight','compound'),
 X('Deficit Reverse Lunge',['quads'],['glutes'],'dumbbell','compound'),
 X('Barbell Lateral Lunge',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1,id:'s_barbell_side_lunge',was:'Barbell Side Lunge'}),
 X('Banded Hip Thrust',['glutes'],['hams','abduct'],'band','compound'),
 X('B Stance Hip Thrust',['glutes'],['hams'],'barbell','compound'),
 X('Marching Glute Bridge',['glutes'],['hams','abs'],'bodyweight','compound'),
 X('Seated Banded Hip Abduction',['abduct'],['glutes'],'band','isolation'),
 X('Single Leg Seated Calf Raise',['calves'],[],'dumbbell','isolation'),
 X('Hack Squat Calf Raise',['calves'],[],'machine','isolation'),
 X('Hanging Oblique Knee Raise',['obliques'],['abs'],'bodyweight','isolation'),
 X('Incline Reverse Crunch',['abs'],[],'bodyweight','isolation'),
 X('Feet Elevated Plank',['abs'],[],'bodyweight','isolation',{id:'s_elevated_feet_plank',was:'Elevated Feet Plank'}),
 X('Extended Plank',['abs'],[],'bodyweight','isolation'),
 X('Side Plank with Leg Lift',['obliques'],['abduct','abs'],'bodyweight','isolation'),
 X('Half Kneeling Cable Chop',['obliques'],['abs'],'cable','compound'),
 X('Dumbbell Chop',['obliques'],['abs'],'dumbbell','compound'),
 X('Kettlebell Windmill',['obliques'],['abs','hams','cuff'],'kettlebell','compound'),
 X('Single Arm Kettlebell Swing',['glutes'],['hams','erectors'],'kettlebell','compound'),
 X('Single Arm Dumbbell Swing',['glutes'],['hams','erectors'],'dumbbell','compound'),
 X('Warm Up',[],[],'other','other',{track:'dur'}),
 X('Cool Down',[],[],'other','other',{track:'dur'}),
 X('Stretching',[],[],'bodyweight','other',{track:'dur'}),
 X('Mobility',[],[],'bodyweight','other',{track:'dur'}),
 X('Foam Rolling',[],[],'other','other',{track:'dur'}),
 X('Treadmill',[],[],'machine','other',{track:'dist'}),
 X('Stationary bike',[],[],'machine','other',{track:'dist'}),
 X('Elliptical',[],[],'machine','other',{track:'dist'}),
 X('Rowing Machine',[],[],'machine','other',{track:'dist'}),
 X('Stair Climber',[],[],'machine','other',{track:'dist'}),
 X('Ski Erg',[],[],'machine','other',{track:'dist'}),
 X('Assault Bike',[],[],'machine','other',{track:'dist'}),
 X('Walk',[],[],'bodyweight','other',{track:'dist'}),
 X('Running',[],[],'bodyweight','other',{track:'dist'}),
 X('Swimming',[],[],'other','other',{track:'dist'}),
 X('Jump Rope',[],[],'other','other',{track:'dur'}),
 /* ---------- T-GX 2: more of the Garmin exercise list (11 Dec, ported onto this catalogue 22 Dec) ----------
    Each was checked against the whole catalogue first (one movement = one entry, Ivan, 13 Dec): a Garmin name that
    is one of our movements under other words — a grip, a handle, a tempo, an arm position — is mapped in
    scripts/garmin-exercises.js instead (BYNAME / ALSO). Muscles, the RIR floor and the side follow each movement's
    nearest base lift in this file. The text is keyed (data/strings/exd-names.js). */
 X('Quarter Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Heels Elevated Barbell Squat',['quads'],['glutes','adduct'],'barbell','compound',{rirMin:1}),
 X('Overhead Dumbbell Squat',['quads'],['glutes','traps','abs'],'dumbbell','compound'),
 X('Dumbbell Crossover Step Up',['quads'],['glutes','abduct'],'dumbbell','compound'),
 X('Front Foot Elevated Barbell Split Squat',['quads'],['glutes'],'barbell','compound',{rirMin:1}),
 X('Overhead Dumbbell Split Squat',['quads'],['glutes','fdelt'],'dumbbell','compound'),
 X('Sliding Lateral Lunge',['quads'],['glutes','adduct'],'bodyweight','compound'),
 X('Overhead Dumbbell Reverse Lunge',['quads'],['glutes','fdelt'],'dumbbell','compound'),
 X('Offset Dumbbell Lunge',['quads'],['glutes','obliques'],'dumbbell','compound'),
 X('Single Leg Deadlift to Row',['hams'],['glutes','erectors','back'],'dumbbell','compound',{rirMin:1}),
 X('Single Arm Dumbbell Deadlift',['hams'],['glutes','erectors','quads','obliques'],'dumbbell','compound'),
 X('Stiff Leg Deadlift to Row',['back'],['hams','erectors','biceps','rdelt','traps'],'barbell','compound',{rirMin:1}),
 X('Single Leg Foot Elevated Glute Bridge',['glutes'],['hams'],'bodyweight','compound'),
 X('Stability Ball Glute Bridge',['glutes'],['hams'],'bodyweight','compound'),
 X('Band Glute Bridge',['glutes'],['hams','abduct'],'band','compound'),
 X('Single Leg Donkey Calf Raise',['calves'],[],'bodyweight','isolation'),
 X('Single Leg Dumbbell Calf Raise',['calves'],[],'dumbbell','isolation'),
 X('Single Leg Bent Knee Calf Raise',['calves'],[],'bodyweight','isolation'),
 X('Band Calf Raise',['calves'],[],'band','isolation'),
 X('Single Leg Dumbbell Row',['back'],['rdelt','biceps','traps'],'dumbbell','compound'),
 X('Single Arm Inverted Row',['back'],['biceps','rdelt','traps','obliques'],'bodyweight','compound'),
 X('Weighted Inverted Row',['back'],['biceps','rdelt','traps'],'bodyweight','compound'),
 X('Suspension Face Pull',['rdelt'],['traps','cuff'],'other','compound'),
 X('Hammer Curl to Press',['biceps'],['forearm','fdelt','triceps'],'dumbbell','compound'),
 X('Close Grip EZ Bar Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Wide Grip EZ Bar Curl',['biceps'],['forearm'],'barbell','isolation'),
 X('Reverse EZ Bar Curl',['forearm'],['biceps'],'barbell','isolation'),
 X('Side Lying Internal Rotation',['cuff'],[],'dumbbell','isolation'),
 X('Band Internal Rotation',['cuff'],[],'band','isolation'),
 X('Single Arm Dumbbell Floor Press',['chest'],['triceps','fdelt','obliques'],'dumbbell','compound'),
 X('Stability Ball Dumbbell Press',['chest'],['triceps','fdelt','abs'],'dumbbell','compound'),
 X('Stability Ball Dumbbell Fly',['chest'],['fdelt'],'dumbbell','isolation'),
 X('Suspension Chest Press',['chest'],['triceps','fdelt','abs'],'other','compound'),
 X('Spiderman Push Up',['chest'],['triceps','fdelt','obliques'],'bodyweight','compound'),
 X('Hindu Push Up',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Push Up Plus',['chest'],['triceps','fdelt'],'bodyweight','compound'),
 X('Behind the Back Smith Machine Shrug',['traps'],['forearm'],'smith','isolation'),
 X('Band Upright Row',['sdelt'],['traps','biceps'],'band','compound'),
 X('Band Triceps Kickback',['triceps'],[],'band','isolation'),
 X('Double Crunch',['abs'],[],'bodyweight','isolation'),
 X('McGill Curl Up',['abs'],[],'bodyweight','isolation'),
 X('Weighted Hanging Leg Raise',['abs'],[],'bodyweight','isolation'),
 X('Hanging Single Leg Raise',['abs'],[],'bodyweight','isolation'),
 X('Plank with Arm Raise',['abs'],['obliques'],'bodyweight','isolation'),
 X('GHD Sit Up',['abs'],[],'bodyweight','isolation'),
 X('Bent Knee V Up',['abs'],[],'bodyweight','isolation'),
 X('Overhead Carry',['abs'],['fdelt','traps'],'dumbbell','compound'),
 X('Waiter Carry',['abs'],['fdelt','obliques','traps'],'dumbbell','compound'),
 X('Barbell Lateral Step Up',['quads'],['glutes','abduct'],'barbell','compound',{rirMin:1}),
 X('Dumbbell Clean',['glutes'],['hams','traps','erectors'],'dumbbell','compound'),
 X('Stability Ball Back Extension',['erectors'],['glutes','hams'],'bodyweight','compound'),
 X('Band Leg Curl',['hams'],[],'band','isolation'),
 X('Band Leg Extension',['quads'],[],'band','isolation'),
 X('Suspension Leg Curl',['hams'],['glutes'],'other','isolation'),
];

/* The tags, in one place each. LEN1 lists a class's members (the classes are
   argued in the comment above) and LEN2 the trial behind each 2. The pass
   below is what sets len and g on the entries above, so a movement cannot be
   tagged without being listed here, and the tests read these tables.        */
const LEN_GEOM={
  press:'Дві гантелі йдуть глибше за гриф, а найважча точка жиму — внизу, де грудні мʼязи розтягнуті.',
  fly:'У розведенні важіль навантаження найдовший із розведеними руками, тобто коли груди розтягнуті.',
  dip:'Найважча точка віджимань на брусах — внизу, де груди розтягнуті.',
  squat:'У присіданні, випаді та жимі ногами найважча точка — внизу, де квадрицепс розтягнутий.',
  hinge:'У нахилі в тазі найважча точка — внизу, де задня поверхня стегна розтягнута.',
  curl:'У згинанні на лаві Скотта найважча точка — на початку, де біцепс розтягнутий.'
};
const LEN1={
  press:['Incline Dumbbell Press',
    'Dumbbell Bench Press',
    'Low Incline Dumbbell Press',
    'Decline Dumbbell Press',
    'Neutral Grip Dumbbell Press',
    'Single Arm Dumbbell Bench Press'],
  fly:['Cable Fly',
    'Pec Deck',
    'Dumbbell Fly',
    'Incline Dumbbell Fly',
    'Incline Cable Fly',
    'Low-to-High Cable Fly',
    'High-to-Low Cable Fly',
    'Single Arm Cable Fly'],
  dip:['Dip',
    'Weighted Dip',
    'Assisted Dip'],
  squat:['Back Squat',
    'Full Squat',
    'Front Squat',
    'Smith Machine Squat',
    'Hack Squat',
    'Leg Press',
    'Belt Squat',
    'Bulgarian Split Squat',
    'Low Bar Squat',
    'Pause Squat',
    'Zercher Squat',
    'Safety Bar Squat',
    'Barbell Hack Squat',
    'Barbell Walking Lunge',
    'Barbell Reverse Lunge',
    'Goblet Squat',
    'Dumbbell Squat',
    'Kettlebell Goblet Squat',
    'Dumbbell Lunge',
    'Dumbbell Walking Lunge',
    'Dumbbell Reverse Lunge',
    'Dumbbell Split Squat',
    'Front Foot Elevated Split Squat',
    'Smith Machine Split Squat',
    'Smith Machine Lunge',
    'Pendulum Squat',
    'V Squat',
    'Machine Squat',
    'Single Leg Press',
    'Vertical Leg Press',
    'Narrow Stance Leg Press',
    'Smith Machine Front Squat',
    'Landmine Squat',
    'Barbell Bulgarian Split Squat'],
  hinge:['Romanian Deadlift',
    'Stiff Leg Deadlift',
    'Dumbbell Romanian Deadlift',
    'Dumbbell Single Leg Romanian Deadlift',
    'Smith Machine Romanian Deadlift',
    'Good Morning'],
  curl:['Machine Preacher Curl',
    'EZ Bar Preacher Curl',
    'Barbell Preacher Curl',
    'Dumbbell Preacher Curl']
};
const LEN2={
  s_seated_leg_curl:{cite:'Maeo et al. 2021, Med Sci Sports Exerc 53:825',says:'Біцепс стегна: +14 % при згинанні сидячи проти +9 % лежачи, 12 тижнів.'},
  s_overhead_cable_extension:{cite:'Maeo et al. 2023, Eur J Sport Sci',says:'Трицепс: +19,9 % над головою проти +13,9 % з рукою вздовж тулуба.'},
  s_standing_calf_raise:{cite:'Kinoshita et al. 2023, Front Physiol 14:1272106',says:'Литковий мʼяз: +9-12 % стоячи проти близько 1 % сидячи.'}
};
Object.keys(LEN1).forEach(g=>LEN1[g].forEach(n=>{
  const e=CAT.find(x=>x.name===n); if(e){e.len=1;e.g=g}
}));

/* ---------- one side at a time (Ivan, 20 Dec: «Так, вносимо») ----------
   `side` says a movement is done one arm or one leg at a time when its name
   does not say so. Read by exSide() (domain/training.js); a name that says
   "single / one arm / leg" or "unilateral" needs no entry here, and neither
   does a movement the lifter makes: the name is the fallback.
     arm     one arm moves the load, and the kg typed is that arm's: a
             dumbbell or kettlebell is one bell (no "one or both?" question),
             anything else shows "kg: one arm".
     leg     the same for one leg: "kg: one leg".
     stance  split stance, the work one leg at a time but the load carried
             whole (a bar on the back, a dumbbell in each hand): the kg is the
             whole load, the dumbbell question stays, only the weaker-side cue
             is shown.
   Every one of the three gets the weaker-side cue (this list replaces the
   ONE_SIDE set of 15 Dec). Cable Lateral Raise takes `arm` under Ivan's word
   of 15 Dec that the chip belongs «на всіх single side вправах».            */
const SIDE={
  arm:['s_cable_lateral_raise','s_ninety_ninety_external_rotation','s_band_external_rotation','s_behind_the_back_cable_lateral_raise',
    's_cable_kickback','s_cable_side_bend','s_concentration_curl','s_reverse_grip_concentration_curl','s_dumbbell_external_rotation',
    's_dumbbell_kickback','s_dumbbell_pronation_and_supination','s_dumbbell_radial_deviation','s_external_rotation','s_internal_rotation',
    's_kroc_row','s_leaning_lateral_raise','s_lying_lateral_raise','s_meadows_row','s_prone_external_rotation','s_side_lying_external_rotation',
    's_bayesian_curl','s_cross_body_lat_pull_around','s_cross_body_cable_y_raise','s_suitcase_carry','s_kettlebell_snatch','s_dumbbell_snatch',
    's_kettlebell_windmill','s_turkish_get_up','s_bottoms_up_kettlebell_press','s_archer_push_up','s_kettlebell_press',
    /* T-GX 2 (22 Dec): one bell or one band in one hand; the single leg row is one dumbbell, whatever the legs do */
    's_side_lying_internal_rotation','s_band_internal_rotation','s_band_triceps_kickback','s_waiter_carry','s_single_leg_dumbbell_row'],
  leg:['s_cable_hip_abduction','s_cable_hip_adduction','s_standing_cable_glute_kickback','s_cable_glute_kickback','s_machine_glute_kickback',
    's_standing_leg_curl','s_cable_leg_curl','s_banded_clamshell','s_banded_hip_adduction','s_banded_terminal_knee_extension','s_fire_hydrant',
    's_side_lying_hip_abduction','s_donkey_kick','s_glute_kickback_on_floor','s_pistol_squat','s_assisted_pistol_squat','s_shrimp_squat',
    's_copenhagen_hip_adduction','s_side_plank','s_side_plank_with_leg_lift','s_weighted_side_plank','s_band_leg_extension'],
  stance:['s_b_stance_romanian_deadlift','s_b_stance_hip_thrust',
    's_bulgarian_split_squat','s_barbell_bulgarian_split_squat','s_dumbbell_split_squat','s_barbell_split_squat',
    's_front_foot_elevated_split_squat','s_smith_machine_split_squat','s_bodyweight_split_squat',
    's_dumbbell_lunge','s_walking_lunge','s_reverse_lunge','s_barbell_lunge','s_barbell_walking_lunge',
    's_barbell_reverse_lunge','s_smith_machine_lunge','s_bodyweight_lunge','s_curtsy_lunge','s_lateral_lunge',
    's_barbell_side_lunge','s_deficit_reverse_lunge','s_sliding_reverse_lunge','s_overhead_dumbbell_lunge',
    's_barbell_step_up','s_dumbbell_step_up','s_dumbbell_lateral_step_up',
    's_dumbbell_crossover_step_up','s_barbell_lateral_step_up','s_front_foot_elevated_barbell_split_squat',
    's_overhead_dumbbell_split_squat','s_sliding_lateral_lunge','s_overhead_dumbbell_reverse_lunge','s_offset_dumbbell_lunge']
};
Object.keys(SIDE).forEach(s=>SIDE[s].forEach(id=>{const e=CAT.find(x=>x.id===id); if(e)e.side=s}));

/* ---------- one dumbbell or two ----------
   The kg of a dumbbell or kettlebell movement is the weight of ONE. Tonnage counts what was lifted, so a pair counts
   twice: 10 reps with two of 30 kg are 600 kg (Ivan, 23 Dec: «у тоннажі всюди рахувати обидві… Подвоювати лише вправи
   з двома гантелями»). A movement is a pair unless it is done with one arm or one leg (SIDE, or its name) or stands
   here: held in both hands, on the hips, between the feet, or in one hand, as its card describes it. */
const BELL_EQ={dumbbell:1,kettlebell:1};
const ONE_BELL={};
['s_goblet_squat','s_wide_stance_goblet_squat','s_heel_elevated_goblet_squat','s_kettlebell_goblet_squat','s_sumo_squat',
  's_dumbbell_pullover','s_overhead_dumbbell_extension','s_waiter_curl','s_dumbbell_preacher_curl','s_wrist_curl','s_reverse_wrist_curl',
  's_dumbbell_leg_curl','s_dumbbell_hip_thrust','s_dumbbell_side_bend','s_dumbbell_chop','s_jefferson_curl','s_offset_dumbbell_lunge',
  's_overhead_dumbbell_lunge','s_overhead_dumbbell_split_squat','s_overhead_dumbbell_reverse_lunge',
  's_kettlebell_row','s_kettlebell_deadlift','s_kettlebell_sumo_deadlift','s_kettlebell_sumo_squat','s_kettlebell_swing','s_kettlebell_high_pull',
  's_kettlebell_around_the_world','s_kettlebell_clean','s_kettlebell_curl','s_kettlebell_halo'].forEach(id=>{ONE_BELL[id]=1});
/* A movement the lifter made has only its name to go by. */
const ONE_BELL_RE=/goblet|pullover|side bend|swing|halo|suitcase|turkish|french press|offset|\bone (dumbbell|kettlebell)|гоблет|пулов|пуллов|махи? гир|французьк|одн(ією|а) (гантел|гир)/i;   // cyr-ok a lifter's own name, in their language

/* ---------- how much of the lifter is the load ----------
   A weighted pull-up logs the belt, not the lifter. Comparing 10 kg against
   15 kg as if those were the whole load says the second set was half again as
   heavy, which is nonsense: for an 85 kg lifter it was 95 kg against 100 kg,
   five per cent. Left uncorrected the engine read the step up as "easy, add
   sets" and the step back down as a failed session, and a failed session is a
   strike toward the volume ceiling. The same arithmetic divides by the logged
   load, so at zero — an unweighted set — it could not compare anything at all.

   BWF is the share of bodyweight a movement lifts. ASSIST marks the movements
   where the logged number REDUCES the load instead of adding to it: on an
   assisted pull-up machine more weight is more help, and without this the
   engine reads extra help as extra strength.

   On precision, plainly: these fractions do not have to be exact. They have to
   be non-zero and stable. The app compares a lifter against themselves, so a
   fraction that is a few points off shifts every one of their numbers by the
   same amount and changes no comparison. Zero was what broke it.

   Measured, from force-plate work:
     push-up            Ebben et al. 2011, J Strength Cond Res 25:2891 — about
                        69 % of bodyweight in the up position, 75 % down, for a
                        standard push-up; on the knees about 54 % and 62 %.
                        0.69 is taken for the standard variants.
   Segment masses, where no one has put the movement on a plate:
     Winter, Biomechanics and Motor Control of Human Movement, 4th ed., table
     4.1 — head 8.1 %, each foot 1.45 %, each shank 4.65 %, each thigh 10.0 %.
     A squat lifts everything above the knees: 1 - 2(0.0145 + 0.0465) = 0.88.
     A hanging leg raise lifts both legs: 2(0.10 + 0.0465 + 0.0145) = 0.32.
     Neck work lifts the head: 0.08.
   Everything else is geometry and judgement, and is marked `~` in this table
   rather than dressed up as a measurement.                                   */
// @source S72
const BWF={
  /* hanging and pressing on the bars: the whole lifter, less what stays still */
  s_pull_up:1,s_chin_up:1,s_wide_grip_pull_up:1,s_neutral_grip_pull_up:1,
  s_weighted_pull_up:1,s_weighted_chin_up:1,s_negative_pull_up:1,s_dead_hang:1,
  s_dip:1,s_weighted_dip:1,s_triceps_dip:1,s_toes_to_bar:0.32,s_l_sit:0.32,
  /* assisted: the logged weight is help, not load */
  s_assisted_pull_up:1,s_assisted_chin_up:1,s_assisted_dip:1,s_band_assisted_pull_up:1,
  /* push-ups, measured */
  s_push_up:0.69,s_wide_push_up:0.69,s_diamond_push_up:0.69,s_archer_push_up:0.69,
  s_ring_push_up:0.69,s_weighted_push_up:0.69,s_deficit_push_up:0.69,
  s_knee_push_up:0.54,s_incline_push_up:0.55,s_decline_push_up:0.75,
  s_pike_push_up:0.75,s_bench_dip:0.55,s_bodyweight_triceps_extension:0.55,
  /* rows under a bar: ~ by angle */
  s_inverted_row:0.65,s_feet_elevated_inverted_row:0.75,
  /* everything above the knee */
  s_bodyweight_squat:0.88,s_heels_elevated_squat:0.88,s_jump_squat:0.88,s_box_jump:0.88,
  s_pistol_squat:0.88,s_sissy_squat:0.88,s_cossack_squat:0.88,s_wall_sit:0.88,
  s_bodyweight_lunge:0.88,s_bodyweight_split_squat:0.88,
  s_single_leg_calf_raise:0.95,s_bodyweight_calf_raise:0.95,s_tibialis_raise:0.3,
  /* the hinge and the posterior chain: ~ */
  s_nordic_curl:0.6,s_reverse_nordic_curl:0.6,s_glute_ham_raise:0.6,
  s_slider_leg_curl:0.35,s_stability_ball_leg_curl:0.35,
  s_back_extension:0.45,s_glute_focused_back_extension:0.45,s_superman:0.3,
  s_glute_bridge:0.5,s_single_leg_glute_bridge:0.5,s_single_leg_hip_thrust:0.5,
  s_frog_pump:0.5,s_donkey_kick:0.16,s_fire_hydrant:0.16,
  s_side_lying_hip_abduction:0.16,s_adductor_slide:0.16,s_copenhagen_plank:0.5,
  /* the trunk: legs raised, or trunk raised */
  s_hanging_leg_raise:0.32,s_hanging_knee_raise:0.2,s_lying_leg_raise:0.32,
  s_captains_chair_leg_raise:0.32,s_reverse_crunch:0.32,s_flutter_kick:0.32,
  s_windshield_wiper:0.32,s_v_up:0.5,s_sit_up:0.35,s_decline_sit_up:0.35,
  s_crunch:0.25,s_decline_crunch:0.25,s_weighted_crunch:0.25,s_oblique_crunch:0.25,
  s_bicycle_crunch:0.3,s_mountain_climber:0.3,s_ab_wheel:0.5,
  /* isometrics: held, not repped — kept for completeness */
  s_plank:0.6,s_side_plank:0.6,s_weighted_plank:0.6,s_weighted_side_plank:0.6,
  s_hollow_hold:0.5,s_dead_bug:0.2,s_bird_dog:0.2,
  /* the head */
  s_neck_curl:0.08,s_neck_extension:0.08,s_neck_lateral_flexion:0.08,
  s_lying_head_lift:0.08,s_chin_tuck:0.08,s_isometric_neck_hold:0.08,
  s_neck_harness_extension:0.08,s_partner_neck_flexion:0.08,
  s_partner_neck_extension:0.08,s_partner_neck_lateral_flexion:0.08,
  s_band_neck_flexion:0.08,s_band_neck_extension:0.08,s_band_neck_lateral_flexion:0.08,
  s_cable_neck_flexion:0.08,s_cable_neck_extension:0.08,s_cable_neck_lateral_flexion:0.08,
  s_neck_flexion_machine:0.08,s_neck_extension_machine:0.08,s_neck_lateral_machine:0.08,
  /* Audit 2 X4 (15 Dec): 53 bodyweight rows had no share, so a set of them read as
     0 kg — a record, an estimate and a next load of nothing, and 0 → 10 kg as
     infinitely heavier. Each takes its family's share above. Measured only for the
     push-ups (Ebben 2011, 0.69 for the standard hand position, kept for the hand
     variants); the rest by the same family or segment arithmetic, `~`, level D. */
  /* hanging and pressing on the bars, ~ as the plain pull-up and dip */
  s_kipping_pull_up:1,s_ring_pull_up:1,s_sternum_pull_up:1,s_close_grip_chin_up:1,
  s_mixed_grip_pull_up:1,s_muscle_up:1,s_scapular_pull_up:1,s_front_lever_raise:1,
  s_front_lever_hold:1,s_ring_dip:1,s_handstand_push_up:1,s_handstand_hold:1,
  /* push-up hand positions: Ebben's standard push-up; on the floor, ~ the bench dip */
  s_clap_push_up:0.69,s_hand_release_push_up:0.69,s_staggered_hands_push_up:0.69,
  s_one_arm_push_up:0.69,s_plank_push_up:0.69,s_floor_triceps_dip:0.55,
  /* everything above the knee, ~ (a jump or a burpee as the jump squat) */
  s_assisted_pistol_squat:0.88,s_single_leg_box_squat:0.88,s_shrimp_squat:0.88,
  s_lateral_squat:0.88,s_jumping_lunge:0.88,s_sliding_reverse_lunge:0.88,
  s_frog_jump:0.88,s_lateral_box_jump:0.88,s_burpee:0.88,s_burpee_broad_jump:0.88,
  s_burpee_over_the_bar:0.88,
  /* the legs raised, ~ as the hanging leg and knee raise; trunk raised, ~ as the crunch */
  s_leg_raise_parallel_bars:0.32,s_knee_raise_parallel_bars:0.2,s_lying_knee_raise:0.2,
  s_hanging_oblique_knee_raise:0.2,s_incline_reverse_crunch:0.32,s_ab_scissors:0.32,
  s_bicycle_crunch_raised_legs:0.3,s_heel_taps:0.25,s_elbow_to_knee:0.25,
  s_bodyweight_russian_twist:0.35,s_hollow_rock:0.5,s_dragon_flag:0.8,s_dragonfly:0.8,
  /* held on the hands and feet, ~ as the plank */
  s_shoulder_taps:0.6,s_bear_crawl:0.6,s_elevated_feet_plank:0.7,s_extended_plank:0.6,
  s_side_plank_with_leg_lift:0.6,s_reverse_plank:0.6,
  /* the hips and the posterior chain, ~ as their two-legged or kneeling kin */
  s_glute_kickback_on_floor:0.16,s_marching_glute_bridge:0.5,s_single_leg_back_extension:0.45,
  s_copenhagen_hip_adduction:0.5,s_l_sit_hold:0.32,
  /* T-GX 2 (22 Dec): each takes its family's share above, `~`, level D — the lunge and the calf raise as the
     bodyweight ones, the bridges as the glute bridge, the rows under a bar as the inverted row, the push-ups as
     Ebben's standard one, the trunk work as the crunch, the V up and the sit-up; one leg raised is one leg's
     segments in Winter's table, 0.10 + 0.0465 + 0.0145 = 0.16 */
  s_sliding_lateral_lunge:0.88,s_single_leg_donkey_calf_raise:0.95,s_single_leg_bent_knee_calf_raise:0.95,
  s_single_leg_foot_elevated_glute_bridge:0.5,s_stability_ball_glute_bridge:0.5,s_stability_ball_back_extension:0.45,
  s_single_arm_inverted_row:0.65,s_weighted_inverted_row:0.65,
  s_spiderman_push_up:0.69,s_hindu_push_up:0.69,s_push_up_plus:0.69,
  s_double_crunch:0.32,s_mcgill_curl_up:0.25,s_weighted_hanging_leg_raise:0.32,s_hanging_single_leg_raise:0.16,
  s_plank_with_arm_raise:0.6,s_ghd_sit_up:0.35,s_bent_knee_v_up:0.5
};
/* A weighted hyperextension lifts the same trunk as the bodyweight one, plus
   the plate it logs; without a share its unweighted sets read as zero load and
   10 kg -> 20 kg as a doubled one. No measurement exists for either: the share
   is the bodyweight back extension's own judgement, above.
   @source S22 */
const BWF_WEIGHTED_BACK_EXT=0.45;
BWF.s_weighted_back_extension=BWF_WEIGHTED_BACK_EXT;
const ASSIST={s_assisted_pull_up:1,s_assisted_chin_up:1,s_assisted_dip:1,s_band_assisted_pull_up:1};
Object.keys(BWF).forEach(id=>{const e=CAT.find(x=>x.id===id);if(e){e.bwf=BWF[id];if(ASSIST[id])e.asst=1}});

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

/* The Worker (worker/mcp.js) reads which movements carry the lifter's weight, and which are a pair of dumbbells. */
if(typeof module!=='undefined'&&module.exports)module.exports={BWF,ASSIST,CAT,BELL_EQ,ONE_BELL,ONE_BELL_RE};
