#!/bin/bash
# The app on an iPhone simulator: it opens, and after its web storage is emptied everything is back.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p out
ID=$(node -p "require('../capacitor.config.json').appId"); DEV="iPhone 17"
APP=$(find ../ios/App/build/Build/Products -maxdepth 2 -name '*.app' | head -1)
xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 || true
xcrun simctl ui "$DEV" appearance dark
xcrun simctl install "$DEV" "$APP"
xcrun simctl launch "$DEV" "$ID"; sleep 1; xcrun simctl io "$DEV" screenshot out/1-splash.png
sleep 20; xcrun simctl io "$DEV" screenshot out/2-first-start.png
DATA=$(xcrun simctl get_app_container "$DEV" "$ID" data)
xcrun simctl terminate "$DEV" "$ID"
copies() { find "$DATA/Library" -name 'state-[ab].json'; }
find "$DATA/Library" -maxdepth 3 | sed "s#$DATA/##" | head -40
IFS=$'\n'; node check-copy.js plant $(copies)
[ -d "$DATA/Library/WebKit" ] || { echo 'no web storage to empty: the check would prove nothing'; exit 1; }
rm -rf "$DATA/Library/WebKit"
xcrun simctl launch "$DEV" "$ID"; sleep 20; xcrun simctl io "$DEV" screenshot out/3-storage-emptied.png
node check-copy.js mark $(copies)
xcrun simctl ui "$DEV" appearance light; xcrun simctl terminate "$DEV" "$ID"
xcrun simctl launch --console-pty "$DEV" "$ID" > out/console.txt 2>&1 & sleep 25
xcrun simctl io "$DEV" screenshot out/4-light-system.png
xcrun simctl listapps "$DEV" | plutil -convert json -o - - | node -e 'const a=JSON.parse(require("fs").readFileSync(0))[process.argv[1]];console.log("name:",a.CFBundleDisplayName,"version:",a.CFBundleVersion);if(a.CFBundleDisplayName!=="OVERHUMAN")process.exit(1)' "$ID"
# A busy machine opens the app tens of seconds later than a quiet one: wait for the answer itself, up to two minutes.
STATE='"state" ?: ?"(ok|ask|denied|unsupported)"'
for _ in $(seq 60); do grep -qaE "$STATE" out/console.txt && break; sleep 2; done
# The page reached our own plugin for the watch and it answered (Watch/WatchPlugin.swift). A simulator has no watch to show anything on.
grep -a 'WatchWorkouts' out/console.txt || { echo 'the page did not reach the watch plugin'; head -c 6000 out/console.txt; exit 1; }
grep -aE "$STATE" out/console.txt || { echo 'the watch plugin did not answer'; head -c 6000 out/console.txt; exit 1; }
