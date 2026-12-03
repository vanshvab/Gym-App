/* OVERHUMAN — two readings of one picture, put together

   The reader on the phone and the model are wrong in different ways, which
   is the whole reason to add them rather than choose between them.

     Tesseract reads what is drawn. Its words are exact — the characters on
     the pixels — but it does not understand a layout: it sweeps Hevy's
     three columns into one line and reads a thumbnail as a letter.

     The model understands the layout: it can tell a day heading from an
     exercise even on a photograph taken at an angle. But it GENERATES text
     rather than reading it, so it can write "Bench Press" where the picture
     says "Incline Bench Press", or add an exercise that is not there at all.

   Hence the rule everything here rests on: STRUCTURE from the model, WORDS
   from the OCR. An exercise the reader never saw does not enter the program,
   ever. The model may regroup, reorder and attach sets — it may not bring a
   new name.

   That is not caution for its own sake. An invented exercise lands in the
   plan and lives there for weeks; a missed one is visible immediately,
   because it is simply not on the screen.

   Layer rule: files under domain/ and core/ never touch the DOM.          */

/* The words of a line, folded for comparison. Digits are dropped: "3 sets"
   and "4 sets" are the same exercise name with different sets. */
function rmWords(s){
  return fold(String(s||'')).replace(/[^a-zа-яіїєґ\s]/gi,' ')
    .split(/\s+/).filter(function(w){return w.length>2});
}
/* Whether the reader saw this name. Not an exact match: OCR confuses
   characters, so most of the name's words must appear in its text. */
const RM_SEEN=0.6;
function rmSeen(name,ocrWords){
  const w=rmWords(name);
  if(!w.length)return false;
  const hit=w.filter(function(x){return ocrWords.has(x)}).length;
  return hit/w.length>=RM_SEEN;
}
function rmCount(p){
  let n=0;((p&&p.days)||[]).forEach(function(d){n+=(d.items||[]).length});
  return n;
}
/* How many came with their sets read — how complete the reading is. */
function rmSure(p){
  let n=0;((p&&p.days)||[]).forEach(function(d){
    (d.items||[]).forEach(function(i){if(i.sets!=null)n++})});
  return n;
}

/* Put them together. `ocrProg` and `aiProg` are what parseProgramText made
   of each text; `ocrText` is the reader's raw output and is the only source
   of truth about words here.

   Returns {prog, kept, dropped, from}: how many names were accepted, how
   many were refused as unseen, and whose structure won. The counts are not
   decoration — the import screen has to be able to tell the person when the
   model brought something the picture does not contain. */
function mergeReads(ocrText,ocrProg,aiProg){
  const ocrWords=new Set(rmWords(ocrText));
  /* No model, or it returned nothing: what there is, is what there is. */
  if(!aiProg||!aiProg.days||!aiProg.days.length)
    return{prog:ocrProg,kept:rmCount(ocrProg),dropped:0,from:'ocr'};

  /* The model's structure, cleaned with the reader's words. */
  let dropped=0;
  const days=aiProg.days.map(function(d){
    const items=(d.items||[]).filter(function(i){
      if(rmSeen(i.name,ocrWords))return true;
      dropped++;return false;
    });
    return{name:d.name,items:items};
  }).filter(function(d){return d.items.length});
  const cleaned={name:aiProg.name||(ocrProg&&ocrProg.name)||'',days:days};

  /* What survived, against what the reader produced on its own: the fuller
     one wins. "Fuller" is not more lines but more exercises with their sets
     read — a hundred names and no numbers is not a program. */
  const a=rmSure(cleaned)*10+rmCount(cleaned);
  const b=rmSure(ocrProg)*10+rmCount(ocrProg);
  /* On equal content the model wins, but only on the arrangement. That is
     exactly what the reader cannot do: the same exercises laid out across
     days rather than swept into one heap. No new name can appear here —
     those were filtered out above. */
  const better=a>b||(a===b&&((cleaned.days||[]).length>((ocrProg&&ocrProg.days)||[]).length));
  if(better)return{prog:cleaned,kept:rmCount(cleaned),dropped:dropped,from:'merged'};
  return{prog:ocrProg,kept:rmCount(ocrProg),dropped:dropped,from:'ocr'};
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={mergeReads,rmSeen,rmWords,rmCount,rmSure,RM_SEEN};
