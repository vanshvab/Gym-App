/* OVERHUMAN — which objects of the "fun fact" share card have their picture
   in public/img/things/, and its file type. WRITTEN BY scripts/things-import.js
   — do not edit by hand: the script checks each picture (its name is an object
   of SHARE_THINGS, square, at least 512 px, transparent around the object) and
   test/share-things.test.js fails when this list and the folder disagree.

   An object not listed is never offered (domain/share-things.js shareFits), so
   with this list empty the card has no fun fact to tell and is not offered. */
const THINGS_ART={
  barbell:'webp',
  plate:'webp',
  labrador:'webp',
  gorilla:'webp',
  grizzly:'webp',
  lion:'webp',
  moose:'webp',
  piano:'webp',
  camel:'webp',
  polarbear:'webp',
  cow:'webp',
  helicopter:'webp',
  cessna:'webp',
  curiosity:'webp',
  libertybell:'webp',
  horse:'webp',
  giraffe:'webp',
  hippo:'webp',
  car:'webp',
  shark:'webp',
  rhino:'webp',
  elephant:'webp',
  trex:'webp',
  orca:'webp',
  hubble:'webp',
  bus:'webp',
  humpback:'webp',
  b737:'webp',
  locomotive:'webp',
  bluewhale:'webp',
  b747:'webp',
  liberty:'webp',
  a380:'webp',
  iss:'webp',
  mriya:'webp',
  shuttle:'webp',
  saturnv:'webp',
  eiffel:'webp',
  pisa:'webp',
  titanic:'webp',
  carrier:'webp'
};
