# 🎥 Technique videos — handoff (13 Dec 2026, late evening)

Ivan's decision (11 Dec, 23:00): every exercise gets a YouTube technique video of a person doing exactly that movement; silent or English only. Coordinator 13 Dec 19:02: exercises are top priority, videos continue.

## In main
| Hash | What |
|---|---|
| `e8983db` | Batch 1: 159/639 (RP 126, PureGym 32, Jeff Nippard RDL chapter), player, CSP frame-src, privacy |
| `708002b` | A playing video survives the background redraw (`exVideoHolds()` holds renderBg) |
| `f7f4a8b` | Batch 2: +47 PureGym → 206/639, 4 more refusals |
| `d8c8e2d` | Ivan 13 Dec: "If there is a video, the photo is not needed." A movement with a video shows the video only; photo frames stay for movements without one. After the tap the video's own first frame (i.ytimg.com, img-src, privacy line en/uk) sits under the player in the same grid cell. `test/exercise-card.test.js` also guards that the end of the card stands above the workout bar and the tab bar |

About the "text under the bars" report: at the end of the page the last line was already above both bars, measured in the old design and the beta, on SE and 13, with and without a workout (a 54 px gap). Mid-scroll, text passes under the translucent bars, as on every screen. The new test now guards the end of the page.

## Held back for the duplicate merges
Cossack Squat (possible pair: Lateral Squat), clip `51slmzoEVt8`. Single Arm Landmine Press (possible pair: Landmine Press), clip `TY_zsi0kOyI`. Both were matched by eye. Add them under the kept id once the range tickets land (`domain/exercise-merge.js` EX_MERGED).

## Files
- `public/js/domain/exercise-videos.js`: EXVID, EXVID_CHANNELS, EXVID_NONE, exVideo, exVideoChannel, exVideoUrl.
- `public/js/ui/exercise-video.js`: exVideoHTML, exVideoPlay (poster + player), exVideoHolds.
- `public/js/data/strings/exvid.js`.
- Tests: `test/exercise-videos.test.js` (FLOOR = 206; it only rises) and `test/exercise-card.test.js`.
- Hook lines elsewhere:
  - `screen-exercise.js`: vid/fr, the video in place of the frames;
  - `app.js`: one condition in renderBg;
  - `index.html`: the scripts and the `.exvid*` CSS;
  - CSP frame-src (youtube-nocookie) and img-src (i.ytimg.com) in `worker/headers.js`, `public/_headers` and `SECURITY.md`;
  - `docs-match-code` host table.

## Refused (EXVID_NONE, with the reason)
- Batch 1: Cable Lateral Raise, Standing / Seated Calf Raise, Single Arm Cable Curl, Overhead Dumbbell Extension, Bodyweight Split Squat, Reverse Curl (barbell), Cable Kickback (triceps), Neck Curl/Extension.
- Batch 2: Z Press (dumbbell clip), Plate Pinch (one plate), Pallof Press (band), Sumo Squat (barbell clip).

## Next (batch 3): needs a source decision from the coordinator
- The RP muscle playlists and PureGym's playlist are used up for catalogue matches. 433 movements remain, mostly niche, band, suspension, neck, Olympic and machine variants.
- Proposed sources:
  - **Nuffield Health**, a UK health provider with a short how-to library;
  - **Max Euceda**'s "2 Minute Tutorial" series;
  - **Jeff Nippard** Technique Tuesday chapters (`PLp4G6oBUcv8yGQifkb4p_ZOoACPnYslx9`);
  - RP's long "How To" videos, with start/end chapters.

  A new channel = a line in `EXVID_CHANNELS` and in the test's channel list.
- Ranked movements still missing: Feet Elevated Inverted Row, Reverse Nordic Curl, Sissy Squat, Dumbbell Calf Raise, Seated Rear Delt Fly, Dumbbell RDL, Trap Bar Shrug, Ring Push Up, Bodyweight Triceps Extension, Smith/Machine Shrug, Iso-Lateral Row/Pulldown, Weighted Back Extension, Barbell Reverse Wrist Curl, Weighted Pull Up, Dead Hang, Decline Crunch, Bayesian Curl, External Rotation, Rotary Torso Machine, Landmine Row.
- Method:
  1. Claude in Chrome on youtube.com: read the playlist JSON (`lockupViewModel`).
  2. Check every clip with oEmbed, in batches of 8–10.
  3. Build a thumbnail grid (i.ytimg 1/2/3.jpg) and compare it with the catalogue's description.
  4. Check candidates against `test/catalog-dupes.baseline.json` pairs before adding them.

  The workspace shell cannot reach YouTube.
- Shipping: from a real clone, not a git worktree (`.git/ship-green` fails there). One ship.sh per clone at a time.
