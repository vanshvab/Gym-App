/* OVERHUMAN — import: the formats this app knows
   A table, not code. Recognising a file and reading it are both driven from
   here, so teaching the app a new export is one more row.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   THE FIELDS a column can be mapped to.
     [key, group, Ukrainian label]
   Groups: any · body · food · train. The tape measurements (neck, waist, …)
   are fields too; they are taken from MEASURE in domain/training.js so the
   two lists cannot drift apart.
   ============================================================ */
const IMPORT_FIELDS=[
  ['date','any','Дата'],
  ['time','any','Час'],
  ['kg','body','Вага тіла'],
  ['fat','body','Жир тіла, %'],
  ['kcal','food','Калорії'],
  ['p','food','Білок, г'],
  ['c','food','Вуглеводи, г'],
  ['f','food','Жири, г'],
  ['name','food','Назва продукту'],
  ['meal','food','Прийом їжі'],
  ['g','food','Кількість, г'],
  ['qty','food','Множник порції'],
  ['ex','train','Вправа'],
  ['w','train','Вага снаряда'],
  ['reps','train','Повтори'],
  ['title','train','Назва тренування'],
  ['rpe','train','RPE'],
  ['type','train','Тип сету'],
  ['note','train','Нотатка до вправи'],
  ['ss','train','Суперсет'],
  ['end','train','Кінець тренування']
];
const IMPORT_FIELD_LABEL={};
IMPORT_FIELDS.forEach(f=>IMPORT_FIELD_LABEL[f[0]]=f[2]);
/* The start of a workout is its date column; `start` in a format row is only
   a readable alias for `date`. */

/* ============================================================
   THE FORMATS.

   One row per export file an app produces:

     id      unique, never reused
     app     the name shown to the person and stored on every record
     kind    'workouts' | 'body' | 'food' — what the file carries
     level   'verified'     a real export of this kind was held and imported
                            in tests; it goes in after the usual confirmation
             'unconfirmed'  recognised from column names that are documented
                            in public, never tested against a real file. The
                            proposed mapping is SHOWN and every field has to
                            be confirmed by the person before anything is
                            written. Once confirmed it is stored as a learned
                            mapping (ST.importMaps), and from then on that
                            person's files of this shape go straight through.
     need    columns that must all be present, or it is not this format
     any     optional: at least one of these must be present as well
     cols    field -> column name. Field keys are IMPORT_FIELDS and the tape
             keys of MEASURE. Column names are written as the file has them,
             lower-cased and trimmed — that is how headers are compared.
     order   how the date is written: 'ymd' | 'dmy' | 'mdy' | 'text'
             ('text' is "1 Dec 2026, 18:30"). Leave out when unknown: the
             reader works it out from the values or the mapper asks.
     wUnit   'kg' | 'lb'      eUnit  'kcal' | 'kj'      dUnit  'km' | 'mi' (distance)
     basis   'row'  the macros of a row are for the amount eaten
             '100g' they are per 100 g of the product
             Leave a unit out when the export does not say: the person is
             asked, with the file's own values in front of him.
     from    for an unconfirmed row: where the column names come from

   Do not add a row from memory of what an export "probably" looks like. A
   wrong row is worse than no row: no row sends the file to the mapper, which
   asks; a wrong row answers for the person. Garmin, Yazio and the rest are
   not here because no export of theirs has been seen — they come in through
   the mapper once, and are remembered.
   ============================================================ */
const IMPORT_FORMATS=[
  /* This app's own tables (domain/export-tables.js), known by a column of ours. */
  {id:'own-sets', app:'OVERHUMAN', kind:'workouts', level:'verified',
   need:['start_time','exercise_title','overhuman_session'],
   cols:{date:'start_time',end:'end_time',title:'title',ex:'exercise_title',ss:'superset_id',
         note:'exercise_notes',type:'set_type',w:'weight_kg',reps:'reps',rpe:'rpe',
         km:'distance_km',sec:'duration_seconds',
         sid:'overhuman_session',exid:'overhuman_exercise',en:'overhuman_entry',v:'variation',mini:'mini_set_reps',desc:'description'},
   order:'ymd', wUnit:'kg'},
  {id:'own-food', app:'OVERHUMAN', kind:'food', level:'verified',
   need:['date','food','calories_kcal','overhuman_food'],
   cols:{date:'date',time:'time',meal:'meal',name:'food',g:'amount_g',kcal:'calories_kcal',p:'protein_g',f:'fat_g',c:'carbs_g',fib:'fiber_g',alc:'alcohol_g'},
   order:'ymd', eUnit:'kcal', basis:'row'},
  {id:'own-body', app:'OVERHUMAN', kind:'body', level:'verified',
   need:['date','overhuman_body'],
   cols:{date:'date',kg:'weight_kg',fat:'fat_percent',neck:'neck_cm',shoulder:'shoulder_cm',chest:'chest_cm',
         bicepL:'left_bicep_cm',bicepR:'right_bicep_cm',forearmL:'left_forearm_cm',forearmR:'right_forearm_cm',
         abdomen:'abdomen_cm',waist:'waist_cm',hips:'hips_cm',thighL:'left_thigh_cm',thighR:'right_thigh_cm',
         calfL:'left_calf_cm',calfR:'right_calf_cm'},
   order:'ymd', wUnit:'kg'},
  {id:'hevy-workouts', app:'Hevy', kind:'workouts', level:'verified',
   need:['start_time','exercise_title'],
   cols:{date:'start_time',end:'end_time',title:'title',ex:'exercise_title',ss:'superset_id',
         note:'exercise_notes',type:'set_type',w:'weight_kg',reps:'reps',rpe:'rpe',
         km:'distance_km',sec:'duration_seconds'},
   order:'text', wUnit:'kg', any:['weight_kg'], none:['overhuman_session']},

  /* The same export for a person who set Hevy to pounds and miles: Hevy names
     the columns by their unit (weight_lbs, distance_miles). Read by the kg row
     it went in with every weight 0 and nothing said (audit H1, 15 Dec); the
     kg row now needs weight_kg and this one takes the file. No imperial
     export has been held yet, so it is unconfirmed: the mapping is shown and
     confirmed before anything is written. */
  {id:'hevy-workouts-lb', app:'Hevy', kind:'workouts', level:'unconfirmed',
   need:['start_time','exercise_title','weight_lbs'],
   cols:{date:'start_time',end:'end_time',title:'title',ex:'exercise_title',ss:'superset_id',
         note:'exercise_notes',type:'set_type',w:'weight_lbs',reps:'reps',rpe:'rpe',
         km:'distance_miles',sec:'duration_seconds'},
   order:'text', wUnit:'lb', dUnit:'mi',
   from:'the kg export with each column named by its unit, as Hevy names weight_kg and distance_km'},

  {id:'hevy-measures', app:'Hevy', kind:'body', level:'verified',
   need:['date'], none:['overhuman_body'],
   any:['weight_kg','fat_percent','neck_cm','shoulder_cm','chest_cm','left_bicep_cm','right_bicep_cm',
        'left_forearm_cm','right_forearm_cm','abdomen_cm','waist_cm','hips_cm',
        'left_thigh_cm','right_thigh_cm','left_calf_cm','right_calf_cm'],
   cols:{date:'date',kg:'weight_kg',fat:'fat_percent',neck:'neck_cm',shoulder:'shoulder_cm',chest:'chest_cm',
         bicepL:'left_bicep_cm',bicepR:'right_bicep_cm',forearmL:'left_forearm_cm',forearmR:'right_forearm_cm',
         abdomen:'abdomen_cm',waist:'waist_cm',hips:'hips_cm',thighL:'left_thigh_cm',thighR:'right_thigh_cm',
         calfL:'left_calf_cm',calfR:'right_calf_cm'},
   order:'text', wUnit:'kg'},

  /* Grams of a row are Serving Qty x Serving Weight (g); the macro columns
     are the totals for that amount, not per 100 g. No meal column: Time. */
  {id:'macrofactor-food', app:'MacroFactor', kind:'food', level:'verified',
   need:['date','food name','serving qty','serving weight (g)','calories (kcal)'],
   cols:{date:'date',time:'time',name:'food name',qty:'serving qty',g:'serving weight (g)',
         kcal:'calories (kcal)',f:'fat (g)',c:'carbs (g)',p:'protein (g)',fib:'fiber (g)',alc:'alcohol (g)'},
   order:'ymd', eUnit:'kcal', basis:'row'},

  /* MacroFactor's own export is a workbook (.xlsx), one sheet per kind (Ivan's real export,
     21 Dec: none of it showed in What came from where). workbookTables()
     (domain/imports.js) turns it into two tables under MacroFactor's own column names:
     the day's totals (Calories & Macros, with Fiber and Alcohol joined from Micronutrients),
     and the body (Scale Weight joined with Body Metrics by date). No food names in it:
     one entry per day, the day's totals. `none` keeps the per-food file above its own. */
  {id:'macrofactor-daily', app:'MacroFactor', kind:'food', level:'verified',
   need:['date','calories (kcal)','fat (g)','carbs (g)','protein (g)'], none:['food name'],
   cols:{date:'date',kcal:'calories (kcal)',f:'fat (g)',c:'carbs (g)',p:'protein (g)',fib:'fiber (g)',alc:'alcohol (g)'},
   order:'ymd', eUnit:'kcal'},

  {id:'macrofactor-body', app:'MacroFactor', kind:'body', level:'verified',
   need:['date','weight (kg)','fat percent'],
   cols:{date:'date',kg:'weight (kg)',fat:'fat percent',chest:'chest (cm)',hips:'hips (cm)',neck:'neck (cm)',
         shoulder:'shoulders (cm)',waist:'waist (cm)',bicepL:'left bicep (cm)',bicepR:'right bicep (cm)',
         forearmL:'left forearm (cm)',forearmR:'right forearm (cm)',thighL:'left thigh (cm)',thighR:'right thigh (cm)',
         calfL:'left calf (cm)',calfR:'right calf (cm)'},
   order:'ymd', wUnit:'kg'},

  /* Strong does not write the unit into the file — it follows the app's
     setting — so wUnit is left out and the person is asked. Set Order,
     Duration, Distance and Seconds are not mapped: what their values look
     like has not been seen. */
  {id:'strong-workouts', app:'Strong', kind:'workouts', level:'unconfirmed',
   need:['workout name','exercise name','set order','reps'],
   cols:{date:'date',title:'workout name',ex:'exercise name',w:'weight',reps:'reps',rpe:'rpe',note:'notes'},
   from:'перелік стовпців з описів експорту Strong: Date, Workout Name, Duration, Exercise Name, Set Order, Weight, Reps, Distance, Seconds, Notes, Workout Notes, RPE'}
];

/* ============================================================
   WORDS a column is called by, for a file no row above claims.
   This attributes nothing to an app. It only pre-fills the mapper, and the
   person confirms every field. Compared after the header is lower-cased, the
   unit in brackets or after an underscore is set aside, and punctuation is
   dropped: "Weight (kg)", "weight_kg" and "Weight" are all "weight".
   English, Ukrainian and Norwegian — the languages this app's first user has
   his apps in. Add words freely; a wrong guess costs one tap.
   ============================================================ */
const IMPORT_WORDS={
  date:['date','day','datum','dato','дата','день','date time','datetime','timestamp','logged at','start time','start'],
  time:['time','час','tid','klokkeslett'],
  kg:['weight','body weight','bodyweight','scale weight','body mass','вага','вага тіла','vekt','kroppsvekt'],
  fat:['body fat','bodyfat','body fat percentage','fat percent','fat percentage','fat mass percent','жир тіла','відсоток жиру','fettprosent','kroppsfett'],
  kcal:['calories','kcal','energy','cals','calorie','калорії','ккал','енергія','kalorier','energi'],
  p:['protein','proteins','білок','білки','proteiner'],
  c:['carbs','carbohydrates','carbohydrate','total carbs','вуглеводи','karbohydrater','karbohydrat'],
  f:['fat','fats','total fat','жири','жир','fett'],
  name:['food','food name','name','item','product','description','продукт','назва','страва','matvare','navn'],
  meal:['meal','meal name','прийом','прийом їжі','måltid'],
  g:['grams','amount','quantity','serving weight','portion','грами','кількість','mengde'],
  ex:['exercise','exercise name','exercise title','вправа','øvelse'],
  w:['weight','load','вага'],
  reps:['reps','repetitions','повтори','повторення','repetisjoner'],
  title:['workout','workout name','title','routine','session','тренування','назва','økt'],
  rpe:['rpe'],
  note:['notes','note','exercise notes','нотатки','нотатка']
};
/* A column that looks like one of the above and is not: energy that was spent
   or planned is not energy that was eaten. */
const IMPORT_NOT=/burn|expend|goal|target|budget|remaining|active|resting|bmr|tdee|витрат|ціль|forbr|mål/;
