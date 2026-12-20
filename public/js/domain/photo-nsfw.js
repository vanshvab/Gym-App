/* OVERHUMAN — the phone's 18+ decision on a photo about to be shared.

   data/body-photocheck.js runs the model (NSFWJS MobileNetV2) and hands this
   file its five scores, which add up to 1: drawing, hentai, neutral, porn,
   sexy. Only a CLEAR case is stopped on the phone: anything less goes on to
   the server, which decides every photo anyway (worker/moderation.js). So a
   miss here costs one server call, and a wrong stop here costs a person
   their photo — the thresholds lean far to letting through.

   'sexy' never blocks. It is where the model puts shirtless men, sports bras,
   swimwear and physique posing — what this app is full of (Ivan: allowed).
   'drawing' and 'neutral' never block.

   How 0.97 was chosen (S131): the model was run in Chrome on all 873 photos of
   free-exercise-db (real people training, many shirtless, Unlicense). Whole
   photo: the highest 'porn' was 0.80, 99 % were under 0.55. Cut to a 256-px
   avatar square the scores climb: highest 0.927 (a man lying face down on a
   mat), 7 photos at 0.9 or more, none at 0.93. So 0.9 would have refused about
   one innocent avatar in 120; 0.97 sits above every one of them with room,
   and the server still sees everything below it. */

/* @source S131 */
const NSFW_BLOCK_PORN=0.97;
/* @source S131 */
const NSFW_BLOCK_HENTAI=0.97;

/* 'block' or 'ok' for the scores of one picture. Anything that is not the
   model's shape is 'ok': the server will look at it. */
function nsfwVerdict(s){
  if(!s||typeof s!=='object')return'ok';
  const porn=+s.porn, hentai=+s.hentai;
  if(!isFinite(porn)||!isFinite(hentai))return'ok';
  return porn>=NSFW_BLOCK_PORN||hentai>=NSFW_BLOCK_HENTAI?'block':'ok';
}
