#!/usr/bin/env bash
# The release build for a real iPhone, not signed yet: native.yml makes it on every change of the shell, testflight.yml
# signs that same thing. Signing waits for the export, because an automatic signature at this step wants a registered
# iPhone in the account. When the app gets its first entitlement (Sign in with Apple), it has to be signed in here:
# an unsigned archive carries none.
#   native/ios/archive.sh <build number> <where the .xcarchive goes>
set -euo pipefail
cd "$(dirname "$0")/App"
[[ "$1" =~ ^[0-9]+(\.[0-9]+)?$ ]] || { echo "a build number is digits, got '$1'"; exit 1; }
xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$2" CURRENT_PROJECT_VERSION="$1" CODE_SIGNING_ALLOWED=NO -quiet archive
app="$2/Products/Applications/App.app"
[ -f "$app/PrivacyInfo.xcprivacy" ] || { echo "no privacy manifest in the app"; exit 1; }
[ -f "$app/public/index.html" ] || { echo "no pages in the app"; exit 1; }
[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$app/Info.plist")" = "$1" ] || { echo "the build number did not reach the app"; exit 1; }
# A new entitlement must not be lost in silence.
if find App -name '*.entitlements' | grep -q .; then echo "the app has entitlements now: sign the archive too (see the top of this file)"; exit 1; fi
echo "archived: $(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Info.plist") ($1)"
