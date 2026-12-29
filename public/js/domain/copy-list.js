/* OVERHUMAN — what the account's copy holds, in the groups the question names (ui/screen-consent.js, kind `sync`).

   Health data needs an explicit yes to what is really kept (GDPR Art. 9), so the list is held against the code:
   test/copy-names-all.test.js walks what the sync sends (data/sync.js syncSnapshot) and fails on a field that stands in no
   group. A new field: put it in its group's `holds`; when the group's words (strings/consent.js copy.*) do not cover it,
   change them and raise CONSENT_V.sync, and everyone is asked again.
   `fresh`: not named at all before wording 3, so shown first to whoever is asked again. `hue`: the area its icon belongs to.
   COPY_OWN: kept only after a question of its own, so not in this list. */
const COPY_GROUPS=[
  {k:'train',ic:'barbell',hue:'train',holds:['sessions','mesos','plans','planDraft','draftIn','cal','calSent','stw','prep','customEx','exNotes','exAliases','exOv','oddOk','learn','weekly','recap',
    'profile.goal','profile.aim','profile.focus','profile.level','profile.sports','profile.day','profile.week','profile.event','profile.lm','profile.lmSet','profile.mobility','profile.swapRun','profile.exNote','profile.swim']},
  {k:'injury',ic:'warn',hue:'health',fresh:true,holds:['soreLog','profile.inj','profile.injBack','profile.limb','profile.events','profile.marks',
    'inj.area','inj.how','inj.since','inj.off','inj.dx','inj.clinic','limb.limb','limb.side','limb.since','events.kind','events.date','events.note','events.end']},
  {k:'watch',ic:'watch',hue:'health',fresh:true,holds:['daily','sleepFix','activities','extGone','thr','mind',
    'daily.sleep','daily.hrv','daily.rhr','daily.stress','daily.resp','daily.spo2','daily.bb','daily.steps','daily.akcal','daily.im','daily.ready','daily.acute','daily.chronic','daily.acwr','daily.vo2r','daily.vo2c']},
  {k:'body',ic:'weight',hue:'health',holds:['profile.bw','profile.ms','profile.bf','profile.bfAi','profile.bp','profile.goalW','profile.height']},
  {k:'food',ic:'food',hue:'food',holds:['food','water','supps','phlog']},
  {k:'prof',ic:'person',hue:'',fresh:true,holds:['friends','profile.name','profile.nameAt','profile.avatar','profile.avaMine','profile.avaIn','profile.bio','profile.pron',
    'profile.loc','profile.locShare','profile.locOffers','profile.locCoach','profile.gym','profile.gymCur','profile.gyms']},
  {k:'you',ic:'settings',hue:'',holds:['settings','onboard','imports','impDraft','importMaps','v','gone','wiped','stamps','synclog','profile.sex','profile.born','profile.bday']}];
const COPY_OWN=['cycle','gear'];

if(typeof module!=='undefined'&&module.exports)module.exports={COPY_GROUPS,COPY_OWN};
