#!/data/data/com.termux/files/usr/bin/bash
# Instala en Hermes las habilidades de Jose (videoclub y NextRun). Se ejecuta en Termux.
B=https://raw.githubusercontent.com/josem-studio/rundash/main/hermes/skills
proot-distro login debian --isolated -- bash -c "set -e
for s in videoclub nextrun; do
  mkdir -p /root/.hermes/skills/personal/\$s
  curl -fsSL $B/\$s/SKILL.md -o /root/.hermes/skills/personal/\$s/SKILL.md
done
ls /root/.hermes/skills/personal" && echo "OK · Habilidades instaladas en Hermes"
