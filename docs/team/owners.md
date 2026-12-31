# Owners — one owner per file (machine-readable)

Ivan, 14 Dec (`docs/team/decisions` fewer conflicts, rule 1): two chats never edit the same file in the same hour. Every file has one owning zone. To touch a file of another zone, ask its owner or the coordinator first.

This file is read by `scripts/owners.js`:
- `scripts/ship.sh` names the zones a ticket touches. Set your zone once per checkout: `git config overhuman.zone <zone>`, or `SHIP_ZONE=<zone>`. If the ticket touches a file of another zone, it warns. A warning, not a stop: the edit may be agreed.
- `test/owners.test.js` checks that every file in `public/`, `worker/` and `scripts/` has exactly one owner. Two patterns of different zones that fit a file equally well are a red test.

How a file finds its owner: the pattern that fits it most specifically wins. Specific means more literal characters. So `public/js/ui/screen-food.js` beats `public/js/ui/screen-*.js`, which beats `public/js/**`.

Two special zones:
- `any`: anyone may edit, no warning (tests, docs, fixtures).
- `shared`: hot files every zone edits, one ticket at a time. `ship.sh` says so whenever a ticket touches one. They are being split by zone (fewer-conflicts rule 4); a split file leaves this list.

Zones (`areas.md` has the prose):

| zone | who |
|---|---|
| tech | 🛡 Tech Lead — architecture, server, sync, CI, the push queue |
| design | 🎨 Design Lead — kit and layout |
| sport | 🎨A Sport screens |
| health | 🎨B Health and More screens |
| onboard | 🎨C Onboarding |
| foodui | 🎨D Food and Body screens |
| interface | 🧩 Interface and state — whatever has no other owner |
| training | 🏋 Training and catalogue |
| import | ⌚ Import (Garmin, Hevy, PDF programs) |
| nutrition | 💊 Nutrition, phases, supplements |
| food | 🍽 Food base |
| endurance | 🚴 Endurance |
| brains | 🧠 Brains (self-learning, MEV/MRV) |
| languages | 🌐 Languages |
| ai | 🤖 AI in the app |
| body | 📸 Body, photos, friends |
| cycle | 🌸 Cycle tracking |
| notify | 🔔 Notifications |
| site | 🪧 Site — the public pages (`docs/site/`). It owns the look and navigation of privacy.html and terms.html; their wording changes only after Ivan's yes |

```owners
# zone      pattern
any         test/**
any         docs/**
any         *.md
any         .github/**
any         .claude/**
shared      public/index.html
shared      public/js/data/strings/**
shared      public/js/data/i18n.js
shared      public/js/domain/catalog.js
shared      public/js/data/ex-images.js
shared      public/js/domain/garmin-ex.js
shared      test/cyrillic-literals.baseline.json
shared      test/dict-keys.baseline.json
shared      test/layout-lint.baseline.json
shared      test/a11y-lint.baseline.json
shared      test/ui-inventory.baseline.json
shared      test/ui-inventory.map.json
shared      test/science-sources.baseline.json

tech        worker/**
tech        scripts/**
tech        native/**
tech        schema.sql
tech        wrangler.toml
tech        package.json
tech        package-lock.json
tech        .gitattributes
tech        .gitignore
tech        public/sw.js
tech        public/js/core/**
tech        public/js/data/api.js
tech        public/js/data/sync.js
tech        public/js/data/pulse.js
tech        public/js/data/consent.js
tech        public/js/data/research.js
tech        public/js/ui/screen-consent.js
tech        public/js/ui/safety.js
tech        public/js/ui/screen-erase.js
tech        public/js/ui/screen-wipe.js
tech        public/js/data/wipe.js
tech        public/js/domain/wipe.js
tech        public/js/ui/screen-own-api.js
tech        public/js/vendor/**
tech        SECURITY.md
tech        ARCHITECTURE.md
tech        SETUP.md

interface   public/**
interface   public/js/**
interface   public/js/app.js
interface   public/js/ui/shell.js
interface   public/js/ui/form-draft.js
interface   public/js/ui/account.js
interface   public/js/ui/screen-profile.js
interface   public/js/ui/text-size.js
interface   public/js/ui/screen-day.js
interface   public/js/ui/pulse-ui.js
interface   public/js/core/view.js
interface   public/js/core/last-seen.js
interface   public/js/core/drafts.js

design      public/js/ui/kit.js
design      public/js/ui/tabs.js
design      public/js/ui/icons.js
design      public/js/ui/transition.js
design      public/js/ui/nav.js
design      public/js/ui/picker.js
design      public/js/ui/wheel.js
design      public/js/ui/swipe-row.js
design      public/js/ui/drag-sort.js
design      public/js/ui/charts.js

sport       public/js/ui/screen-sport.js
sport       public/js/ui/screen-store.js
sport       public/js/data/strings/store.js
sport       public/js/ui/screen-cal.js
sport       public/js/ui/screen-gear.js
sport       public/js/ui/cal-views.js
sport       public/js/ui/screen-form.js
sport       public/js/ui/screen-zones.js
sport       public/js/ui/screen-curve.js
sport       public/js/ui/screen-act.js
sport       public/js/ui/ride-chart.js
sport       public/js/ui/screen-build.js
sport       public/js/ui/workout-send.js
sport       public/js/ui/screen-activities.js
sport       public/js/ui/volchart.js
sport       public/js/domain/vol-period.js
sport       public/js/ui/sport-hue.js
health      public/js/ui/screen-health.js
health      public/js/ui/screen-connect.js
health      public/js/ui/sleep-fix.js
health      public/js/ui/more-friends.js
health      public/js/ui/screen-bring.js
health      public/js/ui/screen-partner.js
health      public/js/ui/screen-forwork.js
health      public/js/data/partner-terms.js
health      public/js/data/partner-tips.js
onboard     public/js/ui/screen-onboard*.js
onboard     public/js/ui/screen-wizard.js
onboard     public/js/domain/onboard-flow.js
foodui      public/js/ui/screen-food.js
foodui      public/js/ui/screen-say.js
foodui      public/js/data/food-say.js
foodui      public/js/domain/food-say.js
foodui      public/js/domain/food-state.js
foodui      public/js/domain/voice.js
foodui      public/js/ui/voice-mic.js
foodui      public/js/ui/screen-voice.js
foodui      public/js/worklet/mic.js
foodui      worker/meal.js
foodui      worker/voice.js
foodui      public/js/ui/screen-food-an.js
foodui      public/js/ui/screen-recipes.js
foodui      public/js/ui/basic-foods.js
foodui      public/js/data/basic-art.js
foodui      public/js/ui/screen-meals.js
foodui      public/js/ui/screen-water.js
foodui      public/js/domain/checkin.js
foodui      public/js/ui/screen-body.js
foodui      public/js/ui/screen-bphoto.js

training    public/js/domain/exercise-*.js
training    public/js/domain/training.js
training    public/js/domain/meso.js
training    public/js/domain/session*.js
training    public/js/domain/plan-*.js
training    public/js/domain/program-share.js
training    public/js/data/program-take.js
training    public/js/ui/program-send.js
training    worker/shares.js
training    public/js/domain/programs.js
training    public/js/domain/swap.js
training    public/js/domain/warmup.js
training    public/js/domain/week-*.js
training    public/js/domain/stations.js
training    public/js/domain/gyms.js
training    public/js/domain/own-room.js
training    public/js/domain/gym-spot.js
training    public/js/core/gym-place.js
sport       public/js/core/gear-keep.js
training    public/js/ui/screen-gyms.js
training    public/js/domain/draft.js
training    public/js/domain/deload*.js
training    public/js/domain/stimulus.js
training    public/js/domain/muscle*.js
training    public/js/domain/records.js
training    public/js/domain/set-spec.js
training    public/js/domain/plates.js
training    public/js/domain/ex-progress.js
training    public/js/domain/strength.js
training    public/js/domain/strength-rel.js
training    public/js/ui/screen-strength.js
training    public/js/ui/screen-train.js
training    public/js/ui/desk-log.js
interface   public/js/ui/desk-pages.js
training    public/js/ui/screen-finish.js
training    public/js/ui/screen-meso.js
training    public/js/ui/screen-plans.js
training    public/js/ui/screen-exercise.js
training    public/js/ui/screen-swap.js
training    public/js/ui/screen-hurt.js
training    public/js/ui/screen-doctor.js
training    public/js/domain/doctor.js
training    public/js/domain/avoid.js
training    public/js/domain/ill.js
training    public/js/ui/ill-card.js
training    public/js/ui/screen-draft.js
training    public/js/ui/plan-*.js
training    public/js/ui/workout-bar.js
training    public/js/ui/exercise-video.js

import      public/js/domain/garmin*.js
import      public/js/domain/watch-workout.js
import      public/js/domain/fit.js
import      public/js/domain/import*.js
import      public/js/domain/export-tables.js
import      public/js/ui/export-tables.js
import      public/js/domain/program-text.js
import      public/js/domain/program-format.js
import      public/js/domain/ocr-columns.js
import      public/js/data/garmin*.js
import      public/js/data/links.js
import      public/js/data/hevy.js
import      public/js/data/import*.js
import      public/js/data/program-import.js
import      public/js/data/workout-import.js
import      public/js/data/ex-match.js
import      public/js/data/new-exercise.js
import      public/js/data/zip.js
import      public/js/ui/screen-garmin.js
import      public/js/ui/screen-links.js
import      public/js/ui/screen-import.js
import      public/js/ui/import-rides.js
import      public/js/domain/act-merge.js
import      public/js/domain/import-summary.js
import      public/js/domain/ride-trace.js
import      public/js/data/ride-traces.js
import      public/js/ui/screen-progimport.js
import      public/js/ui/garmin-*.js
import      public/js/ui/watch-send.js
import      public/js/scan-worker.js
import      worker/garmin.js
import      worker/garmin-plan.js
import      native/ios/App/App/Watch/*
import      native/ios/watch-check/*
import      worker/links.js
import      worker/import-ai.js

nutrition   public/js/domain/nutrition.js
nutrition   public/js/domain/diet.js
nutrition   public/js/domain/energy.js
nutrition   public/js/domain/fuel.js
nutrition   public/js/domain/meal-windows.js
nutrition   public/js/domain/supplements.js
nutrition   public/js/domain/supp-safety.js
nutrition   public/js/domain/water.js
nutrition   public/js/domain/year-plan.js
nutrition   public/js/ui/screen-year.js
nutrition   public/js/domain/nutrients.js
nutrition   public/js/domain/day-fill.js
nutrition   public/js/ui/day-fill.js
nutrition   public/js/ui/screen-supps.js
nutrition   public/js/ui/screen-strategy.js
nutrition   worker/supp-lookup.js

food        public/js/domain/food*.js
food        public/js/data/foods.js
food        public/js/data/foods-more.js
food        public/js/data/recipes.js
food        public/js/domain/recipe-rules.js
food        public/js/data/food-icons.js

endurance   public/js/domain/train-load.js
endurance   public/js/domain/thresholds.js
endurance   public/js/domain/endur-records.js
endurance   public/js/domain/workout-build.js
endurance   public/js/domain/workout-verdict.js
endurance   public/js/domain/workout-file.js
endurance   public/js/domain/workout-read.js
endurance   public/js/domain/ble*.js
endurance   public/js/domain/calendar.js
endurance   public/js/domain/prep.js
endurance   public/js/domain/start-plan.js
endurance   public/js/domain/bike-plan.js
endurance   public/js/ui/bike-plan.js
endurance   public/js/domain/bike-free.js
endurance   public/js/ui/bike-free.js
endurance   public/js/domain/bike-day.js
endurance   public/js/ui/bike-day.js
endurance   public/js/domain/start-own.js
endurance   public/js/domain/start-more.js
endurance   public/js/domain/swim-sets.js
endurance   public/js/domain/swim-free.js
endurance   public/js/domain/swim-day.js
endurance   public/js/ui/swim-free.js
endurance   public/js/ui/swim-day.js
endurance   public/js/ui/screen-more.js
endurance   public/js/domain/start-adapt.js
endurance   public/js/ui/screen-start.js
endurance   public/js/ui/screen-start-set.js
endurance   public/js/ui/screen-season.js
endurance   public/js/domain/season.js
endurance   public/js/domain/race-pace.js
endurance   public/js/ui/screen-race-pace.js
endurance   public/js/domain/race-time.js
endurance   public/js/ui/screen-race-time.js
endurance   public/js/ui/sport-day-card.js
endurance   public/js/ui/weather.js
endurance   public/js/domain/weather.js
endurance   public/js/core/weather-place.js
endurance   worker/weather.js
endurance   public/js/domain/gear.js
endurance   public/js/domain/endur-stats.js
endurance   public/js/domain/cardio-rest.js
endurance   public/js/domain/sport-map.js
endurance   public/js/domain/summits.js
endurance   public/js/domain/routes.js
endurance   public/js/domain/explored.js
endurance   public/js/ui/route-map.js
endurance   public/js/ui/map-*.js
endurance   public/js/ui/ride-live.js
endurance   public/js/data/strings/rlive.js
endurance   public/js/ui/screen-routes.js
endurance   public/js/ui/screen-explored.js
endurance   public/js/data/map-store.js
endurance   public/js/data/place-source.js
endurance   public/js/data/strings/map.js
endurance   public/js/data/strings/trails.js
endurance   public/js/data/strings/explored.js
endurance   public/js/vendor/maplibre-6.23.1/**
endurance   public/js/vendor/pmtiles-4.5.0.js
endurance   worker/map.js
endurance   scripts/maps/**
endurance   public/js/domain/activities.js
endurance   public/js/domain/cardio.js
endurance   public/js/domain/cardio-display.js
endurance   public/js/ui/cardio.js
endurance   public/js/domain/step-play.js
endurance   public/js/domain/swim-play.js
endurance   public/js/ui/swim-play.js
endurance   public/js/data/strings/swplay.js
endurance   public/js/domain/play-fields.js
endurance   public/js/domain/gps-live.js
endurance   public/js/domain/route-link.js
endurance   public/js/ui/step-play.js
endurance   public/js/domain/trainer.js
endurance   public/js/data/trainer.js
endurance   public/js/ui/trainer.js
endurance   public/js/ui/play-tiles.js
endurance   public/js/data/gps.js
endurance   public/js/data/strings/ptile.js
endurance   native/phone-ble.js

brains      public/js/domain/learn*.js
brains      public/js/domain/muscle-rest.js
brains      public/js/domain/recovery.js
brains      public/js/domain/soreness.js
brains      public/js/domain/load.js
brains      public/js/domain/day-ready.js
brains      public/js/domain/explain.js
brains      public/js/ui/screen-learn.js
brains      public/js/ui/sore-checkin.js
brains      public/js/ui/ready-hint.js
brains      public/js/domain/one-week.js
brains      public/js/ui/week-ask.js
brains      public/js/data/strings/wko.js
brains      test/one-week.test.js

languages   public/js/core/lang.js
languages   scripts/cyr-scan.js
languages   scripts/cyr-migrate.js

ai          public/js/data/ai-coach.js
ai          public/js/data/ai-limit.js
ai          public/js/data/claude-changes.js
ai          public/js/ui/screen-claude.js
ai          public/js/ui/screen-weekly.js
ai          public/js/ui/screen-recap.js
ai          public/js/ui/screen-recap-year.js
ai          public/js/domain/recap.js
ai          public/js/domain/recap-year.js
ai          public/js/ui/screen-periods.js
ai          public/js/ui/progress-strip.js
ai          public/js/domain/compare-periods.js
ai          public/js/ui/screen-periods-set.js
ai          public/js/domain/compare-sets.js
ai          public/js/domain/coach.js
ai          public/js/domain/weekly.js
ai          worker/ai-coach.js
ai          worker/body-ai.js
ai          worker/ai-fault.js
ai          worker/ai-think.js
ai          worker/mcp.js
ai          worker/mcp-write.js

body        public/js/domain/bodyfat.js
body        public/js/domain/photofat.js
body        public/js/domain/body-map.js
body        public/js/domain/moderation.js
tech        public/js/domain/copy-list.js
body        public/js/data/photos.js
body        public/js/data/avatars.js
body        public/js/data/body-*.js
body        public/js/ui/screen-bfai.js
body        public/js/ui/screen-checkin.js
body        public/js/ui/screen-week-an.js
body        public/js/ui/screen-crew.js
body        public/js/ui/crew-look.js
body        public/js/ui/profile-view.js
body        public/js/ui/screen-profvis.js
body        public/js/domain/profile-vis.js
body        public/js/data/profile-push.js
body        worker/profile.js
body        public/js/ui/screen-compete.js
body        public/js/domain/compete.js
body        worker/compete.js
body        public/js/ui/share-card.js
body        public/js/ui/share-sports.js
body        public/js/ui/share-art.js
body        public/js/domain/share-things.js
body        public/img/things/**
body        public/img/body/**
body        public/img/chatbg/**
body        scripts/chat-backgrounds.py
body        scripts/chat-pattern.js
body        public/js/ui/body-figure.js
body        scripts/things-import.js
body        public/js/ui/camera.js
body        worker/avatar.js
body        worker/safety.js
body        worker/invite.js
body        worker/moderation.js
body        public/js/domain/photo-nsfw.js
body        public/js/nsfw-worker.js

cycle       public/js/domain/cycle.js
cycle       public/js/data/cycle-*.js
cycle       public/js/ui/screen-cycle.js

notify      worker/push.js

site        public/about.html
site        public/claude.html
site        public/privacy.html
site        public/terms.html
site        public/strength.html
site        public/endurance.html
site        public/food.html
site        public/recovery.html
site        public/connections.html
site        public/support.html
site        public/delete-account.html
site        public/404.html
site        public/robots.txt
site        public/sitemap.xml
site        public/uk/**
site        public/en/**
site        public/no/**
site        public/site/**
site        public/img/about/**
site        scripts/site-*.js
```
