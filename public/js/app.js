/* OVERHUMAN — boot
   Router and start-up. Loaded last; everything above is already defined.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   router + boot
   ============================================================ */
let SCREEN=null;                                  // the screen drawn last time
let SCREENTAB=null;                               // and which tab it was on
const ROOTY={};                                 // how far down each tab's own page was, when a screen opened over it
/* Read while a screen is drawn, so declared before the first render() below: a
   top-level let read before its line is a ReferenceError (the temporal dead zone).
   Ivan, 21 Dec: the app opened on More said «The app is updating» with «Cannot
   access 'APPVER' before initialization» — More prints the version, and this
   line sat 70 lines below the first render(). test/boot-every-tab.test.js. */
let APPVER='';                                    // the worker's version, on More (updates, below)
let SWREG=null, SWRELOADED=false;                // the worker's registration; a reload already asked for
const gated=()=>typeof gateOn==='function'&&gateOn();       // ui/screen-signin.js
const ageStands=()=>typeof ageBlocked==='function'&&(ageBlocked()||ageDue());      // ui/screen-age.js has the whole screen
function viewFor(cur,ob){
  /* An invite opened on this phone comes first, before the first run and any
     screen put back (Ivan, 14 Dec): who invited you, and an account to answer
     it with. ui/crew-look.js. */
  if(typeof invShown==='function'&&invShown()&&!gated())return viewInvite();
  /* Under 18 the app is this one screen (domain/age-policy.js, ui/screen-age.js). */
  /* …except deleting the account, which that screen offers: its pages must open (ui/screen-erase.js). */
  if(typeof ageBlocked==='function'&&ageBlocked()&&!(cur&&(cur.screen==='eraseStart'||cur.screen==='erase')))return viewAgeUnder();
  if(typeof ageDue==='function'&&ageDue())return viewAgeAsk();   // an account with no date of birth: that first
  /* No session on this phone: the sign-in screen, before the first run and every other screen (Ivan, 22 Dec). */
  if(gated())return typeof langAsk==='function'&&langAsk()?viewLang():introDue()?viewIntro():viewSignin();   // the language comes before it (ui/screen-lang.js), then the introduction while it is switched on (ui/screen-intro.js)
  if(cur){
    if(cur.screen==='log')return viewLog();
    if(cur.screen==='finish')return viewFinish();
    if(cur.screen==='ex')return viewEx(cur.params);
    if(cur.screen==='newEx')return viewNewEx();
    if(cur.screen==='exList')return viewExList();
    if(cur.screen==='search')return viewSearch(cur.params);
    if(cur.screen==='say')return viewSay();   // food said in one sentence (ui/screen-say.js)
    if(cur.screen==='portion')return viewPortion();
    if(cur.screen==='plate')return viewPlate();   // the plate collected in Add food (ui/basic-foods.js)
    if(cur.screen==='foodedit')return viewFoodEdit(cur.params);
    if(cur.screen==='recipe')return viewRecipe();
    if(cur.screen==='rcp')return viewRcp(cur.params);   // a recipe of the catalogue (ui/screen-recipes.js)
    if(cur.screen==='shopitem')return viewShopItem();   // one line of the shopping list (ui/screen-recipes.js)
    if(cur.screen==='family')return viewFamily();       // a family and its one shopping list (ui/screen-family.js)
    if(cur.screen==='faminvite')return viewFamInvite();
    if(cur.screen==='famlog')return viewFamLog();
    if(cur.screen==='famitem')return viewFamItem();
    if(LIVE_UI&&cur.screen==='liveSet')return viewLiveSet();   // who sees where you are during a workout (ui/live-share.js)
    if(LIVE_UI&&cur.screen==='liveAdd')return viewLiveAdd();
    if(LIVE_UI&&cur.screen==='liveSee')return viewLiveSee(cur.params);   // one of my family out now: the way and the last place
    if(cur.screen==='mealedit')return viewMealEdit();
    if(cur.screen==='water')return viewWater();
    if(cur.screen==='weekAn')return viewWeekAn(cur.params);   // the week's analysis, on Strategy (ui/screen-week-an.js)
    if(cur.screen==='checkin')return viewCheckin(cur.params);   // weight, tape, photos (ui/screen-checkin.js)
    if(cur.screen==='cafmore')return viewCafMore();   // every caffeine source (ui/screen-supps.js, Ivan 20 Dec)
    if(cur.screen==='phase')return viewPhase();
    if(cur.screen==='racefuel')return viewRaceFuel();   // food for a start (ui/screen-racefuel.js)
    if(cur.screen==='stage')return viewStage();   // preparing for a bodybuilding show (ui/screen-stage.js)
    if(cur.screen==='acts')return viewActs();
    if(cur.screen==='learnMuscle')return lrnMuscle(cur.params.k);
    if(cur.screen==='learnJournal')return lrnJournal(cur.params.k);
    if(cur.screen==='learn')return viewLearn();
    if(cur.screen==='how')return viewHow();
    if(cur.screen==='plans')return viewPlans();
    if(cur.screen==='planFolder')return viewPlanFolder(cur.params);
    if(cur.screen==='planPick')return viewPlanPick(cur.params);
    if(cur.screen==='planPic')return viewPlanPic(cur.params);
    if(cur.screen==='planTags')return viewPlanTags(cur.params);
    if(cur.screen==='planTag')return viewPlanTag(cur.params);
    if(cur.screen==='planSel')return viewPlanSel();
    if(cur.screen==='shared')return viewShared(cur.params);
    if(cur.screen==='planLook')return viewPlanLook(cur.params);
    if(cur.screen==='strategy')return viewFoodTab('strategy');
    if(cur.screen==='yearplan')return viewYearPlan();            // food periods a year ahead (ui/screen-year.js)
    if(cur.screen==='yearper')return viewYearPer(cur.params);
    if(cur.screen==='yearorder')return viewYearOrder();
    if(cur.screen==='recipes')return viewFoodTab('recipes');
    if(cur.screen==='foodAn')return viewFoodAn(cur.params);   // a tile of Food › Analytics opened (ui/screen-food-an.js)
    if(cur.screen==='suppOwn')return viewSuppOwn(cur.params);
    if(cur.screen==='suppNotice')return viewSuppNotice();       // what ends for medicines, and when (ui/screen-supps.js)
    if(cur.screen==='suppItem')return viewSuppItem(cur.params);
    if(cur.screen==='suppRem')return viewSuppRem(cur.params);
    if(cur.screen==='suppRecords')return viewSuppRecords();
    if(cur.screen==='progImport')return viewProgImport();
    if(cur.screen==='history')return viewHistory();
    if(cur.screen==='sessEdit')return viewSessEdit(cur.params);   // edit a finished workout (ui/screen-profile.js)
    if(cur.screen==='swap')return viewSwap(cur.params);
    if(cur.screen==='hurt')return viewHurt(cur.params);
    if(cur.screen==='weekly')return viewWeekly(cur.params);
    if(cur.screen==='advice')return viewAdvice();               // the lamp's page (ui/screen-advice.js)
    if(cur.screen==='adviceArea')return viewAdviceArea(cur.params);
    if(cur.screen==='cycle')return viewCycle(cur.params);       // the whole cycle (ui/screen-cycle.js)
    if(cur.screen==='weeklyArchive')return viewWeeklyArchive();
    if(cur.screen==='stats')return viewStats(cur.params);
    if(cur.screen==='periods')return viewPeriods();                    // two periods side by side (ui/screen-periods.js)
    if(cur.screen==='periodPick')return viewPeriodPick(cur.params);
    if(cur.screen==='periodChart')return viewPeriodChart();
    if(cur.screen==='periodTune')return viewPeriodTune();              // what the comparison shows (ui/screen-periods-set.js)
    if(cur.screen==='periodArea')return viewPeriodArea(cur.params);
    if(cur.screen==='periodSet')return viewPeriodSet(cur.params);
    if(cur.screen==='splan')return viewSplan(cur.params);              // the plan to a start (ui/screen-start.js)
    if(cur.screen==='splanSet')return viewSplanSet(cur.params);
    if(cur.screen==='splanDays')return viewSplanDays(cur.params);
    if(cur.screen==='splanTune')return viewSplanTune(cur.params);      // the plan set up (ui/screen-start-set.js)
    if(cur.screen==='splanWeek')return viewSplanWeek(cur.params);
    if(cur.screen==='rsDay')return viewRsDay(cur.params);             // one strength session of the run plan (ui/run-strength.js)
    if(cur.screen==='splanPro')return viewSplanPro(cur.params);
    if(cur.screen==='splanEvent')return viewSplanEvent(cur.params);
    if(cur.screen==='splanSeason')return viewSplanSeason(cur.params);  // the season with several starts (ui/screen-season.js)
    if(cur.screen==='ultraDay')return viewUltraDay(cur.params);  // race day and recovery of an ultra (ui/screen-ultra.js)
    if(cur.screen==='seaAdd')return viewSeaAdd(cur.params);
    if(cur.screen==='splanFeel')return viewSplanFeel(cur.params);
    if(cur.screen==='splanWeeks')return viewSplanWeeks(cur.params);
    if(cur.screen==='multi')return viewMulti(cur.params);              // one preparation for a triathlon (ui/screen-multi.js)
    if(cur.screen==='multiSet')return viewMultiSet(cur.params);
    if(cur.screen==='racePace')return viewRacePace(cur.params);        // the pace of a race over its climbs (ui/screen-race-pace.js)
    if(cur.screen==='racePaceKm')return viewRacePaceKm(cur.params);
    if(cur.screen==='raceTime')return viewRaceTime(cur.params);         // the race time forecast (ui/screen-race-time.js)
    /* the monthly recap (ui/screen-recap.js) */
    if(cur.screen==='recap')return viewRecap(cur.params);
    if(cur.screen==='recapList')return viewRecapList();
    if(cur.screen==='recapNums')return viewRecapNums(cur.params);
    if(cur.screen==='recapPhotos')return viewRecapPhotos(cur.params);
    if(cur.screen==='recapShare')return viewRecapShare(cur.params);
    if(cur.screen==='shareSports')return viewShareSports();     // the sports of a period as a picture (ui/share-sports.js)
    if(cur.screen==='mesoDraft')return viewDraft();
    if(cur.screen==='planAsk')return viewPlanAsk(cur.params);   // "Build me a plan" outside the first run
    if(cur.screen==='histImport')return lkHist();
    if(cur.screen==='planPrio')return viewPlanPrio(cur.params);   // priority muscles of a plan (ui/plan-prio-screen.js)
    if(cur.screen==='body')return viewBody();
    if(cur.screen==='garmin')return viewGarmin();
    if(cur.screen==='link')return viewLink(cur.params);
    if(cur.screen==='claude')return viewClaude(cur.params);
    if(cur.screen==='proorder')return viewProOrder();
    if(cur.screen==='gift')return viewGift(cur.params);           // giving Pro, and opening a gift (ui/screen-gift.js)
    if(cur.screen==='pro')return viewPro();                    // OVERHUMAN Pro and the person's plan (ui/screen-pro.js)
    if(cur.screen==='day')return viewDay();
    if(cur.screen==='mealTimes')return viewMealTimes();     // When to eat (ui/screen-meals.js)
    if(cur.screen==='planDays')return viewPlanDays();       // the plan on another number of days (ui/plan-days.js)
    if(cur.screen==='dayDays')return viewDayDays();         // My day › Days (ui/screen-day.js)
    if(cur.screen==='loc')return viewLoc(cur.params);
    if(cur.screen==='weather')return viewWeather(cur.params);   // the weather for a workout outside (ui/weather.js)
    if(cur.screen==='bpCmp')return viewBpCmp();
    if(cur.screen==='bpCam')return viewBpCam(cur.params);
    if(cur.screen==='bpSort')return viewBpSort();
    if(cur.screen==='bfAi')return viewBfAi();
    if(cur.screen==='erase')return viewErase(cur.params);
    if(cur.screen==='eraseStart')return viewEraseStart();
    /* the owner's admin panel (ui/screen-admin.js); the server answers anyone else 404 */
    if(cur.screen==='admin')return viewAdmin();
    if(cur.screen==='adminPeople')return viewAdminPeople();
    if(cur.screen==='adminPerson')return viewAdminPerson(cur.params);
    if(cur.screen==='adminWhy')return viewAdminWhy(cur.params);
    if(cur.screen==='adminData')return viewAdminData(cur.params);
    if(cur.screen==='adminLog')return viewAdminLog(cur.params);
    if(cur.screen==='adminGive')return viewAdminGive();     // a plan given by the owner (ui/screen-give.js)
    if(cur.screen==='adminGiveTo')return viewAdminGiveTo(cur.params);
    if(cur.screen==='adminPro')return viewAdminPro();
    if(cur.screen==='adminVoice')return viewAdminVoice();   // the owner's check of the speech recogniser (ui/screen-voice.js)
    if(cur.screen==='adminSec')return viewAdminSec(cur.params);
    if(cur.screen==='adminCode')return viewAdminCode();     // a fresh session for the panel, by a code
    if(cur.screen==='chat'&&CHAT)return viewChat();
    if(cur.screen==='friend')return viewFriend(cur.params);   // a friend's profile (ui/crew-look.js)
    if(cur.screen==='friendProg')return viewFriendProg(cur.params);   // their programme, every workout, and what others see in mine (ui/profile-view.js, ui/screen-profvis.js)
    if(cur.screen==='friendWork')return viewFriendWork(cur.params);
    if(cur.screen==='profVis')return viewProfVis();
    if(cur.screen==='profAbout')return viewProfAbout();
    if(cur.screen==='crew'){if(CHAT){CHAT=null;if(crewTab()==='chats')crewQuiet('chats')}}
    if(cur.screen==='crew')return uiBackRow()+'<div class="crewhd">'+uiTitle(esc(tr('Друзі')),{right:typeof crewHeadRight==='function'?crewHeadRight():''})+'</div>'+viewCrew();
    if(cur.screen==='athletes')return viewAthletes();
    if(cur.screen==='bring')return viewBring();                // Bring a friend: the link and its QR code (ui/screen-bring.js)
    /* For trainers and partners, the application by letter (ui/screen-forwork.js) */
    /* the partner programme (ui/screen-partner.js) */
    if(cur.screen==='partner'&&PARTNER_ON)return viewPartner(cur.params);
    if(cur.screen==='partnerTip'&&PARTNER_ON)return viewPartnerTip(cur.params);
    if(cur.screen==='ambassador'&&PARTNER_ON)return viewAmbassador();
    if(cur.screen==='partnerHome'&&PARTNER_ON)return viewPartnerHome();
    if(cur.screen==='partnerMats'&&PARTNER_ON)return viewPartnerMats();
    if(cur.screen==='partnerMat'&&PARTNER_ON)return viewPartnerMat(cur.params);
    if(cur.screen==='compete')return viewCompete();            // friend competitions (ui/screen-compete.js)
    if(cur.screen==='vs')return viewVs(cur.params);            // the 1-on-1 Compare (ui/screen-compete.js)
    if(cur.screen==='cpShare')return viewCpShare();            // Share your week, the card editor (ui/screen-compete.js)
    if(cur.screen==='post')return viewPost();                  // a post, whole (ui/screen-crew.js)          // Find athletes (ui/screen-crew.js)
    if(cur.screen==='progReview')return viewProgReview();
    if(cur.screen==='run')return viewRun();
    if(cur.screen==='lib')return viewLib(cur.params);
    if(cur.screen==='store')return viewStore(cur.params);       // the programme library, every sport (ui/screen-store.js)
    if(cur.screen==='prog')return viewProgram(cur.params);
    if(cur.screen==='planView')return viewPlanView(cur.params);   // one program, looked at first (ui/plan-view.js)
    if(cur.screen==='planEdit')return viewPlanEdit(cur.params);   // the same program, its cards editable, Save or Cancel (ui/plan-view.js)
    if(cur.screen==='mesoNew')return viewMesoNew();
    if(cur.screen==='mesoEdit')return viewMesoEdit(cur.params);
    /* peak for a record (ui/plan-peak-screen.js) */
    if(cur.screen==='peak')return viewPeak();
    if(cur.screen==='peakPlan')return viewPeakPlan();
    if(cur.screen==='peakWeek')return viewPeakWeek();
    if(cur.screen==='peakTest')return viewPeakTest();
    if(cur.screen==='peakDate')return viewPeakDate();
    if(cur.screen==='peakDone')return viewPeakDone(cur.params||{});
    /* the new design (beta): the two folded parts of Recovery, and one sport's history */
    if(cur.screen==='recPat')return viewRecPatterns();
    if(cur.screen==='recHow')return viewRecImprove();
    if(cur.screen==='endurHist')return viewEndurHist(cur.params);
    /* the training calendar (ui/screen-cal.js) */
    if(cur.screen==='cal')return viewCal(cur.params);
    if(cur.screen==='calItem')return viewCalItem(cur.params);
    if(cur.screen==='calAdd')return viewCalAdd(cur.params);
    if(cur.screen==='form')return viewForm(cur.params);
    if(cur.screen==='zones')return viewZones(cur.params);
    if(cur.screen==='calEdit')return viewCalEdit(cur.params);
    if(cur.screen==='act')return viewAct(cur.params);
    /* gear, off until GEAR_OPEN (ui/screen-gear.js) */
    if(GEAR_OPEN){
      if(cur.screen==='gear')return viewGear();
      if(cur.screen==='gearItem')return viewGearItem(cur.params);
      if(cur.screen==='gearEdit')return viewGearEdit(cur.params);
      if(cur.screen==='gearKit')return viewGearKit(cur.params);
      if(cur.screen==='gearPart')return viewGearPart(cur.params);
      if(cur.screen==='gearSwap')return viewGearSwap(cur.params);
      if(cur.screen==='gearRem')return viewGearRem(cur.params);
      if(cur.screen==='gearOld')return viewGearOld();
      if(cur.screen==='gearFile')return viewGearFile();
      if(cur.screen==='gearOut')return viewGearOut();
      if(cur.screen==='gearAll')return viewGearAll(cur.params);
    }
    if(cur.screen==='curve')return viewCurve();
    if(cur.screen==='strength')return viewStrength();
    if(cur.screen==='thrEdit')return viewThrEdit(cur.params);
    if(cur.screen==='thrTest')return viewThrTest(cur.params);
    /* the person's own Sport modes (ui/sport-modes.js): Start / Stop, a past session, a mode's history */
    if(cur.screen==='srun')return viewSrun();
    if(cur.screen==='cstart')return viewCardioStart(cur.params);
    if(cur.screen==='cready')return viewCardioReady(cur.params);
    if(cur.screen==='trn')return viewTrn();
    if(cur.screen==='ptiles')return viewPtiles();
    if(cur.screen==='pset')return viewPset();
    if(cur.screen==='swsets')return viewSwsets();
    if(cur.screen==='breath')return viewBreath();
    if(cur.screen==='slog')return viewSlog(cur.params);
    if(cur.screen==='smhist')return viewSmHist(cur.params);
    /* More · Data in the new design: connections, and import & export (ui/screen-connect.js) */
    /* Settings and its sections, screens since 20 Dec (ui/screen-profile.js) */
    if(cur.screen==='settings')return viewSettings();
    if(cur.screen==='setApp')return viewSetApp();
    if(cur.screen==='setNotif')return viewSetNotif();
    if(cur.screen==='setId')return viewSetId();
    /* the first run's last screen and the sign-in it leads to (ui/screen-onboard-start.js) */
    if(cur.screen==='fsdone')return viewFsDone(cur.params.id);
    if(cur.screen==='fsauth')return viewFsAuth(cur.params.id);
    /* Settings › Access and privacy (ui/screen-access.js) */
    if(cur.screen==='access')return viewAccess();
    if(cur.screen==='accAi')return viewAccAi();
    if(cur.screen==='accDet')return viewAccDet(cur.params);
    if(cur.screen==='setTrain')return viewSetTrain();
    if(cur.screen==='setEff')return viewSetEff();
    if(cur.screen==='setRest')return viewSetRest();
    if(cur.screen==='setFood')return viewSetFood();
    if(cur.screen==='setFoodMode')return viewSetFoodMode();
    if(cur.screen==='setHealth')return viewSetHealth();
    if(cur.screen==='setQuiet')return viewSetQuiet();
    if(cur.screen==='connect')return viewConnect();
    if(cur.screen==='dataio')return viewDataIo();
    if(cur.screen==='wipe')return viewWipe();                    // Erase data (ui/screen-wipe.js)
    if(cur.screen==='ownapi')return viewOwnApi();                // the person's own keys (ui/screen-own-api.js)
    if(cur.screen==='ownapiNew')return viewOwnApiNew();
    if(cur.screen==='ownapiKey')return viewOwnApiKey();
    if(cur.screen==='myBody')return viewMyBody();
    if(cur.screen==='bodyAreas')return viewBodyAreas();
    if(cur.screen==='bodyPlace')return viewBodyPlace(cur.params);
    if(cur.screen==='bodyRoutine')return viewBodyRoutine();
    if(cur.screen==='doctor')return viewDoctor();              // when to see a doctor (ui/screen-doctor.js)
    /* my gyms (ui/screen-gyms.js) */
    /* real routes on a real map (ui/screen-routes.js, ui/map-view.js) */
    if(cur.screen==='routes')return viewRoutes();
    if(cur.screen==='trail')return viewTrail(cur.params);
    if(cur.screen==='trailsMine')return viewTrailsMine();
    if(cur.screen==='trailGo')return viewTrailGo(cur.params);
    if(cur.screen==='trailSafe')return viewTrailSafe(cur.params);
    if(cur.screen==='explored')return viewExplored();
    if(cur.screen==='exploredMap')return viewExploredMap();
    if(cur.screen==='exploredAll')return viewExploredAll();
    if(cur.screen==='myRoutes')return viewMyRoutes();              // My routes (ui/screen-myroutes.js)
    if(cur.screen==='myRoutesAll')return viewMyRoutesAll();
    if(cur.screen==='myRoute')return viewMyRoute(cur.params);
    if(cur.screen==='mapBy')return viewMapBy();
    if(cur.screen==='gyms')return viewGyms();
    if(cur.screen==='gymSet')return viewGymSet(cur.params);
    if(cur.screen==='gymName')return viewGymName(cur.params);
    if(cur.screen==='gymFee')return viewGymFee(cur.params);
    if(cur.screen==='gymPic')return viewGymPic(cur.params);
    if(cur.screen==='gymMiss')return viewGymMiss(cur.params);
    if(cur.screen==='gymCat')return viewGymCat(cur.params);
    if(cur.screen==='guide')return viewGuide();                // Settings → Learn the app (ui/guide.js)
    if(cur.screen==='guideStart')return viewGuideStart();
    if(cur.screen==='tabsc')return viewTabsc();                // Settings → Tab shortcuts (ui/tabs.js)
    /* A screen name nothing answers to. It used to return an empty string,
       which drew a blank page: no title, no message, no back — only the tab
       bar, and nothing to say the app had not simply died. A name reaches
       here after a stale entry survives an update that renamed a screen, or
       a typo in a go() call; either way the person deserves a sentence and
       a way out rather than a white rectangle. */
    return viewBroken(new Error(tr('Невідомий екран')+': '+String(cur.screen||'')));
  }
  if(ob)return viewOnboard(ob);
  /* A tab's own page: the registry (ui/tabs.js). An unknown TAB is More. */
  return (tabOf(TAB)||tabOf('me')).root();
}
let STRIPX=[];            // the sideways place of each level's strips, by id, while another screen lies over it
let NAVDEPTH=0, BGOWED=false, BGT=0, BGNOW=false, TAPKEEP=false, DRAWDAY='';
function render(){
  BGOWED=false;          // any redraw pays one owed from the background (renderBg, below)
  DRAWDAY=today();       // the day this drawing is of: a resume on another day redraws (below)
  /* Pro is hidden while the server names no launch date (core/pro.js): a way to its screens, also one kept from an
     earlier visit, opens the first tab. */
  if(!proShown()&&NAV.some(x=>x.screen==='pro'||x.screen==='proorder')){TAB=TABS[0].id;NAV=[]}
  applyTheme();          // the theme may have arrived with the account's state (data/sync.js draws, never paints)
  /* A row left hanging open would survive a redraw with no way to close it:
     the element it was is gone. See ui/swipe-row.js. */
  if(typeof swrClose==='function')swrClose();
  /* Signed out, the sign-in screen stands over the place the person was at (NAV stays): nothing below may act for that
     place, its camera and its workout bar included. */
  const gate=gated(), cur=!gate&&NAV.length?NAV[NAV.length-1]:null;
  if(gate&&SCREEN!=='signin'&&SHEET)closeSheet();
  const was=SCREEN, now=gate?'signin':cur?cur.screen:null;
  /* A screen opened over this one and closed again comes back to the same strips, as it does to the same scroll (Ivan,
     22 Dec, the Analytics tiles of Food): kept per level of the stack, read before the transition takes the page away. */
  if(TAB===SCREENTAB&&NAV.length>NAVDEPTH){
    const x={};V().querySelectorAll('[id]').forEach(e=>{if(e.scrollLeft>0)x[e.id]=e.scrollLeft});STRIPX[NAVDEPTH]={tab:TAB,screen:was,x:x}}
  /* Arriving somewhere new slides from where the person went (ui/transition.js):
     the visible part of the page being left, and its header, are kept live to
     slide away. First, before anything here retitles the header. A redraw of
     the screen already on shows no motion. */
  try{segKeep()}catch(e){}           // the switch in the bar stays where it was slid (ui/kit.js)
  let motion=null;
  try{motion=ntBegin(was,SCREENTAB,NAVDEPTH,now)}catch(e){motion=null;try{ntFinish()}catch(_){}}
  /* The area's hue (<html data-area>, ui/tabs.js) is set before the page is
     drawn, not after it by renderTabs(): changed after the first layout it
     restyled the whole document and the next read of a size (vcHold) laid it
     all out a second time — 14–18 ms of the old-design Progress draw at 4×
     (perf-budget, 20 Dec). renderTabs() then finds it already right.
     After ntBegin: the page that leaves keeps the hue it had (ntGhost reads
     --acc off <html>), so the first frame of the slide is the old screen. */
  if(typeof tabsArea==='function'&&typeof document!=='undefined')tabsArea(document.documentElement);
  /* The full-screen search covers everything, so the page under it must not
     scroll: with it loose, the document's scrollbar comes and goes and the
     search's own field shifts sideways by a pixel or two as you type. */
  /* Leaving a tab's own page for a screen above it (the food search, a
     portion) remembers how far down the page was, so coming back is to the
     same place — Ivan: adding a food threw the diary back to the top. */
  if(was==null&&now!=null&&TAB===SCREENTAB)ROOTY[TAB]=window.scrollY;
  /* Leaving the logger remembers how far down it was scrolled — before the
     search's lock, which gives the page a screen's height and so a scroll of
     0: read after it, "Add exercise" brought the logger back at its top
     (Ivan, 15 Dec: «Коли додаєш вправу завжди гортає сторінку в сами верх»). */
  if(typeof rcpWakeSync==='function')setTimeout(rcpWakeSync,0);   // the screen kept on only while a cooking recipe or the shop list asks for it (ui/screen-recipes.js)
  if(was==='say'&&now!=='say')sayHush();if(was==='adminVoice'&&now!==was)vtHush();   // the microphone never outlives its screen
  if(was==='log'&&now!=='log')LOGY=window.scrollY;
  if(typeof searchLock==='function')searchLock(now==='search');
  const m=ST.mesos.find(x=>x.active);
  const ob=onboardStep();                       // null once the first run is over
  const inv=typeof invShown==='function'&&invShown();   // an invitation is up: no bar, no tabs (ui/crew-look.js)
  let title='OVERHUMAN',sub='—';
  /* "із", not "з": the bar sets its subtitle in capitals, where З reads as a 3. */
  if(ob)sub='—';                                // the first run has no bar: its screens carry their own
  /* A plan run without a block has no "out of": its weeks are not counted
     towards an end. */
  else if(m){const w=viewWeek(m);sub=m.name+' · '+(mesoFinished(m)?'Блок завершено':
    isDeload(m,w)?'Розвантаження':(m.plain?'Тиждень '+w:t('block.weekOf',{w:w,n:totalWeeks(m)}))+' · RIR '+rirLabel(m,w))}
  else sub='Програму не обрано';
  /* Every Sport mode wears the same header as the Gym: the wordmark and a line naming the mode (ui/screen-sport.js). */
  if(!cur&&!ob&&!gate&&TAB==='train'&&typeof sportBarSub==='function'){const bs=sportBarSub();if(bs)sub=bs}
  if(cur&&(cur.screen==='log'||cur.screen==='finish')){title='Тренування';sub=ST.draft?draftTitle(ST.draft):'—'}
  $('#barTitle').textContent=tr(title);$('#barSub').textContent=tr(sub);
  /* The bar is the Training tab's own header, not chrome over every screen.
     Every other screen names itself in its first line, and a second, global
     title above it cost ~120px of a phone screen to repeat the block name.
     The first run has none: the wordmark and the steps are on its pages. */
  const showBar=!gate&&!inv&&!ageStands()&&!ob&&((!cur&&TAB==='train')||(cur&&(cur.screen==='log'||cur.screen==='finish')));
  const bar=$('.appbar'), bt=$('#barTitle');
  if(bar&&bar.classList)bar.classList.toggle('hide',!showBar);
  /* The logger's totals ride in the app bar as its second row (logBarHtml). */
  const onLog=!!(cur&&cur.screen==='log'&&ST.draft), row=$('#barRow');
  if(bar&&bar.classList)bar.classList.toggle('log',onLog);
  if(row)row.innerHTML=tr(onLog?logBarHtml(ST.draft):'');
  /* a set said aloud: the microphone beside the title, where voice is on (ui/voice-cmd.js) */
  const act=$('#barAct'), mic=onLog&&typeof vcmdBtn==='function'?vcmdBtn('gym'):'';
  if(act&&act.innerHTML!==mic)act.innerHTML=mic; if(bar&&bar.classList)bar.classList.toggle('act',!!mic);
  if(typeof advLampSync==='function')advLampSync(showBar&&!cur);   // the lamp stands in the Sport header only
  /* Sticky bars inside a screen (the logger's totals) sit under the app bar
     by --abh, which index.html works out from the bar's fixed height — never
     measured here, where it went stale between redraws. */
  if(bt&&bt.classList){bt.style.display=ob?'none':'';bt.classList.toggle('mark',title==='OVERHUMAN')}

  /* One screen failing must not take the app with it: the tab bar is drawn
     below, and without it there is no way off a screen that cannot be drawn. */
  /* Redrawing the screen you are already on must not move you. Every edit in
     the plan builder redraws, and losing your place halfway down a long plan
     reads as the page scrolling by itself. Only a redraw of the SAME screen
     keeps the position; going somewhere new is handled below. */
  const same=now===was&&TAB===SCREENTAB&&NAV.length===NAVDEPTH;
  const keepY=(now===was&&now!=null)||same?window.scrollY:null;
  /* A tab's switch is drawn at the top of the page and moved to the app bar after (segDock): the page loses its height, and
     Safari answered by scrolling it back by as much — 52 px on every tap (Ivan's recording, 22 Dec: «стрибає»). The browser
     holds still while the page is replaced, and the place is put back below. */
  if(same&&now==null&&typeof requestAnimationFrame==='function'){
    document.documentElement.style.overflowAnchor='none';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{document.documentElement.style.overflowAnchor=''}));
  }
  /* The same holds sideways: a swiped slider (the food dashboard, the volume
     chart, the history strip) stays on the card it was on when something
     inside it is tapped. Kept by id, for a redraw of the same screen only. */
  const keepX={};
  if(now===was&&TAB===SCREENTAB)V().querySelectorAll('[id]').forEach(e=>{if(e.scrollLeft>0)keepX[e.id]=e.scrollLeft});
  else if(TAB===SCREENTAB&&NAV.length<NAVDEPTH){const k=STRIPX[NAV.length];if(k&&k.tab===TAB&&k.screen===now)Object.assign(keepX,k.x)}   // back: the strips as they were left
  /* The search's results scroll in a box of their own: a redraw of the same
     search keeps it (ui/screen-search.js, Ivan 14 Dec). */
  const keepS=(now===was&&now==='search'&&NAV.length===NAVDEPTH&&typeof searchKeep==='function')?searchKeep():null;
  let html='';
  try{html=viewFor(cur,ob)}catch(e){html=viewBroken(e)}
  /* The new page goes in where the old one stood (ui/transition.js). */
  try{ntRelease()}catch(e){}
  viewPut(V(),tr(html),(BGNOW||TAPKEEP)&&now===was&&TAB===SCREENTAB);
  /* A story holds the page still while it is open. Set here, by name, on every draw, not read off html:has(#view>.rcs):
     on the iPhone that rule was seen to outlive the story, and the list under it would not scroll until something else
     redrew the page (Ivan, 28 Dec: «не можу свайпнути і побачити нижні місяці. Меню перекриває», then «вже працює»). */
  document.documentElement.classList.toggle('rc-on',!!V().querySelector(':scope>.rcs'));
  try{segDock()}catch(e){}           // a tab's pinned switch becomes the app bar's own row (ui/kit.js)
  try{deskCols()}catch(e){}          // a wide screen lays the page out (ui/desktop.js), before any scroll is put back
  try{backDock()}catch(e){}          // Back stands in the fixed layer beside the page (ui/kit.js)
  /* A screen pushed on top opens at its own top. It used to keep the page
     offset of the one under it (clamped to its own height), so a food's page
     opened from a scrolled diary started part-way down and then jumped as
     the number pad came up and the page height changed under it. */
  const pushed=now!=null&&now!==was&&NAV.length>NAVDEPTH;
  const popped=NAV.length<NAVDEPTH;   // a level closed: the one under it comes back at its scroll (ui/nav.js)
  NAVDEPTH=NAV.length;
  /* The first run is one question at a time: no tabs to wander off into. Before kitFit, which gives the page its height
     down to the tab bar: asked after it, the first run's button stood a tab bar's height too high until the next redraw. */
  $('#tabbar').style.display=gate||ob||inv||ageStands()?'none':'';
  /* Only when the redraw actually moved the page: scrolling to where the page
     already is stops a flick dead on an iPhone (a sync redraw mid-scroll). */
  /* The screen's height first: a page drawn anew has lost the min-height
     kitFit gave it, and restoring the scroll on the shorter page clamped it
     — the page moved up by the difference on every redraw near its end. */
  try{kitFit()}catch(e){}
  if(keepY&&Math.abs(window.scrollY-keepY)>=1)window.scrollTo(0,keepY);
  if(keepS)try{keepS()}catch(e){}
  Object.keys(keepX).forEach(id=>{const e=document.getElementById(id);if(e){e.scrollLeft=keepX[id];if(e.onscroll)e.onscroll()}});
  /* The food tab's strip of days opens on the open day, not on five weeks ago. */
  if(keepX.daystrip==null&&typeof stripCenter==='function')stripCenter(false);
  try{sbSettle()}catch(e){}          // the builder's strip of zones (ui/screen-build.js)
  try{segSettle()}catch(e){}         // the segmented switches: live item in view, the pill's slide (ui/kit.js)
  try{lkMinIn()}catch(e){}           // the minutes strip opens on the chosen one (ui/screen-plan-look.js)
  try{fSelMount()}catch(e){}
  try{afterRenderEx()}catch(e){}
  try{pltFit()}catch(e){}            // a figure never leaves its tile (ui/play-tiles.js)
  try{smoAfterRender(now)}catch(e){}  // a past session and a stopped timer keep what is typed (ui/sport-modes.js)
  try{postAfterRender()}catch(e){}   // the post screen's comment field keeps what is typed (ui/screen-crew.js)
  try{chatFit()}catch(e){}
  try{plansAfterRender(now)}catch(e){}  // the folder name form keeps what is typed (ui/screen-plans.js)
  try{liveAfterRender(now)}catch(e){}   // a relative's address keeps what is typed (ui/live-share.js)
  try{gymsAfterRender(now)}catch(e){}   // my gyms: the cards' place, the name form (ui/screen-gyms.js)
  try{yearAfterRender(now)}catch(e){}   // a period of the year plan keeps what is typed (ui/screen-year.js)
  try{ownApiAfterRender(now)}catch(e){} // the name of a new key, the key itself once its screen is left (ui/screen-own-api.js)
  try{gearAfterRender(now)}catch(e){}   // the gear forms keep what is typed (ui/screen-gear.js)
  try{periodsAfterRender(now)}catch(e){}   // own dates keep what is typed (ui/screen-periods.js)
  try{profVisAfterRender(now)}catch(e){}   // the description and the pronouns keep what is typed (ui/screen-profvis.js)
  try{splanAfterRender(now)}catch(e){}   // a new plan keeps what is answered (ui/screen-start.js)
  try{mspAfterRender(now)}catch(e){}     // a new triathlon preparation keeps what is answered (ui/screen-multi.js)
  try{bpCamSync(now)}catch(e){}       // the camera runs only on its own screen
  camGuard();                         // and any camera whose element is gone is off (ui/camera.js)
  try{kitFit()}catch(e){}
  renderTabs();
  try{signDot()}catch(e){}           // the red dot on More while signed out (ui/pulse-ui.js)
  /* The running workout follows the lifter to every screen but its own. */
  try{renderWorkoutBar();drawRest();hydratePhotos();vcReveal()}catch(e){}
  try{deskLogDraw()}catch(e){}       // the workout's side column on a computer (ui/desk-log.js)
  try{hydrateAvas()}catch(e){}
  try{routesAfterRender(now)}catch(e){}        // the one map goes into its place; the position is asked only while a route is followed
  if(now==='log'&&was!=='log')window.scrollTo(0,LOGY);       // back where they were
  else if(now==null&&was!=null&&TAB===SCREENTAB&&ROOTY[TAB]!=null)window.scrollTo(0,ROOTY[TAB]);
  else if(popped&&now!=null&&now!==was&&UIYS[NAV.length]!=null){RESUME_Y=UIYS[NAV.length];resumeScroll()}
  else if(now!==was&&(was==='log'||now==='finish'||pushed))window.scrollTo(0,0);
  try{ntPlay(motion)}catch(e){try{ntFinish()}catch(_){}}
  SCREEN=now;SCREENTAB=TAB;saveUI();navHistory();
}

/* ---------- redraws nobody asked for ----------
   A redraw that comes from the background — the sync bringing another
   device's state, a 409 merged in, Garmin's new records, a list that finished
   loading — never takes a field from under the person typing in it (P0,
   Ivan, 11 Dec: the weight field on Health closed its keyboard and emptied
   itself a moment after "82," — the sync's render() replaced the field).
   render() stays what a tap calls: the person asked for the new screen.
   Everything that redraws on its own calls renderBg():
     - while a field has the focus it only notes that a redraw is owed;
     - the owed one runs once the typing is over (the focus left every field
       and the tap that took it away is done, so a tap on Record still lands
       on Record), or with the next render() of any kind;
     - what was typed and not yet saved is carried into the new drawing:
       a field drawn again with the same id and still as drawn gets it back.
   test/typing-survives.test.js holds it for every field of every screen. */
/* The view drawn again in place, for a redraw nobody tapped for (renderBg).
   Rebuilding every node made a background redraw visible even when nothing
   on screen had changed (P0, Ivan, 13 Dec): the photos went blank and loaded
   again, a sideways strip went back to its first card, a section he had
   opened closed. So the new drawing is compared with the last one, node by
   node, and only what differs is put in; a node whose markup is the same as
   it was drawn is the very node already on screen — its loaded picture, its
   scroll, what was opened in it, all stay. The last drawing is kept as parsed
   markup (v.__prev), so what the page did to a node since (a picture marked
   loaded, a height measured) never counts as a difference, and neither does a
   counter that numbers what is drawn (VIEW_VOLATILE).
   A tap still redraws whole (render): the person asked for the new screen. */
function viewPut(v,html,patch){
  const tpl=document.createElement('template'); tpl.innerHTML=html;
  const prev=v.__prev;
  if(typeof deskUndo==='function')deskUndo();   // a wide screen's places are taken out first (ui/desktop.js), and laid again after
  /* The pinned switch, and a row pinned under it, were moved into the app bar after the last drawing
     (segDock, ui/kit.js), each leaving a mark: they go back to their places first. */
  if(patch){const back={segdock:document.querySelector('#barSeg>.k-segbar'),pindock:document.querySelector('#barSeg>.k-pinrow')}, w=document.createTreeWalker(v,NodeFilter.SHOW_COMMENT), marks=[];
    for(let c=w.nextNode();c;c=w.nextNode())if(back[c.data])marks.push(c);
    marks.forEach(function(c){c.parentNode.replaceChild(back[c.data],c)})}
  if(!patch||!prev||prev.childNodes.length!==v.childNodes.length){
    v.innerHTML=html; v.__prev=tpl.content; barGone(); return;
  }
  viewMorph(v,prev,tpl.content.cloneNode(true));
  barGone();
  v.__prev=tpl.content;
}
/* A tap on a switch that stands in the page (scopeSet, ui/kit.js): only the parts its choice changes are drawn again.
   The pictures above and below stay as they are instead of going blank and loading anew (Ivan, 25 Dec). */
function renderKeep(){TAPKEEP=true;try{render()}finally{TAPKEEP=false}}
/* live: the nodes on screen; was: how they were drawn; now: how they are drawn now. */
function viewMorph(live,was,now){
  const L=Array.from(live.childNodes), W=Array.from(was.childNodes), N=Array.from(now.childNodes);
  if(TAPKEEP&&L.length===W.length&&W.length!==N.length&&W.length*N.length<2500){
    /* A part came or went with the choice. Every part drawn the same stays where it is (the longest run of them, in
       order); between two that stay, the first that differs is gone into and the rest is put in its place. */
    const w=W.length, n=N.length, T=Array.from({length:w+1},function(){return new Array(n+1).fill(0)}), S=W.map(function(x){return N.map(function(y){return viewSame(x,y)})});
    for(let i=w-1;i>=0;i--)for(let k=n-1;k>=0;k--)T[i][k]=S[i][k]?T[i+1][k+1]+1:Math.max(T[i+1][k],T[i][k+1]);
    let i=0,k=0;
    while(i<w||k<n){
      if(i<w&&k<n&&S[i][k]){i++;k++;continue}
      const i0=i,k0=k; while((i<w||k<n)&&!(i<w&&k<n&&S[i][k])){if(k>=n||i<w&&T[i+1][k]>=T[i][k+1])i++;else k++}
      let a=i0,b=k0; const end=L[i]||null;
      if(a<i&&b<k&&W[a].nodeType===1&&N[b].nodeType===1&&W[a].tagName===N[b].tagName&&viewSameAttrs(W[a],N[b])){viewMorph(L[a],W[a],N[b]);a++;b++}
      for(;a<i;a++)live.removeChild(L[a]);
      for(;b<k;b++)live.insertBefore(N[b],end);
    }
    return;
  }
  if(L.length!==W.length||W.length!==N.length){
    while(live.firstChild)live.removeChild(live.firstChild);
    N.forEach(function(n){live.appendChild(n)});
    return;
  }
  for(let i=0;i<N.length;i++){
    const l=L[i], w=W[i], n=N[i];
    if(viewSame(w,n))continue;                        // drawn the same: the node on screen stays as it is
    if(n.nodeType===1&&w.nodeType===1&&l.nodeType===1&&w.tagName===n.tagName&&viewSameAttrs(w,n))viewMorph(l,w,n);
    else live.replaceChild(n,l);
  }
}
/* Parts of the markup that differ on every drawing without anything on screen
   changing: a body map is numbered by a counter as it is drawn (ui/body.js,
   'bm' + n; the lint's baselines name those ids, so the counter stays). Two
   drawings that differ only there are the same drawing. */
const VIEW_VOLATILE=/\bbm\d+\b/g;
function viewSame(w,n){
  if(w.isEqualNode(n))return true;
  if(w.nodeType!==1||n.nodeType!==1)return false;
  const a=w.outerHTML, b=n.outerHTML;
  return a.indexOf('bm')>=0&&a.replace(VIEW_VOLATILE,'bm')===b.replace(VIEW_VOLATILE,'bm');
}
function viewSameAttrs(a,b){
  if(a.attributes.length!==b.attributes.length)return false;
  for(let i=0;i<a.attributes.length;i++){const x=a.attributes[i];if(b.getAttribute(x.name)!==x.value)return false}
  return true;
}
function renderBgTyping(){
  const a=document.activeElement;
  return !!(a&&a!==document.body&&document.contains(a)&&typeof vvTyping==='function'&&vvTyping(a));
}
function renderBg(){
  /* A technique video that is playing is held like a field being typed in:
     the background redraw (every few seconds while signed in) would replace
     the player with its placeholder mid-clip. The redraw stays owed; the next
     tap (Back, another screen) draws everything fresh. ui/exercise-video.js */
  /* And so is what is held and dragged (ui/drag-sort.js): it runs once that has landed. */
  if(renderBgTyping()||(typeof exVideoHolds==='function'&&exVideoHolds())||(typeof dragHolds==='function'&&dragHolds())){BGOWED=true;return false}
  /* Typed and not saved: differs from what the screen drew (the Save test, uiDirty). */
  const kept=[];
  document.querySelectorAll('#view input[id],#view textarea[id]').forEach(function(e){
    if(!/^(checkbox|radio|file|hidden)$/.test(e.type)&&e.value!==e.defaultValue)kept.push([e.id,e.value]);
  });
  BGNOW=true;
  try{render()}finally{BGNOW=false}
  kept.forEach(function(k){
    const e=document.getElementById(k[0]);
    if(e&&e.value===e.defaultValue&&e.value!==k[1]){e.value=k[1];e.dispatchEvent(new Event('input',{bubbles:true}))}
  });
  return true;
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('focusout',function(){
  if(!BGOWED)return;
  clearTimeout(BGT);
  BGT=setTimeout(function(){if(BGOWED&&!renderBgTyping())renderBg()},400);
});
let THEMENOW=null;
const THEME_BAR={dark:'#090909',light:'#F2F2F4'};
function applyTheme(){
  applyTextSize();             // the letters likewise (ui/text-size.js)
  const t=ST.settings.theme||'', h=document.documentElement;
  if(t===THEMENOW)return;      // every redraw asks (render): only a change is written
  THEMENOW=t;
  if(t)h.setAttribute('data-theme',t);else h.removeAttribute('data-theme');
  /* The browser's own bar around the page follows the theme chosen here, not only the phone's. */
  document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){
    const own=/light/.test(m.media)?'light':'dark', c=THEME_BAR[t||own];
    if(m.content!==c)m.content=c;
  });
}
window.addEventListener('beforeunload',()=>{camClose();if(SCAN)stopScan()});

load();ploadPrivate();applyTheme();
/* State is cleaned up once, here, where it ARRIVES — not on every read
   during a draw. A read that writes changes the state's hash while the
   screen is being drawn, which made the sync believe there was something to
   send when nobody had done anything, and it deleted fields, which cannot
   travel to another device. domain/nutrition.js explains it at the top of
   normalizeFood(). */
try{normalizeFood()}catch(e){}
/* A phase planned for a later day begins on its day (domain/nutrition.js phaseDue). */
try{const aged=phaseAgeCheck(),held=phaseHoldCheck();if(phaseDue()||aged||held)save()}catch(e){}
try{if(normalizeLandmarks())save()}catch(e){}
try{if(normalizeLearn())save()}catch(e){}
try{if(normalizeDeload())save()}catch(e){}
/* One plan on, by the latest decision any device made (domain/plan-status.js). */
try{if(normalizePlans())save()}catch(e){}
/* A plan on another number of days goes on when its Monday has come (domain/plan-days.js). */
try{if(planDaysDue())save()}catch(e){}
/* A movement folded into another: every record follows it (domain/exercise-merge.js). */
try{if(normalizeExMerged())save()}catch(e){}
/* One imported workout, one record: copies joined in by a sync are folded (domain/imports.js). */
try{if(normalizeSessions())save()}catch(e){}
try{if(normalizeGarminRpe())save()}catch(e){}
/* A preparation plan: one plan's entries after two phones changed it, and the week that has come near (domain/prep.js). */
try{if(normalizePrep())save()}catch(e){}
/* The program-import AI answer, from a bare true to a dated decision (domain/imports.js). */
try{if(normalizeAiImport())save()}catch(e){}
/* The routine was kept twice (meal settings, supplements); read once into ST.profile.day. */
try{if(dayMigrate())save()}catch(e){}
/* Warm-ups, cool-downs and cardio stored before the app knew what they
   record: "Warm Up — Reps 1–1, Rest 2:30" is in the saved plan, not only on
   the screen, so it is put right here, where state arrives. */
try{if(fixTimedRecords())save()}catch(e){}
/* Drafts of forms that were never saved: the stale and the empty ones go
   here, where state arrives, and never during a draw. */
try{if(normalizeFormDrafts())save()}catch(e){}
ST.mesos.forEach(function(m){delete m.viewWeek});   // the glance week used to be saved; see screen-train.js
/* Whatever an earlier version left in the draft, the logger has to be able to
   draw it — otherwise the first screen after a restart is a blank page. */
ST.draft=normalizeDraft(ST.draft);
if(typeof langFromSite==='function')langFromSite();   // chosen on the page about the app (ui/screen-lang.js)
document.documentElement.lang=LANGUAGE();
try{refreshEstimate()}catch(e){}
/* From 3 to 4 December a name clash made the Hevy history import write
   exercises with no id: the workouts are there, the movements are not. They
   cannot be recovered from the record, so the person is told once how to
   redo it — undo that import and bring the file in again. */
try{
  const broken=ST.sessions.filter(x=>(x.entries||[]).some(e=>!e.exId)).length;
  if(broken&&!ST.settings.brokenImportTold){ST.settings.brokenImportTold=1;save();
    setTimeout(function(){toast(tr('Тренувань з імпорту без назв вправ')+': '+broken,{kind:'warn',sub:t('nd.ioBroken'),action:{label:tr('Відкрити'),fn:function(){TAB='me';NAV=[];go('dataio')}}})},1500)}
}catch(e){}
if(CL().token)cloudPush();
navWrapSheets();   // the sheets that can be drawn again (ui/nav.js)
/* The per-feature AI answers (data/ai-feat.js): the later of this phone's and the account's wins, once the consents and the first sync have had their turn. */
window.addEventListener('load',function(){setTimeout(function(){try{if(typeof aiFeatSync==='function')aiFeatSync()}catch(e){}},5000)});
restoreUI();
/* A first run (no place to come back to: the first run is showing, or this is a
   new phone about to receive its account) leaves TAB at shell.js's 'train',
   and whatever ends the first run without choosing a tab — the account's copy
   arriving, the new first run's Start — then drew Sport. The new design opens
   on Health, its first tab, as every cold start does (Ivan, 11 Dec; T05a,
   test/resume-tabs.test.js). A link opens its own place, so it is left alone. */
if(RESUMED_BY==='first-run')TAB=TABS[0].id;
if(typeof signinOpen==='function'&&!signedIn())signinOpen();   // a start with no session: a new picture (ui/screen-signin.js)
pulseSeed();   // the last known counts (data/pulse.js)
render();
resumeScroll();   // the place's scroll, once it is drawn (ui/workout-bar.js)
/* Back from a provider, carrying a one-time code in the address. Run after
   the first render so that the app is already on screen while the code is
   traded, and so a failure has somewhere to show itself. */
if(typeof authLanding==='function')authLanding();
/* A form that was filled in and never saved — the app was stopped in the
   background, or picking a photo reloaded the page. Offered once, after the
   first draw, and only when nothing else is open (ui/form-draft.js). */
if(typeof uiFormResumeAsk==='function')setTimeout(function(){try{uiFormResumeAsk()}catch(e){}},600);
/* Location, checked once in 30 days when the app opens (ui/screen-location.js): after the draft
   question has had its turn, so the two never ask at once. */
function locOpenCheck(){if(typeof locOnOpen==='function')locOnOpen().catch(function(){})}
setTimeout(locOpenCheck,1500);
if(LOADBROKEN)toast('Збережені дані не читаються. Застосунок відкрито порожнім, а пошкоджений запис залишено на місці.');

/* ---------- updates ----------
   An installed app on an iPhone is rarely started fresh: it is resumed from
   the background, and a resumed page never asks whether a new version is
   out — so a deploy could sit unseen for days. The worker is therefore asked
   to check every time the app comes to the front, and every half hour while
   it stays there. When a new one takes over, the page reloads itself if
   nothing is in progress (no workout running, no sheet open, nothing being
   typed); otherwise it offers the reload and lets the person choose when. */
/* SWREG, SWRELOADED: declared at the top of this file (the first render() reads them). */
function swCheck(){if(SWREG&&SWREG.update)SWREG.update().catch(function(){})}
/* Whether the page may reload itself to pick up a new version.

   The test used to be "no workout open", which is stricter than it needs to
   be and had a cost nobody saw: a draft that merely EXISTS blocked every
   automatic update for as long as it lasted, and a workout left open —
   opened by mistake, or abandoned on the way out of the gym — blocks them
   for ever. That is one of the ways the app stops updating by itself.

   A draft is written to storage on every keystroke, so a reload does not
   lose it. What a reload would actually cost is being yanked out of
   something: the logger on screen, a sheet open, a field being typed in.
   Those are the three tests, and none of them is "a workout exists". */
function swSafe(){
  const a=document.activeElement;
  const inLogger=TAB===tabGym()&&NAV.some(x=>x.screen==='log'||x.screen==='finish');
  return !inLogger&&!$('#scrim .sheetc')&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
/* 24 Dec, Ivan's iPhone: «Все поламано стрибає, миготить», the whole page starting again every few seconds. The page
   reloaded on every controllerchange, whoever took over; and Safari may install the very same worker again (WebKit
   compares the certificate and the address space too, not only the code), which takes over, reloads the page, whose load
   checks for a worker again. So a takeover alone is no reason:
   - only a build other than the page's own is (the page's: ?v= on its scripts, the worker's: its answer to 'version');
     the same build, or no answer, is left alone;
   - one build reloads this page by itself once, and then only the button does;
   - and never under the person's eyes: when the app is put away, or on coming back to it before the first touch. */
const PAGEBUILD=(function(){const s=document.querySelector('script[src*="js/app.js"]'),m=/[?&]v=([0-9a-z]+)/.exec(s?s.getAttribute('src'):'');return m?m[1]:''})();
const SW_KEY='overhuman.swreload', SW_WAIT=5000;
let SWNEW=null;                       // the build waiting to be started
/* The build a worker runs: '' when it carries none, null when it does not answer. */
function swBuild(w){
  return new Promise(function(done){
    if(!w)return done(null);
    try{
      const ch=new MessageChannel();
      ch.port1.onmessage=function(e){const v=e.data&&e.data.version;done(typeof v==='string'?(/^overhuman-v\d+-([0-9a-z]+)$/.exec(v)||['',''])[1]:null)};
      w.postMessage('version',[ch.port2]);
      setTimeout(function(){done(null)},SW_WAIT);
    }catch(e){done(null)}
  });
}
function swTook(build){
  if(build==null||build===PAGEBUILD||SWRELOADED||SWNEW===build)return;
  SWNEW=build;
  if(swGo())return;
  toast('Нова версія',{kind:'info',sub:'Готова до запуску',action:{label:'Оновити',fn:function(){SWRELOADED=true;location.reload()}}});
}
/* The reload nobody tapped for. Written down before it happens: a phone that cannot write it down gets the button only. */
function swGo(turn){
  if(SWNEW==null||SWRELOADED||!(turn||document.hidden)||!swSafe()||smoRun()||$('#au_code'))return false;   // nor out of a running session, nor while the sign-in code is fetched from the mail
  try{
    const had=JSON.parse(sessionStorage.getItem(SW_KEY)||'[]');
    if(had.indexOf(SWNEW)>=0)return false;
    sessionStorage.setItem(SW_KEY,JSON.stringify(had.concat(SWNEW)));
  }catch(e){return false}
  SWRELOADED=true;location.reload();return true;
}
if('serviceWorker' in navigator){
  const hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',function(){
    if(!hadController||SWRELOADED)return;          // the very first install takes control quietly
    swBuild(navigator.serviceWorker.controller).then(swTook);
  });
  document.addEventListener('visibilitychange',function(){swGo(true)});   // put away, or just back: before any touch
  navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.version){APPVER=e.data.version;const el=$('#appver');if(el)el.textContent=APPVER.replace('overhuman-','')}});
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(function(r){SWREG=r;swCheck()}).catch(function(){});
  });
  document.addEventListener('visibilitychange',function(){if(!document.hidden)swCheck()});
  setInterval(swCheck,30*60*1000);
}
/* Back on the screen on a new day: a planned phase that starts today begins now, not at the next restart.
   And a screen drawn yesterday is drawn again: Food left open at 23:58 and resumed at 07:30 still said
   "Today, 15 December" with the 15th's totals while "+ Add food" logged to the 16th (audit TRK-7).
   Nobody tapped, so it is renderBg(): a field being typed in keeps its text. */
function resumeDay(){
  try{const aged=phaseAgeCheck(),held=phaseHoldCheck();if(phaseDue()||aged||held){save();renderBg();return}}catch(e){}
  if(DRAWDAY&&today()!==DRAWDAY)renderBg();
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',function(){
  if(!document.hidden)resumeDay();
  /* and the monthly location check: an app on an iPhone is resumed far more often than started */
  if(!document.hidden)locOpenCheck();
});
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('pageshow',function(e){if(e.persisted)resumeDay()});
/* APPVER: declared at the top of this file — More draws it on the first render(). */
function askVersion(){try{const c=navigator.serviceWorker&&navigator.serviceWorker.controller;if(c)c.postMessage('version')}catch(e){}}

/* ---------- the page does not zoom ----------
   The viewport meta asks for this, and the installed app honours it. Safari
   in a tab does not: since iOS 10 it ignores maximum-scale and user-scalable
   on purpose, so that a badly built page cannot trap anyone. A pinch there has
   to be refused by hand, and these are the three events it arrives as.

   Refusing a pinch is not the same as making text unreadable: the type is
   sized for a phone, every field states 16px so that focus does not zoom
   either, and the system text-size setting still applies. What goes away is
   the accidental pinch that leaves the header off the top of the screen with
   no way back — which is what this was reported as. */
['gesturestart','gesturechange','gestureend'].forEach(function(n){
  document.addEventListener(n,function(e){e.preventDefault()},{passive:false});
});
/* A pinch on a browser that has no gesture events at all. Two fingers down is
   never a scroll, so refusing it costs no scrolling. */
document.addEventListener('touchmove',function(e){
  if(e.touches&&e.touches.length>1)e.preventDefault();
},{passive:false});
/* Double-tap zoom on older WebKit, which touch-action alone does not reach.
   A second tap within 300ms on something that is not a field is swallowed —
   but only a real double tap: two touches that did not move. The end of a
   scroll or a flick is a touchend too, and counting it swallowed the first
   tap on whatever the finger landed on next ("«Йду» does nothing", Ivan,
   7 Dec: a guest scrolled to the invitation and tapped). A button or a link
   is never swallowed: a fast second tap on one is a second press. */
var LASTTAP=0, TAPXY=null;
document.addEventListener('touchstart',function(e){
  var p=e.touches&&e.touches[0]; TAPXY=p&&e.touches.length===1?[p.clientX,p.clientY]:null;
},{passive:true,capture:true});
document.addEventListener('touchend',function(e){
  var t=Date.now(), el=e.target, p=e.changedTouches&&e.changedTouches[0];
  var still=!!(TAPXY&&p&&Math.abs(p.clientX-TAPXY[0])<10&&Math.abs(p.clientY-TAPXY[1])<10);
  if(!still){LASTTAP=0;return}
  if(t-LASTTAP<300&&!(el&&el.closest&&el.closest('input,textarea,select,[contenteditable],button,a,[onclick],[role=button],label')))e.preventDefault();
  LASTTAP=t;
},{passive:false});
