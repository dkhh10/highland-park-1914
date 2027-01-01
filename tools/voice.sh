#!/bin/sh
# Renders the narrator of the story again after a sentence, a time or the voice was changed in world/stage/story/narration.json. Only changed lines are spoken again.
#   tools/voice.sh                        writes assets/stage/voice/*.m4a and rendered.json
#   tools/voice.sh --plan                 no voice: length of every line, when it is said, and which would be left out
#   tools/voice.sh --try 2 --out a.mp3    rows 1, 2, 10, 12 and 14 (or --rows 3,4) with the pair of voices 2 (tools/voice/voices.json), for listening
# The first run fetches the voice model (Kokoro-82M, Apache-2.0, about 600 MB with its tools) into build/voice of the main checkout; nothing is sent anywhere.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd); cd "$here"
[ "${1:-}" = "--plan" ] && exec npx tsx tools/voice/render.ts --plan
home=${VOICE_HOME:-$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/build/voice}
rev=1939ad2a8e416c0acfeecc08a694d14ef25f2231; sum=8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb
if [ ! -x "$home/env/bin/python" ]; then
  uv venv -q --python 3.12 "$home/env"
  # without spacy-curated-transformers, which would bring all of torch and is not used
  uv pip install -q --python "$home/env/bin/python" --no-deps "kokoro-onnx==0.7.0" "misaki==0.9.4"
  uv pip install -q --python "$home/env/bin/python" "onnxruntime==1.32.0" "numpy>=2.0.2" soundfile addict regex num2words "spacy==3.8.21" espeakng-loader phonemizer-fork \
    "https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
fi
mkdir -p "$home/model"
from=https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/$rev
if [ ! -f "$home/model/model.onnx" ]; then
  curl -fsSL -A curl -o "$home/model/model.part" "$from/onnx/model.onnx"
  [ "$(shasum -a 256 "$home/model/model.part" | cut -d' ' -f1)" = "$sum" ] || { echo "the voice model is not the one expected"; exit 1; }
  mv "$home/model/model.part" "$home/model/model.onnx"
fi
for v in $(node -p 'Object.values(require("./tools/voice/voices.json")).flatMap((p) => Object.values(p)).flatMap((v) => Object.keys(v.mix)).join(" ")'); do
  [ -f "$home/model/$v.bin" ] || curl -fsSL -A curl -o "$home/model/$v.bin" "$from/voices/$v.bin"
done
VOICE_HOME="$home" exec tools/test_lock.sh voice npx tsx tools/voice/render.ts "$@"
