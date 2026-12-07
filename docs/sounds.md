# Sounds

The app's sounds are its own. Nothing is sampled, recorded or downloaded from anyone else.

| Sound | Where it comes from | Licence |
|---|---|---|
| Beep, Bell, Gong, the rest countdown | Synthesised in the browser with Web Audio at the moment they play (`ui/sounds.js` `SND_SYNTH`, `ui/screen-train.js` `restBeep`) — sine tones with an envelope; no file | The app's own code |
| "We go gym!" (`public/sounds/wego.m4a`, 2.8 s) | Made by `scripts/make-wego-sound.sh`: the phrase spoken by **Flite** (Carnegie Mellon University's speech synthesiser, voice `rms`) through FFmpeg's `flite` filter, pitched and compressed; the beat (kick, clap) from FFmpeg's own signal sources | Flite: BSD-style licence (free use, including commercial; the generated audio is ours). FFmpeg is used as a tool only. |
| "Your own file" | Chosen by the lifter on the phone; kept only there, in IndexedDB (`overhuman-sounds`), never uploaded | The lifter's |

A meme clip Ivan likes ("we go gym", Zedge) is **not** in the repository: there is no licence for it. He can set it
for himself through "Your own file".

What iOS allows: a push notification's sound is the system's and a web app cannot change it. These sounds play while
the app is open, or once it is opened from the reminder; iOS lets a page make sound only after a tap in it, so the
reminder's sound waits for the first tap when none has come yet. The audio session is asked to mix
(`navigator.audioSession.type = 'ambient'`), so music keeps playing — and it follows the ring/silent switch.
