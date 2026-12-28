/* OVERHUMAN — whom to call about an injury (ui/screen-doctor.js)

   A number stands here only after an official page of that country, or of its health service, was read. A country that is
   not here gets no button: the screen says to call the local emergency number. A wrong number is worse than none.
   To add one: read the official page, add the country, its row in docs/science/sources.md and its line in
   test/doctor.test.js.
     doc  the line for care that cannot wait but is not an emergency
     sos  the ambulance
   each as the groups of digits it is written in: 116 117 is [116,117].
   Pure: no DOM, no network. @source S473 */
const DOC_CALL={
  NO:{doc:[116,117],sos:[113]},
  GB:{doc:[111],sos:[999]}
};
/* The place in the person's profile; without one, the country of the phone's time zone. Nothing is asked or sent. */
function docCountry(tz,st){const p=locPlace(st);return p?p.country:locTzCountry(tz)}
/* The two numbers of a country as text, or null when they were not read. */
function docCall(cc){
  const c=Object.prototype.hasOwnProperty.call(DOC_CALL,cc)?DOC_CALL[cc]:null;
  return c&&{doc:c.doc.join(' '),sos:c.sos.join(' ')};
}
