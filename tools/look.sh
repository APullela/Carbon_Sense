#!/bin/bash
# Every stop at desktop and phone size, on two sheets: shots/a.png and shots/m.png
cd "$(dirname "$0")/.."; PY=${PY:-python3}; O="start now wasted clean home proof give"; F="$1"
node tools/shoot.mjs $F & node tools/shoot.mjs 390 844 $F & wait
P=""; [ "$F" = "--flat" ] && P="flat-"; A=(); M=(); for i in $O; do A+=("shots/chrome-1440-$P$i.png"); M+=("shots/chrome-390-$P$i.png"); done
$PY tools/sheet.py shots/a.png 2 960 "${A[@]}"; $PY tools/sheet.py shots/m.png 7 280 "${M[@]}"
