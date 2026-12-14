# Decision: technique videos stay free for everyone (Ivan, 13 Dec 2026, 23:17)

Ivan: "Це ок. Про буде йти на якісь смарт фічі."

The YouTube API Services Developer Policies forbid charging users to watch content in an embedded YouTube player (III.F.3.a) and trading video views for a fee (III.F.3.c). So:

1. **Technique videos are never behind a paywall.** They are shown to everyone in the free app. Pro (paid) is for the smart features, never for access to embedded videos.
2. No ads or sponsorships placed on or inside the videos (III.G.1.c). The YouTube player is not modified or covered (Required Minimum Functionality).
3. No downloading, caching or offline copies (III.E.1). Only the official embedded player (youtube-nocookie.com), loaded after a tap.
4. A new source channel is checked for "Made for Kids" status before it is added (III.E.4.j).
5. Open item: a periodic check (oEmbed) of all video ids, so a removed or no-longer-embeddable video is hidden rather than showing a broken player.

Applies to: business plan (Pro scope), `public/js/domain/exercise-videos.js`, `public/js/ui/exercise-video.js`. Before a commercial launch a lawyer should review the YouTube terms together with the business plan.
