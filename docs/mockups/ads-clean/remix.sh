#!/bin/bash
# usage: remix.sh <sting 1-5> <voice model name>   → out_<design><v>.mp4 for all 20 (videos must exist as v_*.mp4)
ST=${1:-3}; VM=${2:-kokoro:bm_fable}; cd /tmp/claude-0/s/480249924970/scratchpad/ads
case $VM in kokoro:*) M=$VM;; *) M=/tmp/claude-0/s/480249924970/scratchpad/voices/$VM.onnx;; esac
for d in "wheel 16.5" "toomuch 18" "everyone 18.3" "laptop 16.3"; do set -- $d
  for v in 1 2 3 4 5; do
    [ $1 = wheel ] && export HOOK=1 || export HOOK=0
    case $1 in everyone|laptop) mod=$M; VF="-vf tpad=stop_mode=clone:stop_duration=0.8 -c:v libx264 -pix_fmt yuv420p -crf 20";; *) mod=-; VF="-c:v copy";; esac
    python3 sfx.py $1 $v $2 a_$1$v.wav $ST $mod || exit 1
    ffmpeg -v error -y -i v_$1$v.mp4 -i a_$1$v.wav $VF -af "loudnorm=I=-15:TP=-1.5" -c:a aac -b:a 160k -ar 44100 -shortest out_$1$v.mp4 || exit 1
  done; echo "$1 mixed"
done
