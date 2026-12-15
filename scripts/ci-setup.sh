#!/usr/bin/env bash
# The browser and the system packages of a CI runner, for .github/workflows/ci.yml.
#
#   scripts/ci-setup.sh playwright <cache-hit>   Playwright and the sessions' Chrome for Testing in
#                                                $PLAYWRIGHT_BROWSERS_PATH (fetched unless <cache-hit> is
#                                                "true"), the headless shell's hinting wrapper, NODE_PATH
#   scripts/ci-setup.sh apt-key <dir>            the package list into <dir>/pkgs.txt; prints the cache key
#   scripts/ci-setup.sh apt-fetch <dir>          apt lists refreshed, the packages' .debs kept in <dir>/debs
#                                                and the lists they were resolved from in <dir>/lists.tar
#   scripts/ci-setup.sh apt-install <dir>        those lists and .debs put in place, the packages installed
#                                                (fetched first when they are not there, or were fetched on
#                                                another runner image)
#
# Why the split (15 Dec): every shard fetched all of this itself. The Playwright
# cache never once hit — its path held "..", which actions/cache refuses to save
# ("Relative pathing '.' and '..' is not allowed"), so 60 s of downloads ran on
# every shard of every run — and every shard ran apt-get update and fetched
# 90 MB of .debs again. Now the setup job fetches once and saves both caches;
# the shards restore them and only install.
#
# Every download goes through scripts/ci-fetch.sh (a deadline per attempt, tried
# again on a stall); installing what was fetched never does (a killed dpkg leaves
# a broken system), and installs with --no-download. test/ci-fetch.test.js holds it.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${RUNNER_TEMP:?}" "${PLAYWRIGHT_BROWSERS_PATH:?}" "${PLAYWRIGHT_VERSION:?}" "${CHROME_VERSION:?}"
PW="$RUNNER_TEMP/pw"

deadlines() {
  printf '%s\n' 'Acquire::Retries "3";' 'Acquire::http::Timeout "30";' 'Acquire::https::Timeout "30";' 'DPkg::Lock::Timeout "120";' \
    | sudo tee /etc/apt/apt.conf.d/80ci-deadlines >/dev/null
}

case "${1:-}" in
playwright)
  if [ "${2:-}" != "true" ]; then
    scripts/ci-fetch.sh 3 240 npm install --no-save --no-audit --no-fund --prefix "$PW" "playwright@$PLAYWRIGHT_VERSION"
    scripts/ci-fetch.sh 3 300 "$PW/node_modules/.bin/playwright" install chromium
    # Put the sessions' Chrome for Testing into Playwright's slots (both
    # the full browser and the headless shell), from Google's CfT bucket.
    cft=https://storage.googleapis.com/chrome-for-testing-public/$CHROME_VERSION/linux64
    full=$(cd "$PLAYWRIGHT_BROWSERS_PATH" && ls -d chromium-[0-9]* | head -1); shell=$(cd "$PLAYWRIGHT_BROWSERS_PATH" && ls -d chromium_headless_shell-[0-9]* | head -1)
    for pair in "$full chrome-linux64" "$shell chrome-headless-shell-linux64"; do
      set -- $pair
      scripts/ci-fetch.sh 3 180 curl -fsSL --connect-timeout 20 -o "$RUNNER_TEMP/$2.zip" "$cft/$2.zip"
      rm -rf "$PLAYWRIGHT_BROWSERS_PATH/$1/$2"
      unzip -q "$RUNNER_TEMP/$2.zip" -d "$PLAYWRIGHT_BROWSERS_PATH/$1"
      rm -f "$RUNNER_TEMP/$2.zip"
    done
  fi
  # Headless Chromium hints fonts fully unless told otherwise (crrev.com/536535),
  # which snaps every glyph to whole pixels; the sessions' headless shell lays
  # text out unhinted, at fractional widths (07 Dec · −0.12 kg/week: 235.2 px
  # there, 238 px here). The same wrapper idea as the sessions' image: the
  # real binary, with --font-render-hinting=none in front.
  hs=$(ls -d "$PLAYWRIGHT_BROWSERS_PATH"/chromium_headless_shell-[0-9]*/chrome-headless-shell-linux64)
  if [ ! -f "$hs/chrome-headless-shell.real" ]; then
    mv "$hs/chrome-headless-shell" "$hs/chrome-headless-shell.real"
    printf '#!/bin/sh\nexec "$(dirname "$0")/chrome-headless-shell.real" --font-render-hinting=none "$@"\n' > "$hs/chrome-headless-shell"
    chmod +x "$hs/chrome-headless-shell"
  fi
  "$PLAYWRIGHT_BROWSERS_PATH"/chromium-[0-9]*/chrome-linux64/chrome --version
  [ -z "${GITHUB_ENV:-}" ] || echo "NODE_PATH=$PW/node_modules" >> "$GITHUB_ENV"
  ;;

# The system packages: Chromium's libraries (the list `playwright install-deps`
# would install, read with --dry-run — it runs its own apt with no deadline),
# ffmpeg (test/scan's camera) and the fonts the sessions draw text with. The key
# names the runner image: the .debs fetched are what THAT image lacks.
apt-key)
  dir=$2; mkdir -p "$dir"
  set +e; "$PW/node_modules/.bin/playwright" install-deps --dry-run chromium > "$RUNNER_TEMP/deps.txt" 2>&1; set -e
  cat "$RUNNER_TEMP/deps.txt" >&2
  pkgs=$(sed -n 's/^  \([a-z0-9][a-z0-9.+:-]*\)$/\1/p' "$RUNNER_TEMP/deps.txt" | tr '\n' ' ')
  command -v ffmpeg >/dev/null || pkgs="$pkgs ffmpeg"
  pkgs="$pkgs fonts-inter fonts-noto-color-emoji fonts-dejavu-core fonts-liberation"
  echo "$pkgs" > "$dir/pkgs.txt"
  echo "image ${ImageOS:-none}-${ImageVersion:-none}; packages: $pkgs" >&2
  echo "apt-v2-${ImageOS:-none}-${ImageVersion:-none}-$(sha256sum < "$dir/pkgs.txt" | cut -c1-16)"
  ;;

# The lists are refreshed (a third-party list on the runner image can fail to
# refresh — packages.microsoft.com answered 403 on 11 Dec; Ubuntu's own lists are
# what the packages come from, so a failed refresh is reported, not fatal), then
# only the .debs are fetched and kept beside the list they were fetched for.
apt-fetch)
  dir=$2; pkgs=$(cat "$dir/pkgs.txt"); deadlines
  scripts/ci-fetch.sh 3 150 sudo apt-get update -q || echo "::warning title=apt-get update::some lists failed to refresh; using what is there"
  sudo rm -f /var/cache/apt/archives/*.deb
  scripts/ci-fetch.sh 3 300 sudo apt-get install -y -q --no-install-recommends --download-only $pkgs
  mkdir -p "$dir/debs"; rm -f "$dir"/debs/*.deb
  shopt -s nullglob; debs=(/var/cache/apt/archives/*.deb); shopt -u nullglob
  [ "${#debs[@]}" -eq 0 ] || cp "${debs[@]}" "$dir/debs/"
  # The lists go with them: the image's own lists are older, and apt resolving
  # against those wanted other versions than the ones fetched here (PR #154,
  # first run: "Unable to fetch some archives" under --no-download).
  sudo tar -C /var/lib/apt -cf "$dir/lists.tar" --exclude=lists/partial --exclude=lists/lock lists
  sudo chown "$(id -u):$(id -g)" "$dir/lists.tar"
  echo "${ImageOS:-none}-${ImageVersion:-none}" > "$dir/image.txt"
  echo "${#debs[@]} packages fetched for image $(cat "$dir/image.txt")"
  ;;

# The .debs were fetched for one runner image; a shard on another one (GitHub
# rolls images out gradually) fetches its own rather than install the wrong set.
apt-install)
  dir=$2
  if [ ! -f "$dir/image.txt" ] || [ ! -f "$dir/lists.tar" ] || [ "$(cat "$dir/image.txt")" != "${ImageOS:-none}-${ImageVersion:-none}" ]; then
    echo "::notice title=System packages::no .debs fetched for this runner image; fetching them here"
    [ -f "$dir/pkgs.txt" ] || "$0" apt-key "$dir" >/dev/null
    "$0" apt-fetch "$dir"
  fi
  deadlines
  # The runner is thrown away after the job: dpkg need not sync every file.
  echo 'DPkg::Options { "--force-unsafe-io"; };' | sudo tee /etc/apt/apt.conf.d/81ci-unsafe-io >/dev/null
  # apt sees what the job setup saw: its lists, and the .debs where it keeps
  # what it fetched; it installs by name, exactly as fetched, and downloads nothing.
  sudo tar -C /var/lib/apt -xf "$dir/lists.tar"
  shopt -s nullglob; debs=("$dir"/debs/*.deb); shopt -u nullglob
  [ "${#debs[@]}" -eq 0 ] || sudo cp "${debs[@]}" /var/cache/apt/archives/
  pkgs=$(cat "$dir/pkgs.txt"); echo "${#debs[@]} .debs for: $pkgs"
  sudo apt-get install -y -q --no-install-recommends --no-download $pkgs
  command -v ffmpeg
  ;;

*) echo "usage: ci-setup.sh playwright <cache-hit> | apt-key <dir> | apt-fetch <dir> | apt-install <dir>" >&2; exit 2 ;;
esac
