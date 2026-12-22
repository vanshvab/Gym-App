/* OVERHUMAN — one colour for one sport

   Ivan, 22 Dec: «під кожен тип тренувань повинен бути свій колір. Якщо ми обрали, що велосипед зелений… велосипедні
   дані повинні бути зеленим… плавання синім… run, відповідно, червоним… щоб не все було фіолетовим».

   The other sports go by family (Ivan's yes to the palette, the same day: CLAUDE.md, Design):
   on foot and mountains, snow, on water, ball and racket games, body and calm, martial arts. Anything unknown is
   'other', a neutral grey.

   SPORT_FAMILY says which family a sport is, the tokens --mode-<family> in index.html (dark and light) say its colour,
   and this file is the one way in. A screen never names a hue: it wraps what belongs to one sport in sportIn(), marks one
   element with sportAttr(), draws a sport's icon with sportPic(), or asks sportHue() for a series it draws itself (a
   chart, a calendar, a recap). Inside, --sport is the hue, --sport-soft its quiet step for a fill, and --hi / --acc follow
   it. Full strength only on a sport's own screens; where several sports stand together, the soft step and a name. The hue
   marks a sport, never a verdict: ok / warn / bad keep their word or icon.

   Strings only, no DOM. */
const SPORT_FAMILY={gym:'gym',bike:'bike',run:'run',swim:'swim',
  hike:'foot',walk:'foot',climb:'foot', snow:'snow',xcski:'snow', kayak:'water',canoe:'water',sup:'water',row:'water',
  padel:'ball',tennis:'ball',squash:'ball',badminton:'ball',tabletennis:'ball',pickleball:'ball',football:'ball',basketball:'ball',volleyball:'ball',
  yoga:'mind',pilates:'mind',meditate:'mind', martial:'martial'};
const sportFamily=k=>Object.prototype.hasOwnProperty.call(SPORT_FAMILY,k)?SPORT_FAMILY[k]:'other';
const sportHue=k=>'var(--mode-'+sportFamily(k)+')';
const sportAttr=k=>' data-sport="'+sportFamily(k)+'"';
const sportIn=(k,html)=>'<div class="sportin"'+sportAttr(k)+'>'+html+'</div>';
/* A sport's icon in its tile: uiPic (kit.js) with the sport's soft step behind it. */
const sportPic=k=>'<span class="k-ic"'+sportAttr(k)+' aria-hidden="true">'+icon(smoIc(k),20)+'</span>';
/* The sport of an activity: the treadmill is running, the exercise bike cycling (domain/endur-stats.js), and the rest
   is what its watch word or kind names (smoNamed, domain/sport-modes.js). */
const sportOfAct=a=>{const s=actSport(a&&a.type);return s==='other'?smoNamed(a)||'other':s};
