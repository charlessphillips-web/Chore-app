#!/bin/bash
# usage: batch.sh design seconds
d=$1; T=$2; cd /tmp/claude-0/s/480249924970/scratchpad/ads
TR=(0 0 2 -2 3 -3)
for v in 1 2 3 4 5; do
  node rec.js "$d.html?v=$v" $T fr_${d}$v || exit 1
  ffmpeg -v error -y -framerate 30 -i fr_${d}$v/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 v_${d}$v.mp4
  case $d in
    wheel) EV=$(python3 -c "
import sys
ti={1:4,2:1,3:3,4:2,5:4}[$v];TOT=360*5+(360-ti*45);ev=[];last=0
for i in range(int(1.3*300),int(6.0*300)):
  t=i/300;sp=(t-1.3)/4.7;r=TOT*(1-(1-sp)**5);c=int((r+22.5)/45)
  if c!=last: ev.append('tick:%.3f'%t);last=c
print(','.join(ev))"); EV="whoosh:1.3,$EV,ping:6.05,whoosh:8.4,ping:10.55,end:13.35";;
    toomuch) EV="tick:2.0,tick:2.8,tick:3.6,tick:4.4,ping:5.95,ping:6.4,ping:6.85,ping:7.3,whoosh:8.9,ping:10.0,end:14.05";;
    everyone) EV="whoosh:1.0,whoosh:4.6,ping:5.9,whoosh:8.1,ping:11.2,end:14.45";;
    laptop) EV="whoosh:1.0,ping:4.2,ping:6.3,whoosh:12.3,end:12.65";;
  esac
  python3 clean_sound.py s_${d}$v.wav $T "$EV" ${TR[$v]}
  ffmpeg -v error -y -i v_${d}$v.mp4 -i s_${d}$v.wav -c:v copy -af "acompressor=threshold=-24dB:ratio=4:attack=5:release=80,loudnorm=I=-16:TP=-1.5" -c:a aac -b:a 160k -ar 44100 -shortest out_${d}$v.mp4
  ffmpeg -v error -y -i v_${d}$v.mp4 -vf "fps=1,scale=120:-2,tile=9x2" -frames:v 1 sh_${d}$v.jpg
done
echo "$d done"
