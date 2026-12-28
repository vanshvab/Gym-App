/* OVERHUMAN — whom to call about an injury (ui/screen-doctor.js)

   A number stands here only after an official page of that country, or of its health service, was read. A country that is
   not here gets no button: the screen says to call the local emergency number. A wrong number is worse than none.
   To add one: read the official page, add the country, its row in docs/science/sources.md and its line in
   test/doctor.test.js.
     doc  the line for care that cannot wait but is not an emergency; left out where there is none
     sos  the ambulance
   each as the groups of digits it is written in: 116 117 is [116,117].
   Pure: no DOM, no network. @source S473 */
const DOC_CALL={
  NO:{doc:[116,117],sos:[113]},
  GB:{doc:[111],sos:[999]}
};
/* Where the phone is now: the country of its time zone, whether its numbers are known or not. A person from Norway who hurt
   a knee in Spain must not be given 113. The place in the profile only when the time zone names no country. Nothing is sent. */
function docCountry(tz,st){const z=locTzCountry(tz);if(z)return z;const p=locPlace(st);return p?p.country:''}
/* The numbers of a country as text, or null when they were not read. */
function docCall(cc){
  const c=Object.prototype.hasOwnProperty.call(DOC_CALL,cc)?DOC_CALL[cc]:null;
  return c&&{doc:c.doc?c.doc.join(' '):'',sos:c.sos.join(' ')};
}
