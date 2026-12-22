#!/bin/bash
# Stills -> webp, screencast frames -> small mp4 at real timing.
set -e
in=$1; out=$2; mkdir -p "$out"; cp "$in/report.json" "$out/"
for f in "$in"/*.png; do cwebp -quiet -q 80 "$f" -o "$out/$(basename "${f%.png}").webp"; done
for d in "$in"/clip-*; do
  node -e '
    const fs=require("fs"),d=process.argv[1],t=JSON.parse(fs.readFileSync(d+"/times.json"));
    let s="ffconcat version 1.0\n";t.forEach((x,i)=>{const n=String(i).padStart(4,"0")+".jpg";s+=`file ${n}\nduration ${Math.max(.004,(t[i+1]??x+.6)-x).toFixed(4)}\n`});
    if(t.length)s+=`file ${String(t.length-1).padStart(4,"0")}.jpg\n`;fs.writeFileSync(d+"/list.txt",s)' "$d"
  ffmpeg -v error -y -f concat -i "$d/list.txt" -vf "scale=390:-2,fps=50,format=yuv420p" -c:v libx264 -crf 27 -preset slow "$out/$(basename "$d").mp4" || echo "clip failed: $d"
done
du -sh "$out"; ls "$out" | wc -l
