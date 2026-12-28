/* OVERHUMAN — "Чому так і що робити?" beside a line of the analysis.

   The rules decide. They find the plateau, the muscle under MEV, the week
   over MRV, and they decide it from the lifter's own logged sets. This file
   does not add a verdict and does not add a number: it packs what a rule
   already concluded into the smallest honest brief, and checks the answer
   that comes back.

   What goes out is only the verdict's own figures — a muscle, its sets for
   the week, the landmark it is measured against, weeks without progress.
   Never a note, never a food name, never a date. Anything the brief does
   not carry, the answer may not contain.

   What comes back is checked against that brief, because a model asked for
   a plain explanation will reach for a number to sound certain, and a
   number nobody counted is worse than no explanation at all. A reply
   carrying a figure the rules did not supply is thrown away and the rules'
   own words are shown instead.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Words that a reply may contain as numbers without having been given them:
   a short list it writes ("1.", "2.", "3."), and the ordinary small counts
   a sentence needs — "one or two sets", "a week or two". Anything larger is
   a claim about this person's training and must have come from the rules. */
const EXPLAIN_FREE=[1,2,3];   // @source S166

/* The brief for one verdict. Returns null when there is nothing numeric to
   explain, which is also the signal to keep the rules' own text. */
function explainBrief(note){
  if(!note||!note.code)return null;
  const b={code:note.code,k:note.k||'info',title:String(note.t||'').slice(0,80),nums:[]};
  const num=(label,v,unit)=>{
    if(v==null||!isFinite(+v))return;
    b.nums.push({l:label,v:Math.round(+v*10)/10,u:unit||''});
  };
  /* The line under the title already holds the figures the rule showed the
     person; it is passed as the rule wrote it, trimmed, and every number in
     it is registered so the check below knows it was given. */
  if(note.s)b.line=String(note.s).slice(0,120);
  /* Per-muscle items: the muscle, what it did, and the landmark it is held
     against. This is the whole of what an MEV/MRV verdict knows. */
  (note.items||[]).slice(0,6).forEach(function(x){
    /* A raw label is an exercise name, and a custom exercise is named by the
       person: it stays on the device. */
    b.nums.push({l:x.raw?'':String(x.l||x.k||'').slice(0,24),v:Math.round(+x.v||0),
      u:t('coach.briefSets'), of:Math.round(+x.of||0), unit:note.unit||''});
  });
  if(note.weeks!=null)num(t('coach.briefWeeks'),note.weeks);
  if(note.pct!=null)num('%',note.pct,'%');
  return b;
}

/* Every number the brief contains, as a set of strings — what a reply is
   allowed to say. */
function explainGiven(brief){
  const out={};
  const add=v=>{if(v!=null&&isFinite(+v))out[String(Math.round(+v*10)/10)]=1};
  EXPLAIN_FREE.forEach(add);
  (brief.nums||[]).forEach(function(n){add(n.v);add(n.of)});
  /* The line the rule wrote is the person's own screen; its numbers count
     as given. */
  String(brief.line||'').match(/\d+(?:[.,]\d+)?/g)?.forEach(function(s){add(s.replace(',','.'))});
  String(brief.title||'').match(/\d+(?:[.,]\d+)?/g)?.forEach(function(s){add(s.replace(',','.'))});
  return out;
}

/* Does this reply only use numbers it was given? Returns the first invented
   one, or '' when the reply is clean. A percentage the rules did not supply
   counts: "you are 40% below" is a measurement, and nobody measured it. */
function explainInvented(text,brief){
  const given=explainGiven(brief);
  const found=String(text||'').match(/\d+(?:[.,]\d+)?/g)||[];
  for(const raw of found){
    const v=raw.replace(',','.');
    if(!given[String(Math.round(parseFloat(v)*10)/10)])return raw;
  }
  return '';
}

/* The answer when there is no AI — or when the AI's answer was thrown away.
   It is the explanation the rule itself carries, which is written for this
   exact verdict and has always been on the screen. Nothing is invented here
   either: if the rule has no prose, the caller shows nothing rather than a
   sentence about nothing. */
function explainFallback(note){
  return note&&note.p?String(note.p):'';
}

/* ---------- the answer that needs nothing ----------
   The button is offered under every verdict that asks for action (bad and
   warn), signed in or not, key or no key. When the model cannot answer —
   no account, no key, a spent allowance, a reply thrown away for a number
   nobody counted — this is what shows: one short "why" and one to three
   actions, written once per rule. No figure that depends on the person:
   those are in the line above the button already. */
const EXPLAIN_RULES={
  deload:{key:1,why:'coach.deloadWhy',do:['coach.deloadDo1','coach.deloadDo2','coach.deloadDo3']},
  atmrv:{key:1,why:'coach.atmrvWhy',do:['coach.atmrvDo1','coach.atmrvDo2','coach.atmrvDo3']},
  repdrop:{key:1,why:'coach.repdropWhy',do:['coach.repdropDo1','coach.repdropDo2','coach.repdropDo3']},
  overmrv:{key:1,why:'coach.overmrvWhy',do:['coach.overmrvDo1','coach.overmrvDo2','coach.overmrvDo3']},
  failtoomuch:{key:1,why:'coach.failtoomuchWhy',do:['coach.failtoomuchDo1','coach.failtoomuchDo2']},
  rirlow:{key:1,why:'coach.rirlowWhy',do:['coach.rirlowDo1','coach.rirlowDo2']},
  undermev:{key:1,why:'coach.undermevWhy',do:['coach.undermevDo1','coach.undermevDo2','coach.undermevDo3']},
  underhold:{key:1,why:'coach.underholdWhy',do:['coach.underholdDo1']},
  strdown:{key:1,why:'coach.strdownWhy',do:['coach.strdownDo1','coach.strdownDo2','coach.strdownDo3']},
  flat:{key:1,why:'coach.flatWhy',do:['coach.flatDo1','coach.flatDo2','coach.flatDo3']},
  cutslow:{key:1,why:'coach.cutslowWhy',do:['coach.paceLowerDo','coach.cutslowDo2','coach.paceNextDo']},
  cutfast:{key:1,why:'coach.cutfastWhy',do:['coach.paceHigherDo','coach.cutfastDo2']},
  bulkslow:{key:1,why:'coach.bulkslowWhy',do:['coach.paceHigherDo','coach.paceNextDo']},
  /* The pace running the wrong way (coach.js: a loss on a bulk, a gain on a
     cut). Written as keys of data/strings/coach.js, read when drawn. */
  bulkdown:{key:1,why:'coach.bulkdownWhy',do:['coach.bulkdownDo1','coach.paceLogDo','coach.paceNextDo']},
  cutup:{key:1,why:'coach.cutupWhy',do:['coach.cutupDo1','coach.paceLogDo','coach.paceNextDo']},
  /* Rising on a cut by less than the scale's noise: not yet a verdict (oddity 15). */
  /* Too many sets for one muscle in one planned workout (oddity 8). */
  dayheavy:{key:1,why:'coach.dayheavyWhy',do:['coach.dayheavyDo1','coach.dayheavyDo2']},
  cutnoise:{key:1,why:'coach.cutnoiseWhy',do:['coach.weighInDo','coach.paceLogDo','coach.paceNextDo']},
  /* The right way but slower than the target pace (U4). */
  bulkunder:{key:1,why:'coach.bulkunderWhy',do:['coach.bulkdownDo1','coach.paceNextDo']},
  cutunder:{key:1,why:'coach.cutunderWhy',do:['coach.cutupDo1','coach.paceLogDo','coach.paceNextDo']},
  bulkfast:{key:1,why:'coach.bulkfastWhy',do:['coach.paceLowerDo','coach.paceNextDo']},
  protlow:{key:1,why:'coach.protlowWhy',do:['coach.protlowDo1','coach.protlowDo2']},
  weeklong:{key:1,why:'coach.weeklongWhy',do:['coach.weeklongDo1','coach.weeklongDo2']},
  noplan:{key:1,why:'coach.noplanWhy',do:['coach.noplanDo1']}
};
const EXPLAIN_SEV={bad:1,warn:1};
function explainable(note){
  return !!(note&&note.code&&EXPLAIN_SEV[note.k]&&EXPLAIN_RULES[note.code]);
}
function explainTemplate(note){
  const r=note&&EXPLAIN_RULES[note.code]; if(!r)return null;
  const w=k=>r.key||/^coach\./.test(k)?t(k):k;
  return{why:w(r.why),do:r.do.slice(0,3).map(w)};
}
