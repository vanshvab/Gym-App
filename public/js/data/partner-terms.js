/* OVERHUMAN — the partner programme's terms, one place (Ivan, 21–22 Dec 2026).

   Nothing here is live: the programme needs payments, the signed contract and the accountant first.
   PARTNER_ON switches the pages on; INVITE_REWARD the month of Pro for both friends. Off means no row,
   no route and no promise anywhere in the app. */
const PARTNER_ON=false, INVITE_REWARD=false;
const PARTNER_TERMS={
  first:50,                                          // % of a person's first monthly payment
  months:11,                                         // then this many more months at the share below
  levels:[[0,25],[10,30],[20,35],[50,40],[100,45]],  // people who ever started paying → %
  payout:500,                                        // kr, the least that is paid out
  hold:60                                            // days a payment waits, for refunds
};
/* The share for n people who ever started paying. It counts everyone who ever did, so it never drops. */
function partnerLevel(n){
  const L=PARTNER_TERMS.levels; let i=0;
  while(i+1<L.length&&(+n||0)>=L[i+1][0])i++;
  const up=L[i+1];
  return{i:i,rate:L[i][1],next:up?up[1]:null,left:up?up[0]-(+n||0):0};
}
