/* OVERHUMAN — whom to call about an injury (ui/screen-doctor.js)

   A number stands here only when an official publisher states it: which one, and whether its page was read or only found by
   search, is in docs/science/sources.md. A country that is not here gets no button: the screen says to call the local
   emergency number. A wrong number is worse than none.
   To add one: find the official page, add the country, its row in docs/science/sources.md and its line in
   test/doctor.test.js.
     doc  the line for care that cannot wait but is not an emergency; left out where there is none
     sos  the ambulance
   each as the groups of digits it is written in: 116 117 is [116,117].
   Pure: no DOM, no network. @source S530 */
const DOC_CALL={
  NO:{doc:[116,117],sos:[113]},
  GB:{doc:[111],sos:[999]},
  UA:{sos:[103]},
  EU:{sos:[112]}
};
/* The 27 countries of the EU: 112 everywhere, unless the country has a line of its own above. */
const DOC_EU='AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
/* Where the phone is now: the country of its time zone, whether its numbers are known or not. A person from Norway who hurt
   a knee in Spain must not be given 113. The place in the profile only when the time zone names no country. Nothing is sent. */
function docCountry(tz,st){const z=locTzCountry(tz);if(z)return z;const p=locPlace(st);return p?p.country:''}
/* The numbers of a country as text, or null when they are not known. */
function docCall(cc){
  const c=Object.prototype.hasOwnProperty.call(DOC_CALL,cc)?DOC_CALL[cc]:DOC_EU.indexOf(cc)>=0?DOC_CALL.EU:null;
  return c&&{doc:c.doc?c.doc.join(' '):'',sos:c.sos.join(' ')};
}
