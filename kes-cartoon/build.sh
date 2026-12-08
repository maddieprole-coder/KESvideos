#!/bin/sh
# Rebuild the film from source: sh build.sh   (needs the Lemo-Opuscar library with core, voice and music installed)
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/home/user/lemomo-ai/lemo-opuscar}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }
cd "$LIB"
.venv/bin/python core/tts/tts.py "$HERE/lines.json" "$HERE/voice"                              # narration (Kokoro, bm_george)
.venv/bin/python core/tts/asr_check.py "$HERE/lines.json" "$HERE/voice" --lang en --model small.en   # speech-to-text check
node core/render/readcheck.mjs "$HERE"                                                         # on-screen reading time
node core/render/events.mjs "$HERE"                                                            # timeline -> events.json
.venv/bin/python "$HERE/mix.py" "$HERE"                                                        # score + foley + voice -> out/mix.wav
node core/render/video.mjs "$HERE" --fps 30 --workers 4 --out "$HERE/out/video.mp4"            # picture, frame by frame
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/kes-promo.mp4" 30 0     # master to -14 LUFS
