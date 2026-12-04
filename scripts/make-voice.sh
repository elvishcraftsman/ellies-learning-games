#!/usr/bin/env bash
# Optional: records a friendly voice for every number and phrase with Piper (offline neural TTS).
# Without these clips the app uses the system voice (speech-dispatcher), which sounds robotic.
# Usage: bash scripts/make-voice.sh [voice-name]   e.g. en_US-amy-medium, en_US-lessac-medium
set -euo pipefail
cd "$(dirname "$0")/.."
VOICE=${1:-en_US-amy-medium}
VENV=.piper
[ -d "$VENV" ] || python3 -m venv "$VENV"
"$VENV/bin/pip" install -q piper-tts
mkdir -p .piper-voices app/voice
"$VENV/bin/python" -m piper.download_voices --download-dir .piper-voices "$VOICE"
MODEL=".piper-voices/$VOICE.onnx"
say() { echo "$2" | "$VENV/bin/python" -m piper -m "$MODEL" -f "app/voice/$1.wav" --sentence-silence 0; }
NUMS=(zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen)
TENS=("" "" twenty thirty forty fifty sixty seventy eighty ninety)
keys=()
for n in $(seq 0 100); do
  if [ "$n" -lt 20 ]; then w=${NUMS[$n]}; elif [ "$n" -eq 100 ]; then w="one hundred"; else t=$((n/10)); o=$((n%10)); w=${TENS[$t]}; [ $o -gt 0 ] && w="$w ${NUMS[$o]}"; fi
  say "n$n" "$w."; keys+=("\"n$n\"")
done
while IFS='|' read -r k t; do say "$k" "$t"; keys+=("\"$k\""); done <<'P'
oh_no|Oh no!
that_was|That was
hooray|Hooray!
numbers_saved|numbers saved!
planets|planets!
level_up|Level up!
great|Great job!
find|Find
too_many|Too many!
not_enough|Not enough!
how_many|How many?
count_together|Let's count them together.
ships_loaded|ships loaded!
buckets_filled|buckets filled!
P
(IFS=,; echo "[${keys[*]}]") > app/voice/manifest.json
echo "Made ${#keys[@]} clips in app/voice"
