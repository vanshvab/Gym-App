/* OVERHUMAN — what a gift of Pro costs (Ivan, 28 Dec: the first month at the standard price, each next month a set
   percentage cheaper). A price rule, not a training number: the server decides the price (worker/gift.js giftPrice),
   and this is the same rule for the page to show before it asks. test/worker-gift.test.js holds the two equal for
   every length from 1 to 24 months.
     prices  {month, year} in øre with VAT, as billing/me sends them
   The first month is the monthly price, each next one 0.9 of the one before, up to a year; every month after a
   year costs a twelfth of the yearly price, so a long gift never costs less than Pro for oneself.
   → øre rounded to whole kroner, or null for a length outside 1–24. */
function giftTotal(months,prices){
  const n=Math.floor(months), step=0.9, stepMonths=12, longest=24;
  if(!(n>=1&&n<=longest)||!prices||!(prices.month>0))return null;
  let s=0;
  for(let k=0;k<Math.min(n,stepMonths);k++)s+=prices.month*Math.pow(step,k);
  s+=Math.max(0,n-stepMonths)*(prices.year>0?prices.year:prices.month*stepMonths)/12;
  return Math.round(s/100)*100;
}
/* How much less than the monthly price for the same months, in whole percent: 3 months → 10. */
function giftSaving(months,prices){
  const p=giftTotal(months,prices);
  return p==null?0:Math.round((1-p/(prices.month*Math.floor(months)))*100);
}
