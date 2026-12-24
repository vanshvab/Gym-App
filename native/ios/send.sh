#!/usr/bin/env bash
# Signs an archive with a certificate Apple keeps (nothing to store here) and sends it to TestFlight, for the account's
# own testers only: such a build cannot be put on the App Store by mistake. Used by .github/workflows/testflight.yml.
#   TEAM= KEY_ID= ISSUER= KEY= native/ios/send.sh <.xcarchive>
set -euo pipefail
dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT; umask 077
printf '%s\n' "$KEY" > "$dir/key.p8"
cat > "$dir/options.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$TEAM</string>
<key>testFlightInternalTestingOnly</key><true/>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
P
if ! xcodebuild -exportArchive -archivePath "$1" -exportPath "$dir/out" -exportOptionsPlist "$dir/options.plist" \
  -allowProvisioningUpdates -authenticationKeyPath "$dir/key.p8" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER" > "$dir/log" 2>&1; then
  grep -iE 'error|ITMS-' "$dir/log" | sed -E "s/$TEAM/TEAM/g; s/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/ADDRESS/g; s/(Apple [A-Za-z]+): [^(\"]+/\1: NAME /g" | sort -u | head -20 || true
  echo "::error::Apple did not take the build; the reasons are above"; exit 1
fi
echo "Sent. App Store Connect works on it for a while, then it shows in TestFlight."
