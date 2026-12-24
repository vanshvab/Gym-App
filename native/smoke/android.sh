#!/bin/bash
# The app on an Android emulator: it opens, Back steps out of it, and after its web storage is emptied everything is back.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p out
ID=$(node -p "require('../capacitor.config.json').appId")
shot() { adb exec-out screencap -p > "out/$1.png"; }
top() { adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' || true; }
copies() { adb shell "run-as $ID find . -name 'state-[ab].json'" | tr -d '\r'; }
pull() { rm -rf copy; mkdir copy; for f in $(copies); do adb exec-out run-as "$ID" cat "$f" > "copy/$(basename "$f")"; done; }
trap 'adb logcat -d > out/logcat.txt || true' EXIT
adb install -r ../android/app/build/outputs/apk/debug/app-debug.apk
adb shell cmd uimode night yes
adb shell am start -W -n "$ID/.MainActivity"; shot 1-splash
sleep 25; shot 2-first-start
top | grep -q "$ID" || { echo "the app is not in front: $(top)"; exit 1; }
adb shell input keyevent KEYCODE_BACK; sleep 3
if top | grep -q "$ID"; then echo "Back on the first page did not step out of the app"; exit 1; fi
sleep 2; adb shell am force-stop "$ID"
pull; node check-copy.js plant copy/*.json
for f in $(copies); do adb push "copy/$(basename "$f")" /data/local/tmp/oh.json >/dev/null; adb shell "cat /data/local/tmp/oh.json | run-as $ID sh -c 'cat > $f'"; done
adb shell "run-as $ID ls -d 'app_webview/Default/Local Storage'"
adb shell "run-as $ID rm -rf app_webview"
adb shell am start -W -n "$ID/.MainActivity"; sleep 25; shot 3-storage-emptied
pull; node check-copy.js mark copy/*.json
