#!/usr/bin/env bash
# Rebuilds public/sounds/wego.m4a, the app's own "We go gym!" reminder sound
# (docs/sounds.md). Everything is made here: the voice by Flite through
# FFmpeg's flite filter (Flite: BSD-style licence, CMU), the beat by FFmpeg's
# own signal sources. No sample, no recording, nobody else's audio.
set -euo pipefail
OUT=${1:-public/sounds/wego.m4a}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ff(){ ffmpeg -hide_banner -loglevel error -y "$@"; }
ff -f lavfi -i "flite=text='We go gym!':voice=rms" "$T/v.wav"
ff -i "$T/v.wav" -af "asetrate=16000*0.93,aresample=44100,atempo=1.12,acompressor=threshold=-20dB:ratio=6:attack=5:release=60,volume=2,aecho=0.6:0.35:55:0.2" "$T/voice.wav"
ff -f lavfi -i "aevalsrc='0.9*exp(-7*t)*sin(2*PI*(48*t+6*(1-exp(-25*t))))':s=44100:d=0.4" "$T/kick.wav"
ff -f lavfi -i "anoisesrc=d=0.18:c=white:a=0.6:r=44100" -af "highpass=f=1200,lowpass=f=6000,afade=t=out:st=0:d=0.18" "$T/clap.wav"
ff -i "$T/kick.wav" -i "$T/clap.wav" -i "$T/voice.wav" -filter_complex "\
[0]volume=0.45,asplit=6[k1][k2][k3][k4][k5][k6];[1]volume=0.5,asplit=3[c1][c2][c3];\
[k1]adelay=0|0[a1];[k2]adelay=430|430[a2];[k3]adelay=860|860[a3];[k4]adelay=1290|1290[a4];[k5]adelay=1720|1720[a5];[k6]adelay=2150|2150[a6];\
[c1]adelay=430|430[b1];[c2]adelay=1290|1290[b2];[c3]adelay=2150|2150[b3];\
[2]loudnorm=I=-12:TP=-1.5,adelay=480|480[v];\
[a1][a2][a3][a4][a5][a6][b1][b2][b3][v]amix=inputs=10:normalize=0,alimiter=limit=0.9,afade=t=out:st=2.5:d=0.3,atrim=0:2.8" -ac 1 -ar 44100 "$T/mix.wav"
ff -i "$T/mix.wav" -c:a aac -b:a 64k "$OUT"
echo "wrote $OUT"
