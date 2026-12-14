# Sharing: share images + link previews (Ivan, 14 Dec 11:19, by voice; scope widened 11:20)

Every moment a person shares something from OVERHUMAN or invites someone gets (1) a share image and (2) a rich link preview in Telegram, WhatsApp, iMessage, Instagram, Facebook, X, LinkedIn, Slack, Discord.

Owner: 🎨F (invite + share profile is its area), after its invite P0 (#80) lands.

## Step 0 — inventory
List every share/invite point, existing and planned, e.g.: finished workout, PR / real best, weekly summary, progress / transformation, mesocycle completed, streak, invite / add friend, share profile, group chat invite. For each: what is shared, who sees it, what data it may contain.

## Step 1 — variants, no code in main (Ivan picks first)
3–4 clearly different, trendy, high-quality visual directions, each applied across all share points:
- share image: story 1080×1920 and post 1080×1080 where it makes sense;
- link preview: 1200×630 (+1:1 crop), shown as it looks inside a Telegram chat and an iMessage bubble;
- dark and light; copy en first, uk translation; short, Apple/Hevy tone.
Directions to cover at least: A brand-first; B personal (public avatar + "@handle invites you to train together"); C proof card (real numbers only with explicit opt-in); D designer's best trend pick, justified in one line.
No stock photos of people, no real public figures, nothing copied from competitors.

## Step 2 — after Ivan's pick
- Static Open Graph + Twitter card tags for the home page (og:title, og:description, og:image 1200×630, og:url, twitter:card=summary_large_image, theme-color).
- Invite / profile / result links: the Worker answers crawlers (TelegramBot, WhatsApp, facebookexternalhit, Twitterbot, Slackbot, Discordbot, LinkedInBot, iMessage) with tags and a generated image; people still get the app. Edge-cached; handle validated; unknown → brand card, never an error page. Both Cloudflare environments.
- Share images rendered on the device (Web Share API with files; download fallback).
- Privacy: only what the person made public or opted into for that share; never weight, body or health data.
- Tests: tag presence and sizes, crawler vs browser response, unknown/invalid handle, opt-in respected, real fetch of the live URL after deploy, previews checked in Telegram and iMessage on a real phone.
