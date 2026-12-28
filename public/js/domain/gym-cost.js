/* OVERHUMAN — what a gym costs: a year of the membership and one visit (ui/screen-gyms.js, core/gym-place.js).

   Vanshvab, 28 Dec: «що я плачу щомісяця … загальні витрати», and the mock-up he passed the same day: the price per month and
   the day it is paid until are the person's; the year and one visit are worked out here, and the sum is shown with them so it
   can be checked by hand («5 400 kr ÷ 96 = 56 kr»).

   Pure: no DOM, no storage. The numbers are calendar arithmetic, not advice: 12 months in a year, a month of 365/12 days. */

/* Days from one 'YYYY-MM-DD' to another, by the calendar (a summer-time hour never makes it 29.96). */
function gymDayNo(d){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d||''));
  return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5:NaN;
}
/* Whether a workout was in this gym: its own mark, and for the first gym the workouts from before gyms had marks. */
const gymSessionIn=(s,id)=>!!s&&(s.gym?s.gym===id:id==='main');
/* What a membership costs, from what the person typed and the workouts done in that gym.
     price   one month, a number above 0 (anything else: nothing is worked out)
     today   'YYYY-MM-DD'
   Returns null without a price, else
     {year, visits, months, perVisit}
   year      price × 12
   visits    workouts in this gym in the 365 days up to today
   months    how many months those visits cover: from the first of them to today, at least 1 and at most 12
   perVisit  price × months ÷ visits, rounded to a whole unit; null with no visit (too little to say anything) */
function gymCost(price,sessions,id,today){
  const p=+price, t=gymDayNo(today);
  if(!(p>0)||!isFinite(p)||!isFinite(t))return null;
  let visits=0, first=t;
  (sessions||[]).forEach(function(s){
    if(!gymSessionIn(s,id))return;
    const d=gymDayNo(s.date);
    if(!(d<=t&&d>t-365))return;
    visits++; if(d<first)first=d;
  });
  const months=visits?Math.min(12,Math.max(1,(t-first+1)/(365/12))):0;
  return{year:Math.round(p*12*100)/100,visits:visits,months:Math.round(months*10)/10,
    perVisit:visits?Math.round(p*months/visits):null};
}
/* Days from today to the day the membership is paid until: 0 on that day, below 0 after it, null without a day. */
function gymDaysLeft(until,today){
  const u=gymDayNo(until), t=gymDayNo(today);
  return isFinite(u)&&isFinite(t)?u-t:null;
}
