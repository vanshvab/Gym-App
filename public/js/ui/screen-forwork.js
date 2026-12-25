/* OVERHUMAN — what already works in the app for a trainer, a nutritionist, a gym, a shop, a club, a blogger. The partners'
   page (ui/screen-partner.js) shows the rows of the one who is reading; each opens the function it names, as it is today. */
const FW_KINDS={                         // what works today: [icon, name, line, where it leads]
  coach:[['send','forwork.link','forwork.link_coach','plans'],['clipboardPlus','forwork.file','forwork.fileS','file'],['comment','forwork.chat','forwork.chatS','code']],
  food:[['food','forwork.rcp','forwork.rcpS','recipes'],['search','forwork.diary','forwork.diaryS','diary'],['download','forwork.table','forwork.tableS','table'],['comment','forwork.chat','forwork.chatS','code']],
  gym:[['send','forwork.link','forwork.link_gym','plans'],['barbell','forwork.eq','forwork.eq_gym','gear'],['crew','forwork.comp','forwork.compS','compete']],
  shop:[['send','forwork.link','forwork.link_shop','plans'],['barbell','forwork.eq','forwork.eq_shop','gear']],
  club:[['send','forwork.link','forwork.link_club','plans'],['crew','forwork.comp','forwork.compS','compete'],['userPlus','forwork.code','forwork.codeS','code']],
  blog:[['camera','forwork.pic','forwork.picS','recap'],['send','forwork.link','forwork.link_blog','plans'],['userPlus','forwork.code','forwork.codeS','code']]
};
const FW_GO={plans:"go('plans')",file:"go('progImport')",recipes:"go('recipes')",diary:'addAt(null)',table:'exportTablesSheet()',
  gear:'gymSheet()',compete:"go('compete')",recap:"go('recapList')",code:'fwCode()'};
/* The code is the account's own, so it needs one. */
function fwCode(){if(signedIn())bringOpen();else authSheet()}
/* Someone the app knows to be under 18 reads the page; the application is for adults. */
const fwMayApply=function(){return !ageMinorNow()};
