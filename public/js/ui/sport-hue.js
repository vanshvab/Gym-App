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
/* The mannequin doing the sport, its working muscles in the sport's colour (Ivan, 22 Dec, of three styles: the icons
   «повинні бути схожі або на манекенів…», then «Так, домалюй спорт»). One file per sport: public/img/sport/<id>.webp,
   160 px, and light/<id>.webp, the same figure cut out for the light tile (.pic-dk, .pic-lt in index.html); both held
   against this list by test/sport-pictures.test.js. sportImg() is laid over what the tile already shows, so
   a sport with no picture, a picture still loading and one that failed all show the icon, never an empty tile. */
const SPORT_IMG=['gym','bike','run','swim','hike','walk','climb','snow','xcski','kayak','canoe','sup','row','padel','tennis','squash',
  'badminton','tabletennis','pickleball','football','basketball','volleyball','yoga','pilates','meditate','martial'];
const sportImg=k=>SPORT_IMG.indexOf(k)<0?'':[['dk',''],['lt','light/']].map(x=>'<img class="sp-img pic-'+x[0]+'" src="/img/sport/'+x[1]+k+'.webp" alt="" width="44" height="44" loading="lazy" decoding="async" onerror="this.remove()">').join('');
/* A sport's tile in a row: its picture over its icon. */
const sportPic=k=>'<span class="k-ic"'+sportAttr(k)+' aria-hidden="true">'+icon(smoIc(k),20)+sportImg(k)+'</span>';
/* The same figure large and cut out, whole from head to soles, for the Activity card: public/img/sport-big/<id>.webp,
   transparent, one file for both themes. SPORT_TILED are the ones cut by their scene (a wall, a table, water): they stand in
   a tile, never as a broken figure. */
const SPORT_TILED=['swim','hike','climb','snow','kayak','squash','badminton','tabletennis','pickleball','football','basketball'];
const sportBigSrc=k=>SPORT_IMG.indexOf(k)<0?'':'/img/sport-big/'+k+'.webp';
/* The same for one activity, over its emoji. A snowboarder is not a skier: that kind keeps its emoji. */
/* The machine an activity was done on: the one picked in the app, else what the watch or the file calls it, so a stationary bike
   never wears the outdoor bike's picture (Ivan, 30 Dec: «Тут не правильні фото»). */
const actMach=a=>{const g=String(a&&a.gtype||'').toLowerCase();
  return!a?'':cardioDef(a.mach)?a.mach:g==='virtual_ride'?'trainer':a.type==='spin'?'bike':a.type==='treadmill'?'treadmill':
    /elliptical/.test(g)?'elliptical':/stair_climb|stair_stepper|floor_climb/.test(g)?'stairs':/indoor_rowing/.test(g)?'row':''};
const actImg=a=>actMach(a)&&actMach(a)!=='snowboard'?cardioImg(actMach(a)):/snowboard/.test(String(a&&a.type)+' '+String(a&&a.gtype||''))?'':sportImg(sportOfAct(a));
/* The sport of an activity: the treadmill is running, the exercise bike cycling (domain/endur-stats.js), and the rest
   is what its watch word or kind names (smoNamed, domain/sport-modes.js). */
const sportOfAct=a=>{const c=cardioDef(a&&a.mach);if(c&&c.mode==='other')return c.fam;const s=actSport(a&&a.type);return s==='other'?smoNamed(a)||'other':s};
