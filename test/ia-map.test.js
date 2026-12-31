/* The inventory map — T02 of the redesign (docs/redesign/tasks.md).

   test/ui-inventory.baseline.json holds every control the app has (Ivan's
   rule: nothing goes). docs/redesign/ia.md says where every screen and sheet
   lives after the redesign. This map joins the two: one row per control of
   the baseline — the tab, the mode, the screen and the block it belongs to
   after the redesign, and whether it is drawn as it is ("як є"), improved
   with Ivan's yes ("вдосконалити") or new ("новий").

     test/ui-inventory.map.json   { "<baseline key>": {tab, mode, screen, block, view} }

   The tests:
     1. every control of the baseline has a row, and no row is for a control
        the baseline does not hold
     2. no row leads nowhere: its tab is a tab, its mode is one of that tab's
        modes in ia.md, its screen is a route or a sheet ia.md places — under
        the same tab ia.md places it
     3. docs/redesign/ia-check.js exits 0 (every route and sheet of the code
        has a place in ia.md, and ia.md names no function the code lacks)

   A disagreement between the baseline and ia.md is not fixed quietly here:
   it goes to the coordinator.

   Rows are written by `--write`, from the screen each control was found on
   (SCREEN_OF below) and the place ia.md gives that screen; it adds rows for
   controls new to the baseline and never changes a row that is there. The
   block is the screen's own, or a sheet's own name: the baseline is read per
   screen, not per block, so a block inside a tab's page is named by the
   page until the inventory reads blocks. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const ROOT=path.join(__dirname,'..');
const BASE=path.join(__dirname,'ui-inventory.baseline.json');
const MAP=path.join(__dirname,'ui-inventory.map.json');
const IA=path.join(ROOT,'docs','redesign','ia.md');
const WRITE=process.argv.includes('--write');

const TAB_OF={'Здоровʼя':'health','Спорт':'train','Їжа':'food','Аналітика':'prog','Інше':'me'};
/* The modes of each tab, from ia.md § 1 (the table of uiScope keys). */
const MODES={health:[],train:['gym','bike','run','swim','other'],food:['log','strategy','recipes','shop'],
  prog:['all','gym','bike','run','swim','other'],me:[]};
const MODE_OF={'Зал':'gym','Вело':'bike','Біг':'run','Плавання':'swim','Щоденник':'log','Стратегія':'strategy','Рецепти':'recipes','Загальна':'all'};

/* The screen of the inventory (layout-lint's ids) -> the route or sheet of
   the code it draws. A tab's own page is its tab root; "shell" is the bar. */
const SCREEN_OF={
  'log mini':'log','log mini hint':'log','log mini next':'log','log mini fold':'log',
  'tab-train':'viewTrain','tab-food':'viewFood','tab-prog':'viewProg','tab-me':'viewMe','shell':'tabbar',
  exEdit:'newExSheet',newEx:'newExSheet',pick:'search',foodSearch:'search',foodBasics:'search','portion-full':'portion','say found':'say','say hear':'say','say ask':'say','say cam':'say','say scan':'say','say photo':'say','sheet:said food: how':'say','sheet:said food: change':'say','sheet:said food: which meal':'say','sheet:said food: language':'say','sheet:said food: ask AI':'say','sheet:said food: ask voice':'say',
  bpCmpSlide:'bpCmp',bfAiOff:'bfAi',bfAiOn:'bfAi',bfAiLimit:'bfAi',weeklyFocus:'weekly',weeklyApplied:'weekly',
  'splan asks':'splan','splanTune bike':'splanTune','splanPro len':'splanPro','splanPro fast':'splanPro','splanPro events':'splanPro','splanEvent race':'splanEvent','splanEvent away':'splanEvent','splanSet mine':'splanSet','splan bike':'splan','splan none':'splan','racePace bike':'racePace','raceTime bike':'raceTime','raceTime swim':'raceTime','racePace none':'racePace','splan few':'splan','splanSet dist':'splanSet','splanSet date':'splanSet','splanSet days':'splanSet','splanSet pain':'splanSet','splanSet size':'splanSet','splanSet closed':'splanSet',
  /* the plans that hold the week, and a trail climbed step by step (ui/screen-more.js) */
  'splanSet keep':'splanSet','splanSet faster':'splanSet','splanSet hills':'splanSet','splan keep':'splan','splanTune keep':'splanTune','splan climb':'splan','splanWeeks climb':'splanWeeks','splanTune climb':'splanTune','nd-sport-run-climb':'viewTrain','nd-sport-run-down':'viewTrain',
  'nd-sport-swim-why':'viewTrain','nd-sport-swim-count':'viewTrain',  'splanSet swim list':'splanSet','splanSet swim fast':'splanSet','splanSet swim tech':'splanSet','splanSet swim open':'splanSet','splanSet swim time':'splanSet','splan swim fast':'splan','splan swim tech':'splan','splanTune swim time':'splanTune','splanTune swim open':'splanTune','splanWeeks swim':'splanWeeks',
  'splanSet bike lift':'splanSet','splanSet bike time':'splanSet','splanSet bike mount':'splanSet','splanSet bike zero':'splanSet','splan bike zero':'splan','splan bike lift':'splan','splan bike mount':'splan','splanTune bike mount':'splanTune','splanTune bike time':'splanTune','splanWeeks bike':'splanWeeks','nd-sport-bike-why':'viewTrain',   // cycling programs (Ivan, 30 Dec)
  'splanSet free':'splanSet','splanSet trail':'splanSet','splanSet c25k':'splanSet','splanSet solo':'splanSet','splanSet base':'splanSet','splan c25k':'splan','splan trail':'splan','splan base':'splan','nd-sport-run-c25k':'viewTrain','splanSet bike':'splanSet','splanSet bike free':'splanSet','nd-sport-bike-day':'viewTrain','splanSet swim':'splanSet','splanSet swim free':'splanSet','nd-sport-swim-day':'viewTrain','splan swim':'splan','splan swim0':'splan',
  'sheet:plan to a start: menu':'splMore','sheet:plan to a start: the long day':'splanWeek','sheet:plan to a start: fast workouts':'splanPro','sheet:plan to a start: its size':'splanTune',   // their choices stand on these screens since 27 Dec
  'sheet:plan to a start: a day of the week':'splWeekTap','sheet:plan to a start: the long one by hand':'splWeekTap','sheet:plan to a start: a free day':'splWeekTap','sheet:plan to a start: how it is counted':'splHow','sheet:plan to a start: counted again':'splAgain',
  'racefuel none':'racefuel','racefuel off':'racefuel','racefuel plan':'racefuel',   // food for a start (Ivan, 29 Dec)
  'weather ice':'weather','weather day':'weather','weather swim':'weather','weather first':'weather','weather off':'weather','nd-sport-bike-weather':'viewTrain',   // ui/weather.js
  /* today of a plan on Sport › Run (Ivan, 27 Dec; ui/sport-day-card.js) */
  'nd-sport-run-day':'viewTrain','nd-sport-run-off':'viewTrain','nd-sport-run-done':'viewTrain','sheet:plan today: another way':'spdChange','sheet:plan today: swap':'spdSwapSheet','sheet:plan today: where':'spdPlaceSheet',
  'periods table':'periods','periods lines':'periods','periods week':'periods','periodTune own':'periodTune','periodArea own':'periodArea','periodArea body':'periodArea','periodPick month':'periodPick','periodPick half':'periodPick','periodPick week':'periodPick','periodPick year':'periodPick','sheet:periods: what the chart shows':'periodsWhat','periods run':'periods','periods weight':'periods','periods own':'periods','periods few':'periods','periods short':'periods','periodPick own':'periodPick','periodPick second':'periodPick','periodPick second own':'periodPick','sheet:periods: more':'periodsMore','sheet:periods: how it is counted':'periodsHow',
  'recap gym':'recap','recap weeks':'recap','recap rec':'recap','recap mus':'recap','recap radar':'recap','recap radar detail':'recap','recap wt':'recap','recap sleep':'recap','recap end':'recap','recapList years':'recapList',
  'recap ydays':'recap','recap yvol':'recap','recap ylift':'recap','recap yrec':'recap','recap ymus':'recap','recap yhour':'recap','recap ysport':'recap','recap ynum':'recap','recap yme':'recap','recap yend':'recap','recap yph':'recap','recapShare year':'recapShare','nd-share-sports':'shareSports',
  swapOver:'swap',statsDay:'stats',exTech:'ex',exHist:'ex',exNever:'ex','compete-share':'cpShare',
  'phase-held':'phase','setHealth-pg':'setHealth',   // a pregnancy said in the cycle records: the card over the phase, the switch (28 Dec)
  'install-card':'viewTrain','sheet:install: steps':'viewTrain','sheet:install: a copy first':'viewTrain',   // ui/install-card.js
  'sheet:activity':'actSheet','sheet:sign in':'authSheet','sheet:check-in':'weekAn','sheet:enter code':'codeSheet',
  'sheet:coverage':'coverageSheet','sheet:delete account':'eraseStart','sheet:goals':'goalsSheet','sheet:import files':'importFilesSheet',
  drink:'recipe',   // a drink of one's own is the dish builder (22 Dec)
  'sheet:import':'importSheet','sheet:new food':'newFoodSheet','sheet:partial days':'partialDaysSheet','sheet:label camera':'scanSheet',
  'sheet:profile':'profileSheet','sheet:quick add':'quickAddSheet','sheet:scan':'scanSheet','sheet:stimulus':'stimSheet',
  'sheet:undo import':'undoImportSheet','sheet:discard draft':'mbDiscardSheet','sheet:gym and body':'myBody',
  'sheet:workout open':'plans','sheet:plan exercise':'mesoEdit','sheet:plan':'planSheet','sheet:plan page exercise':'planView','sheet:plan move':'planMoveSheet','sheet:plan gym':'planGymSheet','sheet:plans plus':'planPlusSheet','sheet:plans to folder':'planSelMoveSheet','store-run':'store','plans-none':'plans','plans-open':'plans','plans-gym':'plans','plans-empty-folder':'plans',
  'sheet:plan switch':'planSwitchSheet','sheet:plan return':'planReturnSheet',
  'sheet:food when':'pfWhenSheet','sheet:food when time':'pfWhenSheet','sheet:food own':'foodOwnSheet',
  /* Location in the profile (Ivan, 14 Dec): its screen, searches, its two questions, and Settings signed in */
  /* the owner's admin panel (ui/screen-admin.js), drawn by layout-lint's ADM_SCREENS */
  'adm-overview':'admin','adm-people':'adminPeople','adm-person':'adminPerson','adm-why':'adminWhy','adm-export':'adminWhy',
  'adm-data':'adminData','adm-log':'adminLog','adm-pro':'adminPro','adm-voice':'adminVoice','adm-food-voice':'search','adm-give':'adminGive','adm-give-to':'adminGiveTo','adm-give-day':'adminGiveTo','adm-give-mail':'adminGiveTo','sheet:adm give':'adminGiveTo','sheet:adm give about':'adminGive','adm-places':'adminSec','adm-ai':'adminSec','adm-garmin':'adminSec','adm-sync':'adminSec',
  'adm-push':'adminSec','adm-more':'viewMe','adm-row':'settings','more-friends':'viewMe','more-nofriends':'viewMe','adm-stale':'admin','adm-code':'adminCode',
  location:'loc','location-proposed':'loc','search-city':'search','search-country':'search',
  'sheet:location still here':'loc','sheet:location remove':'loc','sheet:settings signed in':'setSheet','sheet:profile signed in':'idSheet',
  /* Settings and its sections, screens since 20 Dec (Ivan: «Попереднє меню тоді не має напевно бути попапом») */
  'settings signed in':'settings','profile signed in':'setId','notifications signed in':'setNotif',
  /* the Feed signed in, Find athletes, the one-time «Хто бачить твої тренування» (Ivan, 15 Dec) */
  /* OVERHUMAN Pro: its states, and the Pro row where AI adds to the app's own answer (Ivan, 22 Dec) */
  'pro-free':'pro','pro-soon':'pro','pro-hold':'pro','pro-thanks':'pro','me-pro':'viewMe','me-tester':'viewMe','pro-tester':'pro','pro-order':'proorder','pro-need':'proorder','pro-month':'proorder','pro-off':'pro','pro-early':'pro','pro-paid':'pro','pro-ending':'pro','pro-failing':'pro','pro-gift':'pro','pro-none':'pro','pro-left':'pro','pro-age':'pro',
  'pro-conn':'pro','pro-prog':'pro','pro-why':'pro','pro-stats':'stats','pro-row':'viewMe','pro-weekly':'weekly','pro-swap':'swap','pro-supp':'suppOwn','suppOwn short':'suppOwn','sheet:supplement':'suppOwn','sheet:pro cancel':'pro','sheet:pro withdraw':'pro','sheet:pro why':'coachSheet',
  'crew-feed':'crew',athletes:'athletes',post:'post','sheet:vis first':'visSheet','sheet:vis teen':'visSheet',
  /* routes on the real map (ui/screen-routes.js); off until Ivan's word */
  'route one':'trail','route follow':'trailGo','route safety':'trailSafe','routes mine':'trailsMine','map credits':'mapBy',
  'my map city':'explored','my map hills':'explored','my map full':'exploredMap','my map all places':'exploredAll','sheet:my map counted':'explored','sheet:my map delete':'explored','my routes':'myRoutes','my routes all':'myRoutesAll','my route':'myRoute',
  'sheet:route worked out':'trail','sheet:route safety':'trail','sheet:routes filter':'routes','sheet:routes order':'routes',
  /* the "⋯" of a post and of a person (Ivan, 22 Dec): one sheet over the Feed or the profile, its steps drawn into it */
  'friend followed':'friend','friend full':'friend','friend stranger':'friend','friend program':'friendProg','friend workouts':'friendWork',
  /* what others see in one's profile (Ivan, 27 Dec; ui/screen-profvis.js) */
  'profile shown':'profVis','profile first':'profVis','profile hidden':'profVis','profile about':'profAbout','sheet:shown in a program':'profVis','sheet:shown in a workout':'profVis',
'sheet:post menu':'crew','sheet:post why':'crew','sheet:post reasons':'crew','sheet:post thanks':'crew',
  'sheet:friend menu':'friend','sheet:followed menu':'friend',
  /* the partner programme (Ivan, 25 Dec; ui/screen-partner.js) */
  'partner-page':'partner','partner-gym':'partner','partner-coach':'partner','partner-food':'partner','partner-blog':'partner','partner-club':'partner','partner-work':'partner',
  'forwork-coach':'partner','forwork-food':'partner','forwork-gym':'partner','forwork-shop':'partner','forwork-club':'partner','forwork-blog':'partner','forwork-ask':'partner','forwork-letter':'partner',forworkAsk:'partner',forwork:'partner',
  'partner-tip':'partnerTip','partner-order':'partnerTip','partner-home':'partnerHome','partner-amb':'ambassador','partner-mats':'partnerMats','partner-mat':'partnerMat',
  /* friend competitions (Ivan, 20 Dec; ui/screen-compete.js) */
  compete:'compete','compete-all':'compete','compete-grow':'compete','compete-result':'compete',vs:'vs','sheet:plan share':'cpShareSheet',
  'sheet:food unit':'pfUnitSheet','sheet:food unit pack':'pfUnitSheet','sheet:food dri':'pfDriInfo',
  /* Share workout (Ivan, 15 Dec): the sheet opens over the finish screen and lives where it does */
  'sheet:share workout':'finish',
  /* How it went (Ivan, 21 Dec, variant B): the cards on the finish screen, then the joints and what changes next week */
  'finish fb':'finish','finish fb skipped':'finish','sheet:joints':'jpSheet','sheet:next week':'fbkResSheet',
  /* Settings › Access and privacy signed in (Ivan, 20 Dec, variant B; ui/screen-access.js) */
  'acc-import':'accDet','acc-list':'access','acc-ai':'accAi','acc-ai-off':'accAi','acc-bodyfat':'accDet','acc-sync':'accDet',
  /* Settings → Tab shortcuts (Ivan, 20 Dec, variant A; ui/tabs.js) */
  'nd-tabsc':'tabsc',
  /* a screen in edit mode (ui/card-edit.js, Ivan 20 Dec): the same screen, its blocks with an eye; Health's gear
     and eyes live on Health (`body` is its route in ia.md § 8), Food's on the diary */
  'nd-health':'body','nd-health-edit':'body','body-recomp':'body','sheet:recomp info':'body','sheet:recomp tips':'body','sheet:recomp period':'rcPerSheet','nd-food-log':'viewFood','nd-food-edit':'viewFood',
  /* Food › Analytics (Ivan, 22 Dec): the strip on the diary, and the screen its tiles open */
  'yearplan first':'yearplan','yearplan draft':'yearplan','yearplan six':'yearplan','yearplan due':'yearplan','yearplan no weight':'yearplan','yearplan own':'yearplan','yearper weeks':'yearper','yearper new':'yearper','sheet:year plan: more':'yearMore','sheet:year plan: how it is counted':'yearHow',
  'food-an':'viewFood','foodan-exp':'foodAn','foodan-bal':'foodAn','foodan-none':'foodAn','foodan-trend':'foodAn','foodan-goal':'foodAn','sheet:food analytics':'foodAn',
  /* the caffeine card (Ivan, 20 Dec): the card on the diary, its list and its gear */
  'food-caffeine':'viewFood','sheet:caffeine':'caffeineInfo','sheet:caffeine card':'cafGear',
  /* the new design's tab pages (test/sweep.js ND_SCREENS): each mode of a tab is that tab's page (OPENED_FROM
     gives the mode), the cycle drawn on Health and More, and the beta's own screens */
  'nd-sport-gym':'viewTrain','nd-sport-gym-month':'viewTrain','nd-sport-bike':'viewTrain','nd-sport-run':'viewTrain','nd-sport-swim':'viewTrain','nd-sport-other':'viewTrain',
  'nd-food-strategy':'viewFood','nd-food-recipes':'viewFood',
  'nd-recipe':'rcp','nd-recipe-two':'rcp','nd-recipe-own':'rcp','nd-recipe-cook':'rcp','nd-recipe-shop':'viewFood','nd-recipe-shop0':'viewFood','nd-shop-item':'shopitem','nd-fam-shop':'viewFood','nd-fam-card':'viewFood','nd-family':'family','nd-family-none':'family','nd-fam-invite':'faminvite','nd-fam-log':'famlog','nd-fam-item':'famitem','nd-recipe-mine':'recipe','nd-recipe-kept':'recipe','nd-recipes-mine':'viewFood','nd-recipes-mine0':'viewFood','nd-recipes-meal':'viewFood','nd-recipes-none':'viewFood','nd-recipes-reset':'viewFood',
  'sheet:recipe meal':'viewFood','sheet:recipe level':'viewFood','sheet:recipe labels':'rcp','sheet:recipe swap':'rcp',
  /* the volume card over any period and its three sheets (Ivan, 28 Dec; ui/volchart.js, test/vol-seed.js) */
  'nd-vol radar month':'viewProg','nd-vol radar empty':'viewProg','nd-vol radar kg':'viewProg','nd-vol zones year':'viewProg','nd-vol zones detail':'viewProg','nd-vol first':'viewProg','nd-vol report cols':'weekly',
  'sheet:vol settings':'viewProg','sheet:vol zones':'viewProg','sheet:vol dates':'viewProg','sheet:vol gym':'viewProg',
  'nd-stats-all':'viewProg','nd-stats-gym':'viewProg','nd-stats-bike':'viewProg','nd-stats-swim':'viewProg','nd-stats-other':'viewProg',
  'nd-more':'viewMe','nd-cycle-more':'viewMe','nd-cycle-health':'body',
  'nd-cycle':'cycle','nd-cycle-off':'cycle','nd-connect':'connect','nd-dataio':'dataio','nd-wipe':'wipe','sheet:erase data':'wipe','ownapi keys':'ownapi','ownapi full':'ownapi','ownapi first':'ownapi','ownapi new':'ownapiNew','ownapi key':'ownapiKey',
  'nd-links':'connect','nd-link':'link','nd-link-on':'link','nd-link-lost':'link',   // one service: ready, connected, its access lost
  'nd-history-bike':'endurHist',
  'nd-doctor':'doctor','nd-doctor-local':'doctor',
  'nd-act':'act','sheet:send a workout: where':'wsSheet','sheet:send a workout: Zwift':'wsPlace','sheet:send to a watch':'wtSheet','sheet:send to a watch: Garmin asks':'wtGarminAsk','nd-cal-edit':'calEdit','nd-cal-edit-plan':'calEdit','nd-cal-step':'calEdit','nd-cal-step-typed':'calEdit','nd-cal-step-more':'calEdit','nd-cal-step-lap':'calEdit','nd-cal-edit-more':'calEdit','nd-cal-edit-run':'calEdit','sheet:builder: more':'sbMore','sheet:builder: a step':'calEdit','sheet:builder: a repeat':'sbRepSheet','sheet:builder: a template':'sbTplSheet','nd-act-swim':'act','sheet:workout: what weighted power is':'actNpInfo','sheet:workout: what SWOLF is':'actSwInfo','nd-strength':'strength','nd-strength-rel':'strength','nd-strength-all':'strength','sheet:strength: how the level is counted':'srInfo','nd-strength-few':'strength','nd-strength-empty':'strength','sheet:strength: more':'sfcMore','sheet:strength: how it is counted':'sfcInfo','nd-curve':'curve','nd-curve-empty':'curve','sheet:curve: what the power curve is':'curveInfo','nd-zones':'zones','nd-zones-swim':'zones','nd-thr-edit':'thrEdit','nd-thr-pace':'thrEdit','nd-thr-test':'thrTest','nd-thr-swim':'thrTest','sheet:zones: what a threshold is':'thrInfo',
  /* gear (ui/screen-gear.js, GEAR_OPEN) */
  'nd-gear':'gear','nd-gear-none':'gear','nd-gear-in':'viewTrain','nd-gear-off':'viewTrain','nd-gear-bike':'gearItem','nd-gear-shoes':'gearItem','nd-gear-board':'gearItem','nd-gear-new':'gearEdit','nd-gear-new-name':'gearEdit','nd-gear-new-open':'gearEdit','nd-gear-set':'gearEdit',
  'nd-gear-kit':'gearKit','nd-gear-part':'gearPart','nd-gear-part-name':'gearPart','nd-gear-part-open':'gearPart','nd-gear-was':'gearWas','nd-gear-part-set':'gearPart','nd-gear-swap':'gearSwap','nd-gear-rem':'gearRem','nd-gear-rem-set':'gearRem','nd-gear-old':'gearOld','nd-gear-file':'gearFile','nd-gear-out':'gearOut','nd-gear-all':'gearAll',
  'sheet:gear: a part':'gearPartSheet','sheet:gear: what an odometer is made of':'gearOdoSheet','sheet:gear: move a part':'gearMoveSheet','sheet:gear: which thing takes past workouts':'gearOldTo','sheet:gear: what a name in a file is':'gearFileSheet','sheet:gear: what a workout was done on':'gearPick',
  'nd-form':'form','nd-form-short':'form','nd-form-all':'form','nd-form-home':'viewTrain','sheet:form: how to read':'formInfo','sheet:AI: off everywhere':'accAiOffSheet',
  'nd-cal':'cal','nd-cal-bike':'cal','nd-cal-empty':'cal','nd-cal-month':'cal','nd-cal-moving':'cal','nd-cal-day':'cal','nd-cal-item':'calItem','nd-cal-gymday':'calItem','nd-cal-add':'calAdd','nd-cal-ready':'calAdd','nd-cal-mine':'calAdd','nd-cal-mine-none':'calAdd','nd-cal-add-gym':'calAdd',
  'sheet:calendar: pause':'calPauseSheet','sheet:calendar: another day':'calDays','sheet:calendar: why likely':'calEstInfo',
  /* my gyms (Ivan, 22 Dec; ui/screen-gyms.js), "Where are you training?" and what an own plan is eaten for */
  'gyms off':'gyms','gym settings':'gymSet','gym name':'gymName','gym new':'gymName','gym fee':'gymFee','gym photo':'gymPic','gym missing':'gymMiss',
  'gym category':'gymCat','gym grips':'gymCat','gym household':'gymCat','sheet:gym choice':'gyPickSheet','sheet:eating goal':'mbGoalSheet',
  /* a sheet with no function named …Sheet lives on the screen that opens it: a plan half built stands before the
     editor, where a file comes from is a row of the history from files, "⋯" of a friend's card is on More,
     the profile photo is the Profile's, the data on this phone is under the sign-in */
  'sheet:consent copy':'consentHtml','sheet:consent copy again':'consentHtml','sheet:consent cycle pregnancy':'consentHtml','sheet:safety':'safetyFirst',
  'sheet:plan half built':'mesoNew','sheet:save changed day':'finProgSheet',
  'sheet:file from Hevy':'histImport','sheet:file from Garmin':'histImport','sheet:file from another app':'histImport',
  'sheet:friend card menu':'viewMe','sheet:data on this phone':'viewSignin',
  'sheet:profile photo':'setId','sheet:profile photo: own photos':'setId','sheet:profile photo: own photo large':'setId','sheet:profile photo: an animal large':'setId',
  'nd-patterns':'recPat','nd-improve':'recHow',
  /* the chat with reactions, the exercise search, the coach's sheets, the cycle's sheets, the swap's list */
  shared:'shared','shared-folder':'shared','shared-gone':'shared','chat-program':'chat',   // a program that was sent (ui/program-send.js)
  'sheet:send program':'progSendSheet','sheet:send link':'progSendSheet','sheet:send links':'progSendSheet','sheet:send link off':'progSendSheet','sheet:send ask':'progSendSheet',
  'chat-rx':'chat','chat-rxbar':'chat','search-exercises':'search',
  'sheet:coach':'coachSheet','sheet:coach undermev':'coachSheet','sheet:coach why':'coachSheet',
  'sheet:cycle day log':'cycleLog','sheet:cycle marks':'cycleMarksSheet',swapList:'swap',
  /* Diary › By hour (Ivan, 21 Dec, variant B): the strip of meals with the colour key, and the key's sheet */
  'food-windows':'viewFood','sheet:food colours':'mealKeySheet','sheet:basic foods order':'bzOrderSheet',
  /* the person's own Sport modes (Ivan, 21 Dec; ui/sport-modes.js): Sport in its edit mode and an added mode's page are
     Sport's own page; a mode in Analytics is Analytics'; Start / Stop, a past session and a mode's history are routes */
  'nd-sport-edit':'viewTrain','nd-sport-gym-edit':'viewTrain','nd-sport-padel':'viewTrain','nd-sport-meditate':'viewTrain',
  'nd-sport-snow':'viewTrain','nd-stats-padel':'viewProg','nd-srun':'srun','nd-srun-done':'srun',
  'nd-sport-reset':'viewTrain',   // the walk's step back to Gym after the modes
  'nd-cstart':'cstart','nd-cready':'cready','nd-cready-kind':'cready','nd-cstart-kind':'cstart','nd-cardio-run':'srun','nd-cardio-done':'srun','nd-cardio-disp':'srun',   // cardio started in the app (ui/cardio.js)
  'nd-trn':'trn','nd-trn-mine':'trn','nd-trn-off':'trn','nd-trn-ride':'srun','nd-trn-none':'trn',   // a trainer and the sensors (ui/trainer.js)
  'nd-tiles':'srun','nd-tiles-hr':'srun','nd-tiles-big':'srun','nd-ptiles':'ptiles','nd-ptiles-all':'search','nd-tiles-free':'srun','nd-tiles-laps':'srun','nd-tiles-gps':'srun','nd-ptiles-out':'ptiles','nd-tiles-end':'cready',   // the figures of a running workout (ui/play-tiles.js)
  'nd-cready-plan':'cready','nd-play-end':'cready','nd-cal-pick':'calAdd','nd-play':'srun','nd-play-dist':'srun','nd-play-swim':'srun','nd-swim-rest':'srun','nd-swim-sets':'swsets','nd-swim-end':'srun','nd-pset':'pset','nd-pset-run':'pset','nd-play-done':'srun',   // a planned workout as it is run (ui/step-play.js)
  'nd-snow-run':'srun','nd-snow-lift':'srun','nd-snow-list':'srun','nd-snow-end':'srun','nd-snow-tiles':'ptiles','nd-snow-day':'act','nd-snow-season':'viewTrain','nd-snow-off':'cready',   // a day on snow (ui/snow.js)
  'nd-breath':'breath','nd-breath-run':'srun','nd-sport-yoga':'viewTrain',   // breathing with a rhythm (ui/breath.js)
  'nd-runbar-fold':'viewFood','nd-runbar-two':'viewFood','nd-runbar':'viewFood',   // the bar back to a running session, over Food
  'nd-slog':'slog',
  'nd-smhist':'smhist','nd-smode-search':'search',
  /* Fill the rest of the day (Ivan, 21 Dec, v3; ui/day-fill.js): the card, its wheel and Finish the pack, a row's sheet, How I pick */
  'food-diary-full':'viewFood','food-fill':'search','food-fill-wheel':'search','food-fill-pack':'search',   // inside Add food since 22 Dec
  'sheet:fill row':'dfillRowSheet','sheet:fill info':'dfillInfo',
  /* Peak for a record (Ivan, 21 Dec): the test day under way is the test day's route */
  peakPick:'peak', peakTestOn:'peakTest', peakTestHard:'peakTest',
  /* Priority muscles (Ivan, 22 Dec, variant 1): the same screen with three muscles ticked */
  planPrioOn:'planPrio', planAskDays:'planAsk',
  /* fewer or more days than the plan has (Ivan, 24 Dec): the row under the days */
  dayDaysPlan:'dayDays',
  /* the check-in's end (Ivan, 22 Dec): the same route with done */
  checkinDone:'checkin',
  /* the week's analysis with too little data in it, and its arithmetic open */
  weekAnFew:'weekAn', strategyWeek:'strategy',
  /* the first run (Ivan, 22 Dec, A2; ui/screen-onboard-start.js): its steps are one view, the empty workout is the
     logger, and after the first saved workout two routes */
  'fr-sports':'viewOnboard','fr-main':'viewOnboard','fr-from':'viewOnboard','fr-start':'viewOnboard','fr-start-low':'viewOnboard','fr-start-home':'viewOnboard','fr-goal':'viewOnboard','fr-days':'viewOnboard',
  'fr-place':'viewOnboard','fr-own':'viewOnboard','fr-import':'viewOnboard','fr-auth':'viewOnboard','fr-tune':'viewOnboard','fr-exact':'viewOnboard',
  /* before the first run, signed out: the language of the first visit (Ivan, 24 Dec) and the sign-in */
  'lang-first':'viewLang',signin:'viewSignin','signin-wide':'viewSignin','signin-code':'viewSignin','signin-code-error':'viewSignin',
  'fr-food':'viewOnboard','fr-foodbody':'viewOnboard','fr-blank':'log','fr-done':'fsdone','fr-done-auth':'fsauth'
};
/* Routes ia.md places in the section of a tab rather than in the table of § 8: the section that names the route
   (in backticks) gives its tab. Read from ia.md, so a route the section stops naming loses its place. */
const PLACED_IN={recPat:2,recHow:2,endurHist:3};
/* Where the tab roots and the bar live (ia.md § 1: each present tab page is a mode of its tab, drawn whole). */
const ROOTS={viewTrain:{tab:'train',mode:'gym'},viewFood:{tab:'food',mode:'log'},viewProg:{tab:'prog',mode:'gym'},
  viewMe:{tab:'me',mode:null},tabbar:{tab:'shell',mode:null}};

/* ia.md § 8 and § 9 read into {name: {tab, mode}}. A route placed "звідки
   викликано" (search) lives wherever it was opened from: tab "any". */
function readIA(text){
  const place={};
  const sec=function(n){const a=text.indexOf('\n## '+n+'.');const b=text.indexOf('\n## ',a+5);return text.slice(a,b<0?undefined:b)};
  const where=function(cell){
    const m=cell.match(/(Здоровʼя|Спорт|Їжа|Аналітика|Інше)(?:\s*·\s*(\S+?))?(?=[\s:;(,]|$)/);
    if(!m)return /звідки/.test(cell)?{tab:'any',mode:null}:null;
    return {tab:TAB_OF[m[1]],mode:m[2]&&MODE_OF[m[2]]||null};
  };
  sec(8).split('\n').filter(function(l){return /^\| `/.test(l)}).forEach(function(l){
    const c=l.split('|').map(function(x){return x.trim()});
    const w=where(c[3]);(c[1].match(/`(\w+)`/g)||[]).forEach(function(r){place[r.replace(/`/g,'')]=w});
  });
  sec(9).split('\n').filter(function(l){return /^\| [^-|]/.test(l)&&/`/.test(l)}).forEach(function(l){
    const c=l.split('|').map(function(x){return x.trim()});
    const w=/Усюди/.test(c[1])?{tab:'any',mode:null}:where(c[1]);
    (c[2].match(/`(\w+)`/g)||[]).forEach(function(r){place[r.replace(/`/g,'')]=w});
  });
  Object.keys(PLACED_IN).forEach(function(r){
    const body=sec(PLACED_IN[r]);
    if(place[r]||body.indexOf('`'+r+'`')<0)return;
    const m=body.split('\n')[1].match(/(Здоровʼя|Спорт|Їжа|Аналітика|Інше)/);   // cyr-ok: ia.md's tab names
    if(m)place[r]={tab:TAB_OF[m[1]],mode:null};
  });
  return place;
}

/* The search lives where it was opened from (ia.md § 8): the food search
   from the diary, the exercise picker from the gym. */
const OPENED_FROM={say:{tab:'food',mode:'log'},'say found':{tab:'food',mode:'log'},'say hear':{tab:'food',mode:'log'},'say ask':{tab:'food',mode:'log'},'adm-food-voice':{tab:'food',mode:'log'},foodSearch:{tab:'food',mode:'log'},foodBasics:{tab:'food',mode:'log'},'food-fill':{tab:'food',mode:'log'},'food-fill-wheel':{tab:'food',mode:'log'},'food-fill-pack':{tab:'food',mode:'log'},pick:{tab:'train',mode:'gym'},'search-exercises':{tab:'train',mode:'gym'},
  'search-country':{tab:'me',mode:null},'search-city':{tab:'me',mode:null},   // the Location screen's searches (Інше → Налаштування → Профіль)
  /* a mode of a tab page in the new design: the page is the tab's, the mode the one it was drawn in */
  'nd-sport-gym':{tab:'train',mode:'gym'},'nd-sport-gym-month':{tab:'train',mode:'gym'},'nd-sport-bike':{tab:'train',mode:'bike'},'nd-sport-run':{tab:'train',mode:'run'},'nd-sport-run-day':{tab:'train',mode:'run'},'nd-sport-run-off':{tab:'train',mode:'run'},'nd-sport-run-done':{tab:'train',mode:'run'},
  'nd-sport-edit':{tab:'train',mode:'bike'},'nd-form-home':{tab:'train',mode:'bike'},'nd-gear-in':{tab:'train',mode:'bike'},'nd-gear-off':{tab:'train',mode:'bike'},
  'nd-sport-swim':{tab:'train',mode:'swim'},'nd-sport-other':{tab:'train',mode:'other'},
  'nd-food-strategy':{tab:'food',mode:'strategy'},'nd-food-recipes':{tab:'food',mode:'recipes'},
  'nd-recipes-mine':{tab:'food',mode:'recipes'},'nd-recipe-shop':{tab:'food',mode:'shop'},'nd-recipe-shop0':{tab:'food',mode:'shop'},'nd-recipes-mine0':{tab:'food',mode:'recipes'},'nd-recipes-meal':{tab:'food',mode:'recipes'},'nd-recipes-none':{tab:'food',mode:'recipes'},'nd-recipes-reset':{tab:'food',mode:'recipes'},
  'sheet:recipe meal':{tab:'food',mode:'recipes'},'sheet:recipe level':{tab:'food',mode:'recipes'},
  'nd-stats-all':{tab:'prog',mode:'all'},'nd-stats-gym':{tab:'prog',mode:'gym'},'nd-stats-bike':{tab:'prog',mode:'bike'},
  'nd-stats-swim':{tab:'prog',mode:'swim'},'nd-stats-other':{tab:'prog',mode:'other'},
  'nd-ptiles-all':{tab:'train',mode:null},'nd-smode-search':{tab:'train',mode:null}};   // the sports picker opens from Sport's edit mode
function rowFor(key,place){
  const scr=key.split('|')[0], name=SCREEN_OF[scr]||scr;
  const at=OPENED_FROM[scr]||ROOTS[name]||place[name];
  if(!at)return null;
  return {tab:at.tab,mode:at.mode,screen:name,block:/^sheet:/.test(scr)?scr.slice(6):name,view:'як є'};
}

/* The judgement, apart from the files so it can be checked on its own. */
function judge(base,map,place,tabs){
  const out=[];
  base.forEach(function(k){if(!map[k])out.push('no row: '+k)});
  Object.keys(map).forEach(function(k){
    const r=map[k];
    if(base.indexOf(k)<0){out.push('row for a control the baseline does not hold: '+k);return}
    if(!r||!r.screen){out.push('row with no screen: '+k);return}
    if(['як є','вдосконалити','новий'].indexOf(r.view)<0)out.push('view "'+r.view+'": '+k);
    if(r.tab==='shell'){if(r.screen!=='tabbar')out.push('the bar row names a screen: '+k);return}
    if(tabs.indexOf(r.tab)<0){out.push('tab "'+r.tab+'" is no tab: '+k);return}
    if(r.mode!=null&&(MODES[r.tab]||[]).indexOf(r.mode)<0)out.push('mode "'+r.mode+'" is not a mode of '+r.tab+': '+k);
    if(ROOTS[r.screen]){if(ROOTS[r.screen].tab!==r.tab)out.push(r.screen+' is the page of '+ROOTS[r.screen].tab+', not '+r.tab+': '+k);return}
    const p=place[r.screen];
    if(!p){out.push('screen '+r.screen+' has no place in ia.md: '+k);return}
    if(p.tab!=='any'&&p.tab!==r.tab)out.push(r.screen+' lives under '+p.tab+' in ia.md, the row says '+r.tab+': '+k);
  });
  return out;
}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}

const ia=fs.readFileSync(IA,'utf8'), place=readIA(ia);
const TABS_ALL=Object.keys(MODES);
const base=JSON.parse(fs.readFileSync(BASE,'utf8'));
let map=fs.existsSync(MAP)?JSON.parse(fs.readFileSync(MAP,'utf8')):{};
if(WRITE){
  let added=0;const lost=[];
  base.forEach(function(k){if(map[k])return;const r=rowFor(k,place);if(r){map[k]=r;added++}else lost.push(k)});
  const sorted={};Object.keys(map).sort().forEach(function(k){sorted[k]=map[k]});
  fs.writeFileSync(MAP,JSON.stringify(sorted,null,1)+'\n');
  console.log('rows added: '+added+(lost.length?'; no place for '+lost.length+': '+lost.slice(0,8).join(', '):''));
  map=sorted;
}

t('the judge: a missing row, a row to nowhere and a row under the wrong tab are caught',function(){
  const P={stats:{tab:'prog',mode:null},search:{tab:'any',mode:null}};
  const b=['stats|button|A','stats|button|B'];
  const good={'stats|button|A':{tab:'prog',mode:'gym',screen:'stats',block:'stats',view:'як є'},'stats|button|B':{tab:'prog',mode:null,screen:'stats',block:'stats',view:'як є'}};
  if(judge(b,good,P,TABS_ALL).length)throw new Error('a good map was refused: '+judge(b,good,P,TABS_ALL));
  const miss=Object.assign({},good);delete miss['stats|button|B'];
  if(!judge(b,miss,P,TABS_ALL).length)throw new Error('a missing row passed');
  const nowhere=JSON.parse(JSON.stringify(good));nowhere['stats|button|A'].screen='gone';
  if(!judge(b,nowhere,P,TABS_ALL).length)throw new Error('a row to a screen ia.md does not place passed');
  const wrong=JSON.parse(JSON.stringify(good));wrong['stats|button|A'].tab='food';
  if(!judge(b,wrong,P,TABS_ALL).length)throw new Error('a row under the wrong tab passed');
  const badMode=JSON.parse(JSON.stringify(good));badMode['stats|button|A'].mode='recipes';
  if(!judge(b,badMode,P,TABS_ALL).length)throw new Error('a mode of another tab passed');
});
t('ia.md places the routes and sheets the inventory reaches',function(){
  const want=Object.values(SCREEN_OF).concat(base.map(function(k){return k.split('|')[0]}).filter(function(s){return !SCREEN_OF[s]}));
  const none=[...new Set(want)].filter(function(n){return !ROOTS[n]&&!place[n]});
  if(none.length)throw new Error('no place in ia.md for: '+none.join(', '));
});
t('every control of the baseline has a row, and every row leads somewhere',function(){
  const p=judge(base,map,place,TABS_ALL);
  if(p.length)throw new Error(p.length+':\n    '+p.slice(0,15).join('\n    '));
});
t('docs/redesign/ia-check.js finds every route and sheet in ia.md (exit 0)',function(){
  const r=cp.spawnSync(process.execPath,[path.join(ROOT,'docs','redesign','ia-check.js')],{encoding:'utf8'});
  if(r.status!==0)throw new Error('exit '+r.status+':\n'+r.stdout.trim());
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
