#!/bin/bash
d=$1; T=$2; v=$3; EV=$4; TRS=$5; cd /tmp/claude-0/s/480249924970/scratchpad/ads
node rec.js "$d.html?v=$v" $T fr_${d}$v && ffmpeg -v error -y -framerate 30 -i fr_${d}$v/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 v_${d}$v.mp4 && python3 clean_sound.py s_${d}$v.wav $T "$EV" $TRS && ffmpeg -v error -y -i v_${d}$v.mp4 -i s_${d}$v.wav -c:v copy -af "acompressor=threshold=-24dB:ratio=4:attack=5:release=80,loudnorm=I=-16:TP=-1.5" -c:a aac -b:a 160k -ar 44100 -shortest out_${d}$v.mp4 && echo "$d$v ok"
