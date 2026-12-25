#!/bin/sh
# Baut alle Figuren neu: sh alle.sh [id ...]   (Blender mit MPFB und die Quellen liegen in schmelz-quellen, SCHMELZ_BAU = anderer Ordner für Zwischendateien)
Q="${SCHMELZ_QUELLEN:-C:/Users/kelle/Projekte/schmelz-quellen}"
B="$Q/blender/blender-5.3.1-windows-x64/blender.exe"
cd "$(dirname "$0")" || exit 1
IDS="${*:-kw km kd ja jm jd ew em aw am brandl novak yildiz okafor winkler sanja ferdl pokorny}"
for id in $IDS; do
  "$B" --background --python bau.py -- figuren/$id.json "${SCHMELZ_BAU:-$Q/figuren/bau}" 2>&1 | grep -E "^\[bau\] (fertig|Netz koerper |Riemen |Atlas:)|Error|Traceback|^  File|rror:" 
done
node skelett.mjs $IDS 2>&1 | grep -v "^prune"
node bewegung.mjs | tail -1
