/* OVERHUMAN — which objects of the "fun fact" share card have their picture
   in public/img/things/, and its file type. WRITTEN BY scripts/things-import.js
   — do not edit by hand: the script checks each picture (its name is an object
   of SHARE_THINGS, square, at least 512 px, transparent around the object) and
   test/share-things.test.js fails when this list and the folder disagree.

   An object not listed is never offered (domain/share-things.js shareFits), so
   with this list empty the card has no fun fact to tell and is not offered. */
const THINGS_ART={};
