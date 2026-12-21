/* OVERHUMAN — the blocks a person does not need, hidden and brought back in place.

   Ivan, 15 Dec: «ті блоки, які людям не потрібні, вони повинні мати змогу їх виключити і включити в
   налаштування»; 20 Dec: «Окей, добре, тоді шестерню… не на окремо на кожний блок, а на одну на всю
   сторінку, тобто на весь екран», «І потім обирати, редагувати кожен блок», «щоб воно не відволікало»;
   of the pictures of the edit mode: «Обидва окей». On 21 Dec he chose one way in per page, at the
   page's end (variant 3; his words are in the commit and docs/team/handoffs/interface-state.md), having been
   told that the Water and Caffeine cards' own gears then move into the edit mode.

   One quiet «Edit screen» button at the END of a screen puts that screen into edit mode (no gear at the top,
   none on a card): every optional block gets an eye beside its title (and «Set up», where it has settings —
   for Water and Caffeine that is where their settings now open), a hidden block stays where it is,
   dimmed, marked "hidden", and «Done» in the bottom bar ends it. Out of edit mode a hidden block is not
   drawn at all. Core blocks (weight, the day, the workout) get no control.

   Hiding draws less; it deletes nothing. The records stay, reminders keep their own switches, and turning
   a block back on shows everything it had.

   State (CLAUDE.md, State):
   - ST.settings.cards: { key: true|false } — each answer a value, never a missing field; synced per key
     (['settings','cards'] in SYNC_FIELDS, data/sync.js). Water and caffeine keep the switches they
     already had (waterState().on, ST.settings.cafCard), so the Settings rows and this eye are one answer.
   - cardOn(k) only reads: a key never answered is on.
   - Which screen is being edited is a view choice (viewOf/viewSet 'cards.edit'), so iOS stopping the app
     in the background does not drop the person out of it. */

/* Lucide eye / eye-off (ISC License, Copyright (c) Lucide Contributors), same grid and stroke as the rest of
   ICON. Added here rather than in ui/icons.js (design zone) to keep this change in the files it was given. */
ICON.eye='<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /> <circle cx="12" cy="12" r="3" />';
ICON.eyeOff='<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" /> <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" /> <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" /> <path d="m2 2 20 20" />';

/* Every key that can be hidden, with the string of its name. t* (tsore, tpain…) are tiles of Health's Today strip; no dot in a key: the sync flattens keys with dots. */
const CARD_NAMES={ms:'cards.ms',fat:'cards.fat',bp:'cards.bp',rec:'cards.rec',
  water:'cards.water',caf:'cards.caf',supp:'cards.supp',fill:'cards.fill'};
/* the Today strip: tile id (screen-health.js HT_ORDER) -> its key; tiles not listed are core */
const CARD_TILES={measure:'tmeasure',sore:'tsore',pain:'tpain',sleep:'tsleep',photos:'tphotos'};

function cardOn(k){
  if(k==='water')return typeof waterOn==='function'?!!waterOn():true;
  if(k==='caf')return typeof cafCardOn==='function'?cafCardOn():true;
  const c=ST.settings&&ST.settings.cards;
  return !(c&&typeof c==='object'&&c[k]===false);
}
function cardSet(k,on){
  on=!!on;
  if(k==='water'){setWaterOn(on);return}                 // saves itself (domain/water.js)
  if(k==='caf'){ST.settings.cafCard=on;save();return}
  const c=ST.settings.cards;
  ST.settings.cards=Object.assign({},c&&typeof c==='object'&&!Array.isArray(c)?c:{});
  ST.settings.cards[k]=on;
  save();
}

/* ---- edit mode ---- */
function cedOn(tab){return viewOf('cards.edit','')===tab}
function cedStart(tab){viewSet('cards.edit',tab);haptic('light');render()}
function cedDone(){viewSet('cards.edit','');render()}
function cedFlip(k){cardSet(k,!cardOn(k));haptic('light');render()}

/* The screen's one way into edit mode, its last button; nothing while editing (Done is in the bottom bar). */
function cedFoot(tab){
  if(cedOn(tab))return'';
  return'<div class="ced-foot"><button type="button" class="k-btn ghost" onclick="cedStart(\''+tab+'\')">'+
    icon('settings',18)+esc(t('cards.edit'))+'</button></div>';
}
/* Done, the bottom bar of a screen in edit mode. */
function cedBar(tab){return cedOn(tab)?uiBar(uiBtn(t('cards.done'),'cedDone()','primary')).replace('class="k-bar"','class="k-bar ced-done"'):''}

function cedEye(k){
  const on=cardOn(k), name=t(CARD_NAMES[k]);
  return'<button type="button" class="ced-b" data-card="'+k+'" aria-pressed="'+(!on)+'" aria-label="'+uiAttr(t(on?'cards.hide':'cards.show',{name:name}))+'" onclick="cedFlip(\''+k+'\')">'+
    '<span class="ced-t">'+icon(on?'eye':'eyeOff',20)+'</span></button>';
}
/* A block's own settings in edit mode: the word, not a gear (one gear-like way in per page). label: what
   VoiceOver reads, the name the control has always had. */
function cedSetBtn(fn,label){
  return'<button type="button" class="ced-set" aria-label="'+uiAttr(label)+'" onclick="'+uiAttr(fn)+'">'+esc(t('cards.setup'))+'</button>';
}
function cedSet(k,fn){return cedSetBtn(fn,t('cards.settingsOf',{name:t(CARD_NAMES[k])}))}
/* The tools a block's head carries in edit mode: "hidden", «Set up», its eye. */
function cedTools(k,set){
  return(cardOn(k)?'':'<span class="ced-hid">'+esc(t('cards.hidden'))+'</span>')+(set?cedSet(k,set):'')+cedEye(k);
}

/* A block as the screen draws it. o.tab: the screen; o.set: its own settings (an onclick); o.dep: it goes
   with key k but carries no eye of its own (the measurements' reminder and due card go with Measurements).
   Out of edit mode: the block, or nothing when hidden. In edit mode: the eye in its title row, and the
   rest dimmed when hidden. A block whose html is empty stays empty. */
function cardBlock(k,html,o){
  o=o||{};
  if(!html)return html;
  const on=cardOn(k);
  if(!cedOn(o.tab))return on?html:'';
  if(o.dep)return on?html:cedOffHtml(html);
  const m=/^<div class="sectitle">([\s\S]*?)<\/div>/.exec(html);
  if(!m)return'<div class="ced-row">'+cedTools(k,o.set)+'</div>'+(on?html:cedOffHtml(html));
  const head='<div class="sectitle ced-sec"><span class="ced-n">'+m[1]+'</span>'+cedTools(k,o.set)+'</div>';
  const rest=html.slice(m[0].length);
  return head+(on?rest:cedOffHtml(rest));
}
/* What a hidden block shows in edit mode: itself, dimmed and inactive (nothing in it answers a tap; the eye
   beside its title brings it back), so its faded text is not read as text that has to be legible. */
function cedOffHtml(html){return'<div class="ced-off" aria-disabled="true">'+html+'</div>'}
/* A card with its own head (Water, Caffeine): in edit mode "hidden", «Set up» and the eye in its head, and the
   card's body dimmed under it when hidden. Out of edit mode the head carries none of them. */
function cedHidden(k){return cardOn(k)?'':'<span class="ced-hid">'+esc(t('cards.hidden'))+'</span>'}
function cedDimCard(k,html,tab){
  if(!cedOn(tab)||cardOn(k))return html;
  const i=html.indexOf('<div class="whead">'), j=i<0?-1:html.indexOf('</div>',i), end=html.lastIndexOf('</div>');
  if(j<0||end<=j)return html;
  return html.slice(0,j+6)+'<div class="ced-dim" aria-disabled="true">'+html.slice(j+6,end)+'</div>'+html.slice(end);
}

/* The Today strip's tiles: hidden ones are not drawn; in edit mode every optional tile is drawn and a tap
   on it shows or hides it (the tile is one button, so the eye is its badge). */
function cardTiles(cells){
  if(!cedOn('health'))return cells.filter(function(c){return!CARD_TILES[c.k]||cardOn(CARD_TILES[c.k])});
  return cells.map(function(c){
    const k=CARD_TILES[c.k]; if(!k)return c;
    const on=cardOn(k);
    return Object.assign({},c,{ced:on?'on':'off',done:false,dot:false,onclick:"cedFlip('"+k+"')",
      a11y:t(on?'cards.hide':'cards.show',{name:c.lb})});
  });
}

/* Measurements' own settings are its reminder, the block under it: the gear takes the person there. */
function cedMsSet(){const e=document.getElementById('hremind');if(e)e.scrollIntoView({behavior:'smooth',block:'start'})}
